import assert from 'node:assert/strict';
import { createPeer } from '../game/peer.js';

// Deliberately deliver ICE before SDP and open the two streams separately.
const turn = () => new Promise(resolve => setImmediate(resolve));
const sdp = 'v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n';
const peers = [];
class FakePC {
  constructor(config) {
    peers.push(this);
    this.config = config;
    this.channels = [];
    this.routes = [];
  }
  createDataChannel(label, options) {
    const channel = {
      label, ...options, readyState: 'connecting', bufferedAmount: 0, sent: [],
      open() { this.readyState = 'open'; this.onopen(); },
      close() { this.readyState = 'closed'; this.onclose?.(); },
      send(data) { this.sent.push(data); }
    };
    this.channels[options.id] = channel;
    return channel;
  }
  async createOffer() { return { type: 'offer', sdp }; }
  async createAnswer() { return { type: 'answer', sdp }; }
  async setLocalDescription(desc) {
    this.localDescription = desc;
    const route = { candidate:'candidate:1 1 UDP 1 192.0.2.1 10000 typ host', sdpMid:'0', sdpMLineIndex:0 };
    this.onicecandidate({ candidate:{ ...route, toJSON: () => route } });
    this.onicecandidate({ candidate:null });
  }
  async setRemoteDescription(desc) {
    await Promise.resolve();
    this.remoteDescription = desc;
  }
  async addIceCandidate(route) {
    if (!this.remoteDescription) throw Error('Missing SDP');
    this.routes.push(route);
  }
  close() { this.closed = true; }
}
const original = globalThis.RTCPeerConnection;
const originalTimeout = globalThis.setTimeout;
try {
  globalThis.RTCPeerConnection = FakePC;
  const received = [];
  let opens = 0, closes = 0;
  const host = createPeer({
    host:true, signal:msg => guest.accept(msg),
    onOpen:() => opens++, onClose:() => closes++, onData:data => received.push(data)
  });
  const guest = createPeer({ host:false, signal:msg => host.accept(msg) });
  assert.equal(host.send({ kind:'shot' }), false);
  assert.equal(host.accept({type:'offer',sdp}), false);
  assert.equal(guest.accept({type:'offer',sdp:sdp+'m=audio 9\r\n'}), false);
  assert.equal(host.accept({type:'candidate',candidate:{candidate:'garbage'}}), false);
  await turn();
  assert.equal(peers[0].remoteDescription.type, 'answer');
  assert.equal(peers[1].remoteDescription.type, 'offer');
  for (const pc of peers) {
    assert.equal(pc.routes.length, 1);
    assert.deepEqual(pc.config.iceServers, [{urls:'stun:stun.cloudflare.com:3478'}]);
    assert(pc.channels.every(c => c.negotiated));
    assert(pc.channels[0].ordered && pc.channels[0].maxRetransmits == null);
    assert(!pc.channels[1].ordered && pc.channels[1].maxRetransmits === 0);
  }
  const [game, pos] = peers[0].channels;
  game.open();
  game.onmessage({ data:'{"kind":"shot"}' });
  assert.equal(opens, 0);
  for (const data of ['[]', 'null', '{', '7', null, new Uint8Array(8), JSON.stringify({x:'é'.repeat(5000)})]) {
    game.onmessage({ data });
  }
  assert.deepEqual(received, [{kind:'shot'}]);
  pos.open();
  game.onopen();
  assert.equal(opens, 1);
  assert(host.send({kind:'shot'}));
  assert(host.send({kind:'pos'},true));
  assert.deepEqual(game.sent, ['{"kind":"shot"}']);
  assert.deepEqual(pos.sent, ['{"kind":"pos"}']);
  assert.equal(host.send({ x:'é'.repeat(5000) }), false);
  const cyclic = {};
  cyclic.self = cyclic;
  assert.equal(host.send(cyclic), false);
  pos.bufferedAmount = 20000;
  assert.equal(host.send({kind:'pos'},true), false);
  assert(host.send({kind:'shot'}));
  game.onerror();
  pos.onclose();
  assert.equal(closes, 1);
  assert(peers[0].closed);
  assert.equal(host.send({kind:'shot'}), false);
  guest.close();
  let timeout;
  globalThis.setTimeout = (fn, ms) => { timeout = {fn,ms}; };
  const waiting = createPeer({host:false,signal:()=>{},onClose:() => closes++});
  assert.equal(timeout.ms, 12000);
  timeout.fn();
  waiting.close();
  assert.equal(closes, 2);
  delete globalThis.RTCPeerConnection;
  const unsupported = createPeer({host:true, onClose:() => closes++});
  await turn();
  assert.equal(closes, 3);
  assert.equal(unsupported.send({kind:'shot'}),false);
} finally {
  globalThis.setTimeout = originalTimeout;
  if (original) globalThis.RTCPeerConnection = original;
  else delete globalThis.RTCPeerConnection;
}
console.log('Peer transport with mocked RTC: offer, trickle ICE, channel policies, early messages, limits, timeout and teardown OK.');
