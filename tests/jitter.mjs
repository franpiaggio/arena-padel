// Compare two engines by replaying identical stamped positions.
// node tests/jitter.mjs [path/to/previous/game/engine.js]
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import * as current from '../game/engine.js';

const prior=process.argv[2]?await import(pathToFileURL(process.argv[2])):null;
const dt=1/120,round=x=>Math.round(x*1000)/1000;
const mean=arr=>round(arr.reduce((a,b)=>a+b,0)/arr.length);
const p95=arr=>round(arr.slice().sort((a,b)=>a-b)[Math.floor(arr.length*.95)]);

// The remote player runs 4.2 m at 7 m/s then stops. Alternate sides,
// court formats and diagonal versus lateral runs. The clocks deliberately
// have different origins. Delayed positions overtaken in transit are dropped.
function replay(engine,hz,fps,rttMs,jitter,loss){
 let seed=52897;
 const rnd=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
 const deltas=[],errors=[],delays=[],stops=[];
 let backwards=0,peak=0;
 for(let run=0;run<80;run++){
  const singles=!!(run&1),game=engine.onlineMatch(false,[false,false],singles);
  const id=singles||(run&2)?1:3,p=game.players[id];
  const diagonal=!!(run&8),sign=run&4?1:-1,ux=sign*(diagonal?.8:1),uy=diagonal?.6:0;
  const start=24+Math.floor(rnd()*4),end=start+72,packets=[];
  const offset=Math.floor(rnd()*600000);
  const xy=d=>[ux*d,-5+uy*d];
  [p.x,p.y]=xy(-2.1);
  for(let k=0;k<=end+12;k++){
   if(k!==0&&k!==end+12&&(k<start||k>end||k%(120/hz)))continue;
   if(k!==0&&k!==end+12&&rnd()<loss)continue;
   const d=-2.1+7*dt*current.clamp(k-start,0,72),speed=k>=start&&k<end?7:0;
   const [x,y]=xy(d);
   const pair=game.teams[1].flatMap(i=>i===id?[-x,-y]:[-game.players[i].x,-game.players[i].y]);
   const motion=game.teams[1].flatMap(i=>i===id?[-speed*ux,-speed*uy]:[0,0]);
   const delay=Math.max(1,rttMs/2+jitter*(2*rnd()-1));
   packets.push({seq:k,due:k+delay*.12,msg:{kind:'pos',point:0,stamp:offset+Math.round(1000*k*dt),
    pair:pair.map(n=>Math.round(n*100)/100),motion}});
  }
  packets.sort((a,b)=>a.due-b.due);
  let seq=-1,prev=-2.1,frame=-2.1,v0,crossed=false;
  for(let k=0;k<180;k++){
   while(packets[0]?.due<=k){
    const pkt=packets.shift();
    if(pkt.seq<=seq)continue;
    seq=pkt.seq;
    assert(engine.receive(game,pkt.msg,{rttMs}));
   }
   engine.tick(game,dt);
   const d=p.x*ux+(p.y+5)*uy;
   peak=Math.max(peak,Math.abs(d-prev)/dt);
   if(!crossed&&d>=0){
    delays.push((k-start-prev/(d-prev))*1000*dt-300);
    crossed=true;
   }
   if(k%(120/fps)===0){
    const v=(d-frame)*fps;
    // Exclude the actual start and stop from variation in steady velocity.
    if(k>=start+18&&k<end){
     if(v0!=null)deltas.push(Math.abs(v-v0));
     errors.push(Math.abs(v-7));
     if(v<-.001)backwards++;
     v0=v;
    }
    frame=d;
   }
   if(k===end+36)stops.push(Math.abs(d-2.1));
   prev=d;
  }
  assert(crossed&&Math.abs(prev-2.1)<.008,'A repeated stop must settle after a lost update');
 }
 return {runs:delays.length,meanDeltaMps:mean(deltas),p95DeltaMps:p95(deltas),meanErrorMps:mean(errors),
  crossingMs:mean(delays),p95Ms:p95(delays),backwards,peakMps:round(peak),stopErrorM:p95(stops)};
}
for(const args of [[60,60,40,0,0],[60,60,40,8,0],[60,60,40,18,.1],[120,120,40,16,.2],
 [60,60,80,25,.2],[30,60,60,18,.1]]){
 const [hz,fps,rttMs,jitter,loss]=args;
 const before=prior&&replay(prior,...args),after=replay(current,...args);
 console.log(JSON.stringify({hz,fps,rttMs,jitter,loss,before,after}));
 assert(after.peakMps<=16.001&&after.backwards===0);
 assert(after.stopErrorM<.04&&after.meanErrorMps<.5);
 assert(after.meanDeltaMps<.25&&after.p95DeltaMps<.8);
 assert(after.crossingMs>=-2&&after.p95Ms<22);
 if(before){
  assert(after.meanDeltaMps<before.meanDeltaMps*(jitter?.25:.6));
  assert(after.p95Ms<=before.p95Ms+1&&after.crossingMs<before.crossingMs+4);
 }
}

// Recover from abrupt direction changes, simulated clock discontinuities
// and a lost final stop. A stamp is never an authoritative local clock.
for(const singles of [true,false]){
 const g=current.onlineMatch(false,[false,false],singles),p=g.players[1];
 const send=(x,v,stamp)=>{
  const pair=singles?[-x,5]:[-x,5,-2,5],motion=singles?[-v,0]:[-v,0,0,0];
  assert(current.receive(g,{kind:'pos',point:0,pair,motion,stamp},{rttMs:40}));
 };
 function step(){
  const x=p.x;
  current.tick(g,dt);
  assert(Number.isFinite(p.x)&&Math.abs(p.x-x)<=16*dt+.00001);
 }
 p.x=0;p.y=-5;
 for(let i=0;i<12;i++){send(.05*i,6,Math.round(dt*i*1000));step()}
 const old=p.x;
 send(.6,-6,100);step();
 assert(p.x<=old,'No extra forward stride after a reversal');
 send(.55,-6,108);
 for(let j=0;j<20;j++)step();
 assert(p.x<old&&p.x>=.55-.801,'Projection must stop even when a packet is lost');
 for(let j=0;j<100;j++)step();
 assert(Math.abs(p.x-.55)<.001);
 for(const stamp of [90000,90008,0,1.5,undefined,-1,Infinity,Number.MAX_SAFE_INTEGER]){
  send(.55,6,stamp);step();
  assert(Math.abs(p.net.shift)<=.04);
 }
 g.ball.style='rush';g.clock=0;
 send(.65,6,2500);step();send(.7,6,2510);step();
 assert(!p.net.tracking,'Do not extrapolate a clock offset through the cinematic slowdown');
 g.ball.style='drive';
 send(.75,6,2520);step();send(.8,6,2530);step();
 assert(p.net.tracking,'Timing recovers from a new pair of samples');
 send(.8,0,2535);
 for(let i=0;i<40;i++){
  const error=Math.abs(p.x-.8);
  step();
  assert(Math.abs(p.x-.8)<=error+.00001,'A stop must converge without oscillation');
 }
}
