// Chiamato da Vercel Cron (vedi vercel.json):
//  - mattina: promemoria al coach + ai clienti collegati al bot
//  - sera (ogni giorno): controllo serale per il coach; la domenica anche check-in e riepilogo
//  - domenica: solo il messaggio della domenica (vecchio orario, resta valido)
// Ogni tipo parte al massimo una volta al giorno, anche se chiamato più volte.
const { redis, send, wrap } = require("./_lib");
const { tgToken, tgCall } = require("./_tg");
const T = require("./_tgcron");

const manda = async (chat, testo, tasti) => {
  try { await tgCall("sendMessage", Object.assign({ chat_id: chat, text: testo.slice(0, 4000), disable_web_page_preview: true }, tasti ? { reply_markup: tasti } : {})); return true; }
  catch (e) { return false; }
};
const domenicaRoma = () => new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Rome", weekday: "short" }).format(new Date()) === "Sun";

module.exports = wrap(async (req, res) => {
  const seg = process.env.CRON_SECRET;
  if (seg && req.headers.authorization !== "Bearer " + seg) return send(res, 401, { ok: false });
  const tipo = String((req.query && req.query.tipo) || "");
  if (!["mattina", "domenica", "sera"].includes(tipo)) return send(res, 400, { ok: false });
  if (!tgToken()) return send(res, 200, { ok: false, motivo: "token" });
  const chat = await redis(["GET", "jpt:tg:chat"]);
  if (!chat) return send(res, 200, { ok: false, motivo: "non collegato" });
  const oggi = new Date().toISOString().slice(0, 10);
  if (!(await redis(["SET", "jpt:tg:cron:" + tipo + ":" + oggi, "1", "NX", "EX", "172800"]))) return send(res, 200, { ok: true, motivo: "già mandato" });

  const domenica = tipo === "domenica" || (tipo === "sera" && (domenicaRoma() || (req.query && req.query.domenica === "1")));
  const coachOn = (await redis(["GET", "jpt:tg:prom"])) !== "0";
  let coach = 0, clienti = 0;
  // domenica: se è già partito il messaggio con il vecchio orario, non lo ripeto
  const domGia = domenica && !(await redis(["SET", "jpt:tg:cron:dom:" + oggi, "1", "NX", "EX", "172800"]));
  if (coachOn) {
    if (tipo === "mattina") coach += await manda(chat, await T.testoMattina());
    if (domenica && !domGia) coach += await manda(chat, await T.testoDomenica());
    if (tipo === "sera") { const cs = await T.controlloSera(); if (cs) coach += await manda(chat, cs.testo, cs.tasti); }
  }
  if (tipo === "mattina" || (domenica && !domGia)) {
    const { L } = await T.clientiBot();
    const { conDiete } = require("./_tgpasti");
    await conDiete(L.map((x) => x.c));
    for (const { c, chat: cc } of L) {
      if ((await redis(["GET", "jpt:tg:prom:" + c.id])) === "0") continue;
      clienti += await manda(cc, tipo === "mattina" ? T.testoMattinaCliente(c) : T.TESTO_DOMENICA_CLIENTE(c));
    }
  }
  send(res, 200, { ok: true, motivo: coachOn ? undefined : "spenti", coach, clienti });
});
