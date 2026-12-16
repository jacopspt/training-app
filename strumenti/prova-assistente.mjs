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
  es("panca", "Panca piana", "Petto", [sett(3, { kg: "60", rip: "8" }), sett(3, { kg: "62.5", rip: "8" }), sett(3, { kg: "65", rip: "8" }), sett(3, { kg: "67.5", rip: "8" })]),
  es("rema", "Rematore manubrio", "Schiena", [sett(3, { kg: "24", rip: "10" }), sett(3, { kg: "26", rip: "10" }), sett(3, { kg: "28", rip: "10" }), sett(3, { kg: "30", rip: "10" })]),
  es("press", "Leg press", "Gambe", [sett(3, { kg: "100", rip: "10" }), sett(3, { kg: "105", rip: "10" }), sett(3, { kg: "110", rip: "10" }), sett(2, { kg: "80", rip: "10" })]),
  es("squat", "Squat", "Gambe", [sett(3, { kg: "80", rip: "6" }), sett(3, { kg: "82.5", rip: "6" }), sett(3, { kg: "85", rip: "6" }), sett(3, { kg: "87.5", rip: "6" })]),
  es("curl", "Curl manubri", "Bicipiti", [sett(3, { kg: "12", tipo: "range", ripMin: "10", ripMax: "12" }), sett(3, { kg: "14", tipo: "range", ripMin: "10", ripMax: "12" }), sett(3, { kg: "14", tipo: "range", ripMin: "10", ripMax: "12" }), sett(3, { kg: "16", tipo: "range", ripMin: "10", ripMax: "12" })]),
  es("lento", "Lento avanti", "Spalle", [sett(3, { kg: "30", rip: "8" }), sett(3, { kg: "30", rip: "8" }), sett(3, { kg: "30", rip: "8" }), sett(3, { kg: "30", rip: "8" })]),
  es("hip", "Hip thrust", "Glutei", [sett(3, { kg: "60", rip: "10" }), sett(3, { kg: "65", rip: "10" }), sett(3, { kg: "70", rip: "10" }), sett(3, { kg: "75", rip: "10" })]),
  es("pulley", "Pulley", "Schiena", [sett(3, { kg: "40", rip: "10" }), sett(3, { kg: "42.5", rip: "10" }), sett(3, { kg: "45", rip: "10" }), sett(3, { kg: "47.5", rip: "10" })]),
  es("legcurl", "Leg curl", "Gambe", [sett(3, { kg: "35", rip: "10" }), sett(3, { kg: "35", rip: "10" }), sett(3, { kg: "35", rip: "10" }), sett(3, { kg: "35", rip: "10" })]),
] };
const L = (esId, i, kg, rip, rpe) => ({ esId, serieIdx: i, kg, rip, rpe });
base.schede = [sc]; base.activeId = "A";
base.logs = { A: { 0: [
  L("panca", 0, "60", "8", "7"), L("panca", 1, "60", "8", "7"), L("panca", 2, "60", "8", "7.5"),
  L("rema", 0, "24", "10", "8"), L("rema", 1, "24", "10", "8.5"), L("rema", 2, "24", "9", "9"),
  L("press", 0, "100", "10", "5"), L("press", 1, "100", "10", "5.5"), L("press", 2, "100", "10", "6"),
  L("squat", 0, "80", "6", "8"), L("squat", 1, "80", "5", "8.5"), L("squat", 2, "80", "4", "8.5"),
  L("hip", 0, "60", "10", "8.5"), L("hip", 1, "60", "10", "9"), L("hip", 2, "60", "10", "9.5"),
  L("pulley", 0, "40", "10", "7"), L("pulley", 1, "40", "10", "7"), L("pulley", 2, "40", "10", "10"),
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
esito("Panca: segue il piano (62,5)", (await card("Panca piana").innerText()).includes("Segui il tuo piano") && (await card("Panca piana").innerText()).includes("62.5kg · RPE 8 — niente da cambiare"));
esito("Rematore: rimanda l'aumento (24)", (await card("Rematore manubrio").innerText()).includes("Rimanda") && (await card("Rematore manubrio").innerText()).includes("Proposta: 3×10 @ 24kg"));
esito("Leg press: più del piano (110)", (await card("Leg press").innerText()).includes("Più del piano") && (await card("Leg press").innerText()).includes("Proposta: 3×10 @ 110kg"));
esito("Squat: alleggerisci a 76", (await card("Squat").innerText()).includes("Alleggerisci") && (await card("Squat").innerText()).includes("@ 76kg"));
esito("Curl: prima le rep (12)", (await card("Curl manubri").innerText()).includes("Prima le rep") && (await card("Curl manubri").innerText()).includes("@ 12kg"));
esito("Hip thrust: RPE medio 9 → ripeti, spuntato", (await card("Hip thrust").innerText()).includes("Ripeti la settimana") && (await card("Hip thrust").innerText()).includes("RPE medio delle 3 serie 9 su 8") && await card("Hip thrust").locator("input[type=checkbox]").isChecked());
esito("Pulley: una serie a 10 ma media 8 → segue il piano", (await card("Pulley").innerText()).includes("Segui il tuo piano"));
esito("Diario: RPE medio accanto all'esercizio", (await p.locator("body").innerText()).includes("RPE medio 9 🔥"));
esito("Leg curl: nessun dato", (await card("Leg curl").innerText()).includes("Nessun dato"));
esito("spalla suggerita dall'anamnesi", t.includes("Trovato nell’anamnesi") && t.includes("spalla"));
if (FOTO) await p.screenshot({ path: FOTO + "/1-proposte.png" });

// fastidio spalla lieve → proteggi; forte → sostituisci
await modal().locator("button:has-text('Spalla')").click(); await p.waitForTimeout(400);
esito("spalla lieve: Lento protetto", (await card("Lento avanti").innerText()).includes("Proteggi"));
esito("spalla lieve: 27 kg e RPE 7", (await card("Lento avanti").innerText()).includes("@ 27kg · RPE 7"));
esito("spalla lieve: Panca a 54 invece di 62,5", (await card("Panca piana").innerText()).includes("@ 54kg · RPE 7"));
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
esito("recupero scarso: Leg press rimanda e 2 serie", (await card("Leg press").innerText()).includes("Rimanda") && (await card("Leg press").innerText()).includes("Proposta: 2×10 @ 100kg"));
await modal().locator("button:has-text('Buono')").click(); await p.waitForTimeout(400);

// tolgo la spunta allo squat e applico
esito("suggerimenti dai numeri non spuntati", !(await card("Squat").locator("input[type=checkbox]").isChecked()) && (await card("Squat").innerText()).includes("solo un suggerimento"));
for (const n of ["Rematore manubrio", "Curl manubri"]) { await card(n).locator("input[type=checkbox]").check(); await p.waitForTimeout(200); }
await modal().locator("button:has-text('Copia messaggio')").click(); await p.waitForTimeout(500);
const msg = await p.evaluate(() => navigator.clipboard.readText());
esito("messaggio per il cliente", msg.startsWith("Ciao Mario!") && msg.includes("settimana 2") && !msg.includes("Squat"), msg.split("\n")[1]);
await modal().locator("button:has-text('Applica')").click(); await p.waitForTimeout(900);
let st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
let A = st.schede[0];
const ex = (id) => A.esercizi.find(e => e.id === id);
esito("Hip thrust W2 = 60, W3 slitta a 65", ex("hip").settimane[1].serie[0].kg === "60" && ex("hip").settimane[2].serie[0].kg === "65");
esito("Squat non toccato", ex("squat").settimane[1].serie[0].kg === "82.5");
esito("Rematore W2 = 24", ex("rema").settimane[1].serie.every(s => s.kg === "24"));
esito("Lento → Facepull, nota", ex("lento").nome === "Facepull" && ex("lento").note.includes("al posto di Lento avanti"));
esito("Facepull W2–W4 senza kg, RPE 6", [1, 2, 3].every(i => ex("lento").settimane[i].serie.every(s => s.kg === "" && s.rpe === "6")));
esito("Curl W2 = 12", ex("curl").settimane[1].serie[0].kg === "12");
esito("W1 non toccata", ex("panca").settimane[0].serie[0].kg === "60" && ex("lento").settimane[0].serie[0].kg === "30");
esito("fastidi salvati sull'atleta", st.clienti[0].fastidi && st.clienti[0].fastidi.spalla === "forte");
// undo dal toast
await p.locator("button:has-text('↩ Ripristina')").first().click();
await p.waitForTimeout(800);
st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1"))); A = st.schede[0];
esito("annulla rimette tutto", ex("lento").nome === "Lento avanti");

// progressione senza dolore + spostamento delle settimane dopo
await p.click("button:has-text('🧭 Assistente Over 40')"); await p.waitForTimeout(500);
await modal().locator("button:has-text('Spalla')").click(); await p.waitForTimeout(300); // forte → tolto
for (const n of ["Rematore manubrio", "Leg press", "Squat"]) { await card(n).locator("input[type=checkbox]").check(); await p.waitForTimeout(200); }
await modal().locator("button:has-text('Applica')").click(); await p.waitForTimeout(900);
st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1"))); A = st.schede[0];
esito("Panca resta il tuo piano", ex("panca").settimane[1].serie.every(s => s.kg === "62.5") && ex("panca").settimane[2].serie[0].kg === "65");
esito("Leg press W2 110, W3 115, scarico W4 85", ex("press").settimane[1].serie[0].kg === "110" && ex("press").settimane[2].serie[0].kg === "115" && ex("press").settimane[3].serie[0].kg === "85");
esito("Squat W2 = 76 e W3 = 78.5", ex("squat").settimane[1].serie[0].kg === "76" && ex("squat").settimane[2].serie[0].kg === "78.5");
esito("Rematore W2 = 24, W3 = 26", ex("rema").settimane[1].serie[0].kg === "24" && ex("rema").settimane[2].serie[0].kg === "26");

// le tue segnalazioni nel Diario comandano: W2 → proposta per W3
await p.click("button:has-text('W2')"); await p.waitForTimeout(500);
const blocco = (nome) => p.locator("div[style*='overflow: hidden']").filter({ has: p.locator(`span:text-is('${nome}')`) }).first();
await blocco("Panca piana").locator("button:has-text('RPE alto')").click(); await p.waitForTimeout(300);
await blocco("Squat").locator("button:has-text('Carico troppo alto')").click(); await p.waitForTimeout(300);
await blocco("Leg press").locator("input[placeholder^='Nota']").fill("ha dormito male, molto stanco"); await p.waitForTimeout(300);
await blocco("Lento avanti").locator("button:has-text('Dolore')").click(); await p.waitForTimeout(300);
await blocco("Lento avanti").locator("select").selectOption("8"); await p.waitForTimeout(300);
await blocco("Hip thrust").locator("input[placeholder^='Es. gomiti']").fill("spingi coi talloni, pausa in alto"); await p.waitForTimeout(300);
if (FOTO) await p.screenshot({ path: FOTO + "/4-diario.png" });
await p.click("button:has-text('W3')"); await p.waitForTimeout(500);
esito("tips riportati in W3", (await blocco("Hip thrust").innerText()).includes("↪ W2 spingi coi talloni, pausa in alto"));
await p.click("button:has-text('W2')"); await p.waitForTimeout(500);
await p.click("button:has-text('🧭 Assistente Over 40')"); await p.waitForTimeout(600);
t = await modal().innerText();
esito("apre W2 → W3", t.includes("carichi di W2 → proposta per W3"), t.slice(0,160).replace(/\n/g," | "));
esito("Panca: ripeti, spuntato", (await card("Panca piana").innerText()).includes("Ripeti la settimana") && await card("Panca piana").locator("input[type=checkbox]").isChecked());
esito("Squat: abbassa 10% (76 → 68.5)", (await card("Squat").innerText()).includes("Abbassa") && (await card("Squat").innerText()).includes("@ 68.5kg"));
await card("Squat").locator("button:has-text('−20%')").click(); await p.waitForTimeout(300);
esito("Squat −20% → 61", (await card("Squat").innerText()).includes("@ 61kg"));
esito("Lento: dolore 8 → salta W3", (await card("Lento avanti").innerText()).includes("Salta la settimana") && (await card("Lento avanti").innerText()).includes("Dolore 8/10"));
await card("Lento avanti").locator("button:has-text('Ripeti W2')").click(); await p.waitForTimeout(300);
esito("Lento: a scelta ripeti", (await card("Lento avanti").innerText()).includes("Ripeti la settimana"));
await card("Lento avanti").locator("button:has-text('Salta W3')").click(); await p.waitForTimeout(300);
esito("Leg press: dalla nota → ripeti", (await card("Leg press").innerText()).includes("Ripeti") && (await card("Leg press").innerText()).includes("Recupero non ottimale"));
if (FOTO) await p.screenshot({ path: FOTO + "/5-segnalazioni.png" });
await modal().locator("button:has-text('Applica')").click(); await p.waitForTimeout(900);
st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1"))); A = st.schede[0];
esito("Panca W3 = 62.5 e slitta (W4 = 65)", ex("panca").settimane[2].serie[0].kg === "62.5" && ex("panca").settimane[3].serie[0].kg === "65");
esito("Squat W3 = 61, W4 riparte da lì (63.5)", ex("squat").settimane[2].serie[0].kg === "61" && ex("squat").settimane[3].serie[0].kg === "63.5", ex("squat").settimane[3].serie[0].kg);
esito("Lento: W3 vuota, W4 = W2", ex("lento").settimane[2].serie.length === 0 && ex("lento").settimane[3].serie[0].kg === ex("lento").settimane[1].serie[0].kg);
for (const sez of ["Schede", "Diario", "Volume", "Dashboard", "Atleta"]) { await p.click(`button:has-text('${sez}')`); await p.waitForTimeout(500); }
await p.click("button:has-text('Schede')"); await p.waitForTimeout(300);
for (const wk of ["W3", "Tutte"]) { const bt = p.locator(`button:text-is('${wk}')`).first(); if (await bt.count()) { await bt.click(); await p.waitForTimeout(400); } }
const dl = p.waitForEvent("download", { timeout: 10000 }).catch(() => null);
await p.click("button:has-text('📤 Cliente')"); const scar = await dl;
if (scar) { await scar.saveAs("/tmp/prova-cliente.html"); const cp = await ctx.newPage(); const ce = []; cp.on("pageerror", e => ce.push(e.message)); await cp.goto("file:///tmp/prova-cliente.html"); await cp.waitForTimeout(1500);
  for (const lab of ["W3", "Sett. 3", "3"]) { const bt = cp.locator(`button:text-is('${lab}')`).first(); if (await bt.count()) { await bt.click(); await cp.waitForTimeout(400); break; } }
  const txtC = await cp.locator("body").innerText();
  esito("scheda cliente con settimana saltata si apre", ce.length === 0, ce.join(" | "));
  if (txtC.includes("Riposo questa settimana")) console.log("  (vista W3: riposo mostrato)");
  esito("tips nella scheda del cliente (W3)", txtC.includes("Tip W2: spingi coi talloni, pausa in alto")); await cp.close(); }
else esito("scheda cliente scaricata", false);
esito("i tips non fanno scattare regole", !(st.segnal.A[1].hip.tags||[]).length);
esito("segnalazioni salvate", st.segnal && st.segnal.A && st.segnal.A[1] && st.segnal.A[1].panca.tags[0] === "rpe");
if (FOTO) { await p.click("button:has-text('Schede')"); await p.waitForTimeout(600); await p.screenshot({ path: FOTO + "/3-schede.png" }); }

console.log(errs.length ? "\n✗ errori JS:\n  " + errs.join("\n  ") : "\nnessun errore JS");
await b.close();
console.log(falliti ? "\n✗ " + falliti + " controlli falliti" : "\n✓ tutto ok");
process.exit(errs.length || falliti ? 1 : 0);
