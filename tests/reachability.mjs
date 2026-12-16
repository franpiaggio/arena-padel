// Isolated, deterministic shot trials using the real motor and a positioned CPU duo.
// No predicted success proxy: return only counts if the receiver actually hits it.
import {pathToFileURL} from 'node:url';
const engine=process.argv[2]?await import(pathToFileURL(process.argv[2])):await import('../game/engine.js');
const {match,press,tick,rush,SPECIAL_COST}=engine;
const n=Number(process.argv[3]||300);
const singles=process.argv[4]==='singles';
const scenarios=[
 {name:'globo contra red',kind:'lob',depth:[2.15,2.45],y:5.9,aim:.94},
 {name:'globo contra fondo',kind:'lob',depth:[7.35,7.65],y:5.9,aim:.94},
 {name:'globo contra pareja escalonada',kind:'lob',depth:[2.3,7.65],y:5.9,aim:.94},
 {name:'drive suave esquina',kind:'drive',depth:[5.7,5.4],y:5.2,aim:.96,power:.28},
 {name:'drive fuerte esquina',kind:'drive',depth:[5.7,5.4],y:5.2,aim:.96,power:1},
 {name:'drive fuerte al centro',kind:'drive',depth:[5.7,5.4],y:5.2,aim:.0,power:1},
 {name:'remate desde red',kind:'smash',depth:[5.7,5.4],y:2.4,aim:.94,power:1},
 {name:'pelota alta cargada desde fondo',kind:'smash',depth:[5.7,5.4],y:7.5,aim:.94,power:1},
 {name:'súper a esquina',kind:'rush',depth:[5.7,5.4],y:3.6,aim:.94},
 {name:'chiquita contra fondo',kind:'short',depth:[7.3,7.6],y:5.2,aim:.94},
 {name:'chiquita contra red',kind:'short',depth:[2.3,2.6],y:5.2,aim:.94},
];
let seed=42;function random(){return(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296}Math.random=random;
let total=0,errors=0;
for(let level=0;level<3;level++)for (const a of scenarios){
 if(singles&&a.name.includes("pareja"))continue;
 let returned=0,legal=0,avg=0,pressure=0,physical=0;
 for(let i=0;i<n;i++){
  seed=11321+i*233+level*519;
  const g=match('solo',level,[false,false],false,singles);const p=g.players[0];
  Object.assign(p,{x:1.7+(random()-.5)*.5,y:a.y+(random()-.5)*.4,energy:100});g.energy[0]=100;
  g.players[1].x=(singles?0:2.3)+(random()-.5)*1.4;g.players[1].y=-a.depth[0]+(random()-.5)*.9;
  if(!singles){g.players[3].x=-2.3+(random()-.5)*1.4;g.players[3].y=-a.depth[1]+(random()-.5)*.9;}
  // Attack the right-hand lane, swapping the formation on alternate trials.
  if(i%2){g.players[1].x=-g.players[1].x;if(!singles)g.players[3].x=-g.players[3].x;}
  const aim=a.aim*(i%2?-1:1),z=a.kind==='smash'?2.21:1.08;
  Object.assign(g,{phase:'play',receiver:0,last:1,cover:0,rally:1,clock:.2});
  Object.assign(g.ball,{x:p.x+.22,y:p.y-.26,z,vx:0,vy:0,vz:0,bounces:a.kind==='smash'?0:1,serve:false,glass:false,power:0,style:'drive'});
  if(a.kind==='rush')rush(g,0,aim,0);
  else if(a.kind==='short')press(g,0,engine.canSuper?false:'tactic',aim,0,engine.previewAim?-1:1);
  else press(g,0,a.kind==='lob',aim,a.power||0);
  tick(g,1/120);
  if(g.rally!==2)throw Error('shot not launched '+a.name);
  const legalShot=!!g.land;pressure+=g.target?.late||0;
  if(legalShot)legal++;
  const prevent=g.miss;g.miss=false; // count purely physical opportunity separately
  // Preserve the real CPU miss outcome in the next trial-paired clone by only
  // classifying a return after the real contact. Track artificial misses via flag.
  let t=0;
  for(;t<600&&g.phase==='play'&&g.rally===2;t++){
   tick(g,1/120);
  }
  if(legalShot&&g.rally>2){physical++;if(!prevent){returned++;avg+=t/120}}
  if(!legalShot)errors++;
  total++;
 }
 console.log(level,a.name,JSON.stringify({n,legal:Math.round(100*legal/n),returnPct:Math.round(100*returned/Math.max(1,legal)),physicalPct:Math.round(100*physical/Math.max(1,legal)),time:returned?+(avg/returned).toFixed(2):0,late:+(pressure/n).toFixed(2)}));
}
console.log('TOTAL',JSON.stringify({total,errors}));
