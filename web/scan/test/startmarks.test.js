// Start package (lead 23.11.2026): S1 marks – each step once, its time kept, the page told; S2 – a language's printed
// names added in slices still find their cards once the list is done.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../recog/scanner.js";

const M = { model: "m1", batch: 1, versions: { fp: 3 }, created: "2026-11-01" };

test("a start step is marked once, the page hears of it", () => {
  const heard = [];
  R.onMark(k => heard.push(k));
  R.mark("testStep");
  const t = R.startMarks().testStep;
  R.mark("testStep");
  assert.equal(typeof t, "number");
  assert.equal(R.startMarks().testStep, t, "the first time stays");
  assert.deepEqual(heard, ["testStep"]);
  R.onMark(null);
});

test("printed names added in slices: all of them match once the list is in", async () => {
  R.load(null, null, { meta: M, dim: 4, count: 1, cards: [["z1", "Zzz", "ZZ", "1", 0]] }, "pokemon");
  // clearly different names (a seeded random spelling each) – near names never count (NAME_APART)
  let seed = 7;
  const word = n => { let w = ""; for (let k = 0; k < n; k++) { seed = (seed * 1103515245 + 12345) % 2147483648; w += "abcdefghijklmnopqrstuvwxyz"[seed % 26]; } return w; };
  const cards = [], pairs = [];
  for (let i = 0; i < 5000; i++) {
    const en = `${word(7)} ${word(8)}`, de = `${word(6)} ${word(9)}`;
    cards.push([`c${i}`, en, "AAA", String(i + 1), 0]); pairs.push([de, en]);
  }
  R.load(null, null, { meta: M, dim: 4, count: cards.length, cards }, "mtg");
  await R.trackNames("de", Promise.resolve(pairs));
  for (const i of [7, 2500, 4321, 4999]) assert.equal(R.nameOf(pairs[i][0]), cards[i][1], `printed name ${i}`);
  assert.equal(R.startMarks()["names-de"] != null, true, "its time is marked");
});
