import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
// Controlla che i dati salvati da una versione vecchia dell'app (stesso browser,
// o backup esportato) si aprano nella nuova senza perdite né errori.
// Uso:  node strumenti/prova-dati-vecchi.mjs /percorso/JacopsPT-vecchia.html
// Vale per le copie che salvano solo in localStorage (fino a ottobre 2026);
// per quelle con archivio IndexedDB (dal 26 nov) i dati vanno caricati con Import.
require("fs").writeFileSync("/tmp/jpt-blank.html", "<html><body>x</body></html>");
const OLD = "file://" + process.argv[2], NEW = "file:///home/user/training-app/JacopsPT.html";
const dir = "/tmp/pw-profile-" + Date.now();
const ctx = await chromium.launchPersistentContext(dir, { viewport: { width: 1500, height: 1000 } });
const errs = []; let ko = 0;
const ok = (n, c, x) => { if (!c) ko++; console.log((c ? "✓ " : "✗ ") + n + (x ? " — " + x : "")); };
const apri = async (u) => { const p = await ctx.newPage(); p.on("pageerror", e => errs.push(u.slice(-12) + ": " + e.message.slice(0, 160))); p.on("dialog", d => d.accept()); await p.goto(u, { waitUntil: "networkidle", timeout: 90000 }); await p.waitForTimeout(3000); return p; };
// 1. vecchia app: stato base, aggiungo clienti e programmi nel suo formato
let p = await apri(OLD);
await p.click("button:has-text('Schede')"); await p.waitForTimeout(1200);
const base = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
ok("vecchia app ha salvato", !!base, base && Object.keys(base).length + " chiavi");
const tpl = base.clienti[0];
base.clienti = [
  { ...tpl, id: "c1", anag: { ...tpl.anag, nome: "Mario", cognome: "Rossi" } },
  { ...tpl, id: "c2", anag: { ...tpl.anag, nome: "Anna", cognome: "Bianchi", sesso: "F" } },
];
base.schede[0].esercizi[0].nome = "Panca piana";
base.schedeSalvate = [{ id: "p1", nome: "Forza A vecchia", data: "01/10/2026", clienteId: "c1", atleta: "Rossi Mario", schede: base.schede }];
base.logs = base.logs || {};
base.clienteId = "c1";
await p.close();
const bl = await ctx.newPage(); await bl.goto("file:///tmp/old/blank.html");
await bl.evaluate(d => { localStorage.setItem("jpt_dc_v1", JSON.stringify(d)); localStorage.setItem("jpt_dc_v1_bak", JSON.stringify(d)); }, base); await bl.close();
p = await apri(OLD);
await p.click("button:has-text('Clienti')"); await p.waitForTimeout(800);
ok("vecchia app mostra Rossi", (await p.innerText("body")).toLowerCase().includes("rossi"));
// esporto un backup dalla vecchia app
await p.click("button:has-text('Schede')"); await p.waitForTimeout(500);
const oldState = await p.evaluate(() => localStorage.getItem("jpt_dc_v1"));
require("fs").writeFileSync("/tmp/jpt-backup-vecchio.json", oldState);
await p.close();
// 2. nuova app, stesso browser
p = await apri(NEW);
const SEZ = ["Dashboard", "Costruttore", "Schede", "Diario", "Volume", "Alimentazione", "Clienti", "Atleta", "Test"];
for (const s of SEZ) { try { await p.click(`button:has-text('${s}')`, { timeout: 5000 }); await p.waitForTimeout(700); } catch (e) { ok("sezione " + s, false, e.message.slice(0, 80)); } }
await p.click("button:has-text('Clienti')"); await p.waitForTimeout(800);
const t = await p.innerText("body");
ok("nuova app vede Rossi e Bianchi", t.toLowerCase().includes("rossi") && t.toLowerCase().includes("bianchi"));
await p.click("button:has-text('Schede')"); await p.waitForTimeout(800);
ok("nuova app vede la scheda di lavoro (Panca piana)", (await p.content()).includes("Panca piana"));
const st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1") || "null")); console.log("  clienti nuovi:", (st&&st.clienti||[]).map(c=>c.anag.cognome).join(","), "salvate:", (st&&st.schedeSalvate||[]).map(s=>s.nome).join(","));
const stOld=st; ok("programma salvato presente", JSON.stringify(st || {}).includes("Forza A vecchia") || (await p.content()).includes("Forza A vecchia"));
await p.click("button:has-text('Dashboard')"); await p.waitForTimeout(800);
ok("dashboard «Non mandano i carichi» con clienti vecchi", (await p.innerText("body")).includes("Non mandano i carichi"));
await p.click("button:has-text('Alimentazione')"); await p.waitForTimeout(800);
ok("Piano rapido visibile", (await p.innerText("body")).includes("Piano rapido"));
await p.click("button:has-text('Schede')"); await p.waitForTimeout(800);
ok("Genera settimane visibile", (await p.innerText("body")).includes("Genera settimane"));
ok("pulsante PDF visibile", (await p.innerText("body")).includes("PDF"));
await p.reload({ waitUntil: "networkidle" }); await p.waitForTimeout(3000);
await p.click("button:has-text('Clienti')"); await p.waitForTimeout(800);
ok("dopo riapertura i dati ci sono ancora", (await p.innerText("body")).toLowerCase().includes("rossi"));
await p.screenshot({ path: "/tmp/jpt-nuova-clienti.png" });
await ctx.close();
// 3. backup vecchio importato in un browser vuoto
const ctx2 = await chromium.launch(); const c2 = await ctx2.newContext({ viewport: { width: 1500, height: 1000 } });
const q = await c2.newPage(); q.on("pageerror", e => errs.push("import: " + e.message.slice(0, 160))); q.on("dialog", d => d.accept());
await q.goto(NEW, { waitUntil: "networkidle" }); await q.waitForTimeout(3000);
await q.setInputFiles("input[type=file][accept*=\"json\"]", "/tmp/jpt-backup-vecchio.json"); await q.waitForTimeout(2500);
await q.click("button:has-text('Clienti')"); await q.waitForTimeout(800);
ok("backup della vecchia app importato nella nuova", (await q.innerText("body")).toLowerCase().includes("bianchi"));
await ctx2.close();
ok("nessun errore JS", errs.length === 0, errs.join(" | "));
console.log(ko ? "✗ " + ko + " falliti" : "✓ tutto ok");
