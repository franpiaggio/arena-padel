import assert from 'node:assert/strict';
import {aimFromAxes, stickInput, createPositionSender, roomInviteURL, shareInvite} from '../game/main.js';
import {menu,levelPicker,formatPicker,help,hud,multiplayer,connectionPicker,linkLabel,roomLobby} from '../game/ui.js';

import {onlineMatch} from '../game/engine.js';

assert.match(menu(),/Jugar vs CPU<small>Dobles · Difícil/);
assert.match(menu(true),/Singles · Difícil/);
assert.match(levelPicker(),/aria-pressed="true" data-act="lvl2">Difícil/);
assert.deepEqual([...menu().matchAll(/data-act="([^"]+)"/g)].map(m=>m[1]),
  ['quick','solo','multi','cupSetup','help']);
assert.match(menu(),/aria-label="Ajustes de partido" aria-haspopup="dialog"/);
for(const [level,label] of ['Fácil','Normal','Difícil'].entries()){
  const pick=levelPicker(level);
  assert.equal((pick.match(/aria-pressed="true"/g)||[]).length,1);
  assert.ok(pick.includes(`aria-pressed="true" data-act="lvl${level}">${label}</button>`));
  for(const singles of [true,false]){
    assert.ok(menu(singles,level).includes(`<small>${singles?'Singles':'Dobles'} · ${label}</small>`));
  }
}

for(const singles of [true,false]){
  const markup=formatPicker(singles,'');
  assert.equal((markup.match(/aria-pressed="true"/g)||[]).length,1);
  assert.match(markup,new RegExp('data-act="'+(singles?'singles':'doubles')+'" aria-pressed="true"'));
  for(const mode of ['local','solo','online']){
    const board=hud(mode,true,singles);
    assert.equal(board.includes('id="route"'),mode==='online');
    assert.equal((board.match(/data-control="hit"/g)||[]).length,mode==='local'?2:1);
    assert.equal((board.match(/<button/g)||[]).length,mode==='local'?6:3);
    if(mode!=='local')assert.ok(board.includes(singles?'VOS':'DÚO'));
    if(singles)assert.doesNotMatch(help(mode==='local',true,false,true),/compañero|cuatro/);
  }
}

assert.match(multiplayer(),/#multijugador/);
assert.match(multiplayer('#sala=abcd23'),/#sala=ABCD23/);
assert.match(connectionPicker(),/^<details class="network-settings"><summary>.*Ajustes de conexión<\/summary>.*data-act="direct" aria-pressed="true"/);
for(const singles of [true,false]){
  const lobby=roomLobby(singles,'ABCD23');
  assert.match(lobby,/ABCD23.*data-act="share".*Compartir sala.*data-act="copy".*Copiar enlace/);
  assert.match(lobby,singles?/Singles · 1 vs 1/:/Dobles · 2 vs 2/);
}
const url=roomInviteURL('https://example.org/juego/?host=private#multijugador','ABCD23');
assert.equal(url,'https://example.org/juego/#sala=ABCD23');
assert.equal(roomInviteURL('https://example.org/','BAD!!!'),null);
const shared=[],copies=[];
const clipboard={writeText:async link=>copies.push(link)};
const api={share:async data=>shared.push(data),clipboard};
assert.equal(await shareInvite(url,true,api),'shared');
assert.deepEqual(shared,[{title:'Arena Padel',url}]);
const fail=name=>async()=>{throw Object.assign(new Error(),{name})};
assert.equal(await shareInvite(url,true,{share:fail('AbortError'),clipboard}),'cancelled');
assert.equal(await shareInvite(url,true,{share:fail('NotAllowedError'),clipboard},()=>false),'cancelled');
assert.equal(copies.length,0);
assert.equal(await shareInvite(url,false,api),'copied');
assert.equal(await shareInvite(url,true,{clipboard}),'copied');
assert.equal(await shareInvite(url,true,{...api,canShare:()=>false}),'copied');
assert.equal(await shareInvite(url,true,{share:fail('NotAllowedError'),clipboard}),'copied');
assert.equal(shared.length,1);
assert.deepEqual(copies,[url,url,url,url]);
assert.equal(await shareInvite(url,true,{}),'manual');
assert.deepEqual(stickInput(.02,-.06),{x:0,y:0});
assert.deepEqual(aimFromAxes(stickInput(0,0)),{aim:0,depth:0});
assert.deepEqual(aimFromAxes(stickInput(.1,1)),{aim:0,depth:-1});
for(const team of [0,1]){
  for(const x of [-1,0,1])for(const y of [-1,0,1]){
    for(const raw of [{x,y},stickInput(x,y)]){
      const {aim,depth}=aimFromAxes(raw,team);
      assert.ok(Math.abs(aim-x)<1e-6,'full horizontal reach even on a diagonal');
      assert.ok(Math.abs(depth-y*(team?1:-1))<1e-6,'depth is relative to the hitter');
    }
  }
}
console.log('Format controls, singles and doubles HUD, three buttons, joystick dead zone and eight directions OK.');

for(const direct of [true,false]){
  const picker=connectionPicker(direct);
  assert.equal((picker.match(/aria-pressed="true"/g)||[]).length,1);
  assert.match(picker,new RegExp('data-act="'+(direct?'direct':'relay')+'" aria-pressed="true"'));
  assert.match(picker,direct?/Compartís tu IP con tu rival.*servidor/:/Tu rival no ve tu IP/);
  for(const singles of [true,false]){
    const g=onlineMatch(false,[false,false],singles),packets=[];
    const send=createPositionSender(),room={direct,send:p=>packets.push(p)};
    const delay=direct?16:130;
    send(room,g,0);
    g.players[0].vx=2.6;
    send(room,g,delay-1);
    assert.equal(packets.length,1);
    send(room,g,delay);
    assert.equal(packets[1].motion[0],2.6);
    assert.equal(packets[1].motion.length,singles?2:4);
    g.players[0].vx=0;
    send(room,g,2*delay);
    assert.equal(packets[2].motion[0],0,'a stop with identical coordinates must propagate');
    send(room,g,2*delay+99);
    assert.equal(packets.length,3);
    send(room,g,2*delay+Math.max(100,delay));
    assert.equal(packets.length,4);
    assert.deepEqual(packets[2],packets[3],'one repeat of last stop');
    send(room,g,5000);
    assert.equal(packets.length,4,'idle does not send a stream of identical packets');
    g.players[0].x+=.35;
    send(room,g,5001);
    assert.equal(packets.length,5,'first movement after idle is immediate');
    room.direct=!room.direct;
    send(room,g,5002);
    assert.equal(packets.length,6,'new route gets a position immediately');
  }
}
assert.equal(linkLabel({mode:'connecting',ms:null}),'Conectando…');
assert.equal(linkLabel({mode:'relay',ms:null}),'Servidor');
assert.equal(linkLabel({mode:'relay',ms:30.2}),'Servidor 30 ms');
assert.equal(linkLabel({mode:'direct',ms:0}),'Directa 0 ms');
console.log('Connection selector, privacy text, latency meter, send rate and final stop OK.');
