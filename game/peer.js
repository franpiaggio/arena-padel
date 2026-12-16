// One negotiation per room. Only the host offers, and both sides agree on the
// SCTP stream IDs up front, so there's no media or extra channel handshake.
const limit = 10_000
const encoder = new TextEncoder()
const fits = text => typeof text === "string" && text.length <= limit && encoder.encode(text).length <= limit
const object = value => value !== null && typeof value === "object" && !Array.isArray(value)
function encode(value) {
  if (!object(value)) return null
  try {
    const text = JSON.stringify(value)
    return fits(text) && text[0] === "{" ? text : null
  } catch {
    return null
  }
}

export function createPeer({ host, signal, onOpen, onData, onClose }) {
  let pc, reliable, positions, timer
  let closed = false, opened = false, descriptionSeen = false, candidateCount = 0
  const pending = []
  let work = Promise.resolve()

  function close() {
    if (closed) return
    closed = true
    clearTimeout(timer)
    pending.length = 0
    reliable?.close()
    positions?.close()
    pc?.close()
  }

  function fail() {
    if (closed) return
    close()
    onClose?.()
  }

  function checkConnection() {
    if ([pc.connectionState, pc.iceConnectionState].some(state =>
      state === "failed" || state === "closed" || state === "disconnected")) fail()
  }

  function ready() {
    if (closed || opened || reliable.readyState !== "open" || positions.readyState !== "open") return
    opened = true
    clearTimeout(timer)
    onOpen?.()
  }

  function read({ data }) {
    if (closed || !fits(data)) return
    let packet
    try { packet = JSON.parse(data) } catch { return }
    // The other browser may already be playing while our second stream opens.
    if (object(packet)) onData?.(packet)
  }

  function send(obj, fast = false) {
    const channel = fast ? positions : reliable
    if (closed || channel?.readyState !== "open") return false
    const text = encode(obj)
    // Skip obsolete positions when the uplink stalls. The sender retries
    // with the latest state, including a stop, once the queue drains.
    if (text === null || channel.bufferedAmount > (fast ? 512 : 65536)) return false
    try {
      channel.send(text)
      return true
    } catch {
      fail()
      return false
    }
  }

  function emit(msg) {
    if (closed) return
    if (encode(msg) === null) return fail()
    try {
      const result = signal(msg)
      if (result === false) fail()
      else if (result?.catch) result.catch(fail)
    } catch { fail() }
  }

  async function describe() {
    if (closed) return
    const description = host ? await pc.createOffer() : await pc.createAnswer()
    if (closed) return
    await pc.setLocalDescription(description)
    // Signal immediately, without waiting for STUN to finish gathering.
    emit({ type: description.type, sdp: description.sdp })
  }

  async function add(candidate) {
    if (closed) return
    // An unusable individual route must not discard other viable candidates.
    try { await pc.addIceCandidate(candidate) } catch {}
  }

  function accept(msg) {
    if (closed || !pc || encode(msg) === null) return false
    if (msg.type === "candidate") {
      const c = msg.candidate
      if (!object(c) || typeof c.candidate !== "string" ||
          !/^candidate:[^\r\n]+$/.test(c.candidate) || c.candidate.length > 2048 ||
          (c.sdpMid == null && c.sdpMLineIndex == null) ||
          (c.sdpMid != null && typeof c.sdpMid !== "string") ||
          (c.sdpMLineIndex != null && c.sdpMLineIndex !== 0) ||
          (c.usernameFragment != null && typeof c.usernameFragment !== "string") ||
          candidateCount >= 64) return false
      candidateCount++
      const { candidate, sdpMid, sdpMLineIndex, usernameFragment } = c
      const route = { candidate, sdpMid, sdpMLineIndex, usernameFragment }
      if (!descriptionSeen) pending.push(route)
      else work = work.then(() => add(route)).catch(fail)
      return true
    }
    const { type, sdp } = msg
    if (descriptionSeen || type !== (host ? "answer" : "offer") ||
        typeof sdp !== "string" || !/^v=0\r?\n/.test(sdp) ||
        !/^m=application /m.test(sdp) || /^m=(?!application )/m.test(sdp)) return false
    descriptionSeen = true
    // Serialize async SDP/ICE operations even if the room receives a whole
    // batch in one poll, or trickled ICE precedes the remote description.
    work = work.then(async () => {
      if (closed) return
      await pc.setRemoteDescription({ type, sdp })
      if (!host) await describe()
      for (const route of pending.splice(0)) await add(route)
    }).catch(fail)
    return true
  }

  try {
    pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }]
    })
    pc.onicecandidate = ({ candidate }) => {
      if (!candidate?.candidate) return
      emit({ type: "candidate", candidate: candidate.toJSON() })
    }
    pc.onconnectionstatechange = pc.oniceconnectionstatechange = checkConnection
    pc.ondatachannel = ({ channel }) => channel.close()
    reliable = pc.createDataChannel("game", { negotiated: true, id: 0, ordered: true })
    positions = pc.createDataChannel("positions", {
      negotiated: true, id: 1, ordered: false, maxRetransmits: 0
    })
    for (const channel of [reliable, positions]) {
      channel.onopen = ready
      channel.onmessage = read
      channel.onerror = channel.onclose = fail
    }
    timer = setTimeout(fail, 12_000)
    if (host) work = work.then(describe).catch(fail)
  } catch {
    // The caller must have a handle before receiving any callbacks.
    queueMicrotask(fail)
  }
  return { accept, send, close }
}
