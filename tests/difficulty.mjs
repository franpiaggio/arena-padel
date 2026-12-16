import {match,press,tick,onlineMatch,exchange,receive} from '../game/engine.js';
let seed=512;Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
for(let aim of [true,false])for(let l=0;l<3;l++){let score=[0,0],rallies=0,pts=0,d=0,sum=0,ss=0,gl=0,diff=0, missed=0,limit;
for(let n=0;n<50;n++){let g=match('solo',l);let cue=0,pressed=false;for(let i=0;i<90000&&g.phase!=='end';i++){
let p=g.players[0];
if(g.phase==='serve'&&g.server===0)press(g,0);
if(g.phase==='play'&&g.receiver===0){
if((p.cue||p.ready)&&!cue)cue=i+Math.round((.15+Math.random()*.185)*120);
if(i===cue&&!pressed){press(g,0,false,aim?(g.players[1].x>0?-1:1):0);pressed=true;ss++}
}else{cue=0;pressed=false}
tick(g,1/120);
if(g.ball.glass)gl++;
if((g.phase==='point'||g.phase==='end')&&!g.clock){rallies+=g.rally;pts++;if(!pressed&&g.point===1)missed++}
}score[0]+=g.score[0];score[1]+=g.score[1];sum+=g.t; if(g.phase!=='end')d++}
console.log('aim',aim,l,score,'avg rally',rallies/pts,'duration',sum/50,'unfinished',d,'missed',missed)}
