// Webhook del bot Telegram: Telegram chiama questo indirizzo a ogni messaggio.
// Accetta solo la chat del coach (collegata dall'app con «🤖 Collega Telegram»).
// I messaggi letti restano in archivio finché l'app non li ritira: niente viene
// scritto nei dati del coach senza che lui prema «Applica» nell'app.
const crypto = require("crypto");
const { redis, send, body, wrap } = require("./_lib");
const { tgToken, tgSegreto, tgCall, tgScarica } = require("./_tg");
const { parse, eRichiesta, riepilogo, low, trovaCliente } = require("./_tgparse");
const P = require("./_tgpasti");
const CLI = require("./_tgcli");

const AIUTO =
  "Scrivimi il nome del cliente e poi cosa vuoi segnare, separato da virgole. Esempi:\n\n" +
  "• Marco peso 82,4\n" +
  "• Marco panca RPE 8, squat dolore ginocchio 6\n" +
  "• Anna hip thrust carico troppo alto, recupero scarso\n" +
  "• Anna W3 leg press RPE alto. note: ha dormito poco\n" +
  "• Luca vita 90, sonno 2, energia 3\n" +
  "• scheda Marco  → la seduta di oggi e il link per compilarla\n" +
  "• una foto con «Marco» nella didascalia → foto progressi nel suo check-in\n" +
  "• pasti Marco  → i pasti di oggi, con i tasti per segnare quelli fatti\n\n" +
  "Comandi: /annulla toglie l'ultimo messaggio · /riepilogo la settimana · /promemoria on/off · /aiuto questi esempi.\n" +
  "Niente entra nell'app finché non premi «Applica» nella Dashboard.";

const risposta = (res, chat, testo, tasti) => send(res, 200, Object.assign({ method: "sendMessage", chat_id: chat, text: testo.slice(0, 4000) }, tasti ? { reply_markup: tasti } : {}));
const pari = (a, b) => { const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || "")); return x.length === y.length && crypto.timingSafeEqual(x, y); };

module.exports = wrap(async (req, res) => {
  if (req.method !== "POST") return send(res, 200, { ok: true, bot: !!tgToken() });
  if (!tgToken() || !pari(req.headers["x-telegram-bot-api-secret-token"], tgSegreto())) return send(res, 403, { ok: false });
  const u = body(req);
  const msg = u.message || u.edited_message;
  const foto = msg && Array.isArray(msg.photo) && msg.photo.length ? msg.photo : null;
  if (!msg || !msg.chat || (typeof msg.text !== "string" && !foto)) return send(res, 200, { ok: true });
  const chat = String(msg.chat.id);
  const testo = String(msg.text || msg.caption || "").trim().slice(0, 1500);
  const mio = await redis(["GET", "jpt:tg:chat"]);

  // collegamento: l'app apre t.me/<bot>?start=<codice> e Telegram manda «/start <codice>»
  const ms = testo.match(/^\/start(?:@\w+)?\s+([A-Za-z0-9]{8,40})$/);
  if (ms) {
    const atteso = await redis(["GET", "jpt:tg:pair"]);
    if (atteso && pari(ms[1], atteso)) {
      await redis(["SET", "jpt:tg:chat", chat]);
      await redis(["DEL", "jpt:tg:pair"]);
      return risposta(res, chat, "✅ Collegato! Da adesso questo bot accetta solo i tuoi messaggi.\n\n" + AIUTO);
    }
  }

  // chat dei clienti (invito dalla scheda del cliente, poi consenso): vedono solo i loro dati
  if (mio !== chat) {
    const rubC = JSON.parse((await redis(["GET", "jpt:tg:rubrica"])) || "{}");
    const clientiC = (rubC.clienti || []).filter((c) => c && c.id);
    let out = null;
    if (ms) {
      out = await CLI.avvio(chat, ms[1], clientiC);
      if (!out) return risposta(res, chat, "Codice scaduto o già usato. Se sei un cliente, chiedi al coach un nuovo invito. Se sei il coach, nell'app premi di nuovo «🤖 Collega Telegram».");
    }
    if (!out) out = await CLI.consenso(chat, testo, clientiC);
    if (!out) {
      const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
      out = await CLI.messaggio({ chat, testo, foto, clienti: clientiC, host, locale: /^(127\.0\.0\.1|localhost)(:|$)/.test(host),
        scarica: () => tgScarica((foto.filter((f) => !f.file_size || f.file_size <= 900000).pop() || foto[0]).file_id) });
    }
    if (!out) return risposta(res, chat, "Questo è il bot privato di un coach: non posso leggere i tuoi messaggi. Se sei un suo cliente, chiedigli il link d'invito.");
    return risposta(res, chat, out.testo, out.tasti);
  }

  // controllo serale: il coach tocca «📣 Sollecita Nome» e il bot scrive al cliente
  const msol = testo.match(/^📣\s*Sollecita\s+(.+)$/i);
  if (msol || /^✖️?\s*Chiudi$/i.test(testo)) {
    if (!msol) return risposta(res, chat, "Ok.", { remove_keyboard: true });
    const S = JSON.parse((await redis(["GET", "jpt:tg:soll"])) || "{}");
    const voce = Object.values(S).find((x) => x && x.nome && x.nome.toLowerCase() === msol[1].trim().toLowerCase());
    if (!voce) return risposta(res, chat, "Non trovo «" + msol[1].trim() + "» nel controllo di stasera.");
    const cchat = await redis(["GET", CLI.K.diCliente(voce.id)]);
    if (!cchat) return risposta(res, chat, voce.nome + " non è più collegato al bot.");
    if (voce.fatto) return risposta(res, chat, "Hai già sollecitato " + voce.nome + " stasera.");
    try { await tgCall("sendMessage", { chat_id: cchat, text: voce.testo }); }
    catch (e) { return risposta(res, chat, "Non riesco a scrivere a " + voce.nome + " (forse ha bloccato il bot)."); }
    voce.fatto = true; await redis(["SET", "jpt:tg:soll", JSON.stringify(S), "EX", "172800"]);
    const restano = Object.values(S).filter((x) => !x.fatto);
    return risposta(res, chat, "📣 Mandato a " + voce.nome + ":\n«" + voce.testo + "»", restano.length ? { keyboard: restano.map((x) => [{ text: "📣 Sollecita " + x.nome }]).concat([[{ text: "✖️ Chiudi" }]]), resize_keyboard: true } : { remove_keyboard: true });
  }

  if (/^\/(?:start|aiuto|help)\b/i.test(testo)) return risposta(res, chat, AIUTO);
  if (/^\/annulla\b/i.test(testo)) {
    const ult = await redis(["GET", "jpt:tg:ultimo"]);
    if (!ult) return risposta(res, chat, "Non c'è niente da annullare.");
    await redis(["RPUSH", "jpt:tg:ann", ult]);
    await redis(["LTRIM", "jpt:tg:ann", "-100", "-1"]);
    await redis(["DEL", "jpt:tg:ultimo"]);
    return risposta(res, chat, "↩️ Ultimo messaggio annullato: non comparirà nell'app (se l'avevi già applicato, toglilo con ↩ nell'app).");
  }

  const mp = testo.match(/^\/promemoria(?:@\w+)?\s*(on|off|si|sì|no)?\s*$/i);
  if (mp) {
    if (mp[1]) { const on = /^(on|si|sì)$/i.test(mp[1]); await redis(["SET", "jpt:tg:prom", on ? "1" : "0"]); return risposta(res, chat, on ? "🔔 Promemoria accesi: pesata e allenamento ogni mattina, check-in e riepilogo la domenica sera." : "🔕 Promemoria spenti. Per riaccenderli: /promemoria on"); }
    const on = (await redis(["GET", "jpt:tg:prom"])) !== "0";
    return risposta(res, chat, "Promemoria " + (on ? "accesi 🔔" : "spenti 🔕") + ".\nOgni mattina (circa 7:00): pesata + allenamento di oggi.\nDomenica (circa 18:00): check-in da chiedere + riepilogo della settimana.\n/promemoria on · /promemoria off");
  }
  if (/^\/riepilogo\b/i.test(testo)) { const { riepilogoSettimana } = require("./_tgcron"); return risposta(res, chat, await riepilogoSettimana()); }

  const rub = JSON.parse((await redis(["GET", "jpt:tg:rubrica"])) || "{}");
  const clienti = (rub.clienti || []).filter((c) => c && c.id);

  // foto dei progressi: la salvo e la metto in coda come le altre voci
  if (foto) {
    const scelta = foto.filter((f) => !f.file_size || f.file_size <= 900000).pop() || foto[0];
    let dati;
    try { dati = await tgScarica(scelta.file_id); } catch (e) { return risposta(res, chat, "Non riesco a scaricare la foto da Telegram, riprova tra poco."); }
    const fid = await redis(["INCR", "jpt:tg:fseq"]);
    await redis(["SET", "jpt:tg:foto:" + fid, dati, "EX", "2592000"]);
    const rf = parse(testo || "", rub);
    let chi = rf.cliente;
    if (!chi && !testo && clienti.length === 1) chi = clienti[0];
    const nc = rf.voci.filter((v) => v.tipo === "nota" && !v.capito).map((v) => v.testo).join(" ");
    const voci = rf.voci.filter((v) => !(v.tipo === "nota" && !v.capito)).concat([{ tipo: "foto", foto: String(fid), testo: nc }]);
    if (!chi && clienti.length) {
      await redis(["SET", "jpt:tg:attesa", JSON.stringify({ testo: testo, foto: String(fid), candidati: rf.candidati.map((c) => c.id) }), "EX", "3600"]);
      return risposta(res, chat, "📷 Foto ricevuta. Di quale cliente è? Rispondimi con il nome.\n(La prossima volta puoi scrivere il nome nella didascalia della foto.)");
    }
    const id = await redis(["INCR", "jpt:tg:seq"]);
    const v = { id, ts: Date.now(), testo: testo || "📷 foto", cliente: chi ? { id: chi.id, nome: ((chi.nome || "") + " " + (chi.cognome || "")).trim() } : null, settimana: rf.settimana, voci };
    await redis(["RPUSH", "jpt:tg:msgs", JSON.stringify(v)]); await redis(["LTRIM", "jpt:tg:msgs", "-200", "-1"]); await redis(["SET", "jpt:tg:ultimo", String(id)]);
    return risposta(res, chat, "📷 Foto di " + (v.cliente ? v.cliente.nome : "un cliente") + " ricevuta" + (voci.length > 1 ? " (+ " + riepilogo({ voci: voci.slice(0, -1) }).join(", ") + ")" : "") + ".\nLa trovi nell'app: Dashboard → 🤖 Da Telegram → Applica, e finisce nel check-in di oggi.");
  }

  // «pasti Michele» / «cosa mangio oggi»: piano alimentare di oggi con i tasti per spuntare
  const mpa = eRichiesta(testo) && testo.match(/^\/?(?:pasti|dieta|piano alimentare|cosa mangio)(?:@\w+)?\b\s*(?:di\s+oggi|oggi|per\s+oggi)?\s*(?:di|per)?\s*(.*)$/i);
  const mtick = testo.match(/^(?:✅|⬜)\s*(\d{1,2})\b/) || testo.match(/^(?:fatt[oiae]|mangiat[oiae]|spunta)\s+((?:\d{1,2}[\s,e]*)+)$/i);
  const mfine = /^(?:🏁\s*)?fine pasti$/i.test(testo);
  if (mpa || mtick || mfine) {
    const iso = P.oggiRoma();
    await P.conDiete(clienti);
    if (!clienti.some((c) => c.dieta)) return risposta(res, chat, "Il bot non ha ancora i piani alimentari: l'app aperta sul computer è una versione vecchia.\nChiudi la finestra dell'app e riaprila dall'icona (sotto il logo deve esserci «versione 20 dic 2026» o più nuova), poi riscrivimi «pasti».", { remove_keyboard: true });
    const conDieta = clienti.filter((c) => c.dieta);
    let chi = null;
    if (mpa) {
      const nome = mpa[1].trim();
      if (nome) { const tc = trovaCliente(nome, clienti); if (tc.scelti.length === 1) chi = tc.scelti[0]; else if (tc.scelti.length > 1) return risposta(res, chat, "Ho più clienti con questo nome: " + tc.scelti.map((c) => (c.nome + " " + c.cognome).trim()).join(", ") + ". Scrivi «pasti» con nome e cognome."); else return risposta(res, chat, "Non trovo il cliente «" + nome + "»."); }
      else chi = conDieta.length === 1 ? conDieta[0] : (conDieta.find((c) => c.aperto) || null);
      if (!chi) return risposta(res, chat, conDieta.length ? "Di chi? Scrivi per esempio «pasti " + (conDieta[0].nome || conDieta[0].cognome) + "». Hanno un piano: " + conDieta.map((c) => (c.nome + " " + c.cognome).trim()).join(", ") + "." : "Nessun cliente ha ancora un piano alimentare nell'app (Alimentazione → crea il piano), oppure l'app non è stata aperta dopo averlo creato.");
      await redis(["SET", "jpt:tg:pctx", chi.id, "EX", "86400"]);
    } else {
      const cid = await redis(["GET", "jpt:tg:pctx"]);
      chi = clienti.find((c) => c.id === cid) || null;
      if (!chi) return risposta(res, chat, "Prima scrivi «pasti» e il nome del cliente.", { remove_keyboard: true });
    }
    const nm = ((chi.nome || "") + " " + (chi.cognome || "")).trim();
    const g = P.giornoPiano(chi.dieta, iso);
    if (!g || !(g.pasti || []).length) return risposta(res, chat, nm + " non ha un piano alimentare nell'app (o non ha pasti per oggi). Crealo in Alimentazione e riapri l'app.", { remove_keyboard: true });
    let F = await P.fatti(chi.id, iso);
    if (mpa) return risposta(res, chat, P.elenco(nm, g, iso, F), P.tastiera(g, F));
    if (mfine) {
      const nomi = await P.accoda(chi, iso, g, F);
      return risposta(res, chat, "🏁 " + nm + ": " + F.length + "/" + g.pasti.length + " pasti oggi" + (nomi.length ? " (" + nomi.join(", ") + ")" : "") + ".\nLo trovi nell'app: Dashboard → 🤖 Da Telegram → Applica (va nel check-in di oggi).", { remove_keyboard: true });
    }
    const nums = String(mtick[1]).split(/[\s,e]+/).map(Number).filter((n) => n >= 1 && n <= g.pasti.length);
    if (!nums.length) return risposta(res, chat, "Numero di pasto non valido: oggi sono " + g.pasti.length + ".", P.tastiera(g, F));
    const msgs = [];
    for (const n of nums) {
      if (/^✅/.test(testo) && F.includes(n)) { F = F.filter((x) => x !== n); msgs.push("↩️ " + g.pasti[n - 1].n + " tolto"); }
      else if (!F.includes(n)) { F.push(n); msgs.push("✅ " + g.pasti[n - 1].n); }
    }
    await P.salva(chi.id, iso, F);
    return risposta(res, chat, (msgs.join("\n") || "Già segnato") + " · " + F.length + "/" + g.pasti.length + " fatti", P.tastiera(g, F));
  }

  // «scheda Marco» / «/scheda» / «scheda di oggi»: manda la seduta e il link da compilare
  const mk = eRichiesta(testo) && testo.match(/^\/?(?:scheda|allenamento|seduta|workout)(?:@\w+)?\b\s*(?:di\s+oggi|oggi|per\s+oggi)?\s*(?:di|per)?\s*(.*)$/i);
  if (mk) {
    const conLink = clienti.filter((c) => c.t);
    let chi = null, resto = "";
    const nome = mk[1].replace(/\b(?:di|per)?\s*oggi\b/i, "").trim();
    if (nome) {
      const tc = trovaCliente(nome, clienti);
      const fra = tc.scelti.length > 1 && tc.scelti.filter((c) => c.t).length === 1 ? tc.scelti.filter((c) => c.t) : tc.scelti;
      if (fra.length === 1) { chi = fra[0]; resto = tc.resto; }
      else if (fra.length > 1) return risposta(res, chat, "Ho più clienti con questo nome: " + fra.map((c) => (c.nome + " " + c.cognome).trim()).join(", ") + ".\nScrivi «scheda» con nome e cognome.");
      else return risposta(res, chat, "Non trovo il cliente «" + nome + "». " + (conLink.length ? "Hanno la scheda online: " + conLink.map((c) => (c.nome + " " + c.cognome).trim()).join(", ") + "." : ""));
    } else if (conLink.length === 1) chi = conLink[0];
    if (!chi) return risposta(res, chat, conLink.length
      ? "Di chi vuoi la scheda? Scrivi per esempio «scheda " + (conLink[0].nome || conLink[0].cognome) + "».\nHanno il link: " + conLink.map((c) => (c.nome + " " + c.cognome).trim()).join(", ") + "."
      : "Nessun cliente ha ancora la scheda online. Nell'app apri il cliente, vai in Schede e premi «🌐 Link cliente», poi riprova.");
    const nm = ((chi.nome || "") + " " + (chi.cognome || "")).trim();
    if (!chi.t) return risposta(res, chat, nm + " non ha ancora la scheda online. Nell'app apri " + nm + ", vai in Schede e premi «🌐 Link cliente», poi riprova.");
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
    const locale = /^(127\.0\.0\.1|localhost)(:|$)/.test(host);
    const link = (locale ? "http://" : "https://") + host + "/c/" + chi.t;
    // «scheda Michele gambe»: sceglie la scheda per nome tra quelle del programma aperto
    let og = chi.oggi;
    const sch = chi.schede || [];
    const parole = low(resto).replace(/\b(?:di|per)?\s*oggi\b/, " ").split(/\s+/).filter((w) => w.length >= 3);
    if (parole.length && sch.length) {
      const trov = sch.filter((x) => parole.every((w) => low(x.titolo).includes(w)));
      if (trov.length >= 1) og = trov[0];
      else return risposta(res, chat, "Non trovo la scheda «" + resto.trim() + "». Le schede di " + ((chi.nome || "") + " " + (chi.cognome || "")).trim() + " sono: " + sch.map((x) => x.titolo.replace(/ · W\d+$/, "")).join(", ") + ".");
    }
    const altre = sch.filter((x) => !og || x.titolo !== og.titolo).map((x) => x.titolo.replace(/ · W\d+$/, ""));
    return risposta(res, chat, "📋 " + nm + (og && og.titolo ? " — " + og.titolo : "") + "\n" + (og && og.righe && og.righe.length ? og.righe.join("\n") + "\n" : "") +
      (altre.length ? "\nAltre schede: " + altre.map((x) => "«scheda " + (chi.nome || chi.cognome) + " " + x.toLowerCase() + "»").join(", ") + "\n" : "") +
      "\n✍️ Da compilare (kg, ripetizioni, RPE): " + link + "\nQuello che segni arriva nell'app in Dashboard → «Carichi arrivati online».");
  }
  let completo = testo;
  let r = parse(completo, rub);

  // risposta a una domanda «di chi parli?»: il messaggio è solo un nome
  const attesa = JSON.parse((await redis(["GET", "jpt:tg:attesa"])) || "null");
  if (attesa && !r.voci.length) {
    let scelta = r.cliente;
    if (attesa.candidati && attesa.candidati.length) {
      const t = low(testo).trim();
      const fra = clienti.filter((c) => attesa.candidati.includes(c.id) && (low(c.cognome) === t || low(c.nome) === t || low(c.nome + " " + c.cognome) === t || low(c.cognome + " " + c.nome) === t));
      scelta = fra.length === 1 ? fra[0] : (r.cliente && attesa.candidati.includes(r.cliente.id) ? r.cliente : null);
    }
    if (scelta) {
      completo = attesa.testo || "📷 foto";
      r = parse(attesa.testo || "", { clienti: [scelta] });
      r.cliente = scelta;
      if (attesa.foto) r.voci = r.voci.filter((v) => !(v.tipo === "nota" && !v.capito)).concat([{ tipo: "foto", foto: attesa.foto, testo: r.voci.filter((v) => v.tipo === "nota" && !v.capito).map((v) => v.testo).join(" ") }]);
      await redis(["DEL", "jpt:tg:attesa"]);
    }
  }

  if (!r.voci.length || (!r.cliente && !r.candidati.length && r.voci.every((v) => v.tipo === "nota" && !v.capito))) return risposta(res, chat, "Non ho trovato niente da segnare 🤔\n\n" + AIUTO);
  if (!r.cliente && clienti.length) {
    const cand = r.candidati.length ? r.candidati : [];
    await redis(["SET", "jpt:tg:attesa", JSON.stringify({ testo: completo, candidati: cand.map((c) => c.id) }), "EX", "3600"]);
    if (cand.length) return risposta(res, chat, "Ho più clienti con questo nome: " + cand.map((c) => (c.nome + " " + c.cognome).trim()).join(", ") + ".\nRispondimi con il cognome.");
    return risposta(res, chat, "Di quale cliente parli? Rispondimi solo con il nome (es. «" + ((clienti[0].nome || clienti[0].cognome) || "Marco") + "»).");
  }
  await redis(["DEL", "jpt:tg:attesa"]);

  const id = await redis(["INCR", "jpt:tg:seq"]);
  const voce = {
    id, ts: Date.now(), testo: completo,
    cliente: r.cliente ? { id: r.cliente.id, nome: ((r.cliente.nome || "") + " " + (r.cliente.cognome || "")).trim() } : null,
    settimana: r.settimana, voci: r.voci,
  };
  await redis(["RPUSH", "jpt:tg:msgs", JSON.stringify(voce)]);
  await redis(["LTRIM", "jpt:tg:msgs", "-200", "-1"]);
  await redis(["SET", "jpt:tg:ultimo", String(id)]);

  const righe = riepilogo(r);
  const dubbi = r.voci.some((v) => (v.tipo === "esercizio" && !v.esercizio) || (v.tipo === "nota" && !v.capito));
  return risposta(res, chat,
    "📥 " + (voce.cliente ? voce.cliente.nome : "Senza cliente") + (r.settimana ? " · W" + r.settimana : "") + "\n" + righe.join("\n") +
    "\n\n" + (dubbi ? "Controlla i punti con ❓ prima di applicare. " : "") + "Lo trovi nell'app: Dashboard → 🤖 Da Telegram. Sbagliato? /annulla");
});
