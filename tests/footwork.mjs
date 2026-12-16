import assert from 'node:assert/strict';
import {match,tick} from '../game/engine.js';
import {stepPose,trackSteps,projectSteps} from '../game/footwork.js';

// Sliding against the glass used to keep animating in place because the
// intended speed stays nonzero while the player's actual position is fixed.
const game=match('solo'),p=game.players[0],sample=trackSteps();
const advance=n=>{
 let pose;
 for(let i=0;i<n;i++){
  tick(game,1/120,[{x:1,y:0}]);
  pose=sample(p,game.t);
 }
 return pose;
};
sample(p,game.t);
assert(advance(24).side>.9);
const still=advance(60);
assert(p.vx>0&&p.x===4.58);
assert.equal(still.run,0);
assert.equal(still.left.lift+still.right.lift,0);
assert.deepEqual(advance(60),still);

// Check a planted foot against a court mark, including perspective at depth.
const project=(x,y)=>[160+x*15/(1-y*.025),145+y*7/(1-y*.025),26/(1-y*.025)];
for(const [vx,vy] of [[8.65,0],[-4,0],[0,-5],[3,4]]){
 const steps=trackSteps(),athlete={x:-2,y:4,id:0},prev={};
 let plants=0;
 for(let i=0;i<=120;i++){
  const t=i/120;
  athlete.x=-2+vx*t;athlete.y=4+vy*t;
  const base=project(athlete.x,athlete.y);
  const motion=projectSteps(steps(athlete,t),athlete,project,base);
  for(const foot of ['left','right']){
   const f=motion[foot],x=base[0]+f.x*base[2]/48,y=base[1]+f.ground*base[2]/48;
   if(i>40&&f.plant&&prev[foot]?.plant){
    assert(Math.hypot(x-prev[foot].x,y-prev[foot].y)<.03);
    plants++;
   }
   prev[foot]={plant:f.plant,x,y};
  }
 }
 assert(plants>8);
}
const path=trackSteps(),a={id:0,x:0,y:0},b={id:2,x:1,y:1};
path(a,0);path(b,0);
for(let i=1;i<16;i++){
 a.x+=.12;path(a,i/60);
 assert.equal(path(b,i/60).run,0);
}
a.x-=.12;
assert(path(a,16/60).brake>.8);
a.x-=4;
assert.equal(path(a,17/60).run,0);
for(let i=0;i<100;i++){
 const lateral=stepPose(i/100,8.65,0),forward=stepPose(i/100,0,-8.65);
 assert(Math.max(lateral.left.lift,lateral.right.lift)<3);
 assert(lateral.left.x<lateral.right.x);
 assert.equal(Math.abs(lateral.left.depth),0);
 assert(forward.left.x<forward.right.x);
}
console.log('Foot placement, lateral steps, stopping at glass, independent movement, turns and position corrections OK.');
