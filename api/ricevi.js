// Il coach ritira i carichi di tutti i suoi clienti in una volta.
// POST {chiave, t:[codici]} -> {ok, dati:{codice: {...} | null}}
const { redis, send, body, okToken, coachOk, wrap } = require("./_lib");
module.exports = wrap(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { ok: false });
  const b = body(req);
  if (!(await coachOk(b.chiave))) return send(res, 403, { ok: false, errore: "chiave" });
  const ts = (Array.isArray(b.t) ? b.t : []).filter(okToken).slice(0, 300);
  const dati = {};
  if (ts.length) {
    const v = await redis(["MGET"].concat(ts.map((t) => "jpt:c:" + t + ":car")));
    ts.forEach((t, i) => { dati[t] = v && v[i] ? JSON.parse(v[i]) : null; });
  }
  send(res, 200, { ok: true, dati });
});
