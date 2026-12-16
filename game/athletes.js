import {stepPose} from './footwork.js';
// 48px arcade athletes. All artwork is drawn on the same integer grid, including
// the rotated racket face. Positions are anchored to the middle of the stance.
const ink = '#16122f', ink2 = '#292244', white = '#fff9e5', ice = '#bce4fa',
  blue = '#7e90c2', violet = '#4e4b82', sun = '#fff6ae', honey = '#ffc06b',
  tan = '#eb8354', shade = '#b34c49', skinDark = '#743247';
const gold = ['#5b331e','#ab640c','#ed9705','#ffc408','#fff38a'];
const red = ['#59183e','#a3254b','#eb394c','#ff6855','#ffbb75'];
const navy = [ink,'#132038','#283452','#415476','#7289a7'];
const chalk = ['#4b466d','#7978aa','#bcbde0','#f1eff0','#fff9e5'];
const faces = [
  [
    '       #  #   ',
    '  # ###h##h#  ',
    '  #hHhhHhTh## ',
    ' #HhHhHHHHHh# ',
    ' #HHHHHHHhHH# ',
    '##wWWWWWWWWW# ',
    ' #bwwwWWWWWb# ',
    ' #t#HHHHHH#t# ',
    ' #s#HHHHH##s# ',
    '  ##s#H##st#  ',
    '   #ss#Hss#   ',
    '    #sstt#    '
  ],
  [
    '      # ##    ',
    '   ###h#h# #  ',
    '  #hHhhHHht#  ',
    ' #hHHHHHHHhh# ',
    ' #HHHH#HHHHH# ',
    ' #HHTTTH#TtH# ',
    ' #H##sTTs##H# ',
    ' #tTW#TT#Wts# ',
    ' #stTTTttts#  ',
    '  ##TTTsTt#   ',
    '   #tTssst#   ',
    '    #tttt#    ',
    '     ####     '
  ]
];
// Cropped, light hair and dark headbands make the second athlete readable
// even when the two silhouettes get close during a net crossover.
const partners = [
  [
    '    ######    ',
    '   #GWhGGH##  ',
    '  #WhGhGGhH#  ',
    ' #GhhGhhHGHh# ',
    ' #hHhhHHhhHH# ',
    ' #BbbbbbbbbB# ',
    ' #BBBBBBBBBB# ',
    ' #t#hhhhHH#t# ',
    ' #s#HHHHHH#s# ',
    '  ##H#hh#Hs#  ',
    '   #ss##st#   ',
    '    #sstt#    '
  ],
  [
    '   ##  ###    ',
    '  #GW##GhH##  ',
    ' #GGhGhGGHhh# ',
    ' #hHhhHhhHhH# ',
    ' #bbbbbbbbbb# ',
    ' #BBBBBBBBBB# ',
    ' #H##sTTs##H# ',
    ' #tTW#TT#Wts# ',
    ' #stTTTttts#  ',
    '  ##TTTsTt#   ',
    '   #tTssst#   ',
    '    #tttt#    ',
    '     ####     '
  ]
];
const numbers = {
  solo:['11111','00011','00110','00110','01100','01100'],
  first:['00110','01110','00110','00110','00110','01111'],
  second:['11111','00011','11111','11000','11000','11111']
};
// Relative to the shoulders: elbow, grip, blade angle, off elbow and palm.
// In the ready position the off hand steadies the neck above the grip.
const guard=[8,8, 3,7, 42, -6,8, 4,4];
const service=[8,7, 10,10, 117, -7,7, -9,8];
const takeback=[10,4, 13,0, 30, -8,6, -6,3];
const serveLoad=[10,6, 14,7, 86, -8,7, -10,11];
const drive = [
  [0,...guard], [.15,...takeback],
  [.34,12,4, 17,5, 99, -8,7, -6,6],
  [.49,9,6, 9,6, 65, -8,7, -7,9],
  [.68,5,7, -2,6, -69, -7,8, -6,10],
  [.79,6,8, -1,9, -28, -7,8, -4,10],
  [.92,8,8, 2,9, 40, -7,8, 1,7],
  [1,...guard]
];
const smash = [
  [0,...guard], [.13,12,0, 12,-5, 59, -8,4, -8,-2],
  [.34,8,-5, 10,-10, 2, -8,6, -7,3],
  [.51,7,-3, 4,-4, -49, -9,6, -8,9],
  [.72,4,5, -1,8, -95, -7,8, -4,11],
  [.84,6,7, 0,10, -25, -7,8, -5,10],
  [1,...guard]
];
const {round:R, sin, cos, PI, min, max, abs} = Math;
const mix = (a,b,f) => a+(b-a)*f;
function interp(seq,t) {
  for (let i=1; i<seq.length; i++) {
    const a=seq[i-1], b=seq[i];
    if (b[0]>=t) return a.slice(1).map((v,k)=>mix(v,b[k+1],(t-a[0])/(b[0]-a[0])));
  }
  return seq[0].slice(1);
}
// A backhand crosses the chest. Keep the head, shirt and planted feet facing
// the same way, including when the ball changes sides at the last instant.
const backReady=[3,8, -4,6, -28, -9,7, -6,3];
const backLoad=[-1,6, -10,2, -48, -11,6, -12,0];
const backDrive=[
  [0,...backReady], [.15,...backLoad],
  [.34,-4,4, -14,4, -93, -12,6, -15,3],
  [.5,1,6, -5,5, -45, -10,7, -7,3],
  [.7,9,4, 10,2, 55, -6,7, 1,6],
  [.84,9,7, 7,5, 60, -6,7, 3,5], [1,...guard]
];
const backHigh=[
  [0,...backReady], [.13,0,2, -8,-5, -44, -9,3, -9,-6],
  [.34,-1,-5, -8,-10, -7, -9,5, -8,1],
  [.52,5,-3, 0,-5, 35, -8,6, -6,7],
  [.74,10,6, 12,6, 75, -7,8, -4,9], [1,...guard]
];

function strokeTarget(p,serve,prepare=0,back=false){
 const s=min(1,max(0,p.swing||0)),load=s?0:p.charge||0;
 const turn=back?-1:1;
 let arm;
 if(s)arm=interp(back?(p.high?backHigh:backDrive):(p.high?smash:drive),s);
 else if(serve)arm=service.map((v,i)=>mix(v,serveLoad[i],load));
 else if(prepare||load)arm=guard.map((v,i)=>mix(mix(v,takeback[i],load),mix(backReady[i],backLoad[i],load),prepare));
 else arm=guard;
 return {arm,load,action:sin(s*PI),serve:serve&&!s?1:0,
  jump:p.high?sin(min(1,s/.68)*PI):0,
  twist:turn*sin(s*2*PI)-load*.68*(1-2*prepare)};
}

// The match resolves contact immediately at swing=.24. Advance only the
// artwork toward that pose, in sprite units per second, without queuing input.
export function trackStroke(){
 const states=new WeakMap();
 return function sample(p,g,now){
  const serve=g.phase==='serve'&&g.serverId===p.id;
  let prepare=0;
  if(!p.swing&&g.phase==='play'&&p.team===g.receiver&&!g.frozen){
   const b=g.ball,dx=(b.x+b.vx*.045-p.x)*(p.team?-1:1);
   prepare=min(1,max(0,-dx*3))*min(1,max(0,3.4-abs(b.y-p.y)))*min(1,max(0,3-abs(dx)));
  }
  const back=p.swing>0&&p.hand*(p.team?-1:1)<0;
  const next=strokeTarget(p,serve,prepare,back),prev=states.get(p),dt=prev?now-prev.time:0;
  if(prev&&dt>=0&&dt<.18){
   // Start the transfer of weight from rest, not at peak racket speed.
   const step=!prev.action&&next.action?dt-min(.008,dt*.5):dt;
   const approach=(a,b,rate)=>a+max(-step*rate,min(step*rate,b-a));
   for(const k of ['load','action','serve','jump','twist'])next[k]=approach(prev[k],next[k],k==='twist'?19:14);
   if(next.arm!==prev.arm)next.arm=next.arm.map((v,i)=>approach(prev.arm[i],v,i===4?1440:240));
  }
  next.time=now;
  states.set(p,next);
  return next;
 };
}

export function athlete(ctx,x,y,height,side,pose={}) {
  const {time=0, motion=stepPose(0,0,0), swing=0, charge=0, hand=1, high=false, serve=false, partner=false} = pose;
  // The intro mirrors the whole original pose at contact. During a match
  // the tracked arms animate a backhand while the player keeps facing forward.
  const flip = pose.stroke ? (side?-1:1) : (hand<0?-1:1);
  const size=height/48, rear=!side, kit=rear?gold:red, shorts=rear!==partner?navy:chalk;
  const palette = {'#':ink, h:rear?'#995045':'#564069', H:rear?'#52293a':ink2, W:white,w:ice,b:blue,
    T:honey,t:tan,s:shade, f:rear?'#ffed8e':'#ffbb7b',F:white,Z:'#464779',z:'#312d5d','.':'#0d0d2a'};
  if(partner) Object.assign(palette, {
    H:'#984237', h:'#e5913e', G:'#ffda79', B:ink2, b:rear?'#65eced':'#ffa899',
    f:rear?'#4efff4':'#ffa3dd', Z:rear?'#217995':'#953558'
  });
  // Pixel spans are snapped after scaling so tiny on-court sprites stay crisp.
  ctx.save();
  ctx.translate(R(x),R(y));
  ctx.scale(flip,1);
  let prev;
  function box(x,y,w,h,c){
    if(prev!==c){ctx.fillStyle=c;prev=c}
    const l=R(x*size), t=R((y-48)*size), r=R((x+w)*size), b=R((y+h-48)*size);
    if(r>l && b>t) ctx.fillRect(l,t,r-l,b-t);
  }
  function dot(x,y,c){box(R(x),R(y),1,1,c)}
  function stripe(a,b,u,v,c){
    const n=max(1,R(max(abs(u-a),abs(v-b))));
    for(let i=0;i<=n;i++)dot(mix(a,u,i/n),mix(b,v,i/n),c);
  }
  function poly(c,...xy){
    const n=xy.length;
    let start=100,end=-100;
    for(let i=1;i<n;i+=2){start=min(start,xy[i]);end=max(end,xy[i])}
    for(let y=Math.ceil(start);y<end;y++){
      let l=100,r=-100;
      for(let i=0,j=n-2;i<n;j=i,i+=2){
        const a=xy[i+1],b=xy[j+1];
        if((a<=y && b>y)||(a>y && b<=y)){
          const xx=mix(xy[i],xy[j],(y-a)/(b-a));
          l=min(l,xx);r=max(r,xx);
        }
      }
      if(l<=r) box(R(l),y,R(r)-R(l)+1,1,c);
    }
  }
  // A tapered limb made from overlapping discs. Shading is placed by hand.
  function limb(a,b,u,v,w,z,c) {
    const n=max(1,R(max(abs(u-a),abs(v-b))));
    for(let i=0;i<=n;i++){
      const x=R(mix(a,u,i/n)),y=R(mix(b,v,i/n)),d=R(mix(w,z,i/n)),h=d>>1;
      if(d>3) {
        box(x-h+1,y-h,d-2,d,c);
        box(x-h,y-h+1,d,d-2,c);
      } else box(x-h,y-h,d,d,c);
    }
  }
  const {run,weight,forward,brake,bend:compression}=motion;
  const {load,action,jump,twist,arm}=pose.stroke??strokeTarget({swing,charge,high},serve);
  const hold=pose.stroke?.serve??Number(serve);
  const lean=motion.lean*flip, lateral=motion.side*flip;
  const support=weight*flip, towardsNet=forward*(rear?-1:1);
  const hip=R(support*1.15+twist*1.5+lean*.75);
  const waist=R(26.1+.55*sin(time*4.1+side*2)*(1-run)+compression-jump*3+load*1.45+hold*.55);
  const top=waist-11,torso=hip+R(lean*3.35+twist*1.85+support*.42);
  const head=torso+R(lean*1.1)+R(hold*2)-1;
  const turn=R(1.25*lean+motion.counter*.65*(1-action));
  const feet=flip>0?[motion.left,motion.right]:[motion.right,motion.left];
  function leg(d,step) {
    const shoe=R(step.x*flip+d*twist*.7);
    const foot=R(44.4+(step.ground??step.depth*.44)-step.lift-jump*2.4);
    const hipX=hip+d*3;
    const knee=R(mix(hipX,shoe,.44)+d*(1.25+.65*brake+.45*step.roll)+lateral*1.3);
    const bend=R(mix(waist,foot,.48)-step.roll*(1.1+towardsNet*.7)+step.depth*.07);
    const thigh=R(mix(hipX,knee,.53)),hem=R(mix(waist,bend,.53));
    const calf=R(mix(knee,shoe,.44)),mid=R(mix(bend,foot,.44));
    const sock=R(mix(knee,shoe,.64)),band=R(mix(bend,foot,.64));
    // Leg and calf.
    limb(thigh,hem,knee,bend,7,6,ink);
    limb(knee,bend,calf,mid,6,6,ink);
    limb(calf,mid,shoe,foot,6,5,ink);
    limb(thigh,hem,knee,bend,5,4,shade);
    limb(knee,bend,calf,mid,4,4,tan);
    limb(calf,mid,shoe,foot,4,3,shade);
    stripe(thigh+d,hem,knee+d,bend-1,tan);
    stripe(knee+d,bend,calf+d,mid,honey);
    stripe(knee-d,bend-1,calf-d,mid,shade);
    if(rear) stripe(knee-1,bend,knee+1,bend,skinDark);
    else box(knee-1,bend-1,2,2,honey);
    // Tube sock, cuff stripe and trainer.
    limb(sock,band,shoe,foot,4,3,ice);
    box(sock-2,band,4,1,white);
    box(sock-2,band+1,4,1,kit[2]);
    // Turn the lead shoe into a sidestep. Let the heel peel off on recovery.
    const toe=shoe+R(d*(3-1.4*abs(forward))+lateral*1.25);
    const toeY=foot+1+R(step.roll*(1+.65*towardsNet));
    limb(shoe,foot+1,toe,toeY,6,5,ink);
    limb(shoe,foot+1,toe,toeY,4,3,blue);
    stripe(shoe-d,foot,toe,toeY,white);
    stripe(shoe-d,foot+1,shoe+d,foot+1,kit[3]);
    stripe(shoe-d,foot+2,toe,toeY+1,violet);
    dot(toe+d,toeY,white);
    // Shorts.
    limb(hipX,waist+1,thigh,hem,9,9,ink);
    limb(hipX,waist+1,thigh,hem,7,7,shorts[1]);
    limb(hipX+d,waist+1,thigh+d,hem,5,4,shorts[3]);
    stripe(hipX+3*d,waist+1,thigh+3*d,hem,kit[3]);
    stripe(thigh-2*d,hem+1,thigh+2*d,hem+1,shorts[2]);
    dot(thigh+2*d,hem+1,shorts[4]);
  }
  if(feet[0].depth<=feet[1].depth){leg(-1,feet[0]);leg(1,feet[1])}
  else{leg(1,feet[1]);leg(-1,feet[0])}
  box(hip-4,waist,9,4,shorts[1]);
  box(hip-3,waist+1,7,1,shorts[2]);
  const carrying=serve&&!swing;
  const [ex,ey,wx,wy,angle,ox,oy,px,py]=arm;
  function racket(x,y,angle){
    // The grip turns with the wrist. Place perforations individually to
    // preserve the regular grid when the racket rotates on a coarse grid.
    const rad=angle*PI/180, c=cos(rad),d=sin(rad), ax=R(x+11*d),ay=R(y-11*c),
      bx=R(x+4*d), by=R(y-4*c);
    limb(x,y,bx,by,4,4,ink);
    limb(x,y,bx,by,2,2,white);
    limb(bx,by,ax,ay,4,10,ink);
    limb(bx,by,ax,ay,2,8,palette.f);
    dot(bx+d,by-c,ink);
    for (const [r,color] of [[6,ink],[5,palette.f],[4,palette.Z]]){
      for(let j=-r;j<=r;j++){
        const w=Math.floor(Math.sqrt((r+.35)**2-j*j));
        box(ax-w,ay+j,2*w+1,1,color);
      }
    }
    for(let j=-2;j<=2;j++){
      for(let i=-2;i<=2;i++){
        if(i*i+j*j>4)continue;
        const X=R(1.85*(i*c-j*d)),Y=R(1.85*(i*d+j*c));
        dot(ax+X,ay+Y,palette['.']);
      }
    }
    stripe(ax-3,ay-4,ax-1,ay-5,white);
    dot(ax-4,ay-3,white);
  }
  // Keep the hands together over a sidestep. Only the elbows counterbalance
  // the stride until the player draws the racket back.
  const sway=motion.counter*flip*(1-action)*(1-load);
  const tuck=run*(1-action)*(1-load);
  const backView=rear?(1-(pose.stroke?.serve??Number(carrying)))*(1-action)*(1-load):0;
  const handsX=torso+R(.75*sway+2.1*backView);
  const handsY=top+R(-.65*tuck+.45*sway-(rear?1:0)*(1-action));
  const grip=[R(handsX+wx),R(handsY+wy)];
  const palm=[R(handsX+px),R(handsY+py)];
  const elbow=[R(torso+ex+.65*sway+1.4*backView),R(top+ey-turn+backView)];
  const offElbow=[R(torso+ox-.65*sway-2.5*backView),R(top+oy+turn)];
  const ballHand=carrying?[R(x)+flip*R(palm[0]*size),R(y)+R((palm[1]-48)*size)]:null;
  function sleeve(d,[u,v]){
    const a=torso+d*6,b=top+1-d*turn;
    limb(a,b,u,v,7,6,ink);
    limb(a,b,u,v,5,4,shade);
    stripe(a+d,b,u+d,v,honey);
    const m=R(mix(a,u,.47)),n=R(mix(b,v,.47));
    limb(a,b,m,n,8,7,ink);
    limb(a,b,m,n,6,5,kit[2]);
    stripe(a+d,b-2,m+2*d,n-1,kit[4]);
    stripe(m-d,n+1,m+d,n+1,kit[1]);
  }
  function forearm(d,[u,v],[p,q]){
    const wristX=R(mix(u,p,.52)),wristY=R(mix(v,q,.52));
    limb(u,v,p,q,6,5,ink);
    limb(u,v,p,q,4,3,tan);
    stripe(u,v-1,p,q-1,honey);
    stripe(u-d,v,u-d,v+1,shade);
    limb(wristX,wristY,wristX,wristY,5,5,ink);
    box(wristX-1,wristY-1,3,3,partner?palette.f:ice);
    box(wristX-1,wristY-1,3,1,white);
    limb(p,q,p,q,5,5,ink);
    box(p-1,q-1,3,3,tan);
    box(p-1,q-1,2,1,honey);
    dot(p+1,q+1,skinDark);dot(p-1,q+1,shade);
  }
  function hands(){
    racket(grip[0],grip[1],angle+sway*3);
    forearm(1,elbow,grip);
    forearm(-1,offElbow,palm);
  }
  sleeve(-1,offElbow);
  sleeve(1,elbow);
  if(rear)hands();
  poly(ink,torso-4,top-3,torso+4,top-3,torso+7,top-1-turn,torso+7,top+4-turn,
    hip+6,waist,hip+6,waist+2,hip-6,waist+2,hip-6,waist,torso-7,top+4+turn,torso-7,top-1+turn);
  poly(kit[2],torso-4,top-2,torso+4,top-2,torso+6,top-turn,torso+6,top+3-turn,
    hip+5,waist+1,hip-5,waist+1,torso-6,top+3+turn,torso-6,top+turn);
  poly(kit[3],torso-4,top-2,torso+4,top-2,torso+6,top,torso+4,top+5,
    hip+3,waist-1,hip-2,waist-2,torso-5,top+5,torso-6,top);
  for(const d of [-1,1]){
    stripe(torso+d*3,top-2,torso+d*6,top-d*turn,kit[4]);
    stripe(torso+d*6,top+4,hip+d*4,waist-1,kit[1]);
    stripe(torso+d*5,top+6,hip+d*5,waist,shorts[1]);
  }
  stripe(hip-4,waist,hip+4,waist-1,kit[1]);
  stripe(hip-4,waist-3,hip-1,waist-2,kit[4]);
  // Jersey number and club crest.
  const mid=R(mix(torso,hip,.35));
  if(rear){
    const number=partner?numbers.second:pose.partner===false?numbers.first:numbers.solo;
    for(let j=0;j<6;j++)for(let i=0;i<5;i++)if(number[j][flip<0?4-i:i]==='1')dot(mid-2+i,top+2+j,ink2);
  }else{
    box(mid+2,top+2,2,2,white);dot(mid+2,top+4,kit[4]);
    if(partner){
      box(mid-4,top+5,9,2,kit[1]);
      box(mid-4,top+5,9,1,white);
    }else{
      stripe(mid-4,top+3,mid+2,top+7,kit[2]);
      stripe(mid-4,top+4,mid+1,top+7,kit[1]);
    }
  }
  if(!rear)hands();
  poly(ink,head-4,top-5,head+4,top-5,head+3,top,head,top+2,head-3,top);
  poly(shade,head-3,top-5,head+3,top-5,head+2,top-1,head,top+1,head-2,top-1);
  stripe(head+2,top-3,head+1,top-1,tan);
  dot(head,top+1,kit[1]);
  if(rear && !partner) {
    const tail=R(1.2*sin(time*9)+run*1.2);
    stripe(head-4,top-7,head-9,top-5-tail,ink);
    stripe(head-5,top-6,head-9,top-4-tail,white);
    stripe(head-5,top-5,head-8,top-3-tail,ice);
  }
  const pixels=(partner?partners:faces)[side?1:0];
  for(let j=0;j<pixels.length;j++){
    for(let i=0;i<pixels[j].length;i++){
      const c=palette[pixels[j][i]];
      if(c)dot(head+i-7,top-14+j,c);
    }
  }
  ctx.restore();
  return ballHand;
}
