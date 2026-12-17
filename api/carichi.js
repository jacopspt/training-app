// Il telefono del cliente salva qui i carichi (POST) e li riprende (GET),
// cosi' arrivano al coach e non si perdono se cambia telefono.
const { redis, send, body, okToken, wrap } = require("./_lib");
module.exports = wrap(async (req, res) => {
  if (req.method === "GET") {
    const t = String((req.query && req.query.t) || "");
    if (!okToken(t)) return send(res, 400, { ok: false });
    const v = await redis(["GET", "jpt:c:" + t + ":car"]);
    return send(res, 200, { ok: true, dati: v ? JSON.parse(v) : null });
  }
  if (req.method !== "POST") return send(res, 405, { ok: false });
  const b = body(req);
  if (!okToken(b.t) || !b.dati || typeof b.dati !== "object" || typeof b.dati.logs !== "object") return send(res, 400, { ok: false });
  const j = JSON.stringify(Object.assign({}, b.dati, { ricevuto: Date.now() }));
  if (j.length > 400000) return send(res, 413, { ok: false });
  if (!(await redis(["EXISTS", "jpt:c:" + b.t + ":html"]))) return send(res, 404, { ok: false, errore: "link" });
  await redis(["SET", "jpt:c:" + b.t + ":car", j]);
  send(res, 200, { ok: true });
});
