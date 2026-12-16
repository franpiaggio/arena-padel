// Render between fixed 120 Hz steps. Neither this sample nor the short
// reconciliation below is used to score, choose a target or test a hit.
const bound=(v,a,b)=>Math.max(a,Math.min(b,v));
const speed=b=>Math.hypot(b.vx,b.vy,b.vz);
export function trackBall(){
 let game,previous,rally,at,correction;
 return function sample(g,fraction=0){
  const b=g.ball;
  if(g.mode!=='online'||g.phase!=='play'){
   game=previous=correction=null;
   return b;
  }
  const dt=bound(fraction,0,1/120),t=g.t+dt;
  const step=g.frozen?0:dt;
  const view={...b,x:b.x+b.vx*step,y:b.y+b.vy*step,z:Math.max(0,b.z+b.vz*step)};
  if(g!==game||t<at||t-at>.1||rally!==g.rally){
   correction=null;
   if(g===game&&previous&&g.rally===rally+1&&g.receiver===0&&
      !b.serve&&t>=at&&t-at<=.1&&view.y<0){
    // When the other device returns a ball, any remaining transport
    // jitter must not relocate it by several frames in one drawing.
    const x=previous.x-view.x,y=previous.y-view.y,z=previous.z-view.z;
    const gap=Math.hypot(x,y,z);
    const stride=Math.max(speed(b),speed(previous))*Math.max(1/120,t-at);
    if(gap>stride){
     const keep=1-stride/gap;
     correction={x:x*keep,y:y*keep,z:z*keep,start:t,
      duration:bound(.08+(gap-stride)*.085,.08,.19),depth:view.y};
    }
   }
  }
  if(correction){
   const c=correction;
   // Use exact coordinates again before the receiver can touch the ball.
   const u=bound(Math.max((t-c.start)/c.duration,1-view.y/c.depth),0,1);
   const weight=(1-u)*(1-u)*(1+2*u);
   view.x+=c.x*weight;view.y+=c.y*weight;view.z=Math.max(0,view.z+c.z*weight);
   if(u>=1)correction=null;
  }
  game=g;at=t;rally=g.rally;previous=view;
  return view;
 };
}
