import { createRequire } from "module";
import fs from "fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); }
catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright/index.js")); }

// Controlla il report prima e dopo (scheda Atleta > «Report prima e dopo»).
// Uso:  node strumenti/prova-report.mjs        USCITA=/percorso/ salva PDF e schermate
//       IMG=/percorso/ usa front_a.jpg, front_b.jpg, back_a.jpg… al posto dei riquadri colorati

const APP = "file:///home/user/training-app/JacopsPT.html";
const USCITA = process.env.USCITA || "", IMG = process.env.IMG || "";
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
let ko = 0; const errs = [];
const esito = (n, ok, x) => { if (!ok) ko++; console.log((ok ? "✓ " : "✗ ") + n + (x ? " — " + x : "")); };
const apri = async (ctx) => { const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message.slice(0, 180))); p.on("dialog", d => d.accept()); await p.goto(APP, { waitUntil: "networkidle", timeout: 90000 }); await p.waitForTimeout(2500); return p; };

const ctx0 = await b.newContext(); const p0 = await apri(ctx0);
await p0.click("button:has-text('Schede')"); await p0.waitForTimeout(800);
const base = await p0.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1"))); await ctx0.close();
const tpl = base.clienti[0], copia = (x) => JSON.parse(JSON.stringify(x));
const mk = (id, nome, cognome) => { const c = copia(tpl); delete c.report; return Object.assign(c, { id, anag: { ...c.anag, nome, cognome } }); };
const metti = (L, o) => L.forEach(r => { if (o[r.nome]) [r.inizio, r.fine] = o[r.nome]; });

// c1: tutto compilato
const c1 = mk("c1", "Marco", "Esempio");
Object.assign(c1.anag, { sesso: "M", dataNascita: "15/03/1978", telefono: "3330001111" }); c1.antro.altezza = "178"; c1.antro.pesoAttuale = "82,9";
Object.assign(c1.cover, { dataInizio: "14/09/2026", programma: "Ricomposizione autunno", coach: "Jacops" }); c1.nutri.obiettivo = "ricomposizione"; c1.plicoFormula = "jp7";
metti(c1.pliche, { Sovrailliaca: ["24", "15"], Addominale: ["31", "20"], Ascellare: ["19", "13"], Sottoscapolare: ["22", "16"], Pettorale: ["17", "11"], Coscia: ["21", "15"], Tricipite: ["14", "10"], Bicipite: ["8", "6"] });
metti(c1.circonf, { Vita: ["98", "90"], Fianchi: ["104", "100"], "Gamba Media": ["57", "58"], Polpaccio: ["38", "38,5"], "Braccio (contr.)": ["36", "37,5"], "Braccio (ril.)": ["33", "34"], Torace: ["106", "107"], Collo: ["41", "39,5"] });
const pesi = [88.4, 88.0, 87.1, 86.9, 86.2, 85.9, 85.1, 85.3, 84.6, 84.1, 84.2, 83.6, 83.1, 82.9];
const g = (i) => { const d = new Date(2026, 8, 14 + 7 * i); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
c1.checkin = pesi.map((p, i) => ({ id: "k" + i, data: g(i), peso: String(p).replace(".", ","), vita: "", fianchi: "", braccio: "", coscia: "", sonno: String([3, 3, 2, 3, 3, 4, 3, 4, 4, 4, 3, 4, 5, 4][i]), energia: String([2, 3, 3, 3, 3, 4, 4, 3, 4, 4, 4, 5, 4, 5][i]), piano: String([4, 4, 3, 4, 5, 4, 4, 3, 4, 5, 5, 4, 5, 5][i]), note: "", foto: [] }));
c1.report = { commento: "Marco, in tredici settimane non hai saltato una seduta. Il risultato più importante per me è la forza salita mentre il peso scendeva: vuol dire che hai perso grasso e tenuto il muscolo.\n\nAnche il sonno è migliorato, e si vede dall’energia in allenamento.", prossimo: "Fase di mantenimento di quattro settimane, poi un nuovo blocco di forza. Obiettivo: 100 kg di squat e vita sotto gli 88 cm." };
const mx = (es, L) => L.map(([w, kg, rip, tipo], i) => { const rm = tipo === "diretto" ? kg : kg / (1.0278 - 0.0278 * rip); return { id: es + i, data: g(w), es, gruppo: "", tipo, kg, rip: tipo === "diretto" ? 1 : rip, rm: Math.round(rm * 10) / 10 }; });
const I = "indiretto", Di = "diretto";
const maxC1 = [...mx("Squat", [[0, 70, 5, I], [4, 75, 5, I], [9, 80, 4, I], [13, 95, 1, Di]]), ...mx("Panca piana", [[0, 60, 5, I], [4, 62.5, 5, I], [9, 67.5, 4, I], [13, 76, 1, Di]]), ...mx("Stacco rumeno", [[0, 80, 6, I], [6, 90, 5, I], [13, 97.5, 5, I]]), ...mx("Lat machine", [[0, 55, 8, I], [13, 65, 8, I]]), ...mx("Military press", [[0, 35, 6, I], [13, 40, 6, I]])];
// c2: solo due check-in con il peso. c3: niente. c4: vecchio backup, massa, peso che sale
const c2 = mk("c2", "Anna", "Pochi Dati"); c2.checkin = [{ id: "a", data: g(0), peso: "61", foto: [] }, { id: "b", data: g(6), peso: "60,2", foto: [] }];
const c3 = mk("c3", "Sara", "Vuota"); c3.checkin = [];
const c4 = mk("c4", "Luca <b>", "Massa"); c4.nutri.obiettivo = "massa"; c4.anag.sesso = "M"; delete c4.checkin; c4.storico = [{ id: "1", data: "01/10/2026", peso: "70", bf: "14", note: "" }, { id: "2", data: "10/12/2026", peso: "73", bf: "14,5", note: "" }];
c4.testInizio = { data: "02/10/2026", righe: c4.testInizio.righe.map((r, i) => i ? r : { ...r, es: "Panca piana", carico: "80", rip: "5" }) }; c4.testFine = { data: "10/12/2026", righe: c4.testFine.righe.map((r, i) => i ? r : { ...r, es: "Panca piana", carico: "100", rip: "1" }) };
base.clienti = [c1, c2, c3, c4]; base.clienteId = "c1"; base.tab = "atleta"; base.maxTests = { c1: maxC1 };
const sc = base.schede[0]; sc.esercizi[0].nome = "Rematore"; const ese = sc.esercizi[0].id; base.logs = { [sc.id]: { 0: [{ esId: ese, serieIdx: 0, kg: "50", rip: "8", rpe: "7" }, { esId: ese, serieIdx: 1, kg: "50", rip: "6", rpe: "" }], 3: [{ esId: ese, serieIdx: 0, kg: "57,5", rip: "8", rpe: "8" }] } };
base.schedeSalvate = [{ id: "s1", nome: "Prog", data: "14/09/2026", clienteId: "c2", atleta: "Pochi Dati Anna", schede: copia(base.schede) }]; // il programma aperto è di Anna, non di Marco
base.checks = { c1: [{ n: 0, data: "14/09/2026" }, { n: 1, data: "26/10/2026" }, { n: 2, data: "14/12/2026" }] }; base.checkMedia = {};
const pose = ["front", "back", "latdx", "latsx"]; const file = {};
[0, 2].forEach(n => pose.forEach(s => { const k = "c1|" + n + "|" + s; base.checkMedia[k] = { t: "img" }; file[k] = IMG ? fs.readFileSync(IMG + s + (n ? "_b" : "_a") + ".jpg").toString("base64") : ""; }));

const ctx = await b.newContext({ viewport: { width: 1440, height: 940 }, deviceScaleFactor: USCITA ? 2 : 1 });
await ctx.addInitScript((s) => { if (!sessionStorage.getItem("seed")) { localStorage.setItem("jpt_dc_v1", s); sessionStorage.setItem("seed", "1"); } }, JSON.stringify(base));
const pagina = await ctx.newPage(); await pagina.goto(APP); await pagina.waitForTimeout(1500);
await pagina.evaluate(async (file) => { const db = await new Promise((ok, no) => { const r = indexedDB.open("jpt_media", 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains("media")) r.result.createObjectStore("media"); }; r.onsuccess = () => ok(r.result); r.onerror = no; });
  for (const k of Object.keys(file)) { let bl; if (file[k]) { const u = Uint8Array.from(atob(file[k]), c => c.charCodeAt(0)); bl = new Blob([u], { type: "image/jpeg" }); } else { const c = document.createElement("canvas"); c.width = 300; c.height = 500; const x = c.getContext("2d"); x.fillStyle = k.includes("|0|") ? "#889" : "#9a8"; x.fillRect(0, 0, 300, 500); bl = await new Promise(r => c.toBlob(r, "image/jpeg")); }
    await new Promise((ok, no) => { const t = db.transaction("media", "readwrite"); t.objectStore("media").put(bl, k); t.oncomplete = ok; t.onerror = no; }); } }, file);
await pagina.close();
const p = await apri(ctx); p.setDefaultTimeout(8000);
const vaiA = async (id) => { const x = p.locator("#jpt-report button:has-text('Chiudi')"); if (await x.count()) await x.click(); await p.click("button:has-text('Atleta')"); await p.waitForTimeout(400); await p.locator("select").first().selectOption(id); await p.waitForTimeout(400); await p.click("button:has-text('Report prima e dopo')"); await p.waitForTimeout(1200); };
const fr = () => p.frameLocator("#jpt-report-frame"); const testo = async () => (await fr().locator("body").innerText()).replace(/\s+/g, " ");
const pagine = () => fr().locator(".pg").count(); const lunghe = () => fr().locator("body").evaluate(q => Array.from(q.querySelectorAll(".pg")).filter(x => x.scrollHeight > x.clientHeight + 2).length);
const larghe = () => fr().locator("body").evaluate(q => Array.from(q.querySelectorAll(".pg *")).filter(x => !x.closest(".ph") && !x.closest("svg") && x.getBoundingClientRect().right > x.closest(".pg").getBoundingClientRect().right - 20).length);

await vaiA("c1"); let t = await testo();
esito("report completo: 6 pagine", await pagine() === 6, String(await pagine()));
esito("nessuna pagina trabocca", await lunghe() === 0 && await larghe() === 0);
esito("8 foto caricate", await fr().locator(".ph img").count() === 8);
esito("peso 88,4 → 82,9", /passato da 88,4 a 82,9 kg \(−5,5 kg\)/.test(t), t.slice(0, 700));
const bf = (s, e) => 495 / (1.112 - 0.00043499 * s + 0.00000055 * s * s - 0.00028826 * e) - 450; const v = (x) => String(Math.round(x * 10) / 10).replace(".", ",");
const nA = 48; const bI = bf(148, nA), bF = bf(100, nA);
esito("massa grassa Jackson-Pollock", t.includes(`dal ${v(bI)}% al ${v(bF)}%`), v(bI) + " → " + v(bF));
esito("grasso in kg con il peso di inizio e di fine", t.includes((88.4 * bI / 100).toFixed(1).replace(".", ",") + " kg") && t.includes((82.9 * bF / 100).toFixed(1).replace(".", ",") + " kg"));
esito("massimale indiretto con Brzycki", t.includes(v(70 / (1.0278 - 0.139)) + " kg") && t.includes("test diretto"));
esito("i carichi di un altro cliente non entrano da soli", !t.includes("Rematore") && !(await p.locator("#jpt-report input[data-rp='diario']").isChecked()) && (await p.locator("#jpt-report").innerText()).includes("non risulta assegnato a questo cliente"));
esito("commento e obiettivi", t.includes("non hai saltato una seduta") && t.includes("100 kg di squat"));
esito("niente NaN o undefined", !/NaN|undefined|null/.test(t));
if (USCITA) { await p.screenshot({ path: USCITA + "schermata.png" }); const html = await fr().locator("html").evaluate(async (h) => { const d = h.ownerDocument; const b64 = async (u) => { const r = await (await fetch(u)).blob(); return new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(r); }); }; for (const i of d.querySelectorAll("img")) i.src = await b64(i.src); for (const s of d.querySelectorAll("style")) { let x = s.textContent; for (const u of new Set(x.match(/blob:[^"')]+/g) || [])) x = x.split(u).join(await b64(u)); s.textContent = x; } return h.outerHTML; }).catch(e => "ERR " + e.message);
  if (html.startsWith("ERR")) console.log(html); else { const q = await ctx.newPage(); await q.setContent(html.replace(/zoom: ?[\d.]+/, "")); await q.waitForTimeout(800); await q.pdf({ path: USCITA + "report.pdf", preferCSSPageSize: true, printBackground: true }); await q.close(); } await p.bringToFront(); }

// scelte
await p.locator("#jpt-report input[data-rp='forza']").uncheck(); await p.waitForTimeout(500); t = await testo();
esito("togliere una sezione", await pagine() === 5 && !t.includes("Panca piana") && !t.includes("La forza nei test"));
await p.locator("#jpt-report input[data-rp='forza']").check();
const im = fr().locator(".ph img").first(); const bx = await im.boundingBox();
await p.mouse.move(bx.x + 80, bx.y + 100); await p.mouse.wheel(0, -100); await p.mouse.wheel(0, -100); await p.waitForTimeout(800);
await p.mouse.down(); await p.mouse.move(bx.x + 80, bx.y + 60, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(600);
const stile = await fr().locator(".ph img").first().getAttribute("style"); esito("ingrandire e centrare una foto", /scale\(1\.\d+\)/.test(stile) && !/50% 50%/.test(stile), stile);
await p.locator("#jpt-report textarea").nth(0).fill("Testo mio."); await p.waitForTimeout(400); esito("riassunto scritto a mano", (await testo()).includes("Testo mio."));
await p.locator("#jpt-report button:has-text('Riscrivi dai dati')").click(); await p.waitForTimeout(400); esito("riassunto rimesso dai dati", (await testo()).includes("In 13 settimane"));
await p.locator("#jpt-report textarea").nth(1).fill("riga\n".repeat(90)); await p.waitForTimeout(500); esito("avviso se il testo non ci sta", await p.locator("#jpt-report-avviso").isVisible());
await p.locator("#jpt-report textarea").nth(1).fill("Breve."); await p.waitForTimeout(500); esito("l'avviso sparisce", !(await p.locator("#jpt-report-avviso").isVisible()));
await p.evaluate(() => { const w = document.getElementById("jpt-report-frame").contentWindow; w.print = () => { window.__st = document.title; }; }); await p.click("button:has-text('Salva PDF')");
esito("nome del PDF", (await p.evaluate(() => window.__st)) === "Report prima e dopo - Marco Esempio");
await p.waitForTimeout(1500); const p2 = await apri(ctx); await p2.click("button:has-text('Atleta')"); await p2.waitForTimeout(500); await p2.click("button:has-text('Report prima e dopo')"); await p2.waitForTimeout(1200);
esito("dopo la riapertura le scelte restano", (await p2.frameLocator("#jpt-report-frame").locator("body").innerText()).includes("Breve.") && /scale\(1\.\d+\)/.test(await p2.frameLocator("#jpt-report-frame").locator(".ph img").first().getAttribute("style"))); await p2.close();

await vaiA("c2"); t = await testo(); esito("pochi dati: 3 pagine senza buchi", await pagine() === 3 && t.includes("da 61 a 60,2 kg") && !/NaN|undefined/.test(t), String(await pagine())); if (USCITA) await p.screenshot({ path: USCITA + "pochi.png" });
esito("carichi del Diario: prima e ultima settimana", t.includes("50 kg × 8") && t.includes("57,5 kg × 8") && t.includes("settimana 4"));
await vaiA("c3"); t = await testo(); esito("cliente vuoto: nessun errore", await pagine() === 1 && !/NaN|undefined|Invalid/.test(t), t);
await vaiA("c4"); t = await testo(); esito("massa: peso che sale in verde", await fr().locator(".kd.ok:has-text('+3 kg')").count() === 1); esito("test inizio/fine della scheda cliente", t.includes("Panca piana") && t.includes("test diretto")); esito("nome con simboli mostrato come testo", t.includes("Luca <b>"));
esito("niente errori JS", !errs.length, errs.join(" | "));
await b.close(); console.log(ko ? "\n✗ " + ko + " controlli falliti" : "\ntutto a posto"); process.exit(ko ? 1 : 0);
