// Legge i messaggi Telegram del coach (italiano libero, senza AI) e li trasforma in voci:
//   «Marco peso 82,4, panca RPE 8, spalla dolore 6, recupero scarso»
// rubrica = { clienti:[{id, nome, cognome, esercizi:[nomi]}] } mandata dall'app.
// Risultato: { cliente, candidati, settimana, voci:[...] }
//   voce: {tipo:'misura', campo:'peso'|'vita'|..., val}
//         {tipo:'esercizio', esercizio, candidati, rpe, rpeAlto, dolore, carico, recupero, testo}
//         {tipo:'recupero', val:'scarso'|'medio'|'buono'}
//         {tipo:'nota', testo, zona, dolore}

const low = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’'`]/g, " ");
const parole = (s) => low(s).replace(/[^a-z0-9.]+/g, " ").trim().split(" ").filter(Boolean);
const numero = (s) => { const n = parseFloat(String(s).replace(",", ".")); return isNaN(n) ? null : n; };

const MISURE = [
  ["peso", /\b(?:peso|pesa|pesato|bilancia)\s*:?\s*(?:(?:di |da )?(?:oggi|stamattina|stamani|stasera|ieri|mattina|questa mattina|a digiuno|attuale|e|di|circa)\s*:?\s+){0,3}(\d{2,3}(?:\.\d{1,2})?)(?!\s*(?:rip|x|kg\s*x))/],
  ["vita", /\b(?:girovita|vita|circonferenza vita)\s*:?\s*(\d{2,3}(?:\.\d)?)/],
  ["fianchi", /\bfianch[io]\s*:?\s*(\d{2,3}(?:\.\d)?)/],
  ["braccio", /\bbracci[oa]\s*:?\s*(\d{2}(?:\.\d)?)\s*(?:cm)?\b/],
  ["coscia", /\bcosci[ae]\s*:?\s*(\d{2}(?:\.\d)?)\s*(?:cm)?\b/],
  ["sonno", /\bsonno\s*:?\s*([1-5])(?:\s*\/\s*5)?\b(?!\s*(?:\.\d|ore|ora|h\b|min))/],
  ["energia", /\benergia\s*:?\s*([1-5])(?:\s*\/\s*5)?\b/],
  ["piano", /\b(?:piano|dieta|aderenza)\s*:?\s*([1-5])(?:\s*\/\s*5)?\b/],
];
const LIMITI = { peso: [30, 250], vita: [40, 200], fianchi: [50, 200], braccio: [15, 70], coscia: [30, 100] };

const ZONE = { spalla: /spall|cuffia/, gomito: /gomit/, polso: /\bpols[oi]\b/, cervicale: /cervical|\bcollo\b/, lombare: /lomba|schiena|sciatic/, anca: /\banc[ah]e?\b|inguine|pube/, ginocchio: /ginocch|rotul|menisc/, caviglia: /cavigli|achille|tallon/ };

const REC = [
  [/recupero\s*(?:e\s*)?(?:scarso|pessimo|basso|insufficiente|non (?:ottimale|buono)|male|brutto)|non (?:ho |ha )?recuperat|poco recupero/, "scarso"],
  [/recupero\s*(?:e\s*)?(?:medio|cosi\s*cosi|discreto|normale)/, "medio"],
  [/recupero\s*(?:e\s*)?(?:buono|ottimo|bene|ok)/, "buono"],
];

// nomi che possono indicare un cliente all'inizio del messaggio
function nomiCliente(c) {
  const n = low(c.nome).trim(), g = low(c.cognome).trim();
  const out = [];
  if (n && g) out.push(n + " " + g, g + " " + n);
  if (n) out.push(n);
  if (g) out.push(g);
  return out.filter(Boolean);
}

function trovaCliente(testo, clienti) {
  const t = low(testo).replace(/^\s*(?:cliente|per|di|atleta)\s+/, "").trimStart();
  let migliore = 0, scelti = [];
  for (const c of clienti) {
    for (const nm of nomiCliente(c)) {
      const re = new RegExp("^" + nm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![a-z0-9])");
      if (re.test(t)) {
        if (nm.length > migliore) { migliore = nm.length; scelti = [c]; }
        else if (nm.length === migliore && !scelti.includes(c)) scelti.push(c);
        break;
      }
    }
  }
  const resto = migliore ? t.slice(migliore).replace(/^[\s:,;.\-–]+/, "") : t;
  return { scelti, resto, trovato: migliore > 0 };
}

// esercizio citato all'inizio di un pezzo: confronta le parole con i nomi degli esercizi
const VUOTE = new Set(["con", "al", "alla", "ai", "su", "di", "da", "a", "la", "il", "lo", "le", "i", "gli", "in", "e"]);
function trovaEsercizio(pezzo, esercizi) {
  const pw = parole(pezzo).filter((w) => !VUOTE.has(w));
  if (!pw.length) return { nome: null, candidati: [], usate: 0 };
  let best = 0, cand = [];
  for (const nome of esercizi) {
    const ew = parole(nome).filter((w) => !VUOTE.has(w));
    if (!ew.length) continue;
    // quante parole iniziali del pezzo combaciano (anche abbreviate, min 3 lettere) con parole dell'esercizio
    let k = 0;
    while (k < pw.length && k < 4) {
      const w = pw[k];
      if (w.length < 3 && !/^\d/.test(w)) break;
      if (!ew.some((x) => x === w || (w.length >= 3 && x.startsWith(w)) || (x.length >= 4 && w.startsWith(x)))) break;
      k++;
    }
    if (!k) continue;
    // a parità vince chi ha il nome più corto (più specifico per quelle parole)
    const score = k * 100 - ew.length;
    if (score > best) { best = score; cand = [nome]; }
    else if (score === best) cand.push(nome);
  }
  if (!cand.length) return { nome: null, candidati: [], usate: 0 };
  const usate = Math.floor((best + 99) / 100);
  // nomi identici (stesso esercizio in più schede) non sono un'ambiguità
  const unici = [...new Set(cand.map((x) => low(x).trim()))];
  return unici.length === 1 ? { nome: cand[0], candidati: [], usate } : { nome: null, candidati: cand.slice(0, 5), usate };
}

function togliParole(pezzo, n) {
  // toglie le prime n parole "piene" dal pezzo (quelle usate per il nome dell'esercizio)
  let s = low(pezzo).trim(), tolte = 0;
  while (tolte < n && s) {
    const m = s.match(/^([a-z0-9.]+)\s*/);
    if (!m) { s = s.replace(/^[^a-z0-9]+/, ""); continue; }
    if (!VUOTE.has(m[1])) tolte++;
    s = s.slice(m[0].length);
  }
  return s.trim();
}

function leggiSensazioni(s) {
  const o = {};
  let m = s.match(/\brpe\s*:?\s*(\d{1,2}(?:\.\d)?)/);
  if (m) { const v = numero(m[1]); if (v != null && v >= 1 && v <= 10) o.rpe = v; }
  if (/\brpe\s*(?:molto\s*)?alt[oa]|molto dur[oa]|troppo dur[oa]|al limite|a cedimento|faticosissim/.test(s)) o.rpeAlto = true;
  m = s.match(/\b(?:dolore|male|fastidio|dolorante)\s*(?:a[l]?\w*\s+\w+\s*)?:?\s*(\d{1,2})(?:\s*\/\s*10)?\b/) || s.match(/\b(\d{1,2})\s*\/\s*10\b/);
  if (m) { const v = numero(m[1]); if (v != null && v >= 0 && v <= 10) o.dolore = v; }
  if (o.dolore == null && /\b(?:dolore|male|fastidio|fitta|dolorante)\b/.test(s)) o.dolore = "";
  if (/carico\s*(?:troppo\s*)?(?:alto|pesante|eccessivo)|troppo pesante|abbassa(?:re)?\s*(?:il\s*)?carico|non ce l\s*ha fatta|non ce l\s*ho fatta/.test(s)) o.carico = true;
  for (const [re, v] of REC) if (re.test(s)) { o.recupero = v; break; }
  return o;
}

function parse(testoOrig, rubrica) {
  const clienti = ((rubrica && rubrica.clienti) || []).filter((c) => c && c.id);
  const ris = { cliente: null, candidati: [], settimana: null, voci: [], testo: String(testoOrig || "").trim() };
  let testo = String(testoOrig || "").replace(/(\d),(\d)/g, "$1.$2");

  const tc = trovaCliente(testo, clienti);
  if (tc.scelti.length === 1) ris.cliente = tc.scelti[0];
  else if (tc.scelti.length > 1) ris.candidati = tc.scelti;
  else if (clienti.length === 1) ris.cliente = clienti[0];
  let corpo = tc.trovato ? tc.resto : low(testo);

  // settimana indicata nel messaggio: «W3», «sett 3», «settimana 3»
  const ms = corpo.match(/\b(?:w|sett(?:imana)?\.?)\s*(\d{1,2})\b/);
  if (ms) { ris.settimana = +ms[1]; corpo = corpo.replace(ms[0], " "); }

  // «note: ...» va tutto in nota, così com'è
  let notaLibera = "";
  const mn = corpo.match(/\b(?:note?|nota bene|commento)\s*:\s*([\s\S]+)$/);
  if (mn) { notaLibera = mn[1].trim(); corpo = corpo.slice(0, mn.index); }

  const esercizi = (ris.cliente && ris.cliente.esercizi) || (ris.candidati[0] && ris.candidati[0].esercizi) || [];
  const pezzi = corpo.split(/[,;\n]+|\.\s+|\s+(?:e|poi|inoltre)\s+(?=[a-z]+[a-z\s]*\b(?:rpe|dolore|male|fastidio|carico|peso)\b)/).map((x) => x.trim()).filter(Boolean);

  for (let p of pezzi) {
    p = p.replace(/\.$/, "").trim();
    if (!p) continue;
    let resto = " " + p + " ";
    // misure del check-in
    for (const [campo, re] of MISURE) {
      const m = resto.match(re);
      if (!m) continue;
      const v = numero(m[1]);
      const lim = LIMITI[campo];
      if (v == null || (lim && (v < lim[0] || v > lim[1]))) continue;
      ris.voci.push({ tipo: "misura", campo, val: v });
      resto = resto.replace(m[0], " ");
    }
    // «82.4 kg» da solo = peso
    if (!ris.voci.some((v) => v.campo === "peso")) {
      const mk = resto.match(/^\s*(\d{2,3}(?:\.\d{1,2})?)\s*(?:kg|chili|kili)?\s*$/);
      if (mk && numero(mk[1]) >= 30 && numero(mk[1]) <= 250 && (/kg|chili|kili/.test(resto) || /\./.test(mk[1]))) { ris.voci.push({ tipo: "misura", campo: "peso", val: numero(mk[1]) }); resto = " "; }
    }
    resto = resto.replace(/\s+/g, " ").trim();
    if (!resto || /^(?:kg|cm)$/.test(resto)) continue;

    const sens = leggiSensazioni(resto);
    const ex = trovaEsercizio(resto, esercizi);
    const zonaK = Object.keys(ZONE).find((k) => ZONE[k].test(resto));
    const haSens = sens.rpe != null || sens.rpeAlto || sens.dolore != null || sens.carico;

    if ((ex.nome || ex.candidati.length) && !(zonaK && ex.usate === 0)) {
      const dopo = togliParole(resto, ex.usate);
      const v = { tipo: "esercizio", esercizio: ex.nome, candidati: ex.candidati, citato: resto.split(" ").slice(0, ex.usate).join(" ") };
      Object.assign(v, sens);
      if (v.recupero) { ris.voci.push({ tipo: "recupero", val: v.recupero }); delete v.recupero; }
      v.testo = p.trim();
      if (!haSens && !dopo) v.soloNome = true;
      ris.voci.push(v);
      continue;
    }
    if (sens.recupero && !haSens) { ris.voci.push({ tipo: "recupero", val: sens.recupero }); continue; }
    // dolore a una zona (spalla, ginocchio...) senza esercizio: nota per l'assistente
    ris.voci.push({ tipo: "nota", testo: p.trim(), zona: zonaK || "", dolore: sens.dolore != null ? sens.dolore : null, capito: !!(zonaK || haSens) });
    if (sens.recupero) ris.voci.push({ tipo: "recupero", val: sens.recupero });
  }
  if (notaLibera) ris.voci.push({ tipo: "nota", testo: notaLibera, zona: Object.keys(ZONE).find((k) => ZONE[k].test(low(notaLibera))) || "", dolore: null, capito: true });
  return ris;
}

// testo breve di riepilogo per la risposta del bot
const CAMPI = { peso: ["⚖️ Peso", " kg"], vita: ["📏 Vita", " cm"], fianchi: ["📏 Fianchi", " cm"], braccio: ["📏 Braccio", " cm"], coscia: ["📏 Coscia", " cm"], sonno: ["😴 Sonno", "/5"], energia: ["⚡ Energia", "/5"], piano: ["🎯 Piano", "/5"] };
const virg = (n) => String(n).replace(".", ",");
function riepilogo(r) {
  const righe = [];
  for (const v of r.voci) {
    if (v.tipo === "misura") righe.push(CAMPI[v.campo][0] + " " + virg(v.val) + CAMPI[v.campo][1]);
    else if (v.tipo === "recupero") righe.push("😴 Recupero " + (v.val === "medio" ? "così così" : v.val));
    else if (v.tipo === "esercizio") {
      const nome = v.esercizio || ("«" + v.citato + "» (" + v.candidati.join(" / ") + ": scegli nell'app)");
      const b = [];
      if (v.rpe != null) b.push("RPE " + virg(v.rpe));
      if (v.rpeAlto) b.push("RPE alto");
      if (v.dolore != null) b.push("dolore" + (v.dolore !== "" ? " " + v.dolore + "/10" : ""));
      if (v.carico) b.push("carico troppo alto");
      righe.push("🏋 " + nome + (b.length ? ": " + b.join(", ") : v.soloNome ? "" : ": " + v.testo));
    } else if (v.tipo === "foto") righe.push("📷 Foto progressi" + (v.testo ? " (" + v.testo + ")" : "") + " → check-in");
    else if (v.zona && v.dolore != null) righe.push("🩹 " + v.zona[0].toUpperCase() + v.zona.slice(1) + ": dolore" + (v.dolore !== "" ? " " + v.dolore + "/10" : "") + " (nota nel Diario)");
    else righe.push((v.capito ? "📝 Nota: " : "❓ Non capito, va in nota: ") + v.testo);
  }
  return righe;
}

// «allenamento duro, panca RPE 9» o «dieta 4» sono racconti da segnare, non richieste di vedere scheda e pasti
function eRichiesta(testo) {
  const m = low(testo).trim().match(/^\/?(scheda|allenamento|seduta|workout|pasti|dieta|piano alimentare|cosa mangio)(?:@\w+)?\b\s*([\s\S]*)$/);
  if (!m) return false;
  if (/^(?:scheda|pasti|cosa mangio)$/.test(m[1])) return true;
  return !/\d|[,;:\n]|\b(?:rpe|dolor\w*|male|bene|dur[oa]|pesant\w*|stanc\w*|fatt[oa]|finit[oa]|salt\w*|andat[oa]|ok|ottim[oa]|buon[oa]|rispettat[oa]|seguit[oa]|sgarr\w*)\b/.test(m[2]);
}

module.exports = { parse, eRichiesta, riepilogo, low, trovaCliente };
