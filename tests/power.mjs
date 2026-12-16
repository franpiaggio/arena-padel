import assert from 'node:assert/strict';
import {match,onlineMatch,press,tick,inReach,exchange,receive} from '../game/engine.js';

function until(g,condition){
 for(let i=0;i<360&&!condition();i++)tick(g,1/120);
 assert(condition(),'Expected contact or bounce within three seconds');
}
function serve(...charge){
 const g=match('local');
 press(g,0,false,0,...charge);
 assert.equal(g.phase,'play');
 assert.equal(g.ball.power,charge[0]??0);
 assert(g.land?.x<0&&g.land.y>=-7.05&&g.land.y<0,'Legal diagonal serve');
 return g.ball;
}
function drive(lob,...charge){
 const g=match('local');
 press(g,0);
 // Meet the ball on the rise, after the required first bounce.
 until(g,()=>g.ball.y<=-7.05);
 assert.equal(g.ball.bounces,1);
 assert(inReach(g,1));
 press(g,1,lob,.6,...charge);
 tick(g,1/120);
 assert.equal(g.rally,2);
 assert.equal(g.lastId,1);
 assert.equal(g.ball.power,lob?0:charge[0]??0);
 assert(!g.ball.smash&&g.land?.y>0&&g.land.y<10,'Drive or lob clears the net');
 return g.ball;
}
for(const shot of [serve,(...args)=>drive(false,...args)]){
 const tap=shot(),zero=shot(0),half=shot(.5),full=shot(1);
 assert.deepEqual(tap,zero);
 const pace=b=>Math.abs(b.vy);
 assert(pace(tap)<pace(half)&&pace(half)<pace(full),'More charge increases pace');
}
assert.deepEqual(drive(true,0),drive(true,1),'Lobs do not inherit drive charge');

const home=onlineMatch(false),away=onlineMatch(true);
function transfer(sender,receiver,power){
 const msg=JSON.parse(JSON.stringify(exchange(sender)));
 assert(receive(receiver,msg));
 const a=sender.ball,b=receiver.ball;
 assert.equal(a.power,power);
 assert.equal(b.power,power);
 assert.deepEqual([b.x,b.y,b.z,b.vx,b.vy,b.vz],[-a.x,-a.y,a.z,-a.vx,-a.vy,a.vz]);
}
press(home,0,false,0,1);
transfer(home,away,1);
// Release a little early. The queued shot must keep its own charge until contact.
until(away,()=>away.ball.y>5);
assert(!inReach(away,0));
press(away,0,false,-.55,.5);
until(away,()=>away.rally===2);
transfer(away,home,.5);
console.log('Charged serve, return, lob, input buffer and online flight OK.');
