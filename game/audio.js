export function audio(){
 let ac,noise,room;
 let muted=false;try{muted=localStorage.getItem('pr.mute')==='1'}catch{}
 function enable(){
  if(muted)return;
  try{
   if(!ac){
    ac=new (window.AudioContext||window.webkitAudioContext)();
    // Short early reflections from the glass, then a softer return off the roof.
    // Only the impact noise is sent to the room. UI tones remain dry.
    room=ac.createBiquadFilter();
    room.type='lowpass';room.frequency.value=3600;
    for(const [seconds,level] of [[.036,.18],[.073,.105],[.127,.06]]){
     const delay=ac.createDelay(.15),reflection=ac.createGain();
     delay.delayTime.value=seconds;reflection.gain.value=level;
     room.connect(delay);delay.connect(reflection);reflection.connect(ac.destination);
    }
    noise=ac.createBuffer(1,ac.sampleRate*.25,ac.sampleRate);
    const a=noise.getChannelData(0);
    for(let i=0;i<a.length;i++)a[i]=2*Math.random()-1;
   }if(ac.state==='suspended')ac.resume();
  }catch{}
 }
 function tone(f,end,d,vol,delay=0,type='sine'){
  if(!ac||muted)return;
  const t=ac.currentTime+delay,o=ac.createOscillator(),a=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+d);
  a.gain.setValueAtTime(vol,t);a.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(a);a.connect(ac.destination);o.start(t);o.stop(t+d+.01)
 }
 function snap(v,d,freq){
  if(!ac||muted)return;
  const src=ac.createBufferSource(),a=ac.createGain(),b=ac.createBiquadFilter(),t=ac.currentTime;
  src.buffer=noise;b.type='bandpass';b.frequency.value=freq;b.Q.value=1;
  src.connect(b);b.connect(a);a.connect(ac.destination);a.connect(room);a.gain.setValueAtTime(v,t);a.gain.exponentialRampToValueAtTime(.001,t+d);src.start();src.stop(t+d)
 }
 function play(name){
  if(name==='tap'){tone(560,535,.066,.075,0,'square');tone(830,810,.095,.05,.056,'square')}
  if(name==='loaded'){tone(880,1120,.092,.046,0,'triangle');tone(1320,1580,.10,.035,.045,'triangle')}
  if(name==='power'){tone(376,51,.22,.32);snap(.70,.14,2590);tone(1130,435,.12,.105);tone(137,85,.20,.16,.03)}
  if(name==='dash'){tone(210,700,.2,.09,0,'triangle');snap(.18,.14,1330)}
  if(name==='rush'){tone(160,46,.25,.32);tone(520,1350,.13,.12);snap(.75,.19,3100);tone(1030,1550,.13,.09,.065,'triangle')}
  if(name==='slice'){snap(.33,.12,2900);tone(460,165,.15,.15)}
  if(name==='miss')snap(.19,.18,1020);
  if(['sweet','smash','hit','lob'].includes(name)){
   let k=name==='smash'?1.5:name==='lob'?.78:1;
   tone(280*k,76,.18,.25);snap(.49*k,.105,1900*k);tone(683,320,.1,.08);
   if(name==='sweet'||name==='smash')tone(1120,1420,.095,.042,.032,'triangle')
  }
  if(name==='bounce'){tone(385,97,.115,.16);snap(.078,.061,1840)}
  if(name==='glass'){tone(585,420,.19,.08);tone(1032,980,.128,.027);snap(.1,.078,2520)}
  if(['point','end','lose'].includes(name)){
   const melody=name==='end'?[523,659,784,1047,988,1047,1318]:name==='lose'?[415,349,261]:[587,740,880];
   melody.forEach((f,i)=>tone(f,f,.23,.066,.088*i,'square'))
  }
 }
 return {play,enable,get muted(){return muted},toggle(){muted=!muted;try{localStorage.setItem('pr.mute',muted?'1':'0')}catch{}enable();play('tap')},destroy(){ac?.close()}}
}
