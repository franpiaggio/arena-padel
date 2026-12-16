// Two real engines. Deliver a drive and a return with independent delays.
// Optional comparison: node tests/returns.mjs path/to/v11/game/engine.js
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import * as current from '../game/engine.js';
import {trackBall} from '../game/presentation.js';
const old=process.argv[2]?await import(pathToFileURL(process.argv[2])):null;
const dt=1/120;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const speed=b=>Math.hypot(b.vx,b.vy,b.vz);
const p95=a=>+a.sort((a,b)=>a-b)[Math.floor(a.length*.95)].toFixed(3);
function play(engine,rttMs,jitter){
 let seed=3278;
 const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
 const travel=()=>Math.max(1,Math.round(.12*(rttMs*.5+jitter*(2*random()-1))));
 const errors=[],strides=[],after=[];
 for(let i=0;i<160;i++){
  const a=engine.onlineMatch(false,[false,false],true),b=engine.onlineMatch(true,[false,false],true);
  Object.assign(a,{peerRttMs:rttMs,phase:'play',receiver:0});
  Object.assign(b,{peerRttMs:rttMs,phase:'play',receiver:1});
  const x=random()*3-1.5,y=.95+random()*7;
  Object.assign(a.players[0],{x,y:y+.26});
  Object.assign(a.ball,{x,y,z:i%4?1.1:1.9,serve:false});
  engine.press(a,0,false,random()-.5,random());
  assert(engine.takeOnlineShot(a,0));
  const shot=engine.exchange(a),out=travel(),back=travel(),targetY=2+random()*3.8;
  let deliver=Infinity,reply,prev,largest=0;
  const sample=engine===current?trackBall():g=>({...g.ball});
  for(let k=1;k<380;k++){
   engine.tick(a,dt);
   if(k===out){
    assert(engine.receive(b,shot,{rttMs}));
    // Place the player on the shot line at the chosen interception depth.
    const bx=b.ball.x+(targetY-b.ball.y)*b.ball.vx/b.ball.vy;
    Object.assign(b.players[0],{x:bx,y:targetY+.26});
   }
   if(k>out&&!reply){
    engine.tick(b,dt);
    if(b.ball.y>=targetY&&engine.inReach(b,0)){
     engine.press(b,0,false,.15,.53);
     assert(engine.takeOnlineShot(b,0));
     reply=engine.exchange(b);deliver=k+back;
    }
   }
   if(k===deliver){
    const before={...a.ball};
    assert(engine.receive(a,reply,{rttMs}));
    errors.push(gap(before,a.ball));
   }
   if(k%2)continue;
   const view=sample(a);
   if(k>=deliver&&prev){
    const stride=gap(view,prev)/(Math.max(speed(view),speed(prev))*2*dt);
    if(k<deliver+2)strides.push(stride);
    else largest=Math.max(largest,stride);
    if(k>=deliver+24){
     after.push(largest);
     assert(gap(view,a.ball)<1e-8,'return must be reconciled');
     break;
    }
   }
   prev=view;
  }
 }
 assert.equal(strides.length,160);
 return {returns:errors.length,p95ErrorM:p95(errors),p95FrameRatio:p95(strides),p95NextPeak:p95(after)};
}
for(const [rttMs,jitter] of [[40,0],[40,12],[80,22],[120,32]]){
 const before=old&&play(old,rttMs,jitter),after=play(current,rttMs,jitter);
 console.log(JSON.stringify({rttMs,jitter,before,after}));
 assert(after.p95FrameRatio<=1.01);
 assert(after.p95NextPeak<=(rttMs<=40?1.3:rttMs<=80?1.5:1.95),'do not move the jump to the next frame');
 if(before)assert(after.p95ErrorM<before.p95ErrorM);
}
