import { createRequire } from "module";
import { avvia } from "./server-prova.mjs";
// App dal telefono in palestra: stessi dati su telefono e computer, modifiche contemporanee, scelte,
// foto, senza internet, uscita. Uso: node strumenti/prova-telefono.mjs   (FOTO=/percorso per gli screenshot)
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const APP = "file:///home/user/training-app/JacopsPT.html", PW = "quattro parole a caso";
const srv = await avvia(); let ko = 0; const errs = [];
const ok = (n, c, x) => { if (!c) ko++; console.log((c ? "✓ " : "✗ ") + n + (x !== undefined && !c ? " — " + JSON.stringify(x) : "")); };
const b = await chromium.launch();
const inDb = (p, k = "jpt_dc_v1") => p.evaluate((k) => new Promise((r) => { const q = indexedDB.open("jacopspt", 1); q.onsuccess = () => { const g = q.result.transaction("stato").objectStore("stato").get(k); g.onsuccess = () => { r(g.result); q.result.close(); }; }; }), k);
const scriviDb = (p, k, v) => p.evaluate(([k, v]) => new Promise((r) => { const q = indexedDB.open("jacopspt", 1); q.onsuccess = () => { const t = q.result.transaction("stato", "readwrite"); t.objectStore("stato").put(v, k); t.oncomplete = () => { q.result.close(); r(); }; }; }), [k, v]);
const fotoK = (p) => p.evaluate(() => new Promise((r) => { const q = indexedDB.open("jpt_media", 1); q.onupgradeneeded = () => q.result.createObjectStore("media"); q.onsuccess = () => { const g = q.result.transaction("media").objectStore("media").getAllKeys(); g.onsuccess = () => { r(g.result); q.result.close(); }; }; }));
const occhio = (p) => { p.on("pageerror", (e) => errs.push(e.message.slice(0, 300))); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load|ERR_|net::/.test(m.text())) errs.push("c: " + m.text().slice(0, 300)); }); p.on("dialog", (d) => { p.dialoghi = (p.dialoghi || []).concat(d.message()); d.accept(); }); };
const shot = async (p, n) => { if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO + "/" + n + ".png" }); };
const premi = async (p, a, id) => { await p.locator(`[data-a='${a}']${id ? `[data-id='${id}']` : ""}`).first().click(); await p.waitForTimeout(250); };
const fermo = async (p) => { await p.waitForFunction(() => !document.body.innerText.includes("Un momento…"), null, { timeout: 30000 }); await p.waitForTimeout(400); };
const pcOra = async (p) => { await p.waitForTimeout(900); if (await p.locator("[data-sy]").count()) return; if (!(await p.locator("[data-bk]").count())) await premi(p, "apri"); await premi(p, "ora"); await fermo(p); if (!(await p.locator("[data-sy]").count()) && (await p.locator("[data-bk]").count())) await premi(p, "chiudi"); };
const telOra = async (p) => { await p.waitForTimeout(900); await premi(p, "menu"); await premi(p, "ora"); await p.waitForTimeout(600); await p.waitForFunction(() => !["lavoro"].includes((document.querySelector("[data-stato]") || { dataset: {} }).dataset.stato), null, { timeout: 30000 }); await p.waitForTimeout(500); };
const serie = (p, es, i, f) => p.locator(`section[data-es='${es}'] [data-i='${i}'][data-f='${f}']`);
const kgIn = (st, sc, w, es, i) => { const l = (((st.logs || {})[sc] || {})[w] || []).find((x) => x.esId === es && x.serieIdx === i); return l && l.kg; };
const kgSalv = (st, w, es, i) => { const d = (st.schedeSalvate.find((x) => x.id === "p1") || {}).diario; const l = d && ((d.logs[0] || {})[w] || []).find((x) => x.esId === es && x.serieIdx === i); return l && l.kg; };

// --- computer con due clienti e un programma di due sedute
const A = await b.newContext({ viewport: { width: 1500, height: 1000 } }); A.setDefaultTimeout(8000);
let a = await A.newPage(); occhio(a); await a.goto(APP); await a.waitForTimeout(2500); await a.click("button:has-text('Schede')"); await a.waitForTimeout(1500);
const base = await inDb(a); await a.close(); const t = base.clienti[0], S0 = base.schede[0], E0 = S0.esercizi[0];
const es = (id, nome, kg) => ({ ...E0, id, nome, gruppo: "Petto", note: id === "e1" ? "Scapole addotte" : "", settimane: E0.settimane.map((w, wi) => ({ serie: w.serie.map((x, i) => ({ ...x, id: id + wi + i, kg: String(kg + wi * 2.5), rip: "8", rpe: "7" })) })) });
const P1 = [{ ...S0, id: "sA", nome: "Seduta A", esercizi: [es("e1", "Panca piana", 60), es("e2", "Rematore bilanciere", 50)], cardio: [] }, { ...S0, id: "sB", nome: "Seduta B", esercizi: [es("e3", "Squat", 80)], cardio: [] }];
base.clienti = [{ ...t, id: "c1", anag: { ...t.anag, nome: "Mario", cognome: "Rossi", sesso: "M", telefono: "3331234567" }, problemi: "Ernia L5-S1" }, { ...t, id: "c2", anag: { ...t.anag, nome: "Anna", cognome: "Bianchi" } }];
base.schede = [{ ...S0, esercizi: [{ ...E0, nome: "" }] }]; base.clienteId = "c2"; base.schedeSalvate = [{ id: "p1", nome: "Forza base", data: "10/12/2026", clienteId: "c1", atleta: "Rossi Mario", schede: P1 }];
base.online = { url: srv.url, chiave: "" }; base._seq = 50;
{ const x = await A.newPage(); await x.goto("file:///home/user/training-app/test-stress.html"); await scriviDb(x, "jpt_dc_v1", base); await x.evaluate(() => localStorage.clear()); await x.close(); }
const T = await b.newContext({ ...devices["Pixel 7"] }); T.setDefaultTimeout(8000); let p = await T.newPage(); occhio(p);
await p.goto(srv.url + "/?palestra=1"); await p.waitForSelector("#bk_p1");
await p.fill("#bk_p1", PW); await p.click("button:has-text('Entra')"); await fermo(p); ok("senza backup acceso: dice cosa fare", /non è ancora attivo/.test(await p.innerText("body")), await p.innerText("body"));
a = await A.newPage(); occhio(a); await a.goto(APP); await a.waitForTimeout(3000);
await premi(a, "apri"); await premi(a, "vai", "attiva"); await a.fill("#bk_p1", PW); await a.fill("#bk_p2", PW); await a.fill("#bk_url", srv.url); await premi(a, "attiva"); await fermo(a);
await premi(a, "vai", "telefono"); ok("computer: istruzioni per il telefono", /palestra=1/.test(await a.innerText("[data-bk]"))); await shot(a, "pc-telefono"); await premi(a, "chiudi");

// --- ingresso dal telefono
await shot(p, "1-ingresso"); await p.fill("#bk_p1", "sbagliata123"); await p.click("button:has-text('Entra')"); await fermo(p); ok("password sbagliata rifiutata", /Password sbagliata/.test(await p.innerText("body")));
const nV = JSON.parse(srv.db.get("jpt:bk:indice")).length;
await p.fill("#bk_p1", PW); await p.click("button:has-text('Entra')"); await p.waitForSelector("[data-a='cli']"); await p.waitForTimeout(1500);
ok("i clienti ci sono tutti", (await p.locator("[data-a='cli']").count()) === 2 && /Allineato/.test(await p.innerText("header")), await p.innerText("body")); await shot(p, "2-clienti");
ok("entrare non crea copie in più", JSON.parse(srv.db.get("jpt:bk:indice")).length === nV, JSON.parse(srv.db.get("jpt:bk:indice")).length);
await p.fill("[data-a='q']", "rossi ma"); ok("ricerca cliente", (await p.locator("[data-a='cli']").count()) === 1); await premi(p, "cli", "c1");
ok("scheda del giorno: settimana 1, seduta A", /Settimana 1/.test(await p.innerText("main")) && (await p.locator("[data-a='seduta'].on").innerText()) === "Seduta A" && /Panca piana/.test(await p.innerText("main")));

// --- carichi dal telefono, programma NON aperto sul computer
await serie(p, "e1", 0, "kg").fill("61"); await serie(p, "e1", 0, "rip").fill("8"); await p.locator("section[data-es='e1'] [data-a='fatta']").nth(1).click(); await p.locator("section[data-es='e1'] [data-a='nota']").click(); await p.locator("section[data-es='e1'] textarea").fill("sella al 4");
await shot(p, "3-scheda"); await p.waitForFunction(() => /Allineato/.test(document.querySelector("header").innerText), null, { timeout: 25000 }); // da solo
await pcOra(a); let sa = await inDb(a), sp = await inDb(p);
ok("carichi e nota arrivano al computer da soli", kgSalv(sa, 0, "e1", 0) === "61" && kgSalv(sa, 0, "e1", 1) === "60" && sa.schedeSalvate[0].diario.segnal[0][0].e1.tips === "sella al 4", sa.schedeSalvate[0].diario);
ok("il computer resta sul suo cliente", sa.clienteId === "c2");
// il computer apre il programma: trova i carichi del telefono
await a.click("button:has-text('Salvate')"); await a.locator("[data-id='p1']:has-text('Carica'),[data-id='p1']:has-text('Apri')").first().click(); await a.waitForTimeout(1200); sa = await inDb(a);
ok("aprendo il programma i carichi sono nel Diario", sa.progDaId === "p1" && kgIn(sa, sa.schede[0].id, 0, "e1", 0) === "61", [sa.progDaId, sa.logs]);

// --- insieme: il telefono non sa ancora che il computer l'ha aperto
await a.click("button:has-text('Diario')"); await a.waitForTimeout(600); const lk = a.locator("input[data-e='e2'][data-i='0'][data-f='kg']").first(); await lk.fill("52"); 
await serie(p, "e1", 2, "kg").fill("63"); await pcOra(a); await telOra(p); await pcOra(a); sa = await inDb(a); sp = await inDb(p);
ok("serie diverse segnate insieme: ci sono tutte, sul computer", kgIn(sa, sa.schede[0].id, 0, "e1", 2) === "63" && kgIn(sa, sa.schede[0].id, 0, "e2", 0) === "52" && kgIn(sa, sa.schede[0].id, 0, "e1", 0) === "61", sa.logs);
ok("e sul telefono", (await serie(p, "e2", 0, "kg").inputValue()) === "52" && (await serie(p, "e1", 2, "kg").inputValue()) === "63");
ok("nessuna domanda inutile", !(await p.locator("[data-sy]").count()) && !(await a.locator("[data-sy]").count()));

// --- la stessa serie in due modi
await lk.fill("55"); await serie(p, "e2", 0, "kg").fill("57,5"); await serie(p, "e2", 1, "kg").fill("50"); await pcOra(a); await telOra(p);
ok("stessa serie cambiata due volte: chiede", await p.locator("[data-sy]").count() === 1); const q = await p.locator("[data-sy]").innerText(); await shot(p, "4-scelta");
ok("la domanda dice cliente, esercizio e valori", /Rossi Mario/.test(q) && /Rematore/.test(q) && /57,5/.test(q) && /55/.test(q) && /Forza base/.test(q), q);
ok("una sola domanda, il resto si unisce", (await p.locator("[data-voce]").count()) === 1);
await premi(p, "dopo"); await serie(p, "e1", 0, "rpe").fill("8"); await p.waitForTimeout(900); ok("«Decido dopo»: si continua a lavorare", (await inDb(p)) && /Scegli/.test(await p.innerText("header")));
await p.locator("[data-stato]").click(); await p.locator("[data-sy] [data-v='mio'][data-a='uno']").click(); await p.locator("[data-sy] [data-a='ok']").click(); await p.waitForTimeout(3000); await pcOra(a); sa = await inDb(a);
ok("vince la scelta fatta, il resto arriva", kgIn(sa, sa.schede[0].id, 0, "e2", 0) === "57,5" && kgIn(sa, sa.schede[0].id, 0, "e2", 1) === "50" && !(await p.locator("[data-sy]").count()), sa.logs);
// la scelta dal computer, prendendo il telefono
await serie(p, "e2", 0, "kg").fill("60"); await telOra(p); await lk.fill("58"); await pcOra(a); ok("chiede anche sul computer", await a.locator("[data-sy]").count() === 1); await shot(a, "pc-scelta");
await a.locator("[data-sy] [data-v='suo'][data-a='uno']").click(); await a.locator("[data-sy] [data-a='ok']").click(); await a.waitForTimeout(3000); sa = await inDb(a); ok("computer: tiene quello del telefono", kgIn(sa, sa.schede[0].id, 0, "e2", 0) === "60" && (await lk.inputValue()) === "60", await lk.inputValue());

// --- misure e check-in dal telefono, anagrafica dal computer
await telOra(p); await premi(p, "sez"); await p.locator("nav [data-v='misure']").click(); await p.locator("[data-k='peso']").fill("82,4"); await p.click("button:has-text('Salva check-in')");
for (const [i, v] of [[0, 12], [1, 20], [2, 11], [3, 14], [4, 10], [5, 15], [6, 9]]) await p.locator(`[data-k='pliche.${i}.inizio']`).fill(String(v));
await p.locator("[data-k='circonf.0.inizio']").fill("92"); await shot(p, "5-misure"); 
await a.click("button:has-text('Atleta')"); await a.waitForTimeout(500); await a.locator("input[data-k='anag.nome']:visible").first().fill("Mariolino"); await pcOra(a); await telOra(p); await pcOra(a); sa = await inDb(a); const c1 = sa.clienti.find((x) => x.id === "c1");
ok("check-in, pliche e nome cambiato insieme: tutto unito", c1.anag.nome === "Mariolino" && c1.checkin.length === 1 && c1.checkin[0].peso === "82,4" && c1.pliche[1].inizio === "20" && c1.circonf[0].inizio === "92" && c1.antro.pesoAttuale === "82,4", [c1.anag.nome, c1.checkin, c1.pliche[1]]);

// --- foto
await p.locator("nav [data-v='foto']").click(); await p.click("button:has-text('Nuove foto di oggi')"); await p.waitForTimeout(300);
await p.locator("[data-foto='c1|0|front'] input").setInputFiles("/home/user/training-app/app-src/assets/jacopspt-icon.png"); await p.waitForTimeout(1200); await shot(p, "6-foto"); await telOra(p); await pcOra(a); await a.waitForTimeout(1000);
ok("la foto scattata arriva sul computer", (await fotoK(a)).includes("c1|0|front") && (await inDb(a)).checkMedia["c1|0|front"], await fotoK(a));
await a.click("button:has-text('Atleta')"); await a.waitForTimeout(500); await a.locator("[data-ck='0'][data-slot='back'] , input[data-ck='0'][data-slot='back']").first().setInputFiles("/home/user/training-app/app-src/assets/jacopspt-emblem.png").catch(async () => { await a.locator("input[type=file][data-slot='back']").first().setInputFiles("/home/user/training-app/app-src/assets/jacopspt-emblem.png"); });
await a.waitForTimeout(1500); await pcOra(a); await telOra(p); await p.waitForTimeout(2500); ok("la foto del computer si vede sul telefono", (await p.locator("[data-foto='c1|0|back'] img").count()) === 1 && (await fotoK(p)).includes("c1|0|back"), await fotoK(p));
await a.locator("button[data-ck='0'][data-slot='back']").first().click(); await pcOra(a); await telOra(p); ok("tolta dal computer: sparisce dal telefono, le altre restano", !(await fotoK(p)).includes("c1|0|back") && (await fotoK(p)).includes("c1|0|front"), await fotoK(p));

// --- progressione da foto o testo sul telefono, mentre il computer ne aggiunge un'altra
await T.grantPermissions(["clipboard-read", "clipboard-write"], { origin: srv.url }); await premi(p, "indietro"); await premi(p, "prog-lista"); const nP = (await inDb(p)).cartella.length;
await premi(p, "apri"); const fp = p.locator("[data-fp]"); ok("telefono: si apre la finestra da foto o testo", await fp.isVisible()); await shot(p, "9-foto-vuota");
ok("sul telefono niente esempio e niente anteprima finché non c'è un testo", !(await fp.locator("[data-a='esempio']").count()) && !(await fp.locator("[data-a='salva']").count()));
await premi(p, "istruzioni"); ok("telefono: istruzioni copiate", /stringa di programmazione/.test(await p.evaluate(() => navigator.clipboard.readText())));
await premi(p, "incolla"); ok("incollare le istruzioni per sbaglio non le mette nel riquadro", (await fp.locator("[data-fpt]").inputValue()) === "");
await p.reload(); await p.waitForSelector("[data-fp]"); ok("se il telefono chiude l'app mentre sei in Claude, la finestra si ritrova", true);
await p.evaluate(() => { navigator.canShare = () => true; navigator.share = async (x) => { window.mandato = { f: x.files[0].type, t: x.text.length }; }; });
await fp.locator("input[type=file]").setInputFiles("/home/user/training-app/app-src/assets/jacopspt-icon.png"); await p.waitForTimeout(300); await shot(p, "9b-foto-scelta"); await premi(p, "manda");
ok("foto e istruzioni partono insieme verso Claude", await p.evaluate(() => window.mandato && window.mandato.f === "image/png" && window.mandato.t > 500));
await fp.locator("[data-fpt]").fill("Nome: Esempio 5/3/1\nW1: 1x5 65%"); await p.evaluate(() => navigator.clipboard.writeText("Nome: A1 Push up\nNote: N = 50% delle rep del test\n4xN + 1xMAX rec 2min\nNome: A2 Push up inclinati\n3/4x5/6 rec 1'30\"")); await premi(p, "incolla"); ok("incollare sostituisce quello che c'era", !/Esempio/.test(await fp.locator("[data-fpt]").inputValue()));
await fp.locator("[data-fpn]").fill("13"); ok("telefono: anteprima, niente editor", (await fp.locator("[data-fpp]").count()) === 2 && !(await fp.locator("[data-a='editor']").count()) && /N = 6/.test(await fp.innerText()));
ok("niente esce di lato dallo schermo", await fp.evaluate((e) => e.scrollWidth <= e.clientWidth && document.documentElement.scrollWidth <= innerWidth)); await fp.locator("[data-fpp]").first().scrollIntoViewIfNeeded(); await shot(p, "10-foto-anteprima");
await p.reload(); await p.waitForSelector("[data-fpp]"); ok("anche il testo incollato si ritrova", (await fp.locator("[data-fpn]").inputValue()) === "13");
await premi(p, "salva"); ok("salvate: finestra chiusa e progressioni in elenco", !(await fp.count()) && (await p.locator("[data-prog]").count()) === nP + 2 && !(await p.evaluate(() => localStorage.getItem("jpt_fp"))));
await p.locator("[data-prog] button", { hasText: "A1 Push up" }).click(); ok("si rilegge sul telefono", /4x6/.test(await p.innerText("main")), await p.innerText("main")); await shot(p, "11-progressioni");
await a.click("button:has-text('Schede')"); await a.waitForTimeout(500); await a.click("button[data-p='prog']"); await a.waitForTimeout(400); await a.click("button:has-text('Da foto o testo')"); await a.locator("[data-fp] [data-fpt]").fill("Nome: Dal computer\nW1: 5x5 70%\nW2: 5x4 75%"); await a.locator("[data-fp] [data-a='salva']").click();
await telOra(p); await pcOra(a); await telOra(p); sa = await inDb(a); sp = await inDb(p); const nomi = (s) => s.cartella.map((x) => x.nome).sort().join();
const a1 = sa.cartella.find((x) => x.nome === "A1 Push up"); ok("arrivano in Progressioni sul computer, insieme a quella fatta lì", !!a1 && a1.settimane[0].serie.length === 5 && a1.settimane[0].serie[0].rip === "6" && sa.cartella.length === nP + 3 && nomi(sa) === nomi(sp) && !(await a.locator("[data-sy]").count()), [nomi(sa), nomi(sp)]);
ok("il computer le mostra", (await a.locator("div[draggable='true']", { hasText: "A1 Push up" }).count()) > 0); await shot(a, "pc-progressioni"); await premi(p, "indietro");

// --- senza internet: si apre, si lavora, poi si allinea
await p.waitForTimeout(500); await p.goto(srv.url + "/?palestra=1"); await p.waitForTimeout(2500); await T.setOffline(true); await p.close(); p = await T.newPage(); occhio(p); await p.goto(srv.url + "/?palestra=1"); await p.waitForSelector("[data-a='cli']");
await premi(p, "cli", "c1"); await p.locator("nav [data-v='scheda']").click(); ok("senza internet l'app si apre e mostra i carichi", (await serie(p, "e1", 0, "kg").inputValue()) === "61");
await serie(p, "e1", 1, "rip").fill("7"); await p.waitForTimeout(6000); ok("lo dice", /Senza internet/.test(await p.innerText("header")), await p.innerText("header")); await shot(p, "7-offline");
// intanto il computer chiude quel programma e cambia altro
await a.click("button:has-text('Costruttore')"); await a.waitForTimeout(300); await a.evaluate(() => 0); await a.click("button:has-text('Atleta')"); await a.locator("input[data-k='anag.cognome']:visible").first().fill("Rossini"); await pcOra(a);
await T.setOffline(false); await p.waitForTimeout(9000); await pcOra(a); sa = await inDb(a); const lr = sa.logs[sa.schede[0].id][0].find((x) => x.esId === "e1" && x.serieIdx === 1);
ok("tornata la linea si allinea da solo", lr && lr.rip === "7" && sa.clienti.find((x) => x.id === "c1").anag.cognome === "Rossini" && /Allineato/.test(await p.innerText("header")) && /Rossini/.test(await p.innerText("header")), [lr, await p.innerText("header")]);

// --- il giorno dopo propone la seduta successiva
await p.evaluate(() => localStorage.removeItem("jpt_gy")); await premi(p, "indietro"); await premi(p, "cli", "c1"); ok("la volta dopo propone la seduta B", (await p.locator("[data-a='seduta'].on").innerText()) === "Seduta B");
await p.locator("nav [data-v='info']").click(); ok("info: problemi fisici", /Ernia L5-S1/.test(await p.innerText("main"))); await shot(p, "8-info");

// --- fermi tutti: niente giri a vuoto
await telOra(p); await pcOra(a); await telOra(p); const n1 = JSON.parse(srv.db.get("jpt:bk:indice"))[0].id; await pcOra(a); await telOra(p); await p.reload(); await p.waitForSelector("[data-a='cli']"); await p.waitForTimeout(3000); await pcOra(a);
ok("se nessuno cambia niente non si salva niente", JSON.parse(srv.db.get("jpt:bk:indice"))[0].id === n1);
const cs = (s) => JSON.stringify(["clienti", "schedeSalvate", "schede", "checks", "checkMedia"].map((k) => s[k])); sa = await inDb(a); sp = await inDb(p); const ord = (v) => v && typeof v === "object" ? (Array.isArray(v) ? v.map(ord) : Object.fromEntries(Object.keys(v).sort().map((k) => [k, ord(v[k])]))) : v;
ok("alla fine i dati sono identici", cs(ord(sa)) === cs(ord(sp)));
ok("online niente nomi in chiaro", !/Rossini|Mariolino|Panca/.test([...srv.db.entries()].filter(([k]) => k.startsWith("jpt:bk")).map(([k, v]) => JSON.stringify(v)).join("")));
// --- vista completa e ritorno, uscita
await premi(p, "menu"); await p.locator(".mn [data-a='vista']").click(); await p.waitForTimeout(1500); ok("versione completa dal telefono", (await p.locator("button:has-text('Vista palestra')").count()) === 1); await p.locator("button:has-text('Vista palestra')").click(); await p.waitForTimeout(500);
await premi(p, "menu"); await p.locator("[data-a='esci']").click(); await p.waitForSelector("#bk_p1", { timeout: 15000 }); ok("uscita: sul telefono non resta niente", !/Rossini|Bianchi|Forza base/.test(JSON.stringify(await inDb(p) || {})) && !(await inDb(p, "jpt_backup")) && !(await inDb(p, "jpt_sync_base")) && !(await fotoK(p)).length && /Uscire da questo telefono/.test((p.dialoghi || []).join()), p.dialoghi);
ok("il computer ha ancora tutto", (await inDb(a)).clienti.length === 2);
ok("nessun errore JS", errs.length === 0, errs);
console.log(ko ? "✗ " + ko + " falliti" : "✓ tutto ok"); await b.close(); srv.chiudi(); process.exit(ko ? 1 : 0);
