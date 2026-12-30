import { createRequire } from "module";
import { avvia } from "./server-prova.mjs";
// La scheda appena creata sul computer arriva sul telefono: assegnata, ancora aperta, salvata senza cliente,
// e mentre il telefono mostra quella vecchia. Uso: node strumenti/prova-scheda-nuova.mjs
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const APP = "file:///home/user/training-app/JacopsPT.html", PW = "quattro parole a caso";
const srv = await avvia(); let ko = 0; const errs = [];
const ok = (n, c, x) => { if (!c) ko++; console.log((c ? "✓ " : "✗ ") + n + (x !== undefined && !c ? " — " + JSON.stringify(x).slice(0, 900) : "")); };
const b = await chromium.launch();
const inDb = (p) => p.evaluate(() => new Promise((r) => { const q = indexedDB.open("jacopspt", 1); q.onsuccess = () => { const g = q.result.transaction("stato").objectStore("stato").get("jpt_dc_v1"); g.onsuccess = () => { r(g.result); q.result.close(); }; }; }));
const scriviDb = (p, v) => p.evaluate((v) => new Promise((r) => { const q = indexedDB.open("jacopspt", 1); q.onsuccess = () => { const t = q.result.transaction("stato", "readwrite"); t.objectStore("stato").put(v, "jpt_dc_v1"); t.oncomplete = () => { q.result.close(); r(); }; }; }), v);
const occhio = (p) => { p.on("pageerror", (e) => errs.push(e.message.slice(0, 300))); p.on("dialog", (d) => d.accept()); };
const shot = async (p, n) => { if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO + "/" + n + ".png" }); };
const premi = async (p, a, id) => { await p.locator(`[data-a='${a}']${id ? `[data-id='${id}']` : ""}`).first().click(); await p.waitForTimeout(250); };
const fermo = async (p) => { await p.waitForFunction(() => !document.body.innerText.includes("Un momento…"), null, { timeout: 30000 }); await p.waitForTimeout(400); };
const telOra = async (p) => { await p.waitForTimeout(900); await premi(p, "menu"); await premi(p, "ora"); await p.waitForTimeout(600); await p.waitForFunction(() => (document.querySelector("[data-stato]") || { dataset: {} }).dataset.stato !== "lavoro", null, { timeout: 30000 }); await p.waitForTimeout(500); };
const nVer = () => JSON.parse(srv.db.get("jpt:bk:indice")).length;
const testo = (p) => p.innerText("main");

const A = await b.newContext({ viewport: { width: 1500, height: 1000 } }); A.setDefaultTimeout(8000);
let a = await A.newPage(); occhio(a); await a.goto(APP); await a.waitForTimeout(2500); await a.click("button:has-text('Schede')"); await a.waitForTimeout(1500);
const base = await inDb(a); await a.close(); const t = base.clienti[0], S0 = base.schede[0], E0 = S0.esercizi[0];
const sch = (id, nome, es) => ({ ...S0, id, nome, cardio: [], esercizi: es.map((n) => ({ ...E0, id: id + n, nome: n, gruppo: "Petto", settimane: E0.settimane.map((w, wi) => ({ serie: w.serie.map((x, i) => ({ ...x, id: id + n + wi + i, kg: "50", rip: "8", rpe: "7" })) })) })) });
base.clienti = [{ ...t, id: "c1", anag: { ...t.anag, nome: "Mario", cognome: "Rossi" } }, { ...t, id: "c2", anag: { ...t.anag, nome: "Anna", cognome: "Bianchi" } }];
base.schedeSalvate = [{ id: "p1", nome: "Vecchio", data: "10/12/2026", clienteId: "c1", atleta: "Rossi Mario", schede: [sch("o1", "Vecchia A", ["Panca vecchia"])] }];
base.schede = [sch("n1", "Nuova A", ["Squat nuovo"]), sch("n2", "Nuova B", ["Stacco nuovo"])]; base.activeId = "n1"; base.clienteId = "c1"; base.progDaId = ""; base.tab = "schede"; base.online = { url: srv.url, chiave: "" }; base._seq = 50;
{ const x = await A.newPage(); await x.goto("file:///home/user/training-app/test-stress.html"); await scriviDb(x, base); await x.evaluate(() => localStorage.clear()); await x.close(); }
a = await A.newPage(); occhio(a); await a.goto(APP); await a.waitForTimeout(3000);
await premi(a, "apri"); await premi(a, "vai", "attiva"); await a.fill("#bk_p1", PW); await a.fill("#bk_p2", PW); await a.fill("#bk_url", srv.url); await premi(a, "attiva"); await fermo(a); await premi(a, "chiudi");
const T = await b.newContext({ ...devices["Pixel 7"] }); T.setDefaultTimeout(8000); const p = await T.newPage(); occhio(p);
await p.goto(srv.url + "/?palestra=1"); await p.fill("#bk_p1", PW); await p.click("button:has-text('Entra')"); await p.waitForSelector("[data-a='cli']"); await p.waitForTimeout(1200);
await premi(p, "cli", "c1"); ok("telefono: si vede il programma assegnato", /Panca vecchia/.test(await testo(p)));
if (!process.env.SOLO_DIFETTO) { ok("e avvisa di quello ancora aperto sul computer", /da assegnare/.test(await testo(p)) && /Nuova A, Nuova B/.test(await testo(p)), await testo(p)); await shot(p, "s1-avviso"); }

// il telefono resta sulla pagina del cliente; il computer assegna
const assegna = async (modo, nome) => { await a.locator(`button[data-mode='${modo}']`).first().click(); await a.waitForTimeout(400); await a.locator("input[value='Le mie schede']").first().fill(nome); await a.locator(modo === "assegna" ? "button:has-text('Assegna a')" : "div:has(> button:text-is('Annulla')) > button:has-text('Salva')").last().click(); await a.waitForTimeout(400); };
await a.click("button:has-text('Schede')"); await a.waitForTimeout(400); const v0 = nVer(), t0 = Date.now(); await assegna("assegna", "Nuovo di dicembre");
while (nVer() === v0 && Date.now() - t0 < 70000) await a.waitForTimeout(250); const dopo = Date.now() - t0;
const visto = await p.waitForFunction(() => /Squat nuovo/.test(document.querySelector("main").innerText), null, { timeout: 40000 }).then(() => true, () => false);
ok("assegnata sul computer: il telefono fermo su quel cliente passa da solo alla nuova", visto, await testo(p)); await shot(p, "s2-nuova");
if (process.env.SOLO_DIFETTO) { console.log("  elenco sul telefono:", await p.locator("select[data-a='prog'] option").allInnerTexts()); await b.close(); srv.chiudi(); process.exit(0); }
ok("parte in pochi secondi", dopo < 9000, dopo);

// in mezzo a una seduta non si cambia da sotto le mani
await p.locator("input[data-f='kg']").first().fill("60");
let s = await inDb(a); s = null; const nuovaBozza = async (id, nome, es) => { await telOra(p); await a.waitForTimeout(1200); await a.reload(); await a.waitForTimeout(2500); const d = await inDb(a); await a.goto("file:///home/user/training-app/test-stress.html"); d.schede = [sch(id, nome, [es])]; d.activeId = id; d.progDaId = ""; d.progCli = "c1"; d.clienteId = "c1"; d.tab = "schede"; d._seq = (d._seq || 0) + 5; await scriviDb(a, d); await a.evaluate(() => ["jpt_dc_v1", "jpt_seq"].forEach((k) => localStorage.removeItem(k))); await a.goto(APP); await a.waitForTimeout(3500); await a.click("button:has-text('Schede')"); await a.waitForTimeout(400); };
await nuovaBozza("m1", "Terza A", "Trazioni terze"); await assegna("assegna", "Terzo"); await a.waitForTimeout(5000); await telOra(p);
ok("in mezzo a una seduta: resta dov'è e avvisa", /Squat nuovo/.test(await testo(p)) && /programma più nuovo: Terzo/.test(await testo(p)), await testo(p)); await shot(p, "s3-piu-nuovo");
await p.locator("[data-nuovo] button").click(); await p.waitForTimeout(300); ok("«Apri» porta al nuovo", /Trazioni terze/.test(await testo(p)) && !(await p.locator("[data-nuovo]").count()));

// carichi segnati sul programma ancora aperto, mentre il computer lo assegna
await nuovaBozza("q1", "Quarta A", "Affondi quarti"); await a.waitForTimeout(1000); await telOra(p); if (!(await p.locator("[data-nuovo]").count())) { await a.waitForTimeout(22000); await telOra(p); }
await p.locator("[data-nuovo] button").click(); await p.waitForTimeout(300); ok("si apre anche se non è assegnato", /Affondi quarti/.test(await testo(p)) && /ancora aperto sul computer/.test(await testo(p)), await testo(p));
await T.setOffline(true); await p.locator("input[data-f='kg']").first().fill("77"); await assegna("assegna", "Quarto"); await a.waitForTimeout(5000); await T.setOffline(false); await telOra(p); await p.waitForTimeout(800); await telOra(p); await a.bringToFront(); await a.waitForTimeout(1000); await premi(a, "apri"); await premi(a, "ora"); await fermo(a); await premi(a, "chiudi");
s = await inDb(a); const q = s.schedeSalvate.find((x) => x.nome === "Quarto"); ok("il carico finisce nel programma assegnato", q && q.diario && q.diario.logs[0][0][0].kg === "77" && !s.logs.q1, [q && q.diario, s.logs]);
ok("e il telefono continua da lì", (await p.locator("input[data-f='kg']").first().inputValue()) === "77" && /Quarto/.test(await testo(p)), await testo(p));

// salvata senza cliente: si assegna dal telefono
await nuovaBozza("z1", "Quinta A", "Dip quinti"); await a.locator("button[data-mode='salva']").first().click(); await a.waitForTimeout(400); await a.locator("input[value='Le mie schede']").first().fill("Quinto"); await a.locator("div:has(> button:text-is('Annulla')) > button:has-text('Salva')").last().click(); await a.waitForTimeout(1000); await premi(a, "apri"); await premi(a, "ora"); await fermo(a); await premi(a, "chiudi"); await telOra(p);
await premi(p, "liberi"); await shot(p, "s4-senza-cliente"); await premi(p, "assegna"); await p.waitForTimeout(500); ok("salvata senza cliente: assegnata dal telefono", /Dip quinti/.test(await testo(p)), await testo(p));
await telOra(p); await premi(a, "apri"); await premi(a, "ora"); await fermo(a); s = await inDb(a); ok("e il computer lo sa", s.schedeSalvate.find((x) => x.nome === "Quinto").clienteId === "c1");

// una richiesta che non finisce mai non blocca gli allineamenti dopo
if (!process.env.VELOCE) { let n = 0; await p.route("**/api/backup", (r) => (n++ ? r.continue() : undefined)); await premi(p, "menu"); await premi(p, "ora"); await p.waitForTimeout(43000); await p.waitForFunction(() => /Allineato/.test(document.querySelector("header").innerText), null, { timeout: 30000 }).catch(() => {}); ok("richiesta rimasta appesa: il telefono si riprende da solo", n > 1 && /Allineato/.test(await p.innerText("header")), [n, await p.innerText("header")]); }
ok("nessun errore JS", errs.length === 0, errs);
console.log(ko ? "✗ " + ko + " falliti" : "✓ tutto ok"); await b.close(); srv.chiudi(); process.exit(ko ? 1 : 0);
