import assert from 'node:assert/strict';
import { match, onlineMatch, positions, press, tick, receive, exchange, SINGLES_HALF } from '../game/engine.js';

let seed=2282;
Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
const dt=1/120;
const local=()=>match('local',1,[true,true],false,true);
const turns=new Set(),lanes=new Set(),count=Number(process.argv[2]||24);
let firstWins=0,close=0,points=0,shots=0;
for(let n=0;n<count;n++){
 const g=local();
 assert.equal(g.halfWidth,SINGLES_HALF);
 assert.deepEqual(g.players.map(p=>p.control),[0,1]);
 let release=0,previous=-1,willTry=false;
 for(let j=0;j<160000&&g.phase!=='end';j++){
  if(g.phase==='serve'){
   const id=g.server;
   assert.equal(g.serverId,id);
   assert.equal(g.returner,1-id);
   assert.equal(g.players[1-id].lane,-g.serviceLane);
   turns.add(id);lanes.add([id,g.serviceLane].join('/'));
   press(g,1-id);
   assert.equal(g.phase,'serve','other player cannot steal serve');
   press(g,id,false,Math.random()*2-1,.35,Math.random()*2-1);
   assert(g.land&&g.land.x*g.serviceLane<0&&Math.abs(g.land.y)<7.05);
   previous=-1;
  }
  if(g.phase==='play'){
   assert.equal(g.cover,g.receiver);
   const p=g.players[g.receiver];
   if(previous!==g.rally){
    release=.12+Math.random()*.19;
    previous=g.rally;
    willTry=Math.random()<.86;
   }
   if(willTry&&g.clock>release&&(p.cue||p.ready)){
    press(g,p.control,Math.random()<.17,Math.random()*2-1,Math.random(),Math.random()*2-1);
    willTry=false;
   }
  }
  tick(g,dt);
  for(const p of g.players){
   assert(Math.abs(p.x)<=g.halfWidth-.3999);
   assert(p.y*(p.team?-1:1)>.66&&Math.abs(p.y)<9.6);
  }
  if(['point','end'].includes(g.phase)&&g.clock===0){points++;shots+=g.rally}
 }
 assert.equal(g.phase,'end');
 if(g.score[0]>g.score[1])firstWins++;
 if(Math.abs(g.score[0]-g.score[1])===2)close++;
}
assert.equal(turns.size,2);assert.equal(lanes.size,4);
const host=onlineMatch(false,[true,false],true);
const guest=onlineMatch(true,[true,false],true);
press(host,0,false,-1,.72,1);
const message=exchange(host);
assert.equal(positions(host).length,2);
assert(!receive(guest,{...message,who:2}));
assert(!receive(guest,{...message,pair:[0,1,2,3]}));
assert(receive(guest,message));
assert(Math.abs(host.land.y+guest.land.y)<1e-6&&Math.abs(host.land.x+guest.land.x)<1e-6);
console.log('Singles local mirrors, court limits, service rotation and online validation OK.',{count,firstWins,close,points,shots});
