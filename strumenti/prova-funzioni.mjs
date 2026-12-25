import { createRequire } from "module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); }
catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright/index.js")); }

// Controlla le funzioni riportate sulla nuova base.
// Uso:  node strumenti/prova-funzioni.mjs

const APP = "file:///home/user/training-app/JacopsPT.html";
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await b.newContext({ viewport: { width: 1500, height: 1000 } });
const p = await ctx.newPage();
const errs = [];
p.on("pageerror", e => errs.push(e.message.slice(0, 180)));
p.on("dialog", d => d.accept());
await p.goto(APP, { waitUntil: "networkidle", timeout: 90000 });
await p.waitForTimeout(3000);

// backup inventati, costruiti qui: tre sedute (36 serie a settimana) e, nel secondo, i carichi di due settimane
const serie = (n, x) => Array.from({ length: n }, (_, i) => ({ id: "s" + Math.random().toString(36).slice(2), tipo: "fisso", rip: "8", ripMin: "", ripMax: "", kg: "50", rpe: "7", rec: "90s", tut: "", pct: "", rm: "", caricoMode: "kg", usePct: false, minuti: "", secondi: "", ...x }));
const es = (id, gruppo, nome, n, x) => ({ id, gruppo, nome, note: "", commento: "", video: "", superset: "", ssRec: "", oneRM: "", oneRMauto: false, collapsed: false, settimane: Array.from({ length: 4 }, () => ({ serie: serie(n, x) })) });
const seduta = (id, nome, esercizi) => ({ id, nome, nW: 4, esercizi, cardio: [] });
const base = { schede: [
  seduta("A", "Seduta A", [es("a1", "Petto", "Panca piana", 3), { ...es("a2", "Spalle", "Lento avanti", 3) }, es("a3", "Tricipiti", "French press", 3)]),
  seduta("B", "Seduta B", [es("b1", "Schiena", "Lat machine", 4), es("b2", "Schiena", "Rematore", 3), es("b3", "Bicipiti", "Curl", 3)]),
  seduta("C", "Seduta C", [es("c1", "Gambe", "Squat", 4), es("c2", "Gambe", "Leg press", 3), es("c3", "Glutei", "Hip thrust", 3), es("c4", "Polpacci", "Calf", 2)])] };
// la panca chiude con un EMOM di 5 minuti
base.schede[0].esercizi[0].settimane.forEach((w) => w.serie.push(...serie(1, { tipo: "emom", minuti: "5" })));
const carico = (esId, kg) => ({ esId, serieIdx: 0, kg, rip: "5", rpe: "8" });
const conCarichi = { ...base, logs: { A: { 0: [carico("a1", "98")], 1: [carico("a1", "102")] }, C: { 0: [carico("c1", "118")], 1: [carico("c1", "125")] } } };
const file = (nome, d) => ({ name: nome, mimeType: "application/json", buffer: Buffer.from(JSON.stringify(d)) });
const BK1 = file("backup-prova.json", base), BK2 = file("backup-prova2.json", conCarichi);

let falliti = 0;
const esito = (nome, ok, extra) => {
  if (!ok) falliti++;
  console.log((ok ? "✓ " : "✗ ") + nome + (extra ? " — " + extra : ""));
};

// ── traduzione automatica bloccata
{
  const h = await p.evaluate(() => {
    const e = document.documentElement;
    return { lang: e.lang, tr: e.getAttribute("translate"), cls: e.className,
      meta: !!document.querySelector('meta[name="google"][content="notranslate"]'), titolo: document.title };
  });
  esito("pagina dichiarata in italiano", h.lang === "it", "lang=" + h.lang);
  esito("traduzione vietata", h.tr === "no" && /notranslate/.test(h.cls) && h.meta);
  esito("titolo della scheda", !!h.titolo, h.titolo);
}

// ── avviso se la traduzione viene forzata
{
  esito("nessun avviso quando non serve", (await p.locator("#jpt-tradotto").count()) === 0);
  await p.evaluate(() => document.documentElement.classList.add("translated-ltr"));
  await p.waitForTimeout(600);
  esito("avviso quando la traduzione è attiva", (await p.locator("#jpt-tradotto").count()) === 1);
  await p.locator("#jpt-tradotto button").click();
  await p.waitForTimeout(300);
  esito("l'avviso si chiude", (await p.locator("#jpt-tradotto").count()) === 0);
  await p.evaluate(() => document.documentElement.classList.remove("translated-ltr"));
}

// ── scrittura rapida delle date
{
  await p.click("button:has-text('Atleta')");
  await p.waitForTimeout(1200);
  const campo = p.locator("input[data-k='anag.dataNascita']").first();
  if (await campo.count()) {
    for (const [scritto, atteso] of [["15081980", "15/08/1980"], ["150880", "15/08/1980"], ["1 5 08 1980", "15/08/1980"]]) {
      await campo.fill("");
      await campo.click();
      await campo.type(scritto);
      await p.locator("body").click({ position: { x: 12, y: 400 } });
      await p.waitForTimeout(450);
      esito("data «" + scritto + "»", (await campo.inputValue()) === atteso, await campo.inputValue());
    }
    await campo.fill("");
    await p.locator("body").click({ position: { x: 12, y: 400 } });
    await p.waitForTimeout(300);
    esito("campo vuoto resta vuoto", (await campo.inputValue()) === "");
    esito("il calendario 📅 è ancora lì", (await p.locator("button[data-qi='anag.dataNascita']").count()) > 0);
  } else esito("campo data di nascita trovato", false);
}

// ── tema chiaro / scuro
{
  await p.click("button:has-text('Dashboard')"); await p.waitForTimeout(600);
  const bott = p.locator("button:has-text('Scuro'), button:has-text('Chiaro')").first();
  esito("interruttore del tema nell'header", (await bott.count()) === 1, await bott.innerText().catch(()=>"-"));
  await bott.click(); await p.waitForTimeout(500);
  esito("tema scuro applicato", await p.evaluate(() => document.documentElement.classList.contains("jpt-dark")));
  esito("etichetta aggiornata", /Chiaro/.test(await p.locator("button:has-text('Chiaro')").first().innerText()));
  await p.reload({ waitUntil: "networkidle" }); await p.waitForTimeout(2500);
  esito("resta scuro dopo il riavvio", await p.evaluate(() => document.documentElement.classList.contains("jpt-dark")));
  await p.locator("button:has-text('Chiaro')").first().click(); await p.waitForTimeout(500);
  esito("si torna al chiaro", !(await p.evaluate(() => document.documentElement.classList.contains("jpt-dark"))));
}

// ── tracker del volume nelle Schede
{
  await p.setInputFiles("input[type=file][accept*=\"json\"]", BK1);
  await p.waitForTimeout(2500);
  await p.click("button:has-text('Schede')"); await p.waitForTimeout(1300);
  const leggi = async () => await p.evaluate(() => {
    const s = [...document.querySelectorAll("span")].find(x => /VOLUME PER GRUPPO/.test(x.textContent));
    if (!s) return null;
    const card = s.closest("div").parentElement;
    const righe = {};
    [...card.querySelectorAll("div")].forEach(d => {
      if (d.children.length === 5 && d.children[1] && /^(Petto|Schiena|Spalle|Bicipiti|Tricipiti|Gambe|Glutei|Addome|Polpacci)$/.test(d.children[1].textContent))
        righe[d.children[1].textContent] = d.children[3].textContent;
    });
    return { righe, testa: card.firstElementChild.innerText.replace(/\s+/g, " ").trim(), tutto: card.innerText };
  });
  let r = await leggi();
  esito("pannello presente nelle Schede", !!r);
  const atteso = { Petto: "8", Spalle: "3", Tricipiti: "3", Schiena: "7", Bicipiti: "3", Gambe: "7", Glutei: "3", Polpacci: "2" };
  let ok = true, dett = [];
  for (const [g, v] of Object.entries(atteso)) if (!r || r.righe[g] !== v) { ok = false; dett.push(g + " " + (r ? r.righe[g] : "-") + "≠" + v); }
  esito("serie per gruppo su tutte le sedute", ok, dett.join(", "));
  esito("totale 36 serie", /36 serie/.test(r.testa), r.testa.slice(0, 70));
  esito("EMOM contato a minuti (Petto 8 = 3 + 5')", r.righe.Petto === "8");
  esito("nota sugli EMOM", /Gli EMOM valgono i loro minuti/.test(r.tutto));
  await p.click("button:has-text('Solo questa')"); await p.waitForTimeout(800);
  r = await leggi();
  esito("vista «Solo questa» isola la seduta", JSON.stringify(r.righe) === JSON.stringify({ Petto: "8", Spalle: "3", Tricipiti: "3" }), JSON.stringify(r.righe));
  await p.click("button:has-text('Tutte le sedute')"); await p.waitForTimeout(800);
  esito("il pannello non si chiude cliccando i tasti", Object.keys((await leggi()).righe).length === 8);
  await p.click("button:has-text('Nascondi')"); await p.waitForTimeout(600);
  esito("si chiude", Object.keys((await leggi()).righe).length === 0);
  await p.waitForTimeout(1200);
  await p.reload({ waitUntil: "networkidle" }); await p.waitForTimeout(2500);
  await p.click("button:has-text('Schede')"); await p.waitForTimeout(1200);
  esito("resta chiuso dopo il riavvio", Object.keys((await leggi()).righe).length === 0);
  await p.click("button:has-text('Mostra')"); await p.waitForTimeout(700);
  esito("si riapre", Object.keys((await leggi()).righe).length === 8);
}

// ── storico 1RM dal Diario
{
  await p.setInputFiles("input[type=file][accept*=\"json\"]", BK2);
  await p.waitForTimeout(2500);
  await p.click("button:has-text('Volume')"); await p.waitForTimeout(1500);
  const leggi = async () => await p.evaluate(() => {
    const d = [...document.querySelectorAll("div")].find(x => /STORICO 1RM/.test(x.textContent) && x.children.length <= 2);
    if (!d) return null;
    const card = d.parentElement;
    return { testo: card.innerText.replace(/\s+/g, " "), svg: card.querySelectorAll("svg").length,
             chips: [...card.querySelectorAll("button")].map(b => b.textContent.trim()) };
  });
  let r = await leggi();
  esito("pannello Storico 1RM nel tab Volume", !!r);
  esito("esercizi selezionabili", r && r.chips.length >= 2, r ? r.chips.join(", ") : "-");
  esito("grafico disegnato", r && r.svg >= 1);
  esito("migliore e ultimo mostrati", r && /MIGLIORE/.test(r.testo) && /ULTIMO/.test(r.testo));
  esito("valore atteso per Panca piana (114.8 kg)", r && /114[.,]8 kg/.test(r.testo), (r ? (r.testo.match(/MIGLIORE [0-9.,]+ kg/) || ["-"])[0] : "-"));
  if (r && r.chips.length >= 2) {
    await p.locator("button:has-text('Squat')").last().click(); await p.waitForTimeout(800);
    r = await leggi();
    esito("cambiando esercizio cambia il grafico (Squat 140.6)", /140[.,]6 kg/.test(r.testo), (r.testo.match(/MIGLIORE [0-9.,]+ kg/) || ["-"])[0]);
  }
}

// ── sezione Schede pronta dopo l'invio
{
  const avviso = async () => (await p.locator("text=Programma inviato al cliente").count()) > 0;
  const stato = async () => await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("jpt_dc_v1") || "{}");
    return { schede: (s.schede||[]).map(x => (x.esercizi||[]).filter(e=>e.nome).length), salvate: (s.schedeSalvate||[]).length };
  });
  await p.setInputFiles("input[type=file][accept*=\"json\"]", BK1);
  await p.waitForTimeout(2500);
  await p.click("button:has-text('Schede')"); await p.waitForTimeout(1200);
  // A) inviato senza salvare: nessuna cancellazione, compare l'avviso
  await p.locator("button:has-text('📤 Cliente')").first().click(); await p.waitForTimeout(2500);
  esito("avviso dopo l'invio", await avviso());
  await p.click("button:has-text('Diario')"); await p.waitForTimeout(800);
  await p.click("button:has-text('Schede')"); await p.waitForTimeout(1200);
  const st1 = await stato();
  esito("i dati non salvati restano", st1.schede.join(",") === "3,3,4", st1.schede.join(","));
  esito("avviso ancora presente", await avviso());
  await p.click("button:has-text('Continua a modificare')"); await p.waitForTimeout(600);
  esito("«Continua a modificare» chiude l'avviso", !(await avviso()));
  // B) archiviato e poi inviato: al rientro si svuota da solo
  await p.locator("button:has-text('💾 Salva')").first().click(); await p.waitForTimeout(1300);
  await p.locator("button:has-text('💾 Salva')").last().click(); await p.waitForTimeout(1800);
  const st2 = await stato();
  esito("salvataggio: archivio pieno e Schede vuote", st2.salvate >= 1 && st2.schede.join(",") === "0", JSON.stringify(st2));
  await p.locator("button:has-text('📁 Salvate')").first().click(); await p.waitForTimeout(1000);
  await p.locator("button:has-text('Carica')").first().click(); await p.waitForTimeout(1600);
  esito("programma ricaricato dall'archivio", (await stato()).schede.join(",") === "3,3,4");
  await p.locator("button:has-text('📤 Cliente')").first().click(); await p.waitForTimeout(2500);
  esito("nessun avviso: e' gia' in archivio", !(await avviso()));
  await p.click("button:has-text('Diario')"); await p.waitForTimeout(800);
  await p.click("button:has-text('Schede')"); await p.waitForTimeout(1800);
  esito("al rientro la sezione e' vuota", (await stato()).schede.join(",") === "0", (await stato()).schede.join(","));
  const rip = p.locator("button:has-text('Ripristina')");
  esito("tasto Ripristina disponibile", (await rip.count()) === 1);
  if (await rip.count()) { await rip.first().click(); await p.waitForTimeout(1200);
    esito("il ripristino riporta il programma", (await stato()).schede.join(",") === "3,3,4", (await stato()).schede.join(",")); }
}

// ── archivio grande: i dati devono entrare anche quando lo spazio stringe
{
  const BACKUP = "/root/.claude/uploads/0a646203-5b6f-5b41-bb62-340633741835/37b46b8e-jacopspt_2026-11-24.json";
  if (require("fs").existsSync(BACKUP)) {
    for (const zavorra of [0, 2500, 4000]) {
      const c2 = await b.newContext({ viewport: { width: 1300, height: 900 } });
      const q = await c2.newPage();
      q.on("dialog", d => d.accept());
      await q.goto(APP, { waitUntil: "networkidle", timeout: 90000 });
      await q.waitForTimeout(2500);
      if (zavorra) await q.evaluate(kb => { try { localStorage.setItem("jpt_dc_v1_bak", "x".repeat(kb * 1024)); } catch (e) {} }, zavorra);
      await q.setInputFiles("input[type=file][accept*=\"json\"]", BACKUP);
      await q.waitForTimeout(5000);
      await q.reload({ waitUntil: "networkidle" }); await q.waitForTimeout(3000);
      // i dati possono stare su IndexedDB o in localStorage: conta che ci siano
      const n = await q.evaluate(() => (document.body.innerText.match(/su (\d+) atleti/) || [])[1] || "0");
      esito("backup da 2,5 MB con " + zavorra + " KB di zavorra: dati presenti dopo il riavvio", n === "11", n + " atleti");
      await c2.close();
    }
  } else esito("backup di prova disponibile", true, "saltato: file non presente");
}

// ── archivio su IndexedDB
{
  const leggiIdb = (pg) => pg.evaluate(() => new Promise(res => {
    try { const r = indexedDB.open("jacopspt", 1);
      r.onsuccess = () => { const db = r.result;
        if (!db.objectStoreNames.contains("stato")) return res({ store: false });
        const g = db.transaction("stato", "readonly").objectStore("stato").get("jpt_dc_v1");
        g.onsuccess = () => res({ presente: !!g.result, clienti: g.result ? (g.result.clienti||[]).length : 0,
          schede: g.result ? (g.result.schede||[]).length : 0 });
        g.onerror = () => res({ errore: 1 }); };
      r.onerror = () => res({ errore: 1 }); } catch (e) { res({ errore: String(e) }); }
  }));
  const BACKUP = "/root/.claude/uploads/0a646203-5b6f-5b41-bb62-340633741835/37b46b8e-jacopspt_2026-11-24.json";
  const PICCOLO = BK1;

  // archivio grande su IndexedDB, con localStorage pieno di zavorra
  {
    const c = await b.newContext({ viewport: { width: 1300, height: 900 } });
    const q = await c.newPage(); q.on("dialog", d => d.accept());
    await q.goto(APP, { waitUntil: "networkidle", timeout: 90000 }); await q.waitForTimeout(2500);
    if (require("fs").existsSync(BACKUP)) {
      await q.setInputFiles("input[type=file][accept*=\"json\"]", BACKUP);
      await q.waitForTimeout(5000);
      const d1 = await leggiIdb(q);
      esito("archivio grande salvato su IndexedDB", d1.presente && d1.clienti === 11, JSON.stringify(d1));
      await q.evaluate(() => { try { localStorage.setItem("zavorra", "x".repeat(4500*1024)); } catch (e) {} });
      await q.reload({ waitUntil: "networkidle" }); await q.waitForTimeout(4000);
      const n = await q.evaluate(() => (document.body.innerText.match(/su (\d+) atleti/) || [])[1] || "0");
      esito("si riapre anche con localStorage intasato", n === "11", n + " atleti");
    } else esito("backup grande disponibile", true, "saltato");
    await c.close();
  }
  // dati vecchi in localStorage: migrazione automatica
  {
    const c = await b.newContext({ viewport: { width: 1300, height: 900 } });
    const q = await c.newPage(); q.on("dialog", d => d.accept());
    const vecchio = PICCOLO.buffer.toString("utf8");
    await q.addInitScript(d => { try { localStorage.setItem("jpt_dc_v1", d); } catch (e) {} }, vecchio);
    await q.goto(APP, { waitUntil: "networkidle", timeout: 90000 }); await q.waitForTimeout(4000);
    const d2 = await leggiIdb(q);
    esito("dati vecchi migrati su IndexedDB", d2.presente && d2.schede === 3, JSON.stringify(d2));
    await c.close();
  }
  // senza IndexedDB si continua su localStorage come prima
  {
    const c = await b.newContext({ viewport: { width: 1300, height: 900 } });
    const q = await c.newPage(); q.on("dialog", d => d.accept());
    await q.addInitScript(() => { try { Object.defineProperty(window, "indexedDB", { get: () => undefined }); } catch (e) {} });
    await q.goto(APP, { waitUntil: "networkidle", timeout: 90000 }); await q.waitForTimeout(2500);
    await q.setInputFiles("input[type=file][accept*=\"json\"]", PICCOLO);
    await q.waitForTimeout(3500);
    await q.reload({ waitUntil: "networkidle" }); await q.waitForTimeout(3000);
    const sedute = await q.evaluate(() => { try { return (JSON.parse(localStorage.getItem("jpt_dc_v1")||"{}").schede||[]).length; } catch (e) { return -1; } });
    esito("senza IndexedDB funziona su localStorage", sedute === 3, sedute + " sedute");
    await c.close();
  }
}

// ── carichi che tornano dal cliente
{
  const risposta = { tipo: "jacopspt-risposta", v: 2, cliente: "Prova", data: "25/12/2026", logs: { A: { 0: ["80", "82", "84"].map((kg, i) => ({ esId: "a1", serieIdx: i, kg, rip: "8", rpe: "8" })) } } };
  const CARICHI = file("carichi-dal-cliente.json", risposta), PROG = BK1, fs2 = { readFileSync: (x) => x.buffer.toString("utf8") };
  {
    const apri = async (perm) => {
      const c = await b.newContext({ viewport: { width: 1400, height: 950 }, permissions: perm || [] });
      const q = await c.newPage();
      const dial = [];
      q.on("dialog", d => { dial.push(d.message().replace(/\s+/g, " ")); d.accept(); });
      await q.goto(APP, { waitUntil: "networkidle", timeout: 90000 }); await q.waitForTimeout(2500);
      await q.setInputFiles("input[type=file][accept*=\"json\"]", PROG);
      await q.waitForTimeout(4000);
      dial.length = 0;
      return { c, q, dial };
    };
    const caricaFile = async (q) => {
      const l = await q.evaluate(() => [...document.querySelectorAll("input[type=file]")].map(el => String((el.closest("label")||{}).innerText||"")));
      await q.locator("input[type=file]").nth(l.findIndex(x => /risposta/i.test(x))).setInputFiles(CARICHI);
      await q.waitForTimeout(3500);
    };
    const kg = async (q) => { await q.click("button:has-text('Diario')"); await q.waitForTimeout(1500);
      return q.evaluate(() => [...document.querySelectorAll("input[data-f='kg']")].map(i => i.value).filter(Boolean)); };

    // 1) programma aperto, Diario vuoto: entra senza fare domande
    { const { c, q, dial } = await apri();
      await q.click("button:has-text('Schede')"); await q.waitForTimeout(1200);
      await caricaFile(q);
      esito("carichi del cliente importati", JSON.stringify(await kg(q)) === JSON.stringify(["80","82","84"]));
      esito("nessuna domanda quando il Diario e vuoto", dial.length === 0, dial.join(" / ").slice(0, 60));
      await c.close(); }

    // 2) programma ricaricato dall archivio: l identificativo cambia, i carichi devono entrare lo stesso
    { const { c, q } = await apri();
      await q.click("button:has-text('Schede')"); await q.waitForTimeout(1200);
      await q.locator("button:has-text('💾 Salva')").first().click(); await q.waitForTimeout(1500);
      await q.locator("button:has-text('💾 Salva')").last().click(); await q.waitForTimeout(2500);
      await q.locator("button:has-text('📁 Salvate')").first().click(); await q.waitForTimeout(1200);
      await q.locator("button:has-text('Carica')").first().click(); await q.waitForTimeout(2000);
      await q.click("button:has-text('Schede')"); await q.waitForTimeout(1200);
      await caricaFile(q);
      esito("carichi riagganciati dopo il ricarico dall archivio", JSON.stringify(await kg(q)) === JSON.stringify(["80","82","84"]));
      await c.close(); }

    // 3) programma solo in archivio: propone di caricarlo e importa
    { const { c, q, dial } = await apri();
      await q.click("button:has-text('Schede')"); await q.waitForTimeout(1200);
      await q.locator("button:has-text('💾 Salva')").first().click(); await q.waitForTimeout(1500);
      await q.locator("button:has-text('💾 Salva')").last().click(); await q.waitForTimeout(2500);
      dial.length = 0;
      await q.click("button:has-text('Schede')"); await q.waitForTimeout(1200);
      await caricaFile(q); await q.waitForTimeout(1500);
      esito("riconosce il programma in archivio", dial.some(x => /non e' aperto|non è aperto/.test(x)), (dial[0]||"-").slice(0, 60));
      esito("dopo averlo caricato importa i carichi", JSON.stringify(await kg(q)) === JSON.stringify(["80","82","84"]));
      await c.close(); }

    // 4) valori diversi gia presenti: chiede, e rispetta la scelta
    { const { c, q, dial } = await apri();
      await q.click("button:has-text('Diario')"); await q.waitForTimeout(1500);
      await q.locator("input[data-f='kg']").nth(0).fill("999"); await q.waitForTimeout(900);
      dial.length = 0;
      await caricaFile(q);
      esito("avvisa dei valori diversi", dial.some(x => /valori diversi/.test(x)), (dial[0]||"-").slice(0, 70));
      esito("con OK mette quelli del cliente", (await kg(q))[0] === "80", JSON.stringify(await kg(q)));
      await c.close(); }

    // 5) un gesto solo: incolla dagli appunti
    { const { c, q } = await apri(["clipboard-read", "clipboard-write"]);
      const codice = "JPT-CAR " + Buffer.from(fs2.readFileSync(CARICHI, "utf8")).toString("base64");
      await q.evaluate(x => navigator.clipboard.writeText(x), codice);
      await q.click("button:has-text('Diario')"); await q.waitForTimeout(1500);
      const bott = q.locator("button:has-text('Incolla i carichi')");
      esito("pulsante «Incolla i carichi» presente", (await bott.count()) === 1);
      await bott.first().click(); await q.waitForTimeout(3000);
      esito("importa con un solo gesto", JSON.stringify(await kg(q)) === JSON.stringify(["80","82","84"]));
      await c.close(); }
  }
}

// ── il cliente manda i carichi con un tocco
{
  const DIR = "/tmp/prova-funzioni"; require("fs").mkdirSync(DIR, { recursive: true });
  const PROG = BK1, fs2 = require("fs");
  {
    // il coach mette il suo numero e genera la scheda
    const c1 = await b.newContext({ viewport: { width: 1400, height: 950 }, acceptDownloads: true });
    const q = await c1.newPage(); q.on("dialog", d => d.accept());
    await q.goto(APP, { waitUntil: "networkidle", timeout: 90000 }); await q.waitForTimeout(2500);
    await q.setInputFiles("input[type=file][accept*=\"json\"]", PROG); await q.waitForTimeout(4000);
    await q.click("button:has-text('Diario')"); await q.waitForTimeout(1500);
    const campo = q.locator("input[placeholder='es. 3331234567']");
    esito("campo del numero WhatsApp del coach", (await campo.count()) === 1);
    await campo.fill("3331234567"); await q.waitForTimeout(900);
    await q.click("button:has-text('Schede')"); await q.waitForTimeout(1200);
    const [dl] = await Promise.all([q.waitForEvent("download", { timeout: 30000 }),
      q.locator("button:has-text('📤 Cliente')").first().click()]);
    const scheda = DIR + "/scheda-prova-invio.html";
    await dl.saveAs(scheda);
    const testo = fs2.readFileSync(scheda, "utf8");
    const num = (testo.match(/"coachWa":"([^"]*)"/) || [])[1];
    esito("il numero viaggia dentro la scheda", num === "393331234567", String(num));
    await c1.close();

    // il cliente compila e manda
    const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true });
    const t2 = await c2.newPage(); t2.on("dialog", d => d.accept());
    const aperte = [];
    await t2.exposeFunction("__apri", u => aperte.push(u));
    await t2.addInitScript(() => { window.open = (u) => { window.__apri(u); return { focus() {} }; }; });
    await t2.goto("file://" + scheda, { waitUntil: "networkidle", timeout: 60000 }); await t2.waitForTimeout(2000);
    await t2.locator("button:has-text('Diario')").first().click(); await t2.waitForTimeout(1200);
    for (let i = 0; i < 3; i++) { await t2.locator("input[data-f='kg']").nth(i).fill(String(80 + i*2));
      await t2.locator("input[data-f='rip']").nth(i).fill("8"); await t2.waitForTimeout(120); }
    await t2.evaluate(() => window.scrollTo(0, 0));
    await t2.locator("button:has-text('Invia settimana')").first().click(); await t2.waitForTimeout(1200);
    const visti = (await t2.locator("button:visible").allInnerTexts()).map(x => x.replace(/\s+/g, " ").trim());
    const scelte = visti.filter(x => /Manda al coach|Copia|Scarica|tutte le settimane/.test(x));
    esito("il cliente vede un solo pulsante", scelte.length === 1 && /Manda al coach/.test(scelte[0]), JSON.stringify(scelte));
    await t2.locator("button:has-text('Manda al coach')").click(); await t2.waitForTimeout(1200);
    esito("porta dritto alla chat del coach", aperte.length === 1 && aperte[0].indexOf("wa.me/393331234567?text=JPT-CAR") >= 0, (aperte[0]||"-").slice(0, 55));
    await t2.locator("button:has-text('Altri modi')").click(); await t2.waitForTimeout(700);
    const dopo = (await t2.locator("button:visible").allInnerTexts()).map(x => x.replace(/\s+/g, " ").trim());
    esito("le altre strade restano disponibili", ["Copia il codice","Scarica il file","Manda tutte le settimane"].every(x => dopo.includes(x)), JSON.stringify(dopo.filter(x=>/Copia|Scarica|tutte/.test(x))));
    await c2.close();
  }
}

console.log(errs.length ? "\n✗ errori JS:\n  " + errs.join("\n  ") : "\nnessun errore JS");
await b.close();
process.exit(falliti || errs.length ? 1 : 0);
