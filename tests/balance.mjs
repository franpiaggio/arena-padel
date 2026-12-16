// Seeded end-to-end simulation of the SAME fixed-step motor as the browser.
// Human proxies use imperfect steering, delayed decisions, mixed shots and a
// finite chance of misreading a ball. They do not teleport or bypass reach.
import {pathToFileURL} from 'node:url';
const engine=process.argv[2]?await import(pathToFileURL(process.argv[2])):await import('../game/engine.js');
const {match,press,tick,rush,SPECIAL_COST}=engine;
const count=Number(process.argv[3]||100);
const assistMode=process.argv[4]==='assist';
const strategy=process.argv[5]||'mix';
const profiles=[
 {name:'nuevo',react:[.25,.46],steer:.58,read:.68,aim:.37,mix:.27,charge:.2,rush:.12},
 {name:'intermedio',react:[.12,.28],steer:.88,read:.86,aim:.72,mix:.62,charge:.5,rush:.35},
 {name:'experto',react:[.055,.15],steer:1,read:.97,aim:.96,mix:.85,charge:.72,rush:.75}
];
let seed=42;const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;Math.random=random;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
let totals={games:0,points:0,shots:0,unfinished:0,strokes:{},rush:0,dash:0,glass:0};
for(const a of profiles.filter(p=>strategy==='mix'||p.name==='intermedio'))for(let l=0;l<3;l++){
 let wins=0,pts=0,mine=0,rally=0,seconds=0,done=0,humanHits=0,strokes={},long=0;
 for(let n=0;n<count;n++){
  seed=71936+n*9127+l*1337+profiles.indexOf(a)*11273;
  const g=match('solo',l,[assistMode,false]);let last=-1,lag=0,tryHit=false,tryDash=false,commit=false,previousRally=0,chargeStart=null,chargeIntent=false;
  for(let i=0;i<120000&&g.phase!=='end';i++){
   const p=g.players[0];let x=0,y=0;
   if(g.phase==='serve'&&g.serverId===0&&g.clock>.3)press(g,0,false,0,.35);
   if(g.phase==='play'){
    if(last!==g.rally||g.clock<.009){last=g.rally;lag=a.react[0]+random()*(a.react[1]-a.react[0]);tryHit=false;tryDash=false;commit=random()<a.read;chargeStart=null;chargeIntent=strategy==='power'?true:strategy==='lob'||strategy==='short'?false:random()<a.charge}
    const receiving=g.receiver===0&&g.cover===0&&p.target;
    let tx=p.lane*2.35,ty=g.receiver===0?6.4:3.95;
    if(receiving&&g.clock>lag){tx=p.target.x;ty=p.target.y}
    x=clamp((tx-p.x)*3,-1,1)*a.steer;y=clamp((ty-p.y)*3,-1,1)*a.steer;
    if(assistMode){x=0;y=0}
    if(receiving&&commit&&chargeIntent&&!tryHit&&g.clock>lag&&Math.hypot(p.x-tx,p.y-ty)<2.2){chargeStart??=g.clock;p.charge=clamp((g.clock-chargeStart-.09)/.53,0,1)}else p.charge=0;
    if(receiving&&g.clock>lag&&!tryDash&&rush&&p.energy>=28&&!p.ready&&p.target.t-g.clock<.4&&Math.hypot(p.x-tx,p.y-ty)>1.9&&random()<a.rush*.025){rush(g,0,x,y);tryDash=true}
    if(g.receiver===0&&commit&&!tryHit&&(p.ready||p.cue)&&g.clock>lag){
     let choice=false,depthIntent=0;const rv=g.players.filter(q=>q.team===1),net=rv.filter(q=>Math.abs(q.y)<4.2).length;
     const aim=random()<a.aim?(rv.reduce((s,r)=>s+r.x,0)>0?-1:1)*(.82+random()*.17):random()*.8-.4;
     if(random()<a.mix){if(g.ball.z<1.45&&net&&random()<.63)choice=true;else if(random()<.55){if(engine.canSuper){depthIntent=1}else choice='tactic'}}
     if(strategy==='lob'){choice=true;depthIntent=0;}else if(strategy==='power'){choice=false;depthIntent=0;}else if(strategy==='short'){choice=false;depthIntent=1;}
     if(strategy==='mix'&&rush&&p.energy>=SPECIAL_COST&&p.ready&&random()<a.rush){rush(g,0,aim,0);tryHit=true}
     else {press(g,0,choice,aim,p.charge,depthIntent);p.charge=0;tryHit=true}
    }
   }else {last=-1;tryHit=false;p.charge=0}
   tick(g,1/120,[{x,y}]);
   if(g.rally>previousRally&&g.lastId===0)humanHits++;
   previousRally=g.rally;
   if((g.phase==='point'||g.phase==='end')&&g.clock===0){rally+=g.rally;pts++;if(g.rally>=8)long++}
  }
  if(g.phase==='end'){done++;if(g.score[0]>g.score[1])wins++}else totals.unfinished++;
  mine+=g.score[0];seconds+=g.t;
  for(const [k,v] of Object.entries(g.stats?.shots||{})){strokes[k]=(strokes[k]||0)+v;totals.strokes[k]=(totals.strokes[k]||0)+v}
  totals.rush+=g.stats?.rush.reduce((a,b)=>a+b,0)||0;totals.dash+=g.stats?.dash.reduce((a,b)=>a+b,0)||0;totals.glass+=g.stats?.glass.reduce((a,b)=>a+b,0)||0;
 }
 totals.games+=done;totals.points+=pts;totals.shots+=rally;
 console.log(a.name,l,assistMode?'assist':'manual',strategy,JSON.stringify({games:done,winRate:Math.round(wins/done*100),pointsWon:Math.round(mine/pts*100),shotsPerPoint:+(rally/pts).toFixed(2),longRallies:Math.round(long/pts*100),avgSeconds:Math.round(seconds/done),humanHits,strokes}));
}
console.log('TOTAL',JSON.stringify(totals));
if(totals.unfinished)process.exitCode=1;
