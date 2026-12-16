import { createRequire } from "module";
import { avvia } from "./server-prova.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); }
catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright/index.js")); }

// Prova completa dell'app per il cliente online:
// coach crea il link -> cliente segna i carichi dal telefono -> arrivano in Dashboard.
// Uso:  node strumenti/prova-online.mjs      (FOTO=/percorso per gli screenshot)

const srv = await avvia();
const APP = "file:///home/user/training-app/JacopsPT.html";
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
let falliti = 0;
const esito = (nome, ok, extra) => { if (!ok) falliti++; console.log((ok ? "✓ " : "✗ ") + nome + (extra ? " — " + extra : "")); };
const errs = [];
const dialoghi = [];
const apri = async (ctx, url) => { const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message.slice(0, 180))); p.on("dialog", d => { dialoghi.push(d.message()); d.message().includes("WhatsApp") ? d.dismiss() : d.accept(); }); await p.goto(url, { waitUntil: url.startsWith("file:") ? "networkidle" : "domcontentloaded", timeout: 90000 }); await p.waitForTimeout(2500); return p; };

// stato di partenza
const ctx0 = await b.newContext();
const p0 = await apri(ctx0, APP);
await p0.click("button:has-text('Schede')"); await p0.waitForTimeout(800);
const base = await p0.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
await ctx0.close();
const tpl = base.clienti[0];
base.clienti = [{ ...tpl, id: "c1", anag: { ...tpl.anag, nome: "Mario", cognome: "Rossi", telefono: "3331234567" }, invii: [] }];
base.clienteId = "c1";
base.online = { url: srv.url, chiave: "" };
const sc = base.schede[0];
if (!sc.esercizi.length) throw new Error("scheda di partenza senza esercizi");
sc.esercizi[0].nome = "Squat"; sc.esercizi[0].gruppo = sc.esercizi[0].gruppo || "Gambe";
const es = sc.esercizi[0];

const ctx = await b.newContext({ viewport: { width: 1500, height: 1000 } });
await ctx.addInitScript((s) => { if (!sessionStorage.getItem("seed")) { localStorage.setItem("jpt_dc_v1", s); sessionStorage.setItem("seed", "1"); } }, JSON.stringify(base));
const p = await apri(ctx, APP);
await p.click("button:has-text('Schede')"); await p.waitForTimeout(800);
const btn = p.locator("button:has-text('🌐 Link cliente')");
esito("pulsante 🌐 Link cliente", (await btn.count()) === 1);
await btn.click(); await p.waitForTimeout(2500);
esito("chiesto se mandarlo su WhatsApp", dialoghi.some(d => d.includes("Link pronto")), dialoghi.join(" | ").slice(0, 200));
await p.waitForTimeout(1500);
const st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
const t = st.clienti[0].online && st.clienti[0].online.t;
esito("codice cliente salvato", !!t && t.length >= 16);
esito("chiave coach salvata", !!(st.online && st.online.chiave && st.online.chiave.length >= 20));
const link = srv.url + "/c/" + t;

// telefono del cliente
const tel = await b.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true });
const c = await apri(tel, link);
let tx = await c.locator("body").innerText();
esito("il cliente vede la sua scheda", tx.includes("Rossi Mario") && tx.includes(es.nome));
esito("testo «arrivano al coach da soli»", tx.includes("arrivano al coach da soli"));
esito("nessun pulsante Invia settimana", (await c.locator("button:has-text('Invia settimana')").count()) === 0);
const kg = c.locator(`input[data-e='${es.id}'][data-f='kg']`).first();
const rip = c.locator(`input[data-e='${es.id}'][data-f='rip']`).first();
await kg.fill("62.5"); await rip.fill("8");
await c.waitForTimeout(3500);
tx = await c.locator("#stamp").innerText();
esito("telefono: «Il coach ha i tuoi carichi»", tx.includes("Il coach ha i tuoi carichi"), tx.replace(/\n/g, " | "));
if (process.env.FOTO) await c.screenshot({ path: process.env.FOTO + "-telefono.png" });

// dashboard coach
await p.click("button:has-text('Dashboard')"); await p.waitForTimeout(800);
await p.locator("button:has-text('🔄 Controlla ora')").click(); await p.waitForTimeout(1500);
const card = p.locator("div:has(> div > div > div:text('📲 Carichi arrivati online'))").first();
tx = await card.innerText();
esito("Rossi compare in «Carichi arrivati online»", tx.includes("Rossi Mario") && tx.includes("1 serie"), tx.replace(/\n/g, " | ").slice(0, 250));
if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO + "-dashboard.png" });
const sil = await p.locator("div:has(> div > div > div:text('📭 Non mandano i carichi'))").first().innerText();
esito("Rossi non è tra quelli che non mandano", !sil.includes("Rossi Mario"));
await card.locator("button:has-text('Metti nel Diario')").click(); await p.waitForTimeout(1500);
const st2 = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
const riga = ((st2.logs[sc.id] || {})[0] || []).find(l => l.esId === es.id && l.serieIdx === 0);
esito("carichi nel Diario del coach", riga && riga.kg === "62.5" && riga.rip === "8", JSON.stringify(riga));
esito("invio registrato per la Dashboard", (st2.clienti[0].invii || []).length === 1);
tx = await card.innerText();
esito("dopo l'import la lista è vuota", !tx.includes("Rossi Mario"));
await p.locator("button:has-text('🔄 Controlla ora')").click(); await p.waitForTimeout(1200);
tx = await card.innerText();
esito("non ricompare se non cambia niente", !tx.includes("Rossi Mario"));

// telefono nuovo: i carichi tornano dal sito
const tel2 = await b.newContext({ viewport: { width: 390, height: 800 } });
const c2 = await apri(tel2, link);
await c2.waitForTimeout(1500);
esito("su un telefono nuovo ritrova i carichi", (await c2.locator(`input[data-e='${es.id}'][data-f='kg']`).first().inputValue()) === "62.5");

// il cliente cambia un valore -> ricompare
await c2.locator(`input[data-e='${es.id}'][data-f='kg']`).first().fill("65"); await c2.waitForTimeout(3500);
await p.locator("button:has-text('🔄 Controlla ora')").click(); await p.waitForTimeout(1500);
tx = await card.innerText();
esito("una modifica nuova ricompare", tx.includes("Rossi Mario"));

// il coach aggiorna la scheda: stesso link
dialoghi.length = 0;
await p.click("button:has-text('Schede')"); await p.waitForTimeout(800);
await btn.click(); await p.waitForTimeout(2500);
const st3 = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
esito("aggiornare tiene lo stesso link", st3.clienti[0].online.t === t && !dialoghi.some(d => d.includes("Link pronto")));

// sicurezza
const r1 = await fetch(srv.url + "/api/pubblica", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chiave: "x".repeat(32), t: "A".repeat(22), html: "<!DOCTYPE html>x" }) });
esito("chiave sbagliata rifiutata", r1.status === 403);
const r2 = await fetch(srv.url + "/api/carichi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: "B".repeat(22), dati: { logs: {} } }) });
esito("carichi su link inesistente rifiutati", r2.status === 404);
const r3 = await fetch(srv.url + "/c/" + "C".repeat(22));
esito("link inesistente: pagina gentile", r3.status === 404 && (await r3.text()).includes("non è più attiva"));

esito("nessun errore JavaScript", errs.length === 0, errs.join(" | "));
await b.close(); srv.chiudi();
console.log(falliti ? "\n✗ " + falliti + " controlli falliti" : "\n✓ tutto ok");
process.exit(falliti ? 1 : 0);
