import assert from 'node:assert/strict';
import {athlete,trackStroke} from '../game/athletes.js';
import {onlineMatch} from '../game/engine.js';

// Rasterize one athlete in its local 48-pixel grid. This also checks that a
// valid pose never produces an empty sprite or a non-finite draw coordinate.
function silhouette(p,stroke,serve){
 const mask=new Set();
 let facing=0;
 const ctx={
  save(){},restore(){},translate(){},
  scale(x){facing=x},
  fillRect(x,y,w,h){
   assert([x,y,w,h].every(Number.isFinite));
   for(let i=x;i<x+w;i++)for(let j=y;j<y+h;j++)mask.add(i+j*256);
  }
 };
 athlete(ctx,0,0,48,p.team,{...p,stroke,serve,partner:p.id>=2});
 assert.equal(facing,p.team?-1:1,'the body must not flip with the stroke');
 assert(mask.size>400);
 return mask;
}
const sample=trackStroke();
let checks=0;
for(const fps of [30,60,120])for(const high of [false,true])for(const charge of [0,1]){
 for(const back of [false,true])for(const serve of [false,true]){
  const g=onlineMatch(false,[false,false]);
  for(const p of g.players){
   g.phase=serve?'serve':'play';g.serverId=p.id;g.receiver=p.team;
   p.charge=charge;
   Object.assign(g.ball,{x:p.x,y:p.y,vx:0});
   let last=sample(p,g,0),mask=silhouette(p,last,serve);
   g.phase='play';g.receiver=1-p.team;
   Object.assign(p,{swing:.24,charge:0,high,hand:(back?-1:1)*(p.team?-1:1)});
   for(let frame=1;frame<=Math.ceil(.4*fps);frame++){
    const time=frame/fps;
    const swing=.24+(frame-1)*2.9/fps;
    p.swing=swing>=1?0:swing;
    const pose=sample(p,g,time);
    assert.equal(p.swing,swing>=1?0:swing,'animation never modifies hit timing');
    assert(Math.abs(pose.twist-last.twist)<=19/fps+1e-8);
    assert(Math.abs(pose.jump-last.jump)<=14/fps+1e-8);
    for(let i=0;i<pose.arm.length;i++)assert(Math.abs(pose.arm[i]-last.arm[i])<=(i===4?1440:240)/fps+1e-8);
    if(frame<=6){
     const next=silhouette(p,pose,false);
     let same=0;
     for(const v of mask)if(next.has(v))same++;
     if(frame===1&&fps>=60)assert(same/mask.size>.78,'excessive single-frame silhouette change at contact');
     mask=next;
    }
    last=pose;checks++;
   }
   assert(Math.abs(last.jump)+Math.abs(last.twist)<1e-8);
   assert.equal(last.arm[4],42,'returns to a neutral grip');
  }
 }
}
console.log(checks+' continuous poses across service, volleys, high shots and side changes at 30/60/120 Hz.');
