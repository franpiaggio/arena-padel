import assert from 'node:assert/strict';
import {aimFromAxes, stickInput} from '../game/main.js';
import {formatPicker,help,hud,multiplayer} from '../game/ui.js';

for(const singles of [true,false]){
  const markup=formatPicker(singles,'');
  assert.equal((markup.match(/aria-pressed="true"/g)||[]).length,1);
  assert.match(markup,new RegExp('data-act="'+(singles?'singles':'doubles')+'" aria-pressed="true"'));
  for(const mode of ['local','solo','online']){
    const board=hud(mode,true,singles);
    assert.equal((board.match(/data-control="hit"/g)||[]).length,mode==='local'?2:1);
    assert.equal((board.match(/<button/g)||[]).length,mode==='local'?6:3);
    if(mode!=='local')assert.ok(board.includes(singles?'VOS':'DÚO'));
    if(singles)assert.doesNotMatch(help(mode==='local',true,false,true),/compañero|cuatro/);
  }
}

assert.match(multiplayer(),/#multijugador/);
assert.match(multiplayer('#sala=abcd23'),/#sala=ABCD23/);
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
