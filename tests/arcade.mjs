import assert from 'node:assert/strict';
import { RUSH_COST, SPECIAL_COST, match, onlineMatch, press, rush, tick, exchange, receive } from '../game/engine.js';
let seed=537;Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
function setup({z=1.1,y=6,glass=false,bounce=1,online=false}={}){
 const g=online?onlineMatch(false,[false,false]):match('local');
 const p=g.players[0];Object.assign(p,{x:2,y,power:0,tap:0});
 Object.assign(g,{phase:'play',receiver:0,cover:0,last:1,lastId:1,rally:3,clock:.2});
 Object.assign(g.ball,{x:2.24,y:y-.29,z,vx:0,vy:0,vz:0,bounces:bounce,serve:false,glass,power:0});
 return g;
}
function shot(style,options,request,power=0){
 const g=setup(options);const p=g.players[0],energy=p.energy;
 if(request==='rush'){p.energy=100;g.energy[0]=100;assert(rush(g,0,-1,0))}
 else press(g,0,request,-.9,power);
 tick(g,1/120);
 assert.equal(g.ball.style,style);assert.equal(g.receiver,1);assert(g.land&&g.land.y<0&&Math.abs(g.land.x)<5,style+' legal landing');
 if(request==='rush')assert.equal(p.energy,100-SPECIAL_COST);else assert(p.energy>energy);
 return g;
}
let ground=shot('drive',{},false,.5),lob=shot('lob',{},true),short=shot('chiquita',{},'tactic'),volley=shot('volley',{bounce:0},false),bandeja=shot('bandeja',{z:2.05,y:7.1,bounce:0},'tactic'),vibora=shot('vibora',{z:2.05,y:3.8,bounce:0},'tactic'),smash=shot('smash',{z:2.3,y:3.7,bounce:0},false,.85),glass=shot('glass',{glass:true},false),superShot=shot('rush',{online:true},'rush');
assert(Math.abs(short.land.y)<4.1&&Math.abs(ground.land.y)>6,'Short tactical placement changes point geometry');
assert(lob.ball.vz>ground.ball.vz&&lob.land.y<-8,'Lob is high and deep');
assert(Math.abs(vibora.ball.vy)>Math.abs(bandeja.ball.vy),'Overhead options trade pace and placement');
assert(Math.abs(superShot.ball.vy)>Math.abs(ground.ball.vy),'Power shot is faster');
const guest=onlineMatch(true);guest.phase='play';guest.receiver=1;
assert(receive(guest,exchange(superShot)));assert.equal(guest.ball.style,'rush');assert.equal(guest.ball.power,1);
const d=setup();d.players[0].x=-3;d.players[0].energy=40;const x=d.players[0].x;
assert(rush(d,0,1,0));assert.equal(d.players[0].energy,40-RUSH_COST);assert(!rush(d,0,1,0));
for(let i=0;i<18;i++)tick(d,1/120,[{x:0,y:0}]);assert(d.players[0].x>x+1.6,'Dash physically moves the player');
const charge=match('local');const p=charge.players[0];p.x=1.5;p.charge=1;tick(charge,.08,[{x:1,y:0}]);const slower=p.x-1.5;
p.x=1.5;p.charge=0;tick(charge,.08,[{x:1,y:0}]);assert(p.x-1.5>slower,'Charging reduces player speed');
console.log('Nine distinct shot types, legal landings, meter, dash, charge/footwork tradeoff and synced super shot OK.');
