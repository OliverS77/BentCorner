// P6 (lead 22.11.2026): a read name + a read set code, the number lost (Oliver's „Magnificen nd · C00 · HOB“) -> the name's
// only print in that set. Variants in the set, a promo twin, or a set one character away holding the name: never.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../recog/scanner.js";

const M = { model: "m1", batch: 1, versions: { fp: 3 }, created: "2026-11-01" };
function fresh() {
  R.load(null, null, { meta: M, dim: 4, count: 1, cards: [["z1", "Zzz", "ZZ", "1", 0]] }, "pokemon");
  R.load(null, null, { meta: M, dim: 4, count: 10, cards: [
    ["mag", "Magnificent End", "HOB", "20", 0], ["smaug", "Smaug, the Great Calamity // Spew Flame", "HOB", "109", 0],
    ["fs1", "Fury Sliver", "TSP", "100", 0], ["fs2", "Fury Sliver", "TSR", "163", 0],
    ["v1", "Variant Card", "ABC", "5", 0], ["v2", "Variant Card", "ABC", "305", 0],
    ["p1", "Promo Card", "XYZ", "7", 0], ["p2", "Promo Card", "PXYZ", "7s", 0],
    ["far", "Far Card", "HOB", "30", 0], ["far2", "Far Card", "WOE", "30", 0]] }, "mtg");
}
const ns = (name, num, set) => { const i = R.nameSet(R.nameOf(name), R.parseLine(num, set)); return i == null ? null : R.card(i).id; };

test("name + set, number lost: the name's only print in the set", () => {
  fresh();
  assert.equal(ns("Magnificent End", "C00", "HOB·ENHUN"), "mag");
  assert.equal(ns("Far Card", "C0", "HOB • EN"), "far", "the name elsewhere, but not one letter away");
});

test("a set one character away holds the name too: never (a single misread letter)", () => {
  fresh();
  assert.equal(ns("Fury Sliver", "R", "TSP • EN"), null);
  assert.equal(ns("Fury Sliver", "R", "TSR • EN"), null);
});

test("variants in the set, or a promo twin set: never", () => {
  fresh();
  assert.equal(ns("Variant Card", "R", "ABC • EN"), null);
  assert.equal(ns("Promo Card", "R", "XYZ • EN"), null);
});

test("no set read, or a name that isn't there: nothing", () => {
  fresh();
  assert.equal(ns("Magnificent End", "C00", ""), null);
  assert.equal(R.nameSet(null, R.parseLine("C00", "HOB")), null);
});
