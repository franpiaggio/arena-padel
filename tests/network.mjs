import {press,rush,tick,onlineMatch,exchange,receive,positions,motion,takeOnlineShot,SPECIAL_COST,canSuper} from '../game/engine.js';
import assert from 'node:assert/strict';
import {createCinematic} from '../game/cinematic.js';
const count=Number(process.argv[2]||160);
const fast=process.argv[3]==='fast';

for(const singles of [false,true]){
let seed=414;Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
let hits=0,pts=0,glass=0,smashes=0,serves=0,charged=0,styles=new Set();
const roles=[0,0,0,0];
for(let trial=0;trial<count;trial++){
 const pair=[onlineMatch(false,[!!(trial%2),false],singles),onlineMatch(true,[!!(trial%3),false],singles)],mail=[[],[]],lag=()=>fast?Math.floor(1+Math.random()*4):Math.floor(4+Math.random()*30),ready=[false,false];
 for(const g of pair){
  if(fast)g.peerRttMs=40;
  assert.equal(g.players.length,singles?2:4);
  assert.equal(positions(g).length,singles?2:4);
 }
 const cine=[createCinematic(),createCinematic()],acc=[0,0];
 const power=()=>hits%3/2;
 let k=0;
 function post(i,msg){
  const q=mail[1-i];q.push([Math.max(k+lag(),q.at(-1)?.[0]||0),msg]);
  if(msg.kind==='pos')return;
  if(msg.serve)serves++;
  if(msg.smash)smashes++;
  if(msg.power>0)charged++;
  if(msg.kind==='shot'){styles.add(msg.style);hits++;roles[i+msg.who]++}else pts++;
 }
 for(;k<90000;k++){
  for(let i=0;i<2;i++){
   let g=pair[i];
   while(mail[i].length&&mail[i][0][0]<=k){
    let msg=mail[i].shift()[1];
    if(!receive(g,msg,fast?{rttMs:40}:undefined)&&msg.kind!=='pos')throw Error(JSON.stringify({state:g.phase,t:g.t,r:g.receiver,score:g.score,msg}));
    if(msg.kind==='shot'){assert.equal(g.ball.power,msg.power);ready[i]=Math.random()<.83}
   }
   if(g.phase==='serve'&&g.serverId===0&&g.clock>.21){press(g,0,false,0,power());post(i,exchange(g))}
   if(g.phase==='play'&&g.receiver===0&&ready[i]&&(g.players[0].cue||g.players[0].ready)){
    const p=g.players[0],aim=Math.random()*2-1;
    if(canSuper(g,p)&&p.ready&&Math.random()<.4)rush(g,0,aim,0);
    else press(g,0,Math.random()<.26,aim,power(),Math.random()<.35?-1:Math.random()<.4?1:0);ready[i]=false;
    if(fast&&takeOnlineShot(g,0))post(i,exchange(g));
   }
   acc[i]+=cine[i].advance(g,1/120);
   while(acc[i]>=1/120){
    const own=(g.phase==='play'&&g.receiver===0)||(g.phase==='serve'&&g.server===0);
    const prev=g.ball.glass;tick(g,1/120,singles&&g.assists[0]?[{x:0,y:0}]:[{x:Math.sin(k/75)*.25,y:Math.cos(k/130)*.22}]);acc[i]-=1/120;
    if(!prev&&g.ball.glass)glass++;
    if(own&&((g.phase==='play'&&g.receiver===1)||g.phase==='point'||g.phase==='end'))post(i,exchange(g));
    if(cine[i].observe(g)){acc[i]=0;break}
   }
   if(k%(fast?2:19)===0&&g.phase!=='end'){
    const speed=fast?motion(g):undefined;
    if(speed)assert(speed.every(x=>Number.isFinite(x)&&Math.abs(x)<=16));
    post(i,{kind:'pos',pair:positions(g),stamp:Math.round(g.t*1000),motion:speed,point:g.score[0]+g.score[1]});
   }
  }
  if(pair.every(g=>g.phase==='end'))break;
 }
 assert(k<90000);
 assert.deepEqual(pair[0].score,[...pair[1].score].reverse());assert.equal(pair[0].best,pair[1].best);assert.equal(pair[0].cinema,pair[1].cinema)
}
assert(charged>0);assert(styles.has('chiquita'));assert(styles.has('rush'));assert(styles.has('lob'));assert(roles.every((n,i)=>singles&&i>1?n===0:n>0));assert.equal(pts,serves);
console.log(count+(singles?' singles':' doubles')+' matches with individual assist, slow motion and network lag OK.',{hits,serves,pts,glass,smashes,charged,roles,styles:[...styles]})
}
