import assert from 'node:assert/strict';
import { createRelay } from '../server/local.js';
import { openRoom } from '../game/rooms.js';

const relay = createRelay();
async function send(op, data = {}, status = 200) {
  const response = await relay(new Request('http://localhost/api/room', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ op, ...data }),
  }));
  assert.equal(response.status, status, op);
  return response.json();
}

await send('create', { singles: 'true' }, 400);
for (const singles of [false, true]) {
  // A host and guest with the original request payload still get doubles.
  const host = await send('create', singles ? { singles } : {});
  assert.match(host.code, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.equal(host.singles, singles);
  const code = host.code;
  const pair = singles ? [2,8] : [2,8,-2,4];
  const pos = (n, x = 2) => ({
    kind: 'pos', _p: n, pair: [x,...pair.slice(1)], point: 0, motion: pair.map(() => 0)
  });
  const poll = (ticket, motion, options = {}, status) =>
    send('poll', { ...ticket, seq: 0, v: 2, motion, ...options }, status);
  assert.deepEqual(await poll(host, pos(1)), { joined: false, ended: false, packets: [], v: 2, motion: null });
  if (singles) await send('join', { code }, 404);
  const guest = await send('join', singles ? { code, supportsSingles: true } : { code });
  assert.equal(guest.singles, singles);
  assert.notEqual(host.key, guest.key);
  await send('join', { code, supportsSingles: true }, 404);
  const packet = { kind: 'shot', style: 'lob' };
  const initial = await send('poll', { ...guest, seq: 0 });
  assert.deepEqual(initial, { joined:true, ended:false, packets:[] });
  assert.equal((await poll(guest)).motion, null);
  // Legacy polls do not store positions, even when another client supports v2.
  await send('poll', { ...host, seq: 0, motion: pos(99), ping: true });
  assert.equal((await poll(guest)).motion, null);
  for (const bad of [
    { kind:'shot' }, { _p:0 }, { _p:-1 }, { _p:1.2 }, { _p:'4' },
    { _p:Number.MAX_SAFE_INTEGER+1 }, { point:-2 }, { point:'1' },
    { pair:['2',8] }, { pair:[2,-1] }, { pair:[1,2,3] }, { motion:[] },
    { motion:pair.map(() => 17) }, { ignored:'ñ'.repeat(512) }
  ]) await poll(host, { ...pos(9), ...bad }, {}, 400);
  await send('push', { ...host, seq: -1, packet: pos(99) }, 400);
  await poll(host, pos(4), { ping:true });
  // Neither a late poll nor a conflicting retry may rewind the position.
  await poll(host, pos(2, -1));
  await poll(host, pos(4, -2));
  assert.deepEqual((await poll(guest, pos(10, -1))).motion, pos(4));
  assert.deepEqual((await poll(host, pos(5, 3), { ping:true })).motion, pos(10, -1));
  // A ticket from the opposite side cannot publish or read its opponent's slot.
  await poll(host, pos(100), { key:guest.key, ping:true }, 404);
  await poll(guest, pos(100), { side:host.side }, 404);
  const wrongPair = singles ? [0,3,-2,4] : [1,2];
  await poll(host, { kind:'pos', _p:12, point:0, pair:wrongPair });
  assert.deepEqual((await poll(guest)).motion, pos(5, 3));
  assert.deepEqual((await poll(host)).motion, pos(10, -1));
  await send('push', { ...host, seq: 0, packet }, 400);
  await send('push', { ...host, seq: 1, packet });
  await send('push', { ...host, seq: 1, packet });
  const result = await send('poll', { ...guest, seq: 0, ping: true });
  assert.equal(result.joined, true);
  assert.deepEqual(result.packets, [[1, packet]]);
  assert(!('motion' in result));
  const withMotion = await poll(guest);
  assert.deepEqual(withMotion.packets, [[1, packet]]);
  assert.deepEqual(withMotion.motion, pos(5, 3));
  const afterShot = await poll(guest, null, { seq:1 });
  assert.deepEqual(afterShot.packets, []);
  assert.deepEqual(afterShot.motion, pos(5, 3));
  assert.deepEqual((await send('poll', { ...guest, seq: 1 })).packets, []);
  await send('drop', guest);
  assert.equal((await poll(guest, pos(12))).ended, true);
  assert.deepEqual((await poll(host)).motion, pos(10, -1));
  assert.equal((await send('poll', { ...host, seq: 0 })).ended, true);
}

// Exercise the production room client and relay together. The joining player
// can select a different mode in the menu; the host's setting always wins.
async function pair(singles) {
  let host, guest, timer;
  const opened = [];
  try {
    const received = await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Room connection timed out')), 5000);
      const onEnd = reason => reject(new Error(reason));
      host = openRoom('', {
        singles, onEnd,
        onCode(code) {
          guest = openRoom(code.toLowerCase(), {
            singles: !singles, onEnd,
            onOpen(mode) { opened[1] = mode; },
            onMessage: resolve
          });
        },
        onOpen(mode) {
          opened[0] = mode;
          host.send({kind: 'shot', style: 'lob'});
        }
      });
    });
    assert.deepEqual(opened, [singles, singles]);
    assert.deepEqual(received, {kind: 'shot', style: 'lob'});
  } finally {
    clearTimeout(timer);
    host?.close();
    guest?.close();
  }
}
const originalFetch = globalThis.fetch;
try {
  globalThis.fetch = (url, init) => relay(new Request(new URL(url, 'http://localhost'), init));
  await Promise.all([pair(false), pair(true)]);
} finally {
  globalThis.fetch = originalFetch;
}
console.log('Singles and doubles room negotiation, legacy relay, v2 position ordering, permissions, event deduplication and disconnect OK.');

// Choosing server on either side must stop ICE before the browser can
// contact STUN or send candidate addresses. Both still play the same match.
const previousRtc = globalThis.RTCPeerConnection
let created = 0
try {
  globalThis.RTCPeerConnection = class { constructor(){ created++ } }
  globalThis.fetch = (url,init) => relay(new Request(new URL(url,'http://localhost'),init))
  for (const allowHost of [true,false]) {
    let host,guest,timeout
    const modes = [null,null]
    try {
      await new Promise((resolve,reject) => {
        timeout=setTimeout(()=>reject(Error('mixed routes did not settle')),4000)
        const options=i=>({
          direct:i===0?allowHost:!allowHost,
          onEnd:reason=>reject(Error(reason)),
          onLink:({mode})=>{
            modes[i]=mode
            if(modes.every(m=>m==='relay')) resolve()
          }
        })
        host=openRoom('',{...options(0),onCode:code=>{guest=openRoom(code,options(1))}})
      })
      assert.equal(host.direct||guest.direct,false)
      assert.equal(created,0)
    } finally {
      clearTimeout(timeout)
      guest?.close()
      host?.close()
    }
  }
} finally {
  globalThis.fetch=originalFetch
  if(previousRtc===undefined)delete globalThis.RTCPeerConnection
  else globalThis.RTCPeerConnection=previousRtc
}
console.log('Server selection by either player prevents WebRTC setup on both devices.')
