const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const reply = (data, status = 200) => Response.json(data, {
  status, headers: { "Cache-Control": "private, no-store" }
})
const invalid = () => reply({ error: "invalid" }, 400)
const gone = () => reply({ error: "gone" }, 404)
const unavailable = () => reply({ error: "unavailable" }, 503)

export async function handleRoom(request, db) {
  if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type") || "") ||
      Number(request.headers.get("content-length")) > 16384 ||
      request.headers.get("sec-fetch-site") === "cross-site") return invalid()
  let data
  try {
    const raw = await request.text()
    if (raw.length > 16384) return invalid()
    data = JSON.parse(raw)
    if (!data || typeof data !== "object") return invalid()
  } catch {
    return invalid()
  }
  const { op, code, key, side, seq, packet, ping } = data
  const now = Date.now()
  try {
    if (op === "create") {
      if (data.singles !== undefined && typeof data.singles !== "boolean") return invalid()
      const singles = data.singles === true
      await db.prepare("DELETE FROM relay_rooms WHERE code IN (SELECT code FROM relay_rooms WHERE expires <= ? LIMIT 4)").bind(now).run()
      for (let attempt = 0; attempt < 3; attempt++) {
        const id = Array.from(crypto.getRandomValues(new Uint8Array(6)), x => alphabet[x & 31]).join("")
        const token = crypto.randomUUID()
        const r = await db.prepare(
          "INSERT OR IGNORE INTO relay_rooms (code,host_key,host_seen,expires) VALUES (?,?,?,?)"
        ).bind(id, token, now, now + 300000).run()
        if (!r.meta.changes) continue
        // Sequence 0 is server-only metadata. Clients start sending at 1,
        // poll strictly above 0, and rooms created before singles default to doubles.
        if (singles) {
          await db.prepare(
            "INSERT INTO relay_packets(code,sender,seq,payload) VALUES (?,0,0,?)"
          ).bind(id, JSON.stringify({singles:true})).run()
        }
        return reply({code:id, key:token, side:0, singles})
      }
      return unavailable()
    }

    if (typeof code !== "string" || !/^[A-HJ-NP-Z2-9]{6}$/.test(code)) return invalid()
    if (op === "join") {
      const token = crypto.randomUUID()
      // A cached doubles-only client must not take a singles room's guest slot.
      const {results} = await db.prepare(
        `UPDATE relay_rooms SET guest_key=?, guest_seen=?, expires=?
         WHERE code=? AND expires>? AND closed=0 AND guest_key IS NULL AND host_seen>?
           AND (?=1 OR NOT EXISTS (SELECT 1 FROM relay_packets WHERE code=? AND sender=0 AND seq=0))
         RETURNING EXISTS (SELECT 1 FROM relay_packets WHERE code=? AND sender=0 AND seq=0) AS singles`
      ).bind(token, now, now + 1800000, code, now, now - 25000, data.supportsSingles === true ? 1 : 0, code, code).all()
      if (!results.length) return gone()
      return reply({code, key:token, side:1, singles:!!results[0].singles})
    }

    if ((side !== 0 && side !== 1) || typeof key !== "string" || key.length !== 36) return invalid()
    // Only fixed SQL identifiers are interpolated. Both private keys stay server-side except in their owner's ticket.
    const self = side === 0 ? "host" : "guest"
    const other = side === 0 ? "guest" : "host"
    if (op === "drop") {
      await db.prepare(
        `UPDATE relay_rooms SET closed=1, expires=MIN(expires,?) WHERE code=? AND ${self}_key=?`
      ).bind(now + 15000, code, key).run()
      return reply({ok:true})
    }

    if (!Number.isSafeInteger(seq) || seq < 0) return invalid()
    if (op === "push") {
      if (!seq || !packet || typeof packet !== "object") return invalid()
      const json = JSON.stringify(packet)
      if (new TextEncoder().encode(json).length > 12288) return invalid()
      // Idempotent retry, even if the previous acknowledgement was lost.
      const r = await db.prepare(
        `INSERT INTO relay_packets(code,sender,seq,payload)
         SELECT code,?,?,? FROM relay_rooms WHERE code=? AND ${self}_key=? AND expires>? AND closed=0 AND guest_key IS NOT NULL
         ON CONFLICT(code,sender,seq) DO UPDATE SET payload=relay_packets.payload`
      ).bind(side, seq, json, code, key, now).run()
      return r.meta.changes ? reply({ok:true}) : gone()
    }

    if (op === "poll") {
      const v2 = data.v === 2
      const writes = []
      if (ping) writes.push(db.prepare(
        `UPDATE relay_rooms SET ${self}_seen=? WHERE code=? AND ${self}_key=? AND closed=0 AND expires>?`
      ).bind(now, code, key, now))
      if (v2 && data.motion != null) {
        const pos = data.motion
        if (pos.kind !== "pos" || !Number.isSafeInteger(pos._p) || pos._p <= 0 ||
            !Number.isSafeInteger(pos.point) || pos.point < 0 ||
            !Array.isArray(pos.pair) || ![2, 4].includes(pos.pair.length) ||
            !pos.pair.every((x, i) => Number.isFinite(x) && (i % 2 ? x >= 0 && x <= 10 : Math.abs(x) <= 5)) ||
            (pos.motion !== undefined && (!Array.isArray(pos.motion) || pos.motion.length !== pos.pair.length ||
              !pos.motion.every(x => Number.isFinite(x) && Math.abs(x) <= 16)))) return invalid()
        const json = JSON.stringify(pos)
        if (new TextEncoder().encode(json).length > 1024) return invalid()
        // One replaceable slot per player. Compare in SQLite, not the worker:
        // concurrent polls may complete in the opposite order from their sends.
        writes.push(db.prepare(
          `INSERT INTO relay_packets(code,sender,seq,payload)
           SELECT code,?,-1,? FROM relay_rooms
           WHERE code=? AND ${self}_key=? AND expires>? AND closed=0 AND guest_key IS NOT NULL
             AND EXISTS(SELECT 1 FROM relay_packets WHERE code=relay_rooms.code AND sender=0 AND seq=0)=?
           ON CONFLICT(code,sender,seq) DO UPDATE SET payload=excluded.payload
           WHERE json_extract(relay_packets.payload,'$._p') < ?`
        ).bind(side, json, code, key, now, pos.pair.length === 2 ? 1 : 0, pos._p))
      }
      // Read the opponent's latest position in the same query as their events.
      // Legacy polls only see the original positive-sequence event stream.
      const query = db.prepare(
        `SELECT r.guest_key IS NOT NULL AS joined, r.closed, r.${other}_seen AS lastSeen, p.seq, p.payload
                ${v2 ? ", m.payload AS motion" : ""}
         FROM relay_rooms r LEFT JOIN relay_packets p ON p.code=r.code AND p.sender=? AND p.seq>?
         ${v2 ? "LEFT JOIN relay_packets m ON m.code=r.code AND m.sender=? AND m.seq=-1" : ""}
         WHERE r.code=? AND r.${self}_key=? AND r.expires>? ORDER BY p.seq LIMIT 8`
      ).bind(1-side, seq, ...(v2 ? [1-side] : []), code, key, now)
      const {results} = writes.length
        ? (await db.batch([...writes, query]))[writes.length]
        : await query.all()
      const first = results[0]
      if (!first) return gone()
      const packets = results.filter(row => row.seq !== null).map(row => [row.seq, JSON.parse(row.payload)])
      return reply({
        joined: !!first.joined,
        ended: !!first.closed || (!!first.joined && first.lastSeen < now - 25000),
        packets,
        ...(v2 ? {v:2, motion:first.motion ? JSON.parse(first.motion) : null} : {})
      })
    }
    return invalid()
  } catch {
    return unavailable()
  }
}
