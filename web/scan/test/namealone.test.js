// The name alone (Oliver 14.11.2026, lead's rule): a name read without a collector line counts on its own only when the
// card has exactly one print, no other loaded name is ≤ 2 letters away, the read is exactly the name (bare letters), and no name list
// is still loading. Checked at the decision – so it also holds after an FP-ADD add-on (merged cards) and with a
// printed language loaded later.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as A from "../logic/fpadd.js";
import * as R from "../recog/scanner.js";

const M = { model: "m1", batch: 1, versions: { fp: 3 }, created: "2026-11-01" };
const SHA = "a".repeat(64);
const base = () => ({ meta: M, dim: 4, count: 4, cards: [
  ["a1", "Galaxy Cyclone", "AAA", "1", 0], ["b1", "Thunder Wave", "AAA", "2", 0],
  ["c1", "Lightning Bolt", "AAA", "3", 0], ["c2", "Lightning Bolt", "BBB", "9", 0]] });
const add = cards => ({ base: SHA, dim: 4, count: cards.length, meta: M, cards });
const NONE = { code: null, nums: [], lang: null };

function fresh(meta = base()) {
  R.load(null, null, { meta: M, dim: 4, count: 1, cards: [["z1", "Zzz", "ZZ", "1", 0]] }, "pokemon");   // another game first: names lists reset
  R.load(null, null, meta, "mtg");
}
const solo = (read, line = NONE) => R.soloName(R.nameOf(read), read, line);

test("one print, no neighbour, clean read: counts alone", () => {
  fresh();
  assert.equal(solo("Galaxy Cyclone"), true);
  assert.equal(solo("Galaxy Cyclone!"), true, "punctuation doesn't count");
  assert.equal(solo("Galaxy Cyclon"), false, "one letter off: not alone (2 lucky misreads could make it)");
});

test("a name with two prints never counts alone", () => {
  fresh();
  assert.equal(solo("Lightning Bolt"), false);
});

test("a read two letters off the name: not alone", () => {
  fresh();
  const name = R.nameOf("Galaxy Cyclo");
  if (name) assert.equal(R.soloName(name, "Galaxy Cyclo", NONE), false);
});

test("an add-on gives the name a second print: no longer alone", () => {
  fresh();
  assert.equal(solo("Galaxy Cyclone"), true);
  const { meta } = A.mergeMeta(base(), add([["a2", "Galaxy Cyclone", "NEW", "7", 0]]));
  fresh(meta);
  assert.equal(solo("Galaxy Cyclone"), false);
});

test("an add-on brings a name one letter away: no longer alone (both directions)", () => {
  const { meta } = A.mergeMeta(base(), add([["n1", "Galaxy Cyclope", "NEW", "8", 0]]));
  fresh(meta);
  assert.equal(solo("Galaxy Cyclone"), false);
  assert.equal(solo("Galaxy Cyclope"), false);
  assert.equal(solo("Thunder Wave"), true, "other names are not touched");
});

test("a printed language: its names are neighbours too, the same card's own name is not", async () => {
  fresh();
  await R.trackNames("de", Promise.resolve([["Galaxie-Zyklon", "Galaxy Cyclone"], ["Donnerwelle", "Thunder Wave"],
                                            ["Donnerwellen", "Lightning Bolt"]]));
  assert.equal(solo("Galaxie-Zyklon", { ...NONE, lang: "de" }), true, "its own German name is no neighbour");
  assert.equal(solo("Galaxy Cyclone"), true);
  assert.equal(solo("Donnerwelle", { ...NONE, lang: "de" }), false, "Donnerwellen (another card) is 1 letter away");
});

test("a name list still loading (or failed): nothing counts alone", async () => {
  fresh();
  let done;
  const p = R.trackNames("fr", new Promise(r => { done = r; }));
  assert.equal(solo("Galaxy Cyclone"), false, "French names on their way");
  done([["Cyclone galactique", "Galaxy Cyclone"]]);
  await p;
  assert.equal(solo("Galaxy Cyclone"), true);
  await R.trackNames("it", Promise.reject(new Error("offline")));
  assert.equal(solo("Galaxy Cyclone"), false, "a failed list blocks it");
});

test("a German collector line while the German names are not loaded: not alone", () => {
  fresh();
  assert.equal(solo("Galaxy Cyclone", { ...NONE, lang: "de" }), false);
});

test("names apart only by punctuation or case are neighbours (Magic keeps both in its lookup)", () => {
  const { meta } = A.mergeMeta(base(), add([["p1", "Ach! Hans, Run!", "NEW", "1", 0], ["p2", "Ach Hans Run", "NEW", "2", 0]]));
  fresh(meta);
  assert.equal(solo("Ach! Hans, Run!"), false, "a read without the punctuation is the other card");
  assert.equal(solo("Ach Hans Run"), false);
  assert.equal(solo("Galaxy Cyclone"), true, "the others still count");
});

test("an FP-ADD add-on listed but not merged (ignored, offline): nothing counts alone", () => {
  fresh();
  R._addGap(true);
  assert.equal(solo("Galaxy Cyclone"), false, "its new prints are unknown – maybe a second print of this name");
  R._addGap(false);
  assert.equal(solo("Galaxy Cyclone"), true);
});

test("edit distance with a cap", () => {
  assert.equal(R.editDistance("abc", "abc", 2), 0);
  assert.equal(R.editDistance("abc", "abd", 2), 1);
  assert.equal(R.editDistance("abc", "xyzabc", 2), 3);
  assert.equal(R.editDistance("kitten", "sitting", 5), 3);
});

// lead 25.11.2026: a card name that stands in other cards' type lines ("Creature — Merfolk Wizard", and Merfolk Wizard
// is a token with one print) never counts by the name alone – a type line read where the name belongs would count it
test("a name from other cards' type lines never counts alone (the profile's list)", async () => {
  const mtg = (await import("../recog/games/mtg.js")).default;
  assert.ok(mtg.soloNot.has("merfolkwizard"), "the list is written (tools/web_solonot.py)");
  const meta = base();
  meta.cards.push(["t1", "Merfolk Wizard", "TLRW", "4", 0], ["d1", "Front Side // Merfolk Wizard", "XXX", "1", 0]);
  meta.count = meta.cards.length;
  fresh(meta);
  assert.equal(R.nameOf("Merfolk Wizard"), "Merfolk Wizard");
  assert.equal(solo("Merfolk Wizard"), false);
  assert.equal(solo("Galaxy Cyclone"), true, "other names are not touched");
});

test("the list: bare lower-case names of at least 5 letters, sorted, none twice", async () => {
  const mtg = (await import("../recog/games/mtg.js")).default;
  const list = [...mtg.soloNot];
  assert.ok(list.length >= 58, `${list.length} names`);
  for (const k of list) assert.match(k, /^[\p{L}\p{N}]{5,}$/u, k);
  assert.ok(list.every(k => k === k.toLowerCase()));
  assert.deepEqual(list, [...new Set(list)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
});
