// Seeded, full-length matches using the browser's fixed-step engine.
// Optional arguments: engine path, matches per cell, manual|assist, policy,
// doubles|singles, [serveAware]. The baseline keeps a fixed missed-read rate.
// serveAware is a sensitivity test: on a diagonal serve the receiving proxy
// anticipates the bounce, so reaction delay is 20% shorter and the probability
// of skipping the return is one quarter of baseline. Rally behavior is unchanged.
import {pathToFileURL} from 'node:url';
const engine=process.argv[2]?await import(pathToFileURL(process.argv[2])):await import('../game/engine.js');
const {match,press,tick,rush,SPECIAL_COST}=engine;
const count=Number(process.argv[3]||100);
const movement=process.argv[4]||'manual',strategy=process.argv[5]||'mix',format=process.argv[6]||'doubles';
const serveAware=process.argv[7]==='serveAware';
if((process.argv[7]&&!serveAware)||!Number.isSafeInteger(count)||count<1||!['manual','assist'].includes(movement)||
   !['mix','neutral','power','lob','short','deep'].includes(strategy)||!['singles','doubles'].includes(format)){
  throw new Error('Usage: node tests/balance.mjs game/engine.js 100 manual|assist mix|neutral|power|lob|short|deep doubles|singles [serveAware]');
}
const assistMode=movement==='assist',singles=format==='singles';
const profiles=[
 {name:'nuevo',react:[.25,.46],steer:.58,read:.68,aim:.37,mix:.27,charge:.2,rush:.12},
 {name:'intermedio',react:[.12,.28],steer:.88,read:.86,aim:.72,mix:.62,charge:.5,rush:.35},
 {name:'experto',react:[.055,.15],steer:1,read:.97,aim:.96,mix:.85,charge:.72,rush:.75}
];
let seed=42;
const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
Math.random=random;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const pct=(v,n)=>Math.round(100*v/Math.max(1,n));
const totals={games:0,points:0,shots:0,unfinished:0,close:0,unreturned:0,strokes:{},rush:0,dash:0,glass:0};

function chooseShot(g,a,p,charge){
 const rivals=g.players.filter(q=>q.team===1),net=rivals.filter(q=>Math.abs(q.y)<4.2).length;
 const gap=rivals.reduce((s,r)=>s+r.x,0)>0?-1:1;
 let aim=random()<a.aim?gap*(.82+random()*.17):random()<.52?0:random()*.8-.4;
 let depth=0,lob=false;
 if(strategy==='mix'&&random()<a.mix){
   if(g.ball.z<1.45&&net&&random()<.63)lob=true;
   else if(!net&&charge<.25&&g.ball.z<1.45&&random()<.65)depth=-1;
   else if(random()<.75)depth=1;
 }
 if(strategy==='neutral')aim=0;
 if(strategy==='deep')depth=1;
 if(strategy==='short')depth=-1;
 if(strategy==='lob')lob=true;
 // Super is opportunistic. Fixed policies test repeated placement without a super.
 if(strategy==='mix'&&rush&&p.energy>=SPECIAL_COST&&p.ready&&random()<a.rush&&rush(g,0,aim,-depth))return;
 // Older engines used a positive depth flag only for chiquitas.
 const depthInput=engine.previewAim?depth:depth<0?1:0;
 press(g,0,lob,aim,charge,depthInput);
}
for(const a of profiles.filter(p=>strategy==='mix'||p.name==='intermedio'))for(let l=0;l<3;l++){
 let wins=0,pts=0,mine=0,rally=0,seconds=0,done=0,humanHits=0,strokes={},long=0,close=0,unreturned=0;
 const serves=[0,0],aces=[0,0];
 for(let n=0;n<count;n++){
  seed=71936+n*9127+l*1337+profiles.indexOf(a)*11273;
  const g=match('solo',l,[assistMode,false],false,singles);
  if(g.players.length!==(singles?2:4))throw new Error('Wrong player count for '+format);
  let last=-1,lag=0,tryHit=false,tryDash=false,commit=false,previousRally=0,chargeStart=null,chargeIntent=false;
  for(let i=0;i<120000&&g.phase!=='end';i++){
   const p=g.players[0];let x=0,y=0;
   if(g.phase==='serve'&&g.serverId===0&&g.clock>.3)press(g,0,false,0,.35);
   if(g.phase==='play'){
    if(last!==g.rally){
     last=g.rally;
     lag=a.react[0]+random()*(a.react[1]-a.react[0]);
     const expectingServe=serveAware&&g.ball.serve&&g.receiver===0&&g.returner===0;
     if(expectingServe)lag*=.8;
     tryHit=false;tryDash=false;commit=random()<(expectingServe?1-(1-a.read)*.25:a.read);
     chargeStart=null;
     chargeIntent=strategy==='power'||(strategy!=='lob'&&strategy!=='short'&&random()<a.charge);
    }
    // Only move to the predicted interception after a delayed read.
    // In singles the proxy recovers around the middle instead of guarding a lane.
    const receiving=g.receiver===0&&g.cover===0&&p.target;
    let tx=singles?clamp(g.ball.x*.14,-.52,.52):p.lane*2.35;
    let ty=singles?(g.receiver===0?6.1:5.1):(g.receiver===0?6.4:3.95);
    if(receiving&&g.clock>lag){tx=p.target.x;ty=p.target.y}
    x=clamp((tx-p.x)*3,-1,1)*a.steer;y=clamp((ty-p.y)*3,-1,1)*a.steer;
    if(assistMode){x=0;y=0}
    if(receiving&&commit&&chargeIntent&&!tryHit&&g.clock>lag&&Math.hypot(p.x-tx,p.y-ty)<2.2){
     chargeStart??=g.clock;p.charge=clamp((g.clock-chargeStart-.09)/.53,0,1);
    }else p.charge=0;
    if(receiving&&g.clock>lag&&!tryDash&&rush&&p.energy>=28&&!p.ready&&p.target.t-g.clock<.4&&Math.hypot(p.x-tx,p.y-ty)>1.9&&random()<a.rush*.025){
     rush(g,0,x,y);tryDash=true;
    }
    if(g.receiver===0&&commit&&!tryHit&&(p.ready||p.cue)&&g.clock>lag){
     chooseShot(g,a,p,p.charge);p.charge=0;tryHit=true;
    }
   }else {last=-1;tryHit=false;p.charge=0}
   tick(g,1/120,[{x,y}]);
   if(g.rally>previousRally&&g.lastId===0)humanHits++;
   previousRally=g.rally;
   if((g.phase==='point'||g.phase==='end')&&g.clock===0){
    rally+=g.rally;pts++;if(g.rally>=8)long++;
    serves[g.server]++;
    if(g.rally===1&&g.point===g.server){unreturned++;aces[g.server]++}
   }
  }
  if(g.phase==='end'){
    done++;if(g.score[0]>g.score[1])wins++;
    if(Math.abs(g.score[0]-g.score[1])<=2)close++;
  }else totals.unfinished++;
  mine+=g.score[0];seconds+=g.t;
  for(const [k,v] of Object.entries(g.stats?.shots||{})){
   strokes[k]=(strokes[k]||0)+v;totals.strokes[k]=(totals.strokes[k]||0)+v;
  }
  for(const key of ['rush','dash','glass'])totals[key]+=g.stats?.[key]?.reduce((a,b)=>a+b,0)||0;
 }
 totals.games+=done;totals.points+=pts;totals.shots+=rally;totals.close+=close;totals.unreturned+=unreturned;
 console.log(a.name,l,movement,strategy,format,JSON.stringify({
   ...(serveAware?{serveAware:true}:{}),games:done,winRate:pct(wins,done),pointsWon:pct(mine,pts),shotsPerPoint:+(rally/pts).toFixed(2),
   closePct:pct(close,done),longRallies:pct(long,pts),unreturnedPct:pct(unreturned,pts),
   playerAcePct:pct(aces[0],serves[0]),cpuAcePct:pct(aces[1],serves[1]),
   avgSeconds:Math.round(seconds/done),humanHits,strokes
 }));
}
console.log('TOTAL',JSON.stringify(serveAware?{serveAware:true,...totals}:totals));
if(totals.unfinished)process.exitCode=1;
