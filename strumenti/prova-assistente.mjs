import { createRequire } from "module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); }
catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright/index.js")); }

// Controlla l'assistente progressione Over 40 (🧭 nel Diario).
// Uso:  node strumenti/prova-assistente.mjs   (FOTO=cartella per salvare le schermate)

const APP = "file:///home/user/training-app/JacopsPT.html";
const FOTO = process.env.FOTO;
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

let n = 0; const sid = () => "s" + (++n);
const serie = (o) => ({ id: sid(), rec: "90s", rpe: "8", tut: "", tipo: "fisso", kg: "", pct: "", rm: "", caricoMode: "kg", usePct: false, rip: "", ripMin: "", ripMax: "", minuti: "", secondi: "", ...o });
const sett = (k, o) => ({ serie: Array.from({ length: k }, () => serie(o)) });
const es = (id, nome, gruppo, weeks) => ({ id, nome, gruppo, note: "", commento: "", video: "", oneRM: "", oneRMauto: false, superset: "—", collapsed: false, settimane: weeks });
const sc = { id: "A", nome: "Scheda A", nW: 4, cardio: [], esercizi: [
  es("panca", "Panca piana", "Petto", [sett(3, { kg: "60", rip: "8" }), sett(3, { kg: "60", rip: "8" }), sett(3, { kg: "62.5", rip: "8" }), sett(3, { kg: "65", rip: "8" })]),
  es("squat", "Squat", "Gambe", [sett(3, { kg: "80", rip: "6" }), sett(3, { kg: "82.5", rip: "6" }), sett(3, { kg: "85", rip: "6" }), sett(3, { kg: "87.5", rip: "6" })]),
  es("curl", "Curl manubri", "Bicipiti", [sett(3, { kg: "12", tipo: "range", ripMin: "10", ripMax: "12" }), sett(3, { kg: "12", tipo: "range", ripMin: "10", ripMax: "12" }), sett(3, { kg: "12", tipo: "range", ripMin: "10", ripMax: "12" }), sett(3, { kg: "12", tipo: "range", ripMin: "10", ripMax: "12" })]),
  es("lento", "Lento avanti", "Spalle", [sett(3, { kg: "30", rip: "8" }), sett(3, { kg: "30", rip: "8" }), sett(3, { kg: "30", rip: "8" }), sett(3, { kg: "30", rip: "8" })]),
  es("legcurl", "Leg curl", "Gambe", [sett(3, { kg: "35", rip: "10" }), sett(3, { kg: "35", rip: "10" }), sett(3, { kg: "35", rip: "10" }), sett(3, { kg: "35", rip: "10" })]),
] };
const L = (esId, i, kg, rip, rpe) => ({ esId, serieIdx: i, kg, rip, rpe });
base.schede = [sc]; base.activeId = "A";
base.logs = { A: { 0: [
  L("panca", 0, "60", "8", "7"), L("panca", 1, "60", "8", "7"), L("panca", 2, "60", "8", "7.5"),
  L("squat", 0, "80", "6", "9"), L("squat", 1, "80", "5", "9.5"), L("squat", 2, "80", "4", "10"),
  L("curl", 0, "12", "12", "8"), L("curl", 1, "12", "11", "8"), L("curl", 2, "12", "10", "8.5"),
  L("lento", 0, "30", "8", "8"), L("lento", 1, "30", "8", "8"), L("lento", 2, "30", "8", "8"),
] } };
base.clienti[0] = { ...base.clienti[0], anag: { ...base.clienti[0].anag, nome: "Mario", cognome: "Rossi" }, problemi: "Dolore alla spalla destra da 2 anni" };
base.tab = "diario"; base.settimana = 0;

const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 } });
await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
await ctx.addInitScript((s) => { if (!sessionStorage.getItem("seed")) { localStorage.setItem("jpt_dc_v1", s); sessionStorage.setItem("seed", "1"); } }, JSON.stringify(base));
const p = await apri(ctx);
await p.click("button:has-text('Diario')"); await p.waitForTimeout(600);
await p.click("button:has-text('🧭 Assistente Over 40')"); await p.waitForTimeout(600);
const modal = () => p.locator("div:has(> div > div > div:text-matches('ASSISTENTE PROGRESSIONE'))").first();
const card = (nome) => p.locator("div[data-ascard]").filter({ has: p.locator(`span:text-is('${nome}')`) }).first();
let t = await modal().innerText();
esito("si apre su W1 → W2", t.includes("carichi di W1 → proposta per W2"));
esito("Panca: aumenta", (await card("Panca piana").innerText()).includes("Aumenta"));
esito("Panca: proposta 62,5", (await card("Panca piana").innerText()).includes("@ 62.5kg"));
esito("Squat: alleggerisci a 76", (await card("Squat").innerText()).includes("Alleggerisci") && (await card("Squat").innerText()).includes("@ 76kg"));
esito("Curl: progressione doppia", (await card("Curl manubri").innerText()).includes("più rep"));
esito("Leg curl: nessun dato", (await card("Leg curl").innerText()).includes("Nessun dato"));
esito("spalla suggerita dall'anamnesi", t.includes("Trovato nell’anamnesi") && t.includes("spalla"));
if (FOTO) await p.screenshot({ path: FOTO + "/1-proposte.png" });

// fastidio spalla lieve → proteggi; forte → sostituisci
await modal().locator("button:has-text('Spalla')").click(); await p.waitForTimeout(400);
esito("spalla lieve: Lento protetto", (await card("Lento avanti").innerText()).includes("Proteggi"));
esito("spalla lieve: 27 kg e RPE 7", (await card("Lento avanti").innerText()).includes("@ 27kg · RPE 7"));
await modal().locator("button:has-text('Spalla')").click(); await p.waitForTimeout(400);
esito("spalla forte: Lento sostituito", (await card("Lento avanti").innerText()).includes("Sostituisci"));
esito("spalla forte: anche la Panca", (await card("Panca piana").innerText()).includes("Sostituisci"));
if (FOTO) await p.screenshot({ path: FOTO + "/2-spalla.png", fullPage: true });
await card("Lento avanti").locator("select").selectOption("Facepull");
await modal().locator("button:has-text('Spalla')").click(); await p.waitForTimeout(300); // tolto
await modal().locator("button:has-text('Spalla')").click(); await p.waitForTimeout(300); // lieve
await modal().locator("button:has-text('Spalla')").click(); await p.waitForTimeout(300); // forte
// recupero scarso: niente aumenti
await modal().locator("button:has-text('Scarso')").click(); await p.waitForTimeout(400);
esito("recupero scarso: Curl mantiene", (await card("Curl manubri").innerText()).includes("Mantieni"));
await modal().locator("button:has-text('Buono')").click(); await p.waitForTimeout(400);

// tolgo la spunta allo squat e applico
await card("Squat").locator("input[type=checkbox]").uncheck(); await p.waitForTimeout(300);
await modal().locator("button:has-text('Copia messaggio')").click(); await p.waitForTimeout(500);
const msg = await p.evaluate(() => navigator.clipboard.readText());
esito("messaggio per il cliente", msg.startsWith("Ciao Mario!") && msg.includes("settimana 2") && !msg.includes("Squat"), msg.split("\n")[1]);
await modal().locator("button:has-text('Applica')").click(); await p.waitForTimeout(900);
let st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
let A = st.schede[0];
const ex = (id) => A.esercizi.find(e => e.id === id);
esito("Squat non toccato", ex("squat").settimane[1].serie[0].kg === "82.5");
esito("Lento → Facepull, nota", ex("lento").nome === "Facepull" && ex("lento").note.includes("al posto di Lento avanti"));
esito("Facepull W2–W4 senza kg, RPE 6", [1, 2, 3].every(i => ex("lento").settimane[i].serie.every(s => s.kg === "" && s.rpe === "6")));
esito("Curl W2 invariato", ex("curl").settimane[1].serie[0].kg === "12");
esito("W1 non toccata", ex("panca").settimane[0].serie[0].kg === "60" && ex("lento").settimane[0].serie[0].kg === "30");
esito("fastidi salvati sull'atleta", st.clienti[0].fastidi && st.clienti[0].fastidi.spalla === "forte");
// undo dal toast
await p.locator("div[style*='position:fixed'] button:has-text('Annulla'), div[style*='position:fixed'] button:has-text('↩')").first().click().catch(() => {});
await p.waitForTimeout(800);
st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1"))); A = st.schede[0];
esito("annulla rimette tutto", ex("lento").nome === "Lento avanti");

// progressione senza dolore + spostamento delle settimane dopo
await p.click("button:has-text('🧭 Assistente Over 40')"); await p.waitForTimeout(500);
await modal().locator("button:has-text('Spalla')").click(); await p.waitForTimeout(300); // forte → tolto
await modal().locator("button:has-text('Applica')").click(); await p.waitForTimeout(900);
st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1"))); A = st.schede[0];
esito("Panca W2 = 62.5", ex("panca").settimane[1].serie.every(s => s.kg === "62.5"));
esito("Panca W3/W4 spostate di +2,5", ex("panca").settimane[2].serie[0].kg === "65" && ex("panca").settimane[3].serie[0].kg === "67.5");
esito("Squat W2 = 76 e W3 = 78.5", ex("squat").settimane[1].serie[0].kg === "76" && ex("squat").settimane[2].serie[0].kg === "78.5");
if (FOTO) { await p.click("button:has-text('Schede')"); await p.waitForTimeout(600); await p.screenshot({ path: FOTO + "/3-schede.png" }); }

console.log(errs.length ? "\n✗ errori JS:\n  " + errs.join("\n  ") : "\nnessun errore JS");
await b.close();
console.log(falliti ? "\n✗ " + falliti + " controlli falliti" : "\n✓ tutto ok");
process.exit(errs.length || falliti ? 1 : 0);
