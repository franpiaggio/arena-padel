const icons={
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
 trophy:'M6 2h12v2h5v7h-2v2h-4v2h-3v4h4v3H6v-3h4v-4H7v-2H3v-2H1V4h5zM3 6v4h3V6zM18 6v4h3V6z',
}
export function icon(k){
 return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" shape-rendering="crispEdges"><path d="'+icons[k]+'"/></svg>'
}
export const key=(k)=>'<kbd>'+k+'</kbd>';
export const btn=(id,title,symbol='',kind='')=>'<button data-act="'+id+'" class="btn '+kind+'"><span>'+(symbol?icon(symbol):'')+title+'</span></button>';
export const util=(id,label,symbol)=>'<button class="util" data-act="'+id+'" title="'+label+'" aria-label="'+label+'">'+icon(symbol)+'</button>';
export const link=(id,label,symbol='')=>'<button class="link" data-act="'+id+'">'+(symbol?icon(symbol):'')+label+'</button>';
export const menu='<section class="menu"><h1><img alt="Arena Padel Dorrego" src="./assets/logo.svg" width="323" height="270" draggable="false"></h1><nav>'+btn('solo','Un jugador','person','primary')+btn('multi','Multijugador','people')+link('help','Cómo jugar','help')+'</nav></section>';
export function modal(title,body,back='back',sub=''){
 return '<section class="shade"><div class="panel" role="dialog" aria-modal="true" aria-label="'+title+'">'+(back?util(back,'Volver','close'):'')+'<h2>'+title+'</h2>'+sub+'<div class="stack">'+body+'</div></div></section>'
}
export const intro='Gana la primera pareja en llegar a 7 con dos de ventaja.';
export function movement(assists,count=1){
 let html='<div class="movement"><h3>Movimiento</h3>';
 for(let i=0;i<count;i++)html+='<div class="setting">'+(count===2?'<b>J'+(i+1)+'</b>':'')+'<div class="choice" role="group" aria-label="Movimiento'+(count===2?' J'+(i+1):'')+'">'+['Manual','Asistido'].map((label,v)=>'<button type="button" aria-pressed="'+(assists[i]===!!v)+'" data-act="move'+i+v+'">'+label+'</button>').join('')+'</div></div>';
 return html+'</div>';
}
export function help(local,touch,cooperative=false){
 let k=local?'<div class="keys"><b>J1</b> '+key('WASD')+' '+key('F')+' '+key('G')+' '+key('Q')+'</div><div class="keys"><b>J2</b> '+key('↑←↓→')+' '+key('K')+' '+key('L')+' '+key('O')+'</div>':'<div class="keys">'+key('↑←↓→')+' o '+key('WASD')+'</div><div class="keys">'+key('Espacio')+' Golpe '+key('Shift')+' Globo</div><div class="keys">'+key('Q')+' Turbo</div>';
 const steer=touch?'Usá la palanca o arrastrá el dedo sobre la cancha.':'Movete con el teclado o arrastrá el mouse en la cancha.';
 const hits=touch?'Apuntá con la palanca y tocá Golpe o Globo. También podés apuntar y pegar con un toque.':'Apuntá con la dirección del movimiento o hacé clic donde quieras pegar. El clic derecho tira un globo.';
 const charge=touch?'Mantené apretado Golpe':local?'Mantené F o K':'Mantené la barra espaciadora o el clic izquierdo';
 return '<div class="guide"><p><strong>Dobles</strong>'+(cooperative?'Los dos juegan abajo contra la CPU.':local?'Cada uno tiene un compañero de la CPU.':'Controlás al jugador con la flecha. Tu compañero cubre el otro lado.')+' El saque rota entre los cuatro.</p><p><strong>Movimiento</strong>'+steer+' Con la asistencia activada, tu jugador busca la pelota al soltar el control. Podés cambiarlo en pausa.</p><p><strong>Potencia</strong>'+charge+' y soltá para pegar. La barra sobre tu jugador muestra la carga. Un toque da un golpe rápido.</p><p><strong>Elegí el golpe</strong>'+hits+' Soltá rápido para un drive o volea. Con pelota baja y dirección hacia la red, hacés una chiquita. Con pelota alta, tocá para bandeja o víbora y cargá para rematar. Usá Globo para levantar la pelota detrás del rival.</p><p><strong>Turbo</strong>Ganás energía al devolver, sobre todo con timing perfecto o salida de pared. Turbo cuesta 28 y acelera hacia donde apuntás. Al llegar a 100, el botón brilla. Cuando aparece Super, tocalo para soltar toda la energía. El rival aún puede defenderlo. Cargar reduce tu velocidad. Soltá a tiempo.</p>'+(!touch?k:'')+'<p><strong>Reglas</strong>Sacá desde la zona marcada. El saque va cruzado y tiene que picar. Después del primer pique podés usar el vidrio. '+intro+'</p></div>'
}
export function pad(i){return '<div class="pad p'+i+'" data-side="'+i+'"><div class="stick" data-control="stick" aria-label="Mover y apuntar"><i></i></div><button data-control="lob" class="lob">Globo</button><button data-control="hit" class="hit">Golpe</button><button data-control="rush" class="rush" aria-label="Turbo o supergolpe">Turbo</button></div>'}
export function hud(mode,buttons){
 const coop=mode==='coop',local=mode==='local'||coop;
 const k=local?'<span><b>J1</b> '+key('WASD')+' '+key('F')+' Golpe '+key('G')+' Globo '+key('Q')+' Turbo</span><span><b>J2</b> '+key('↑←↓→')+' '+key('K')+' Golpe '+key('L')+' Globo '+key('O')+' Turbo</span>':'<span>'+key('↑←↓→')+' Mover</span><span>'+key('Espacio')+' Golpe</span><span>'+key('Shift')+' Globo</span><span>'+key('Q')+' Turbo</span>';
 const left=coop?'J1+J2':local?'J1':'DÚO',right=coop||mode==='solo'?'CPU':local?'J2':'RIVAL';
 const meter=i=>'<div class="energy p'+i+'" id="energy'+i+'" aria-label="Energía de jugador '+(i+1)+'"><span>⚡</span><div class="meter"><i></i></div><em>42</em></div>';
 return '<div class="score"><span class="p0"><i></i>'+left+'</span><b id="a">0</b><em>·</em><b id="b">0</b><span class="p1">'+right+'<i></i></span></div><div class="rallybar">'+meter(0)+(local?meter(1):'')+'<span id="rally"></span></div><div id="shotcall"></div><div id="notice"></div>'+(buttons?pad(0)+(local?pad(1):''):'<div class="bindings">'+k+'</div>')
}

// GitHub Pages serves the local modes. Online matches use the hosted game.
export function multiplayer(hash = '') {
  const invite = /^#sala=([A-HJ-NP-Z2-9]{6})$/i.exec(hash);
  const online = 'https://padel-rush-arcade.fpiaggio.chatgpt.site/';
  const href = invite ? online + '#sala=' + invite[1].toUpperCase() : online;
  const label = invite ? 'Entrar a la sala' : 'Salas online';
  const hint = invite
    ? 'Abrí la versión online para confirmar tu invitación.'
    : 'En la versión online, elegí Multijugador para crear una sala o unirte con un código.';
  return modal('Multijugador',
    btn('local', 'Misma pantalla', 'pad', 'primary') +
    '<a class="btn" href="' + href + '"><span>' + icon('world') + label + '</span></a>' +
    '<p class="online-note">' + hint + '</p>', 'home');
}
