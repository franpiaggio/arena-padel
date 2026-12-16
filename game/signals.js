// Exchange short-lived public keys through the room. The relay stores only
// ciphertext for SDP and ICE candidates, never the direct connection details.
// This provides privacy at rest, not authentication of an invited opponent.
const algorithm = { name: 'ECDH', namedCurve: 'P-256' }
const encode = bytes => btoa(String.fromCharCode(...bytes))
const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0))
export async function sessionKeys() {
  const keys = await crypto.subtle.generateKey(algorithm, false, ['deriveKey'])
  const id = encode(new Uint8Array(await crypto.subtle.exportKey('raw', keys.publicKey)))
  async function pair(remote) {
    if (typeof remote !== 'string' || remote.length !== 88 || remote === id) throw Error('Invalid peer key')
    const pub = await crypto.subtle.importKey('raw', decode(remote), algorithm, false, [])
    const secret = await crypto.subtle.deriveKey({name:'ECDH', public:pub}, keys.privateKey,
      { name:'AES-GCM', length:256 }, false, ['encrypt', 'decrypt'])
    return {
      async seal(value) {
        const iv = crypto.getRandomValues(new Uint8Array(12))
        const bytes = new TextEncoder().encode(JSON.stringify(value))
        const data = await crypto.subtle.encrypt({name:'AES-GCM', iv}, secret, bytes)
        return {kind:'ice', iv:encode(iv), body:encode(new Uint8Array(data))}
      },
      async read(msg) {
        if (typeof msg.iv !== 'string' || msg.iv.length !== 16 ||
            typeof msg.body !== 'string' || msg.body.length > 12100) throw Error('Invalid signal')
        const bytes = await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(msg.iv)}, secret, decode(msg.body))
        return JSON.parse(new TextDecoder().decode(bytes))
      }
    }
  }
  return {id, pair}
}
