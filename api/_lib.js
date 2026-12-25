// Funzioni comuni del servizio online di JacopsPT.
// Archivio: Upstash Redis (gratuito) collegato al progetto Vercel.
// Vercel inserisce da solo le variabili KV_REST_API_URL / KV_REST_API_TOKEN
// (o UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN).
const crypto = require("crypto");
const zlib = require("zlib");

function conf() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";
  return url && token ? { url: url.replace(/\/+$/, ""), token } : null;
}

// Il backup può stare in un archivio a parte (per esempio in Europa): basta collegarne un altro
// al progetto Vercel con prefisso BACKUP. Senza, usa lo stesso archivio di tutto il resto.
function confBackup() {
  const url = process.env.BACKUP_KV_REST_API_URL || "", token = process.env.BACKUP_KV_REST_API_TOKEN || "";
  return url && token ? { url: url.replace(/\/+$/, ""), token } : conf();
}
const redis = (cmd) => redisSu(conf(), cmd);
const redisBackup = (cmd) => redisSu(confBackup(), cmd);
async function redisSu(c, cmd) {
  if (!c) { const e = new Error("archivio-mancante"); e.code = 503; throw e; }
  const r = await fetch(c.url, {
    method: "POST",
    headers: { Authorization: "Bearer " + c.token, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) { const e = new Error("archivio: " + (j.error || r.status)); e.code = 502; throw e; }
  return j.result;
}

function cors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "no-store");
}

function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(obj));
}

function body(req) {
  const b = req.body;
  if (b && typeof b === "object") return b;
  if (typeof b === "string") { try { return JSON.parse(b); } catch (e) { return {}; } }
  return {};
}

const okToken = (t) => typeof t === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(t);
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const gz = (s) => zlib.gzipSync(Buffer.from(s, "utf8")).toString("base64");
const ungz = (s) => zlib.gunzipSync(Buffer.from(s, "base64")).toString("utf8");

// La prima volta che il coach pubblica, la sua chiave diventa quella valida.
async function coachOk(chiave) {
  if (typeof chiave !== "string" || chiave.length < 20) return false;
  const h = sha(chiave);
  const salvata = await redis(["GET", "jpt:coach"]);
  if (!salvata) { await redis(["SET", "jpt:coach", h, "NX"]); return (await redis(["GET", "jpt:coach"])) === h; }
  return salvata === h;
}

function wrap(fn) {
  return async (req, res) => {
    cors(res);
    if (req.method === "OPTIONS") { res.statusCode = 204; return res.end(); }
    try { await fn(req, res); }
    catch (e) { send(res, e.code || 500, { ok: false, errore: e.message }); }
  };
}

module.exports = { redis, redisBackup, conf, send, body, okToken, coachOk, gz, ungz, wrap };
