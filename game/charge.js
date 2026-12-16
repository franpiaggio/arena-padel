// Charge follows real time, independently of frame rate and court simulation.
// Hold ownership prevents a second finger or another key from firing the shot.
export const fullChargeMs=620;
const tapMs=90;
const amount=ms=>Math.min(1,Math.max(0,(ms-tapMs)/(fullChargeMs-tapMs)));

export function createCharges(onFull){
 const holds=[null,null];
 function cancel(i,source){
  const hold=holds[i];
  if(!hold||source!==undefined&&source!==hold.source)return;
  hold.player.charge=0;
  holds[i]=null;
 }
 function valid(g,hold){
  const {player,rally}=hold;
  return g && g.players[player.id]===player &&
   (g.phase==='play'||g.phase==='serve') &&
   (rally===g.rally||g.last!==player.team);
 }
 function start(g,i,source,now){
  if(!g||holds[i]||!['play','serve'].includes(g.phase))return;
  const player=g.players.find(p=>p.control===i);
  if(!player||g.phase==='serve'&&g.server===player.team&&g.serverId!==player.id)return;
  holds[i]={source,player,rally:g.rally,since:now};
 }
 function update(g,now){
  for(let i=0;i<holds.length;i++){
   const hold=holds[i];
   if(!hold)continue;
   if(!valid(g,hold)){cancel(i);continue}
   const p=hold.player,prev=p.charge;
   p.charge=amount(now-hold.since);
   if(p.charge===1&&prev<1)onFull?.(i);
  }
 }
 function release(g,i,source,now){
  const hold=holds[i];
  if(!hold||hold.source!==source)return null;
  const value=valid(g,hold)?amount(now-hold.since):null;
  cancel(i);
  return value;
 }
 return {start,update,release,cancel,clear(){cancel(0);cancel(1)}};
}
