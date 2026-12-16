// P9 (lead 22.11.2026): the name line's rest confirms the card the collector line alone points to – Oliver's Smaug
// readings from live 112 (Firefox, Nothing Phone 2a): „Creat Calamlly“ / „Smauy,the Greaf Calamiy“ with „C0109 · HOB·EN …“.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../recog/scanner.js";

const M = { model: "m1", batch: 1, versions: { fp: 3 }, created: "2026-11-01" };
function fresh() {
  R.load(null, null, { meta: M, dim: 4, count: 1, cards: [["z1", "Zzz", "ZZ", "1", 0]] }, "pokemon");
  R.load(null, null, { meta: M, dim: 4, count: 9, cards: [
    ["smaug", "Smaug, the Great Calamity // Spew Flame", "HOB", "109", 0], ["ahob", "Smaug, the Great Calamity // Smaug, the Great Calamity", "AHOB", "17", 0],
    ["repel", "Repel Calamity", "AAA", "1", 0], ["cav", "Cavalcade of Calamity", "BBB", "2", 0], ["frac", "Fractal Anomaly", "CCC", "3", 0],
    ["ally", "Ms. Marvel, Elastic Ally", "DDD", "4", 0], ["storm", "Storm Counter", "EEE", "5", 0],
    ["mag", "Magnificent End", "HOB", "20", 0], ["sci", "Those Old Scientists", "TRK", "86", 0]] }, "mtg");
}
const rowOf = (num, set) => R.lineAlone(R.parseLine(num, set));

test("Oliver's Smaug readings: the line alone points to HOB 109", () => {
  fresh();
  assert.equal(R.card(rowOf("C0109", "HOB·EN CHRISCOLD")).id, "smaug");
  assert.equal(R.card(rowOf("C0109", "HOB·EN CHRISCOL")).id, "smaug");
  assert.equal(rowOf("C109", "HOB·EN CHRIS COLD"), null, "three digits: never alone");
});

test("a rest that plainly fits the line's card confirms it", () => {
  fresh();
  const row = rowOf("C0109", "HOB·EN CHRISCOLD");
  assert.equal(R.restFits("Creat Calamlly", row), true);
  assert.equal(R.restFits("Greaf Calamiy", row), true);
  assert.equal(R.restFits("Smauy,the Greaf Calamiy", row), true);
  assert.equal(R.restFits("aeniticenfEnd", rowOf("C0020", "HOB·EN YUHONGDIN")), true);
});

test("rules text, noise, too short, another card: no confirmation (the line waits for its second frame as before)", () => {
  fresh();
  const row = rowOf("C0109", "HOB·EN CHRISCOLD");
  assert.equal(R.restFits("Drawtwo cards,A", row), false);
  assert.equal(R.restFits("snwAWwUwCaany", row), false);
  assert.equal(R.restFits("Calam", row), false, "fewer than 6 letters");
  assert.equal(R.restFits("", row), false);
  assert.equal(R.restFits("Repel Calamity", row), false, "another card's name");
  assert.equal(R.restFits("step,add a lore counter", rowOf("U0086", "TRK·EN GREGGSCHI")), false);
});
