import { createRequire } from "module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); }
catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright/index.js")); }

// Controlla il check-in settimanale (scheda Atleta + card in Dashboard).
// Uso:  node strumenti/prova-checkin.mjs      (FOTO=/percorso/ salva le schermate)

const APP = "file:///home/user/training-app/JacopsPT.html";
const FOTO = process.env.FOTO || "";
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
let falliti = 0;
const esito = (nome, ok, extra) => { if (!ok) falliti++; console.log((ok ? "✓ " : "✗ ") + nome + (extra ? " — " + extra : "")); };
const errs = [];
const apri = async (ctx) => { const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message.slice(0, 180))); p.on("dialog", d => d.accept()); await p.goto(APP, { waitUntil: "networkidle", timeout: 90000 }); await p.waitForTimeout(2500); return p; };

const ctx0 = await b.newContext({ viewport: { width: 1400, height: 1000 } });
const p0 = await apri(ctx0);
await p0.click("button:has-text('Schede')"); await p0.waitForTimeout(800);
const base = await p0.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
await ctx0.close();

const it = (gg) => { const d = new Date(); d.setDate(d.getDate() - gg); return d.toLocaleDateString("it-IT"); };
const iso = (gg) => { const d = new Date(); d.setDate(d.getDate() - gg); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const tpl = base.clienti[0];
const mk = (id, nome, cognome, tel, obiettivo, checkin) => ({ ...tpl, id, anag: { ...tpl.anag, nome, cognome, telefono: tel }, cover: { ...tpl.cover, scadenza: it(-40) }, nutri: { ...tpl.nutri, obiettivo }, invii: [{ data: iso(1), settimana: 1, serie: 5 }], checkin });
const ci = (gg, peso, vita, sonno, energia, piano) => ({ id: "k" + gg + peso, data: iso(gg), peso, vita, fianchi: "", braccio: "", coscia: "", sonno, energia, piano, note: "", foto: [], fonte: "coach" });
base.clienti = [
  mk("c1", "Mario", "Rossi", "3331234567", "definizione", [ci(15, "84", "95", "4", "4", "4"), ci(8, "83,2", "94", "4", "4", "4"), ci(2, "83,9", "94,5", "3", "2", "3")]),
  mk("c2", "Anna", "Bianchi", "3337654321", "ricomposizione", [ci(3, "61", "70", "4", "4", "5")]),
  mk("c3", "Luca", "Verdi", "", "massa", [ci(12, "75", "82", "4", "4", "4")]),
  mk("c4", "Sara", "Neri", "3330001112", "mantenimento", []),
];
delete base.clienti[3].checkin; // come nei backup vecchi: il campo non esiste
base.schedeSalvate = base.clienti.map((c, i) => ({ id: "p" + i, nome: "Prog " + i, data: it(20), clienteId: c.id, atleta: c.anag.cognome, schede: base.schede }));
base.tab = "dashboard";

const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 } });
await ctx.addInitScript((s) => { if (!sessionStorage.getItem("seed")) { localStorage.setItem("jpt_dc_v1", s); sessionStorage.setItem("seed", "1"); } }, JSON.stringify(base));
const p = await apri(ctx);
await p.click("button:has-text('Dashboard')"); await p.waitForTimeout(800);
const card = () => p.locator("div:has(> div > div > div:text('📋 Check-in settimanale'))").first();
let t = await card().innerText();
esito("card check-in in Dashboard", t.includes("Check-in settimanale"));
esito("Rossi peggiora (energia, peso in definizione)", t.includes("Rossi Mario") && /energia bassa/.test(t) && /peso in salita/.test(t), t.replace(/\n/g, " | ").slice(0, 300));
esito("Verdi in ritardo (12 gg)", t.includes("Verdi Luca") && t.includes("12 gg"));
esito("Neri senza check-in (backup vecchio)", t.includes("Neri Sara") && t.includes("mai"));
esito("Bianchi in regola non in lista", !t.includes("Bianchi Anna"));
esito("Rossi è il primo della lista", t.indexOf("Rossi Mario") < t.indexOf("Verdi Luca"));
esito("link WhatsApp «Chiedi»", (await card().locator("a[href^='https://wa.me/39333123']").count()) === 1);
const body = await p.locator("body").innerText();
esito("KPI check-in", /CHECK-IN\s*3/i.test(body));
if (FOTO) await card().screenshot({ path: FOTO + "dash-checkin.png" });
await card().locator("button:has-text('14 gg')").click(); await p.waitForTimeout(400);
t = await card().innerText();
esito("soglia 14 gg toglie Verdi", !t.includes("Verdi Luca") && t.includes("Rossi Mario"));
await card().locator("button:has-text('7 gg')").click(); await p.waitForTimeout(400);

// apri il check-in di Verdi
await card().locator("button[data-id='c3']:has-text('📋 Check-in')").click(); await p.waitForTimeout(900);
const box = p.locator("#jpt-checkin");
esito("si apre la scheda Atleta sul check-in", await box.isVisible());
t = await box.innerText();
esito("stato ultimo check-in", /Ultimo check-in il .* 12 giorni fa/.test(t), t.slice(0,300).replace(/\n/g," | "));
const inp = (k) => box.locator(`input[data-k='${k}']`);
await inp("peso").fill("76,1"); await inp("vita").fill("82,5");
await box.locator("button[data-k='sonno'][data-n='4']").click();
await box.locator("button[data-k='energia'][data-n='5']").click();
await inp("vita").press("Enter"); await p.waitForTimeout(700);
let st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
let L = st.clienti.find(c => c.id === "c3").checkin;
esito("Invio salva il check-in", L.length === 2 && L[1].peso === "76,1" && L[1].sonno === "4" && L[1].energia === "5" && L[1].data === iso(0), JSON.stringify(L[1]));
esito("peso attuale aggiornato", st.clienti.find(c => c.id === "c3").antro.pesoAttuale === "76,1");
esito("campi svuotati dopo il salvataggio", (await inp("peso").inputValue()) === "");
t = await box.innerText();
esito("grafici presenti", t.includes("PESO") && (await box.locator("svg polyline").count()) >= 2);

// incolla risposta WhatsApp
await box.locator("button:has-text('Incolla risposta')").click(); await p.waitForTimeout(500);
const ta = box.locator("textarea");
esito("si apre il campo per incollare", (await ta.count()) === 1);
await ta.fill("Peso: 75,8 kg\nVita: 82\nFianchi: 96\nSonno (1-5): 2\nEnergia (1-5): 8/10\nPiano rispettato (1-5): 5\nNote: settimana pesante al lavoro");
await box.locator("button:has-text('Leggi valori')").click(); await p.waitForTimeout(500);
esito("valori letti nei campi", (await inp("peso").inputValue()) === "75,8" && (await inp("fianchi").inputValue()) === "96" && (await inp("note").inputValue()).includes("pesante"));
esito("8/10 diventa 4/5", (await box.locator("button[data-k='energia'][data-n='4']").getAttribute("style")).replace(/\s/g, "").match(/background:(#27ae60|rgb\(39,174,96\))/) != null);
await box.locator("button:has-text('Salva check-in')").click(); await p.waitForTimeout(700);
st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
L = st.clienti.find(c => c.id === "c3").checkin;
esito("stesso giorno: unito al check-in di oggi", L.length === 2 && L[1].peso === "75,8" && L[1].fianchi === "96" && L[1].sonno === "2", JSON.stringify(L[1]));
t = await box.innerText();
esito("avviso sonno scarso nella scheda", t.includes("sonno scarso"));

// modifica e elimina
await box.locator("button[title='Modifica']").first().click(); await p.waitForTimeout(500);
esito("✎ carica la riga nel modulo", (await inp("peso").inputValue()) === "75,8" && (await box.locator("button:has-text('Aggiorna check-in')").count()) === 1);
await inp("peso").fill("75,6"); await inp("peso").press("Enter"); await p.waitForTimeout(600);
st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
L = st.clienti.find(c => c.id === "c3").checkin;
esito("aggiornato senza duplicare", L.length === 2 && L[1].peso === "75,6");
await box.locator("button[title='Elimina']").first().click(); await p.waitForTimeout(600);
st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
esito("elimina", st.clienti.find(c => c.id === "c3").checkin.length === 1);

// foto
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAAEklEQVR4nGP4z8CAB+GTG8HSALfKY52fTcuYAAAAAElFTkSuQmCC", "base64");
await box.locator("input[type=file]").setInputFiles({ name: "f.png", mimeType: "image/png", buffer: png }); await p.waitForTimeout(1500);
await inp("peso").fill("76"); await inp("peso").press("Enter"); await p.waitForTimeout(800);
st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
L = st.clienti.find(c => c.id === "c3").checkin;
esito("foto collegata al check-in", L[L.length - 1].foto.length === 1 && !!st.checkMedia[L[L.length - 1].foto[0]]);
esito("miniatura nello storico", (await box.locator("a[href^='blob:']").count()) >= 1);
if (FOTO) { await box.screenshot({ path: FOTO + "atleta-checkin.png" }); }

// dopo il ricaricamento resta tutto
await p.reload({ waitUntil: "networkidle" }); await p.waitForTimeout(2500);
await p.click("button:has-text('Dashboard')"); await p.waitForTimeout(800);
t = await card().innerText();
esito("dopo il check-in Verdi esce dalla lista", !t.includes("Verdi Luca"));

esito("nessun errore JS", errs.length === 0, errs.join(" ; "));
await b.close();
console.log(falliti ? `\n✗ ${falliti} controlli falliti` : "\n✓ tutto ok");
process.exit(falliti ? 1 : 0);
