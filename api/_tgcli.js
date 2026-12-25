// Bot Telegram per i CLIENTI (prova): stesso bot del coach.
// Il coach crea un invito dalla scheda del cliente nell'app (codice monouso, 7 giorni);
// il cliente preme AVVIA, accetta il consenso e da lì il bot gli mostra solo i SUOI dati.
// Tutto quello che manda finisce nella coda «Da Telegram» del coach, da confermare con Applica.
const crypto = require("crypto");
const { redis } = require("./_lib");
const { tgCall } = require("./_tg");
const { parse, eRichiesta, riepilogo } = require("./_tgparse");
const P = require("./_tgpasti");

const K = {
  invito: (cod) => "jpt:tg:clinv:" + cod,     // codice -> id cliente (7 giorni)
  inSospeso: (chat) => "jpt:tg:clpend:" + chat, // chat in attesa del consenso -> id cliente
  chat: (chat) => "jpt:tg:cli:" + chat,         // chat collegata -> id cliente
  diCliente: (cid) => "jpt:tg:clichat:" + cid,  // id cliente -> chat
  consenso: (cid) => "jpt:tg:clcons:" + cid,    // data del consenso
  ultimo: (chat) => "jpt:tg:ultimo:" + chat,
  prom: (cid) => "jpt:tg:prom:" + cid,
};
const ELENCO = "jpt:tg:clienti"; // JSON {id cliente: {chat, dal}}

const nomeDi = (c) => ((c.nome || "") + " " + (c.cognome || "")).trim();

async function elenco() { try { return JSON.parse((await redis(["GET", ELENCO])) || "{}") || {}; } catch (e) { return {}; } }
async function salvaElenco(E) { await redis(["SET", ELENCO, JSON.stringify(E)]); }

// il coach crea l'invito per un cliente
async function creaInvito(cid) {
  const codice = "c" + crypto.randomBytes(10).toString("hex");
  await redis(["SET", K.invito(codice), String(cid), "EX", "604800"]);
  return codice;
}

async function scollega(cid, avvisa) {
  const E = await elenco();
  const chat = (E[cid] && E[cid].chat) || (await redis(["GET", K.diCliente(cid)]));
  delete E[cid]; await salvaElenco(E);
  if (chat) { await redis(["DEL", K.chat(chat)]); await redis(["DEL", K.diCliente(cid)]); }
  if (chat && avvisa) { try { await tgCall("sendMessage", { chat_id: chat, text: "Il coach ti ha scollegato da questo bot. I tuoi messaggi non arrivano più. Se è un errore, chiedigli un nuovo invito.", reply_markup: { remove_keyboard: true } }); } catch (e) {} }
  return !!chat;
}

const CONSENSO = (nome) =>
  "Ciao" + (nome ? " " + nome : "") + "! 👋 Sono il bot del tuo coach JacopsPT.\n\n" +
  "Qui potrai mandare peso, misure, come ti senti negli allenamenti, i pasti fatti e le foto dei progressi.\n\n" +
  "🔒 Prima di iniziare: questi sono dati sulla tua salute. Li riceve solo il tuo coach, che li usa solo per seguire il tuo percorso. " +
  "Passano da Telegram e dal sito del coach. Puoi scollegarti quando vuoi scrivendo /scollega.\n\n" +
  "Accetti?";
const TASTI_CONSENSO = { keyboard: [[{ text: "✅ Accetto" }], [{ text: "❌ Non accetto" }]], resize_keyboard: true, one_time_keyboard: true };

const AIUTO_CLI =
  "Ecco cosa puoi scrivermi:\n\n" +
  "• peso 72,4\n" +
  "• vita 80, sonno 3, energia 4  (sonno ed energia da 1 a 5)\n" +
  "• panca RPE 8, squat dolore ginocchio 5\n" +
  "• recupero scarso, ho dormito poco\n" +
  "• scheda  → l'allenamento di oggi e il link per segnare i carichi\n" +
  "• pasti  → i pasti di oggi, con i tasti per segnare quelli fatti\n" +
  "• una foto  → foto dei progressi per il tuo check-in\n\n" +
  "Comandi: /annulla toglie l'ultimo messaggio · /promemoria on/off · /scollega · /aiuto";

// /start <codice> da una chat che non è quella del coach. Ritorna null se il codice non è un invito.
async function avvio(chat, codice, clienti) {
  const cid = await redis(["GET", K.invito(codice)]);
  if (!cid) return null;
  const c = clienti.find((x) => x.id === cid) || { id: cid };
  await redis(["DEL", K.invito(codice)]);
  await redis(["SET", K.inSospeso(chat), cid, "EX", "86400"]);
  return { testo: CONSENSO(c.nome), tasti: TASTI_CONSENSO };
}

// risposta al consenso. Ritorna null se la chat non aspetta un consenso.
async function consenso(chat, testo, clienti) {
  const cid = await redis(["GET", K.inSospeso(chat)]);
  if (!cid) return null;
  if (/^(?:✅\s*)?(accetto|si|sì|ok)\b/i.test(testo)) {
    const vecchia = await redis(["GET", K.diCliente(cid)]);
    if (vecchia && vecchia !== chat) await redis(["DEL", K.chat(vecchia)]);
    const dal = new Date().toISOString();
    await redis(["SET", K.chat(chat), cid]); await redis(["SET", K.diCliente(cid), chat]);
    await redis(["SET", K.consenso(cid), dal]); await redis(["DEL", K.inSospeso(chat)]);
    const E = await elenco(); E[cid] = { chat, dal }; await salvaElenco(E);
    const c = clienti.find((x) => x.id === cid) || {};
    return { testo: "✅ Fatto" + (c.nome ? ", " + c.nome : "") + "! Da adesso quello che mi scrivi arriva al tuo coach.\n\n" + AIUTO_CLI, tasti: { remove_keyboard: true } };
  }
  if (/^(?:❌\s*)?(non accetto|no)\b/i.test(testo)) {
    await redis(["DEL", K.inSospeso(chat)]);
    return { testo: "Va bene, non ho salvato niente. Se cambi idea chiedi al coach un nuovo invito.", tasti: { remove_keyboard: true } };
  }
  return { testo: "Per continuare premi «✅ Accetto» oppure «❌ Non accetto».", tasti: TASTI_CONSENSO };
}

async function accoda(chat, c, testo, voci, settimana) {
  const id = await redis(["INCR", "jpt:tg:seq"]);
  const v = { id, ts: Date.now(), testo, da: "cliente", cliente: { id: c.id, nome: nomeDi(c) }, settimana: settimana || null, voci };
  await redis(["RPUSH", "jpt:tg:msgs", JSON.stringify(v)]); await redis(["LTRIM", "jpt:tg:msgs", "-200", "-1"]);
  await redis(["SET", K.ultimo(chat), String(id), "EX", "604800"]);
  return v;
}

// un messaggio da un cliente collegato. ctx = {chat, testo, foto, clienti, host, scarica}
async function messaggio(ctx) {
  const { chat, testo, foto, clienti } = ctx;
  const cid = await redis(["GET", K.chat(chat)]);
  if (!cid) return null;
  const c = clienti.find((x) => x.id === cid);
  if (!c) return { testo: "Il coach non ti ha ancora nella sua app (o ti ha tolto). Scrivigli per sistemare." };
  const nm = nomeDi(c);

  if (/^\/(?:start|aiuto|help)\b/i.test(testo)) return { testo: AIUTO_CLI };
  if (/^\/scollega\b/i.test(testo)) { await scollega(cid, false); return { testo: "Scollegato. Il coach non riceverà più i tuoi messaggi da qui. Per ricollegarti chiedigli un nuovo invito.", tasti: { remove_keyboard: true } }; }
  if (/^\/annulla\b/i.test(testo)) {
    const ult = await redis(["GET", K.ultimo(chat)]);
    if (!ult) return { testo: "Non c'è niente da annullare." };
    await redis(["RPUSH", "jpt:tg:ann", ult]); await redis(["LTRIM", "jpt:tg:ann", "-100", "-1"]); await redis(["DEL", K.ultimo(chat)]);
    return { testo: "↩️ Ultimo messaggio annullato: il coach non lo vedrà." };
  }
  const mp = testo.match(/^\/promemoria(?:@\w+)?\s*(on|off|si|sì|no)?\s*$/i);
  if (mp) {
    if (mp[1]) { const on = /^(on|si|sì)$/i.test(mp[1]); await redis(["SET", K.prom(cid), on ? "1" : "0"]); return { testo: on ? "🔔 Promemoria accesi: pesata ogni mattina, check-in la domenica." : "🔕 Promemoria spenti. Per riaccenderli: /promemoria on" }; }
    const on = (await redis(["GET", K.prom(cid)])) !== "0";
    return { testo: "Promemoria " + (on ? "accesi 🔔" : "spenti 🔕") + ". /promemoria on · /promemoria off" };
  }

  if (foto) {
    let dati;
    try { dati = await ctx.scarica(); } catch (e) { return { testo: "Non riesco a scaricare la foto, riprova tra poco." }; }
    const fid = await redis(["INCR", "jpt:tg:fseq"]);
    await redis(["SET", "jpt:tg:foto:" + fid, dati, "EX", "2592000"]);
    await accoda(chat, c, testo || "📷 foto", [{ tipo: "foto", foto: String(fid), testo: testo || "" }]);
    return { testo: "📷 Foto ricevuta, grazie! La vede il tuo coach." };
  }

  // pasti di oggi: solo i suoi
  const mpa = /^\/?(?:pasti|dieta|piano alimentare|cosa mangio)\b/i.test(testo) && eRichiesta(testo);
  const mtick = testo.match(/^(?:✅|⬜)\s*(\d{1,2})\b/) || testo.match(/^(?:fatt[oiae]|mangiat[oiae]|spunta)\s+((?:\d{1,2}[\s,e]*)+)$/i);
  const mfine = /^(?:🏁\s*)?fine pasti$/i.test(testo);
  if (mpa || mtick || mfine) {
    await P.conDiete([c]);
    const iso = P.oggiRoma();
    const g = c.dieta ? P.giornoPiano(c.dieta, iso) : null;
    if (!g || !(g.pasti || []).length) return { testo: "Il coach non ti ha ancora dato un piano alimentare qui. Chiedi a lui.", tasti: { remove_keyboard: true } };
    let F = await P.fatti(c.id, iso);
    if (mpa) return { testo: P.elenco(c.nome || nm, g, iso, F), tasti: P.tastiera(g, F) };
    if (mfine) {
      const nomi = await P.accoda(c, iso, g, F, { da: "cliente" });
      return { testo: "🏁 " + F.length + "/" + g.pasti.length + " pasti oggi" + (nomi.length ? " (" + nomi.join(", ") + ")" : "") + ". Grazie, lo vede il tuo coach!", tasti: { remove_keyboard: true } };
    }
    const nums = String(mtick[1]).split(/[\s,e]+/).map(Number).filter((n) => n >= 1 && n <= g.pasti.length);
    if (!nums.length) return { testo: "Numero di pasto non valido: oggi sono " + g.pasti.length + ".", tasti: P.tastiera(g, F) };
    const out = [];
    for (const n of nums) {
      if (/^✅/.test(testo) && F.includes(n)) { F = F.filter((x) => x !== n); out.push("↩️ " + g.pasti[n - 1].n + " tolto"); }
      else if (!F.includes(n)) { F.push(n); out.push("✅ " + g.pasti[n - 1].n); }
    }
    await P.salva(c.id, iso, F);
    return { testo: (out.join("\n") || "Già segnato") + " · " + F.length + "/" + g.pasti.length + " fatti", tasti: P.tastiera(g, F) };
  }

  // scheda di oggi: solo la sua
  if (/^\/?(?:scheda|allenamento|seduta|workout)\b/i.test(testo) && eRichiesta(testo)) {
    if (!c.t) return { testo: "Il coach non ha ancora messo online la tua scheda. Chiedi a lui." };
    const og = c.oggi;
    const link = (ctx.locale ? "http://" : "https://") + ctx.host + "/c/" + c.t;
    return { testo: "📋 " + (og && og.titolo ? og.titolo : "La tua scheda") + "\n" + (og && og.righe && og.righe.length ? og.righe.join("\n") + "\n" : "") + "\n✍️ Segna kg, ripetizioni e RPE qui: " + link };
  }

  const r = parse(testo, { clienti: [c] });
  const voci = r.voci;
  if (!voci.length || voci.every((v) => v.tipo === "nota" && !v.capito && v.testo.split(/\s+/).length < 3)) return { testo: "Non ho capito cosa segnare 🤔\n\n" + AIUTO_CLI };
  const v = await accoda(chat, c, testo, voci, r.settimana);
  return { testo: "📥 Ricevuto!\n" + riepilogo({ voci: v.voci }).join("\n") + "\n\nLo vede il tuo coach. Sbagliato? /annulla" };
}

module.exports = { K, ELENCO, elenco, creaInvito, scollega, avvio, consenso, messaggio, nomeDi, AIUTO_CLI };
