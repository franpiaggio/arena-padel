import assert from 'node:assert/strict';
import { createRelay } from '../server/local.js';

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
const host = await send('create');
assert.match(host.code, /^[A-HJ-NP-Z2-9]{6}$/);
const guest = await send('join', { code: host.code });
assert.notEqual(host.key, guest.key);
const packet = { kind: 'shot', style: 'lob' };
await send('push', { ...host, seq: 1, packet });
await send('push', { ...host, seq: 1, packet });
const result = await send('poll', { ...guest, seq: 0, ping: true });
assert.equal(result.joined, true);
assert.deepEqual(result.packets, [[1, packet]]);
assert.deepEqual((await send('poll', { ...guest, seq: 1 })).packets, []);
await send('drop', guest);
assert.equal((await send('poll', { ...host, seq: 0 })).ended, true);
console.log('Room creation, join, relay, deduplication and disconnect OK.');
