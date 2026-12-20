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

// ---- bot per i clienti ----
const CLI = require("./_tgcli");
const ggDa = (iso, ora) => Math.floor((Date.parse(giorno(ora) + "T00:00:00Z") - Date.parse(String(iso).slice(0, 10) + "T00:00:00Z")) / 86400000);

// clienti collegati al bot: [{c, chat}] (solo quelli ancora presenti nell'app)
async function clientiBot() {
  const { rub, clienti, msgs } = await leggi();
  const E = await CLI.elenco();
  const L = Object.keys(E).map((id) => ({ c: clienti.find((x) => x.id === id), chat: E[id].chat })).filter((x) => x.c && x.chat);
  return { rub, L, msgs, clienti };
}

function testoMattinaCliente(c) {
  let t = "☀️ Buongiorno" + (c.nome ? " " + c.nome : "") + "!\n⚖️ Pesati e scrivimi «peso 72,4».";
  if (c.t) t += "\n🏋 Per l'allenamento di oggi scrivi «scheda».";
  if (c.dieta) t += "\n🍽 Per i pasti di oggi scrivi «pasti».";
  return t + "\n\n(Per non ricevere questi messaggi: /promemoria off)";
}
const TESTO_DOMENICA_CLIENTE = (c) => "📋 È domenica" + (c.nome ? ", " + c.nome : "") + ": tempo di check-in!\nScrivimi per esempio: peso 72,4, vita 80, sonno 3, energia 4 (sonno ed energia da 1 a 5).\nPoi mandami le foto: fronte, lato e schiena.";

// controllo serale per il coach: chi non manda peso, carichi o check-in. Salva i solleciti pronti.
async function controlloSera(ora) {
  ora = ora || Date.now();
  const { rub, L, msgs } = await clientiBot();
  if (!L.length) return null;
  const sg = rub.soglie || { car: 7, ci: 7, peso: 3 };
  const S = {}, righe = [];
  for (const { c } of L) {
    const mie = msgs.filter((m) => m.cliente && m.cliente.id === c.id);
    let pesoD = (c.pesi || []).map((x) => x.d).sort().slice(-1)[0] || null;
    mie.forEach((m) => { if ((m.voci || []).some((v) => v.tipo === "misura" && v.campo === "peso")) { const d = giorno(m.ts); if (!pesoD || d > pesoD) pesoD = d; } });
    let ciD = c.ultimoCi || null;
    mie.forEach((m) => { if ((m.voci || []).some((v) => v.tipo === "foto" || (v.tipo === "misura" && v.campo !== "peso"))) { const d = giorno(m.ts); if (!ciD || d > ciD) ciD = d; } });
    const mot = [], chiedi = [];
    const gp = pesoD ? ggDa(pesoD, ora) : null;
    if (gp == null || gp >= sg.peso) { mot.push("⚖️ peso " + (gp == null ? "mai" : "da " + gp + " giorni")); chiedi.push("mandami il peso di stamattina (scrivi «peso 72,4»)"); }
    const gc = c.ultCar ? ggDa(c.ultCar, ora) : null;
    if (c.t && (gc == null || gc >= sg.car)) { mot.push("🏋 carichi " + (gc == null ? "mai" : "da " + gc + " giorni")); chiedi.push("segna i carichi dell'ultimo allenamento (scrivi «scheda» per il link)"); }
    const gi = ciD ? ggDa(ciD, ora) : null;
    if (gi == null || gi >= sg.ci) { mot.push("📋 check-in " + (gi == null ? "mai" : "da " + gi + " giorni")); chiedi.push("fai il check-in: peso, vita, sonno ed energia da 1 a 5, e le foto"); }
    if (!mot.length) continue;
    const nm = nomeDi(c);
    righe.push("• " + nm + ": " + mot.join(", "));
    S[c.id] = { id: c.id, nome: nm, testo: "Ciao" + (c.nome ? " " + c.nome : "") + "! 👋 Un promemoria dal tuo coach: " + chiedi.join("; ") + ". Grazie!" };
  }
  await redis(["SET", "jpt:tg:soll", JSON.stringify(S), "EX", "172800"]);
  if (!righe.length) return { testo: "🌙 Controllo serale: i " + L.length + " clienti sul bot sono tutti in regola. 👍" };
  return {
    testo: "🌙 Controllo serale (clienti sul bot)\n\n" + righe.join("\n") + "\n\nTocca «📣 Sollecita» sotto per mandare a ognuno un promemoria.",
    tasti: { keyboard: Object.values(S).map((x) => [{ text: "📣 Sollecita " + x.nome }]).concat([[{ text: "✖️ Chiudi" }]]), resize_keyboard: true },
  };
}

module.exports = { riepilogoSettimana, testoMattina, testoDomenica, clientiBot, testoMattinaCliente, TESTO_DOMENICA_CLIENTE, controlloSera };
