// Webhook del bot Telegram: Telegram chiama questo indirizzo a ogni messaggio.
// Accetta solo la chat del coach (collegata dall'app con «🤖 Collega Telegram»).
// I messaggi letti restano in archivio finché l'app non li ritira: niente viene
// scritto nei dati del coach senza che lui prema «Applica» nell'app.
const crypto = require("crypto");
const { redis, send, body, wrap } = require("./_lib");
const { tgToken, tgSegreto } = require("./_tg");
const { parse, riepilogo, low } = require("./_tgparse");

const AIUTO =
  "Scrivimi il nome del cliente e poi cosa vuoi segnare, separato da virgole. Esempi:\n\n" +
  "• Marco peso 82,4\n" +
  "• Marco panca RPE 8, squat dolore ginocchio 6\n" +
  "• Anna hip thrust carico troppo alto, recupero scarso\n" +
  "• Anna W3 leg press RPE alto. note: ha dormito poco\n" +
  "• Luca vita 90, sonno 2, energia 3\n\n" +
  "Comandi: /annulla toglie l'ultimo messaggio · /aiuto mostra questi esempi.\n" +
  "Niente entra nell'app finché non premi «Applica» nella Dashboard.";

const risposta = (res, chat, testo) => send(res, 200, { method: "sendMessage", chat_id: chat, text: testo.slice(0, 4000) });
const pari = (a, b) => { const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || "")); return x.length === y.length && crypto.timingSafeEqual(x, y); };

module.exports = wrap(async (req, res) => {
  if (req.method !== "POST") return send(res, 200, { ok: true, bot: !!tgToken() });
  if (!tgToken() || !pari(req.headers["x-telegram-bot-api-secret-token"], tgSegreto())) return send(res, 403, { ok: false });
  const u = body(req);
  const msg = u.message || u.edited_message;
  if (!msg || !msg.chat || typeof msg.text !== "string") return send(res, 200, { ok: true });
  const chat = String(msg.chat.id);
  const testo = msg.text.trim().slice(0, 1500);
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
    if (mio !== chat) return risposta(res, chat, "Codice scaduto o non valido. Nell'app premi di nuovo «🤖 Collega Telegram».");
  }
  if (mio !== chat) return risposta(res, chat, "Questo è il bot privato di un coach: non posso leggere i tuoi messaggi.");

  if (/^\/(?:start|aiuto|help)\b/i.test(testo)) return risposta(res, chat, AIUTO);
  if (/^\/annulla\b/i.test(testo)) {
    const ult = await redis(["GET", "jpt:tg:ultimo"]);
    if (!ult) return risposta(res, chat, "Non c'è niente da annullare.");
    await redis(["RPUSH", "jpt:tg:ann", ult]);
    await redis(["LTRIM", "jpt:tg:ann", "-100", "-1"]);
    await redis(["DEL", "jpt:tg:ultimo"]);
    return risposta(res, chat, "↩️ Ultimo messaggio annullato: non comparirà nell'app (se l'avevi già applicato, toglilo con ↩ nell'app).");
  }

  const rub = JSON.parse((await redis(["GET", "jpt:tg:rubrica"])) || "{}");
  const clienti = (rub.clienti || []).filter((c) => c && c.id);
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
      completo = attesa.testo;
      r = parse(attesa.testo, { clienti: [scelta] });
      r.cliente = scelta;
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
