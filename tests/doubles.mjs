import {match,tick,press} from '../game/engine.js';
import assert from 'node:assert/strict';
let seed=123;Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
const advance=(g,n,input=[])=>{for(let i=0;i<n;i++)tick(g,1/120,input)};
const xy=p=>[p.x,p.y];
for(const mode of ['solo','coop','local']){
 const g=match(mode);assert.equal(g.players.length,4);
 assert.deepEqual(g.players.map(p=>p.team),[0,1,0,1]);
 assert.deepEqual(g.assists,[false,false]);
 const a=g.players[0],b=g.players[mode==='coop'?2:1];
 const [x,y]=xy(a);
 advance(g,12,[{x:1,y:1}]);assert(a.x>x&&a.y>y);
 const a0=xy(a);
 advance(g,13);assert.deepEqual(xy(a),a0);
 press(g,0);assert.equal(g.phase,'play');
 const b0=xy(b);
 advance(g,38,[{x:-1,y:-1},{x:1,y:-1}]);assert(a.x<x&&a.y<7);
 if(mode!=='solo')assert(b.x>b0[0]&&b.y<b0[1]);
 const stopped=xy(a);
 advance(g,48);assert.deepEqual(xy(a),stopped);
 advance(g,12,[{x:-1,y:0}]);assert(a.x<stopped[0]);
}
const g=match('local');press(g,0);
let a=g.players[1];const orig=xy(a);
advance(g,40);assert.deepEqual(xy(a),orig);
g.assists[1]=true;advance(g,28);assert.notDeepEqual(xy(a),orig);
const x=a.x;advance(g,10,[{}, {x:1,y:0}]);assert(a.x>x);
g.assists[1]=false;
const now=xy(a);advance(g,17);assert.deepEqual(xy(a),now);
for(const mode of ['solo','coop','local']){
 let f=match(mode,1,[true,true]),servers=new Set(),touches=[0,0,0,0],previous=0;
 for(let i=0;i<110000&&f.phase!=='end';i++){
  if(f.phase==='serve')servers.add(f.serverId);
  for(const p of f.players)if(p.control>=0&&(p.cue||p.ready)&&Math.random()<.075)press(f,p.control,Math.random()<.15,Math.sign(Math.random()-.5))
  tick(f,1/120);
  if(previous<f.rally)touches[f.lastId]++;
  previous=f.rally;
  for(const p of f.players)assert(Math.abs(p.x)<=4.601&&Math.abs(p.y)<9.6&&p.y*(p.team?-1:1)>0);
 }
 assert.equal(f.phase,'end');assert.equal(servers.size,4);assert(touches.every(n=>n>0));console.log(mode,f.score,touches)
}
console.log('Manual control, optional assistance, direct overrides, four servers and contact rotation OK')
