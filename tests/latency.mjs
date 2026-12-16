// End-to-end HTTP fallback benchmark. Requires Node 22.13+ for node:sqlite.
// Usage: node tests/latency.mjs [game-root] [seconds] [position-period-ms] [RTTs-ms]
// Example: node tests/latency.mjs . 120 156 80,200
// Point game-root at a second checkout to replay precisely the same traffic there.
// Each client has the same fixed HTTP round trip, split equally on both legs.
// Only the clock and HTTP boundary are simulated. Both openRoom clients, the room
// handler and its in-memory SQLite adapter run unmodified. No network access.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setImmediate as flush } from 'node:timers/promises';

const current=fileURLToPath(new URL('../',import.meta.url));

function distribution(values){
  const sorted=[...values].sort((a,b)=>a-b);
  const quantile=p=>sorted[Math.ceil(p*sorted.length)-1]??null;
  return {count:sorted.length,mean:sorted.length?+(sorted.reduce((a,b)=>a+b,0)/sorted.length).toFixed(1):null,
    p50:quantile(.5),p95:quantile(.95),max:sorted.at(-1)??null};
}

export async function measure({root=current,rtt,seconds=120,posPeriod=156,direct=false,disconnect,onRequest}){
  const load=path=>import(pathToFileURL(resolve(root,path)));
  const {openRoom}=await load('game/rooms.js');
  const {createRelay}=await load('server/local.js');
  const relay=createRelay();
  const saved={fetch:globalThis.fetch,setTimeout,clearTimeout,performance,now:Date.now,random:Math.random};
  const events=new Map();
  let time=0,serial=0,seed=48294;
  const schedule=(fn,delay,...args)=>{
    const id=++serial;
    events.set(id,{time:time+Math.max(0,Number(delay)||0),run:()=>fn(...args)});
    return id;
  };
  const sleep=delay=>new Promise(resolve=>schedule(resolve,delay));
  const advance=async until=>{
    await flush(); // Drain all microtasks for the previous timer (including fetch/json).
    for(let steps=0;steps<500000;steps++){
      let next;
      for(const pair of events)if(!next||pair[1].time<next[1].time)next=pair;
      if(!next||next[1].time>until){time=until;return}
      events.delete(next[0]);
      time=next[1].time;
      next[1].run();
      await flush();
      // WebCrypto jobs also use Node's native thread pool during signaling.
      if(direct&&start===Infinity)await new Promise(done=>saved.setTimeout(done,1));
    }
    throw new Error('Virtual clock did not progress');
  };
  const clients=[],opened=new Set(),errors=[];
  const requests={},sent={shot:0,pos:0},latency={shot:[],pos:[]};
  const observed=new Set(),links=[[],[]],lastShot=[0,0];
  let start=Infinity,end=Infinity,closing=false;
  try{
    globalThis.setTimeout=schedule;
    globalThis.clearTimeout=id=>events.delete(id);
    globalThis.performance={now:()=>time};
    Date.now=()=>1700000000000+time;
    Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
    globalThis.fetch=async (path,init)=>{
      assert.equal(path,'/api/room');
      const {op}=JSON.parse(init.body);
      onRequest?.(init.body,time>=start&&time<end);
      if(time>=start&&time<end)requests[op]=(requests[op]||0)+1;
      await sleep(rtt/2);
      init.signal?.throwIfAborted();
      const response=await relay(new Request('http://localhost/api/room',init));
      await sleep(rtt/2);
      init.signal?.throwIfAborted();
      return response;
    };
    const handlers=side=>({
      direct,
      onLink:link=>links[side].push(link.mode),
      onOpen:()=>opened.add(side),
      onEnd:reason=>{if(!closing)errors.push(reason)},
      onMessage:message=>{
        if(!message.probe)return;
        const {id,at,from}=message.probe;
        if(from===side||observed.has(id))errors.push('Duplicate or self delivery: '+id);
        if(message.kind==='shot'){
          const shotNo=Number(id.split('-')[1]);
          if(shotNo<=lastShot[side])errors.push('Out-of-order delivery: '+id);
          lastShot[side]=shotNo;
        }
        observed.add(id);
        latency[message.kind].push(time-at);
      }
    });
    clients[0]=openRoom('',{...handlers(0),onCode:code=>{clients[1]=openRoom(code,handlers(1))}});
    await advance(direct?10000:5000);
    assert.equal(opened.size,2,'Both clients must join: '+errors.join(', '));
    if(direct)assert(clients.every(c=>c.direct),'Direct data channels failed to open: '+JSON.stringify(links));
    start=time;end=start+seconds*1000;
    function send(side,kind){
      const id=kind+'-'+(++sent[kind]);
      const pair=[Math.sin(time/330)*2.5,6.25,Math.cos(time/540)*2.5,4.5];
      const packet=kind==='pos'?{kind,pair,point:0}:
        {kind,pair,flight:[1.1,6,1.2,-1.4,-13.3,5.6],power:.5,serve:false,smash:false,
          style:'drive',from:1,who:0,hand:1,sound:'hit'};
      packet.probe={id,from:side,at:time};
      assert(clients[side].send(packet),'Packet refused: '+id);
      // Cut immediately after sending to exercise the lost in-flight shot.
      if(disconnect&&kind==='shot'&&sent.shot===6)disconnect();
    }
    function positions(side){
      if(time>=end)return;
      send(side,'pos');
      schedule(positions,posPeriod,side);
    }
    // A reproducible alternating rally, independent of the transport's RNG and
    // polling cadence. Both clients keep moving, with staggered position updates.
    let rallySeed=1729;
    function hit(side){
      if(time>=end)return;
      send(side,'shot');
      rallySeed=(Math.imul(rallySeed,1664525)+1013904223)>>>0;
      schedule(hit,610+Math.floor(610*rallySeed/4294967296),1-side);
    }
    schedule(positions,0,0);schedule(positions,Math.floor(posPeriod/3),1);schedule(hit,237,0);
    await advance(end+4000); // Drain pending packets; count traffic only during play.
    if(direct)assert(clients.every(c=>!!c.direct===!disconnect),'Unexpected transport at end: '+JSON.stringify(links));
    assert.deepEqual(errors,[]);
    assert.equal(latency.shot.length,sent.shot,'Every shot must arrive exactly once');
    const requestCount=Object.values(requests).reduce((a,b)=>a+b,0);
    return {rttMs:rtt,seconds,positionPeriodMs:posPeriod,sent,
      ...(direct?{linkModes:links.map(log=>log.filter((mode,i)=>i===0||mode!==log[i-1]))}:{}),
      shotMs:distribution(latency.shot),positionMs:distribution(latency.pos),
      requests,requestCount,roomRequestsPerSecond:+(requestCount/seconds).toFixed(2)};
  }finally{
    closing=true;
    for(const c of clients)c?.close();
    await advance(time+2*rtt);
    globalThis.setTimeout=saved.setTimeout;
    globalThis.clearTimeout=saved.clearTimeout;
    globalThis.fetch=saved.fetch;
    globalThis.performance=saved.performance;
    Date.now=saved.now;
    Math.random=saved.random;
  }
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const root=process.argv[2]||current;
  const seconds=Number(process.argv[3]||120);
  const posPeriod=Number(process.argv[4]||156);
  const rtts=(process.argv[5]||'80,200').split(',').map(Number);
  for(const n of [seconds,posPeriod,...rtts])assert(Number.isFinite(n)&&n>0,'Use positive numeric arguments');
  assert(seconds>=10&&seconds<=900,'Run for 10–900 seconds per RTT');
  for(const rtt of rtts)console.log(JSON.stringify(await measure({root,rtt,seconds,posPeriod})));
}
