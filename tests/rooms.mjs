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
  if (singles) await send('join', { code }, 404);
  const guest = await send('join', singles ? { code, supportsSingles: true } : { code });
  assert.equal(guest.singles, singles);
  assert.notEqual(host.key, guest.key);
  await send('join', { code, supportsSingles: true }, 404);
  const packet = { kind: 'shot', style: 'lob' };
  const initial = await send('poll', { ...guest, seq: 0 });
  assert.deepEqual(initial.packets, []);
  await send('push', { ...host, seq: 0, packet }, 400);
  await send('push', { ...host, seq: 1, packet });
  await send('push', { ...host, seq: 1, packet });
  const result = await send('poll', { ...guest, seq: 0, ping: true });
  assert.equal(result.joined, true);
  assert.deepEqual(result.packets, [[1, packet]]);
  assert.deepEqual((await send('poll', { ...guest, seq: 1 })).packets, []);
  await send('drop', guest);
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
console.log('Singles and doubles room negotiation, legacy clients, relay, deduplication and disconnect OK.');
