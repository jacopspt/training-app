// Server di prova in locale per il servizio online (api/ + /c/<codice>),
// con un finto archivio Upstash in memoria. Nessun account necessario.
// Uso: import { avvia } from "./server-prova.mjs"; const s = await avvia(); s.url ...
import http from "http";
import fs from "fs";
import { createRequire } from "module";
const require = createRequire(import.meta.url);

export async function avvia() {
  const db = new Map();
  const kv = http.createServer((req, res) => {
    let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => {
      if (req.headers.authorization !== "Bearer prova") { res.statusCode = 401; return res.end('{"error":"auth"}'); }
      const [cmd, ...a] = JSON.parse(b); let r = null;
      if (cmd === "PING") r = "PONG";
      else if (cmd === "GET") r = db.has(a[0]) ? db.get(a[0]) : null;
      else if (cmd === "SET") { if (a.includes("NX") && db.has(a[0])) r = null; else { db.set(a[0], a[1]); r = "OK"; } }
      else if (cmd === "DEL") { r = a.filter((k) => db.delete(k)).length; }
      else if (cmd === "EXPIRE") r = 1;
      else if (cmd === "HSET") { const H = db.get(a[0]) || {}; H[a[1]] = a[2]; db.set(a[0], H); r = 1; }
      else if (cmd === "HDEL") { const H = db.get(a[0]) || {}; a.slice(1).forEach((k) => delete H[k]); db.set(a[0], H); r = 1; }
      else if (cmd === "HKEYS") r = Object.keys(db.get(a[0]) || {});
      else if (cmd === "HVALS") r = Object.values(db.get(a[0]) || {});
      else if (cmd === "INCR") { r = (Number(db.get(a[0])) || 0) + 1; db.set(a[0], String(r)); }
      else if (cmd === "RPUSH") { const L = db.get(a[0]) || []; L.push(...a.slice(1)); db.set(a[0], L); r = L.length; }
      else if (cmd === "LRANGE" || cmd === "LTRIM") { const L = db.get(a[0]) || []; const n = L.length; let i = +a[1], j = +a[2]; if (i < 0) i = Math.max(0, n + i); if (j < 0) j = n + j; const sub = L.slice(i, j + 1); if (cmd === "LRANGE") r = sub; else { db.set(a[0], sub); r = "OK"; } }
      else if (cmd === "EXISTS") r = db.has(a[0]) ? 1 : 0;
      else if (cmd === "MGET") r = a.map((k) => (db.has(k) ? db.get(k) : null));
      res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ result: r }));
    });
  });
  await new Promise((ok) => kv.listen(0, "127.0.0.1", ok));
  process.env.KV_REST_API_URL = "http://127.0.0.1:" + kv.address().port;
  process.env.KV_REST_API_TOKEN = "prova";
  const fn = {};
  for (const n of ["stato", "pubblica", "pagina", "carichi", "ricevi", "telegram", "tgcoach", "tgcron", "backup"]) fn[n] = require("../api/" + n + ".js");
  const api = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    let nome = null; const query = Object.fromEntries(u.searchParams);
    const m = u.pathname.match(/^\/c\/([^/]+)$/);
    if (m) { nome = "pagina"; query.t = decodeURIComponent(m[1]); }
    else { const k = u.pathname.match(/^\/api\/([a-z]+)$/); if (k && fn[k[1]]) nome = k[1]; }
    // il sito vero serve anche l'app (/) e i file per l'icona sul telefono (pwa/)
    if (!nome && req.method === "GET") { const RAD = new URL("../", import.meta.url); const f = u.pathname === "/" ? "JacopsPT.html" : "pwa/" + u.pathname.slice(1);
      if (/^[\w./-]+$/.test(f) && !f.includes("..") && fs.existsSync(new URL(f, RAD))) { res.setHeader("Content-Type", { html: "text/html; charset=utf-8", js: "text/javascript", png: "image/png", webmanifest: "application/manifest+json" }[f.split(".").pop()] || "text/plain"); return res.end(fs.readFileSync(new URL(f, RAD))); } }
    if (!nome) { res.statusCode = 404; return res.end("404"); }
    let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => {
      req.query = query;
      try { req.body = b && /json/.test(req.headers["content-type"] || "") ? JSON.parse(b) : b; } catch (e) { req.body = b; }
      fn[nome](req, res);
    });
  });
  await new Promise((ok) => api.listen(0, "127.0.0.1", ok));
  // finto Telegram: risponde a getMe / setWebhook e ricorda il webhook impostato
  // png 1x1 rosso
  const tg = { webhook: null, chiamate: [], inviati: [], foto: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64") };
  const tgs = http.createServer((req, res) => {
    let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => {
      const ff = req.url.match(/^\/file\/bot([^/]+)\/(.+)$/);
      if (ff) { if (ff[1] !== process.env.TELEGRAM_BOT_TOKEN) { res.statusCode = 401; return res.end(); } res.setHeader("Content-Type", "image/png"); return res.end(tg.foto); }
      const m = req.url.match(/^\/bot([^/]+)\/(\w+)$/); res.setHeader("Content-Type", "application/json");
      if (!m || m[1] !== process.env.TELEGRAM_BOT_TOKEN) { res.statusCode = 401; return res.end('{"ok":false,"description":"Unauthorized"}'); }
      const d = b ? JSON.parse(b) : {}; tg.chiamate.push(m[2]);
      if (m[2] === "getMe") return res.end(JSON.stringify({ ok: true, result: { username: "JacopsProvaBot" } }));
      if (m[2] === "setWebhook") { tg.webhook = d; return res.end('{"ok":true,"result":true}'); }
      if (m[2] === "getFile") return res.end(JSON.stringify({ ok: true, result: { file_id: d.file_id, file_path: "photos/" + d.file_id + ".jpg" } }));
      if (m[2] === "sendMessage") { tg.inviati.push(d); return res.end('{"ok":true,"result":{}}'); }
      res.end('{"ok":true,"result":true}');
    });
  });
  await new Promise((ok) => tgs.listen(0, "127.0.0.1", ok));
  process.env.TELEGRAM_API = "http://127.0.0.1:" + tgs.address().port;
  return { url: "http://127.0.0.1:" + api.address().port, db, tg, chiudi: () => { api.close(); kv.close(); tgs.close(); } };
}
