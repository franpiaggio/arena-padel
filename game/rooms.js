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

export function openRoom(code, { singles = false, onCode, onOpen, onMessage, onEnd } = {}) {
  const host = !code
  let ticket, nextPoll, nextPush, lastPing = 0
  let closed = false, opened = false, sending = false
  let openedAt = 0, sent = 0, received = 0, pollErrors = 0, pushErrors = 0
  const queue = []

  function drop() {
    if (!ticket) return
    request("drop", ticket).catch(() => {})
    ticket = null
  }

  function stop(reason) {
    if (closed) return
    closed = true
    clearTimeout(nextPoll)
    clearTimeout(nextPush)
    globalThis.removeEventListener?.("pagehide", leave)
    drop()
    if (reason) onEnd?.(reason)
  }

  const leave = () => stop("Saliste de la sala.")
  function permanent(error) {
    if (closed) return true
    if (error.message === "gone") {
      const reason = Date.now() - openedAt > 1790000 ? errors.ended : errors.left
      stop(opened ? reason : ticket ? errors.expired : errors.gone)
    }
    else if (error.message === "invalid") stop(errors.invalid)
    return closed
  }

  function open() {
    if (opened || closed) return
    opened = true
    openedAt = Date.now()
    onOpen?.(ticket.singles === true)
  }

  // Keep one request in flight per direction. The sequence number survives retries.
  async function push() {
    if (closed || sending || !queue.length) return
    sending = true
    try {
      await request("push", { ...ticket, ...queue[0] })
      queue.shift()
      pushErrors = 0
    } catch (err) {
      if (permanent(err)) return
      if (++pushErrors >= 3) return stop(errors.unavailable)
      nextPush = setTimeout(() => { sending = false; push() }, 150 * pushErrors)
      return
    }
    sending = false
    push()
  }

  function send(packet) {
    if (!opened || closed || !packet || typeof packet !== "object") return false
    const json = JSON.stringify(packet)
    if (new TextEncoder().encode(json).length > 12288) return false
    // Replace an unsent position update, never a shot or an in-flight packet.
    // Keep its sequence number so a slow network cannot delay a volley.
    if(queue.length>1 && queue.at(-1).packet.kind==="pos"){
      queue.at(-1).packet=JSON.parse(json)
      return true
    }
    queue.push({ seq: ++sent, packet: JSON.parse(json) })
    push()
    return true
  }

  async function poll() {
    if (closed) return
    const start = Date.now()
    const ping = start - lastPing >= 5000
    let result
    try {
      result = await request("poll", { ...ticket, seq: received, ping })
      pollErrors = 0
      if (ping) lastPing = start
    } catch (err) {
      if (permanent(err)) return
      if (++pollErrors >= 5) return stop(errors.unavailable)
      nextPoll = setTimeout(poll, 250 * pollErrors)
      return
    }
    if (closed) return
    if (result.joined) open()
    for (const [seq, packet] of result.packets) {
      if (closed) return
      if (seq !== received + 1) break
      received = seq
      onMessage?.(packet)
    }
    if (closed) return
    if (result.ended && result.packets.length < 8) return stop(errors.left)
    const interval = opened ? 100 : 800
    nextPoll = setTimeout(poll, Math.max(10, interval - (Date.now() - start)))
  }

  async function begin() {
    if (closed) return
    if (!host) {
      code = String(code).trim().toUpperCase()
      if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) return stop(errors.invalid)
    }
    globalThis.addEventListener?.("pagehide", leave)
    try {
      ticket = host
        ? await request("create", { singles })
        : await request("join", { code, supportsSingles: true })
    } catch (err) {
      if (!permanent(err)) stop(errors.unavailable)
      return
    }
    if (closed) return drop()
    if (host && singles && !ticket.singles) return stop(errors.version)
    lastPing = Date.now()
    if (host) onCode?.(ticket.code)
    else open()
    if (!closed) nextPoll = setTimeout(poll, host ? 800 : 50)
  }

  queueMicrotask(begin)
  return { send, close: () => stop() }
}
