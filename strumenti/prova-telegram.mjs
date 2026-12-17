import { createRequire } from "module";
process.env.TELEGRAM_BOT_TOKEN = "123456:PROVA_token_finto";
const { avvia } = await import("./server-prova.mjs");
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); }
catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright/index.js")); }

// Prova completa del bot Telegram (Telegram finto, archivio finto):
// collega -> messaggi dal coach -> Dashboard «Da Telegram» -> Applica -> check-in e Diario.
// Uso:  node strumenti/prova-telegram.mjs      (FOTO=/percorso per gli screenshot)
const srv = await avvia();
const APP = "file:///home/user/training-app/JacopsPT.html";
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
let falliti = 0;
const esito = (nome, ok, extra) => { if (!ok) falliti++; console.log((ok ? "✓ " : "✗ ") + nome + (extra ? " — " + extra : "")); };
const errs = [], dialoghi = [];
const apri = async (ctx, url) => { const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message.slice(0, 180))); p.on("dialog", d => { dialoghi.push(d.message()); d.accept(); }); await p.goto(url, { waitUntil: "networkidle", timeout: 90000 }); await p.waitForTimeout(2500); return p; };

const ctx0 = await b.newContext();
const p0 = await apri(ctx0, APP);
await p0.click("button:has-text('Schede')"); await p0.waitForTimeout(800);
const base = await p0.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
await ctx0.close();
const tpl = base.clienti[0];
base.clienti = [
  { ...tpl, id: "c1", anag: { ...tpl.anag, nome: "Mario", cognome: "Rossi" }, checkin: [] },
  { ...tpl, id: "c2", anag: { ...tpl.anag, nome: "Anna", cognome: "Verdi" }, checkin: [] },
];
base.clienteId = "c1";
const CHIAVE = "K".repeat(32);
base.online = { url: srv.url, chiave: CHIAVE };
const sc = base.schede[0];
const e0 = sc.esercizi[0], e1 = sc.esercizi[1] || JSON.parse(JSON.stringify({ ...e0, id: "e1x" }));
e0.nome = "Panca piana bilanciere"; e1.nome = "Squat"; e1.id = e1.id === e0.id ? "e1x" : e1.id;
sc.esercizi = [e0, e1].concat(sc.esercizi.slice(2));
base.logs = { [sc.id]: { 1: [{ esId: e0.id, serieIdx: 0, kg: "60", rip: "8", rpe: "" }] } }; // dati in W2

const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 } });
ctx.on("page", (pg) => { if (pg.url().startsWith("https://t.me")) pg.close().catch(() => {}); });
await ctx.addInitScript(() => { window.open = () => null; });
await ctx.addInitScript((s) => { if (!sessionStorage.getItem("seed")) { localStorage.setItem("jpt_dc_v1", s); sessionStorage.setItem("seed", "1"); } }, JSON.stringify(base));
const p = await apri(ctx, APP);
esito("etichetta versione 17 dic", (await p.locator("text=versione 17 dic 2026").count()) > 0);
await p.click("button:has-text('Dashboard')"); await p.waitForTimeout(800);
const card = p.locator("div:has(> div > div > div:text('🤖 Da Telegram'))").first();
esito("card «Da Telegram» in Dashboard", (await card.count()) === 1);
if (process.env.FOTO) await card.screenshot({ path: process.env.FOTO + "-vuota.png" });

// 1. collega
await card.locator("button:has-text('🤖 Collega Telegram')").click(); await p.waitForTimeout(2000);
const msgLink = dialoghi.find(d => d.includes("t.me/JacopsProvaBot?start=")) || "";
const codice = (msgLink.match(/start=([a-f0-9]+)/) || [])[1];
esito("collega: webhook impostato con segreto", srv.tg.webhook && /\/api\/telegram$/.test(srv.tg.webhook.url) && srv.tg.webhook.secret_token && srv.tg.webhook.secret_token.length >= 32);
esito("collega: link t.me con codice", !!codice, msgLink.slice(0, 120));
esito("il token non finisce nell'app", !JSON.stringify(await p.evaluate(() => localStorage.getItem("jpt_dc_v1"))).includes("PROVA_token"));

const SEG = srv.tg.webhook.secret_token;
const manda = async (testo, chat = 111, seg = SEG) => {
  const r = await fetch(srv.url + "/api/telegram", { method: "POST", headers: { "Content-Type": "application/json", "X-Telegram-Bot-Api-Secret-Token": seg }, body: JSON.stringify({ update_id: 1, message: { message_id: 1, chat: { id: chat }, text: testo } }) });
  const j = await r.json().catch(() => ({})); return { stato: r.status, testo: j.text || "" };
};
let r = await manda("Mario peso 80", 111, "sbagliato");
esito("segreto sbagliato rifiutato", r.stato === 403);
r = await manda("Mario peso 80", 999);
esito("prima del collegamento nessuno è accettato", /bot privato/.test(r.testo));
r = await manda("/start " + codice, 111);
esito("/start col codice collega la chat", /Collegato/.test(r.testo), r.testo.slice(0, 60));
r = await manda("/start " + codice, 222);
esito("il codice non vale due volte", !/Collegato/.test(r.testo));
r = await manda("Mario peso 80", 222);
esito("altra chat rifiutata", /bot privato/.test(r.testo));

// 2. messaggi
r = await manda("Mario peso 82,4, panca RPE 9, spalla dolore 6, recupero scarso");
esito("risposta con riepilogo", r.testo.includes("Rossi") && r.testo.includes("Peso 82,4 kg") && r.testo.includes("Panca piana bilanciere: RPE 9") && r.testo.includes("Spalla: dolore 6/10") && r.testo.includes("Recupero scarso"), r.testo.replace(/\n/g, " | "));
r = await manda("peso 61,8");
esito("senza nome chiede di chi", /Di quale cliente/.test(r.testo), r.testo);
r = await manda("Anna");
esito("risposta col nome completa il messaggio", r.testo.includes("Anna") && r.testo.includes("61,8"), r.testo.replace(/\n/g, " | "));
r = await manda("Anna vita 70");
r = await manda("/annulla");
esito("/annulla", /annullato/.test(r.testo));
r = await manda("ciao come va");
esito("messaggio senza dati: spiega come scrivere", /Non ho trovato/.test(r.testo));

// 3. app
await card.locator("button:has-text('🔄 Controlla ora')").click(); await p.waitForTimeout(2000);
let tx = await card.innerText();
esito("due messaggi da controllare", (await card.locator(".jpt-tg").count()) === 2, tx.replace(/\n/g, " | ").slice(0, 300));
esito("l'annullato non compare", !tx.includes("vita 70"));
esito("settimana proposta W2 (ultima con dati)", tx.includes("segnalazione W2"));
if (process.env.FOTO) await card.screenshot({ path: process.env.FOTO + "-messaggi.png" });
let st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
esito("niente applicato prima di «Applica»", !(st.clienti[0].checkin || []).length);

const mario = card.locator(".jpt-tg", { hasText: "Rossi Mario" });
await mario.locator("button:has-text('Applica')").click(); await p.waitForTimeout(1200);
st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
const ci = (st.clienti.find(c => c.id === "c1").checkin || [])[0] || {};
esito("peso nel check-in di Mario", ci.peso === "82,4" && ci.fonte === "telegram", JSON.stringify(ci));
const sg = (((st.segnal || {})[sc.id] || {})[1] || {})[e0.id];
esito("segnalazione RPE alto sulla panca W2", sg && sg.tags.includes("rpe") && /RPE 9/.test(sg.testo), JSON.stringify(sg));
const nota = (st.noteSessione || {})[1] || "";
esito("nota Diario W2 con spalla e recupero", /dolore spalla 6\/10/.test(nota) && /recupero scarso/.test(nota), nota);

// Anna: programma aperto non suo, ma solo peso -> va
const anna = card.locator(".jpt-tg", { hasText: "Verdi Anna" });
await anna.locator("button:has-text('Applica')").click(); await p.waitForTimeout(1200);
st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
esito("peso di Anna nel suo check-in", ((st.clienti.find(c => c.id === "c2").checkin || [])[0] || {}).peso === "61,8");
esito("coda vuota", (st.tgCoda || []).length === 0);

// sensazioni di Anna mentre è aperto Mario: restano in attesa
await manda("Anna squat dolore ginocchio 8, peso 61,5");
dialoghi.length = 0;
await card.locator("button:has-text('🔄 Controlla ora')").click(); await p.waitForTimeout(1500);
await card.locator(".jpt-tg", { hasText: "Verdi Anna" }).locator("button:has-text('Applica')").click(); await p.waitForTimeout(1200);
st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
esito("avvisa che il programma aperto non è di Anna", dialoghi.some(d => d.includes("non di Verdi Anna")));
esito("peso applicato, sensazioni restano in attesa", ((st.clienti.find(c => c.id === "c2").checkin || []).slice(-1)[0] || {}).peso === "61,5" && st.tgCoda.length === 1 && st.tgCoda[0].voci.every(v => v.tipo !== "misura"));

// assistente: legge «recupero scarso» dalla nota
await p.evaluate(() => {});
esito("nessun errore JavaScript", errs.length === 0, errs.join(" | "));
await b.close(); srv.chiudi();
console.log(falliti ? "\n✗ " + falliti + " controlli falliti" : "\n✓ tutto ok");
process.exit(falliti ? 1 : 0);
