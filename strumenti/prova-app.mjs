import { createRequire } from "module";

// Playwright e' installato fuori dal progetto: lo si carica per percorso,
// perche' import() non guarda in NODE_PATH.
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); }
catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright/index.js")); }

// Controllo di base: l'app si apre, tutte le sezioni rispondono, niente errori.
// Uso:  node strumenti/prova-app.mjs [percorso del file html]

const APP = "file://" + (process.argv[2] || "/home/user/training-app/JacopsPT.html");
const SEZIONI = ["Dashboard", "Costruttore", "Schede", "Diario", "Volume",
  "Alimentazione", "Clienti", "Atleta", "Test"];

const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await b.newContext({ viewport: { width: 1500, height: 1000 } });
const p = await ctx.newPage();
const errs = [];
p.on("pageerror", e => errs.push(e.message.slice(0, 180)));
p.on("dialog", d => d.accept());

await p.goto(APP, { waitUntil: "networkidle", timeout: 90000 });
await p.waitForTimeout(3000);

let guasti = 0;
for (const s of SEZIONI) {
  try {
    await p.click(`button:has-text('${s}')`, { timeout: 5000 });
    await p.waitForTimeout(700);
    const n = (await p.locator("body").innerText()).length;
    if (n < 300) { console.log("⚠ " + s + ": pagina quasi vuota (" + n + ")"); guasti++; }
    else console.log("✓ " + s.padEnd(14) + n + " caratteri a video");
  } catch (e) { console.log("✗ " + s + ": non raggiungibile"); guasti++; }
}

console.log(errs.length ? "\n✗ errori JS:\n  " + errs.join("\n  ") : "\nnessun errore JS");
await b.close();
process.exit(errs.length || guasti ? 1 : 0);
