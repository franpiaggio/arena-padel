import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {athlete} from '../game/athletes.js';
import {match,tick} from '../game/engine.js';
import {trackSteps} from '../game/footwork.js';
import {createScene} from '../game/scene.js';

// Reference pixels of the original intro at its native 48-pixel scale.
// The service hand, low backhand, smash and windup exercise both uniforms.
const digest=createHash('sha256');
for(const [side,pose] of [
 [0,{serve:true,hand:1}],
 [1,{swing:.34,hand:1}],
 [0,{swing:.51,high:true,hand:-1,partner:true}],
 [1,{charge:.7,hand:-1,partner:true}]
]){
 const pixels=Buffer.alloc(96*96*3);
 let flip;
 const hand=athlete({
  save(){},restore(){},translate(){},scale(x){flip=x},
  fillRect(x,y,w,h){
   const color=parseInt(this.fillStyle.slice(1),16);
   const origin=48+(flip===1?x:-x-w)+96*(76+y);
   for(let j=0;j<h;j++)for(let i=0;i<w;i++)
    pixels.writeUIntBE(color,3*(origin+j*96+i),3);
  }
 },48,76,48,side,pose);
 digest.update(pixels).update(JSON.stringify(hand));
}
assert.equal(digest.digest('hex'),'b4abb3fe33a8f335eb1f0db3db521778357def79252e196e1e1bb06daa3c39c3');

// The intro cuts to a fresh stance after a hard correction. In a live
// match the same displacement can be part of a legitimate turbo dash.
for(const intro of [false,true]){
 const sample=trackSteps(),p={id:0,x:0,y:0};
 sample(p,0,intro);p.x=1.5;
 assert.equal(sample(p,.1,intro).run,intro?0:1);
}

// Draw actual menu frames through the renderer. Record the orientation
// and amount of artwork contributed by each of the four players.
const noop=()=>{},gradient=()=>({addColorStop:noop});
const context={scale:noop,save:noop,restore:noop,translate:noop,beginPath:noop,lineTo:noop,
 closePath:noop,clip:noop,fill:noop,fillRect:noop,createLinearGradient:gradient,createRadialGradient:gradient};
const savedDocument=globalThis.document,random=Math.random;
let seed=42,serves=0,hits=0,mirrored=0;
try{
 Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 globalThis.document={createElement:()=>({getContext:()=>({...context,
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:noop})})};
 let sprites,active;
 const screen={...context,drawImage:noop,scale(flip){active={flip,spans:0};sprites.push(active)},
  restore(){active=null},fillRect(){if(active)active.spans++}};
 const scene=createScene({clientWidth:390,clientHeight:844,getContext:()=>screen});
 const g=match('demo');
 scene.resize(true,false,true);
 for(let frame=0;frame<720;frame++){
  const last=g.rally;
  for(let i=0;i<4;i++)tick(g,1/120);
  if(g.rally>last){
   hits++;
   if(g.rally===1)serves++;
   if(g.players[g.lastId].hand!==(g.last?-1:1))mirrored++;
  }
  sprites=[];
  scene.draw(g,frame*1000/30);
  const order=[1,0].flatMap(team=>g.players.filter(p=>p.team===team).sort((a,b)=>a.y-b.y));
  assert.deepEqual(sprites.map(s=>s.flip),order.map(p=>p.hand));
  assert(sprites.length===4&&sprites.every(s=>s.spans>100),'Each intro athlete must be visible');
 }
}finally{
 Math.random=random;
 if(savedDocument===undefined)delete globalThis.document;
 else globalThis.document=savedDocument;
}
assert(serves>=3&&hits>=15&&mirrored>=3);
console.log('Animated intro: 720 frames, '+serves+' serves, '+hits+' hits, '+mirrored+' mirrored contacts.');
