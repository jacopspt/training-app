// Il cliente apre il suo link /c/<codice>: restituisce la sua pagina.
const { redis, okToken, ungz, wrap } = require("./_lib");
const msg = (t) => '<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>JacopsPT</title></head>'
  + '<body style="font-family:Arial,sans-serif;background:#f4f5f7;color:#1c2127;padding:40px 20px;text-align:center">'
  + '<div style="font-weight:800;color:#1e3a5f;font-size:22px">JACOPSPT</div><div style="color:#d4a017;font-size:11px;font-weight:800;letter-spacing:.12em">OVER 40 FITNESS</div>'
  + '<p style="margin-top:28px;font-size:16px">' + t + '</p></body></html>';
module.exports = wrap(async (req, res) => {
  const t = String((req.query && req.query.t) || "");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("X-Robots-Tag", "noindex");
  if (!okToken(t)) { res.statusCode = 404; return res.end(msg("Link non valido. Chiedi al coach di mandartelo di nuovo.")); }
  const z = await redis(["GET", "jpt:c:" + t + ":html"]);
  if (!z) { res.statusCode = 404; return res.end(msg("Questa scheda non è più attiva. Chiedi al coach il link nuovo.")); }
  res.statusCode = 200;
  res.end(ungz(z));
});
