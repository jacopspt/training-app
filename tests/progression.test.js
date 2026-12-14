import { test } from "node:test";
import assert from "node:assert/strict";
import { generaSettimane, copiaSuSuccessive, REGOLA_DEFAULT } from "../src/progression.js";

let n = 0;
const id = () => "id" + n++;
const serie = (o = {}) => ({ id: id(), rec: "90s", rpe: "7", tipo: "fisso", kg: "60", pct: "", usePct: false, rip: "8", ripMin: "", ripMax: "", minuti: "", ...o });
const vuote = (k) => Array.from({ length: k }, () => ({ serie: [serie({ kg: "" })] }));

test("+2.5 kg e +1 rep a settimana, scarico ogni 4", () => {
  const out = generaSettimane([{ serie: [serie(), serie(), serie()] }, ...vuote(7)], { ...REGOLA_DEFAULT, rip: 1 }, id);
  assert.deepEqual(out.map((w) => w.serie[0].kg), ["60", "62.5", "65", "39", "67.5", "70", "72.5", "43.5"]);
  assert.deepEqual(out.map((w) => w.serie[0].rip), ["8", "9", "10", "10", "11", "12", "13", "13"]);
  assert.equal(out[3].deload, true);
  assert.equal(out[3].serie.length, 2);
  assert.equal(out[4].serie.length, 3);
});

test("percentuali, rep range e nessuno scarico", () => {
  const w1 = { serie: [serie({ tipo: "range", ripMin: "8", ripMax: "10", usePct: true, pct: "70", rpe: "" })] };
  const out = generaSettimane([w1, ...vuote(2)], { ...REGOLA_DEFAULT, rip: -1, deloadOgni: 0 }, id);
  assert.deepEqual(out.map((w) => w.serie[0].pct), ["70", "72.5", "75"]);
  assert.deepEqual(out.map((w) => `${w.serie[0].ripMin}-${w.serie[0].ripMax}`), ["8-10", "7-9", "6-8"]);
  assert.equal(out[2].serie[0].rpe, "");
});

test("RPE non supera 10 e gli id sono nuovi", () => {
  const out = generaSettimane([{ serie: [serie({ rpe: "9" })] }, ...vuote(3)], { ...REGOLA_DEFAULT, rpe: 0.5, deloadOgni: 0 }, id);
  assert.deepEqual(out.map((w) => w.serie[0].rpe), ["9", "9.5", "10", "10"]);
  assert.notEqual(out[1].serie[0].id, out[0].serie[0].id);
});

test("copia una settimana sulle successive", () => {
  const w = [{ serie: [serie()] }, { serie: [serie({ kg: "80" }), serie()] }, ...vuote(2)];
  const out = copiaSuSuccessive(w, 1, id);
  assert.equal(out[0], w[0]);
  assert.equal(out[3].serie.length, 2);
  assert.equal(out[3].serie[0].kg, "80");
  assert.notEqual(out[3].serie[0].id, w[1].serie[0].id);
});
