// L'app del coach parla con il bot Telegram da qui (protetto dalla chiave del coach).
// POST {chiave, azione:'collega', rubrica}        -> collega il bot, {bot, link}
// POST {chiave, azione:'ritira', dopo, rubrica}   -> messaggi nuovi {msgs, annullati, collegato}
const crypto = require("crypto");
const { redis, send, body, coachOk, okToken, wrap } = require("./_lib");
const { tgToken, tgSegreto, tgCall } = require("./_tg");
const CLI = require("./_tgcli");

function rubricaPulita(r) {
  const cl = (r && Array.isArray(r.clienti) ? r.clienti : []).slice(0, 300).map((c) => ({
    id: String(c.id || "").slice(0, 40), nome: String(c.nome || "").slice(0, 60), cognome: String(c.cognome || "").slice(0, 60),
    esercizi: (Array.isArray(c.esercizi) ? c.esercizi : []).slice(0, 120).map((x) => String(x || "").slice(0, 80)).filter(Boolean),
    t: okToken(c.t) ? c.t : undefined,
    oggi: c.oggi && typeof c.oggi === "object" ? { titolo: String(c.oggi.titolo || "").slice(0, 80), righe: (Array.isArray(c.oggi.righe) ? c.oggi.righe : []).slice(0, 30).map((x) => String(x || "").slice(0, 160)) } : undefined,
    schede: (Array.isArray(c.schede) ? c.schede : []).slice(0, 10).map((o) => ({ titolo: String((o && o.titolo) || "").slice(0, 80), righe: (Array.isArray(o && o.righe) ? o.righe : []).slice(0, 30).map((x) => String(x || "").slice(0, 160)) })),
    dieta: Array.isArray(c.dieta) ? c.dieta.slice(0, 7).map((d) => ({ g: String(d.g || "").slice(0, 20), on: !!d.on, kcal: String(d.kcal || "").slice(0, 6),
      pasti: (Array.isArray(d.pasti) ? d.pasti : []).slice(0, 8).map((m) => ({ n: String(m.n || "Pasto").slice(0, 40), o: String(m.o || "").slice(0, 10), a: (Array.isArray(m.a) ? m.a : []).slice(0, 12).map((x) => String(x || "").slice(0, 80)), alt: String(m.alt || "").slice(0, 200) })) })) : undefined,
    aperto: c.aperto ? true : undefined,
    ultCar: /^\d{4}-\d{2}-\d{2}/.test(String(c.ultCar || "")) ? String(c.ultCar).slice(0, 10) : undefined,
    ultimoCi: /^\d{4}-\d{2}-\d{2}$/.test(String(c.ultimoCi || "")) ? c.ultimoCi : undefined,
    pesi: (Array.isArray(c.pesi) ? c.pesi : []).slice(-8).map((x) => ({ d: String((x && x.d) || "").slice(0, 10), p: Number(x && x.p) })).filter((x) => x.p > 0),
    sett: c.sett && typeof c.sett === "object" ? { w: Number(c.sett.w) || 0, fatte: Number(c.sett.fatte) || 0, tot: Number(c.sett.tot) || 0, volume: Number(c.sett.volume) || 0 } : undefined,
  })).filter((c) => c.id && (c.nome || c.cognome));
  // i piani alimentari sono grandi: vanno in una chiave a parte, nella rubrica resta solo «dieta: true»
  const diete = {};
  cl.forEach((c) => { if (c.dieta && c.dieta.length) { diete[c.id] = c.dieta; c.dieta = true; } else c.dieta = undefined; });
  return { rub: JSON.stringify({ clienti: cl, agg: Number(r && r.agg) || Date.now(), v: String((r && r.v) || "").slice(0, 10) || undefined,
    soglie: { car: Math.min(60, Math.max(1, Number(r && r.soglie && r.soglie.car) || 7)), ci: Math.min(60, Math.max(1, Number(r && r.soglie && r.soglie.ci) || 7)), peso: Math.min(30, Math.max(1, Number(r && r.soglie && r.soglie.peso) || 3)) } }), diete: JSON.stringify(diete) };
}

module.exports = wrap(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { ok: false });
  const b = body(req);
  if (!(await coachOk(b.chiave))) return send(res, 403, { ok: false, errore: "chiave" });
  if (b.rubrica) {
    const { rub, diete } = rubricaPulita(b.rubrica);
    if (rub.length < 900000) await redis(["SET", "jpt:tg:rubrica", rub]);
    // una finestra con l'app vecchia (senza versione e senza piani) non cancella i piani già arrivati
    const vecchia = !b.rubrica.v && diete === "{}";
    if (!vecchia && diete.length < 3000000) await redis(["SET", "jpt:tg:diete", diete]);
  }

  if (b.azione === "collega") {
    if (!tgToken()) return send(res, 200, { ok: false, errore: "token-mancante" });
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
    if (!host) return send(res, 400, { ok: false, errore: "host" });
    const locale = /^(127\.0\.0\.1|localhost)(:|$)/.test(host);
    const me = await tgCall("getMe");
    await tgCall("setWebhook", { url: (locale ? "http://" : "https://") + host + "/api/telegram", secret_token: tgSegreto(), allowed_updates: ["message", "edited_message"], drop_pending_updates: true });
    await redis(["SET", "jpt:tg:host", host]);
    const codice = crypto.randomBytes(12).toString("hex");
    await redis(["SET", "jpt:tg:pair", codice, "EX", "900"]);
    return send(res, 200, { ok: true, bot: me.username, link: "https://t.me/" + me.username + "?start=" + codice });
  }

  // foto mandata al bot: l'app la scarica e la mette nel check-in
  if (b.azione === "foto") {
    const id = String(b.id || "");
    if (!/^[0-9]{1,12}$/.test(id)) return send(res, 400, { ok: false });
    const f = await redis(["GET", "jpt:tg:foto:" + id]);
    return send(res, 200, { ok: true, dati: f || null });
  }
  // promemoria: on/off dall'app
  if (b.azione === "promemoria") { await redis(["SET", "jpt:tg:prom", b.attivi ? "1" : "0"]); return send(res, 200, { ok: true }); }

  // bot per i clienti: invito (link monouso, 7 giorni) e scollega
  if (b.azione === "invita") {
    const cid = String(b.cid || "").slice(0, 40);
    if (!cid) return send(res, 400, { ok: false });
    if (!tgToken()) return send(res, 200, { ok: false, errore: "token-mancante" });
    if (!(await redis(["EXISTS", "jpt:tg:chat"]))) return send(res, 200, { ok: false, errore: "coach-non-collegato" });
    const me = await tgCall("getMe");
    const codice = await CLI.creaInvito(cid);
    return send(res, 200, { ok: true, bot: me.username, link: "https://t.me/" + me.username + "?start=" + codice });
  }
  if (b.azione === "scollega") {
    const cid = String(b.cid || "").slice(0, 40);
    const era = await CLI.scollega(cid, true);
    return send(res, 200, { ok: true, era, clientiTg: await CLI.elenco() });
  }

  // ritira
  const dopo = Number(b.dopo) || 0;
  const lista = (await redis(["LRANGE", "jpt:tg:msgs", "0", "-1"])) || [];
  const msgs = lista.map((x) => { try { return JSON.parse(x); } catch (e) { return null; } }).filter((m) => m && m.id > dopo);
  const annullati = ((await redis(["LRANGE", "jpt:tg:ann", "0", "-1"])) || []).map(Number);
  const collegato = !!(await redis(["EXISTS", "jpt:tg:chat"]));
  const E = await CLI.elenco();
  const clientiTg = {}; Object.keys(E).forEach((k) => { clientiTg[k] = { dal: E[k].dal }; });
  send(res, 200, { ok: true, msgs, annullati, collegato, token: !!tgToken(), clientiTg });
});
