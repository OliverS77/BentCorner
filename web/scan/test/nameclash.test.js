// The collector line alone must not win against a name line that plainly reads as another card (lead 22.11.2026: a
// small card, „T 0003“ read as T0001 -> Wall, while the name line said SOLDIER). Rules text or a few letters never block.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../recog/scanner.js";

const M = { model: "m1", batch: 1, versions: { fp: 3 }, created: "2026-11-01" };
R.load(null, null, { meta: M, dim: 4, count: 5, cards: [
  ["wall", "Wall", "TMSH", "1", 0], ["soldier", "Soldier", "TMSH", "3", 0], ["soldiers", "Soldiers", "XYZ", "9", 0],
  ["bfm", "Bruna, the Fading Light // Brisela, Voice of Nightmares", "EMN", "15a", 0],
  ["sci", "Those Old Scientists", "TRK", "86", 0]] }, "mtg");
const at = id => [0, 1, 2, 3, 4].find(i => R.card(i).id === id);

test("the name line says another card: the line alone doesn't count", () => {
  assert.equal(R.nameClash("SOLDIER", at("wall")), true);
  assert.equal(R.nameClash("Soldier", at("wall")), true);
});

test("the name line fits the line's card (also misread a little, or a face of two): no clash", () => {
  assert.equal(R.nameClash("SOLDIER", at("soldier")), false, "even with a near name (Soldiers) beside it");
  assert.equal(R.nameClash("CSOLDIER", at("soldier")), false);
  assert.equal(R.nameClash("Brisela, Voice of Nightmares", at("bfm")), false);
});

test("no name at all on the name line: the line alone stays", () => {
  assert.equal(R.nameClash("step,add a lore counter", at("sci")), false, "rules text");
  assert.equal(R.nameClash("OAB", at("wall")), false);
  assert.equal(R.nameClash("", at("wall")), false);
  assert.equal(R.nameClash(null, at("wall")), false);
  assert.equal(R.nameClash("SOLDIER", null), false);
});
