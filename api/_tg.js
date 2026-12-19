// Funzioni comuni del bot Telegram di JacopsPT.
// Il token del bot sta SOLO nelle variabili d'ambiente di Vercel (TELEGRAM_BOT_TOKEN).
const crypto = require("crypto");
const tgToken = () => String(process.env.TELEGRAM_BOT_TOKEN || "").trim();
const tgApi = () => (process.env.TELEGRAM_API || "https://api.telegram.org").replace(/\/+$/, "");
// segreto che Telegram rimanda a ogni messaggio: così nessun altro può fingersi Telegram
const tgSegreto = () => crypto.createHash("sha256").update("jpt-tg|" + tgToken()).digest("hex").slice(0, 48);
async function tgCall(metodo, dati) {
  const r = await fetch(tgApi() + "/bot" + tgToken() + "/" + metodo, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(dati || {}),
  });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) { const e = new Error("telegram: " + (j.description || r.status)); e.code = 502; throw e; }
  return j.result;
}
// scarica un file (foto) da Telegram e lo restituisce come data URL base64
async function tgScarica(fileId) {
  const f = await tgCall("getFile", { file_id: fileId });
  const r = await fetch(tgApi() + "/file/bot" + tgToken() + "/" + f.file_path);
  if (!r.ok) throw new Error("download " + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > 1500000) throw new Error("troppo grande");
  return "data:image/jpeg;base64," + buf.toString("base64");
}
module.exports = { tgToken, tgSegreto, tgCall, tgScarica };
