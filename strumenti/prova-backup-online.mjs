import { createRequire } from "module";
import { avvia } from "./server-prova.mjs";
// Backup online cifrato: attivazione, ripristino da un computer nuovo, app vuota,
// finestra vecchia, due computer, senza internet, password, foto, spazio.
// Uso:  node strumenti/prova-backup-online.mjs      (FOTO=/percorso per gli screenshot, GRANDE=1 per un archivio oltre 900 KB)
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { daTenere } = require("../api/backup.js");
const APP = "file:///home/user/training-app/JacopsPT.html";
const PW = "quattro parole a caso", PW2 = "nuova frase segreta 9";
const srv = await avvia(); const db = srv.db;
let ko = 0; const errs = [];
const ok = (n, c, x) => { if (!c) ko++; console.log((c ? "✓ " : "✗ ") + n + (x !== undefined && !c ? " — " + JSON.stringify(x) : "")); };
const b = await chromium.launch();
const indice = () => JSON.parse(db.get("jpt:bk:indice") || "[]");
const apri = async (ctx) => { const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message.slice(0, 200))); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load|ERR_/.test(m.text())) errs.push("c: " + m.text().slice(0, 200)); }); p.on("dialog", (d) => { p.dialoghi = (p.dialoghi || []).concat(d.message()); d.accept(); }); await p.goto(APP, { waitUntil: "networkidle", timeout: 90000 }); await p.waitForTimeout(2000); return p; };
const nuovoPc = () => b.newContext({ viewport: { width: 1500, height: 1000 }, acceptDownloads: true }).then((c) => { c.setDefaultTimeout(8000); return c; });
const inDb = (p, k = "jpt_dc_v1") => p.evaluate((k) => new Promise((r) => { const q = indexedDB.open("jacopspt", 1); q.onsuccess = () => { const g = q.result.transaction("stato").objectStore("stato").get(k); g.onsuccess = () => { r(g.result); q.result.close(); }; }; }), k);
const scriviDb = (p, k, v) => p.evaluate(([k, v]) => new Promise((r) => { const q = indexedDB.open("jacopspt", 1); q.onsuccess = () => { const t = q.result.transaction("stato", "readwrite"); t.objectStore("stato").put(v, k); t.oncomplete = () => { q.result.close(); r(); }; }; }), [k, v]);
const foto = (p) => p.evaluate(() => new Promise((r) => { const q = indexedDB.open("jpt_media", 1); q.onupgradeneeded = () => q.result.createObjectStore("media"); q.onsuccess = () => { const s = q.result.transaction("media").objectStore("media"); const k = s.getAllKeys(), v = s.getAll(); v.onsuccess = async () => { const o = {}; for (let i = 0; i < k.result.length; i++) o[k.result[i]] = v.result[i].type + ":" + v.result[i].size + ":" + [...new Uint8Array(await v.result[i].slice(0, 20).arrayBuffer())].join(","); q.result.close(); r(o); }; }; }));
const mettiFoto = (p, k, seme, tipo = "image/jpeg", n = 50000) => p.evaluate(([k, seme, tipo, n]) => new Promise((r) => { const u = new Uint8Array(n).map((_, i) => (i * 7 + seme) % 251); const q = indexedDB.open("jpt_media", 1); q.onupgradeneeded = () => q.result.createObjectStore("media"); q.onsuccess = () => { const t = q.result.transaction("media", "readwrite"); t.objectStore("media").put(new Blob([u], { type: tipo }), k); t.oncomplete = () => { q.result.close(); r(); }; }; }), [k, seme, tipo, n]);
const premi = async (p, a, id) => { await p.locator(`[data-a='${a}']${id ? `[data-id='${id}']` : ""}`).first().click(); await p.waitForTimeout(300); };
const fermo = async (p) => { await p.waitForFunction(() => !document.body.innerText.includes("Un momento…"), null, { timeout: 30000 }); await p.waitForTimeout(500); };
const adesso = async (p) => { if (!(await p.locator("[data-bk]").count())) await premi(p, "apri"); await premi(p, "ora"); await fermo(p); };
const rinomina = async (p, nome) => { if (await p.locator("[data-bk]").count()) await premi(p, "chiudi"); await p.click("button:has-text('Atleta')"); await p.waitForTimeout(500); const el = p.locator("input[data-k='anag.nome']:visible").first(); await el.fill(nome); await p.waitForTimeout(1300); };
const testo = (p) => p.locator("[data-bk]").innerText();
const shot = async (p, n) => { if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO + "/" + n + ".png" }); };

// --- computer A, con due clienti e foto
const A = await nuovoPc(); let a = await apri(A);
await premi(a, "apri"); await premi(a, "vai", "attiva");
await a.fill("#bk_p1", PW); await a.fill("#bk_p2", PW); await a.fill("#bk_url", srv.url); await premi(a, "attiva"); await fermo(a);
ok("app vuota: non si attiva e non carica niente", !db.has("jpt:bk:cfg") && /vuota/.test(await testo(a)), await testo(a));
await premi(a, "chiudi");
await a.click("button:has-text('Schede')"); await a.waitForTimeout(1500);
const base = await inDb(a); const t = base.clienti[0];
base.clienti = [{ ...t, id: "c1", anag: { ...t.anag, nome: "Mario", cognome: "Rossi" } }, { ...t, id: "c2", anag: { ...t.anag, nome: "Anna", cognome: "Bianchi" } }];
base.clienteId = "c1"; base.schedeSalvate = [{ id: "p1", nome: "Forza A", data: "10/12/2026", clienteId: "c1", schede: base.schede }];
if (process.env.GRANDE) base.schedeSalvate[0].peso = Array.from({ length: 60000 }, () => Math.random().toString(36)).join(" "); // archivio oltre i 900 KB
base.online = { url: srv.url, chiave: "" }; base.coachWa = "3330001112"; base.benvFrase = { c1: "ciao" }; base._seq = 50;
await a.close();
{ const x = await A.newPage(); await x.goto("file:///home/user/training-app/test-stress.html"); await scriviDb(x, "jpt_dc_v1", base); await x.evaluate(() => localStorage.clear());
  await mettiFoto(x, "c1|0|front", 1); await mettiFoto(x, "ci|c1|x|1", 2); await mettiFoto(x, "c1|0|video", 3, "video/mp4"); await x.close(); }
a = await apri(A);
let st = await inDb(a); ok("dati di partenza caricati", st.clienti.length === 2 && st.clienti[0].anag.cognome === "Rossi", st.clienti.length);
ok("prima dell'attivazione online non c'è niente", ![...db.keys()].some((k) => k.startsWith("jpt:bk")));
await shot(a, "1-intestazione"); await premi(a, "apri"); await shot(a, "2-spento"); await premi(a, "vai", "attiva");
await a.fill("#bk_p1", "corta"); await a.fill("#bk_p2", "corta"); await premi(a, "attiva"); ok("password corta rifiutata", /almeno 10/.test(await testo(a)));
await a.fill("#bk_p1", PW); await a.fill("#bk_p2", PW + "x"); await premi(a, "attiva"); ok("password diverse rifiutate", /non sono uguali/.test(await testo(a)));
await a.fill("#bk_p2", PW); await shot(a, "3-attiva"); await premi(a, "attiva"); await fermo(a); await a.waitForTimeout(800);
ok("attivato: dati al sicuro", /al sicuro online/.test(await testo(a)), await testo(a)); await shot(a, "4-attivo");
let ix = indice();
ok("una versione: 2 clienti, 1 scheda, 2 foto", ix.length === 1 && ix[0].n.cli === 2 && ix[0].n.sch === 1 && ix[0].n.foto === 2, ix);
ok("foto caricate, video escluso e detto", Object.keys(db.get("jpt:bk:foto")).length === 2 && /1 video/.test(await testo(a)));
const tuttoDb = [...db.entries()].filter(([k]) => k.startsWith("jpt:bk")).map(([k, v]) => k + JSON.stringify(v)).join("");
const cfgA = await inDb(a, "jpt_backup"); st = await inDb(a);
ok("online niente nomi, password o chiavi in chiaro", !/Rossi|Mario|Bianchi|quattro parole|c1\|0/.test(tuttoDb) && !tuttoDb.includes(cfgA.dek) && !tuttoDb.includes(st.online.chiave));
ok("la password non resta nei dati del computer", !JSON.stringify([st, cfgA]).includes(PW) && st.bk === undefined);
const [dl] = await Promise.all([a.waitForEvent("download"), premi(a, "foglio")]); const fg = require("fs").readFileSync(await dl.path(), "utf8");
ok("foglio di recupero: sito sì, password no", fg.includes(srv.url) && !fg.includes(PW));
await adesso(a); ok("niente di cambiato: nessuna copia in più", indice().length === 1, indice().length);

// --- modifica e giro automatico
await rinomina(a, "Marione"); 
await a.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
await a.waitForTimeout(3000); ok("cambio finestra dopo una modifica: backup da solo", indice().length === 2, indice().length);
await a.evaluate(() => { delete document.visibilityState; });

const T1 = await A.newPage(); await T1.addInitScript(() => { const o = window.setTimeout; window.setTimeout = (f, ms, ...r) => o(f, ms >= 20000 ? ms / 60 : ms, ...r); }); await a.close();
await T1.goto(APP, { waitUntil: "networkidle" }); await T1.waitForTimeout(7000); const nT = indice().length; await rinomina(T1, "Timer"); await T1.waitForTimeout(3500);
ok("lavorando, il backup parte da solo dopo un po'", indice().length === nT + 1, [nT, indice().length]); await T1.close(); a = await apri(A); await a.waitForTimeout(6000); // passa il controllo di avvio

// --- server che risponde ma la risposta si perde
await rinomina(a, "Mario3"); let persa = 0;
await A.route("**/api/backup", async (r) => { const d = JSON.parse(r.request().postData()); if (d.azione === "salva" && !persa) { persa = 1; await r.fetch(); return r.abort(); } return r.continue(); });
await adesso(a); ok("risposta persa: lo dice", /internet/i.test(await testo(a)), await testo(a));
await adesso(a); ok("risposta persa: si riprende senza falso conflitto", /al sicuro/.test(await testo(a)), await testo(a)); await A.unroute("**/api/backup");
// --- senza internet
await rinomina(a, "Mario4"); await A.setOffline(true); await adesso(a); const nOff = indice().length;
ok("senza internet: avvisa e l'app funziona", /internet/i.test(await testo(a)));
await A.setOffline(false); await a.waitForTimeout(3000); ok("torna internet: parte da solo", indice().length === nOff + 1 && /al sicuro/.test(await testo(a)), indice().length);

// --- computer rotto: B nuovo, solo password
const B = await nuovoPc(); let bb = await apri(B);
await premi(bb, "apri"); await premi(bb, "vai", "ripristina"); await bb.fill("#bk_url", srv.url); await bb.fill("#bk_p1", "sbagliata123"); await premi(bb, "cerca"); await fermo(bb);
ok("password sbagliata rifiutata", /Password sbagliata/.test(await testo(bb)), await testo(bb));
await bb.fill("#bk_p1", "  " + PW + " "); await premi(bb, "cerca"); await fermo(bb); await shot(bb, "5-scegli");
ok("elenco dei backup", (await bb.locator("[data-a='ripristina']").count()) === indice().length);
await premi(bb, "ripristina"); await fermo(bb); await bb.waitForTimeout(1500);
let sb = await inDb(bb); st = await inDb(a);
ok("computer nuovo: clienti e schede tornati", sb.clienti.length === 2 && sb.clienti[0].anag.nome === "Mario4" && sb.schedeSalvate[0].nome === "Forza A", sb.clienti.map((c) => c.anag.nome));
ok("tornate anche chiave, numero WhatsApp e frasi", sb.online.chiave === st.online.chiave && sb.coachWa === "3330001112" && sb.benvFrase && sb.benvFrase.c1 === "ciao", [sb.coachWa, sb.benvFrase]);
const UI = ["_seq", "builder", "tab", "activeId", "clienteId", "bk", "theme"]; const diff = Object.keys(st).filter((k) => !UI.includes(k) && JSON.stringify(st[k]) !== JSON.stringify(sb[k]));
ok("tutti i campi uguali al computer vecchio", diff.length === 0, diff);
const fa = await foto(a), fb = await foto(bb); ok("foto identiche", fa["c1|0|front"] === fb["c1|0|front"] && fa["ci|c1|x|1"] === fb["ci|c1|x|1"] && !fb["c1|0|video"], fb);
ok("B continua da solo con i backup", /al sicuro/.test(await testo(bb)) && indice()[0].n.foto === 2, await testo(bb));
await bb.close(); bb = await apri(B); ok("dopo il riavvio i dati ci sono", (await inDb(bb)).clienti.length === 2);

// --- due computer: A è rimasto indietro
await rinomina(bb, "DaB"); await adesso(bb); const daB = indice()[0].id;
await rinomina(a, "DaA"); await adesso(a);
ok("A non copre il backup di B: chiede quale tenere", indice()[0].id === daB && (await a.locator("[data-sy]").count()) === 1 && /DaA[\s\S]*DaB/.test(await a.innerText("[data-sy]"))); await shot(a, "6-conflitto");
const scegli = async (p, v) => { await p.locator(`[data-sy] [data-a='uno'][data-v='${v}']`).click(); await p.locator("[data-sy] [data-a='ok']").click(); await p.waitForFunction(() => !document.querySelector("[data-sy]"), null, { timeout: 15000 }); await p.waitForTimeout(500); };
await scegli(a, "suo"); st = await inDb(a); ok("A prende i dati di B", st.clienti[0].anag.nome === "DaB", st.clienti[0].anag.nome);
ok("e quelli di A restano in una copia su A", (await inDb(a, "jpt_prima_unione")).dati.clienti[0].anag.nome === "DaA");
await rinomina(bb, "B2"); await adesso(bb); ok("cambiato solo su B: nessuna domanda", /al sicuro/.test(await testo(bb)) && !(await bb.locator("[data-sy]").count()), await testo(bb));
await rinomina(a, "A3"); await adesso(a); ok("cambiato su tutti e due: chiede", (await a.locator("[data-sy]").count()) === 1); await scegli(a, "mio"); ok("A: tieni questi", (await inDb(a)).clienti[0].anag.nome === "A3");
await adesso(bb); ok("e B si allinea", (await inDb(bb)).clienti[0].anag.nome === "A3", (await inDb(bb)).clienti[0].anag.nome);
// senza la base per confrontare (dati di una versione vecchia, copia online già eliminata) resta la scelta fra i due backup interi
await rinomina(bb, "B4"); await adesso(bb); { const c = await inDb(a, "jpt_backup"); await scriviDb(a, "jpt_sync_base", null); db.delete("jpt:bk:v:" + c.base); } await rinomina(a, "A4"); await adesso(a);
ok("senza base: chiede quale backup tenere", /altro computer/.test(await testo(a)) && (await inDb(a)).clienti[0].anag.nome === "A4", await testo(a)); const daB4 = indice()[0].id;
await premi(a, "ripristina", daB4); await fermo(a); await a.waitForTimeout(800); ok("A prende il backup di B, il suo resta nell'elenco", (await inDb(a)).clienti[0].anag.nome === "B4" && indice()[0].id !== daB4, indice()[0]);
await a.close(); if (await bb.locator("[data-bk]").count() === 0) await premi(bb, "apri");

// --- finestra vecchia sullo stesso computer
await premi(bb, "chiudi"); const b2 = await apri(B); await rinomina(b2, "Fresca");
await bb.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); }); await bb.waitForTimeout(1500);
ok("la finestra vecchia si aggiorna da sola", (await bb.locator("input[data-k='anag.nome']:visible").first().inputValue()) === "Fresca");
await rinomina(b2, "Fresca2"); await bb.close({ runBeforeUnload: true }); await b2.waitForTimeout(1500);
ok("chiuderla non rimette i dati vecchi", (await inDb(b2)).clienti[0].anag.nome === "Fresca2", (await inDb(b2)).clienti[0].anag.nome);
bb = await apri(B); await rinomina(b2, "Fresca3"); await bb.locator("[data-a='apri']").click(); await bb.waitForTimeout(1500);
ok("un avviso in una finestra vecchia non salva", (await inDb(b2)).clienti[0].anag.nome === "Fresca3", (await inDb(b2)).clienti[0].anag.nome); await premi(bb, "ora"); await fermo(bb);
ok("dalla finestra vecchia parte comunque il dato giusto", (await inDb(b2)).clienti[0].anag.nome === "Fresca3" && indice()[0].n.cli === 2);

// --- dati spariti: la copia buona è protetta e l'app vuota non copre
const s2 = await inDb(b2); const buona = indice()[0].id; await b2.close(); await bb.close();
const metti = async (S) => { const x = await B.newPage(); await x.goto("file:///home/user/training-app/test-stress.html"); await scriviDb(x, "jpt_dc_v1", S); await x.evaluate((n) => { localStorage.clear(); localStorage.setItem("jpt_seq", n); }, String(S._seq)); await x.close(); };
await metti({ ...s2, clienti: s2.clienti.slice(0, 1), _seq: s2._seq + 5 }); bb = await apri(B); await adesso(bb);
ok("cliente sparito: la versione completa è protetta 90 giorni", indice()[0].n.cli === 1 && indice().find((v) => v.id === buona).pin > Date.now() + 80 * 864e5, indice().slice(0, 2)); await bb.close();
const nV = indice().length; await metti({ ...s2, clienti: [t], schede: [{ ...base.schede[0], esercizi: [] }], schedeSalvate: [], cartella: [], _seq: s2._seq + 20 }); bb = await apri(B); await adesso(bb);
ok("app vuota: il backup online non si tocca", indice().length === nV && /vuota/.test(await testo(bb)), await testo(bb));
await premi(bb, "versioni"); await fermo(bb); await premi(bb, "ripristina", buona); await fermo(bb); ok("dall'elenco torno alla versione buona", (await inDb(bb)).clienti.length === 2);

// --- password cambiata
await premi(bb, "vai", "password"); await bb.fill("#bk_p1", PW2); await bb.fill("#bk_p2", PW2); await premi(bb, "password"); await fermo(bb);
const C = await nuovoPc(); const c = await apri(C); await premi(c, "apri"); await premi(c, "vai", "ripristina"); await c.fill("#bk_url", srv.url);
await c.fill("#bk_p1", PW); await premi(c, "cerca"); await fermo(c); ok("la vecchia password non vale più", /Password sbagliata/.test(await testo(c)));
await c.fill("#bk_p1", PW2); await premi(c, "cerca"); await fermo(c); await premi(c, "ripristina", buona); await fermo(c); ok("con la nuova si apre anche un backup fatto prima", (await inDb(c)).clienti.length === 2);

// --- server: accessi, tentativi, spazio, pulizia
const post = (d, ip) => fetch(srv.url + "/api/backup", { method: "POST", headers: { "Content-Type": "application/json", "x-real-ip": ip || "9.9.9.9" }, body: JSON.stringify(d) }).then(async (r) => ({ s: r.status, j: await r.json() }));
const X = "x".repeat(32), ID = "a".repeat(22);
for (const az of ["attiva", "password", "elenco", "salva", "foto", "leggi", "prendi"]) { const r = await post({ azione: az, chiave: X, id: ID, m: ID, dati: "AAAA" }); ok("senza chiave: " + az + " rifiutato", r.s === 403, r); }
let u; for (let i = 0; i < 11; i++) u = await post({ azione: "entra", prova: "p".repeat(44) }, "1.2.3.4"); ok("dopo 10 errori si ferma", u.s === 429, u);
ok("e non blocca gli altri", (await post({ azione: "entra", prova: "p".repeat(44) }, "5.6.7.8")).s === 403);
const chiave = (await inDb(c)).online.chiave, kid = cfgA.kid;
ok("attivare due volte non cancella", (await post({ azione: "attiva", chiave, salt: "AAAA", iter: 600000, dek: "AAAA", kid, prova: "p".repeat(44) })).j.errore === "esiste");
db.get("jpt:bk:foto").finta1234567890123456 = "149999999"; ok("spazio foto finito: rifiuta", (await post({ azione: "foto", chiave, kid, m: ID, dati: "AAAAAAAA" })).s === 507); delete db.get("jpt:bk:foto").finta1234567890123456;
await post({ azione: "foto", chiave, kid, m: "orfana0000000000000000", dati: "AAAA" });
for (let i = 0; i < 25; i++) { const r = await post({ azione: "salva", chiave, kid, id: "prova" + String(i).padStart(17, "0"), base: indice()[0].id, dati: "AAAA", foto: [], n: { cli: 2, sch: 1 } }); if (r.s !== 200) { ok("salva in serie", false, r); break; } }
ok("restano poche versioni, le protette sì", indice().length <= 18 && indice().some((v) => v.id === buona), indice().length);
ok("niente avanzi in archivio", [...db.keys()].filter((k) => k.startsWith("jpt:bk:v:")).length === indice().length && !db.has("jpt:bk:m:orfana0000000000000000"));
const G = 864e5, oggi = Date.now(); const anno = Array.from({ length: 365 * 4 }, (_, i) => ({ id: "v" + i, ts: oggi - i * G / 4 })); const T = daTenere(anno, oggi); const eta = [...T].map((x) => +x.slice(1) / 4);
ok("un anno di backup: ~35 versioni, fino a 12 settimane", T.size > 20 && T.size < 45 && Math.max(...eta) > 70 && Math.max(...eta) < 85, [T.size, Math.max(...eta)]);
ok("nessun errore JS", errs.length === 0, errs);
console.log(ko ? "✗ " + ko + " falliti" : "✓ tutto ok");
await b.close(); srv.chiudi(); process.exit(ko ? 1 : 0);
