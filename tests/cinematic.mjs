import assert from 'node:assert/strict';
import {createCinematic} from '../game/cinematic.js';
import {onlineMatch,press,rush,tick,exchange,receive,SPECIAL_COST,canSuper} from '../game/engine.js';
import {pad,hud,help} from '../game/ui.js';
const mk=()=>({phase:'play',cinema:1,ball:{style:'rush',x:0,y:3,z:1}});
for(const hz of [30,60,120,144]){
 const g=mk(),cinema=createCinematic();assert(cinema.observe(g));
 assert.equal(cinema.advance(g,.06),0,'true impact pause');
 let sim=0;for(let i=0;i<hz;i++)sim+=cinema.advance(g,1/hz);
 assert(Math.abs(sim-.78052)<.02,'frame-rate independent');
 assert.equal(cinema.visual(),null);assert(Math.abs(cinema.advance(g,.02)-.02)<1e-9);
}
const g=onlineMatch(false),p=g.players[0],remote=onlineMatch(true);
Object.assign(g,{phase:'play',receiver:0,cover:0,last:1,rally:2,clock:.3});
Object.assign(g.ball,{x:p.x+.21,y:p.y-.27,z:1.05,vx:0,vy:0,vz:0,style:'drive',power:0,bounces:1,serve:false});
p.energy=SPECIAL_COST-1;assert(!canSuper(g,p));p.energy=SPECIAL_COST;g.energy[0]=SPECIAL_COST;assert(canSuper(g,p));assert(rush(g,0,.85,0));tick(g,1/120);
assert.equal(g.ball.style,'rush');assert.equal(g.cinema,1);assert.equal(p.energy,0);
remote.phase='play';remote.receiver=1;assert(receive(remote,exchange(g)));assert.equal(remote.cinema,g.cinema);
const clock=createCinematic();assert(clock.observe(remote));assert(!clock.observe(remote));assert(clock.visual());
assert(!pad(0).includes('tactic'));assert.equal((pad(0).match(/<button /g)||[]).length,3);assert(!hud('local',false).includes('Toque'));assert(help(false,true).includes('chiquita'));
console.log('Super meter, exact 3 controls, hit stop, frame-independent slow motion, remote sync and input help OK');
