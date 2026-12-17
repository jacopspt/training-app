// Il coach pubblica (o aggiorna) la pagina di un cliente.
// POST {chiave, t, html, nome}
const { redis, send, body, okToken, coachOk, gz, wrap } = require("./_lib");
module.exports = wrap(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { ok: false });
  const b = body(req);
  if (!okToken(b.t) || typeof b.html !== "string" || !b.html.startsWith("<!DOCTYPE html>")) return send(res, 400, { ok: false, errore: "dati" });
  if (b.html.length > 3000000) return send(res, 413, { ok: false, errore: "troppo-grande" });
  if (!(await coachOk(b.chiave))) return send(res, 403, { ok: false, errore: "chiave" });
  await redis(["SET", "jpt:c:" + b.t + ":html", gz(b.html)]);
  await redis(["SET", "jpt:c:" + b.t + ":info", JSON.stringify({ nome: String(b.nome || "").slice(0, 80), pubblicato: Date.now() })]);
  send(res, 200, { ok: true });
});
