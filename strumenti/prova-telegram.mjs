import { createRequire } from "module";
process.env.TELEGRAM_BOT_TOKEN = "123456:PROVA_token_finto";
const { avvia } = await import("./server-prova.mjs");
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); }
catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright/index.js")); }

// Prova completa del bot Telegram (Telegram finto, archivio finto):
// collega -> messaggi dal coach -> Dashboard «Da Telegram» -> Applica -> check-in e Diario.
// Uso:  node strumenti/prova-telegram.mjs      (FOTO=/percorso per gli screenshot)
const srv = await avvia();
const APP = "file:///home/user/training-app/JacopsPT.html";
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
let falliti = 0;
const esito = (nome, ok, extra) => { if (!ok) falliti++; console.log((ok ? "✓ " : "✗ ") + nome + (extra ? " — " + extra : "")); };
const errs = [], dialoghi = [];
const apri = async (ctx, url) => { const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message.slice(0, 180))); p.on("dialog", d => { dialoghi.push(d.message()); d.accept(); }); await p.goto(url, { waitUntil: "networkidle", timeout: 90000 }); await p.waitForTimeout(2500); return p; };

const ctx0 = await b.newContext();
const p0 = await apri(ctx0, APP);
await p0.click("button:has-text('Schede')"); await p0.waitForTimeout(800);
const base = await p0.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
await ctx0.close();
const tpl = base.clienti[0];
base.clienti = [
  { ...tpl, id: "c1", anag: { ...tpl.anag, nome: "Mario", cognome: "Rossi", telefono: "" }, checkin: [], online: { t: "T".repeat(22), pubblicato: "2026-12-18", importato: 0 } },
  { ...tpl, id: "c2", anag: { ...tpl.anag, nome: "Anna", cognome: "Verdi" }, checkin: [] },
];
const giornoP = (g) => ({ giorno: g, tipoGiorno: "ON", totali: { kcal: 2200 }, pasti: [
  { nome: "Colazione", orario: "07:30", alimenti: [{ alimento: "Avena", grammi: 60 }, { alimento: "Yogurt greco", grammi: 170 }], alternative: ["Pane integrale 80 g + uova 2"] },
  { nome: "Pranzo", orario: "13:00", alimenti: [{ alimento: "Riso basmati", grammi: 90 }, { alimento: "Pollo", grammi: 150 }], alternative: [] },
  { nome: "Cena", orario: "20:00", alimenti: [{ alimento: "Salmone", grammi: 180 }], alternative: [] } ] });
base.clienti[0].nutri = { ...(tpl.nutri || {}), piano: { settimana: ["lun", "mar", "mer", "gio", "ven", "sab", "dom"].map(giornoP) } };
base.clienteId = "c1";
const CHIAVE = "K".repeat(32);
base.online = { url: srv.url, chiave: CHIAVE };
const sc = base.schede[0];
const e0 = sc.esercizi[0], e1 = sc.esercizi[1] || JSON.parse(JSON.stringify({ ...e0, id: "e1x" }));
e0.nome = "Panca piana bilanciere"; e1.nome = "Squat"; e1.id = e1.id === e0.id ? "e1x" : e1.id;
sc.esercizi = [e0, e1].concat(sc.esercizi.slice(2));
sc.nome = "Schiena Petto";
const sc2 = JSON.parse(JSON.stringify(sc)); sc2.id = "scGambe"; sc2.nome = "Gambe";
sc2.esercizi = sc2.esercizi.slice(0, 1).map((e) => ({ ...e, id: "eLeg", nome: "Leg press" }));
base.schede = [sc, sc2]; base.activeId = sc.id; // l'ultima creata è Gambe
base.logs = { [sc.id]: { 1: [{ esId: e0.id, serieIdx: 0, kg: "60", rip: "8", rpe: "" }] } }; // dati in W2

const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 } });
ctx.on("page", (pg) => { if (pg.url().startsWith("https://t.me")) pg.close().catch(() => {}); });
await ctx.addInitScript(() => { window.open = () => null; });
await ctx.addInitScript((s) => { if (!sessionStorage.getItem("seed")) { localStorage.setItem("jpt_dc_v1", s); sessionStorage.setItem("seed", "1"); } }, JSON.stringify(base));
const p = await apri(ctx, APP);
esito("etichetta versione 27 dic c", (await p.locator("text=versione 27 dic 2026 (c)").count()) > 0);
await p.click("button:has-text('Dashboard')"); await p.waitForTimeout(800);
const card = p.locator("div:has(> div > div > div:text('🤖 Da Telegram'))").first();
esito("card «Da Telegram» in Dashboard", (await card.count()) === 1);
if (process.env.FOTO) await card.screenshot({ path: process.env.FOTO + "-vuota.png" });

// 1. collega
await card.locator("button:has-text('🤖 Collega Telegram')").click(); await p.waitForTimeout(2000);
const msgLink = dialoghi.find(d => d.includes("t.me/JacopsProvaBot?start=")) || "";
const codice = (msgLink.match(/start=([a-f0-9]+)/) || [])[1];
esito("collega: webhook impostato con segreto", srv.tg.webhook && /\/api\/telegram$/.test(srv.tg.webhook.url) && srv.tg.webhook.secret_token && srv.tg.webhook.secret_token.length >= 32);
esito("collega: link t.me con codice", !!codice, msgLink.slice(0, 120));
esito("il token non finisce nell'app", !JSON.stringify(await p.evaluate(() => localStorage.getItem("jpt_dc_v1"))).includes("PROVA_token"));

const SEG = srv.tg.webhook.secret_token;
const manda = async (testo, chat = 111, seg = SEG) => {
  const r = await fetch(srv.url + "/api/telegram", { method: "POST", headers: { "Content-Type": "application/json", "X-Telegram-Bot-Api-Secret-Token": seg }, body: JSON.stringify({ update_id: 1, message: { message_id: 1, chat: { id: chat }, text: testo } }) });
  const j = await r.json().catch(() => ({})); return { stato: r.status, testo: j.text || "", tasti: j.reply_markup };
};
let r = await manda("Mario peso 80", 111, "sbagliato");
esito("segreto sbagliato rifiutato", r.stato === 403);
r = await manda("Mario peso 80", 999);
esito("prima del collegamento nessuno è accettato", /bot privato/.test(r.testo));
r = await manda("/start " + codice, 111);
esito("/start col codice collega la chat", /Collegato/.test(r.testo), r.testo.slice(0, 60));
r = await manda("/start " + codice, 222);
esito("il codice non vale due volte", !/Collegato/.test(r.testo));
r = await manda("Mario peso 80", 222);
esito("altra chat rifiutata", /bot privato/.test(r.testo));

// 1b. scheda di oggi
r = await manda("scheda di oggi");
esito("«scheda di oggi»: l'ultima scheda creata (Gambe) e il link", r.testo.includes("Mario Rossi") && r.testo.includes("/c/" + "T".repeat(22)) && r.testo.includes("Gambe") && r.testo.includes("Leg press") && !r.testo.includes("Panca piana") && /Altre schede: «scheda Mario schiena petto»/.test(r.testo), r.testo.replace(/\n/g, " | ").slice(0, 400));
r = await manda("scheda Mario schiena");
esito("«scheda Mario schiena»: sceglie per nome", r.testo.includes("Schiena Petto") && r.testo.includes("Panca piana bilanciere"), r.testo.replace(/\n/g, " | ").slice(0, 200));
r = await manda("scheda Mario braccia");
esito("scheda inesistente: elenca quelle che ci sono", /Non trovo la scheda/.test(r.testo) && r.testo.includes("Gambe"), r.testo);
r = await manda("scheda Anna");
esito("«scheda Anna» senza link: spiega cosa fare", /Link cliente/.test(r.testo) && r.testo.includes("Anna"), r.testo.slice(0, 120));
r = await manda("/scheda Rossi");
esito("«/scheda Rossi»", r.testo.includes("/c/" + "T".repeat(22)));

// 2. messaggi
r = await manda("Mario peso 82,4, panca RPE 9, spalla dolore 6, recupero scarso");
esito("risposta con riepilogo", r.testo.includes("Rossi") && r.testo.includes("Peso 82,4 kg") && r.testo.includes("Panca piana bilanciere: RPE 9") && r.testo.includes("Spalla: dolore 6/10") && r.testo.includes("Recupero scarso"), r.testo.replace(/\n/g, " | "));
r = await manda("peso 61,8");
esito("senza nome chiede di chi", /Di quale cliente/.test(r.testo), r.testo);
r = await manda("Anna");
esito("risposta col nome completa il messaggio", r.testo.includes("Anna") && r.testo.includes("61,8"), r.testo.replace(/\n/g, " | "));
r = await manda("Anna vita 70");
r = await manda("/annulla");
esito("/annulla", /annullato/.test(r.testo));
r = await manda("ciao come va");
esito("messaggio senza dati: spiega come scrivere", /Non ho trovato/.test(r.testo));

// 3. app
await card.locator("button:has-text('🔄 Controlla ora')").click(); await p.waitForTimeout(2000);
let tx = await card.innerText();
esito("due messaggi da controllare", (await card.locator(".jpt-tg").count()) === 2, tx.replace(/\n/g, " | ").slice(0, 300));
esito("l'annullato non compare", !tx.includes("vita 70"));
esito("settimana proposta W2 (ultima con dati)", tx.includes("segnalazione W2"));
if (process.env.FOTO) await card.screenshot({ path: process.env.FOTO + "-messaggi.png" });
let st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
esito("niente applicato prima di «Applica»", !(st.clienti[0].checkin || []).length);

const mario = card.locator(".jpt-tg", { hasText: "Rossi Mario" });
await mario.locator("button:has-text('Applica')").click(); await p.waitForTimeout(1200);
st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
const ci = (st.clienti.find(c => c.id === "c1").checkin || [])[0] || {};
esito("peso nel check-in di Mario", ci.peso === "82,4" && ci.fonte === "telegram", JSON.stringify(ci));
const sg = (((st.segnal || {})[sc.id] || {})[1] || {})[e0.id];
esito("segnalazione RPE alto sulla panca W2", sg && sg.tags.includes("rpe") && /RPE 9/.test(sg.testo), JSON.stringify(sg));
const nota = (st.noteSessione || {})[1] || "";
esito("nota Diario W2 con spalla e recupero", /dolore spalla 6\/10/.test(nota) && /recupero scarso/.test(nota), nota);

// Anna: programma aperto non suo, ma solo peso -> va
const anna = card.locator(".jpt-tg", { hasText: "Verdi Anna" });
await anna.locator("button:has-text('Applica')").click(); await p.waitForTimeout(1200);
st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
esito("peso di Anna nel suo check-in", ((st.clienti.find(c => c.id === "c2").checkin || [])[0] || {}).peso === "61,8");
esito("coda vuota", (st.tgCoda || []).length === 0);

// sensazioni di Anna mentre è aperto Mario: restano in attesa
await manda("Anna squat dolore ginocchio 8, peso 61,5");
dialoghi.length = 0;
await card.locator("button:has-text('🔄 Controlla ora')").click(); await p.waitForTimeout(1500);
await card.locator(".jpt-tg", { hasText: "Verdi Anna" }).locator("button:has-text('Applica')").click(); await p.waitForTimeout(1200);
st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
esito("avvisa che il programma aperto non è di Anna", dialoghi.some(d => d.includes("non di Verdi Anna")));
esito("peso applicato, sensazioni restano in attesa", ((st.clienti.find(c => c.id === "c2").checkin || []).slice(-1)[0] || {}).peso === "61,5" && st.tgCoda.length === 1 && st.tgCoda[0].voci.every(v => v.tipo !== "misura"));

// 4. foto progressi
const mandaFoto = async (didascalia) => {
  const r = await fetch(srv.url + "/api/telegram", { method: "POST", headers: { "Content-Type": "application/json", "X-Telegram-Bot-Api-Secret-Token": SEG }, body: JSON.stringify({ update_id: 2, message: { message_id: 2, chat: { id: 111 }, caption: didascalia, photo: [{ file_id: "pic_s", file_size: 1000, width: 90, height: 90 }, { file_id: "pic_m", file_size: 50000, width: 800, height: 800 }] } }) });
  return (await r.json()).text || "";
};
r = { testo: await mandaFoto("Mario fronte") };
esito("foto con didascalia: ricevuta per Mario", /Foto di Mario Rossi ricevuta/.test(r.testo), r.testo.slice(0, 120));
r = { testo: await mandaFoto(undefined) };
esito("foto senza didascalia: chiede di chi", /Di quale cliente/.test(r.testo));
r = await manda("Anna");
esito("…risposta col nome: foto di Anna in coda", /Anna Verdi/.test(r.testo) && /Foto/.test(r.testo), r.testo.replace(/\n/g, " | "));
await card.locator("button:has-text('🔄 Controlla ora')").click(); await p.waitForTimeout(1500);
tx = await card.innerText();
esito("foto in Dashboard", tx.includes("📷 Foto progressi (fronte)"), tx.replace(/\n/g, " | ").slice(0, 400));
await card.locator(".jpt-tg", { hasText: "fronte" }).locator("button:has-text('Applica')").click(); await p.waitForTimeout(2500);
st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
const ciM = (st.clienti.find(c => c.id === "c1").checkin || []).slice(-1)[0] || {};
esito("foto nel check-in di Mario con nota", (ciM.foto || []).length === 1 && st.checkMedia[ciM.foto[0]] && /fronte/.test(ciM.note || ""), JSON.stringify(ciM));
const blobOk = await p.evaluate((k) => new Promise(ok => { const r = indexedDB.open("jpt_media", 1); r.onsuccess = () => { const g = r.result.transaction("media").objectStore("media").get(k); g.onsuccess = () => ok(!!g.result && g.result.size > 0); g.onerror = () => ok(false); }; r.onerror = () => ok(false); }), ciM.foto && ciM.foto[0]);
esito("foto salvata nel computer (IndexedDB)", blobOk);

// 4b. pasti di oggi
// app vecchia (rubrica senza versione): il bot dice di riaprire l'app
const rubOk = srv.db.get("jpt:tg:rubrica"), dieteOk = srv.db.get("jpt:tg:diete");
// una finestra vecchia ancora aperta manda la rubrica senza versione e senza piani: i piani restano
const vecchiaRub = { clienti: JSON.parse(rubOk).clienti.map((c) => ({ id: c.id, nome: c.nome, cognome: c.cognome, esercizi: [] })), agg: Date.now() };
await fetch(srv.url + "/api/tgcoach", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chiave: CHIAVE, azione: "ritira", dopo: 999999, rubrica: vecchiaRub }) });
esito("finestra vecchia aperta: i piani non si cancellano", srv.db.get("jpt:tg:diete") === dieteOk);
r = await manda("pasti Mario");
esito("…e «pasti Mario» funziona lo stesso", /Pasti di oggi — Mario Rossi/.test(r.testo), r.testo.slice(0, 100));
r = await manda("⬜ 2 Pranzo");
esito("…anche toccando un pasto", /✅ Pranzo/.test(r.testo), r.testo);
r = await manda("✅ 2 Pranzo");
srv.db.set("jpt:tg:diete", "{}");
r = await manda("pasti Mario");
esito("nessun piano arrivato: dice di riaprire l'app", /versione vecchia/.test(r.testo) && /20 dic 2026/.test(r.testo), r.testo);
srv.db.set("jpt:tg:rubrica", rubOk); srv.db.set("jpt:tg:diete", dieteOk);
esito("piani alimentari in una chiave a parte", /"dieta":true/.test(rubOk) && !/Avena/.test(rubOk) && /Avena/.test(srv.db.get("jpt:tg:diete") || ""));
// tanti clienti con piani grandi: la rubrica si salva lo stesso
{
  const grande = JSON.parse(rubOk); const dieta = JSON.parse(srv.db.get("jpt:tg:diete")).c1;
  const big = dieta.map((d) => ({ ...d, pasti: Array.from({ length: 6 }, (_, k) => ({ n: "Pasto " + (k + 1), o: "08:00", a: Array.from({ length: 8 }, (_, z) => "Alimento lungo numero " + z + " 100 g"), alt: "x".repeat(190) })) }));
  const clienti = grande.clienti.map((c) => ({ ...c, dieta: c.id === "c1" ? dieta : undefined }));
  for (let k = 0; k < 60; k++) clienti.push({ id: "x" + k, nome: "Cliente" + k, cognome: "Prova", esercizi: [], dieta: big });
  const rr = await fetch(srv.url + "/api/tgcoach", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chiave: CHIAVE, azione: "ritira", dopo: 999999, rubrica: { clienti, agg: Date.now(), v: "19c" } }) });
  const rubN = srv.db.get("jpt:tg:rubrica");
  esito("60 clienti con piani grandi: rubrica salvata", rr.status === 200 && /Cliente59/.test(rubN), "rubrica " + rubN.length + " car., diete " + (srv.db.get("jpt:tg:diete") || "").length + " car.");
  r = await manda("pasti Cliente59");
  esito("…e il bot trova il piano del 60° cliente", /Pasti di oggi — Cliente59 Prova/.test(r.testo) && /Pasto 6/.test(r.testo), r.testo.slice(0, 80));
  srv.db.set("jpt:tg:rubrica", rubOk);
}
r = await manda("pasti Anna");
esito("pasti: cliente senza piano lo dice", /non ha un piano alimentare/.test(r.testo), r.testo);
r = await manda("pasti Mario");
esito("pasti Mario: elenco di oggi con alimenti e alternativa", /Pasti di oggi — Mario Rossi/.test(r.testo) && /1\. Colazione · 07:30/.test(r.testo) && /Avena 60 g/.test(r.testo) && /in alternativa: Pane integrale/.test(r.testo) && /2200 kcal/.test(r.testo), r.testo.replace(/\n/g, " | "));
esito("pasti: tastiera coi pasti e Fine", r.tasti && r.tasti.keyboard.length === 4 && r.tasti.keyboard[0][0].text === "⬜ 1 Colazione" && r.tasti.keyboard[3][0].text === "🏁 Fine pasti", JSON.stringify(r.tasti));
r = await manda("⬜ 1 Colazione");
esito("tocco Colazione: segnata", /✅ Colazione/.test(r.testo) && /1\/3/.test(r.testo) && r.tasti.keyboard[0][0].text === "✅ 1 Colazione", r.testo);
r = await manda("fatto 3");
esito("«fatto 3»: Cena segnata", /✅ Cena/.test(r.testo) && /2\/3/.test(r.testo), r.testo);
r = await manda("✅ 3 Cena");
esito("ritocco Cena: tolta", /Cena tolto/.test(r.testo) && /1\/3/.test(r.testo), r.testo);
r = await manda("⬜ 2 Pranzo");
r = await manda("pasti");
esito("«pasti» senza nome riprende il cliente con piano e mostra le spunte", /Mario Rossi/.test(r.testo) && /✅ 1\. Colazione/.test(r.testo) && /✅ 2\. Pranzo/.test(r.testo) && /⬜ 3\. Cena/.test(r.testo), r.testo.replace(/\n/g, " | ").slice(0, 300));
r = await manda("🏁 Fine pasti");
esito("Fine: riepilogo e tastiera tolta", /2\/3 pasti oggi/.test(r.testo) && /Colazione, Pranzo/.test(r.testo) && r.tasti && r.tasti.remove_keyboard === true, r.testo);
await card.locator("button:has-text('🔄 Controlla ora')").click(); await p.waitForTimeout(1500);
tx = await card.innerText();
esito("pasti in Dashboard", /🍽 Pasti 2\/3/.test(tx), tx.replace(/\n/g, " | ").slice(0, 400));
await card.locator(".jpt-tg", { hasText: "🍽 Pasti" }).locator("button:has-text('Applica')").click(); await p.waitForTimeout(2000);
st = await p.evaluate(() => JSON.parse(localStorage.getItem("jpt_dc_v1")));
const ciP = (st.clienti.find(c => c.id === "c1").checkin || []).find(x => x.pasti) || {};
esito("pasti nel check-in di oggi", ciP.pasti && ciP.pasti.tot === 3 && ciP.pasti.fatti.length === 2 && /🍽 Pasti 2\/3: Colazione, Pranzo/.test(ciP.note || ""), JSON.stringify(ciP).slice(0, 300));
r = await manda("/aiuto");
esito("/aiuto spiega i pasti", /pasti Marco/.test(r.testo));

// 5. riepilogo e promemoria
r = await manda("/riepilogo");
esito("/riepilogo: peso medio e allenamenti", /Riepilogo della settimana/.test(r.testo) && /Mario Rossi/.test(r.testo) && /peso medio 82,4 kg/.test(r.testo) && /allenamenti/.test(r.testo), r.testo.replace(/\n/g, " | "));
const cron = async (tipo) => (await fetch(srv.url + "/api/tgcron?tipo=" + tipo)).json();
srv.tg.inviati.length = 0;
let c1 = await cron("mattina");
esito("promemoria del mattino mandato", c1.ok && srv.tg.inviati.length === 1 && /Pesata del mattino/.test(srv.tg.inviati[0].text) && /Allenamento di oggi/.test(srv.tg.inviati[0].text) && /pasti Mario/.test(srv.tg.inviati[0].text) && srv.tg.inviati[0].chat_id === "111", (srv.tg.inviati[0] || {}).text);
c1 = await cron("mattina");
esito("non lo manda due volte lo stesso giorno", srv.tg.inviati.length === 1 && /già/.test(c1.motivo));
await cron("domenica");
esito("domenica: check-in da chiedere + riepilogo", /Check-in della domenica/.test((srv.tg.inviati[1] || {}).text || "") && /Riepilogo/.test(srv.tg.inviati[1].text) && /🍽 pasti fatti 2\/3 \(67%, 1 giorno segnato\)/.test(srv.tg.inviati[1].text), ((srv.tg.inviati[1] || {}).text || "").replace(/\n/g, " | ").slice(0, 300));
r = await manda("/promemoria off");
srv.db.delete("jpt:tg:cron:mattina:" + new Date().toISOString().slice(0, 10));
c1 = await cron("mattina");
esito("/promemoria off li spegne", /Promemoria spenti/.test(r.testo) && c1.motivo === "spenti");

// 6. bot per i clienti
await manda("/promemoria on");
const oggiISO = new Date().toISOString().slice(0, 10);
await p.click("button:has-text('Dashboard')"); await p.waitForTimeout(500);
await p.click("button[data-t='atleta']"); await p.waitForTimeout(1200);
const boxCi = p.locator("#jpt-checkin");
if (!(await boxCi.isVisible().catch(() => false))) { await p.evaluate(() => { const e = document.getElementById("jpt-checkin"); if (e) e.scrollIntoView(); }); }
esito("scheda cliente: tasto «Invita su Telegram»", (await boxCi.locator("button:has-text('📲 Invita su Telegram')").count()) === 1);
dialoghi.length = 0;
await boxCi.locator("button:has-text('📲 Invita su Telegram')").click(); await p.waitForTimeout(2000);
const inv = (dialoghi.join("\n").match(/start=(c[a-f0-9]+)/) || [])[1];
esito("invito: chiede conferma e dà il link (senza telefono: messaggio copiato)", /Invitare Rossi Mario/.test(dialoghi[0] || "") && !!inv, dialoghi.join(" || ").slice(0, 300));
r = await manda("/start " + inv, 333);
esito("cliente: AVVIA mostra il consenso dati di salute", /dati sulla tua salute/.test(r.testo) && /Ciao Mario/.test(r.testo) && r.tasti && r.tasti.keyboard[0][0].text === "✅ Accetto", r.testo.slice(0, 120));
r = await manda("/start " + inv, 444);
esito("l'invito vale una volta sola", /scaduto o già usato/.test(r.testo), r.testo);
r = await manda("peso 75", 333);
esito("prima del consenso non registra niente", /premi «✅ Accetto»/.test(r.testo), r.testo);
r = await manda("✅ Accetto", 333);
esito("consenso: collegato", /Fatto, Mario/.test(r.testo) && r.tasti && r.tasti.remove_keyboard, r.testo.slice(0, 80));
r = await manda("peso 75,2, sonno 2", 333);
esito("cliente: peso e sonno ricevuti", /Ricevuto/.test(r.testo) && /75,2/.test(r.testo), r.testo.replace(/\n/g, " | "));
let codaRaw = srv.db.get("jpt:tg:msgs") || [];
const ultimaV = JSON.parse([].concat(codaRaw).slice(-1)[0] || "{}");
esito("…in coda per il coach, sotto Mario e «dal cliente»", ultimaV.cliente && ultimaV.cliente.id === "c1" && ultimaV.da === "cliente", JSON.stringify(ultimaV).slice(0, 200));
r = await manda("Anna peso 60", 333);
const vAnna = JSON.parse([].concat(srv.db.get("jpt:tg:msgs")).slice(-1)[0]);
esito("cliente non può scrivere per un altro cliente", vAnna.cliente.id === "c1");
r = await manda("/annulla", 333);
esito("cliente: /annulla toglie il suo ultimo", /annullato/.test(r.testo));
r = await manda("scheda", 333);
esito("cliente: «scheda» dà solo la sua e il link", /La tua scheda|Gambe/.test(r.testo) && r.testo.includes("/c/" + "T".repeat(22)) && !/Altre schede|Anna/.test(r.testo), r.testo.replace(/\n/g, " | ").slice(0, 200));
r = await manda("pasti", 333);
esito("cliente: «pasti» i suoi pasti con i tasti", /Pasti di oggi — Mario/.test(r.testo) && r.tasti && r.tasti.keyboard.length === 4, r.testo.slice(0, 80));
r = await manda("⬜ 3 Cena", 333);
r = await manda("🏁 Fine pasti", 333);
esito("cliente: Fine pasti", /pasti oggi/.test(r.testo) && /tuo coach/.test(r.testo), r.testo);
r = await manda("/aiuto", 333);
esito("cliente: /aiuto senza comandi del coach", /peso 72,4/.test(r.testo) && !/riepilogo/.test(r.testo));
// dati di un altro cliente non raggiungibili
r = await manda("pasti Anna", 333);
esito("cliente: «pasti Anna» mostra comunque solo i suoi", /Pasti di oggi — Mario/.test(r.testo));
await p.click("button[data-t='dashboard']"); await p.waitForTimeout(800);
await card.locator("button:has-text('🔄 Controlla ora')").click(); await p.waitForTimeout(1500);
tx = await card.innerText();
esito("Dashboard: messaggi «scritto dal cliente»", /📲 scritto dal cliente/.test(tx) && /Peso 75,2/.test(tx), tx.replace(/\n/g, " | ").slice(0, 300));
await p.click("button[data-t='atleta']"); await p.waitForTimeout(1000);
esito("scheda cliente: «Su Telegram dal …» e Scollega", /Su Telegram dal/.test(await boxCi.innerText()) && (await boxCi.locator("button:has-text('Scollega')").count()) === 1);
// controllo serale
srv.tg.inviati.length = 0;
let cs = await cron("sera");
const msgSera = srv.tg.inviati.find((x) => x.chat_id === "111") || {};
esito("controllo serale al coach con «Sollecita»", /Controllo serale/.test(msgSera.text || "") && /Mario Rossi: .*carichi mai/.test(msgSera.text) && msgSera.reply_markup && msgSera.reply_markup.keyboard[0][0].text === "📣 Sollecita Mario Rossi", JSON.stringify(cs) + " " + (msgSera.text || "").replace(/\n/g, " | "));
srv.tg.inviati.length = 0;
r = await manda("📣 Sollecita Mario Rossi");
const soll = srv.tg.inviati.find((x) => x.chat_id === "333") || {};
esito("Sollecita: il bot scrive al cliente", /Mandato a Mario Rossi/.test(r.testo) && /promemoria dal tuo coach/.test(soll.text || "") && /scheda/.test(soll.text), (soll.text || "") + " / " + r.testo);
r = await manda("📣 Sollecita Mario Rossi");
esito("non sollecita due volte", /già sollecitato/.test(r.testo));
srv.db.delete("jpt:tg:cron:mattina:" + oggiISO); srv.tg.inviati.length = 0;
await cron("mattina");
const matC = srv.tg.inviati.find((x) => x.chat_id === "333") || {};
esito("promemoria del mattino al cliente", /Buongiorno Mario/.test(matC.text || "") && /«scheda»/.test(matC.text) && /«pasti»/.test(matC.text) && srv.tg.inviati.some((x) => x.chat_id === "111"), (matC.text || "").replace(/\n/g, " | "));
r = await manda("/promemoria off", 333);
srv.db.delete("jpt:tg:cron:mattina:" + oggiISO); srv.tg.inviati.length = 0;
await cron("mattina");
esito("cliente: /promemoria off li spegne solo per lui", !srv.tg.inviati.some((x) => x.chat_id === "333") && srv.tg.inviati.some((x) => x.chat_id === "111"));
await manda("/promemoria on", 333);
srv.db.delete("jpt:tg:cron:sera:" + oggiISO); srv.db.delete("jpt:tg:cron:dom:" + oggiISO); srv.tg.inviati.length = 0;
await (await fetch(srv.url + "/api/tgcron?tipo=sera&domenica=1")).json();
const domC = srv.tg.inviati.find((x) => x.chat_id === "333") || {};
esito("domenica sera: check-in chiesto al cliente e riepilogo al coach", /tempo di check-in/.test(domC.text || "") && srv.tg.inviati.some((x) => x.chat_id === "111" && /Check-in della domenica/.test(x.text)), srv.tg.inviati.map((x) => x.chat_id + ":" + x.text.slice(0, 40)).join(" | "));
// scollega dall'app
srv.tg.inviati.length = 0; dialoghi.length = 0;
await boxCi.locator("button:has-text('Scollega')").click(); await p.waitForTimeout(1500);
esito("Scollega: il cliente viene avvisato", srv.tg.inviati.some((x) => x.chat_id === "333" && /scollegato/.test(x.text)) && /Scollegare Rossi Mario/.test(dialoghi[0] || ""));
r = await manda("peso 74", 333);
esito("…e dopo non può più scrivere", /bot privato/.test(r.testo), r.testo);
esito("scheda cliente torna a «Invita su Telegram»", (await boxCi.locator("button:has-text('📲 Invita su Telegram')").count()) === 1);
r = await manda("Mario peso 81");
esito("il bot del coach funziona come prima", /📥 Mario Rossi/.test(r.testo) && /81/.test(r.testo), r.testo.slice(0, 80));

// assistente: legge «recupero scarso» dalla nota
await p.evaluate(() => {});
esito("nessun errore JavaScript", errs.length === 0, errs.join(" | "));
await b.close(); srv.chiudi();
console.log(falliti ? "\n✗ " + falliti + " controlli falliti" : "\n✓ tutto ok");
process.exit(falliti ? 1 : 0);
