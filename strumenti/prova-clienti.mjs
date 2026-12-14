import { createRequire } from "module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); }
catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright/index.js")); }

// Controlla la Dashboard «Non mandano i carichi».
// Uso:  node strumenti/prova-clienti.mjs

const APP = "file:///home/user/training-app/JacopsPT.html";
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
let falliti = 0;
const esito = (nome, ok, extra) => { if (!ok) falliti++; console.log((ok ? "✓ " : "✗ ") + nome + (extra ? " — " + extra : "")); };
const errs = [];
const apri = async (ctx) => { const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message.slice(0, 180))); p.on("dialog", d => d.accept()); await p.goto(APP, { waitUntil: "networkidle", timeout: 90000 }); await p.waitForTimeout(2500); return p; };

// 1. stato di partenza dall'app vuota
const ctx0 = await b.newContext({ viewport: { width: 1500, height: 1000 } });
const p0 = await apri(ctx0);
await p0.click("button:has-text('Schede')"); await p0.waitForTimeout(800);
const base = await p0.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
await ctx0.close();

const it = (gg) => { const d = new Date(); d.setDate(d.getDate() - gg); return d.toLocaleDateString("it-IT"); };
const iso = (gg) => { const d = new Date(); d.setDate(d.getDate() - gg); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const tpl = base.clienti[0];
const mk = (id, nome, cognome, tel, invii) => ({ ...tpl, id, anag: { ...tpl.anag, nome, cognome, telefono: tel }, cover: { ...tpl.cover, scadenza: it(-40) }, invii });
base.clienti = [
  mk("c1", "Mario", "Rossi", "3331234567", []),
  mk("c2", "Anna", "Bianchi", "", [{ data: iso(2), settimana: 3, serie: 12 }]),
  mk("c3", "Luca", "Verdi", "3339876543", [{ data: iso(9), settimana: 2, serie: 10 }]),
];
const sch = base.schede;
base.schedeSalvate = [
  { id: "p1", nome: "Forza A", data: it(20), clienteId: "c1", atleta: "Rossi Mario", schede: sch },
  { id: "p2", nome: "Ipertrofia", data: it(30), clienteId: "c2", atleta: "Bianchi Anna", schede: sch },
  { id: "p3", nome: "Tonico", data: it(30), clienteId: "c3", atleta: "Verdi Luca", schede: sch },
];
base.tab = "dashboard";

const ctx = await b.newContext({ viewport: { width: 1500, height: 1000 } });
await ctx.addInitScript((s) => { if (!sessionStorage.getItem("seed")) { localStorage.setItem("jpt_dc_v1", s); sessionStorage.setItem("seed", "1"); } }, JSON.stringify(base));
const p = await apri(ctx);
await p.click("button:has-text('Dashboard')"); await p.waitForTimeout(800);
const card = () => p.locator("div:has(> div > div > div:text('📭 Non mandano i carichi'))").first();
let t = await card().innerText();
esito("card presente", t.includes("Non mandano i carichi"));
if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO, fullPage: true });
esito("Rossi (mai ricevuti) in lista", t.includes("Rossi Mario") && t.includes("mai ricevuti"));
esito("Verdi (9 gg) in lista", t.includes("Verdi Luca") && t.includes("9 gg"));
esito("Bianchi (2 gg) non in lista", !t.includes("Bianchi Anna"));
esito("link WhatsApp per Rossi", (await card().locator("a[href^='https://wa.me/39333123']").count()) === 1);
const kpi = await p.locator("body").innerText();
esito("KPI «Senza carichi»", /SENZA CARICHI\s*2/i.test(kpi));

await card().locator("button:has-text('10 gg')").click(); await p.waitForTimeout(500);
t = await card().innerText();
esito("soglia 10 gg toglie Verdi", !t.includes("Verdi Luca") && t.includes("Rossi Mario"));
await card().locator("button:has-text('7 gg')").click(); await p.waitForTimeout(500);

// ✓ Ricevuti a mano
await card().locator("div:has-text('Verdi Luca') >> button:has-text('✓ Ricevuti')").last().click(); await p.waitForTimeout(600);
t = await card().innerText();
esito("✓ Ricevuti toglie Verdi", !t.includes("Verdi Luca"));

// import di un codice JPT-CAR per Rossi
const sc = sch[0]; const es = sc.esercizi[0];
const codice = await p.evaluate(({ sid, eid }) => "JPT-CAR " + btoa(unescape(encodeURIComponent(JSON.stringify({ tipo: "jacopspt-risposta", v: 2, clienteId: "c1", cliente: "Rossi Mario", settimana: 1, data: new Date().toLocaleDateString("it-IT"), logs: { [sid]: { 0: [{ esId: eid, serieIdx: 0, kg: "50", rip: "8", rpe: "" }] } } })))), { sid: sc.id, eid: es.id });
await p.click("button:has-text('Diario')"); await p.waitForTimeout(800);
const ta = p.locator("textarea[placeholder^='JPT-CAR']");
esito("campo codice nel Diario", (await ta.count()) > 0);
if (await ta.count()) {
  await ta.first().fill(codice);
  await p.locator("button:has-text('Importa nel diario')").first().click();
  await p.waitForTimeout(800);
}
await p.click("button:has-text('Dashboard')"); await p.waitForTimeout(800);
t = await card().innerText();
esito("dopo l'import Rossi esce dalla lista", !t.includes("Rossi Mario"), t.slice(0, 200).replace(/\n/g, " | "));

await p.click("button:has-text('Clienti')"); await p.waitForTimeout(800);
const cl = await p.locator("body").innerText();
esito("chip carichi nella scheda cliente", cl.includes("carichi: oggi") && cl.includes("carichi: 2 gg fa"));
await p.screenshot({ path: "/tmp/t/clienti.png" });
await p.click("button:has-text('Dashboard')"); await p.waitForTimeout(500);

esito("nessun errore JS", errs.length === 0, errs.join(" ; "));
await b.close();
console.log(falliti ? `\n✗ ${falliti} controlli falliti` : "\n✓ tutto ok");
process.exit(falliti ? 1 : 0);
