// The filtered scan in the web recognizer ("Only these sets", aiscan._try with focus, web S3): the chosen sets'
// ranking only when its best is at most FOCUS_EPS (0.02) behind the best overall and the print has no image twin;
// otherwise the full search decides. A tiny index: 4 dimensions, one unit vector per print.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../recog/scanner.js";

// prints: [id, name, set, number, group]; vectors as int8 rows (scale 1/127: 127 = similarity 1)
const CARDS = [
  ["a1", "Bolt", "lea", "1", 0],     // 0: the best overall
  ["b1", "Bolt", "m10", "2", 0],     // 1: the same card in the chosen set, a little worse
  ["c1", "Elf", "m10", "3", 0],      // 2
  ["d1", "Elf", "dom", "4", 7],      // 3: a print with an image twin (group 7) …
  ["d2", "Elf", "dom", "5", 7],      // 4: … its twin
];
function index(vecs) {
  const rows = new Int8Array(vecs.flat());
  const sc = new Uint8Array(new Float32Array([1, 1, 1, 1].map(x => x / 127)).buffer);   // similarities as cosines
  R.load(rows, sc, { dim: 4, count: vecs.length, cards: CARDS, fp: null }, "mtg");
}
const q = [127, 0, 0, 0];

test("the chosen set's print wins when it is close to the best overall", () => {
  index([[127, 0, 0, 0], [125, 20, 0, 0], [0, 127, 0, 0], [0, 0, 127, 0], [0, 0, 120, 30]]);
  R.setFocus([]);
  assert.equal(R.focused(q)[0][0], 0);                 // no choice: the full search
  R.setFocus(["m10"]);
  assert.equal(R.focusRows(), 2);
  const fl = R.focused(q);
  assert.equal(fl[0][0], 1);                           // M10's Bolt: 125/127 behind 127/127 – within FOCUS_EPS
  assert.ok(fl.every(([i]) => CARDS[i][2] === "m10"));
});

test("a clearly worse print in the set does not win; a print with an image twin never does", () => {
  index([[127, 0, 0, 0], [100, 60, 0, 0], [0, 127, 0, 0], [127, 0, 1, 0], [0, 0, 120, 30]]);
  R.setFocus(["m10"]);
  assert.equal(R.focused(q)[0][0], 0);                 // 100/127 is far behind: the full search
  R.setFocus(["dom"]);
  assert.equal(R.focused(q)[0][0], 0);                 // DOM's best is a twin: the full search, the twins ask later
});

test("a new index builds the chosen rows again", () => {
  index([[0, 127, 0, 0], [127, 0, 0, 0], [0, 0, 127, 0], [0, 0, 0, 127], [0, 0, 0, 127]]);
  assert.equal(R.focusRows(), 0);
  R.setFocus(["m10"]);
  assert.equal(R.focusRows(), 2);
  assert.deepEqual(R.search(q, 2, Int32Array.from([1, 2])).map(([i]) => i), [1, 2]);
});

// Oliver 25.12.2026: FRA chosen, "Plains" read – asked with prints of every set although FRA 281 was clear
test("name read, sets chosen: a smaller lead among these sets is enough, without a choice it is not", () => {
  // Bolt: lea 118, m10 127 (the card); the angle gives leads of 9/127 = 0.071
  index([[118, 0, 0, 0], [127, 0, 0, 0], [0, 127, 0, 0], [0, 0, 127, 0], [0, 0, 120, 30]]);
  R.setFocus([]);
  assert.equal(R.printClear(R.focused(q)), false);     // 0.071 < 0.12
  R.setFocus(["m10", "lea"]);
  const fl = R.focused(q);
  assert.equal(fl[0][0], 1);
  assert.equal(R.printClear(fl), true);                // 0.071 >= 0.06
  index([[121, 0, 0, 0], [127, 0, 0, 0], [0, 127, 0, 0], [0, 0, 127, 0], [0, 0, 120, 30]]);
  R.setFocus(["m10"]); R.setFocus(["m10", "lea"]);
  assert.equal(R.printClear(R.focused(q)), false);     // 0.047: ask
});

test("the question offers only the chosen sets' prints – all of them when the card is from elsewhere", () => {
  index([[120, 0, 0, 0], [127, 0, 0, 0], [0, 127, 0, 0], [0, 0, 127, 0], [0, 0, 120, 30]]);
  R.setFocus([]); R.setFocus(["m10"]);
  assert.deepEqual(R.printsOf("Bolt", R.focused(q)).map(c => c.set.toLowerCase()), ["m10"]);
  index([[127, 0, 0, 0], [90, 60, 0, 0], [0, 127, 0, 0], [0, 0, 127, 0], [0, 0, 120, 30]]);
  R.setFocus([]); R.setFocus(["m10"]);                 // the card is LEA's: the full search, both prints
  assert.deepEqual(R.printsOf("Bolt", R.focused(q)).map(c => c.set.toLowerCase()).sort(), ["lea", "m10"]);
});
