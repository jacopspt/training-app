// Server di prova in locale per il servizio online (api/ + /c/<codice>),
// con un finto archivio Upstash in memoria. Nessun account necessario.
// Uso: import { avvia } from "./server-prova.mjs"; const s = await avvia(); s.url ...
import http from "http";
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
      else if (cmd === "SET") { if (a[2] === "NX" && db.has(a[0])) r = null; else { db.set(a[0], a[1]); r = "OK"; } }
      else if (cmd === "EXISTS") r = db.has(a[0]) ? 1 : 0;
      else if (cmd === "MGET") r = a.map((k) => (db.has(k) ? db.get(k) : null));
      res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ result: r }));
    });
  });
  await new Promise((ok) => kv.listen(0, "127.0.0.1", ok));
  process.env.KV_REST_API_URL = "http://127.0.0.1:" + kv.address().port;
  process.env.KV_REST_API_TOKEN = "prova";
  const fn = {};
  for (const n of ["stato", "pubblica", "pagina", "carichi", "ricevi"]) fn[n] = require("../api/" + n + ".js");
  const api = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    let nome = null; const query = Object.fromEntries(u.searchParams);
    const m = u.pathname.match(/^\/c\/([^/]+)$/);
    if (m) { nome = "pagina"; query.t = decodeURIComponent(m[1]); }
    else { const k = u.pathname.match(/^\/api\/([a-z]+)$/); if (k && fn[k[1]]) nome = k[1]; }
    if (!nome) { res.statusCode = 404; return res.end("404"); }
    let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => {
      req.query = query;
      try { req.body = b && /json/.test(req.headers["content-type"] || "") ? JSON.parse(b) : b; } catch (e) { req.body = b; }
      fn[nome](req, res);
    });
  });
  await new Promise((ok) => api.listen(0, "127.0.0.1", ok));
  return { url: "http://127.0.0.1:" + api.address().port, db, chiudi: () => { api.close(); kv.close(); } };
}
