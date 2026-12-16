// The collector line alone (lead 21.11.2026, Oliver's video 03:14): no name read, the line points to exactly one print.
// Magic: the rarity letter must be read (T = a token: Scryfall's T<set>) and a four-digit number whole – never a guess.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../recog/scanner.js";

const M = { model: "m1", batch: 1, versions: { fp: 3 }, created: "2026-11-01" };
R.load(null, null, { meta: M, dim: 4, count: 9, cards: [
  ["agent", "Agent of Atlas", "MSH", "3", 0], ["soldier", "Soldier", "TMSH", "3", 0],
  ["witch", "The Scarlet Witch", "MSH", "151", 0],
  ["regalia", "The Regalia", "FIN", "267", 0], ["regalia-p", "The Regalia", "PFIN", "267s", 0],
  ["fin26", "Other Card", "FIN", "26", 0], ["fin2", "Third Card", "FIN", "2", 0],
  ["v1", "Variant", "ABC", "12", 0], ["v2", "Variant", "ABC", "12", 0]] }, "mtg");
const row = (num, set) => { const i = R.lineAlone(R.parseLine(num, set)); return i == null ? null : R.card(i).id; };

test("a token's line: its token set, never the set's own card with that number", () => {
  assert.equal(row("T 0003", "MSH • EN"), "soldier");
  assert.equal(row("C 0003", "MSH • EN"), "agent");
});

test("rarity letter + four digits + set: the one print", () => {
  assert.equal(row("R 0151", "MSH • EN"), "witch");
  assert.equal(row("RO151", "MSH·EN"), "witch", "an O before the digits is a 0");
  assert.equal(row("R 0267", "FIN • EN"), "regalia", "the promo twin asks later (exact)");
});

test("anything less sure: nothing (the fingerprint or a question decides)", () => {
  assert.equal(row("0151", "MSH • EN"), null, "no rarity letter");
  assert.equal(row("R 015", "MSH • EN"), null, "three digits: a digit may be lost");
  assert.equal(row("R 02670", "FIN • EN"), null, "five digits: a neighbour stuck to it");
  assert.equal(row("S 0151", "MSH • EN"), null, "S/P: not the set's own card");
  assert.equal(row("R 0151", "XYZ • EN"), null, "no such set");
  assert.equal(row("R 0012", "ABC • EN"), null, "two prints read the same");
  assert.equal(row("R 0999", "MSH • EN"), null, "no such number");
});
