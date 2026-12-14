import { createRequire } from "module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); }
catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright/index.js")); }
// Prova del piano alimentare rapido a template: crea, sostituisce un alimento,
// salva e applica un template, stampa, e controlla che il template resti dopo il ricaricamento.
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const p = await (await b.newContext({ viewport: { width: 1400, height: 1000 } })).newPage();
const errs = []; p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.type()==="prompt"?d.accept("Dimagrimento 5 pasti"):d.accept());
await p.goto("file:///home/user/training-app/JacopsPT.html", { waitUntil: "networkidle" }); await p.waitForTimeout(2500);
await p.click("button:has-text('Atleta')"); await p.waitForTimeout(600);
for (const [k,v] of [["anag.cognome","Rossi"],["anag.nome","Mario"],["anag.dataNascita","15/08/1980"],["antro.altezza","178"],["antro.pesoAttuale","84"]]) {
  const l = p.locator(`[data-k="${k}"]`).first(); console.log(k, await l.count()); if (await l.count()) await l.fill(v);
}
await p.click("button:has-text('Alimentazione')"); await p.waitForTimeout(700);
await p.click("button:has-text('Crea piano rapido')"); await p.waitForTimeout(800);
await p.locator("text=PIANO SETTIMANALE").scrollIntoViewIfNeeded();
await p.screenshot({ path: "/tmp/prova-rapido-1.png", fullPage: true });
const sel = p.locator('select[data-slot]'); console.log("swap selects", await sel.count());
const first = sel.first(); const opts = await first.locator("option").allTextContents(); console.log(opts);
await first.selectOption({ index: 2 }); await p.waitForTimeout(600);
console.log("dopo swap:", await p.locator('select[data-slot]').first().inputValue());
await p.click("button:has-text('Salva come template')"); await p.waitForTimeout(500);
console.log("template chip:", await p.locator("button:has-text('📁 Dimagrimento 5 pasti')").count());
await p.click("button:has-text('📁 Dimagrimento 5 pasti')"); await p.waitForTimeout(500);
const txt = await p.locator("body").innerText(); const i = txt.indexOf("TOTALE GIORNATA"); console.log(txt.slice(i, i+60));
console.log(txt.match(/Generato:[^\n]*/)?.[0]);
// stampa
const [pop] = await Promise.all([p.waitForEvent("popup"), p.click("button:has-text('🖨 Stampa') >> nth=-1")]).catch(e=>[null]);
if (pop) { await pop.waitForTimeout(800); await pop.screenshot({ path: "/tmp/prova-rapido-stampa.png", fullPage: true }); }
// persistenza template dopo ricarica
await p.waitForTimeout(1500); await p.reload({ waitUntil: "networkidle" }); await p.waitForTimeout(2500);
await p.click("button:has-text('Alimentazione')"); await p.waitForTimeout(600);
console.log("template dopo reload:", await p.locator("button:has-text('📁 Dimagrimento 5 pasti')").count(), "piano:", (await p.locator("body").innerText()).includes("piano rapido a template"));
console.log(errs.length ? "✗ errori JS: " + errs.join(" | ") : "nessun errore JS"); await b.close(); process.exit(errs.length ? 1 : 0);
