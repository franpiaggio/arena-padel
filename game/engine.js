// Team 0 occupies the near half (+y). Team 1 occupies the far half (-y).
// Teammates are two slots apart: 0 & 2 versus 1 & 3.
export const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
export const side=i=>(i&1)?-1:1;
export const SHOTS={serve:'Saque',drive:'Drive',volley:'Volea',lob:'Globo',chiquita:'Chiquita',bandeja:'Bandeja',vibora:'Víbora',smash:'Remate',glass:'Salida de pared',rush:'Remate turbo'};
const shotNames=Object.keys(SHOTS);
export const RUSH_COST=28, SPECIAL_COST=100;
const TAP_WINDOW=.43;
const G=13.8, rand=()=>Math.random()*2-1, ids=[0,1,2,3];
export const SINGLES_HALF=3.6;
const doublesTeams=[[0,2],[1,3]],singlesTeams=[[0],[1]];
const normalizePower=n=>Number.isFinite(n)?clamp(n,0,1):0;
// Extra topspin on a powered drive bends it down before the first bounce.
// Use the same acceleration in the launch solver and the flight predictor.
const fall=power=>G*(1+.3*power);
const diff=[
 {speed:4.17,lag:.34,wobble:1.02,error:.205,pace:10.6,width:3.45,style:'defense'},
 {speed:6.82,lag:.16,wobble:.445,error:.036,pace:13.56,width:4.46,style:'balanced'},
 {speed:7.85,lag:.1,wobble:.24,error:.022,pace:15.25,width:4.62,style:'attack'}
];
// Singles has a narrower court, a central recovery position and its own
// reaction/accuracy curve. Never add an invisible partner to cover a lane.
const singlesDiff=[
 {speed:3.88,lag:.376,wobble:1.20,error:.255,pace:9.84,width:3.31,style:'defense'},
 {speed:6.3,lag:.17,wobble:.46,error:.076,pace:12.25,width:4.05,style:'balanced'},
 {speed:8.40,lag:.076,wobble:.135,error:.012,pace:15.7,width:4.68,style:'attack'}
];
const difficulty=(g,l=g.level)=>(g.singles?singlesDiff:diff)[l];
function player(g,id){
 const team=id&1, lane=side(id)*(id>=2?-1:1);
 let control=-1;
 if(id===0&&g.mode!=='demo')control=0;
 if((g.mode==='local'&&id===1)||(g.mode==='coop'&&id===2))control=1;
 const remote=team===1&&g.mode==='online';
 return {id,team,control,single:g.singles,remote,bot:control<0&&!remote,lane,x:lane*2.5,y:side(id)*6.75,vx:0,vy:0,
   energy:g.energy[id],cpuPower:0,turn:0,dash:0,dashX:0,dashY:0,recover:0,charge:0,swing:0,hand:side(id),high:false,ready:false,readyFor:0,cue:false,tap:0,override:0,sweet:false}
}
export function match(mode='solo',level=1,assists=[false,false],guest=false,singles=false){
 singles=!!singles && mode!=='coop' && mode!=='demo';
 const g={mode,level,guest,singles,halfWidth:singles?SINGLES_HALF:5,teams:singles?singlesTeams:doublesTeams,assists:[...assists],phase:'serve',score:[0,0],players:[],t:0,clock:0,
   server:0,receiver:1,last:0,rally:0,best:0,events:[],seq:0,point:-1,reason:'',flash:0,perfect:0,energy:[42,42,42,42],lobRun:[0,0],cinema:0,stats:{shots:{},perfects:[0,0],rush:[0,0],dash:[0,0],glass:[0,0]},shotText:'',shotTime:0,streak:[0,0]};
 setServe(g);return g;
}
export function onlineMatch(guest,assists,singles=false){return match('online',1,assists,guest,singles)}
function setServe(g){
 const total=g.score[0]+g.score[1],block=Math.floor((total+1)/2);
 g.server=(block+(g.guest?1:0))%2;
 g.serverId=g.singles?g.server:g.server+2*(Math.floor(block/2)%2);
 g.last=g.server;g.lastId=g.serverId;g.receiver=1-g.server;
 g.clock=0;g.rally=0;g.phase='serve';g.target=g.land=null;
 g.frozen=false;g.shotText='';g.shotTime=0;g.serviceLane=(total%2?-1:1)*side(g.server);
 g.returner=g.singles?g.receiver:g.receiver+(total%2?2:0);
 g.players=(g.singles?[0,1]:ids).map(i=>player(g,i));
 for(const id of g.teams[g.server]){
  let p=g.players[id],s=id===g.serverId;
  p.lane=s?g.serviceLane:-g.serviceLane;
  p.x=p.lane*(g.singles?1.5:s?2.25:2.52);p.y=side(id)*(s?8.08:3.45);
 }
 const r=g.players[g.returner];r.y=side(r.id)*7.5;
 if(g.singles){r.lane=-g.serviceLane;r.x=r.lane*1.55;r.y=side(r.id)*7.15}
 else g.players[g.returner^2].y=side(r.id)*5.96;
 g.ball={power:0,style:'serve',z:1.03,vx:0,vy:0,vz:0,bounces:0,serve:true};
 moveBallInHand(g);
}
function moveBallInHand(g){
 const p=g.players[g.serverId];
 g.ball.x=clamp(p.x+side(g.server)*.34,.12-g.halfWidth,g.halfWidth-.12);g.ball.y=p.y-side(g.server)*.18
}
function sound(g,type,x=0,y=0,z=0){
 g.events.push({n:++g.seq,type,x,y,z,t:g.t});if(g.events.length>8)g.events.shift()
}
function point(g,i,reason){
 if(g.mode==='demo'){setServe(g);return}
 g.score[i]++;g.point=i;
 g.streak[i]++;g.streak[1-i]=0;
 for(const p of g.players){g.energy[p.id]=clamp(p.energy+(p.team===i?5:11),0,100);p.energy=g.energy[p.id]}
 g.clock=0;g.reason=reason;
 g.phase=g.score[i]>=7&&g.score[i]-g.score[1-i]>=2?'end':'point';
 g.best=Math.max(g.best,g.rally);
 for(const p of g.players){p.cue=p.ready=false;p.vx=p.vy=p.tap=0}
 sound(g,g.phase==='end'?'end':'point');
}
// Used for both live physics and interception prediction. Predict without mutating the rally.
function advance(b,dt,dir,on,halfWidth){
 const old=b.y,gravity=b.bounces?G:fall(b.power);
 b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt-gravity*dt*dt/2;b.vz-=gravity*dt;
 if(old*b.y<=0 && b.z<.95) return 'Red';
 if(b.z<=0){
   if(++b.bounces>1)return 'Doble pique';
   if(b.y*dir<=0)return 'Corta';
   if(b.serve&&(b.y*dir>7.05||Math.sign(b.x)===b.from))return 'Falta de saque';
   const cut=['bandeja','chiquita','vibora','volley'].includes(b.style),kick=b.style==='smash'||b.style==='rush';
   const bounce=cut?(b.style==='chiquita'?.46:.58):b.style==='lob'?.44:kick?.79:.72;
   b.vz=-b.vz*bounce;b.z=-b.z*bounce;b.vy*=cut?.73:b.style==='lob'?.51:kick?.91:.82;b.vx*=kick?.88:.82;
   if(b.style==='vibora')b.vx+=Math.sign(b.vx||b.x)*1.5;
   if(on)on('bounce');
 }
 for(const axis of ['x','y']){
   const m=axis==='x'?halfWidth:10;
   if(Math.abs(b[axis])>m){
     if(!b.bounces)return 'Fuera';
     if(b.z>3.1)return 'Por arriba del vidrio';
     b[axis]=Math.sign(b[axis])*(2*m-Math.abs(b[axis]));
     b['v'+axis]*=b.style==='vibora'&&axis==='x'?-.93:-.77;b.vz*=.95;b.glass=true;
     if(on)on('glass');
   }
 }
 if(b.bounces&&b.y*dir<0)return 'Vuelve por la red';
 return '';
}
// Only the receiver decides contact. Both sides know roughly how much of
// the journey the receiver will have recovered by the time it reaches the net.
function recoveredFlight(b,rttMs){
 if(!Number.isFinite(rttMs)||rttMs<=0||b.style==='rush'||!b.vy)return 0;
 const net=Math.abs(b.y/b.vy);
 return Math.max(0,Math.min(5,Math.round(rttMs*.06),Math.floor((net-.05)*20)))/120;
}
function syncFlight(g,rttMs,outbound){
 if(!Number.isFinite(rttMs)||rttMs<=0||g.ball.style==='rush')return;
 const net=Math.abs(g.ball.y/g.ball.vy);
 const credit=recoveredFlight(g.ball,rttMs);
 if(outbound){
  // Our opponent hits at T, then the return travels back over the network.
  // Pace only this non-authoritative preview, so it reaches their racket
  // when the return arrives instead of flying past and snapping backwards.
  const duration=clamp(net+.11,.27,.72);
  const lag=Math.min(.105,duration*.21,rttMs/1000-credit);
  if(lag>0)g.flightSync={elapsed:0,start:.025,duration,adjust:-lag};
 }else if(credit>0){
  // Recover the same integer number of steps as before, with a continuous
  // velocity at both ends. Finish before any possible net or court contact.
  g.catchUp=credit;
  const duration=Math.floor(Math.min(.35,net-credit-.035)*120)/120;
  g.flightSync={elapsed:0,start:0,duration,adjust:credit};
 }
}
const ease=u=>u*u*(3-2*u);
function flightStep(g,dt){
 const f=g.flightSync;
 if(!f)return dt;
 const prev=clamp((f.elapsed-f.start)/f.duration,0,1);
 f.elapsed+=dt;
 const next=clamp((f.elapsed-f.start)/f.duration,0,1);
 const change=f.adjust*(ease(next)-ease(prev));
 if(f.adjust>0)g.catchUp=f.adjust*(1-ease(next));
 if(next>=1-1e-9){g.flightSync=null;g.catchUp=0}
 g.clock+=change;
 return dt+change;
}
// Forecast playable contacts along the flight, including returns off both walls.
function plan(g){
 const ball={...g.ball}, team=g.receiver, dir=side(team);
 const d=difficulty(g), options=[];
 g.land=g.target=null;g.frozen=false;g.catchUp=0;g.flightSync=null;
 for(let j=1;j<395;j++){
  if(advance(ball,1/120,dir,null,g.halfWidth))break;
  if(!g.land&&ball.bounces)g.land={x:ball.x,y:ball.y};
  if(ball.y*dir<.42||ball.z>2.74||ball.z<.13||(ball.serve&&!ball.bounces))continue;
  options.push({x:ball.x,y:ball.y,z:ball.z,t:j/120,glass:!!ball.glass});
 }
 // Each teammate anticipates its own possible interception, but only one
 // covers the ball. A human may still reach it before the designated player.
 const pair=g.teams[team].map(i=>g.players[i]);
 for(const p of pair){
  const cpu=p.bot&&g.mode!=='demo',opponent=cpu&&team===1&&g.mode!=='local';
  const speed=opponent?d.speed:cpu?6.15:8.45;
  // An opponent already at the net must turn before chasing a deep lob.
  // Keep the same movement estimate and recovery in the live controller.
  const lobChase=ball.style==='lob'&&Math.abs(p.y)<5.35;
  const surprise=lobChase?clamp((5.35-Math.abs(p.y))*.125,0,.42):0;
  const hot=clamp((Math.hypot(g.ball.vy,g.ball.vx)-14)/13,0,1);
  const fastLag=(g.ball.style==='rush'?.175:g.ball.power>.76?.215:0)+hot*.13;
  // A fast shot aimed at the body can be blocked with a short preparation.
  const blockable=cpu&&g.ball.style!=='rush'&&g.ball.power>.76&&g.land&&Math.abs(g.land.x-p.x)<1.35;
  const lag=(opponent?d.lag:cpu?.16:.055)+(cpu?surprise+fastLag*(blockable?.48:g.singles&&g.level===2?.81:1):surprise*.35);
  // Backpedalling while looking up is substantially slower than stepping
  // forward. Skilled players can spend turbo on recovery instead.
  p.retreat=lobChase;p.retreatRate=cpu?(opponent?[.66,.445,.359][g.level]:.48):.81;
  p.turn=lobChase?(cpu?surprise+.50:.36):0;
  let target=null,minCost=Infinity;
  const zone=ball.serve?7.32:clamp(p.y*dir,2.16,7.1);
  for(let q of options){
   const {x,y,z,t,glass}=q;
   const px=clamp(x-(x>p.x?.52:-.52),.4-g.halfWidth,g.halfWidth-.4),py=clamp(y*dir+.36,.72,9.48)*dir;
   const dist=Math.hypot(p.x-px,p.y-py);
   const retreat=lobChase&&py*dir>p.y*dir+.6?1-p.retreatRate:0;
   const available=Math.max(0,speed*Math.max(t-lag,0)*(1-retreat));
   const reachMargin=ball.serve?.78:.60;
   const late=Math.max(0,dist-available-reachMargin);
   // Prioritize a genuinely reachable intercept over attractive but impossible positions.
   // A flat centered drive can pass a stationary receiver before the
   // contact window has opened. Set up for the glass instead of freezing
   // at a volley that the controller cannot take.
   const fastVolley=cpu&&!ball.bounces&&g.ball.power>.76&&hot>.26;
   const tooEarly=fastVolley?Math.max(0,lag+.095-t)*8+.44:0;
   const cost=tooEarly+late*7.2+Math.abs(zone-py*dir)*.16+Math.abs(z-1.17)*.40+t*.48+dist*.13+(glass?.19:0);
   if(cost<minCost){minCost=cost;target={x:px,y:py,t,wx:x,wy:y,dist,z,late,margin:available+reachMargin-dist,glass}}
  }
  p.target=target;p.react=lag;p.speed=speed;
  const x=g.land?.x??target?.wx??0;
  p.cost=minCost+Math.max(0,-x*p.lane)*.61-(p.control>=0?.38:0);
 }
 // On a serve the diagonal receiver takes the return. Keep the other
 // CPU out of a human's lane on ordinary ground strokes.
 let cover=g.singles||pair[0].cost<=pair[1].cost?pair[0]:pair[1];
 if(g.ball.serve)cover=g.players[g.returner];
 else if(!g.singles&&pair[0].control>=0&&pair[1].bot){
   const [human,mate]=pair,x=g.land?.x??0;
   if((human.target?.late??9)<.65&&((human.target?.dist??9)<2.0||x*human.lane>.45&&Math.abs(human.x-x)<4.4))cover=human;
   else if(x*mate.lane>1.1&&(mate.target?.late??9)<(human.target?.late??9)+.65)cover=mate;
 }
 g.cover=cover.id;g.target=cover.target;
 const opponent=cover.bot&&team===1&&g.mode!=='local';
 for(const q of pair){q.cpuPower=0;q.dashPlan=false;if(q.bot)q.charge=0}
 if(cover.bot&&!g.ball.serve&&g.target&&g.target.margin>.55&&g.target.dist<2.8){
  const skill=opponent?g.level:1;
  const high=g.target.z>1.65;
  if(Math.random()<(high?.49+.14*skill:.29+.11*skill))cover.cpuPower=high?.63+.11*skill:g.singles&&skill===2?0.75:.35+.14*skill;
 }
 if(cover.bot&&g.mode!=='demo'&&g.target){
   const skill=opponent?g.level:1;
   if(!g.ball.serve&&cover.energy>=RUSH_COST&&g.target.late>.32&&g.target.dist>3.1&&Math.random()<[.00,.08,.17][skill])cover.dashPlan=true;
   const hot=clamp((Math.hypot(g.ball.vx,g.ball.vy)-14)/14,0,1);
   const jitter=(opponent?d.wobble:.42)*(1+hot*.75)*(g.singles&&g.ball.serve?.86:1);
   g.target.x=clamp(g.target.x+rand()*jitter,.4-g.halfWidth,g.halfWidth-.4);
   g.target.y=clamp(g.target.y*dir+rand()*jitter*(g.ball.style==='lob'?.80:.40),.68,9.52)*dir;
 }
 const pressure=Math.max(0,(Math.abs(g.land?.x||0)*5/g.halfWidth-2.6)/2);
 const speedBonus=Math.max(0,(Math.hypot(g.ball.vx,g.ball.vy)-12)/9);
 const stretch=Math.max(0,-(g.target?.margin??0)/2.5);
 const wrongFoot=g.ball.style==='lob'&&Math.abs(cover.y)<4.6?clamp((4.6-Math.abs(cover.y))/3.7,0,1):0;
 const chargedPressure=g.ball.style==='rush'?0:g.ball.power*g.ball.power*(.085+.045*pressure);
 const risk=.06*pressure+.085*speedBonus+.13*stretch+.14*wrongFoot+chargedPressure+(g.ball.style==='rush'?.10:g.ball.smash?.06:0);
 const fatigue=Math.min(.075,g.rally*.003);
 // Unforced errors remain, but pressure should mostly come from a missed real intercept.
 const miss=opponent?d.error+(risk+fatigue)*(g.singles&&g.level===2?.49:1.12-.20*g.level):.035+risk*.30+fatigue*.3;
 g.miss=cover.bot&&g.mode!=='demo'&&!g.ball.serve&&Math.random()<Math.min(.86,miss);
 g.aiHit=(g.target?.t??1)-.034+(opponent?rand()*d.wobble*.13:0);
 const rivals=opponents(g,team);
 g.lob=Math.random()<(rivals.some(p=>Math.abs(p.y)<4.0)?.45:.075);
}
function range(b,p){
 // A stretched sprinting player or a ball arriving very fast has a smaller
 // contact window. Humans retain a little generous reach; the CPU cannot
 // swipe at the ball from across the court.
 const h=b.z,low=h<.52,high=h>2.25,fast=clamp((Math.hypot(b.vx,b.vy)-13)/16,0,1);
 const radius=(b.serve?1.0:(low?.88:high?.89:1))*(1-(p.control>=0?.15:.29)*fast)*(p.dash>0?.94:1);
 // Singles uses a narrower court. Keep slow balls forgiving and require
 // cleaner contact when facing high-speed drives, especially crosscourt.
 const assist=p.control>=0?1.08*(1-(p.single&&!b.serve?.31:0)*fast):1;
 return Math.hypot((p.x-b.x)/(1.56*radius*assist),(p.y-b.y-.26*side(p.id))/(1.34*radius*assist));
}
export function inReach(g,id){
 const b=g.ball,p=g.players[id];
 return g.phase==='play'&&g.receiver===p.team&&b.y*side(id)>.06&&b.z>.075&&b.z<(p.control>=0?2.79:2.68)&&
  (!b.serve||!!b.bounces&&id===g.returner)&&range(b,p)<1;
}
// Keep the CPU's original read of the opposite team independent of the
// latency compensation used to draw an online opponent.
function opponents(g,team){
 return g.teams[1-team].map(i=>g.players[i].read||g.players[i]);
}
function aimCPU(g,p,lob){
 const pair=opponents(g,p.team);
 const active=p.team===1&&g.mode!=='local',level=active?g.level:1,d=difficulty(g,level);
 // Work the open lane, mixing in lobs behind the player at the net.
 const space=x=>Math.min(...pair.map(r=>Math.hypot((r.x-x)*1.1,(Math.abs(r.y)-7)*.45)));
 let target=rand()>0?1:-1;
 if(!g.singles&&active&&g.mode==='solo'&&level<2&&Math.random()<.36)target=pair[0].lane;
 else if(Math.random()<.34+.23*level)target=space(3.9)>space(-3.9)?1:-1;
 if(lob){
  // Lob the exposed zone rather than the lane label: partners may cross.
  const net=pair.reduce((a,b)=>Math.abs(a.y)<Math.abs(b.y)?a:b);
  const back=pair.find(r=>r!==net);
  target=back&&Math.abs(net.y)<4.7&&Math.abs(back.y)>5.3?(net.x>=0?1:-1):space(3.9)>space(-3.9)?1:-1;
 }
 const depth=lob?9.12:clamp(6.6+rand()*(1.5+level*.58),3.1,9.1);
 return [target*d.width*(active&&level===2?.72+.28*Math.random():.32+.68*Math.random()),depth];
}
function addEnergy(g,p,delta){p.energy=clamp(p.energy+delta,0,100);g.energy[p.id]=p.energy}
function cpuShot(g,p,q){
 const b=g.ball,level=p.team===1&&g.mode!=='local'?g.level:1;
 const rivals=opponents(g,p.team);
 const net=rivals.filter(r=>Math.abs(r.y)<4.7).length;
 const attack=g.singles&&level===2;
 if(p.energy>=SPECIAL_COST&&q>.56&&b.z>.65&&Math.abs(p.y)<(attack?6.35:5.6)&&Math.random()<(attack?0.53:[.08,.17,.37][level]))return 'rush';
 if(g.lob&&b.z<1.6&&(level!==2||Math.random()<.85))return 'lob';
 if(b.z>1.65&&!b.bounces){if(Math.abs(p.y)<5.05&&q>.60&&p.cpuPower>.5&&Math.random()<.36+.16*level)return 'smash';return 'tactic'}
 if(b.z<1.45&&Math.random()<(net===0?.36:net===1?.18:.08)*(level===2?1.15:level===0?.70:1))return 'tactic';
 return 'drive';
}
// Positive depth always means away from the hitter, including a far-side J2.
// Freeze both axes on release. The input queue may meet the ball a few ticks later.
const wantsDrop=(b,power,depth)=>depth<-.45 && power<.32 && b.z<1.55 && !b.glass;
function serviceTarget(g,p,aim,depth) {
 const lane=Math.sign(p.x);
 return [-lane*clamp(2.7-aim*lane*1.5,1.2,4.2)*g.halfWidth/5,
         5.95+depth*(depth>0?.78:1.56)];
}
function userTarget(g,p,style,aim,depth,quality,power) {
 const w=g.halfWidth/5, reach=3.64+quality*.85;
 const centered=Math.abs(aim)<.08;
 let x=centered?(Math.abs(depth)>.12?0:-p.x*.52):aim*reach*w;
 let y=6.25+quality*1.12;
 if(style==='lob')y=8.15+quality*1.14;
 if(style==='smash')y=clamp(3.35+(Math.abs(p.y)-2)*.55,3.6,6.1);
 if(style==='chiquita')y=2.8+1.05*(1-quality);
 if(style==='bandeja'||style==='vibora')y=8.37;
 if(style==='volley')y=6.85+.65*quality;
 if(style==='glass')y=7.6+.7*quality;
 if(style==='rush')y=7.93;
 if(style==='drive')y+=.55*power;
 if(style==='rush'||style==='vibora')x*=style==='rush'?1.13:1.06;
 const hard=style==='smash'||style==='rush';
 const deep=style==='lob'?9.6:hard?8.68:9.05+quality*.36;
 const short=style==='lob'?6.55:style==='chiquita'?2.57+(1-quality)*.81:
   hard?3.14:style==='bandeja'||style==='vibora'?4.85:3.44+power*.93;
 y+=Math.abs(depth)*((depth>0?deep:short)-y);
 x=clamp(x,-4.68*w,4.68*w);
 if(style==='drive'&&power>.82&&quality<.22&&Math.abs(aim)>.88)x=aim*5.22*w;
 return [x,y];
}
export function previewAim(g,p,aim,depth){
 if(!g||p.control<0)return null;
 const serve=g.phase==='serve';
 if(serve?g.serverId!==p.id:g.phase!=='play'||p.team!==g.receiver)return null;
 const incoming=g.ball;
 // Use predicted contact height while the incoming ball is still in flight.
 const b=p.ready||!p.target||serve?incoming:{...incoming,z:p.target.z,bounces:
  incoming.serve||p.target.glass?1:incoming.bounces,glass:incoming.glass||p.target.glass};
 const high=b.z>1.65&&!b.bounces, power=p.charge||0;
 const style=high?(power>.42&&Math.abs(p.y)<6.25?'smash':'bandeja'):
   wantsDrop(b,power,depth)?'chiquita':b.glass?'glass':!b.bounces?'volley':'drive';
 const [x,y]=serve?serviceTarget(g,p,aim,depth):userTarget(g,p,style,aim,depth,.85,power);
 return {x,y:-side(p.id)*y};
}
function hit(g,id,request,aim,quality,power=0,depthIntent=0){
 const b=g.ball,p=g.players[id],team=p.team,dir=side(id),serve=g.phase==='serve';
 if(serve)moveBallInHand(g);
 let lob=request===true||request==='lob';
 const high=b.z>1.65&&!b.bounces,perfect=quality>.76&&!serve;
 const short=wantsDrop(b,power,depthIntent);
 let style=serve?'serve':lob?'lob':request==='smash'&&high?'smash':request==='tactic'||short?(high?(quality>.71&&Math.abs(p.y)<5.3?'vibora':'bandeja'):'chiquita'):high?(power>.42&&Math.abs(p.y)<6.25?'smash':quality>.71&&Math.abs(p.y)<5.3?'vibora':'bandeja'):b.glass?'glass':!b.bounces?'volley':'drive';
 if(request==='rush'&&!serve&&p.energy>=SPECIAL_COST){style='rush';lob=false;addEnergy(g,p,-SPECIAL_COST);g.stats.rush[team]++;g.cinema++}
 const smash=style==='smash'||style==='rush';
 p.hand=b.x>=p.x?1:-1;p.swing=.24;p.high=high||b.z>1.58;
 p.recover=smash?.20:power>.78?.13:0;
 if(!serve&&style!=='rush'){addEnergy(g,p,12+(perfect?15:0)+(style==='glass'?7:0));if(perfect)g.stats.perfects[team]++}
 if(style==='glass')g.stats.glass[team]++;
 g.stats.shots[style]=(g.stats.shots[style]||0)+1;
 g.lobRun[team]=style==='lob'?Math.min(3,g.lobRun[team]+1):Math.max(0,g.lobRun[team]-.6);
 if(p.bot)p.charge=0;
 g.shotText=SHOTS[style]+(perfect?' · PERFECTO':'');g.shotTime=.85;
 for(const q of g.players){q.cue=false;q.ready=false;q.sweet=false;q.readyFor=0;q.tap=0}
 let tx,ty;
 if(serve){
  [tx,ty]=serviceTarget(g,p,aim,depthIntent);lob=false;
 }else if(g.mode==='demo'){
  tx=rand()*4.45;ty=6.5+rand()*1.85;
 }else if(p.bot){
  [tx,ty]=aimCPU(g,p,lob);
  if(style==='smash')ty=clamp(3.35+(Math.abs(p.y)-2)*.55,3.6,6.1);
  if(style==='chiquita'){ty=2.8+1.05*(1-quality);tx=clamp(tx,-4.12,4.12)}
  if(style==='bandeja'||style==='vibora'){ty=8.55;tx=clamp(tx*(style==='vibora'?1.08:.88),-4.75,4.75)}
  if(style==='volley')ty=6.85+.65*quality;
  if(style==='glass')ty=7.6+.7*quality;
  if(style==='rush'){ty=7.93;tx=clamp(tx*1.16,-4.72,4.72)}
  if(style==='drive')ty+=.65*power;
  if(g.singles&&g.level===2&&['drive','volley','rush','smash'].includes(style)){
   const rival=g.players[0];
   if(Math.abs(rival.x)>.3||Math.abs(rival.vx)>2)
    tx=(rival.x+rival.vx*.1>0?-1:1)*(4.22+.40*Math.random());
   if(style==='rush')ty=5.85+Math.random()*1.35;
  }
  tx*=g.halfWidth/5;
 }else{
  [tx,ty]=userTarget(g,p,style,aim,depthIntent,quality,power);
 }
 if(lob||style==='chiquita'||style==='vibora'||style==='bandeja')power=0;
 if(style==='rush')power=1;
 const gravity=fall(power);
 const depth=Math.abs(b.y)+ty, cpuPace=team===1&&g.mode!=='local'?difficulty(g).pace:12.6;
 const pace=(serve?11.7:g.mode==='demo'?12.7:p.bot?cpuPace+rand()*.9:12.2+quality*3.6)+(style==='smash'?2.5+3.6*clamp((6.9-Math.abs(p.y))/4.6,0,1):style==='rush'?4.8:0);
 const speed=pace*(1+.46*power)*(style==='rush'?1.26:style==='bandeja'?.88:style==='vibora'?1.09:style==='chiquita'?.69:style==='glass'?1.05:1);
 let flight=lob?clamp(1.36+depth*.022+(1-quality)*.16,1.64,1.96):clamp(depth/speed,.43-.065*power,1.62);
 const frac=Math.abs(b.y)/depth;
 const clearance=smash?1.035:style==='chiquita'?1.04:style==='bandeja'||style==='vibora'?1.18:1.18-.07*power;
 // Height at net for z(t)=z0(1-t)+g*T^2*t(1-t)/2.
 const need=Math.sqrt(2*Math.max(0,clearance-b.z*(1-frac))/(gravity*frac*(1-frac)));
 if(need>flight)flight=Math.min(1.86,need);
 Object.assign(b,{vx:(tx-b.x)/flight,vy:-dir*depth/flight,vz:gravity*flight/2-b.z/flight,power,style,bounces:0,serve,glass:false,from:Math.sign(p.x),smash});
 g.rally++;g.last=team;g.lastId=id;g.receiver=1-team;g.phase='play';g.clock=0;g.perfect=perfect?.42:0;
 g.flash=smash?.15:.08;
 sound(g,style==='rush'?'rush':power>=.9?'power':smash?'smash':lob?'lob':style==='chiquita'||style==='bandeja'||style==='vibora'?'slice':perfect?'sweet':'hit',b.x,b.y,b.z);
 plan(g);
 if(g.mode==='online'&&team===0)syncFlight(g,g.peerRttMs,true);
}
export function press(g,control,lob=false,aim=0,power=0,depthIntent=0){
 if(!g||!['play','serve'].includes(g.phase))return;
 const p=g.players.find(p=>p.control===control);
 if(!p)return;
 if(g.phase==='serve'){
  if(g.serverId===p.id)hit(g,p.id,false,clamp(aim,-1,1),0,lob?0:normalizePower(power),clamp(depthIntent,-1,1));
  return;
 }
 if(p.team!==g.receiver||p.swing>0)return;
 p.tap=TAP_WINDOW;p.queuedPower=lob===true||lob==='lob'||lob==='tactic'?0:normalizePower(power);p.queuedLob=lob;p.queuedAim=clamp(aim,-1,1);p.queuedDepth=clamp(depthIntent,-1,1);
}
// Called from the input event. When the ball is already playable, the far
// device can start receiving a shot immediately, before the next frame.
// Early swings still go through the normal fixed-step contact buffer.
export function takeOnlineShot(g,control) {
 if(g.mode!=='online'||g.phase!=='play'||g.receiver!==0)return false;
 const p=g.players.find(p=>p.control===control);
 if(!p||p.swing>0||p.tap!==TAP_WINDOW||!inReach(g,p.id))return false;
 const q=contactQuality(g,p,0);
 hit(g,p.id,p.queuedLob,p.queuedAim,q,p.queuedPower,p.queuedDepth);
 return true;
}
function contactQuality(g,p,buffered) {
 return clamp(1-Math.max(0,buffered-.085)*1.8-Math.max(0,range(g.ball,p)-.45)*.91-(p.dash>0?.10:0),0,1);
}
export function canSuper(g,p){return !!(g&&p&&g.phase==='play'&&p.energy>=SPECIAL_COST&&p.team===g.receiver&&!p.swing&&!p.dash&&range(g.ball,p)<1.7&&g.ball.z<3.1&&(!g.ball.serve||g.ball.bounces))}
export function rush(g,control,x=0,y=0){
 if(!g||g.phase!=='play')return false;
 const p=g.players.find(p=>p.control===control);
 if(!p||p.dash>0||p.swing>0)return false;
 // A full meter commits the button to Super. Proximity controls the
 // highlight only. An early press uses the ordinary shot buffer and pays
 // at contact, never falling through to a movement command.
 if(p.energy>=SPECIAL_COST){
  if(p.team!==g.receiver)return false;
  press(g,control,'rush',x,1,-side(p.id)*y);return true;
 }
 if(p.energy<RUSH_COST)return false;
 if(Math.hypot(x,y)<.15){const t=p.team===g.receiver?p.target:null;x=t?t.x-p.x:0;y=t?t.y-p.y:-side(p.id)}
 return dashPlayer(g,p,x,y);
}
function dashPlayer(g,p,x,y){
 const len=Math.hypot(x,y)||1;
 p.dashX=x/len;p.dashY=y/len;p.dash=.29;p.charge=0;addEnergy(g,p,-RUSH_COST);g.stats.dash[p.team]++;
 sound(g,'dash',p.x,p.y,.25);return true;
}
function confine(g,p){
 const dir=side(p.id);
 if(g.phase==='serve'&&g.serverId===p.id){
  p.x=p.lane*clamp(p.x*p.lane,.55,g.halfWidth-.42);
  p.y=dir*clamp(p.y*dir,7.13,9.48);
 }else{
  p.x=clamp(p.x,.4-g.halfWidth,g.halfWidth-.4);p.y=dir*clamp(p.y*dir,.68,9.52);
 }
}
function velocity(p,dx,dy,speed,dt,direct){
 const rate=speed/Math.max(direct?1:speed*.073,Math.hypot(dx,dy));
 const k=direct?1:1-Math.exp(-dt*29);
 p.vx+=(dx*rate-p.vx)*k;p.vy+=(dy*rate-p.vy)*k;
 p.x+=p.vx*dt;p.y+=p.vy*dt;
}
function followRemote(g,p,dt){
 const n=p.net;
 if(!n||dt<=0){p.vx=p.vy=0;return}
 if(p.read){
  const r=p.read;
  velocity(r,n.x-r.x,n.y-r.y,10,dt,false);
  confine(g,r);
 }
 // A short feed-forward step compensates for the ease-in, without adding
 // an interpolation buffer. Stop projecting after a lost or stale update.
 const age=g.t-n.t, tau=n.tau;
 // On a direct connection compensate part of the measured one-way trip.
 // Limit the extra reach to 22 cm, and withdraw it across missed updates.
 const travel=n.travel*clamp((.115-age)/.065,0,1);
 let lead=Math.min(n.limit,age+tau-dt/2+travel);
 if(n.tracking){
  // Vary the correction, not the pace of a confirmed run. Fade the
  // velocity term at the prediction horizon if a burst of updates is lost.
  const elapsed=age+n.shift+n.travel;
  lead=Math.min(n.limit,elapsed)+(tau-dt/2)*clamp((n.limit-elapsed)/dt,0,1);
 }
 lead*=clamp((.30-age)/.09,0,1);
 let dx=n.x+n.vx*lead-p.x,dy=n.y+n.vy*lead-p.y;
 // Never coast through a reversal when a snapshot supersedes the old run.
 if((n.tracking||n.reverseX)&&age<.12&&dx*n.vx<0)dx=0;else n.reverseX=false;
 if((n.tracking||n.reverseY)&&age<.12&&dy*n.vy<0)dy=0;else n.reverseY=false;
 const distance=Math.max(.001,Math.hypot(dx,dy));
 const speed=clamp(Math.max(Math.hypot(n.vx,n.vy),8+distance*5),11,16);
 const blend=Math.min(1-Math.exp(-dt/tau),speed*dt/distance);
 p.vx=dx*blend/dt;p.vy=dy*blend/dt;
 p.x+=p.vx*dt;p.y+=p.vy*dt;
}
function movePlayer(g,p,dt,controls){
 const dir=side(p.id),me=p.team===g.receiver,serve=g.phase==='serve';
 const human=p.control>=0,inp=human?controls?.[p.control]:null;
 const h=inp?.x||0,v=inp?.y||0,steering=!!(h||v);
 p.recover=Math.max(0,p.recover-dt);p.turn=Math.max(0,p.turn-dt);
 if(p.swing>0){p.swing+=dt*2.9;if(p.swing>=1)p.swing=0}
 if(steering)p.override=.14;else p.override=Math.max(0,p.override-dt);
 // Manual mode always uses the requested velocity. Releasing the stick stops
 // immediately, and an explicit input also overrides any optional assistance.
 if(p.bot&&p.dashPlan&&me&&g.cover===p.id&&p.target&&g.clock>=p.react){p.dashPlan=false;if(p.energy>=RUSH_COST&&Math.hypot(p.target.x-p.x,p.target.y-p.y)>2.9)dashPlayer(g,p,p.target.x-p.x,p.target.y-p.y)}
 if(p.dash>0){velocity(p,p.dashX,p.dashY,16,dt,true);p.dash=Math.max(0,p.dash-dt);confine(g,p);return}
 if(human&&(!g.assists[p.control]||steering||p.override>0||serve)){
  velocity(p,h,v,8.65*(1-.32*p.charge)*(p.recover>0?.72:1)*(me&&p.retreat&&v*dir>0?p.retreatRate:1),dt,true);
 }else if(p.remote){
  followRemote(g,p,dt);
 }else if(!serve){
  let tx=p.lane*2.33,ty=dir*6.23,speed=5.55;
  const mate=g.players[p.id^2];
  const intercept=me&&g.cover===p.id&&p.target;
  if(p.bot)p.charge=intercept?p.cpuPower*clamp((.48-(p.target.t-g.clock))/.48,0,1):0;
  if(intercept){
   if(g.clock<p.react){tx=p.x;ty=p.y}
   else{tx=p.target.x;ty=p.target.y;speed=p.speed}
  }else{
   const attack=!me&&g.rally>=1,partnerChiquita=attack&&g.ball.style==='chiquita',pushedBack=me&&g.ball.style==='lob';
   const offset=clamp(g.ball.x*.19,-.64,.64);
   tx=p.lane*(attack?2.09:2.4)+offset;
   const role=p.team===1&&g.mode!=='local'&&p.bot?difficulty(g).style:'balanced';
   ty=dir*(attack?(g.ball.serve?4.55:partnerChiquita?2.85:role==='defense'?4.55:role==='attack'?3.24:3.72):pushedBack?7.22:role==='defense'?6.35:5.94);
   // If a pair has repeatedly been lobbed, stop blindly crowding the net.
   if(attack&&p.bot&&!g.ball.serve){const hedge=g.lobRun[1-p.team];ty+=dir*(.45*(p.id>=2?1:0)+Math.min(1.35,hedge*.43))}
   if(g.singles){tx=clamp(g.ball.x*.22,-.69,.69);ty+=dir*.62}
   else if(Math.abs(mate.x-tx)<1.42)tx=p.lane*3.36;
   if(human)ty=dir*(g.singles?(attack?5.18:6.3):attack?(partnerChiquita||g.ball.style==='lob'?3.2:4.45):pushedBack?7.1:5.95);
  }
  velocity(p,tx-p.x,ty-p.y,speed*(1-.32*p.charge)*(p.recover>0?.72:1)*(me&&p.retreat&&(ty-p.y)*dir>0?p.retreatRate:1),dt,false);
 }else{p.vx=p.vy=0}
 confine(g,p);
}
function spacePair(g,team,dt){
 const [a,b]=g.teams[team].map(id=>g.players[id]);
 if(a.remote)return;
 // The CPU trades lanes when a person crosses the center. It yields space
 // without displacing either manually controlled player.
 if(g.phase!=='serve'&&a.control>=0&&a.x*a.lane<-.64){
  a.lane*=-1;b.lane=-a.lane;
 }
 const dx=b.x-a.x,dy=b.y-a.y,r=Math.hypot(dx,dy);
 if(r<1.47&&b.bot){
  const yielding=a.bot&&g.cover===b.id?a:b,sgn=yielding===b?1:-1;
  // A wall or a late serve can still leave a pair overlapping. Do not
  // resolve the full overlap in one network frame.
  const push=g.mode==='online'?Math.min(1.47-r,8.65*dt):1.47-r;
  yielding.x+=sgn*push*(r>.001?dx/r:b.lane);
  yielding.y+=sgn*push*(r>.001?dy/r:0);confine(g,yielding)
 }
}
function contact(g,p,dt){
 p.ready=inReach(g,p.id);p.readyFor=p.ready?(p.readyFor||0)+dt:0;p.sweet=p.ready&&range(g.ball,p)<.67;
 const designated=g.cover===p.id;
 const due=(p.target?.t??-10)-g.clock;
 p.cue=!!(designated&&due<.25&&due>-.07&&range(g.ball,p)<3.8&&
  Math.hypot(p.x-p.target.x,p.y-p.target.y)<2.15);
 if(p.remote||p.team!==g.receiver)return;
 if(p.bot){
  if(!designated||!p.ready||g.miss)return;
  const hot=clamp((Math.hypot(g.ball.vx,g.ball.vy)-13)/15,0,1);
  const level=p.team===1&&g.mode!=='local'?g.level:1;
  const block=p.target?.dist<1.58&&!g.ball.bounces&&g.ball.style!=='rush'&&g.ball.power>.76;
  const readWindow=block?.034+.012*(2-level):.022+(2-level)*.011+hot*(g.ball.style==='rush'?.047:g.ball.power>.76?.08:.062)+(p.recover>0?.035:0)+Math.max(0,range(g.ball,p)-.5)*.043;
  if(p.readyFor<readWindow)return;
  if(g.clock>=p.react&&(g.clock>=g.aiHit||g.ball.glass)){
   const mate=g.players[p.id^2];
   if(mate?.control>=0&&inReach(g,mate.id)&&g.clock<g.aiHit+.125)return;
   const q=clamp(.79+(p.team===1?g.level*.035:0)-Math.max(0,range(g.ball,p)-.42)*.36,0,1);
   const shot=cpuShot(g,p,q);hit(g,p.id,shot,0,q,shot==='smash'?Math.max(.6,p.cpuPower):shot==='drive'?p.charge:0);
  }
  return;
 }
 if(p.tap<=0)return;
 if(g.singles&&p.ready&&!g.ball.serve){
  const pressure=clamp((Math.hypot(g.ball.vx,g.ball.vy)-16)/14,0,1);
  if(p.readyFor<pressure*0.048)return;
 }
 p.tap-=dt;
 if(p.ready){
  const buffered=TAP_WINDOW-p.tap;
  const q=contactQuality(g,p,buffered);
  if(!g.assists[p.control]||!designated||due<.08||g.ball.glass||p.tap<=dt)hit(g,p.id,p.queuedLob,p.queuedAim,q,p.queuedPower,p.queuedDepth);
 }else if(p.tap<=0&&p.queuedLob!=='rush'){p.swing=.54;p.high=false;sound(g,'miss',p.x,p.y,1)}
}
export function tick(g,dt,controls){
 if(g.phase==='end')return;
 g.clock+=dt;g.t+=dt;g.shotTime=Math.max(0,g.shotTime-dt);g.flash=Math.max(0,g.flash-dt);g.perfect=Math.max(0,g.perfect-dt);
 if(g.phase==='point'){
  if(g.clock>1.55)setServe(g);
  return;
 }
 if(g.phase==='play'&&!g.frozen){
  const b=g.ball;
  const reason=advance(b,flightStep(g,dt),side(g.receiver),type=>sound(g,type,b.x,b.y,b.z),g.halfWidth);
  if(reason){
   // The far client decides its own return. Even at high latency the
   // local player may move until that update arrives.
   if(g.mode==='online'&&g.receiver===1)g.frozen=true;
   else{point(g,['Doble pique','Por arriba del vidrio','Vuelve por la red'].includes(reason)?g.last:g.receiver,reason);return}
  }
 }
 for(const p of g.players)movePlayer(g,p,dt,controls);
 if(g.phase==='serve'){
  // Let the receiving partner yield while the opponent prepares to serve.
  if(g.mode==='online'&&!g.singles&&g.server===1)spacePair(g,0,dt);
  const p=g.players[g.serverId];moveBallInHand(g);
  p.ready=true;
  if(p.bot&&g.clock>(g.mode==='demo'?.25:1.55))hit(g,g.serverId,false,0,0);
  return;
 }
 if(!g.singles){spacePair(g,0,dt);spacePair(g,1,dt)}
 for(const p of g.players){
  if(g.clock===0)break;
  contact(g,p,dt);
 }
}
// Each device owns one pair. The local player is always at the near end.
export function positions(g){
 return g.teams[0].flatMap(i=>[g.players[i].x,g.players[i].y].map(x=>Math.round(x*100)/100));
}
// Same ordering as positions(). A player holding a stick against the
// glass is stationary in that direction, even if the stick stays down.
export function motion(g){
 return g.teams[0].flatMap(i=>{
  const p=g.players[i],next={id:i,lane:p.lane,x:p.x+p.vx/120,y:p.y+p.vy/120};
  confine(g,next);
  return [Math.round((next.x-p.x)*1200)/10,Math.round((next.y-p.y)*1200)/10];
 });
}
export function exchange(g){
 if(g.phase==='point'||g.phase==='end')return {kind:'point',winner:g.point,reason:g.reason};
 const {x,y,z,vx,vy,vz,serve,smash,from,style}=g.ball, p=g.players[g.lastId];
 return {kind:'shot',stamp:Math.round(g.t*1000),flight:[x,y,z,vx,vy,vz],power:g.ball.power,serve,smash,style,from,who:p.id,hand:p.hand,pair:positions(g),motion:motion(g),sound:g.events.at(-1).type}
}
const valid=(arr,n)=>Array.isArray(arr)&&arr.length===n&&arr.every(x=>Number.isFinite(x)&&Math.abs(x)<80);
function align(g,pair,shot,movement,meta,stamp){
 if(!valid(pair,g.singles?2:4))return false;
 const known=valid(movement,pair.length)&&movement.every(v=>Math.abs(v)<=16);
 for(let j=0;j<g.teams[1].length;j++){
  const p=g.players[1+j*2],prev=p.net,k=j*2;
  const x=clamp(-pair[k],.35-g.halfWidth,g.halfWidth-.35),y=clamp(-pair[k+1],-9.6,-.55);
  if(!g.singles){
   p.read??={id:p.id,lane:p.lane,x:p.x,y:p.y,vx:0,vy:0};
   if(shot){p.read.x=x;p.read.y=y}
  }
  // The CPU reads the court at contact. The sprite follows the latest
  // available snapshot, even if the shot arrives on a slower channel.
  if(meta?.stalePose&&prev)continue;
  const gap=prev?g.t-prev.t:0;
  // HTTP polling can deliver a burst. Never divide by a tiny time delta.
  const infer=!shot&&gap>=.015&&gap<.24;
  const vx=known?-movement[k]:infer?(x-prev.x)/gap:0;
  const vy=known?-movement[k+1]:infer?(y-prev.y)/gap:0;
  const speed=Math.hypot(vx,vy),scale=Math.min(1,16/Math.max(speed,.01));
  // Compare elapsed simulation time, never the absolute clocks of the
  // two devices. A rolling mean absorbs irregular spacing between arrivals.
  // Reset after long gaps, time jumps and the turbo slowdown.
  const timed=known&&Number.isSafeInteger(stamp)&&stamp>=0&&!(g.ball.style==='rush'&&(shot||g.clock<.24));
  const span=timed&&prev?.stamp!=null?(stamp-prev.stamp)/1000:-1;
  const synced=span>=0&&span<.18&&gap<.18&&Math.abs(gap-span)<.08;
  const samples=synced?Math.min(24,prev.samples+1):1;
  const shift=synced?clamp((prev.shift+gap-span)*(1-1/samples),-.04,.04):0;
  // Do not predict an unconfirmed turn. Keep AI reads and the actual
  // contact coordinates on the unmodified snapshot.
  const running=known&&prev&&(gap<.08||synced)&&prev.vx*vx+prev.vy*vy>speed*speed*.6;
  const tracking=running&&synced;
  const tau=tracking?.06:shot&&!known?.014:clamp(gap*.32,.018,.05);
  const travel=running&&Number.isFinite(meta?.rttMs)
   ? Math.min(.032,.22/Math.max(.01,speed),Math.max(0,meta.rttMs)*(tracking?.0005:.00045)) : 0;
  p.net={x,y,t:g.t,tau,travel,vx:vx*scale,vy:vy*scale,stamp:timed?stamp:null,samples,shift,tracking,
   limit:tracking?Math.min(.12,.8/speed):Math.min(.092,(known?.55:.24)/Math.max(.01,speed)),
   reverseX:prev&&gap<.24&&prev.vx*vx<0,reverseY:prev&&gap<.24&&prev.vy*vy<0};
 }
 return true;
}
export function receive(g,msg,meta){
 if(!g||g.phase==='end'||g.mode!=='online')return false;
 if(msg.kind==='pos'&&msg.point===g.score[0]+g.score[1])return align(g,msg.pair,false,msg.motion,meta,msg.stamp);
 if(msg.kind==='point'&&g.receiver===1&&g.phase==='play'&&[0,1].includes(msg.winner)){
  const labels=['Doble pique','Red','Corta','Falta de saque','Fuera','Por arriba del vidrio','Vuelve por la red'];
  if(!labels.includes(msg.reason))return false;
  point(g,1-msg.winner,msg.reason);return true;
 }
 if(msg.kind==='shot'&&g.phase==='point'&&msg.serve)setServe(g);
 if(msg.kind!=='shot'||(g.phase==='serve'?g.server!==1:g.phase!=='play'||g.receiver!==1))return false;
 if(!valid(msg.flight,6)||!valid(msg.pair,g.singles?2:4)||!g.teams[0].includes(msg.who))return false;
 const [x,y,z,vx,vy,vz]=msg.flight;
 if(Math.abs(x)>g.halfWidth+.1||y<0||y>10.1||vy>=0||z<0||z>3.2)return false;
 const serve=g.phase==='serve';
 g.ball={x:-x,y:-y,z,vx:-vx,vy:-vy,vz,power:normalizePower(msg.power),style:shotNames.includes(msg.style)?msg.style:serve?'serve':msg.smash?'smash':'drive',bounces:0,serve,glass:false,from:msg.from===1?-1:1,smash:!!msg.smash};
 align(g,msg.pair,true,msg.motion,meta,msg.stamp);
 g.lastId=msg.who+1;
 Object.assign(g.players[g.lastId],{swing:.24,high:z>1.58,hand:msg.hand===1?-1:1});
 g.rally++;g.last=1;g.receiver=0;g.phase='play';g.clock=0;
 for(const p of g.players){p.ready=p.cue=false;p.readyFor=0;p.tap=0}
 g.shotText=SHOTS[g.ball.style];g.shotTime=.85;if(g.ball.style==='rush')g.cinema++;
 g.lobRun[1]=g.ball.style==='lob'?Math.min(3,g.lobRun[1]+1):Math.max(0,g.lobRun[1]-.6);
 sound(g,['hit','sweet','smash','lob','power','slice','rush'].includes(msg.sound)?msg.sound:'hit',-x,-y,z);
 plan(g);
 syncFlight(g,meta?.rttMs,false);
 return true;
}
