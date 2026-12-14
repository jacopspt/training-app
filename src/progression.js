// Generazione automatica delle settimane da una regola di progressione.
// Funzioni pure: nessuna dipendenza da React, testabili con node.

export const REGOLA_DEFAULT = {
  carico: 2.5,       // +kg a settimana (o +% se la serie è in percentuale)
  rip: 0,            // +ripetizioni a settimana (può essere negativo)
  rpe: 0,            // +RPE a settimana (max 10)
  deloadOgni: 4,     // ogni N settimane una di scarico (0 = mai)
  deloadCarico: 40,  // % di carico tolta nella settimana di scarico
  deloadSerie: 1,    // serie tolte nella settimana di scarico (minimo 1 rimane)
};

function num(v) {
  if (v === "" || v === null || v === undefined) return null;
  const n = parseFloat(String(v).replace(",", "."));
  return isNaN(n) ? null : n;
}

// Arrotonda a 0.5 e restituisce stringa senza ".0" inutili
export function fmt(n, step = 0.5) {
  const r = Math.round(n / step) * step;
  return String(Math.round(r * 100) / 100);
}

function add(v, delta, { min = 0, max = Infinity, step = 0.5 } = {}) {
  const n = num(v);
  if (n === null) return v ?? "";
  return fmt(Math.min(max, Math.max(min, n + delta)), step);
}

function scale(v, factor) {
  const n = num(v);
  if (n === null) return v ?? "";
  return fmt(n * factor);
}

export function isDeload(wi, regola) {
  const d = parseInt(regola.deloadOgni, 10);
  return d > 1 && (wi + 1) % d === 0;
}

// Applica k "passi" di progressione a una serie
function progredisci(serie, k, regola) {
  const c = (num(regola.carico) || 0) * k;
  const r = Math.round((num(regola.rip) || 0) * k);
  const p = (num(regola.rpe) || 0) * k;
  const s = { ...serie };
  if (s.usePct) s.pct = add(s.pct, c);
  else s.kg = add(s.kg, c);
  if (s.tipo === "range") {
    s.ripMin = add(s.ripMin, r, { min: 1, step: 1 });
    s.ripMax = add(s.ripMax, r, { min: 1, step: 1 });
  } else {
    s.rip = add(s.rip, r, { min: 1, step: 1 });
  }
  s.rpe = add(s.rpe, p, { min: 1, max: 10 });
  return s;
}

function scarica(serie, regola) {
  const f = 1 - (num(regola.deloadCarico) || 0) / 100;
  const s = { ...serie };
  if (s.usePct) s.pct = scale(s.pct, f);
  else s.kg = scale(s.kg, f);
  return s;
}

/**
 * Genera tutte le settimane partendo da quella di riferimento.
 * @param settimane  array attuale delle settimane dell'esercizio
 * @param regola     vedi REGOLA_DEFAULT
 * @param newId      funzione che genera un nuovo id per ogni serie
 * @param from       indice della settimana di partenza (default 0)
 * @returns nuovo array di settimane (le settimane prima di `from` restano invariate)
 */
export function generaSettimane(settimane, regola, newId, from = 0) {
  const base = settimane[from];
  if (!base) return settimane;
  const out = settimane.map((s) => s);
  let k = 0;
  for (let wi = from + 1; wi < settimane.length; wi++) {
    if (isDeload(wi, regola)) {
      const togli = Math.max(0, parseInt(regola.deloadSerie, 10) || 0);
      const n = Math.max(1, base.serie.length - togli);
      out[wi] = {
        ...base,
        deload: true,
        serie: base.serie.slice(0, n).map((sr) => ({ ...scarica(progredisci(sr, k, regola), regola), id: newId() })),
      };
    } else {
      k++;
      out[wi] = {
        ...base,
        deload: false,
        serie: base.serie.map((sr) => ({ ...progredisci(sr, k, regola), id: newId() })),
      };
    }
  }
  return out;
}

// Copia la settimana `wi` su tutte le successive (senza progressione)
export function copiaSuSuccessive(settimane, wi, newId) {
  const base = settimane[wi];
  return settimane.map((s, i) => (i > wi ? { ...base, serie: base.serie.map((sr) => ({ ...sr, id: newId() })) } : s));
}
