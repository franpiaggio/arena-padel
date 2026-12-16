// Run with a second engine path to compare against a saved implementation.
// The same packets (including velocity) and delays are replayed on both.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import * as current from '../game/engine.js';
const prior=process.argv[2]?await import(pathToFileURL(process.argv[2])):null;
const dt=1/120;
const mean=values=>values.reduce((a,b)=>a+b,0)/values.length;
const round=n=>Math.round(1e3*n)/1e3;
const pct=(values,p)=>values.slice().sort((a,b)=>a-b)[Math.floor(values.length*p)];

// A player runs at 7 m/s across a 4.2 m lane, brakes and changes sides.
// Measure the time between seeing the same midcourt crossing locally and
// remotely. Vary the phase relative to each send to avoid sampling bias.
function race(engine,interval,latency,jitter){
 const delays=[],errors=[];
 let seed=60463,peak=0;
 const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
 for(const singles of [true,false]){
  for(let run=0;run<40;run++){
   const local=current.onlineMatch(true,[false,false],singles);
   const remote=engine.onlineMatch(false,[false,false],singles);
   const actor=local.players[0],sprite=remote.players[1],sign=run%2?1:-1;
   const start=.21+random()*interval,queue=[];
   let next=0,arrival=0,last=-2.1*sign,crossed=false;
   sprite.x=last;
   for(let k=0;k<180;k++){
    const t=k*dt;
    const x=sign*(-2.1+7*current.clamp(t-start,0,.6));
    actor.x=-x;actor.vx=t>=start&&t<start+.6?-7*sign:0;
    if(t+1e-9>=next){
     next+=interval;
     const packet={kind:'pos',point:0,pair:current.positions(local),motion:current.motion(local)};
     arrival=Math.max(arrival,t+latency+(random()-.5)*2*jitter);
     queue.push({arrival,packet});
    }
    while(queue.length&&queue[0].arrival<=t+1e-9)engine.receive(remote,queue.shift().packet);
    engine.tick(remote,dt);
    peak=Math.max(peak,Math.abs(sprite.x-last)/dt);
    assert(Number.isFinite(sprite.x));
    if(t>start&&t<start+.6)errors.push(Math.abs(sprite.x-x));
    if(!crossed&&sign*sprite.x>=0&&sign*last<0){
     const cross=t+dt*last/(last-sprite.x);
     delays.push(1000*(cross-start-.3));crossed=true;
    }
    last=sprite.x;
   }
   assert(crossed,'Remote player must cross midcourt');
  }
 }
 return {samples:delays.length,meanMs:round(mean(delays)),p95Ms:round(pct(delays,.95)),errorM:round(mean(errors)),peakMps:round(peak)};
}
for(const [name,interval,latency,jitter] of [
 ['30 Hz, 40 ms RTT',1/30,.020,.005],
 ['30 Hz, 50 ms RTT',1/30,.025,.007],
 ['130 ms updates, 65 ms transit',.130,.065,.018],
 ['200 ms updates, 100 ms transit',.200,.100,.035],
]){
 const before=prior&&race(prior,interval,latency,jitter);
 const after=race(current,interval,latency,jitter);
 console.log(name,JSON.stringify({before,after}));
 if(before)assert(after.meanMs<before.meanMs&&after.errorM<before.errorM);
 assert(after.peakMps<=16.001);
 assert(after.meanMs<1000*(latency+interval*.55+.008));
}

// Stop, immediate reversals, lost final snapshots and large corrections.
for(const singles of [true,false]){
 const g=current.onlineMatch(false,[false,false],singles);
 const p=g.players[1],x0=p.x,y0=p.y;
 function send(x,y,vx,vy){
  const pair=singles?[-x,-y]:[-x,-y,-g.players[3].x,-g.players[3].y];
  const motion=vx==null?undefined:singles?[-vx,-vy]:[-vx,-vy,0,0];
  const old=[p.x,p.y];
  assert(current.receive(g,{kind:'pos',point:0,pair,motion}));
  assert.deepEqual([p.x,p.y],old,'A packet must never teleport a sprite');
 }
 function step(n){
  for(let j=0;j<n;j++){
   const x=p.x,y=p.y;
   current.tick(g,dt);
   assert(Math.hypot(x-p.x,y-p.y)<=16*dt+.00001,'No faster than a dash');
   assert(Math.abs(p.x)<=g.halfWidth-.3999&&p.y>=-9.52&&p.y<=-.68);
  }
 }
 send(x0,y0,6,4);step(4);
 send(x0+.2,y0+4/30,6,4);step(4);
 const x=p.x,y=p.y;
 send(x0+.4,y0+8/30,-6,-4);step(1);
 assert(p.x<=x&&p.y<=y,'Do not coast during a direction change');
 step(3);assert(p.x<x&&p.y<y);
 const stopX=x0+.2,stopY=y0+4/30;
 send(stopX,stopY,0,0);
 let err=Math.hypot(p.x-stopX,p.y-stopY);
 for(let i=0;i<24;i++){
  step(1);
  const d=Math.hypot(p.x-stopX,p.y-stopY);
  assert(d<=err+.00001,'Braking must converge without oscillation');err=d;
 }
 assert(err<.001);
 send(0,-5,16,0);
 step(30);
 assert(p.x<=.55+.0001,'A missing packet cannot trigger an endless sprint');
 step(90);assert(Math.abs(p.x)<.001&&Math.abs(p.y+5)<.001);
 send(1,-2);send(-1,-3);step(72);
 assert(Math.abs(p.x+1)<.001&&Math.abs(p.y+3)<.001,'Legacy snapshots in one batch');
 send(0,-3,8,0);step(1);send(2,-3,-8,0);step(120);
 assert(Math.abs(p.x-2)<.001,'Lost reversal eventually reconciles to its anchor');
 send(g.halfWidth-.4,-.68,16,16);step(60);
 assert(!current.receive(g,{kind:'pos',point:1,pair:current.positions(g)}));
 assert(!current.receive(g,{kind:'pos',point:0,pair:[NaN,0]}));
 const hitter=current.onlineMatch(false,[false,false],singles);
 const viewer=current.onlineMatch(true,[false,false],singles);
 const a=hitter.players[0],b=viewer.players[1];
 Object.assign(a,{x:g.halfWidth-.42,y:9.48,vx:7,vy:4});
 assert.deepEqual(current.motion(hitter).slice(0,2),[0,0],'Do not extrapolate past a wall');
 const from=[b.x,b.y];
 current.press(hitter,0,false,-1,.45,.4);
 const shot=current.exchange(hitter);
 assert(current.receive(viewer,shot));
 assert.deepEqual([b.x,b.y],from,'Authoritative shots must not teleport the opponent');
 assert.equal(viewer.ball.vx,-hitter.ball.vx);
 assert.equal(viewer.ball.vy,-hitter.ball.vy);
 current.tick(viewer,dt);
 assert(Math.hypot(from[0]-b.x,from[1]-b.y)<=16*dt+.00001);
}
console.log('Remote motion, turns, stops, missing and batched packets, court bounds and shots OK.');
