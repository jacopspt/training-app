import { createRequire } from "module";
// Controlla che Export/Import portino anche segnalazioni dell assistente e regola Genera settimane.
// Uso:  node strumenti/prova-backup-campi.mjs /percorso/JacopsPT.html
const require = createRequire(import.meta.url);
const { chromium } = require("playwright"); const fs = require("fs");
const APP = "file://" + process.argv[2];
const b = await chromium.launch(); const errs = [];
const ctx = await b.newContext({ acceptDownloads: true, viewport: { width: 1500, height: 1000 } });
const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); p.on("console", m => { if (m.type() === "error") errs.push("c:" + m.text().slice(0,200)); }); p.on("dialog", d => d.accept());
await p.goto(APP, { waitUntil: "networkidle" }); await p.waitForTimeout(2500);
await p.click("button:has-text('Schede')"); await p.waitForTimeout(800);
const base = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
base.segnal = { "x|0|y": { testo: "dolore spalla", dolore: 5, tips: "gomiti stretti" } };
base.nutriTpls = [{ id: "t1", nome: "Tpl prova" }];
base.regolaGen = { ...base.regolaGen, carico: "5" };
fs.writeFileSync("/tmp/bkc.json", JSON.stringify(base));
await p.setInputFiles('input[type=file][accept*="json"]', "/tmp/bkc.json"); await p.waitForTimeout(2500);
await p.evaluate(() => { window.__blobs = []; const o = URL.createObjectURL; URL.createObjectURL = (b) => { window.__blobs.push(b); return o(b); }; HTMLAnchorElement.prototype.click = function () {}; });
const n = await p.locator('button', { hasText: '⬇ Export' }).count(); console.log("bottoni export", n);
await p.locator('button', { hasText: '⬇ Export' }).first().dispatchEvent('click'); await p.waitForTimeout(800);
console.log("errs", errs, await p.evaluate(() => window.__blobs.length));
fs.writeFileSync("/tmp/bkc-out.json", await p.evaluate(async () => await window.__blobs[window.__blobs.length - 1].text()));
const o = JSON.parse(fs.readFileSync("/tmp/bkc-out.json", "utf8"));
console.log("segnal", JSON.stringify(o.segnal), "nutriTpls", (o.nutriTpls || []).length, "regolaGen.carico", o.regolaGen && o.regolaGen.carico, "errori", errs.length);
await b.close();
