// Node 22.13+. Run the same load as latency.mjs using the real RTC adapter,
// room signaling and encrypted messages, with only the network APIs simulated.
// This measures application overhead under a model, not production WebRTC speed.
import assert from 'node:assert/strict';
import { measure } from './latency.mjs';

function network() {
  const peers=[];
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
    },Math.max(20,4000-performance.now()));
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
          // A silent outage loses the acknowledgement of an already-delivered
          // shot. The sender must time out and replay it without scoring twice.
          if(loseAck&&JSON.parse(data).kind==='ack')broken=true;
          if(broken)return;
          wirePackets++;
          // Both legs are independently sampled from a fixed 10–30 ms trace.
          seed=(Math.imul(seed,1664525)+1013904223)>>>0;
          const now=Date.now();
          const due=now+10+Math.floor(seed/4294967296*21);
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
    SimulatedRTC,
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
