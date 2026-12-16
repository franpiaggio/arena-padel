// Node 22.13+. Run the same load as latency.mjs using the real RTC adapter,
// room signaling and encrypted messages, with only the network APIs simulated.
// This measures application overhead under a model, not production WebRTC speed.
import assert from 'node:assert/strict';
import { measure } from './latency.mjs';
import { openRoom } from '../game/rooms.js';
import { createRelay } from '../server/local.js';

function network({reorder=false,delayFor}={}) {
  const peers=[],shots=[],acks=[];
  let active=false,broken=false,loseAck=false,seed=124,wirePackets=0;
  const sdp='v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n';
  function connect(){
    if(active||broken||peers.length!==2||peers.some(p=>!p.local||!p.remote||!p.route))return;
    active=true;
    setTimeout(()=>{
      for(const peer of peers){
        peer.connectionState='connected';
        for(const channel of peer.channels)channel.readyState='open';
      }
      for(const peer of peers)for(const channel of peer.channels)channel.onopen?.();
    // Align the end of the handshake to a common warm-up boundary. Native
    // WebCrypto schedules asynchronous jobs outside the virtual JS clock.
    },reorder?20:Math.max(20,4000-performance.now()));
  }
  class SimulatedRTC {
    constructor(){
      this.side=peers.length;
      peers.push(this);
      this.channels=[];
      this.connectionState='new';
    }
    createDataChannel(label,options) {
      const side=this.side,id=options.id;
      const channel={
        label,...options,readyState:'connecting',bufferedAmount:0,due:0,
        close(){this.readyState='closed';this.onclose?.()},
        send(data){
          assert.equal(this.readyState,'open');
          const packet=JSON.parse(data);
          // A silent outage loses the acknowledgement of an already-delivered
          // shot. The sender must time out and replay it without scoring twice.
          if(loseAck&&packet.kind==='ack')broken=true;
          if(broken)return;
          wirePackets++;
          // Both legs are independently sampled from a fixed 10–30 ms trace.
          seed=(Math.imul(seed,1664525)+1013904223)>>>0;
          const now=Date.now();
          if(packet.kind==='shot')shots.push({data,ordered:this.ordered,at:now});
          if(packet.kind==='ack')acks.push(packet.id);
          const delay=delayFor?delayFor(packet,this.ordered):reorder?(this.ordered?30:10):10+Math.floor(seed/4294967296*21);
          const due=now+delay;
          this.due=this.ordered?Math.max(due,this.due):due;
          setTimeout(()=>{
            const remote=peers[1-side].channels[id];
            if(!broken&&remote.readyState==='open')remote.onmessage?.({data});
          },this.due-now);
        }
      };
      this.channels[id]=channel;
      return channel;
    }
    async createOffer(){return {type:'offer',sdp}}
    async createAnswer(){return {type:'answer',sdp}}
    async setLocalDescription(description){
      this.local=description;
      const route={candidate:'candidate:1 1 UDP 1 192.0.2.1 10000 typ host',sdpMid:'0',sdpMLineIndex:0};
      this.onicecandidate?.({candidate:{...route,toJSON:()=>route}});
      this.onicecandidate?.({candidate:null});
      connect();
    }
    async setRemoteDescription(description){
      assert.equal(description.sdp,sdp);
      this.remote=description;
      connect();
    }
    async addIceCandidate(candidate){
      assert.ok(this.remote);
      this.route=candidate;
      connect();
    }
    close(){this.connectionState='closed'}
  }
  return {
    SimulatedRTC,shots,acks,
    blockFast(){for(const peer of peers)peer.channels[1].bufferedAmount=4097},
    loseAcknowledgement(){loseAck=true},
    disconnect(){
      assert(active&&!broken);
      broken=true;
      for(const peer of peers){
        peer.connectionState='failed';
        peer.onconnectionstatechange?.();
      }
    },
    count:()=>wirePackets
  };
}

async function run(rtt,cut){
  const rtc=network(),initial=globalThis.RTCPeerConnection;
  const violations=[];
  let httpGame=0,signals=0,replayed=false;
  try{
    globalThis.RTCPeerConnection=rtc.SimulatedRTC;
    const report=await measure({
      rtt,seconds:cut?20:120,posPeriod:156,direct:true,
      disconnect:cut==='lost-ack'?rtc.loseAcknowledgement:cut?rtc.disconnect:undefined,
      onRequest(body,inPlay){
        if(body.includes('m=application')||body.includes('candidate:1 1 UDP'))violations.push('Plain SDP/ICE');
        const {packet}=JSON.parse(body);
        if(packet?.kind==='ice'&&packet.body&&packet.iv)signals++;
        if(packet?.probe?.id==='shot-6')replayed=true;
        if(inPlay&&body.includes('"probe"'))httpGame++;
      }
    });
    assert.deepEqual(violations,[]);
    assert(signals>=4,'Expected encrypted offer, answer and both ICE candidates');
    assert(rtc.count()>0);
    if(!cut){
      assert.equal(httpGame,0,'Game data sent by HTTP despite an active direct channel');
      assert(report.shotMs.p50>=10&&report.shotMs.p95<=30,'Unexpected direct shot latency');
      // Newer shots also carry positions and supersede older motion packets.
      assert(report.positionMs.count >= .98*report.sent.pos);
    }else{
      assert(httpGame>0,'The relay did not take over after disconnection');
      assert(replayed,'Shot 6 must be replayed over the relay');
    }
    console.log(JSON.stringify({test:cut||'direct',modelOneWayMs:[10,30],httpGame,...report}));
  }finally{
    if(initial===undefined)delete globalThis.RTCPeerConnection;
    else globalThis.RTCPeerConnection=initial;
  }
}
for(const rtt of [80,200]){
  await run(rtt,false);
  await run(rtt,'direct-to-http');
  await run(rtt,'lost-ack');
}

// With a blocked ordered stream, the copy arrives first. Drain both copies
// using the virtual clock and check that exactly one message and ACK remain.
for(const stalled of [true,false]){
  const rtc=network({delayFor:({kind},ordered)=>stalled?(kind==='shot'&&ordered?110:10):2});
  const initial=globalThis.RTCPeerConnection;
  try{
    globalThis.RTCPeerConnection=rtc.SimulatedRTC;
    const report=await measure({rtt:80,seconds:12,posPeriod:16,direct:true});
    const originals=rtc.shots.filter(s=>s.ordered),copies=rtc.shots.filter(s=>!s.ordered);
    assert.equal(originals.length,report.sent.shot);
    assert.equal(copies.length,stalled?originals.length:0,'An early ACK cancels the backup');
    assert.equal(rtc.acks.length,originals.length,'Only one ACK per shot');
    assert.equal(report.shotMs.count,originals.length);
    assert.equal(report.shotMs.max,stalled?18:2);
    for(const [i,copy] of copies.entries()){
      assert.equal(copy.data,originals[i].data,'The backup must keep the same ID and payload');
      assert.equal(copy.at-originals[i].at,8);
    }
    console.log(JSON.stringify({test:stalled?'ordered-stall':'early-ack',copies:copies.length,shotMs:report.shotMs}));
  }finally{
    if(initial===undefined)delete globalThis.RTCPeerConnection;
    else globalThis.RTCPeerConnection=initial;
  }
}

// Force a later position past the first shot. The second shot was taken
// after that same position, so only the first pose is stale.
async function reorderedPose(){
  const initial=globalThis.RTCPeerConnection,fetch=globalThis.fetch,relay=createRelay();
  const rtc=network({reorder:true}),messages=[];
  let host,guest,timer,sent=false,accepted;
  try{
    globalThis.RTCPeerConnection=rtc.SimulatedRTC;
    globalThis.fetch=(path,init)=>relay(new Request(new URL(path,'http://localhost'),init));
    await new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(Error('Reordered shots timed out')),5000);
      const handlers={
        direct:true,
        onEnd:reason=>reject(Error(reason)),
        onLink(){
          if(sent||!host?.direct||!guest?.direct)return;
          sent=true;
          host.send({kind:'shot',pair:[2,8,-2,4]});
          host.send({kind:'pos',point:0,pair:[1.8,8,-2,4]});
          host.send({kind:'shot',pair:[1.7,8,-2,4]});
        }
      };
      host=openRoom('',{...handlers,onCode(code){
        guest=openRoom(code,{...handlers,onMessage(packet,meta){
          messages.push([packet.kind,packet.pair[0],meta?.stalePose]);
          if(messages.length===3){
            rtc.blockFast();
            accepted=host.send({kind:'pos',point:0,pair:[1.6,8,-2,4]});
            host.send({kind:'shot',pair:[1.5,8,-2,4]});
          }
          if(messages.length===4)resolve();
        }});
      }});
    });
    assert.equal(host.motionInterval,16);
    assert.equal(accepted,false,'Report a saturated position channel to the sender');
    assert.deepEqual(messages,[['pos',1.8,undefined],['shot',2,true],['shot',1.7,false],['shot',1.5,false]]);
    assert(host.direct&&guest.direct,'A dropped optional copy must not force a relay');
    console.log('Overtaking positions, shot order, stale poses and saturated fast channel OK.');
  }finally{
    clearTimeout(timer);
    host?.close();guest?.close();
    globalThis.fetch=fetch;
    if(initial===undefined)delete globalThis.RTCPeerConnection;
    else globalThis.RTCPeerConnection=initial;
  }
}
await reorderedPose();
