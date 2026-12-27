import { createRequire } from "module";
import fs from "fs";
// Progressione da foto o testo: lettura della stringa, anteprima, salvataggio, applicazione a un esercizio.
// Uso:  node strumenti/prova-progressioni-foto.mjs   (APP=/percorso/file.html per provarne un'altra)
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); }
catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright/index.js")); }
const RADICE = new URL("..", import.meta.url).pathname;
const APP = process.env.APP || RADICE + "JacopsPT.html";
let falliti = 0;
const esito = (n, ok, x) => { if (!ok) falliti++; console.log((ok ? "✓ " : "✗ ") + n + (!ok && x !== undefined ? " — " + x : "")); };

// ── 1. le regole di lettura, senza browser
const T = fs.readFileSync(RADICE + "app-src/template.html", "utf8");
const riga = (re) => T.match(re)[0];
const sorgente = [/^const RECSEC=.*$/m, /^function uid.*$/m, /^function num\(.*$/m, /^function makeSerie.*$/m, /^function ripStr.*$/m, /^function serieMode.*$/m, /^function caricoStr.*$/m].map(riga).join("\n")
  + "\nconst clone=x=>JSON.parse(JSON.stringify(x));\n" + T.slice(T.indexOf("// ==== FP-INIZIO"), T.indexOf("// ==== FP-FINE"));
const { fpLeggi, fpRiassunto } = new Function(sorgente + ";return {fpLeggi,fpRiassunto};")();
const leggi = (t, m) => fpLeggi(t, m).prog.map((p) => (p.nome ? p.nome + " " : "") + p.weeks.map((w) => fpRiassunto(w.serie).map((g) => [g.txt, g.car, g.x.replace(" · rec 90s", "").replace("rec 90s", "")].filter(Boolean).join(" ")).join(" + ") + (w.warn.length ? " ⚠" + w.warn.length : "")).join(" | ")).join(" || ");
const casi = [
  ["righe con W", "W1: 4x8 70% RPE 7 rec 2min\nW2: 4x8 72,5% RPE 7.5 rec 2'", "4x8 70% RPE 7 · rec 2min | 4x8 72.5% RPE 7.5 · rec 2min"],
  ["5/3/1 con serie al massimo", "5/3/1 Wendler\nWeek 1: 5/5/5+ 65/75/85%\nWeek 2: 1x3 70% + 1x3 80% + 1x3+ 90%", "5/3/1 Wendler 1x5 65% + 1x5 75% + 1x5+ 85% | 1x3 70% + 1x3 80% + 1x3+ 90%"],
  ["tutto su una riga", "5x5 70% - 5x4 75% - 4x3 80%", "5x5 70% | 5x4 75% | 4x3 80%"],
  ["virgola decimale e virgola che separa", "5x5 60kg, 5x5 62,5kg, 5x5 65kg", "5x5 60kg | 5x5 62.5kg | 5x5 65kg"],
  ["intervallo di settimane, range, RIR", "Settimane 1-3: 4x8-10 RIR 2\n4ª settimana: 3x AMRAP", "4x8-10 RPE 8 | 4x8-10 RPE 8 | 4x8-10 RPE 8 | 3xmax"],
  ["«W1 - 5x5» non è un intervallo", "W1 - 5x5 70%\nW2 - 3 serie da 8", "5x5 70% | 3x8"],
  ["aumento sulla settimana prima", "W1 5x5 100kg\nW2 come W1 + 2,5kg\nW3 +2,5kg", "5x5 100kg | 5x5 102.5kg | 5x5 105kg"],
  ["più esercizi", "Squat\nW1 5x5 70%\nPanca\nW1 4x8 60%", "Squat 5x5 70% || Panca 4x8 60%"],
  ["tabella con intestazioni", "| Settimana | Serie | Rip | % | RPE |\n|---|---|---|---|---|\n| 1 | 4 | 8 | 70 | 7 |\n| 2 | 4 | 6-8 | 75 | 8 |", "4x8 70% RPE 7 | 4x6-8 75% RPE 8"],
  ["tabella da Excel, settimane in alto", "\tW1\tW2\nSquat\t4x8 70%\t4x6 75%\nPanca\t4x10 65%\t4x8 70%", "Squat 4x8 70% | 4x6 75% || Panca 4x10 65% | 4x8 70%"],
  ["EMOM, tempo, RM, TUT, test", "W1: EMOM 10' x3 75%\nW2: 3x30sec\nW3: 4x6 8RM TUT 3-1-1-0 rec 3 min\nW4: test 1RM", "EMOM 10'×3 75% | 3x30sec | 4x6 8 RM rec 3min · TUT 3-1-1-0 | test 1RM"],
  ["recupero a fine riga: vale per tutti i gruppi", "W1: 1x5 65% + 1x3 75% rec 3min", "1x5 65% rec 3min + 1x3 75% rec 3min"],
  ["frasi per esteso", "W1: 4 serie da 8 ripetizioni con il 70% del massimale, recupero 2 minuti", "4x8 70% rec 2min"],
  ["numero illeggibile: segnalato", "W1: 4x? 70%", "4x? 70% ⚠1"],
  ["parte non capita: segnalata", "W1: 4x8 70% 12 34", "4x8 70% ⚠1"],
  ["calo −10%: segnalato, non preso per 10%", "W1: 3x5 -10%", "3x5 ⚠1"],
  ["settimana saltata: segnalata", "W1: 3x5\nW3: 3x3", "3x5 | 1x? ⚠1 | 3x3"],
  ["foto che parte da W5", "W5: 3x5\nW6: 3x3", "3x5 | 3x3"],
  ["esercizi senza settimane, N, serie e tempi a intervallo", "Nome: A1 Push up\nNote: N = 50% delle rep del test\n4xN + 1xMAX tecnico rec 2min\nNome: A2 Push up inclinati\n3/4x5/6 rec 1'30\"\nNome: B4 ROM ridotto\n1xMAX in 20/25sec rec 3min + 4/6xMAX in 12/15sec rec 1'30\"", "A1 Push up 4xN rec 2min + 1xmax rec 2min || A2 Push up inclinati 3x5-6 ⚠1 || B4 ROM ridotto 1x20-25sec rec 3min + 4x12-15sec ⚠1"],
  ["tabella di un libro con giorni ed esercizi", "| All | N. | Esercizio | Schema | Rec |\n|---|---|---|---|---|\n| A | 1 | Push up | 4 × N ; 1 × Max tecnico | 2' |\n| B | 3 | Push up con 2\" iso | 6 × 2 | 1' |\n| | 4 | ROM ridotto | 1 × Max in 20/25\" 3' rec; 4 × Max in 12/15\" | 1,30\" |", "A1 Push up 4xN rec 2min + 1xmax rec 2min || B3 Push up con 2\" iso 6x2 rec 60s || B4 ROM ridotto 1x20-25sec rec 3min + 4x12-15sec"],
  ["copiata dal telefono senza gli a capo", "Nome: A1 Push up Note: N = 50% del test, se fai 3/4 rep in più aggiungine una 4xN + 1xMAX rec 2min Nome: B3 Con iso Serie: 6x2 rec 1min Nome: Squat W1: 4x8 70% rec 2min W2: 4x6 75% rec 2min", "A1 Push up 4xN rec 2min + 1xmax rec 2min || B3 Con iso 6x2 rec 60s || Squat 4x8 70% rec 2min | 4x6 75% rec 2min"],
  ["note su più righe: restano note", "Nome: A1 Push up\nNote: N = 50% delle rep del test.\nProgressione sul massimale finale: se fai almeno 3/4 rep in più aggiungi una rep.\nSe ne fai 6/7 aggiungine due.\nSerie: 4xN + 1xMAX rec 2min", "A1 Push up 4xN rec 2min + 1xmax rec 2min"],
  ["note a elenco dopo le serie", "Nome: Squat\nW1: 4x8 70%\nW2: 4x6 75%\nNote:\n- N = 50% del test\n- Se fai 3/4 rep in più aggiungi 1 rep\n\nNome: Panca\nW1: 3x5 80%", "Squat 4x8 70% | 4x6 75% || Panca 3x5 80%"],
  ["titolo dopo una nota: è un altro esercizio", "Panca\nNote: gomiti stretti\nW1: 4x8 60kg\n\nTrazioni alla sbarra\nW1: 3x5", "Panca 4x8 60kg || Trazioni alla sbarra 3x5"],
  ["testo qualsiasi: niente", "Ciao, ecco la trascrizione", ""],
];
casi.forEach(([n, t, atteso]) => { const v = leggi(t); esito(n, v === atteso, v); });
esito("una riga come stessa settimana", leggi("5x5 70% - 3x3 80%", "serie") === "5x5 70% + 3x3 80%");
esito("le frasi vanno nelle note", fpLeggi("W1: 3x10\nW2: 3x12\nPoi aumenta il peso di 2 kg e riparti").prog[0].note.includes("aumenta il peso di 2 kg"));

// ── 2. nell'app
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1400, height: 950 } });
await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
const p = await ctx.newPage(); const errs = [];
p.on("pageerror", (e) => errs.push(e.message.slice(0, 180))); p.on("dialog", (d) => d.accept());
await p.goto("file://" + APP, { waitUntil: "networkidle", timeout: 90000 }); await p.waitForTimeout(2500);
await p.click("button:has-text('Schede')"); await p.waitForTimeout(800);
await p.click("button[data-p='prog']"); await p.waitForTimeout(500);
const stato = () => p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")).cartella || []);
const F = p.locator("[data-fp]");
await p.click("button:has-text('Da foto o testo')");
esito("si apre la finestra", await F.isVisible());
await F.locator("button:has-text('Copia le istruzioni')").click(); await p.waitForTimeout(300);
esito("istruzioni negli appunti", (await p.evaluate(() => navigator.clipboard.readText())).includes("stringa di programmazione"));
await F.locator("[data-fpt]").fill("Nome: Squat 5/3/1\nNote: ultima serie al massimo\nW1: 1x5 65% + 1x5 75% + 1x5+ 85% rec 3min\nW2: 3x3 ?%");
esito("anteprima con due settimane", (await F.locator("[data-fpw]").count()) === 2);
esito("punto da controllare in evidenza", (await F.innerText()).includes("C’è 1 punto da controllare"), await F.innerText());
await F.locator("input[type=file]").setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") });
await p.waitForTimeout(300);
esito("la foto resta accanto", await F.locator("[data-fpi]").isVisible());
esito("niente salvato finché non confermi", !(await stato()).some((x) => x.nome === "Squat 5/3/1"));
await F.locator("button:has-text('Apri nell’editor')").click(); await p.waitForTimeout(500);
await p.locator("input[data-w='1'][data-f='kg']:not([data-e])").first().fill("80");
if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO + "-editor.png" });
await p.click("button:has-text('Salva progressione')"); await p.waitForTimeout(1500);
let c = await stato(); let s = c.find((x) => x.nome === "Squat 5/3/1");
esito("salvata dall'editor con la correzione", !!s && s.nW === 2 && s.settimane[0].serie[2].tipo === "maxrep" && s.settimane[0].serie[2].pct === "85" && s.settimane[0].serie[0].rec === "3min" && JSON.stringify(s.settimane[1].serie[0]).includes('"80"'), JSON.stringify(s));
esito("finestra chiusa dopo il salvataggio", (await F.count()) === 0);
// più progressioni insieme
await p.click("button:has-text('Da foto o testo')");
esito("finestra vuota per la prossima", (await F.locator("[data-fpt]").inputValue()) === "");
await F.locator("[data-fpt]").fill("Panca A\nW1 4x8 60kg\nW2 4x8 62,5kg\nPanca B\nW1 5x5 70kg\nW2 5x5 72,5kg");
await F.locator("input[data-i='1']").fill("Panca pesante");
if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO + "-due.png" });
const prima = (await stato()).length;
await F.locator("button:has-text('Salva 2 progressioni')").click(); await p.waitForTimeout(1500);
c = await stato();
esito("salvate tutte e due, col nome cambiato", c.length === prima + 2 && c.some((x) => x.nome === "Panca pesante"));
// Ripristina
await p.locator("[data-annulla] button").last().click(); await p.waitForTimeout(1500);
esito("↩ Ripristina le toglie", (await stato()).length === prima);
// foto senza settimane: si ripete, N dal test
await p.click("button:has-text('Da foto o testo')");
await F.locator("[data-fpt]").fill("Nome: Push up 10-20\nNote: N = 50% delle rep del test\n4xN + 1xMAX rec 2min");
await F.locator("[data-fpn]").fill("13");
esito("N calcolata dal test", (await F.innerText()).includes("N = 6"));
const nw = () => F.locator("[data-fpnw]").innerText(); const w0 = parseInt(await nw());
await F.locator("button[data-v='-1']").click(); esito("settimane da ripetere", parseInt(await nw()) === w0 - 1, await nw());
await F.locator("button:has-text('Salva in Progressioni')").click(); await p.waitForTimeout(1500);
s = (await stato()).find((x) => x.nome === "Push up 10-20");
esito("salvata ripetuta, con N sostituita", !!s && s.nW === w0 - 1 && s.settimane.every((w) => w.serie.length === 5 && w.serie[0].rip === "6"), JSON.stringify(s && s.nW));
// applicata a un esercizio
const carta = p.locator("div[draggable='true']", { hasText: "Squat 5/3/1" }).first(); const sel = carta.locator("select");
const opz = await sel.locator("option").evaluateAll((o) => o.map((x) => x.value).filter(Boolean));
if (opz.length) {
  await sel.selectOption(opz[0]); await carta.locator("button:has-text('Applica')").click(); await p.waitForTimeout(1500);
  const es = await p.evaluate((id) => JSON.parse(localStorage.getItem("jpt_dc_v1")).schede.flatMap((x) => x.esercizi).find((x) => x.id === id), opz[0]);
  esito("si applica all'esercizio", es.progNome === "Squat 5/3/1" && es.settimane[0].serie.length === 3 && es.note === "ultima serie al massimo");
} else esito("c'è un esercizio a cui applicarla", false);
await p.reload({ waitUntil: "networkidle" }); await p.waitForTimeout(2500);
esito("resta dopo la riapertura", (await stato()).some((x) => x.nome === "Squat 5/3/1"));
esito("la bozza non finisce nei dati", !(await p.evaluate(() => localStorage.getItem("jpt_dc_v1"))).includes('"fp":'));
esito("nessun errore JS", !errs.length, errs.join(" | "));
await b.close();
console.log(falliti ? "\n✗ " + falliti + " falliti" : "\n✓ tutto ok"); process.exit(falliti ? 1 : 0);
