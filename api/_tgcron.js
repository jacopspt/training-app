// Promemoria e riepilogo settimanale del bot Telegram.
// I dati arrivano dalla «rubrica» che l'app manda ogni volta che controlla Telegram
// (quindi sono aggiornati all'ultima apertura dell'app) + i pesi scritti al bot.
const { redis } = require("./_lib");
const { settimanaPasti, conDiete } = require("./_tgpasti");

const nomeDi = (c) => ((c.nome || "") + " " + (c.cognome || "")).trim();
const virg = (n) => String(Math.round(n * 10) / 10).replace(".", ",");
const giorno = (ts) => new Date(ts).toISOString().slice(0, 10);
const quando = (ts) => { const d = new Date(ts); return String(d.getUTCDate()).padStart(2, "0") + "/" + String(d.getUTCMonth() + 1).padStart(2, "0"); };

async function leggi() {
  const rub = JSON.parse((await redis(["GET", "jpt:tg:rubrica"])) || "{}");
  const clienti = (rub.clienti || []).filter((c) => c && c.id);
  const lista = (await redis(["LRANGE", "jpt:tg:msgs", "0", "-1"])) || [];
  const ann = new Set(((await redis(["LRANGE", "jpt:tg:ann", "0", "-1"])) || []).map(String));
  const msgs = lista.map((x) => { try { return JSON.parse(x); } catch (e) { return null; } }).filter((m) => m && !ann.has(String(m.id)));
  return { rub, clienti, msgs };
}

async function riepilogoSettimana(ora) {
  ora = ora || Date.now();
  const { rub, clienti, msgs } = await leggi();
  await conDiete(clienti);
  const da = giorno(ora - 7 * 86400000);
  const righe = [];
  for (const c of clienti) {
    const pesi = {};
    (c.pesi || []).forEach((x) => { if (x.d > da) pesi[x.d] = x.p; });
    msgs.filter((m) => m.cliente && m.cliente.id === c.id && m.ts > ora - 7 * 86400000).forEach((m) => (m.voci || []).forEach((v) => { if (v.tipo === "misura" && v.campo === "peso") pesi[giorno(m.ts)] = v.val; }));
    const P = Object.keys(pesi).sort().map((k) => pesi[k]);
    const foto = msgs.filter((m) => m.cliente && m.cliente.id === c.id && m.ts > ora - 7 * 86400000 && (m.voci || []).some((v) => v.tipo === "foto")).length;
    const b = [];
    if (P.length) {
      const media = P.reduce((a, x) => a + x, 0) / P.length;
      const prima = (c.pesi || []).filter((x) => x.d <= da).slice(-1)[0];
      b.push("⚖️ peso medio " + virg(media) + " kg (" + P.length + (P.length === 1 ? " pesata" : " pesate") + ")" + (prima ? ", " + (media - prima.p >= 0 ? "+" : "") + virg(media - prima.p) + " kg dalla settimana prima" : ""));
    }
    if (c.aperto && c.sett && c.sett.tot) b.push("🏋 W" + c.sett.w + ": " + c.sett.fatte + "/" + c.sett.tot + " allenamenti" + (c.sett.volume ? " · volume " + c.sett.volume.toLocaleString("it-IT") + " kg" : ""));
    const sp = await settimanaPasti(c, ora);
    if (sp) b.push("🍽 pasti fatti " + sp.fatti + "/" + sp.tot + " (" + Math.round(sp.fatti / sp.tot * 100) + "%, " + sp.giorni + (sp.giorni === 1 ? " giorno segnato" : " giorni segnati") + ")");
    if (foto) b.push("📷 " + foto + (foto === 1 ? " foto" : " foto"));
    if (b.length) righe.push("• " + nomeDi(c) + "\n   " + b.join("\n   "));
  }
  return "📊 Riepilogo della settimana\n\n" + (righe.length ? righe.join("\n") : "Nessun dato questa settimana: niente pesate né allenamenti registrati.") +
    (rub.agg ? "\n\n(Dati dell'app aggiornati al " + quando(rub.agg) + ": si aggiornano quando apri l'app)" : "");
}

async function testoMattina() {
  const { clienti } = await leggi();
  const ap = clienti.find((c) => c.aperto) || clienti[0];
  const host = await redis(["GET", "jpt:tg:host"]);
  let t = "☀️ Buongiorno!\n⚖️ Pesata del mattino: scrivimi «" + (ap ? (ap.nome || ap.cognome) + " " : "") + "peso 82,4».";
  if (ap && ap.oggi && ap.oggi.righe && ap.oggi.righe.length) {
    t += "\n\n🏋 Allenamento di oggi — " + nomeDi(ap) + (ap.oggi.titolo ? ": " + ap.oggi.titolo : "") + "\n" + ap.oggi.righe.join("\n");
    if (ap.t && host) t += "\n✍️ Da compilare: https://" + host + "/c/" + ap.t;
  }
  if (ap && ap.dieta) t += "\n\n🍽 Pasti di oggi: scrivimi «pasti " + (ap.nome || ap.cognome) + "».";
  return t + "\n\n(Per spegnere i promemoria: /promemoria off)";
}

async function testoDomenica(ora) {
  ora = ora || Date.now();
  const { clienti } = await leggi();
  const lim = giorno(ora - 6 * 86400000);
  const da = clienti.filter((c) => (c.ultimoCi || c.t) && (!c.ultimoCi || c.ultimoCi < lim));
  let t = "📋 Check-in della domenica\n";
  t += da.length ? "Da chiedere a: " + da.map((c) => nomeDi(c) + (c.ultimoCi ? " (ultimo " + c.ultimoCi.slice(8, 10) + "/" + c.ultimoCi.slice(5, 7) + ")" : " (mai)")).join(", ") + ".\nQuando ti rispondono scrivimi «Nome peso … vita … sonno … energia …»."
    : "Tutti i clienti hanno un check-in recente. 👍";
  return t + "\n\n" + (await riepilogoSettimana(ora));
}

module.exports = { riepilogoSettimana, testoMattina, testoDomenica };
