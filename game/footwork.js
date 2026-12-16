// Animation only. Each player has a stride measured in court metres. The
// drawing code works in the 48-pixel sprite's coordinates, before mirroring.
const {abs,min,max,hypot,exp,sin,cos,PI}=Math;
const smooth=t=>t*t*(3-2*t);
const cycle=speed=>.91+.235*speed;
const pixelsPerMetre=27.5;

export function stepPose(phase,vx,vy,brake=0){
 const speed=hypot(vx,vy),run=min(1,speed/2.6),effort=min(1,speed/8.65);
 const ax=speed?vx/speed:0,ay=speed?vy/speed:0;
 const side=abs(ax),depth=abs(ay),along=depth*run;
 const span=cycle(speed)*pixelsPerMetre;
 const plant=min(.21,(6.25+1.8*depth)/span);
 const width=8.4+run*1.1-along*along*4.25+brake*.8;
 function shoe(d){
  // Right and left contacts are half a stride apart. The supporting foot
  // travels backwards relative to the hip at court speed, then recovers low.
  const u=(phase+(d===1?.5:1))%1-.5;
  const moving=abs(u)>plant;
  const recovery=(u<0?u+1:u)-plant;
  const f=moving?recovery/(1-2*plant):0;
  const offset=(moving?plant*(2*smooth(f)-1):-u)*span*run;
  const airborne=moving?sin(PI*f)**2:0;
  const lift=airborne*run*(1.85+effort*.95+depth*1.5);
  const x=d*width+ax*offset-d*airborne*along*1.15;
  return {x,depth:ay*offset,lift,roll:airborne*run,plant:!moving};
 }
 const left=shoe(-1),right=shoe(1);
 const contact=cos(phase*4*PI);
 const shift=cos(phase*2*PI)*run;
 const open=-(ax*run)*sin(phase*2*PI);
 return {left,right,run,side:ax*run,forward:ay*run,
   lean:ax*effort,weight:shift,brake,
   bend:run*(.8+side*.39+contact*(.58+effort*.34))+open*.91+brake*1.25,
   counter:sin(phase*2*PI)*run*(.35+depth*.65)};
}

// Project the soles separately so a planted shoe stays over the same spot
// when a player approaches the net or backs up at the edge of the court.
export function projectSteps(motion,p,project,[x,y,h]){
 for(const foot of [motion.left,motion.right]){
  const [u,v]=project(p.x+foot.x/pixelsPerMetre,p.y+foot.depth/pixelsPerMetre);
  foot.x=(u-x)*48/h;
  foot.ground=max(-4.5,min(4.5,(v-y)*48/h));
 }
 return motion;
}

// Keep the animation independent of requested input (which may continue at
// a wall), network corrections and the handedness of the current stroke.
export function trackSteps(){
 const tracks=new WeakMap();
 return function sample(p,time,intro=false){
  let a=tracks.get(p);
  const dt=a?time-a.t:0;
  const dx=a?p.x-a.x:0,dy=a?p.y-a.y:0,distance=hypot(dx,dy);
  // The intro resets the stride on hard cuts. Live play also tracks the
  // full 16 m/s turbo and fast corrections of a remote player's position.
  const maxSpeed=intro?12:16;
  if(!a||dt<0||dt>.25||distance>dt*maxSpeed+.08){
   a={x:p.x,y:p.y,t:time,vx:0,vy:0,phase:0,brake:0};
   tracks.set(p,a);
  }else if(dt>0){
   const vx=dx/dt,vy=dy/dt,speed=hypot(vx,vy);
   const prev=hypot(a.vx,a.vy);
   if(prev<.12&&speed>.12){
    const leadRight=abs(vx)>.3?vx>0:(p.id&2)===0;
    a.phase=leadRight?.5:0;
   }
   const slowing=prev>0?prev-(vx*a.vx+vy*a.vy)/prev:0;
   a.brake=max(a.brake*exp(-dt*19),min(1,max(0,slowing-2.5)/9));
   const k=1-exp(-dt*30);
   a.vx+=(vx-a.vx)*k;
   a.vy+=(vy-a.vy)*k;
   if(hypot(a.vx,a.vy)<.09)a.vx=a.vy=0;
   if(a.brake<.015)a.brake=0;
   a.phase=(a.phase+distance/cycle(speed))%1;
   a.x=p.x;a.y=p.y;a.t=time;
  }
  return stepPose(a.phase,a.vx,a.vy,a.brake);
 }
}
