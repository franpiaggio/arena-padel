import {createScene} from './scene.js';
import {audio} from './audio.js';
import {createCharges} from './charge.js';
import {createCinematic} from './cinematic.js';
import {match, tick, press, rush, clamp, onlineMatch, exchange, receive, positions, motion, takeOnlineShot, SPECIAL_COST, RUSH_COST, canSuper} from './engine.js';
import {openRoom} from './rooms.js';
import {DEFAULT_QUICK_LEVEL,menu,levelPicker,btn,link,modal,help,hud,util,movement,multiplayer,formatPicker,connectionPicker,connectionNote,linkLabel,roomLobby} from './ui.js';

const blank=()=>[{x:0,y:0},{x:0,y:0}];
// Use the full width and depth of the target even on a round thumbstick.
// Movement stays radial. A diagonal release can still reach either corner.
export function aimFromAxes({x,y},team=0){
 const far=Math.max(Math.abs(x),Math.abs(y));
 if(far<.12)return {aim:0,depth:0};
 const gain=Math.min(1,Math.hypot(x,y))/far;
 return {aim:x*gain||0,depth:(team?y:-y)*gain||0};
}
export function stickInput(x,y){
 const radius=Math.hypot(x,y);
 if(radius<=.14)return {x:0,y:0};
 const mag=clamp((radius-.14)/.8,0,1);
 if(Math.abs(x)/radius<.17)return {x:0,y:Math.sign(y)*mag};
 if(Math.abs(y)/radius<.17)return {x:Math.sign(x)*mag,y:0};
 return {x:x/radius*mag,y:y/radius*mag};
}

// Position snapshots are disposable. Force a fresh one on a route change
// and repeat the last stop once so a lost datagram cannot leave a ghost run.
export function createPositionSender(){
 let sentAt=-Infinity,repeatAt=Infinity,previous='',previousRoute,wasMoving=false;
 return (room,g,now)=>{
  const direct=room.direct;
  const interval=room.motionInterval??(direct?16:130);
  if(direct===previousRoute&&now-sentAt<interval)return;
  const pair=positions(g),velocity=motion(g),point=g.score[0]+g.score[1];
  const signature=point+'|'+pair.join(',')+'|'+velocity.join(',');
  if(signature===previous&&direct===previousRoute&&now<repeatAt)return;
  const moving=velocity.some(v=>v!==0);
  sentAt=now;
  if(room.send({kind:'pos',pair,motion:velocity,point,stamp:Math.round(g.t*1000)})===false)return;
  repeatAt=wasMoving&&!moving?now+100:Infinity;
  previous=signature;previousRoute=direct;wasMoving=moving;
 };
}

// An invitation contains only the public room code, never the host ticket or page parameters.
export function roomInviteURL(href,code){
 if(!/^[A-HJ-NP-Z2-9]{6}$/.test(code))return null;
 const {origin,pathname}=new URL(href);
 return origin+pathname+'#sala='+code;
}
export async function shareInvite(url,share,api=navigator,isActive=()=>true){
 const data={title:'Arena Padel',url};
 if(share&&typeof api.share==='function'){
  try{
   if(!api.canShare||api.canShare(data)){
    await api.share(data);
    return 'shared';
   }
  }catch(error){
   // Closing the native share sheet should leave the clipboard alone.
   if(error?.name==='AbortError'||error?.name==='InvalidStateError')return 'cancelled';
  }
 }
 if(!isActive())return 'cancelled';
 try{await api.clipboard.writeText(url);return 'copied'}catch{return 'manual'}
}

export function mount(root, { localRooms = false } = {}){
 const $=q=>root.querySelector(q);
 const screen=$('#screen'),tools=$('#tools'),board=$('#hud'),canvas=$('#court'),status=$('#status');
 const scene=createScene(canvas),cinema=createCinematic(),sfx=audio(),cleanup=new AbortController();
 const on=(el,type,fn)=>el.addEventListener(type,fn,{signal:cleanup.signal});
 const touch=matchMedia('(any-pointer: coarse)').matches||navigator.maxTouchPoints>0;
 const charges=createCharges(()=>{sfx.play('loaded');navigator.vibrate?.(10)});
 const assists=[false,false];
 for(let i=0;i<2;i++)try{assists[i]=localStorage.getItem('rush.assist.'+i)==='1'}catch{}
 const twoPlayers=()=>mode==='local'||mode==='coop';
 let sendPosition=createPositionSender(),direct=true,linkState=null;
 try{direct=localStorage.getItem('rush.connection')!=='relay'}catch{}
 function drawLink(){
  const badge=$('#route');
  if(!badge||!linkState)return;
  badge.dataset.route=linkState.mode;
  badge.textContent=Number.isFinite(linkState.ms)?Math.round(linkState.ms)+' ms':'';
  const detail=$('#pause-route');
  if(detail)detail.textContent=linkLabel(linkState);
 }
 let buttons=touch||innerWidth<710;
 let cup=false,cupStage=0,singles=false;
 // Keep the quick match independent of room, cup and shared-screen choices.
 let quickSingles=false,quickLevel=DEFAULT_QUICK_LEVEL;
 try{
  const saved=JSON.parse(localStorage.getItem('rush.quick'));
  quickSingles=saved?.singles===true;
  if([0,1,2].includes(saved?.level))quickLevel=saved.level;
 }catch{}
 function saveQuick(){
  try{localStorage.setItem('rush.quick',JSON.stringify({singles:quickSingles,level:quickLevel}))}catch{}
 }
 let demo=match('demo'),game=null,mode='solo',difficulty=1,at='home',prev='home',paused=false,guest=false,room=null,code='',rematch=false,remoteWants=false;
 let frame,timer,wake,drawnAt=0,last=performance.now(),acc=0,lastNote='',lastScore='',lastBoard='',lastSound=0;
 let keys=new Set(),pointers=new Map(),stick=blank(),guided=false,energyReady=[false,false];
 const fullEl=()=>document.fullscreenElement||document.webkitFullscreenElement;
 const canFull=document.fullscreenEnabled||document.webkitFullscreenEnabled;
 function toast(msg){status.textContent=msg;clearTimeout(timer);timer=setTimeout(()=>status.textContent='',2650)}
 function drawTools(){
  root.classList.toggle('two',at==='game'&&buttons&&mode==='local');
  root.classList.toggle('coop',at==='game'&&mode==='coop');
  tools.innerHTML=(at==='home'||at==='game')?
   util('sound',sfx.muted?'Activar sonido':'Silenciar',sfx.muted?'mute':'sound')+
   (canFull?util('fullscreen',fullEl()?'Salir de pantalla completa':'Pantalla completa',fullEl()?'small':'full'):'')+
   (at==='game'?util('pause','Pausa','pause'):''):'';
  if(buttons&&at==='game')tools.prepend(tools.lastElementChild)
 }
 function size(){
  for(const q of pointers.values())q.bounds=null;
  buttons=touch||innerWidth<710;
  root.classList.toggle('two',at==='game'&&buttons&&mode==='local');
  root.classList.toggle('coop',at==='game'&&mode==='coop');
  scene.resize(!game,mode==='local',buttons,!!game?.singles);drawnAt=0;
  const k=game?[mode,buttons,game.singles].join('-'):'';
  if(lastBoard!==k){
   drawTools();lastBoard=k;
   board.innerHTML=k?hud(mode,buttons,game.singles):'';
   if(game&&mode==='online')drawLink();
   lastScore=lastNote='';
   resetInput();
  }
 }
 function show(name,content){
  at=name;screen.innerHTML=content;drawTools();size();
  if(name!=='game')resetInput()
 }
 function resetInput(){
   charges.clear();keys.clear();pointers.clear();stick=blank();
   if(game)for(const p of game.players)p.aimPreview=null;
   board.querySelectorAll('.hit').forEach(el=>{el.style.removeProperty('--fill');el.classList.remove('charging','loaded')});
   board.querySelectorAll('.stick i').forEach(el=>el.style.transform='');
   board.querySelectorAll('.pushed').forEach(el=>el.classList.remove('pushed'));
 }
 function leave(){
  cancelWake();
  if(room){room.close();room=null}
  guest=paused=rematch=remoteWants=false;code='';linkState=null;game=null;resetInput()
 }
 function home(){
  leave();cup=false;cupStage=0;mode='solo';singles=quickSingles;show('home',menu(quickSingles,quickLevel))
 }
 function multi(){
  leave();
  if (!localRooms) return show('multi', multiplayer(location.hash));
  show('multi',modal('Multijugador',btn('local','Misma pantalla','pad','primary')+btn('host','Crear sala','world')+btn('join','Unirme a sala','people'),'home'))
 }
 function setup(kind){
  const sameScreen=kind==='local',host=kind==='host',tournament=kind==='cupSetup';
  const title=sameScreen?'Misma pantalla':host?'Crear sala':tournament?'Copa Arena':'Partido vs CPU';
  const note=singles?(sameScreen?'J1 juega abajo y J2 arriba.':host?'Un rival, sin compañeros.':'Jugás mano a mano contra la CPU.'):
    sameScreen?'Jueguen en pareja o con un compañero de la CPU por lado.':
    host?'Cada uno juega con un compañero de la CPU.':'Jugás con un compañero de la CPU.';
  const bindings=!sameScreen||buttons?'':'<div class="keys"><b>J1</b> <kbd>WASD</kbd> <kbd>F</kbd> <kbd>G</kbd> <kbd>Q</kbd></div><div class="keys"><b>J2</b> <kbd>↑←↓→</kbd> <kbd>K</kbd> <kbd>L</kbd> <kbd>O</kbd></div>';
  const format=formatPicker(singles,note);
  const move=movement(assists,sameScreen?2:1);
  if(kind==='solo'||tournament){
   const options=tournament?'<p class="format-note">Ganá tres partidos seguidos. La dificultad sube en cada ronda.</p>':levelPicker(quickLevel);
   const go=tournament?btn('cup','Empezar copa','trophy','primary'):btn('quick','Jugar','play','primary');
   const body='<div class="setup cpu-setup"><div class="format-block">'+format+'</div>'+options+'</div><div class="actions cpu-actions">'+move+go+'</div>';
   show(kind,modal(title,body,'home'));
   return;
  }
  const options='<div class="setup">'+format+move+bindings+'</div>';
  const actions=host?connectionPicker(direct)+btn('create','Crear sala','world','primary'):
    singles?btn('localStart','Jugar 1 vs 1','play','primary'):btn('coopStart','En pareja','people','primary')+btn('localStart','Enfrentados','pad');
  show(kind,modal(title,options+'<div class="actions">'+actions+'</div>','multi'));
 }
 function start(next,level=1){
  mode=next;difficulty=level;game=next==='online'?onlineMatch(guest,assists,singles):match(mode,level,assists,false,mode!=='coop'&&singles);sendPosition=createPositionSender();lastSound=acc=0;
  if(next==='online')game.peerRttMs=linkState?.mode==='direct'?linkState.ms:0;
  paused=rematch=remoteWants=false;lastNote=lastScore='';guided=false;energyReady=[false,false];cinema.observe(game);resetInput();last=performance.now();
  show('game','');
 }
 function instructions(){
  prev=at;
  show('help',modal('Cómo jugar',help(twoPlayers(),buttons,mode==='coop',game?.singles??null)+btn('back','Entendido','','primary')))
 }
 function pause(fromPeer=false){
  if(!game||game.phase==='end')return;
  paused=true;cancelWake();
  if(!fromPeer&&room)room.send({kind:'pause',value:true});
  const info=(fromPeer?'<p>Tu rival pausó la partida.</p>':'')+(room?'<p id="pause-route"></p>':'');
  show('pause',modal('Pausa',movement(assists,twoPlayers()?2:1)+btn('resume','Seguir jugando','play','primary')+btn('help','Cómo jugar','help')+(room?'':btn('restart','Reiniciar'))+(buttons&&mode==='local'?link('pausesound',sfx.muted?'Activar sonido':'Silenciar',sfx.muted?'mute':'sound'):'')+link('home','Salir al menú'),'resume',info));
  if(room)drawLink();
 }
 function resume(fromPeer=false){
  if(!game||game.phase==='end')return;
  paused=false;last=performance.now();
  if(!fromPeer&&room)room.send({kind:'pause',value:false});
  show('game','')
 }
 function finish(){
  let win=game.score[0]>game.score[1],title=mode==='local'?(game.singles?'Ganó J':'Ganó el equipo ')+(win?'1':'2'):win?(game.singles?'¡Ganaste!':'¡Ganaron!'):'Ganó '+(room?'el rival':'la CPU');
  if(cup&&win)title=cupStage===2?'¡Campeón de Arena!':'¡Ronda superada!';
  const advance=cup&&win&&cupStage<2?btn('cupNext','Siguiente ronda','play','primary'):'';
  const stat=game.stats;
  show('end',modal(title,advance+(rematch?'<p>Esperando a tu rival…</p>':advance?'':btn('restart',remoteWants?'Aceptar revancha':cup?'Reintentar ronda':'Revancha','play','primary'))+link('home','Volver al menú'),'', '<div class="big">'+game.score[0]+' <b>'+game.score[1]+'</b></div><p>Mejor peloteo · '+game.best+' golpes · '+(mode==='local'?'J1 '+stat.perfects[0]+' / J2 '+stat.perfects[1]:stat.perfects[0])+' perfectos</p>'+(cup?'<p>Copa Arena · Ronda '+(cupStage+1)+' de 3</p>':'')))
 }
 function requestRematch(){
   if(!room){start(mode,difficulty);return}
   rematch=true;room.send({kind:'rematch'});finish();
   if(remoteWants)start('online');
 }
 function join(prefill=''){
  const input='<input id="code" name="code" maxlength="6" inputmode="text" autocapitalize="characters" spellcheck="false" autocomplete="off" placeholder="CÓDIGO" aria-label="Código de sala">';
  const form='<div class="setup"><label class="format-note" for="code">Código de seis caracteres</label>'+input+movement(assists)+'</div>'+
    '<div class="actions">'+connectionPicker(direct)+btn('enter',prefill?'Entrar a la sala':'Conectar','world','primary')+'</div>';
  show('join',modal(prefill?'Invitación':'Unirme a sala',form,'multi'));
  $('#code').value=prefill;
  if(!touch)$(prefill?'[data-act="enter"]':'#code').focus();
 }
 function connect(id){
  if(id&&!/^[A-HJ-NP-Z2-9]{6}$/.test(id)){toast('Revisá el código de seis caracteres.');return}
  leave();guest=!!id;
  show('waiting',modal(guest?'Conectando':'Creando sala','<p>Un momento…</p>'+link('multi','Cancelar'),'multi'));
  linkState={mode:direct?'connecting':'relay',ms:null};
  room=openRoom(id,{
   singles,direct,
   onLink({mode,ms}){linkState={mode,ms};if(game)game.peerRttMs=mode==='direct'?ms:0;drawLink()},
   onCode(c){
    if(!roomInviteURL(location.href,c)){multi();toast('No se pudo crear la invitación.');return}
    code=c;
    show('waiting',roomLobby(singles,c));
   },
   onOpen(roomSingles){singles=!!roomSingles;start('online')},
   onMessage(msg,meta){
    if(!game||!msg||typeof msg!=='object')return;
    // Only locally measured peer RTT can guide remote motion prediction.
    const rttMs=linkState?.mode==='direct'?linkState.ms:0;
    if(msg.kind==='pos'){receive(game,msg,{rttMs});return}
    if(msg.kind==='shot'||msg.kind==='point'){
     // Network arrivals must not discard the movement since the last frame.
     if(receive(game,msg,{...meta,rttMs})){
      playEvents(game);
      if(game.phase==='end'){paused=false;finish()}
     }
     return
    }
    if(msg.kind==='pause')msg.value?pause(true):resume(true);
    if(msg.kind==='rematch'&&game.phase==='end'){
     remoteWants=true;
     if(rematch)start('online');else finish()
    }
   },
   onEnd:reason=>{multi();toast(reason)}
  })
 }
 const action=async(id)=>{
  if(id==='pausesound'){sfx.toggle();pause();return}
  if(id==='sound'){sfx.toggle();drawTools();return}
  sfx.enable();sfx.play('tap');
  if(id==='fullscreen'){
   try{
    if(fullEl())await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
    else await (root.requestFullscreen||root.webkitRequestFullscreen).call(root);
   }catch{toast('Pantalla completa no disponible.')}return
  }
  if(/^move[01][01]$/.test(id)){
   const i=+id[4],enabled=id[5]==='1';
   assists[i]=enabled;
   if(game)game.assists[i]=enabled;
   try{localStorage.setItem('rush.assist.'+i,enabled?'1':'0')}catch{}
   for(let n of [0,1])document.querySelector('[data-act="move'+i+n+'"]')?.setAttribute('aria-pressed',String(n===+enabled));
   return;
  }
  if(id==='direct'||id==='relay'){
   direct=id==='direct';
   try{localStorage.setItem('rush.connection',id)}catch{}
   for(const route of ['direct','relay'])$('[data-act="'+route+'"]').setAttribute('aria-pressed',String(id===route));
   $('#connection-note').textContent=connectionNote(direct);
   return;
  }
  switch(id){
   case 'home':home();break;
   case 'back':prev==='pause'?pause():home();break;
   case 'solo':case 'cupSetup':singles=quickSingles;setup(id);break;
   case 'local':case 'host':setup(id);break;
   case 'doubles':case 'singles':{
    if(singles===(id==='singles'))break;
    const keyboard=document.activeElement?.matches(':focus-visible');
    const settingsOpen=$('.network-settings')?.open;
    singles=id==='singles';
    if(at==='solo'){quickSingles=singles;saveQuick()}
    setup(at);
    if(settingsOpen)$('.network-settings').open=true;
    if(keyboard)$('[data-act="'+id+'"]')?.focus({preventScroll:true});
    break;
   }
   case 'multi':multi();break;
   case 'coopStart':start('coop');break;
   case 'localStart':start('local');break;
   case 'lvl0':case 'lvl1':case 'lvl2':
    quickLevel=+id.slice(-1);saveQuick();
    for(const el of screen.querySelectorAll('.difficulty button'))el.setAttribute('aria-pressed',String(el.dataset.act===id));
    break;
   case 'quick':cup=false;singles=quickSingles;start('solo',quickLevel);break;
   case 'cup':cup=true;cupStage=0;start('solo',0);break;
   case 'cupNext':if(cup&&cupStage<2){cupStage++;start('solo',cupStage)}break;
   case 'pause':pause();break;
   case 'resume':resume();break;
   case 'restart':requestRematch();break;
   case 'help':instructions();break;
   case 'create':connect('');break;
   case 'join':join();break;
   case 'enter':{let str=$('#code').value.trim().toUpperCase();if(str.length!==6){toast('Ingresá los seis caracteres.');return}connect(str);break}
   case 'share':case 'copy':{
    if(!room||guest||at!=='waiting'||!code)return;
    const current=room,url=roomInviteURL(location.href,code);
    if(!url)return;
    const isActive=()=>current===room&&at==='waiting'&&!cleanup.signal.aborted;
    const result=await shareInvite(url,id==='share',navigator,isActive);
    if(!isActive())return;
    if(result==='copied')toast(id==='share'?'Enlace copiado para compartir':'Enlace copiado');
    if(result==='manual'){
     $('#manual-invite').hidden=false;
     const input=$('#invite-url');
     input.value=url;input.focus();input.select();
    }
    break;
   }
  }
 }
 function axes(i){
  if(i===1&&room)return {x:0,y:0};
  const isKey=k=>keys.has(k)?1:0;
  const range=(v)=>clamp(v,-1,1);
  const arrows=i===1||!twoPlayers();
  return {x:range(stick[i].x+(i?0:isKey('KeyD')-isKey('KeyA'))+(arrows?isKey('ArrowRight')-isKey('ArrowLeft'):0)),
   y:range(stick[i].y+(i?0:isKey('KeyS')-isKey('KeyW'))+(arrows?isKey('ArrowDown')-isKey('ArrowUp'):0))}
 }
 function startHit(i,source){charges.start(game,i,source,performance.now())}
 function direction(p,pointer){
  if(pointer?.origin){
   const [x,y]=pointer.current;
   return {aim:scene.aim(x,y),depth:scene.depthAim(y,p.team)};
  }
  return aimFromAxes(axes(p.control),p.team);
 }
 function releaseHit(i,source,pointer){
  const power=charges.release(game,i,source,performance.now());
  if(power!==null)strike(i,false,power,pointer);
 }
 function turbo(i){
  if(at!=='game'||paused||!game)return;
  const a=axes(i);
  if(!rush(game,i,a.x,a.y)){sfx.play('miss');return}
  charges.cancel(i);
  if(room&&game.players[0].queuedLob==='rush'&&takeOnlineShot(game,i))room.send(exchange(game));
  playEvents(game);
 }
 function strike(i,lob,power=0,pointer){
  if(at!=='game'||!game||paused)return;
  const serving=game.phase==='serve'&&game.players[game.serverId].control===i;
  if(lob)charges.cancel(i);
  const p=game.players.find(p=>p.control===i);
  if(!p)return;
  const {aim,depth}=direction(p,pointer);
  p.aimPreview=null;
  press(game,i,lob,aim,power,depth);
  if(room&&((serving&&game.phase==='play')||takeOnlineShot(game,i)))room.send(exchange(game));
  playEvents(game);
 }
 on(root,'click',e=>{
   const act=e.target.closest('[data-act]')?.dataset.act;if(act)action(act);
 });
 on(root,'contextmenu',e=>{if(e.target.tagName!=='INPUT')e.preventDefault()});
 on(window,'keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.code==='Escape'&&!e.repeat){
   if(at==='game')action('pause');else if(at==='pause')action('resume');else if(at==='help')action('back');else if(['join','host','local','waiting'].includes(at))action('multi');else if(at!=='home')action('home');return
  }
  if(at==='join'&&e.target.id==='code'&&e.code==='Enter'){e.preventDefault();action('enter');return}
  if(at!=='game')return;
  const {code:k}=e;
  if(!['Space','KeyF','KeyG','KeyK','KeyL','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyP','KeyQ','KeyO'].includes(k))return;
  e.preventDefault();if(e.repeat)return;
  keys.add(k);sfx.enable();
  if(k==='KeyP')action('pause');
  if(['Space','KeyF'].includes(k))startHit(0,k);
  if(['KeyG','ShiftLeft','ShiftRight'].includes(k))strike(0,true);
  if(twoPlayers()&&k==='KeyK')startHit(1,k);
  if(twoPlayers()&&k==='KeyL')strike(1,true);
  if(k==='KeyQ')turbo(0);
  if(twoPlayers()&&k==='KeyO')turbo(1);
 });
 on(window,'keyup',e=>{
  const k=e.code;
  if(!keys.delete(k)||at!=='game')return;
  if(k==='Space'||k==='KeyF')releaseHit(0,k);
  if(k==='KeyK'&&twoPlayers())releaseHit(1,k);
 });
 function moveStick(e,q){
  const r=(q.bounds??=q.el.getBoundingClientRect()),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;
  const d=Math.max(r.width*.3,Math.hypot(dx,dy)),x=dx/d,y=dy/d;
  stick[q.i]=stickInput(x,y);
  const k=q.i&&mode==='local'?-1:1;
  q.el.firstChild.style.transform='translate('+k*x*r.width*.26+'px,'+k*y*r.height*.26+'px)'
 }
 
 on(root,'pointerdown',e=>{
  if(at!=='game')return;
  const el=e.target.closest('[data-control]');sfx.enable();
  if(el){
   e.preventDefault();let i=+el.parentNode.dataset.side;
   let q={i,el,stick:el.dataset.control==='stick'};
   pointers.set(e.pointerId,q);el.setPointerCapture?.(e.pointerId);
   if(q.stick)moveStick(e,q);
   else{
    el.classList.add('pushed');
    if(el.dataset.control==='lob')strike(i,true);
    else if(el.dataset.control==='rush')turbo(i);
    else startHit(i,e.pointerId);
   }
  }else if(e.target===canvas){
   e.preventDefault();
   // In a shared match, a tap aims for the *receiving* player's shot.
   // A drag moves the player whose half the gesture started on.
   const dragger=mode==='coop'?Number(e.clientX>innerWidth*.5):mode==='local'?scene.teamAt(e.clientY):0;
   const i=mode==='local'?(game.phase==='serve'?game.server:game.receiver):dragger;
   const origin=[e.clientX,e.clientY];
   pointers.set(e.pointerId,{i,dragger,el:canvas,origin,current:origin,drag:false,lob:e.button===2});
   canvas.setPointerCapture?.(e.pointerId);
   if(e.button!==2)startHit(i,e.pointerId);
  }
 });
 on(root,'pointermove',e=>{
  const q=pointers.get(e.pointerId);
  if(!q)return;
  if(q.stick){moveStick(e,q);return}
  if(!q.origin)return;
  const dx=e.clientX-q.origin[0],dy=e.clientY-q.origin[1],dist=Math.hypot(dx,dy);
  q.current=[e.clientX,e.clientY];
  if(!q.drag&&dist>7){q.drag=true;charges.cancel(q.i,e.pointerId);q.i=q.dragger}
  if(q.drag){
   const scale=Math.max(dist,27);
   stick[q.i]=stickInput(dx/scale,dy/scale);
  }
 });
 function up(e){
   let q=pointers.get(e.pointerId);if(!q)return;
   pointers.delete(e.pointerId);
   if(e.type!=='pointerup')charges.cancel(q.i,e.pointerId);
   if(q.origin){
    if(q.drag)stick[q.i]={x:0,y:0};
    else if(e.type==='pointerup'){
     q.current=[e.clientX,e.clientY];
     if(q.lob)strike(q.i,true,0,q);
     else releaseHit(q.i,e.pointerId,q);
    }
   }else if(q.stick){stick[q.i]={x:0,y:0};q.el.firstChild.style.transform=''}
   else{
    q.el.classList.remove('pushed');
    if(q.el.dataset.control==='hit'&&e.type==='pointerup')releaseHit(q.i,e.pointerId);
   }
 }
 for(let type of ['pointerup','pointercancel','lostpointercapture'])on(root,type,up);
 on(window,'blur',resetInput);
 on(document,'visibilitychange',()=>{resetInput();if(document.hidden&&at==='game'&&!paused)pause()});
 on(window,'resize',size);on(document,'fullscreenchange',drawTools);on(document,'webkitfullscreenchange',drawTools);
 const observe=new ResizeObserver(size);observe.observe(canvas);
 function labelText(el,value){
  if(el.textContent!==value)el.textContent=value;
 }
 function updateHUD(){
  let g=game;if(!g)return;
  const local=mode==='local';
  const marks=g.score.join('/')+g.server;
  if(marks!==lastScore){
   lastScore=marks;$('#a').textContent=g.score[0];$('#b').textContent=g.score[1];
   for(let i=0;i<2;i++)$('.score .p'+i).classList.toggle('serve',i===g.server)
  }
  for(const p of g.players)if(p.control>=0){
   p.aimPreview=null;
   if(p.charge>0){
    let pointer;
    for(const input of pointers.values()){
     if(input.i===p.control&&input.origin&&!input.drag&&!input.lob){pointer=input;break}
    }
    p.aimPreview=direction(p,pointer);
   }
   const armed=p.energy>=SPECIAL_COST,available=canSuper(g,p);
   if(armed&&!energyReady[p.control]){sfx.play('loaded');navigator.vibrate?.([12,40,12])}energyReady[p.control]=armed;
   const meter=$('#energy'+p.control);if(meter){meter.style.setProperty('--energy',p.energy+'%');meter.classList.toggle('charged',armed);meter.classList.toggle('available',available);labelText(meter.querySelector('em'),String(Math.floor(p.energy)))}
   if(!buttons)continue;
   const pad=$('.pad.p'+p.control);
   if(!pad)continue;
   pad.classList.toggle('ready',p.ready||p.cue);
   const hit=pad.querySelector('.hit'),turbo=pad.querySelector('.rush');
   turbo.style.setProperty('--fill',Math.round(p.energy*3.6)+'deg');turbo.classList.toggle('armed',armed);turbo.classList.toggle('available',available);turbo.classList.toggle('empty',p.energy<RUSH_COST);
   labelText(turbo,armed?'Super':'Dash');
   turbo.classList.toggle('queued',armed&&p.tap>0&&p.queuedLob==='rush');
   hit.classList.toggle('charging',p.charge>0);
   hit.classList.toggle('loaded',p.charge===1);
   if(p.charge>0)hit.style.setProperty('--fill',Math.round(p.charge*360)+'deg');
  }
  const rally=$('#rally');if(rally)labelText(rally,g.phase==='play'?g.rally+(g.rally===1?' golpe':' golpes'):cup?'Ronda '+(cupStage+1)+'/3':'');
  const shot=$('#shotcall'),dramatic=!!cinema.visual();if(shot){labelText(shot,dramatic?'¡SUPER!':g.phase==='play'&&g.shotTime>0?g.shotText:'');shot.classList.toggle('perfect',g.perfect>0);shot.classList.toggle('cinematic',dramatic)}
  let n='',style='';
  if(g.phase==='serve'){
   const p=g.players[g.serverId],human=p.control>=0;
   const title=human?(twoPlayers()?'Saca J'+(p.control+1):'Tu saque'):
    local?'Saca la CPU de J'+(p.team+1):p.team?'Saca el rival':'Saca tu compañero';
   if(local&&buttons&&g.server===1)style='turn rival';
   const key=buttons?'Golpe':twoPlayers()?(p.control?'K':'F'):'Espacio';
   const sub=!human?'':p.charge===1?'¡Potencia máxima!':p.charge>0?'Soltá para sacar':
    'Mantené '+key+' para cargar';
   n='<strong>'+title+'</strong>'+(sub?'<p>'+sub+'</p>':'');style='serving '+(style||(g.server?'rival':''));
  }
  if(g.phase==='point'){
   n='<strong>'+(local?(g.singles?'Punto J':'Punto equipo ')+(g.point+1):g.point===0?'¡Punto a favor!':'Punto rival')+'</strong><p>'+g.reason+'</p>';style=g.point?'rival':'';
  }
  if(g.phase==='play'){
   const receiver=g.players[g.cover];
   if(mode!=='online'&&!twoPlayers()&&!guided&&receiver?.control>=0&&g.rally<=2&&g.clock<.8){
    n=assists[receiver.control]?'Golpeá con el aro blanco o verde':buttons?'Movete con la palanca y tocá Golpe':'Movete con las flechas y usá Espacio';style='tip'
   }
   if(g.rally>=3||g.rally===2&&g.receiver===1)guided=true;
  }
  if(lastNote!==n){$('#notice').innerHTML=n;$('#notice').className=style;lastNote=n}
  if(g.phase==='end'&&at==='game')finish();
 }
 function playEvents(g){
  const local=g.mode==='local';
  for(let e of g.events)if(e.n>lastSound){
   sfx.play((e.type==='end'||e.type==='point')&&g.point===1&&!local?'lose':e.type);lastSound=e.n;
   if(e.type==='rush')navigator.vibrate?.([25,25,30]);else if(e.type==='sweet'||e.type==='smash'||e.type==='power')navigator.vibrate?.(9)
  }
 }
 function cancelWake(){clearTimeout(wake);wake=undefined}
 function activeDirect(){
  return room?.direct&&!paused&&game&&(game.phase==='play'||game.phase==='serve');
 }
 // Share one monotonic clock between display frames and contact checks.
 // A 30/60 Hz display should not hold back a queued volley or a position.
 function betweenFrames(){
  wake=undefined;
  if(activeDirect())simulate(game,performance.now());
 }
 function simulate(g,now){
    const dt=clamp((now-last)/1000,0,.065);last=now;
    // Resolve a team's shots on its own device. Keep steering live while
    // a return or score from the other side is on its way.
    acc+=cinema.advance(g,dt);
    const input=game?[axes(0),axes(1)]:null;
    while(acc>=1/120){
      const own=room&&game&&((g.phase==='play'&&g.receiver===0)||(g.phase==='serve'&&g.server===0));
      tick(g,1/120,input);acc-=1/120;
      if(own&&((g.phase==='play'&&g.receiver===1)||g.phase==='point'||g.phase==='end'))room.send(exchange(g));
      if(cinema.observe(g)){acc=0;break}
    }
    if(room&&game&&(g.phase==='play'||g.phase==='serve'))sendPosition(room,g,now);
    if(game){
     charges.update(game,now);
     if(g.seq>lastSound)playEvents(g);
     if(activeDirect()&&wake===undefined){
      const untilTick=cinema.visual()?1/120:1/120-acc;
      wake=setTimeout(betweenFrames,Math.max(1,Math.ceil(untilTick*1000)));
     }
    }
 }
 function loop(){
  const now=performance.now(),g=game||demo;
  if(!paused){
   simulate(g,now);
   if(game)updateHUD();
  }
  if(!drawnAt||(!paused&&(game?g.phase!=='end':now-drawnAt>=30))){
   scene.draw(g,now,cinema.visual(),acc);drawnAt=now;
  }
  frame=requestAnimationFrame(loop)
 }
 function openInvite(){
  if(game||room)return;
  const invite=location.hash.match(/^#sala=([A-HJ-NP-Z2-9]{6})$/i);
  if(location.hash==='#multijugador')multi();
  else if(invite&&localRooms)join(invite[1].toUpperCase());
  else if(invite)return multi();
  else return;
  history.replaceState(null,'',location.pathname+location.search);
 }
 home();
 openInvite();
 on(window,'hashchange',openInvite);
 frame=requestAnimationFrame(loop);
 return ()=>{cancelWake();cancelAnimationFrame(frame);cleanup.abort();observe.disconnect();room?.close();sfx.destroy();clearTimeout(timer)}
}
