// Controllo rapido: il servizio online e l'archivio sono attivi?
const { conf, redis, send, wrap } = require("./_lib");
module.exports = wrap(async (req, res) => {
  if (!conf()) return send(res, 200, { ok: false, archivio: false });
  await redis(["PING"]);
  send(res, 200, { ok: true, archivio: true, coach: !!(await redis(["EXISTS", "jpt:coach"])) });
});
