// L'app del coach parla con il bot Telegram da qui (protetto dalla chiave del coach).
// POST {chiave, azione:'collega', rubrica}        -> collega il bot, {bot, link}
// POST {chiave, azione:'ritira', dopo, rubrica}   -> messaggi nuovi {msgs, annullati, collegato}
const crypto = require("crypto");
const { redis, send, body, coachOk, wrap } = require("./_lib");
const { tgToken, tgSegreto, tgCall } = require("./_tg");

function rubricaPulita(r) {
  const cl = (r && Array.isArray(r.clienti) ? r.clienti : []).slice(0, 300).map((c) => ({
    id: String(c.id || "").slice(0, 40), nome: String(c.nome || "").slice(0, 60), cognome: String(c.cognome || "").slice(0, 60),
    esercizi: (Array.isArray(c.esercizi) ? c.esercizi : []).slice(0, 120).map((x) => String(x || "").slice(0, 80)).filter(Boolean),
  })).filter((c) => c.id && (c.nome || c.cognome));
  return JSON.stringify({ clienti: cl });
}

module.exports = wrap(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { ok: false });
  const b = body(req);
  if (!(await coachOk(b.chiave))) return send(res, 403, { ok: false, errore: "chiave" });
  if (b.rubrica) { const j = rubricaPulita(b.rubrica); if (j.length < 300000) await redis(["SET", "jpt:tg:rubrica", j]); }

  if (b.azione === "collega") {
    if (!tgToken()) return send(res, 200, { ok: false, errore: "token-mancante" });
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
    if (!host) return send(res, 400, { ok: false, errore: "host" });
    const locale = /^(127\.0\.0\.1|localhost)(:|$)/.test(host);
    const me = await tgCall("getMe");
    await tgCall("setWebhook", { url: (locale ? "http://" : "https://") + host + "/api/telegram", secret_token: tgSegreto(), allowed_updates: ["message", "edited_message"], drop_pending_updates: true });
    const codice = crypto.randomBytes(12).toString("hex");
    await redis(["SET", "jpt:tg:pair", codice, "EX", "900"]);
    return send(res, 200, { ok: true, bot: me.username, link: "https://t.me/" + me.username + "?start=" + codice });
  }

  // ritira
  const dopo = Number(b.dopo) || 0;
  const lista = (await redis(["LRANGE", "jpt:tg:msgs", "0", "-1"])) || [];
  const msgs = lista.map((x) => { try { return JSON.parse(x); } catch (e) { return null; } }).filter((m) => m && m.id > dopo);
  const annullati = ((await redis(["LRANGE", "jpt:tg:ann", "0", "-1"])) || []).map(Number);
  const collegato = !!(await redis(["EXISTS", "jpt:tg:chat"]));
  send(res, 200, { ok: true, msgs, annullati, collegato, token: !!tgToken() });
});
