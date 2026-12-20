// «pasti Michele»: i pasti di oggi dal piano alimentare, con i tasti per spuntarli.
// Le spunte stanno nell'archivio (jpt:tg:pasti:<cliente>:<data>); con «Fine» vanno nell'app da confermare.
const { redis } = require("./_lib");

const oggiRoma = (ts) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format(ts ? new Date(ts) : new Date());
const giornoSett = (iso) => { const d = new Date(iso + "T12:00:00Z").getUTCDay(); return (d + 6) % 7; }; // 0 = lunedì
const NOMI = ["lun", "mar", "mer", "gio", "ven", "sab", "dom"];

function giornoPiano(dieta, iso) {
  if (!Array.isArray(dieta) || !dieta.length) return null;
  const i = giornoSett(iso);
  const perNome = dieta.find((d) => String(d.g || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").startsWith(NOMI[i]));
  return perNome || dieta[i % dieta.length];
}

async function fatti(cid, iso) { return ((await redis(["GET", "jpt:tg:pasti:" + cid + ":" + iso])) || "").split(",").filter(Boolean).map(Number); }
async function salva(cid, iso, L) { await redis(["SET", "jpt:tg:pasti:" + cid + ":" + iso, [...new Set(L)].sort((a, b) => a - b).join(","), "EX", "1209600"]); }

function tastiera(g, F) {
  const righe = (g.pasti || []).map((p, i) => [{ text: (F.includes(i + 1) ? "✅ " : "⬜ ") + (i + 1) + " " + p.n }]);
  righe.push([{ text: "🏁 Fine pasti" }]);
  return { keyboard: righe, resize_keyboard: true, is_persistent: true };
}

function elenco(nome, g, iso, F) {
  const t = ["🍽 Pasti di oggi — " + nome + " (" + (g.g || iso) + (g.on ? ", allenamento" : g.on === false ? ", riposo" : "") + (g.kcal ? ", " + g.kcal + " kcal" : "") + ")"];
  (g.pasti || []).forEach((p, i) => {
    t.push("\n" + (F.includes(i + 1) ? "✅" : "⬜") + " " + (i + 1) + ". " + p.n + (p.o ? " · " + p.o : ""));
    (p.a || []).forEach((x) => t.push("   • " + x));
    if (p.alt) t.push("   ⇄ in alternativa: " + p.alt);
  });
  t.push("\nTocca i tasti in basso per segnare i pasti fatti, poi «🏁 Fine pasti».");
  return t.join("\n");
}

// mette in coda (per l'app) il riepilogo dei pasti fatti del giorno
async function accoda(c, iso, g, F, opz) {
  const id = await redis(["INCR", "jpt:tg:seq"]);
  const nomi = F.map((i) => (g.pasti[i - 1] || {}).n).filter(Boolean);
  const v = { id, ts: Date.now(), testo: "🍽 pasti " + iso, da: (opz && opz.da) || undefined, cliente: { id: c.id, nome: ((c.nome || "") + " " + (c.cognome || "")).trim() }, settimana: null, voci: [{ tipo: "pasti", data: iso, fatti: nomi, tot: (g.pasti || []).length }] };
  await redis(["RPUSH", "jpt:tg:msgs", JSON.stringify(v)]); await redis(["LTRIM", "jpt:tg:msgs", "-200", "-1"]); await redis(["SET", "jpt:tg:ultimo", String(id)]);
  return nomi;
}

// pasti fatti negli ultimi 7 giorni (per il riepilogo della domenica)
async function settimanaPasti(c, ora) {
  if (!c.dieta) return null;
  let fattiTot = 0, tot = 0, giorni = 0;
  for (let k = 0; k < 7; k++) {
    const iso = oggiRoma(ora - k * 86400000);
    const F = await fatti(c.id, iso);
    const g = giornoPiano(c.dieta, iso);
    if (!g || !F.length) continue; // contano solo i giorni segnati sul bot
    tot += (g.pasti || []).length; fattiTot += F.length; giorni++;
  }
  return fattiTot ? { fatti: fattiTot, tot, giorni } : null;
}

// la rubrica ha solo «dieta: true»: qui metto i piani veri, letti dalla chiave a parte
async function conDiete(clienti) {
  let D = {};
  try { D = JSON.parse((await redis(["GET", "jpt:tg:diete"])) || "{}") || {}; } catch (e) {}
  clienti.forEach((c) => { c.dieta = Array.isArray(D[c.id]) ? D[c.id] : (Array.isArray(c.dieta) ? c.dieta : null); });
  return clienti;
}

module.exports = { conDiete, oggiRoma, giornoPiano, fatti, salva, tastiera, elenco, accoda, settimanaPasti };
