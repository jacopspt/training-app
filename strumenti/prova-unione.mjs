import fs from "fs"; import vm from "vm";
// Unione dei dati di due dispositivi, senza browser: casi precisi e migliaia di modifiche a caso.
// Uso: node strumenti/prova-unione.mjs
const tpl = fs.readFileSync(new URL("../app-src/template.html", import.meta.url), "utf8");
const js = tpl.match(/data-dc-script[^>]*>([\s\S]*?)<\/script>/)[1].split("\nclass Component")[0];
const g = vm.createContext({ console, window: {}, document: {}, location: { search: "", protocol: "file:" }, navigator: {}, setTimeout, Blob, TextEncoder, crypto: globalThis.crypto });
vm.runInContext("class DCLogic{};" + js + ";Object.assign(globalThis,{syFondi,syUg,syStab,makeCliente,makeScheda,jptStatoVuoto,clone});", g);
const { syFondi, syUg, makeCliente, makeScheda, jptStatoVuoto } = g; const copia = (x) => JSON.parse(JSON.stringify(x));
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log((c ? "✓ " : "✗ ") + n + (x !== undefined && !c ? " — " + JSON.stringify(x).slice(0, 600) : "")); };
const sch = (id, es) => { const s = makeScheda(id); s.id = id; s.nome = id; s.esercizi = es.map((e) => ({ ...copia(s.esercizi[0]), id: e, nome: "Es " + e })); return s; };
const B = jptStatoVuoto(); B.clienti = ["c1", "c2", "c3"].map((id) => { const c = makeCliente(); c.id = id; c.anag.nome = "N" + id; return c; });
B.schedeSalvate = [{ id: "p1", nome: "Uno", clienteId: "c1", schede: [sch("a", ["e1", "e2"]), sch("b", ["e3"])], diario: { clienteId: "c1", note: {}, logs: { 0: { 0: [{ esId: "e1", serieIdx: 0, kg: "50", rip: "8", rpe: "" }] } }, cardioLogs: {}, segnal: {} } }, { id: "p2", nome: "Due", clienteId: "c2", schede: [sch("x", ["f1"])] }];
["schede", "progDaId", "logs"].forEach((k) => { B[k] = B[k]; }); const base = copia(B);
const apri = (d) => { d.progDaId = "p1"; d.progInArchivio = true; d.schede = copia(d.schedeSalvate[0].schede).map((s, i) => ({ ...s, id: "v" + i })); const L = d.schedeSalvate[0].diario.logs; d.schede.forEach((s, i) => { if (L[i]) d.logs[s.id] = copia(L[i]); }); return d; };
const f = (b, x, y, s) => syFondi(copia(b), copia(x), copia(y), s);
const m = (fn, d = base) => { const x = copia(d); fn(x); return x; };

{ const x = m((d) => { d.clienti[0].antro.pesoAttuale = "80"; }), y = m((d) => { d.clienti[1].anag.nome = "Z"; d.clienti.push({ ...copia(d.clienti[0]), id: "c4" }); }); const r = f(base, x, y); ok("clienti diversi", !r.conf.length && r.d.clienti.length === 4 && r.d.clienti[0].antro.pesoAttuale === "80" && r.d.clienti[1].anag.nome === "Z"); }
{ const x = m((d) => { d.clienti.splice(1, 1); }), y = m((d) => { d.clienti[1].problemi = "ginocchio"; }); ok("eliminato di qua, modificato di là: resta", f(base, x, y).d.clienti.length === 3 && f(base, y, x).d.clienti.length === 3); }
{ const x = m((d) => { d.clienti.splice(1, 1); }), y = m((d) => { d.clienti[0].problemi = "x"; }); ok("eliminato e non toccato: se ne va", f(base, x, y).d.clienti.map((c) => c.id).join() === "c1,c3" && f(base, y, x).d.clienti.map((c) => c.id).join() === "c1,c3"); }
{ const x = m((d) => { d.schedeSalvate[0].diario.logs[0][0].push({ esId: "e1", serieIdx: 1, kg: "55", rip: "6", rpe: "" }); }), y = apri(copia(base)); y.logs.v0[0].push({ esId: "e2", serieIdx: 0, kg: "40", rip: "9", rpe: "" });
  for (const r of [f(base, x, y), f(base, y, x)]) ok("telefono segna, intanto il computer apre il programma e segna", !r.conf.length && r.d.progDaId === "p1" && r.d.logs.v0[0].map((l) => l.kg).sort().join() === "40,50,55", r.d.logs); }
{ const b2 = apri(copia(base)); const x = m((d) => { d.logs.v0[0][0].rip = "10"; }, b2); const y = m((d) => { d.schedeSalvate[0].diario.logs = { 0: copia(d.logs.v0) }; d.logs = {}; d.progDaId = "p2"; d.schede = [{ ...copia(d.schedeSalvate[1].schede[0]), id: "w0" }]; }, b2);
  const r = f(b2, x, y); ok("telefono segna sul programma aperto, il computer intanto passa a un altro", !r.conf.length && r.d.progDaId === "p2" && r.d.schedeSalvate[0].diario.logs[0][0][0].rip === "10", r.d.schedeSalvate[0].diario); }
{ const x = m((d) => { d.schedeSalvate[0].diario.logs[0][0][0].kg = "60"; }), y = m((d) => { d.schedeSalvate[0].diario.logs[0][0][0].kg = "62"; }); let r = f(base, x, y); ok("stessa serie: una domanda chiara", r.conf.length === 1 && /Es e1 › serie 1 › Kg/.test(r.conf[0].dove) && r.conf[0].mio === "60" && r.conf[0].suo === "62", r.conf);
  const c = r.conf[0]; const s = { [c.id]: { v: "suo", mio: c.mioV, suo: c.suoV } }; r = f(base, x, y, s); ok("scelta rispettata", !r.conf.length && r.d.schedeSalvate[0].diario.logs[0][0][0].kg === "62"); ok("se poi il valore cambia ancora, richiede", f(base, x, m((d) => { d.schedeSalvate[0].diario.logs[0][0][0].kg = "65"; }), s).conf.length === 1); }
{ const y = m((d) => { d.nuovaVoce = { a: 1 }; d.clienti[0].problemi = "q"; }), b2 = copia(y), x = m((d) => { d.clienti[1].problemi = "k"; }); const r = f(b2, x, m((d) => { d.nuovaVoce = { a: 1 }; d.clienti[0].problemi = "w"; })); ok("voce che una versione vecchia non conosce: non si perde", r.d.nuovaVoce && r.d.nuovaVoce.a === 1); }
{ const x = m((d) => { d.schedeSalvate[0].schede[0].esercizi.reverse(); }), y = m((d) => { d.schedeSalvate[0].schede[0].esercizi[1].note = "n"; d.schedeSalvate[0].schede[0].esercizi.push({ ...copia(d.schedeSalvate[0].schede[0].esercizi[0]), id: "e9" }); }); const r = f(base, x, y).d.schedeSalvate[0].schede[0].esercizi; ok("ordine cambiato e riga aggiunta", r.map((e) => e.id).join() === "e2,e9,e1" && r[0].note === "n", r.map((e) => e.id)); }
{ const b2 = copia(base); b2.schede = [sch("n1", ["g1"])]; b2.progDaId = ""; b2.progCli = "c1"; b2.logs = { n1: { 0: [{ esId: "g1", serieIdx: 0, kg: "30", rip: "8", rpe: "" }] } };
  const x = m((d) => { d.logs.n1[0].push({ esId: "g1", serieIdx: 1, kg: "32", rip: "8", rpe: "" }); d.logs.n1[0][0].kg = "31"; }, b2);
  const y = m((d) => { d.schedeSalvate.push({ id: "p9", nome: "Nuovo", clienteId: "c1", schede: copia(d.schede), diario: { clienteId: "c1", note: {}, logs: { 0: copia(d.logs.n1) }, cardioLogs: {}, segnal: {} } }); d.logs = {}; d.schede = [sch("n2", [])]; }, b2);
  for (const r of [f(b2, x, y), f(b2, y, x)]) { const p9 = r.d.schedeSalvate.find((z) => z.id === "p9"); ok("telefono segna sul programma non salvato, il computer intanto lo assegna", !r.conf.length && !r.d.logs.n1 && p9.diario.logs[0][0].map((l) => l.kg).join() === "31,32", [r.conf, r.d.logs, p9.diario]); }
  const b3 = m((d) => { d.logs = {}; }, b2), x3 = m((d) => { d.logs = { n1: { 0: [{ esId: "g1", serieIdx: 0, kg: "40", rip: "8", rpe: "" }] } }; }, b3), y3 = m((d) => { d.schedeSalvate.push({ id: "p9", nome: "Nuovo", clienteId: "c1", schede: copia(d.schede) }); d.schede = [sch("n2", [])]; }, b3);
  for (const r of [f(b3, x3, y3), f(b3, y3, x3)]) { const p9 = r.d.schedeSalvate.find((z) => z.id === "p9"); ok("lo stesso, col primo carico", !r.conf.length && p9.diario && p9.diario.clienteId === "c1" && p9.diario.logs[0][0][0].kg === "40", [r.conf, p9.diario]); } }

// a caso: ogni modifica di un solo lato deve esserci alla fine; le due direzioni danno lo stesso risultato
let seme = 7; const rnd = (n) => { seme = (seme * 1103515245 + 12345) % 2147483648; return seme % n; };
const mosse = [(d, v) => { const c = d.clienti[rnd(3)]; if (c) c.antro[["altezza", "pesoMax"][rnd(2)]] = v; }, (d, v) => { const c = d.clienti[rnd(3)]; if (c) c.pliche[rnd(10)].inizio = v; }, (d, v) => { const c = d.clienti[rnd(3)]; if (c) c.checkin.push({ id: v, data: "2026-12-26", peso: v }); },
  (d, v) => { const w = d.progDaId === "p1" ? (d.logs.v0 = d.logs.v0 || {}) : (d.schedeSalvate[0].diario.logs[0] = d.schedeSalvate[0].diario.logs[0] || {}); const L = w[rnd(3)] = w[0] && rnd(2) ? w[0] : []; const e = ["e1", "e2"][rnd(2)], i = rnd(3); const l = L.find((z) => z.esId === e && z.serieIdx === i); if (l) l.kg = v; else L.push({ esId: e, serieIdx: i, kg: v, rip: "", rpe: "" }); },
  (d, v) => { if (d.progDaId !== "p1") apri(d); }, (d, v) => { d.noteSessione = d.noteSessione; d.checks = { ...d.checks, ["c1"]: (d.checks.c1 || []).concat([{ n: 100 + rnd(9000), data: v }]) }; }, (d, v) => { d.esDB.Petto = d.esDB.Petto.concat([v]); }];
const valori = (d) => new Set(JSON.stringify(d).match(/M\d+Q/g) || []); let persi = 0, diversi = 0, chieste = 0, n = 0; const t0 = Date.now();
while (n < 1500 && Date.now() - t0 < 30000) { n++; let k = 0; const lato = (s) => { const d = copia(base); for (let i = 0; i < 1 + rnd(4); i++) mosse[rnd(mosse.length)](d, "M" + s + n + (k++) + "Q"); return d; }; const x = lato(1), y = lato(2); const r = f(base, x, y), z = f(base, y, x);
  const tutti = new Set([...valori(r.d), ...r.conf.flatMap((c) => [...valori(c.mioV), ...valori(c.suoV)])]); for (const v of [...valori(x), ...valori(y)]) if (!tutti.has(v)) persi++;
  chieste += r.conf.length; if (r.conf.length !== z.conf.length) diversi++; if (!r.conf.length && !z.conf.length) { const a = valori(r.d), b = valori(z.d); if (a.size !== b.size) diversi++; }
  const s = {}; r.conf.forEach((c) => { s[c.id] = { v: "suo", mio: c.mioV, suo: c.suoV }; }); if (f(base, x, y, s).conf.length) diversi++; }
ok(n + " unioni a caso: nessun dato perso (domande fatte: " + chieste + ")", persi === 0, persi); ok("nelle due direzioni il risultato è lo stesso", diversi === 0, diversi);
console.log(ko ? "✗ " + ko + " falliti" : "✓ tutto ok"); process.exit(ko ? 1 : 0);
