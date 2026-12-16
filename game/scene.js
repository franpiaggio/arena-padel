import {trackBall} from './presentation.js';
import {warehouse} from './arena.js';
import {athlete,trackStroke} from './athletes.js';
import {trackSteps,projectSteps} from './footwork.js';
import {clamp,previewAim,SINGLES_HALF} from './engine.js';

const {round:R,min,max,sin,cos,abs,PI}=Math;
const ink='#080f1d';
function art(c){
 const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(R(x),R(y),R(w),R(h))};
 function line(x,y,X,Y,col,w=1){
  let n=max(1,R(max(abs(x-X),abs(y-Y))));
  const b=Math.floor(w/2);
  c.fillStyle=col;for(let i=0;i<=n;i++)c.fillRect(R(x+(X-x)*i/n)-b,R(y+(Y-y)*i/n)-b,w,w);
 }
 function poly(col,...p){c.fillStyle=col;c.beginPath();p.forEach(([x,y])=>c.lineTo(R(x),R(y)));c.closePath();c.fill()}
 function ellipse(x,y,a,b,col){
   a=max(1,a);b=max(1,R(b));for(let j=-b;j<=b;j++){
    const w=R(a*Math.sqrt(max(0,1-j*j/(b*b))));
    box(x-w,y+j,2*w+1,1,col);
   }
 }
 function grad(y,Y,...colors){let g=c.createLinearGradient(0,y,0,Y);colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k));return g}
 function ring(x,y,r,v,color,w=1){
  for(let j=0;j<64;j++){let a=j*PI/32;line(x+cos(a)*r,y+sin(a)*v,x+cos(a+.1)*r,y+sin(a+.1)*v,color,w)}
 }
 return {box,line,poly,ellipse,grad,ring}
}
function layout(W,H,menu,local,buttons,singles){
 const tall=W/H<1.14, phone=W/H<.72;
 const cx=R(W*(menu&&!tall?.686:.5));
 const wideCtrl=!tall&&buttons&&W/H<1.5;
 const near=R(H*(menu?tall?.729:.895:buttons?tall?.765:wideCtrl?.82:.91:local?.892:.888));
 const far=R(H*(menu?tall?.396:.413:local&&tall&&buttons?.325:tall?.248:.293));
 const halfWidth=singles?SINGLES_HALF:5;
 const framing=min(W*(menu&&!tall?.543:phone?.901:tall?.86:wideCtrl?.72:.832),H*(menu?tall?.71:1.04:1.015));
 // A slightly closer camera keeps singles legible on a narrow phone.
 const aw=framing*(singles?(phone?.94:tall?.88:.80):1);
 const bw=aw*(phone?.684:tall?.63:menu?.55:.56), depth=near-far;
 const scale=min(framing*(phone?.183:.167)*(singles&&phone?1.13:1),depth*(menu?.355:.28),H*.185);
 function project(x,y,z=0){
   const t=(y+10)/20;
   const f=t*bw/(aw*(1-t)+bw*t);
   const w=bw+(aw-bw)*f;
   const h=scale*w/aw;
   return [cx+x*w/(2*halfWidth),far+depth*f-z*h*.423,h]
 }
 return {W,H,cx,tall,phone,near,far,aw,bw,depth,scale,project,menu,local,buttons,singles,halfWidth}
}

function background(c,l){
 const {W,H,cx,tall,near,far,aw,bw,depth,scale,menu,halfWidth,singles}=l;
 // The static court art is painted in tenths of the actual court width.
 const P=(x,y)=>l.project(x*halfWidth/5,y);
 const tools=art(c),{box,line,poly,grad}=tools;
 let seed=24421;const rnd=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
 warehouse(c,l,tools,rnd);
 const surface=(col,w=5)=>poly(col,P(-w,-10),P(w,-10),P(w,10),P(-w,10));
 // The perimeter is a metal channel set into the floor.
 for(let j=4;j>0;j--){
  c.save();c.translate(0,j);surface(j===3?'#3b495e':ink,5.07);c.restore();
 }
 surface('#0a1428',5.09);surface('#7892ad',5.04);
 surface(singles?grad(far,near,'#086480','#108998','#087886','#055771'):grad(far,near,'#2057b6','#286adc','#1559c9','#1446af'));
 c.save();
 c.beginPath();for(let pt of [P(-5,-10),P(5,-10),P(5,10),P(-5,10)])c.lineTo(pt[0],pt[1]);c.closePath();c.clip();
 // Turf grain, subtle lanes and reflections from the glass.
 for(let i=-5;i<5;i+=2)poly('#baceff09',P(i,-10),P(i+1,-10),P(i+1,10),P(i,10));
 for(const s of [-1,1]){
  const X=cx+s*aw*.23,y=near-depth*.31,r=aw*.43;
  const light=c.createRadialGradient(X,y,0,X,y,r);
  light.addColorStop(0,'#68c8ff33');light.addColorStop(1,'#60bdff00');box(X-r,y-r,2*r,2*r,light);
 }
 for(let i=0;i<4;i++){
  let y=far+depth*(.05+i*.06);
  poly('#e7f6ff0d',[cx-aw*.46,y],[cx+aw*.23,y+depth*.38],[cx+aw*.22,y+depth*.423],[cx-aw*.46,y+depth*.04]);
 }
 for(let i=0;i<aw*depth*.24;i++){
  let x=cx+(rnd()-.5)*aw,y=far+rnd()*depth;
  box(x,y,rnd()<.1?2:1,1,rnd()<.5?'#04175b31':'#bfecff22')
 }
 for(let s of [-1,1]){
  poly('#02144949',P(s*5,-10),P(s*5,10),P(s*4.02,10));
  for(let j=-10;j<10;j+=2){
   let a=P(5*s,j),b=P(3.88*s,j+3);
   line(a[0],a[1],b[0],b[1],'#020e4136',2);
  }
 }
 const mark=(x,y,X,Y,w=1,col='#f2f7ff')=>{
  let a=P(x,y),b=P(X,Y);line(a[0],a[1],b[0],b[1],col,w)
 }
 mark(-5,-7,5,-7,1);mark(-5,7,5,7,2);
 mark(0,-7.35,0,7.35,aw>285?2:1);
 mark(-5,0,5,0,1,singles?'#065062':'#143990');
 c.restore();
 // Five panoramic glass panes with a welded steel mesh above them.
 const backH=R(min(scale*bw/aw*1.15,H*.10));
 const Y=R(far-backH),cap=Y-R(backH*.29),x0=R(cx-bw/2);
 box(x0,cap,bw,Y-cap,'#13223640');
 for(let j=cap;j<=Y;j+=3)box(x0,j,bw,1,'#0a101d9e');
 for(let i=0;i<bw;i+=3)box(x0+i,cap,1,Y-cap,'#0a101d9e');
 box(x0,cap-1,bw,2,ink);box(x0,cap-1,bw,1,'#677380');
 box(x0,Y,bw,backH,grad(Y,far,'#739eb72e','#375c7821','#0f3a755e'));
 for(let k=-5;k<5;k+=2){
  let x=R(cx+k*bw/10),u=bw/5;
  poly('#dcf7ff12',[x+u*.44,Y],[x+u*.66,Y],[x+u*.30,far],[x+u*.08,far]);
  poly('#eaffff13',[x+u*.7,Y],[x+u*.76,Y],[x+u*.4,far],[x+u*.34,far]);
  if(k!==-1)for(let i=0;i<3;i++)for(let j=0;j<2;j++){
   box(x+R(u*(k>0?.58:.12)+i*u*.089),Y+4+j*3,max(1,u*.077),2,'#d4eeff55');
  }
  box(x,Y,1,backH,'#8caab987');box(x-1,cap,1,far-cap,'#080f1980');
  box(x-1,cap,2,Y-cap,ink);
  for(let j of [Y+2,far-4]){box(x-1,j,3,2,ink);box(x,j,1,1,'#b0c2d1')}
 }
 box(x0,Y-1,bw,2,ink);box(x0,Y-1,bw,1,'#576676');
 box(x0,far-2,bw,3,'#09162b');box(x0,far,bw,1,'#7b99b1');
 for(let k=0;k<10;k++)box(x0+bw*(k+.5)/10,Y,2,1,'#c8dfeb');
 // Glass and mesh wings.
 for(let s of [-1,1]){
  const position=y=>{let [x,d,h]=P(s*5,y);return [x,d,d-(backH*h*aw/scale/bw)]};
  for(let k=-10;k<10;k+=2){
   let [x,y,t]=position(k),[X,Y,T]=position(k+2);
   let wire=k>=-6&&k<6;
   poly(wire?'#0e1a2a5d':'#52779941',[x,t],[X,T],[X,Y],[x,y]);
   if(wire){
    for(let j=0;j<1;j+=.11)line(x,t+(y-t)*j,X,T+(Y-T)*j,'#0a102a85');
    for(let j=0;j<1;j+=.25)line(x+(X-x)*j,t+(T-t)*j,x+(X-x)*j,y+(Y-y)*j,'#0a1323ac');
   }else{
    for(let j of [.24,.35])line(x+(X-x)*j,t+(T-t)*j,x+(X-x)*(j+.47),y+(Y-y)*(j+.47),'#bdeaff65',j===.24?2:1)
   }
   line(x,y,X,Y,ink,3);line(x-s,y,X-s,Y,'#a4bdca');
   line(x,t,X,T,ink,2);line(x,t-1,X,T-1,'#778da4');
   line(x,y,x,t,ink,2);line(x-s,y,x-s,t,'#58677b');
   if(k===8){line(X,Y,X,T,ink,4);line(X-s,Y,X-s,T,'#7a94a6');box(X-3,T,6,3,'#bccdda')}
  }
 }
 // Shadow of the net.
 const lw=P(-5,0),rw=P(5,0),sh=P(5,1);
 poly('#100c4740',lw,rw,sh,P(-5,1));
 for(let j=-4;j<=4;j++)box(cx+j*aw/10-1,near+2,3,1,'#98a8b7');
 if(menu&&!tall){
   const overlay=c.createLinearGradient(0,0,W*.52,0);
   overlay.addColorStop(0,'#050911f9');overlay.addColorStop(.61,'#070c14e8');overlay.addColorStop(1,'#060c1400');box(0,0,W,H,overlay);
 }
 if(menu&&tall){
  box(0,0,W,far*.8,grad(0,far*.8,'#050914dc','#060b14bd','#090d1800'));
 }
 if((menu||l.buttons)&&tall)box(0,near+6,W,H-near,grad(near+6,H,'#050d1844','#0a101ad1','#060910'));
}
function drawNet(c,l){
 let [x,y,h]=l.project(-l.halfWidth,0),X=l.cx*2-x,T=R(y-h*.39),Y=R(y);
 const {box,line}=art(c);
 box(x,T,X-x,Y-T,'#0d16365c');
 for(let v=T;v<Y;v+=3)box(x,v,X-x,1,'#070d1ebd');
 for(let i=R(x);i<X;i+=3)box(i,T,1,Y-T,'#090f1eaa');
 box(x,T-1,X-x,2,'#f7fff5');box(x,T+1,X-x,1,'#9bced9');
 for(let p of [x,X]){
  box(p-2,T-2,5,Y-T+4,ink);box(p-1,T,1,Y-T,'#8295aa');
  box(p-2,T-3,5,2,'#ffcf47');box(p-1,Y-6,3,4,'#ffbf06');
 }
}
// Athlete art consists of opaque, integer pixel spans. Compose them in a
// reusable sprite so each player takes one drawImage on the game canvas.
function spritePainter(scale){
 const sprite=document.createElement('canvas');
 const ox=Math.ceil(scale)+4,oy=Math.ceil(scale*1.5)+4;
 const w=sprite.width=2*ox,h=sprite.height=oy+Math.ceil(scale*.25)+4;
 const c=sprite.getContext('2d');
 if(!c?.createImageData||!c.putImageData)return athlete;
 const frame=c.createImageData(w,h),pixels=new Uint32Array(frame.data.buffer);
 const colors=new Map(),rgba=new Uint8Array(4),word=new Uint32Array(rgba.buffer);
 let flip,color,unsupported;
 const spans={
  save(){},restore(){},translate(){},scale(s){flip=s},
  set fillStyle(css){
   color=colors.get(css);
   if(color!==undefined)return;
   if(!/^#[a-f0-9]{6}$/i.test(css)){unsupported=true;return}
   const rgb=parseInt(css.slice(1),16);
   rgba[0]=rgb>>16;rgba[1]=rgb>>8;rgba[2]=rgb;rgba[3]=255;
   color=word[0];colors.set(css,color);
  },
  fillRect(x,y,width,height){
   const u=ox+(flip===1?x:-x-width),v=oy+y;
   if(u<0||u+width>w||v<0||v+height>h){unsupported=true;return}
   for(let j=v*w+u; height>0; height--,j+=w)
    for(let i=j;i<j+width;i++)pixels[i]=color;
  }
 };
 return (ctx,x,y,height,team,pose)=>{
  pixels.fill(0);unsupported=false;
  const hand=athlete(spans,x,y,height,team,pose);
  if(unsupported)return athlete(ctx,x,y,height,team,pose);
  c.putImageData(frame,0,0);
  ctx.drawImage(sprite,x-ox,y-oy);
  return hand;
 };
}
export function createScene(canvas) {
 const steps=trackSteps(),strokeFrame=trackStroke(),sampleBall=trackBall();
 const ctx=canvas.getContext('2d',{alpha:false}),cache=document.createElement('canvas');
 let l,paint,signature='',tail=[],lastRally=0,previous=null,camera={zoom:1,dx:0,dy:0};
 function resize(menu,local,buttons,singles=false){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  let height=R(clamp(h/w*630,360,560));
  if(w/h<1.14)height=R(clamp(h/w*248,395,600));
  const width=R(height*w/h);
  const key=[width,height,menu,local,buttons,singles].join('/');
  if(key===signature)return;
  signature=key;canvas.width=cache.width=width;canvas.height=cache.height=height;
  l=layout(width,height,menu,local,buttons,singles);
  // Keep the original hand-drawn title sequence. During play each
  // athlete owns its own surface, never overwritten by the next player.
  paint=menu?null:Array.from({length:singles?2:4},()=>spritePainter(l.scale));
  camera={zoom:1,dx:0,dy:0};
  ctx.imageSmoothingEnabled=false;
  background(cache.getContext('2d',{alpha:false}),l);
  tail=[];
 }
 function draw(g,now,fx=null,fraction=0){
  if(!l||!g)return;
  const {W,H,menu,cx,aw,project:P}=l;
  const {box,line,poly,ellipse,ring}=art(ctx);
  camera={zoom:1,dx:0,dy:0};
  if(fx&&!menu){
   const [px,py]=P(fx.origin.x,fx.origin.y,fx.origin.z),z=1+.075*fx.intensity;
   const focusX=clamp(px,W*.23,W*.77),focusY=clamp(py,H*.25,H*.72);
   camera={zoom:z,dx:focusX*(1-z),dy:focusY*(1-z)};
   ctx.save();ctx.translate(camera.dx,camera.dy);ctx.scale(z,z);
  }
  ctx.drawImage(cache,0,0);
  if(g!==previous||(!menu&&lastRally!==g.rally)||g.phase==='serve')tail=[];
  lastRally=g.rally;previous=g;
  const rem=g.mode==='online'?clamp(fraction,0,1/120):0;
  const b=sampleBall(g,rem),t=g.t+rem;
  if(!menu&&g.phase==='serve'&&g.players[g.serverId].control>=0){
   const d=g.server?-1:1,s=g.serviceLane;
   poly(g.server?'#ff726629':'#ffe56134',P(0,7*d),P(l.halfWidth*s,7*d),P(l.halfWidth*s,10*d),P(0,10*d));
  }
  if(g.phase==='play'&&g.land&&!b.bounces&&!menu){
   const {x,y}=g.land,[X,Y,h]=P(x,y),rad=h*(.12+.035*sin(12*t));
   ring(X,Y,rad,rad*.45,'#edffb3');box(X-1,Y,3,1,'#efffae')
  }
  // The landing ring tracks the incoming ball. A bracketed diamond marks
  // the return target, in the color of the player holding the shot.
  function drawAim(p){
   if(!p.aimPreview||p.control<0||p.swing||g.frozen)return;
   const serving=g.phase==='serve'&&g.serverId===p.id;
   const receiving=g.phase==='play'&&p.team===g.receiver&&(!b.serve||p.id===g.returner);
   if(!serving&&!receiving)return;
   const goal=previewAim(g,p,p.aimPreview.aim,p.aimPreview.depth);
   if(!goal)return;
   const [x,y,h]=P(goal.x,goal.y),r=R(clamp(h*.24,7,15)),v=R(r*.48);
   const color=p.control===1?(p.team?'#ff8f78':'#66f7ff'):'#ffd128';
   // If a defender stands over the target, keep the four ticks legible
   // but leave their sprite visible through the middle.
   const covered=g.players.some(q=>{
    if(q.team===p.team)return false;
    const [u,w,size]=P(q.x,q.y);
    return abs(u-x)<size*.32&&y>w-size&&y<w+v;
   });
   if(!covered)ellipse(x,y,r,v,'#06183652');
   for(const sign of [-1,1]){
    for(const border of [true,false]){
     const col=border?ink:color,w=border?3:1;
     line(x+sign*(r-3),y-v+1,x+sign*r,y,col,w);
     line(x+sign*r,y,x+sign*(r-3),y+v-1,col,w);
     line(x-2,y+sign*v,x+2,y+sign*v,col,w);
    }
   }
   if(!covered)poly('#fffce6',[x-2,y],[x,y-2],[x+2,y],[x,y+2]);
  }
  if(g.frozen)tail=[];
  if(g.phase==='play'&&!g.frozen&&t-(tail.at(-1)?.t??-10)>.012)tail.push({...b,t});
  tail=tail.filter(p=>t-p.t<(b.style==='rush'?.24:.115)&&t>=p.t);
  let [bx,by,bh]=P(b.x,b.y,max(0,b.z)),ballHand;
  function drawBall(){
   if(g.phase==='serve'&&ballHand)[bx,by]=ballHand;
   if(g.phase==='point'||g.phase==='end')return;
   const radius=max(2.5,bh*.084);
   if(b.style==='rush'){const glow=ctx.createRadialGradient(bx,by,0,bx,by,radius*4.4);glow.addColorStop(0,'#d8f6ffde');glow.addColorStop(.34,'#62ceff77');glow.addColorStop(1,'#1a91ff00');ctx.fillStyle=glow;ctx.fillRect(bx-radius*5,by-radius*5,radius*10,radius*10)}
   ctx.save();
   for(let j=0;j<tail.length-1;j++){
    let v=tail[j],q=tail[j+1];
    const [x,y]=P(v.x,v.y,v.z),[X,Y]=P(q.x,q.y,q.z);
    ctx.globalAlpha=.12+j/tail.length*.66;
    const hot=v.power>=.9;
    const col=v.style==='rush'?'#6bafff':v.style==='vibora'?'#e29aff':v.style==='chiquita'||v.style==='bandeja'?'#7fffe7':hot?'#ff5c2d':v.power>.3||v.smash?'#ffaf31':'#edff54';
    line(x,y,X,Y,col,max(1,R(radius*(.55+j/tail.length*1.18+v.power*.65))));
    if(hot)line(x,y,X,Y,'#fff7ad',max(1,R(radius*j/tail.length)));
   }
   ctx.restore();
   ellipse(bx,by,radius+1,radius+1,'#243e48');ellipse(bx,by,radius,radius,'#b9dc00');
   ellipse(bx,by-1,radius-.45,radius-.85,'#f0ff3b');box(bx-radius*.51,by-radius*.69,max(2,radius*.66),max(1,radius*.5),'#ffffe9');
  }
  if(g.phase==='play'){
   const [x,y,h]=P(b.x,b.y);ellipse(x,y,h*.081,h*.035,'#122956ab')
  }
  const glyphs={V:[5,5,5,5,2],O:[7,5,5,5,7],S:[7,4,7,1,7],J:[7,1,1,5,7],1:[2,6,2,2,7],2:[7,1,7,4,7]};
  function marker(x,y,h,p,col,jump){
   const label=g.mode==='local'||g.mode==='coop'?'J'+(p.control+1):'VOS';
   const k=1, yy=R(y-h)-6-R(jump*7),w=label.length*4+4;
   if(p.charge>0){
    const full=p.charge===1, left=clamp(R(x)-21,1,W-43),top=yy-14;
    box(left,top,43,9,ink);
    const light=full&&sin(t*17)>.2;
    for(let n=0;n<10;n++){
     const step=R(clamp(10*p.charge-n,0,1)*3);
     const fill=n<5?col:n<8?'#ffde55':'#ff7839';
     box(left+2+n*4,top+2,3,5,'#34435c');
     if(step){
      box(left+2+n*4,top+2,step,5,light?'#fff69b':fill);
      box(left+2+n*4,top+2,step,1,'#ffffdc');
     }
    }
    if(full){
     const u=left+3+R((t*1.9%1)*36);
     box(u-2,top+1,5,1,'#fff');box(u,top-1,1,5,'#fff');
    }
   }else if(g.phase==='serve'||(p.control===1&&g.mode==='coop')){
    box(x-w/2,yy-12,w,9,ink);box(x-w/2+1,yy-11,w-2,7,col);
    for(let j=0;j<label.length;j++)glyphs[label[j]].forEach((row,v)=>{
     for(let colId=0;colId<3;colId++)if(row&(4>>colId))box(x-w/2+2+4*j+colId,yy-10+v,k,k,ink)
    });
   }
   for(let j=0;j<5;j++)box(x-5+j,yy-3+j,11-j*2,1,ink);
   for(let j=0;j<4;j++)box(x-3+j,yy-3+j,7-j*2,1,col);
  }
  function player(i){
    const p=g.players[i],t=g.t;
    const [x,y,h]=rem?P(clamp(p.x+p.vx*rem,.4-g.halfWidth,g.halfWidth-.4),
      (p.team?-1:1)*clamp(Math.abs(p.y+p.vy*rem),.68,9.52)):P(p.x,p.y);
    const motion=projectSteps(steps(p,t,menu),p,P,[x,y,h]);
    const dx=(x-cx)*.077;
    poly('#0a175759',[x-h*.24,y],[x+h*.21,y],[x+dx+h*.28,y+h*.18],[x+dx-h*.2,y+h*.18]);
    ellipse(x,y,h*.31,h*.065,'#0a173c90');
    const color=p.control===1?(p.team?'#ff8f78':'#66f7ff'):'#ffd128';
    if(!menu&&p.dash>0){for(let j=1;j<5;j++){const [X,Y]=P(p.x-p.dashX*j*.32,p.y-p.dashY*j*.32);ring(X,Y,h*.32,h*.09,j%2?'#69d7ff':'#b6edff')}}
    if(!menu&&p.control>=0){
     const live=p.ready||p.cue;
     ring(x,y,h*(live?.425+.029*sin(t*19):.361),h*(live?.141:.113),p.sweet?'#80ffe3':live?'#ffffef':color,live?2:1);
     if(live)ring(x,y,h*.47,h*.166,color);
    }
    for(const foot of [motion.left,motion.right]){
     ellipse(x+foot.x*h/48,y+foot.ground*h/48,h*.10,h*.025,foot.lift<1?'#0a153d99':'#12173845');
    }
    // Keep direct vector rendering during the cinematic fractional zoom.
    const drawPlayer=menu||fx?athlete:paint[i];
    const stroke=menu?null:strokeFrame(p,g,now/1000);
    const hand=drawPlayer(ctx,R(x),R(y),R(h),p.team,{time:t+i*1.84,partner:i>=2,motion,stroke,swing:p.swing,hand:p.hand,charge:p.charge,high:p.high,serve:g.phase==='serve'&&g.serverId===i});
    if(hand)ballHand=hand;
    if(!menu&&p.control>=0)marker(x,y,h,p,color,stroke.jump);
  }
  function drawTeam(i){
   if(g.singles){player(i);return}
   const j=i+2,order=g.players[i].y<=g.players[j].y;
   player(order?i:j);player(order?j:i)
  }
  drawTeam(1);
  if(b.y<0&&by>P(0,0,.96)[1])drawBall();
  drawNet(ctx,l);
  drawTeam(0);
  if(!menu)for(const p of g.players)drawAim(p);
  if(!(b.y<0&&by>P(0,0,.96)[1]))drawBall();
  for(let e of g.events){
    const age=t-e.t;if(age<0||age>.26)continue;
    if(['point','end','miss'].includes(e.type))continue;
    const [x,y,h]=P(e.x,e.y,e.z);
    const col=e.type==='rush'?'#8edbff':e.type==='slice'?'#70ffdd':e.type==='power'?'#ffcb44':e.type==='smash'?'#ffb346':e.type==='bounce'?'#bafaff':'#ffffae';
    for(let k=0;k<8;k++){
     let a=k*2.4,dist=(.055+age)*h*(1+.33*cos(k*1.4));
     if(e.type==='power'||e.type==='rush'){
      line(x+cos(a)*dist,y+sin(a)*dist,x+cos(a)*dist*1.53,y+sin(a)*dist*1.53,age<.10?'#fff7bf':col,age<.09?2:1)
     }else box(x+cos(a)*dist,y+sin(a)*dist,age<.13?2:1,1,col)
    }
  }
  if(fx&&!menu){
   ctx.restore();
   const strength=fx.intensity,[ox,oy,oh]=P(fx.origin.x,fx.origin.y,fx.origin.z),X=ox*camera.zoom+camera.dx,Y=oy*camera.zoom+camera.dy;
   // Slight blue film vignette and expanding impact rings. Never flash a full
   // white frame or shake the camera out of the playfield.
   const vignette=ctx.createRadialGradient(W*.5,H*.48,min(W,H)*.20,W*.5,H*.48,max(W,H)*.69);
   vignette.addColorStop(0,'#07162c00');vignette.addColorStop(1,`rgba(0,6,21,${.72*strength})`);ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
   ctx.save();ctx.globalAlpha=clamp((1-fx.progress)*.8,0,1);
   const r=oh*(.17+fx.progress*.8);
   ring(X,Y,r,r*.63,'#77ccff',2);ring(X,Y,r*.72,r*.44,'#d9f7ff',1);
   for(let i=0;i<14;i++){const a=i*Math.PI/7+.12,d=r*(1.1+((i*7)%5)*.12);line(X+cos(a)*d,Y+sin(a)*d*.75,X+cos(a)*(d+oh*.21),Y+sin(a)*(d+oh*.21)*.75,i%3===0?'#fff0b5':'#a8e8ff',i%3===0?2:1)}
   ctx.restore();
  }
 }
 // Invert the same perspective and cinematic camera used to draw the court.
 function ground(clientY,rect=canvas.getBoundingClientRect()){
  const y=Number.isFinite(clientY)?((clientY-rect.top)/rect.height*l.H-camera.dy)/camera.zoom:l.project(0,0)[1];
  const f=clamp((y-l.far)/l.depth,0,1),width=l.bw+(l.aw-l.bw)*f;
  return {width,y:20*f*l.aw/width-10};
 }
 return {resize,draw,teamAt(clientY){
  return l&&ground(clientY).y<0?1:0;
 },depthAim(clientY,team=0){
  if(!l)return 0;
  const distance=ground(clientY).y*(team?1:-1);
  if(distance<=0)return 0;
  return clamp((distance-6.25)/3,-1,1);
 },aim(clientX,clientY){
  if(!l)return 0;
  const rect=canvas.getBoundingClientRect(),{width}=ground(clientY,rect);
  const x=((clientX-rect.left)/rect.width*l.W-camera.dx)/camera.zoom;
  return clamp((x-l.cx)/(.45*width),-1,1)
 }}
}
