// Magic's names without upper/lower case (lead 22.11.2026, Kapitälchen-Lücke): a token's name in small caps („SOLDIER“)
// finds its card, so name + collector line settle it in one frame. A spelling that stands for two different cards (a
// printed name = another card's English name) never counts as the name alone.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../recog/scanner.js";

const M = { model: "m1", batch: 1, versions: { fp: 3 }, created: "2026-11-01" };
const NONE = { code: null, nums: [], lang: null };
function fresh() {
  R.load(null, null, { meta: M, dim: 4, count: 1, cards: [["z1", "Zzz", "ZZ", "1", 0]] }, "pokemon");
  R.load(null, null, { meta: M, dim: 4, count: 6, cards: [
    ["soldier", "Soldier", "TMSH", "3", 0], ["wall", "Wall", "TMSH", "1", 0], ["agent", "Agent of Atlas", "MSH", "3", 0],
    ["vend", "Vendetta", "AAA", "1", 0], ["veng", "Vengeance", "BBB", "2", 0],
    ["gala", "Galaxy Cyclone", "AAA", "5", 0]] }, "mtg");
}

test("small caps read the card's name", () => {
  fresh();
  assert.equal(R.nameOf("SOLDIER"), "Soldier");
  assert.equal(R.nameOf("Soldier"), "Soldier");
  assert.equal(R.nameOf("GALAXY CYCLONE"), "Galaxy Cyclone");
});

test("small caps name + collector line: the print, in one go", () => {
  fresh();
  const name = R.nameOf("SOLDIER"), line = R.parseLine("T 0003", "MSH • EN");
  const rows = R.lineRows(name, line);
  assert.equal(rows.length, 1);
  assert.equal(R.card(rows[0]).id, "soldier");
  assert.equal(R.lineRows(R.nameOf("Agent of Atlas"), R.parseLine("C 0003", "MSH • EN")).map(i => R.card(i).id).join(), "agent",
               "the set's own card with that number: as before");
});

test("nameClash decides as before (it folded already)", () => {
  fresh();
  const at = id => [0, 1, 2, 3, 4, 5].find(i => R.card(i).id === id);
  assert.equal(R.nameClash("SOLDIER", at("wall")), true);
  assert.equal(R.nameClash("SOLDIER", at("soldier")), false);
});

test("a spelling of two different cards never counts alone", () => {
  fresh();
  assert.equal(R.soloName(R.nameOf("Galaxy Cyclone"), "Galaxy Cyclone", NONE), true, "unambiguous: as before");
  R.addNames([["Vendetta", "Vengeance"]]);   // French „Vendetta“ is Vengeance – and an English card of its own
  assert.equal(R.soloName(R.nameOf("Vendetta"), "Vendetta", NONE), false);
  R.addNames([["VENGEANCE DE LA VILLE", "Galaxy Cyclone"], ["Vengeance de la ville", "Wall"]]);   // only by case
  assert.equal(R.soloName(R.nameOf("Vengeance de la ville"), "Vengeance de la ville", NONE), false);
});
