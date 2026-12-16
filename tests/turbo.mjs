import assert from 'node:assert/strict';
import {match,onlineMatch,press,rush,tick,exchange,receive,takeOnlineShot} from '../game/engine.js';

function incoming(mode,control,assist,distance,energy=100){
 const g=match(mode,1,[assist,assist],false,mode!=='coop'),p=g.players.find(p=>p.control===control);
 const dir=p.team?-1:1;
 Object.assign(g,{phase:'play',receiver:p.team,last:1-p.team,cover:p.id,clock:.4,rally:2});
 Object.assign(p,{x:1,y:5*dir,energy,speed:8.45,react:0,target:{x:1,y:5*dir,t:.4+distance/12}});
 g.energy[p.id]=energy;
 Object.assign(g.ball,{x:1,y:(5-distance)*dir,z:1.12,vx:0,vy:12*dir,vz:1,serve:false,style:'drive',bounces:0});
 return {g,p};
}
const step=(g,n)=>{for(let j=0;j<n;j++)tick(g,1/120)};
for(const [mode,control] of [['online',0],['solo',0],['local',0],['local',1],['coop',0],['coop',1]]){
 for(const assist of [true,false]){
  for(const distance of [.35,2.9,4.1]){
   const {g,p}=incoming(mode,control,assist,distance);
   assert(rush(g,control,-.8,0));
   assert.equal(p.energy,100,'pressing the button alone must not pay for a dash');
   assert.equal(p.dash,0);
   if(mode==='online')assert.equal(takeOnlineShot(g,control),distance===.35);
   for(let k=0;k<37&&!g.cinema;k++)step(g,1);
   assert.equal(g.stats.dash[p.team],0);
   assert.equal(g.stats.rush[p.team],1,JSON.stringify({mode,control,assist,distance,x:p.x,y:p.y,b:g.ball,ready:p.ready,tap:p.tap}));
   assert.equal(g.cinema,1);
   assert.equal(p.energy,0);
   assert.equal(g.ball.style,'rush');
   if(mode==='online'){
    const opponent=onlineMatch(true,[false,false],true);
    Object.assign(opponent,{phase:'play',receiver:1});
    assert(receive(opponent,exchange(g)));
    assert.equal(opponent.cinema,1);
    assert(!receive(opponent,exchange(g)));
   }
  }
  const {g,p}=incoming(mode,control,assist,12);
  assert(rush(g,control,0,1));
  step(g,53);
  assert.equal(p.energy,100);assert.equal(p.dash,0);assert.equal(p.swing,0);
  assert.equal(g.cinema,0);assert(p.tap<=0);
  g.receiver=1-p.team;
  assert(!rush(g,control));assert.equal(p.energy,100);assert.equal(p.dash,0);
 }
}
const {g,p}=incoming('online',0,false,2.9);
rush(g,0);press(g,0,true);step(g,22);
assert.equal(g.ball.style,'lob');
assert.equal(p.energy,100,'choosing a lob instead preserves the super');
console.log('Buffered Super only spends energy on contact, including early taps, both halves, assisted movement and rooms.');
for(const energy of [0,27,28,42,99]){
 const {g,p}=incoming('online',0,false,3,energy);
 const allowed=energy>=28;
 assert.equal(rush(g,0,1,0),allowed);
 assert.equal(p.energy,energy-(allowed?28:0));
 assert.equal(g.stats.dash[0],Number(allowed));
 assert.equal(g.cinema,0);
}
// A tap just before a legal return of serve must wait for the bounce.
{
 const {g,p}=incoming('online',0,false,1.2);
 g.returner=p.id;
 Object.assign(g.ball,{serve:true,from:-1,z:.12,vz:-2,bounces:0});
 assert(rush(g,0));
 assert(!takeOnlineShot(g,0));
 step(g,3);
 assert.equal(g.cinema,0);assert.equal(p.energy,100);
 step(g,9);
 assert.equal(g.cinema,1);assert.equal(p.energy,0);assert.equal(g.stats.dash[0],0);
}
