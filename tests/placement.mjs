// Exercise release-time directional control from both ends of the court.
// Identical balls and positions make geometry checks independent of AI errors.
import assert from 'node:assert/strict';
import {match,press,tick,previewAim} from '../game/engine.js';

let seed=49377;
Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
const dt=1/120;
let checks=0;

function place(singles,control,aim,depth,power,fromX){
  const g=match('local',1,[false,false],false,singles);
  const dir=control===0?1:-1;
  const p=g.players[control];
  assert.equal(p.control,control);
  assert.equal(g.players.length,singles?2:4);
  Object.assign(g,{phase:'play',receiver:control,last:1-control,cover:p.id,rally:3,clock:.2});
  Object.assign(p,{x:fromX,y:dir*5.8,charge:power});
  Object.assign(g.ball,{x:p.x+.15,y:p.y-dir*.26,z:1.1,vx:0,vy:0,vz:0,
    bounces:1,serve:false,glass:false,power:0,style:'drive'});
  const preview=previewAim(g,p,aim,depth);
  assert.ok(preview&&Number.isFinite(preview.x)&&Number.isFinite(preview.y));
  assert.ok(Math.abs(preview.x)<=g.halfWidth&&preview.y*dir<0);
  p.charge=0;
  press(g,control,false,aim,power,depth);
  // Steering in the opposite direction after release must not flip a queued shot.
  const controls=[{x:0,y:0},{x:0,y:0}];
  controls[control]={x:-aim,y:dir*depth};
  tick(g,dt,controls);
  assert.equal(g.rally,4);
  assert.equal(g.lastId,p.id);
  assert.ok(g.land,'well-timed shot must land inside');
  assert.ok(Math.abs(g.land.x)<=g.halfWidth&&g.land.y*dir<0);
  if(aim!==0){
    assert.equal(Math.sign(g.land.x),aim,'left and right stay screen relative');
    assert.equal(Math.sign(preview.x),aim);
  }
  checks++;
  return {x:g.land.x,y:Math.abs(g.land.y),previewY:Math.abs(preview.y)};
}

for(const singles of [false,true]){
  for(const control of [0,1])for(const aim of [-1,0,1])for(const power of [0,.9])for(const fromX of [-1.2,0,1.2]){
    const [short,neutral,deep]=[-1,0,1].map(depth=>place(singles,control,aim,depth,power,fromX));
    assert.ok(short.y<neutral.y&&neutral.y<deep.y,'distinct short, neutral and deep placements');
    assert.ok(short.previewY<deep.previewY,'reticle indicates depth');
  }
  for(const aim of [-1,0,1])for(const depth of [-1,0,1]){
    const g=match('solo',1,[false,false],false,singles);
    const preview=previewAim(g,g.players[0],aim,depth);
    press(g,0,false,aim,.62,depth);
    assert.ok(preview&&preview.x*g.serviceLane<0,'serve reticle is crosscourt');
    assert.ok(g.land&&g.land.x*g.serviceLane<0&&Math.abs(g.land.y)<=7.05,'serve remains diagonal');
    checks++;
  }
}
console.log(checks+' directional shots and serves OK across singles, doubles and both ends of the court.');
