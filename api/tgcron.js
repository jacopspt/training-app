// Chiamato da Vercel Cron (vedi vercel.json): promemoria del mattino e messaggio della domenica.
// Manda al massimo un messaggio per tipo al giorno, anche se chiamato più volte.
const { redis, send, wrap } = require("./_lib");
const { tgToken, tgCall } = require("./_tg");
const { testoMattina, testoDomenica } = require("./_tgcron");

module.exports = wrap(async (req, res) => {
  const seg = process.env.CRON_SECRET;
  if (seg && req.headers.authorization !== "Bearer " + seg) return send(res, 401, { ok: false });
  const tipo = String((req.query && req.query.tipo) || "");
  if (tipo !== "mattina" && tipo !== "domenica") return send(res, 400, { ok: false });
  if (!tgToken()) return send(res, 200, { ok: false, motivo: "token" });
  const chat = await redis(["GET", "jpt:tg:chat"]);
  if (!chat) return send(res, 200, { ok: false, motivo: "non collegato" });
  if ((await redis(["GET", "jpt:tg:prom"])) === "0") return send(res, 200, { ok: true, motivo: "spenti" });
  const oggi = new Date().toISOString().slice(0, 10);
  if (!(await redis(["SET", "jpt:tg:cron:" + tipo + ":" + oggi, "1", "NX", "EX", "172800"]))) return send(res, 200, { ok: true, motivo: "già mandato" });
  const testo = tipo === "mattina" ? await testoMattina() : await testoDomenica();
  await tgCall("sendMessage", { chat_id: chat, text: testo.slice(0, 4000), disable_web_page_preview: true });
  send(res, 200, { ok: true });
});
