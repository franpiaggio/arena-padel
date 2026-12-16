import {createPeer} from './peer.js'
import {sessionKeys} from './signals.js'

const errors = {
  invalid: "Revisá el código de seis caracteres.",
  gone: "La sala ya no está disponible. Pedí un código nuevo.",
  unavailable: "No se pudo contactar al servidor. Volvé a intentar.",
  version: "Esta versión del servidor todavía no admite singles. Actualizá e intentá de nuevo.",
  left: "Tu rival se desconectó.",
  expired: "El código venció. Creá otra sala.",
  ended: "La partida llegó al límite de 30 minutos."
}

async function request(op, data) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 4700)
  try {
    const result = await fetch("/api/room", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op, ...data }),
      cache: "no-store",
      keepalive: op === "drop",
      signal: controller.signal
    })
    const body = await result.json()
    if (!result.ok) throw new Error(body.error || "unavailable")
    return body
  } finally {
    clearTimeout(timer)
  }
}

const encoder = new TextEncoder()
const gameKinds = new Set(['shot','point','pause','rematch'])
const positive = n => Number.isSafeInteger(n) && n > 0
const now = () => performance.now()
const smooth = (rtt, sample) => rtt == null ? sample : .75*rtt + .25*sample

export function openRoom(code, { singles = false, direct = false, onLink, onCode, onOpen, onMessage, onEnd } = {}) {
  const host = !code
  let ticket, nextPoll, openedAt = 0, lastPing = 0, opened = false, closed = false
  let sent = 0, received = 0, sending = 0, polling = 0, pollErrors = 0, httpRtt = null
  let v2 = false, remoteV2 = false, motion = null, outgoingPos = 0, incomingPos = 0
  let outgoing = 0, incoming = 0
  const queue = [], retries = new Set(), waiting = new Map(), unacked = new Map()
  const wantDirect = !!(direct && globalThis.RTCPeerConnection && globalThis.crypto?.subtle)
  let negotiating = wantDirect, active = false, peer = null, directRtt = null, lastPong = 0
  let heartbeat, handshake, cryptoPair, lastMode, lastMs, lastUpdate = -Infinity
  const keys = wantDirect ? sessionKeys().catch(() => null) : null

  function report() {
    if (closed || !opened) return
    const mode = active ? 'direct' : negotiating ? 'connecting' : 'relay'
    const sample = active ? directRtt : httpRtt
    const ms = sample == null || negotiating ? null : Math.max(1, Math.round(sample))
    if (mode === lastMode && (ms === lastMs || (lastMs != null && now() - lastUpdate < 850))) return
    lastMode = mode; lastUpdate = now(); lastMs = ms
    onLink?.({mode,ms})
  }

  function clearDelivery(record) {
    clearTimeout(record.timer)
    clearTimeout(record.backup)
  }

  function clearPeer() {
    clearTimeout(handshake); clearTimeout(heartbeat)
    active = negotiating = false
    peer?.close()
    peer = cryptoPair = null
    for (const entry of unacked.values()) clearDelivery(entry)
    unacked.clear()
  }

  function stop(reason) {
    if (closed) return
    closed = true
    clearTimeout(nextPoll)
    for (const timer of retries) clearTimeout(timer)
    clearPeer()
    globalThis.removeEventListener?.('pagehide', leave)
    if (ticket) request('drop', ticket).catch(() => {})
    if (reason) onEnd?.(reason)
  }
  const leave = () => stop('Saliste de la sala.')
  function permanent(error) {
    if (closed) return true
    if (error.message === 'gone') {
      const reason = Date.now()-openedAt > 1790000 ? errors.ended : errors.left
      stop(opened ? reason : ticket ? errors.expired : errors.gone)
    } else if (error.message === 'invalid') stop(errors.invalid)
    return closed
  }

  // The relay's ordered sequence is independent of the game-event counter.
  // Reliable pushes may overlap. A delayed position never blocks sending a hit.
  function relay(packet) {
    if (closed) return false
    const tail = queue.at(-1)
    if (tail?.packet.kind === 'pos') tail.packet = packet
    else queue.push({seq:++sent,packet})
    pump()
    return true
  }
  function pump() {
    while (!closed && sending < 4 && queue.length) transmit(queue.shift(), 0)
  }
  async function transmit(item, attempt) {
    sending++
    try {
      await request('push', {...ticket,...item})
    } catch (error) {
      if (permanent(error)) return
      if (attempt >= 2) return stop(errors.unavailable)
      const timer = setTimeout(() => {
        retries.delete(timer)
        if (!closed) transmit(item, attempt+1)
      }, 100 * (attempt+1))
      retries.add(timer)
    } finally {
      sending--
      pump()
    }
  }

  function schedule(ms) {
    clearTimeout(nextPoll)
    if (!closed) nextPoll = setTimeout(poll, ms)
  }
  function cadence() {
    if (!opened) return 480
    if (active) return 4000
    // A maximum of two outstanding polls hides a slow HTTP response.
    return Math.max(70, Math.ceil((httpRtt || 0) / 2))
  }
  async function poll() {
    if (closed) return
    if (polling >= 2) return schedule(15)
    const started = now()
    const ping = Date.now()-lastPing >= 4800
    if (ping) lastPing = Date.now()
    const snapshot = motion
    motion = null
    ++polling
    schedule(cadence())
    let result
    try {
      result = await request('poll', {...ticket, v:2, seq:received, ping, ...(snapshot && {motion:snapshot})})
    } catch (error) {
      if (permanent(error)) return
      if (snapshot && !motion && !active) motion = snapshot
      if (++pollErrors >= 5) return stop(errors.unavailable)
      schedule(150*pollErrors)
      return
    } finally { polling-- }
    if (closed) return
    pollErrors = 0
    httpRtt = smooth(httpRtt, now()-started)
    v2 = result.v === 2
    if (result.joined) open()
    // Overlapping responses can contain the same rows or arrive in reverse.
    for (const [seq,packet] of result.packets) {
      if (closed) return
      if (seq <= received) continue
      if (seq !== received+1) break
      received = seq
      handleRelay(packet)
    }
    if (result.motion && !active) deliver(result.motion)
    if (result.ended && result.packets.length < 8) return stop(errors.left)
    if (result.packets.length === 8) schedule(0)
    report()
  }

  function open() {
    if (opened || closed) return
    opened = true; openedAt = Date.now()
    // Older builds ignore hello and keep receiving normal game packets.
    if (wantDirect) {
      handshake = setTimeout(() => fallback(true), 15000)
      keys.then(key => {
        if (!closed) relay({kind:'hello',v:2,pub:key?.id || null})
        if (!key) fallback(false)
      })
    } else relay({kind:'hello',v:2})
    schedule(0)
    onOpen?.(ticket.singles === true)
    report()
  }

  function handleRelay(msg) {
    if (!msg || typeof msg !== 'object') return
    if (msg.kind === 'hello') {
      if (remoteV2 || msg.v !== 2) return
      remoteV2 = true
      if (!negotiating || !msg.pub) return fallback(false)
      cryptoPair = keys.then(key => key.pair(msg.pub))
      cryptoPair.then(link => {
        if (closed || !negotiating) return
        peer = createPeer({
          host,
          async signal(data) {
            const box = await link.seal(data)
            if (!closed && peer) {
              if (box.body.length > 12100) return false
              return relay(box)
            }
          },
          onOpen:activate,
          onData:handleDirect,
          onClose:() => fallback(true)
        })
      }).catch(() => fallback(true))
    } else if (msg.kind === 'ice') {
      if (!cryptoPair || closed) return
      cryptoPair.then(link => link.read(msg)).then(data => peer?.accept(data)).catch(() => fallback(true))
    } else if (msg.kind === 'relay') fallback(false)
    else deliver(msg)
  }

  function activate() {
    if (closed || !peer) return
    clearTimeout(handshake)
    active = true; negotiating = false; lastPong = now()
    const last = motion; motion = null
    if (last) peer.send(last,true)
    // Drain a relay event that was already on its way when ICE completed.
    schedule(100)
    report()
    beat()
  }
  function beat() {
    if (!active || closed) return
    if (now()-lastPong > 3300 || !peer.send({kind:'ping', t:now()})) return fallback(true)
    heartbeat = setTimeout(beat, 1000)
  }
  function fallback(notify) {
    if (closed || (!negotiating && !active)) return
    const replay = [...unacked.values()]
    clearPeer()
    if (notify) relay({kind:'relay'})
    for (const entry of replay) relay(entry.packet)
    report()
    schedule(0)
  }
  function handleDirect(msg) {
    if (closed || !peer || !msg) return
    if (msg.kind === 'ping') {
      if (Number.isFinite(msg.t)) peer.send({kind:'pong',t:msg.t})
    } else if (msg.kind === 'pong') {
      const sample = now()-msg.t
      if (!Number.isFinite(sample) || sample < 0 || sample > 5000) return
      directRtt = smooth(directRtt,sample)
      lastPong = now()
      report()
    } else if (msg.kind === 'ack') {
      const record = unacked.get(msg.id)
      if (record) { clearDelivery(record); unacked.delete(msg.id) }
    } else deliver(msg,true)
  }

  function deliver(msg, fromPeer = false) {
    const {_id, _p, ...data} = msg
    if (data.kind === 'pos') {
      if (positive(_p)) {
        if (_p <= incomingPos) return
        incomingPos = _p
      }
      onMessage?.(data)
      return
    }
    if (!gameKinds.has(data.kind)) return
    if (!positive(_id)) { onMessage?.(data); return }
    // During the handover an early shot can arrive before a relay event,
    // or a lost ACK may cause a safe replay through the server.
    if (_id <= incoming || _id > incoming+64 || waiting.has(_id)) return
    if (fromPeer) peer.send({kind:'ack',id:_id})
    if (_id > incoming+1 && active) schedule(0)
    waiting.set(_id,msg)
    while (waiting.has(incoming+1) && !closed) {
      const {_id:id, _p:last, ...packet} = waiting.get(++incoming)
      waiting.delete(id)
      // A position on the unordered channel can overtake a reliable shot.
      // The shot is still authoritative for the ball, but not for movement.
      const stalePose = packet.kind === 'shot' && (last === 0 || positive(last)) && last < incomingPos
      if (positive(last)) incomingPos = Math.max(incomingPos,last)
      onMessage?.(packet,{stalePose})
    }
  }

  function send(packet) {
    if (!opened || closed || !packet || typeof packet !== 'object') return false
    // Direct snapshots are serialized and size-checked synchronously by
    // the peer. Only queued or replayable messages need a defensive copy.
    if (active && packet.kind === 'pos') return peer.send({...packet,_p:++outgoingPos},true)
    const json = JSON.stringify(packet)
    if (encoder.encode(json).length > 12000) return false
    const data = JSON.parse(json)
    if (data.kind === 'pos') {
      data._p = ++outgoingPos
      if (v2 && remoteV2) { motion = data; return true }
      return relay(data)
    }
    if (!gameKinds.has(data.kind)) return false
    data._id = ++outgoing; data._p = outgoingPos
    if (!active) return relay(data)
    const record = {packet:data}
    unacked.set(data._id,record)
    record.timer = setTimeout(() => fallback(true), Math.max(350, (directRtt || 100)*4 + 100))
    // One best-effort copy can bypass a stalled ordered stream. Keep the
    // original ID and the reliable delivery path even if this send fails.
    if (data.kind === 'shot') record.backup = setTimeout(() => {
      if (active && unacked.get(data._id) === record) peer.send(data,true)
    },8)
    if (!peer.send(data)) fallback(true)
    return true
  }

  async function begin() {
    if (closed) return
    if (!host) {
      code = String(code).trim().toUpperCase()
      if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) return stop(errors.invalid)
    }
    globalThis.addEventListener?.('pagehide',leave)
    try {
      ticket = host ? await request('create',{singles}) : await request('join',{code,supportsSingles:true})
    } catch (error) {
      if (!permanent(error)) stop(errors.unavailable)
      return
    }
    if (closed) { request('drop',ticket).catch(() => {}); return }
    if (host && singles && !ticket.singles) return stop(errors.version)
    lastPing = Date.now()
    if (host) onCode?.(ticket.code)
    else open()
    if (!closed && !opened) schedule(300)
  }
  queueMicrotask(begin)
  return {
    send, close:() => stop(), get direct() { return active },
    // On v2, snapshotting faster costs no additional HTTP requests.
    // Each poll picks only the most recent position.
    get motionInterval() { return active ? 16 : v2 && remoteV2 ? 32 : 130 }
  }
}
