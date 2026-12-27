import { createRequire } from "module";
// Controlla che chi usa una versione (es. 14 dic) e sostituisce il file con la nuova ritrovi i dati.
// Uso:  node strumenti/prova-aggiornamento.mjs /percorso/JacopsPT-vecchia.html /percorso/JacopsPT-nuova.html [backup.json]
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const fs = require("fs");
const [OLD, NEW, BACKUP] = process.argv.slice(2);
fs.mkdirSync("/tmp/same/app", { recursive: true });
const F = "/tmp/same/app/JacopsPT.html", URL = "file://" + F;
fs.copyFileSync(OLD, F);
const ctx = await chromium.launchPersistentContext("/tmp/pw-1416-" + Date.now(), { viewport: { width: 1500, height: 1000 } });
const errs = []; let ko = 0;
const ok = (n, c, x) => { if (!c) ko++; console.log((c ? "✓ " : "✗ ") + n + (x ? " — " + x : "")); };
const apri = async () => { const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message.slice(0, 160))); p.on("dialog", d => d.accept()); await p.goto(URL, { waitUntil: "networkidle", timeout: 90000 }); await p.waitForTimeout(3000); return p; };
let p = await apri();
await p.click("button:has-text('Schede')"); await p.waitForTimeout(1200);
const base = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
const tpl = base.clienti[0];
base.clienti = [{ ...tpl, id: "c1", anag: { ...tpl.anag, nome: "Mario", cognome: "Rossi" } }, { ...tpl, id: "c2", anag: { ...tpl.anag, nome: "Anna", cognome: "Bianchi" } }];
base.schedeSalvate = [{ id: "p1", nome: "Forza A 14dic", data: "10/12/2026", clienteId: "c1", atleta: "Rossi Mario", schede: base.schede }];
base.clienteId = "c1"; base._seq = 999;
fs.writeFileSync("/tmp/bk14.json", JSON.stringify(base));
await p.setInputFiles('input[type=file][accept*="json"]', "/tmp/bk14.json"); await p.waitForTimeout(3000);
await p.close();
p = await apri();
await p.click("button:has-text('Clienti')").catch(()=>{}); await p.waitForTimeout(1500);
ok("versione 14 dic vede Rossi", (await p.innerText("body")).includes("Rossi"));
await p.close();
// sostituisco il file, come farà Jacops
fs.copyFileSync(NEW, F);
p = await apri();
const body0 = await p.innerText("body");
ok("etichetta 27 dic b", body0.includes("versione 27 dic 2026 (b)"));
await p.click("button:has-text('Clienti')").catch(()=>{}); await p.waitForTimeout(1500);
const b1 = await p.innerText("body");
ok("16 dic vede Rossi e Bianchi", b1.includes("Rossi") && b1.includes("Bianchi"));
const st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
ok("programma salvato presente", JSON.stringify(st).includes("Forza A 14dic") || (await p.content()).includes("Forza A 14dic"));
for (const t of ["Dashboard", "Schede", "Diario", "Atleta", "Alimentazione"]) { await p.click(`button:has-text('${t}')`).catch(()=>{}); await p.waitForTimeout(900); }
await p.close();
if (BACKUP) {
  const ctx2 = await chromium.launchPersistentContext("/tmp/pw-bk-" + Date.now(), { viewport: { width: 1500, height: 1000 } });
  const q = await ctx2.newPage(); q.on("pageerror", e => errs.push("bk: " + e.message.slice(0, 160))); q.on("dialog", d => d.accept());
  await q.goto("file://" + NEW, { waitUntil: "networkidle", timeout: 90000 }); await q.waitForTimeout(2500);
  await q.setInputFiles('input[type=file][accept*="json"]', BACKUP); await q.waitForTimeout(3000);
  const bk = JSON.parse(fs.readFileSync(BACKUP, "utf8"));
  const nomi = (bk.clienti || []).map(c => c.anag && c.anag.cognome).filter(Boolean);
  await q.click("button:has-text('Clienti')").catch(()=>{}); await q.waitForTimeout(1500);
  const tb = await q.innerText("body");
  ok("backup vero importato", nomi.length ? nomi.every(n => tb.includes(n)) : true, nomi.length + " clienti nel backup");
  await ctx2.close();
}
ok("nessun errore JS", errs.length === 0, errs.join(" | "));
console.log(ko ? "✗ " + ko + " falliti" : "✓ tutto ok");
await ctx.close();
