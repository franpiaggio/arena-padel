// Real-time shot emphasis, completely separate from the fixed-step ball motor.
// Both local and remote super shots increment a monotonic event ID. All actors
// slow together, so neither side gains simulation distance, even online.
const STOP=.072, HOLD=.19, END=.50, SLOW=.24;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function integral(t){
 if(t<=STOP)return 0;
 if(t<=HOLD)return (t-STOP)*SLOW;
 if(t<=END){const v=t-HOLD,d=END-HOLD;return (HOLD-STOP)*SLOW+SLOW*v+(1-SLOW)*v*v/(2*d)}
 return (HOLD-STOP)*SLOW+(END-HOLD)*(1+SLOW)/2+t-END;
}
export function createCinematic(){
 let game=null,id=0,age=END,origin=null;
 function observe(g){
  if(g!==game){game=g;id=0;age=END;origin=null}
  if(!g)return false;
  if((g.cinema||0)!==id){id=g.cinema;age=0;origin={x:g.ball.x,y:g.ball.y,z:g.ball.z};return true}
  if(g.phase!=='play'||g.ball.style!=='rush'){age=END;origin=null}
  return false;
 }
 function advance(g,dt){
  observe(g);const old=age;age+=dt;return integral(age)-integral(old);
 }
 function visual(){
  if(age>=END||!origin)return null;
  const progress=clamp(age/END,0,1),enter=clamp(age/.055,0,1),fade=(1-progress)**1.45;
  return {age,progress,intensity:enter*fade,origin};
 }
 return {observe,advance,visual};
}
