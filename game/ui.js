const icons={
 sliders:'M2 4h4V2h5v2h11v3H11v2H6V7H2zM2 11h12V9h5v2h3v3h-3v2h-5v-2H2zM2 18h5v-2h5v2h10v3H12v2H7v-2H2z',
 person:'M8 2h8v2h2v7h-2v2H8v-2H6V4h2zM6 15h12v2h3v2h1v4H2v-4h1v-2h3z',
 people:'M5 3h6v2h2v6h-2v2H5v-2H3V5h2zM3 15h10v2h2v2h1v4H0v-4h1v-2h2zM15 4h4v2h2v5h-2v2h-4v-2h1V6h-1zM16 15h5v2h2v2h1v4h-6v-5h-2z',
 sound:'M1 9h4V7h2V5h2V3h3v18H9v-2H7v-2H5v-2H1zM14 7h2v2h2v6h-2v2h-2v-3h2v-4h-2zM17 3h2v2h2v2h2v10h-2v2h-2v2h-2v-3h2v-2h2V8h-2V6h-2z',
 mute:'M1 9h4V7h2V5h2V3h3v18H9v-2H7v-2H5v-2H1zM14 8h3v2h3V8h3v3h-2v2h2v3h-3v-2h-3v2h-3v-3h2v-2h-2z',
 full:'M2 2h8v3H5v5H2zM14 2h8v8h-3V5h-5zM2 14h3v5h5v3H2zM19 14h3v8h-8v-3h5z',
 small:'M2 7h5V2h3v8H2zM14 2h3v5h5v3h-8zM2 14h8v8H7v-5H2zM14 14h8v3h-5v5h-3z',
 pause:'M5 3h5v18H5zM14 3h5v18h-5z',
 close:'M3 3h4v2h2v2h2v2h2V7h2V5h2V3h4v4h-2v2h-2v2h-2v2h2v2h2v2h2v4h-4v-2h-2v-2h-2v-2h-2v2H9v2H7v2H3v-4h2v-2h2v-2h2v-2H7V9H5V7H3z',
 help:'M5 3h14v2h2v14h-2v2H5v-2H3V5h2zM6 6v12h12V6zM8 7h8v5h-3v2h-2v-3h2V9h-2v1H8zM11 15h2v2h-2z',
 pad:'M18 4h2v2h2v2h1v8h-2v3h-4v-2h-2v-2H9v2H7v2H3v-3H1V8h1V6h2V4h4v1h8V4zM5 7v2H3v2h2v2h2v-2h2V9H7V7zM14 10v2h2v-2zM17 7v2h2V7z',
 world:'M7 1h10v2h3v3h2v3h1v6h-1v3h-2v3h-3v2H7v-2H4v-3H2v-3H1V9h1V6h2V3h3zM11 4H9v7h6V4h-2v2h-2zM6 6H4v5h3V6zM17 6v5h3V6zM4 13v5h3v-5zM9 13v6h2v2h2v-2h2v-6zM17 13v5h3v-5z',
 play:'M5 3h3v2h3v2h3v2h3v2h3v2h-3v2h-3v2h-3v2H8v2H5z',
 link:'M9 3h12v13h-5v5H3V8h6zM11 5v3h5v6h3V5zM5 10v9h9v-9z',
 share:'M11 1h2v2h2v2h2v2h2v2h-4V7h-2v9h-2V7H9v2H5V7h2V5h2V3h2zM3 11h5v2H6v7h12v-7h-2v-2h5v12H3z',
 trophy:'M6 2h12v2h5v7h-2v2h-4v2h-3v4h4v3H6v-3h4v-4H7v-2H3v-2H1V4h5zM3 6v4h3V6zM18 6v4h3V6z',
}
export function icon(k){
 return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" shape-rendering="crispEdges"><path d="'+icons[k]+'"/></svg>'
}
export const key=(k)=>'<kbd>'+k+'</kbd>';
export const btn=(id,title,symbol='',kind='')=>'<button data-act="'+id+'" class="btn '+kind+'"><span>'+(symbol?icon(symbol):'')+title+'</span></button>';
export const util=(id,label,symbol)=>'<button class="util" data-act="'+id+'" title="'+label+'" aria-label="'+label+'">'+icon(symbol)+'</button>';
export const link=(id,label,symbol='')=>'<button class="link" data-act="'+id+'">'+(symbol?icon(symbol):'')+label+'</button>';
const levels=['Fácil','Normal','Difícil'];
export const DEFAULT_QUICK_LEVEL=2;
export function menu(singles=false,level=DEFAULT_QUICK_LEVEL){
 const summary=(singles?'Singles':'Dobles')+' · '+levels[level];
 const play='<button data-act="quick" class="btn primary"><span>'+icon('play')+'<b>Jugar vs CPU<small>'+summary+'</small></b></span></button>';
 const settings='<button data-act="solo" class="btn adjust" aria-label="Ajustes de partido" aria-haspopup="dialog"><span>'+icon('sliders')+'<small>Ajustes</small></span></button>';
 return '<section class="menu"><h1><img alt="Arena Padel Dorrego" src="./assets/logo.svg" width="323" height="270" draggable="false"></h1>'+
  '<nav aria-label="Jugar"><div class="quick-row">'+play+settings+'</div>'+
  btn('multi','Multijugador','people')+
  '<div class="menu-links">'+link('cupSetup','Copa Arena','trophy')+link('help','Cómo jugar','help')+'</div></nav></section>';
}
export function levelPicker(level=DEFAULT_QUICK_LEVEL){
 return '<div class="movement difficulty"><h3>Dificultad</h3><div class="choice" role="group" aria-label="Dificultad">'+
  levels.map((label,i)=>'<button type="button" aria-pressed="'+(level===i)+'" data-act="lvl'+i+'">'+label+'</button>').join('')+
  '</div></div>';
}
export function modal(title,body,back='back',sub=''){
 return '<section class="shade"><div class="panel" role="dialog" aria-modal="true" aria-label="'+title+'">'+(back?util(back,'Volver','close'):'')+'<h2>'+title+'</h2>'+sub+'<div class="stack">'+body+'</div></div></section>'
}
export const intro='Se juega a 7 puntos con dos de ventaja.';

export function formatPicker(singles,description){
 const choice=(single,id,label,symbol,size)=>
   '<button type="button" data-act="'+id+'" aria-pressed="'+(single===singles)+'">'+icon(symbol)+
   '<span>'+label+' <small>'+size+'</small></span></button>';
 return '<div class="format" role="group" aria-label="Formato de partido">'+
   choice(false,'doubles','Dobles','people','2 vs 2')+
   choice(true,'singles','Singles','person','1 vs 1')+'</div>'+
   '<p class="format-note" aria-live="polite">'+description+'</p>';
}

export function movement(assists,count=1){
 let html='<div class="movement"><h3>Movimiento</h3>';
 for(let i=0;i<count;i++)html+='<div class="setting">'+(count===2?'<b>J'+(i+1)+'</b>':'')+'<div class="choice" role="group" aria-label="Movimiento'+(count===2?' J'+(i+1):'')+'">'+['Manual','Asistido'].map((label,v)=>'<button type="button" aria-pressed="'+(assists[i]===!!v)+'" data-act="move'+i+v+'">'+label+'</button>').join('')+'</div></div>';
 return html+'</div>';
}
export function connectionNote(direct){
 return direct?'Compartís tu IP con tu rival. Si la conexión directa falla, se usa el servidor.':
   'Todo pasa por el servidor. Tu rival no ve tu IP.';
}
export function connectionPicker(direct=true){
 return '<details class="network-settings"><summary>'+icon('sliders')+'Ajustes de conexión</summary>'+
   '<div class="connection"><div class="choice" role="group" aria-label="Conexión" aria-describedby="connection-note">'+
   '<button type="button" data-act="direct" aria-pressed="'+direct+'">Directa</button>'+
   '<button type="button" data-act="relay" aria-pressed="'+!direct+'">Servidor</button></div>'+
   '<p id="connection-note" aria-live="polite">'+connectionNote(direct)+'</p></div></details>';
}
export function roomLobby(singles,code){
 const info='<div class="setup invite"><p>Esperando a tu rival…</p>'+
   '<div class="roomcode" aria-label="Código de sala">'+code+'</div>'+
   '<p class="format-note">La invitación vence en 5 minutos.</p></div>';
 const actions='<div class="actions">'+btn('share','Compartir sala','share','primary')+
   btn('copy','Copiar enlace','link')+
   '<div id="manual-invite" hidden><label for="invite-url">Copiá el enlace para compartirlo</label>'+
   '<input id="invite-url" type="text" readonly></div>'+link('multi','Cancelar')+'</div>';
 return modal(singles?'Singles · 1 vs 1':'Dobles · 2 vs 2',info+actions,'multi');
}
export function linkLabel({mode,ms}){
 if(mode==='connecting')return 'Conectando…';
 const label=mode==='direct'?'Directa':'Servidor';
 return label+(Number.isFinite(ms)&&ms>=0?' '+Math.round(ms)+' ms':'');
}

export function help(local,touch,cooperative=false,singles=null){
 const k=local?'<div class="keys"><b>J1</b> '+key('WASD')+' '+key('F')+' '+key('G')+' '+key('Q')+'</div><div class="keys"><b>J2</b> '+key('↑←↓→')+' '+key('K')+' '+key('L')+' '+key('O')+'</div>':'<div class="keys">'+key('↑←↓→')+' o '+key('WASD')+'</div><div class="keys">'+key('Espacio')+' Golpe '+key('Shift')+' Globo</div><div class="keys">'+key('Q')+' Dash / Super</div>';
 const steer=touch?'Usá la palanca o arrastrá el dedo sobre la cancha.':'Movete con el teclado o arrastrá el mouse en la cancha.';
 const direct=touch?'También podés tocar el lugar de la cancha rival donde querés que pique.':'También podés hacer clic donde querés que pique. Con clic derecho tirás un globo.';
 const charge=touch?'Mantené apretado Golpe':local?'Mantené F o K':'Mantené la barra espaciadora o el clic izquierdo';
 const guide=(label,text)=>'<p><strong>'+label+'</strong>'+text+'</p>';
 const mode=singles===null?guide('Singles o dobles','Jugá uno contra uno o en pareja. En ambos formatos podés competir en la Copa Arena.'):
   singles?guide('Singles · 1 vs 1','Cada jugador cubre su lado de la cancha. El saque se alterna entre los dos.'):
   guide('Dobles · 2 vs 2',(cooperative?'Los dos juegan abajo contra la CPU.':local?'Cada uno tiene un compañero de la CPU.':'Controlás al jugador con la flecha. Tu compañero cubre el otro lado.')+' El saque rota entre los cuatro.');
 const facing=local&&!cooperative?'Apuntá hacia la red para jugar profundo o hacia tu pared de fondo para jugar corto.':'Apuntá hacia arriba para jugar profundo y hacia abajo para jugar corto.';
 return '<div class="guide">'+mode+
   guide('Movimiento',steer+' En Asistido, tu jugador busca la pelota al soltar el control. Podés cambiarlo en pausa.')+
   guide('Apuntá al soltar',facing+' Combiná con izquierda o derecha para elegir una esquina. Sin dirección, el juego elige por vos. '+direct)+
   guide('Potencia',charge+' y soltá para pegar. Cuanto más cargás, más lento te movés. Con pelota baja, un toque corto hacia tu fondo hace una chiquita. Con pelota alta, tocá para bandeja o víbora y cargá para rematar.')+
   guide('Globo, Dash y Super','Tirá un globo si tu rival sube a la red. Dash cuesta 28 de energía y te ayuda a llegar. Con 100, el botón cambia a Super. Tocá un poco antes de que llegue la pelota. Solo gastás energía si le pegás.')+
   (touch?'':k)+guide('Reglas','Sacá cruzado desde la zona marcada. El saque tiene que picar. Después del primer pique podés usar el vidrio. '+intro)+'</div>';
}
export function pad(i){return '<div class="pad p'+i+'" data-side="'+i+'"><div class="stick" data-control="stick" aria-label="Mover y apuntar"><i></i></div><button data-control="lob" class="lob">Globo</button><button data-control="hit" class="hit">Golpe</button><button data-control="rush" class="rush">Dash</button></div>'}
export function hud(mode,buttons,singles=false){
 const coop=mode==='coop',local=mode==='local'||coop;
 const k=local?'<span><b>J1</b> '+key('WASD')+' '+key('F')+' Golpe '+key('G')+' Globo '+key('Q')+' Dash / Super</span><span><b>J2</b> '+key('↑←↓→')+' '+key('K')+' Golpe '+key('L')+' Globo '+key('O')+' Dash / Super</span>':'<span>'+key('↑←↓→')+' Mover</span><span>'+key('Espacio')+' Golpe</span><span>'+key('Shift')+' Globo</span><span>'+key('Q')+' Dash / Super</span>';
 const left=coop?'J1+J2':local?'J1':singles?'VOS':'DÚO',right=coop||mode==='solo'?'CPU':local?'J2':'RIVAL';
 const route=mode==='online'?'<span id="route"></span>':'';
 const meter=i=>'<div class="energy p'+i+'" id="energy'+i+'" aria-label="Energía de jugador '+(i+1)+'"><span>⚡</span><div class="meter"><i></i></div><em>42</em></div>';
 return '<div class="score"><span class="p0"><i></i>'+left+'</span><b id="a">0</b><em>·</em><b id="b">0</b><span class="p1">'+right+'<i></i></span></div><div class="rallybar">'+meter(0)+(local?meter(1):'')+'<span id="rally"></span>'+route+'</div><div id="shotcall"></div><div id="notice"></div>'+(buttons?pad(0)+(local?pad(1):''):'<div class="bindings">'+k+'</div>')
}

// GitHub Pages serves the local modes. Online matches use the hosted game.
export function multiplayer(hash = '') {
  const invite = /^#sala=([A-HJ-NP-Z2-9]{6})$/i.exec(hash);
  const online = 'https://padel-rush-arcade.fpiaggio.chatgpt.site/';
  const href = invite ? online + '#sala=' + invite[1].toUpperCase() : online+'#multijugador';
  const label = invite ? 'Entrar a la sala' : 'Salas online';
  const hint = invite
    ? 'Abrí la versión online para confirmar tu invitación.'
    : 'Para jugar desde dos dispositivos, creá una sala o unite con un código en la versión online.';
  return modal('Multijugador',
    btn('local', 'Misma pantalla', 'pad', 'primary') +
    '<a class="btn" href="' + href + '"><span>' + icon('world') + label + '</span></a>' +
    '<p class="online-note">' + hint + '</p>', 'home');
}
