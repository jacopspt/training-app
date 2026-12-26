// Backup automatico dell'app del coach. Tutto quello che arriva qui è GIÀ CIFRATO dall'app
// (AES-256-GCM): il server e l'archivio vedono solo testo illeggibile, date, numeri e pesi.
// Chi può entrare: l'app del coach con la sua chiave, oppure chi conosce la password del
// backup (serve da un computer nuovo, dove la chiave non c'è più).
//
// POST {azione, ...}
//   info                                          -> {esiste, salt, iter}
//   attiva   {chiave, salt, iter, dek, kid, prova} -> prima attivazione (409 se esiste già)
//   password {chiave, salt, iter, dek, kid, prova} -> cambia password (stessi backup)
//   salva    {chiave, kid, id, base, dati, foto:[...], n, disp, forza} -> {mancanti, ultima}
//   foto     {chiave, kid, m, dati}                -> carica una foto
//   entra    {prova}                               -> {dek, kid, versioni}
//   elenco   {chiave}                              -> {kid, versioni}
//   ultima   {chiave}                              -> {ultima} (telefono e computer la guardano spesso)
//   leggi    {chiave|prova, id}                    -> {dati}
//   prendi   {chiave|prova, m}                     -> {dati} di una foto
const crypto = require("crypto");
const { redisBackup: redis, send, body, coachOk, wrap } = require("./_lib");

const K = { cfg: "jpt:bk:cfg", cfgPrec: "jpt:bk:cfg:prec", indice: "jpt:bk:indice", foto: "jpt:bk:foto", lock: "jpt:bk:lock",
  v: (id) => "jpt:bk:v:" + id, vf: (id) => "jpt:bk:vf:" + id, m: (m) => "jpt:bk:m:" + m };
const GIORNO = 86400000;
const MAX_CORPO = 4200000;       // Vercel accetta richieste fino a 4,5 MB
const MAX_FOTO = 150000000;      // le foto non possono riempire l'archivio (piano gratuito: 250 MB)
const okId = (x) => typeof x === "string" && /^[A-Za-z0-9_-]{16,40}$/.test(x);
const okB64 = (x, max) => typeof x === "string" && x.length > 0 && x.length <= max && /^[A-Za-z0-9+/=]+$/.test(x);
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const uguali = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const leggiJ = async (k, vuoto) => { const v = await redis(["GET", k]); return v ? JSON.parse(v) : vuoto; };
const errore = (code, msg) => { const e = new Error(msg); e.code = code; return e; };

// Quali versioni restano: le ultime 10, l'ultima di ogni giorno per 14 giorni,
// l'ultima di ogni settimana per 12 settimane, più quelle protette. Con telefono e computer insieme
// le ultime 10 possono durare pochi minuti: resta anche una versione all'ora per 12 ore.
function daTenere(indice, ora) {
  const tieni = new Set(); const giorni = new Set(); const sett = new Set(); const ore = new Set();
  const L = indice.slice().sort((a, b) => b.ts - a.ts);
  L.forEach((v, i) => {
    const eta = ora - v.ts; const g = Math.floor(v.ts / GIORNO); const s = Math.floor((g + 3) / 7);
    if (i < 10) tieni.add(v.id);
    const h = Math.floor(v.ts / 3600000); if (eta < GIORNO / 2 && !ore.has(h)) { ore.add(h); tieni.add(v.id); }
    if (eta < 14 * GIORNO && !giorni.has(g)) { giorni.add(g); tieni.add(v.id); }
    if (eta < 84 * GIORNO && !sett.has(s)) { sett.add(s); tieni.add(v.id); }
  });
  L.filter((v) => v.pin && v.pin > ora).slice(0, 6).forEach((v) => tieni.add(v.id));
  return tieni;
}

// I dati sono calati di colpo? (clienti spariti, o programmi salvati quasi dimezzati)
const calo = (prima, dopo) => dopo.cli < prima.cli || dopo.sch < prima.sch * 0.7;

async function conLock(fn) {
  const mio = crypto.randomBytes(8).toString("hex");
  if (!(await redis(["SET", K.lock, mio, "NX", "EX", "30"]))) throw errore(423, "occupato");
  try { return await fn(); }
  finally { if ((await redis(["GET", K.lock])) === mio) await redis(["DEL", K.lock]); }
}

async function salva(b) {
  if (!okId(b.id) || !okB64(b.dati, MAX_CORPO)) throw errore(b.dati && b.dati.length > MAX_CORPO ? 413 : 400, "dati");
  const cfg = await leggiJ(K.cfg, null);
  if (!cfg) throw errore(404, "non-attivo");
  if (b.kid !== cfg.kid) throw errore(409, "altra-chiave");
  const foto = [...new Set((Array.isArray(b.foto) ? b.foto : []).filter(okId))].slice(0, 5000);
  const num = (x) => Math.max(0, Math.min(1e6, Math.floor(Number(x) || 0)));
  const n = { cli: num(b.n && b.n.cli), sch: num(b.n && b.n.sch), foto: foto.length };
  return conLock(async () => {
    const indice = await leggiJ(K.indice, []);
    const ultima = indice[0] || null;
    if (ultima && ultima.id === b.id) return { ultima, mancanti: await mancanti(foto) }; // risposta persa, era già arrivato
    // un altro computer ha salvato dopo l'ultima volta che questo si è aggiornato: non lo copro
    if (ultima && ultima.id !== b.base && !b.forza) return { altro: ultima };
    const ora = Date.now();
    if (ultima && calo(ultima.n, n)) ultima.pin = ora + 90 * GIORNO;
    await redis(["SET", K.v(b.id), b.dati]);
    await redis(["SET", K.vf(b.id), foto.join(",")]);
    const nuova = { id: b.id, ts: Math.max(ora, ultima ? ultima.ts + 1 : 0), n, peso: b.dati.length, disp: String(b.disp || "").slice(0, 40) };
    const tutte = [nuova].concat(indice);
    const tieni = daTenere(tutte, ora);
    const via = tutte.filter((v) => !tieni.has(v.id));
    const resta = tutte.filter((v) => tieni.has(v.id));
    await redis(["SET", K.indice, JSON.stringify(resta)]);
    if (via.length) {
      await redis(["DEL"].concat(via.flatMap((v) => [K.v(v.id), K.vf(v.id)])));
      // foto che non servono più a nessuna versione rimasta
      const usate = new Set((await redis(["MGET"].concat(resta.map((v) => K.vf(v.id))))).flatMap((x) => String(x || "").split(",")));
      const orfane = ((await redis(["HKEYS", K.foto])) || []).filter((m) => !usate.has(m));
      for (let i = 0; i < orfane.length; i += 100) {
        const g = orfane.slice(i, i + 100);
        await redis(["DEL"].concat(g.map(K.m))); await redis(["HDEL", K.foto].concat(g));
      }
    }
    return { ultima: nuova, mancanti: await mancanti(foto) };
  });
}
async function mancanti(foto) {
  if (!foto.length) return [];
  const ci = new Set((await redis(["HKEYS", K.foto])) || []);
  return foto.filter((m) => !ci.has(m));
}

// La password (o meglio la prova che ne deriva l'app) dà accesso: massimo 10 errori l'ora per indirizzo.
async function provaOk(req, prova) {
  const cfg = await leggiJ(K.cfg, null);
  if (!cfg) throw errore(404, "non-attivo");
  const ip = String(req.headers["x-real-ip"] || String(req.headers["x-forwarded-for"] || "").split(",")[0] || "?").trim();
  const kt = "jpt:bk:tent:" + sha(ip).slice(0, 24);
  if ((Number(await redis(["GET", kt])) || 0) >= 10) throw errore(429, "troppi-tentativi");
  if (typeof prova === "string" && prova.length >= 40 && uguali(sha(prova), cfg.prova)) return cfg;
  if ((await redis(["INCR", kt])) === 1) await redis(["EXPIRE", kt, "3600"]);
  throw errore(403, "password");
}

function cfgDa(b) {
  const iter = Number(b.iter);
  if (!okB64(b.salt, 60) || !okB64(b.dek, 200) || !okId(b.kid) || !(iter >= 300000 && iter <= 5000000) || typeof b.prova !== "string" || b.prova.length < 40) throw errore(400, "dati");
  return JSON.stringify({ salt: b.salt, iter, dek: b.dek, kid: b.kid, prova: sha(b.prova), dal: Date.now() });
}

module.exports = wrap(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { ok: false });
  const b = body(req);
  if (b.azione === "info") {
    const c = await leggiJ(K.cfg, null);
    return send(res, 200, c ? { ok: true, esiste: true, salt: c.salt, iter: c.iter } : { ok: true, esiste: false });
  }
  if (b.azione === "entra") {
    const c = await provaOk(req, b.prova);
    return send(res, 200, { ok: true, dek: c.dek, kid: c.kid, versioni: await leggiJ(K.indice, []) });
  }
  // lettura: con la chiave del coach o con la password
  if (b.azione === "leggi" || b.azione === "prendi") {
    if (b.prova) await provaOk(req, b.prova);
    else if (!(await coachOk(b.chiave))) throw errore(403, "chiave");
    const x = b.azione === "leggi" ? b.id : b.m;
    if (!okId(x)) throw errore(400, "dati");
    const dati = await redis(["GET", b.azione === "leggi" ? K.v(x) : K.m(x)]);
    return dati ? send(res, 200, { ok: true, dati }) : send(res, 404, { ok: false, errore: "non-trovato" });
  }
  // tutto il resto scrive: solo l'app del coach
  if (!(await coachOk(b.chiave))) throw errore(403, "chiave");
  if (b.azione === "attiva") {
    if (!(await redis(["SET", K.cfg, cfgDa(b), "NX"]))) throw errore(409, "esiste");
    return send(res, 200, { ok: true });
  }
  if (b.azione === "password") {
    const c = await redis(["GET", K.cfg]);
    if (!c) throw errore(404, "non-attivo");
    const nuovo = cfgDa(b);
    if (JSON.parse(c).kid !== b.kid) throw errore(409, "altra-chiave");
    await redis(["SET", K.cfgPrec, c]); await redis(["SET", K.cfg, nuovo]);
    return send(res, 200, { ok: true });
  }
  if (b.azione === "ultima") return send(res, 200, { ok: true, ultima: (await leggiJ(K.indice, []))[0] || null });
  if (b.azione === "elenco") {
    const c = await leggiJ(K.cfg, null);
    return send(res, 200, { ok: true, kid: c ? c.kid : null, versioni: c ? await leggiJ(K.indice, []) : [] });
  }
  if (b.azione === "salva") {
    const r = await salva(b);
    return r.altro ? send(res, 409, { ok: false, errore: "altro-computer", ultima: r.altro }) : send(res, 200, Object.assign({ ok: true }, r));
  }
  if (b.azione === "foto") {
    if (!okId(b.m) || !okB64(b.dati, MAX_CORPO)) throw errore(400, "dati");
    const c = await leggiJ(K.cfg, null);
    if (!c || c.kid !== b.kid) throw errore(409, "altra-chiave");
    const pesi = ((await redis(["HVALS", K.foto])) || []).reduce((a, x) => a + (Number(x) || 0), 0);
    if (pesi + b.dati.length > MAX_FOTO) throw errore(507, "spazio");
    await redis(["SET", K.m(b.m), b.dati]); await redis(["HSET", K.foto, b.m, String(b.dati.length)]);
    return send(res, 200, { ok: true });
  }
  send(res, 400, { ok: false, errore: "azione" });
});
module.exports.daTenere = daTenere;
