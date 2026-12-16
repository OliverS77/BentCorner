// 146 (lead 28.11.2026): the name search skips names that cannot reach the bar (letter counts as an upper bound of the
// ratio) and remembers what a text gave. Both must never change an answer: here the filtered search is compared with
// the search over ALL names (nameOf(text, true) / nameClash(text, row, true)) for many texts – names as they are, misread
// in every simple way, glued together, cut, and plain noise – in every game's spelling rules (fold, nameTexts).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../recog/scanner.js";

const M = { model: "m1", batch: 1, versions: { fp: 3 }, created: "2026-11-01" };
let seed = 20261128;
const rnd = n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % n; };
const pick = a => a[rnd(a.length)];
const WORDS = ("Goblin Plate Mail Great Calamity Smaug the Fading Light Voice of Nightmares Soldier Soldiers Wall Scarlet Witch " +
  "Magnificent End Cooperate Consecrate Dragon Dragons Elf Elves Knight Knights Storm Stone Stern Star Stare Angel Angle " +
  "Lightning Bolt Blot Boat Shock Shack Forest Island Mountain Plains Swamp Fire Fine Five Ice Age Sage Rage Cage Mage " +
  "Pikachu Raichu Charizard Glurak Blue-Eyes White Dark Magician Girl Élan Ærathi Über Señor König Löwe Schwert Zauberer").split(" ");
const makeNames = n => {
  const out = new Set();
  while (out.size < n) {
    const k = 1 + rnd(4), w = [];
    for (let i = 0; i < k; i++) w.push(pick(WORDS));
    out.add(w.join(pick([" ", " ", " ", ", ", "-", " of "])) + (rnd(9) ? "" : pick(["!", " V", " EX", " 2", "'s"])));
  }
  return [...out];
};
const CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ,-'!äöüé";
const misread = s => {
  const at = rnd(Math.max(1, s.length));
  switch (rnd(9)) {
    case 0: return s;
    case 1: return s.toUpperCase();
    case 2: return s.slice(0, at) + s.slice(at + 1);
    case 3: return s.slice(0, at) + pick(CHARS) + s.slice(at + 1);
    case 4: return s.slice(0, at) + pick(CHARS) + s.slice(at);
    case 5: return s.slice(0, Math.ceil(s.length * (0.6 + rnd(40) / 100)));
    case 6: return s.slice(Math.floor(s.length * rnd(35) / 100));
    case 7: return misread(misread(s));
    default: return s.replace(/[ ,\-']/g, "");
  }
};
const noise = () => { let s = ""; for (let i = 3 + rnd(28); i > 0; i--) s += pick(CHARS); return s; };

function textsFor(names, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const r = rnd(10);
    out.push(r < 7 ? misread(pick(names)) : r < 8 ? pick(names) + " " + pick(names) : r < 9 ? noise() : misread(misread(misread(pick(names)))));
  }
  return out;
}

for (const key of ["mtg", "pokemon", "yugioh", "lorcana"]) {
  test(`${key}: the filtered search answers like the search over all names`, () => {
    seed = 20261128;
    const names = makeNames(900);
    R.load(null, null, { meta: M, dim: 4, count: names.length, cards: names.map((n, i) => ["c" + i, n, "S" + (i % 7), String(i + 1), 0]) }, key);
    // printed names of another language, some with the spelling of another card
    const other = makeNames(300).map((p, i) => [p + (i % 3 ? "x" : ""), names[i * 3]]);
    R.addNames(other);
    const texts = textsFor([...names, ...other.map(o => o[0])], 1500);
    let found = 0;
    for (const t of texts) {
      const all = R.nameOf(t, true), few = R.nameOf(t);
      assert.equal(few, all, `nameOf(${JSON.stringify(t)})`);
      if (all) found++;
    }
    assert.ok(found > 300 && found < 1400, `the sample holds texts that find a name and texts that don't (${found})`);
    let clash = 0;
    for (let i = 0; i < 500; i++) {
      const t = texts[i], row = rnd(names.length);
      const all = R.nameClash(t, row, true);
      assert.equal(R.nameClash(t, row), all, `nameClash(${JSON.stringify(t)}, ${row})`);
      if (all) clash++;
    }
    assert.ok(clash > 20, `the sample holds clashes (${clash})`);
  });
}

test("the name alone gets the same spelling key from a remembered answer", () => {
  R.load(null, null, { meta: M, dim: 4, count: 3, cards: [
    ["a", "Magnificent Calamity", "HOB", "1", 0], ["b", "Goblin Plate Mail", "HOB", "157", 0], ["c", "Stern Angel", "HOB", "3", 0]] }, "mtg");
  const line = { code: null, nums: [], lang: null };
  assert.equal(R.nameOf("Goblin Plate Mail"), "Goblin Plate Mail");
  const first = R.soloName("Goblin Plate Mail", "Goblin Plate Mail", line);
  assert.equal(R.nameOf("Stern Angel"), "Stern Angel");                 // another search in between
  assert.equal(R.nameOf("Goblin Plate Mail"), "Goblin Plate Mail");     // remembered
  assert.equal(R.soloName("Goblin Plate Mail", "Goblin Plate Mail", line), first);
  assert.equal(first, true);
  assert.equal(R.nameOf("qqqqqqq"), null);
  assert.equal(R.soloName("Goblin Plate Mail", "Goblin Plate Mail", line), false, "a text that found nothing leaves no key – also remembered");
  assert.equal(R.nameOf("qqqqqqq"), null);
  assert.equal(R.soloName("Goblin Plate Mail", "Goblin Plate Mail", line), false);
});

test("what was remembered goes when names arrive, when the cards load again, and it has a limit", () => {
  const cards = [["a", "Great Calamity", "HOB", "1", 0], ["b", "Goblin Plate Mail", "HOB", "157", 0]];
  R.load(null, null, { meta: M, dim: 4, count: 2, cards }, "mtg");
  assert.equal(R.nameOf("Große Katastrophe"), null);
  assert.equal(R._nameMemo().size, 1);
  R.addNames([["Große Katastrophe", "Great Calamity"]]);
  assert.equal(R.nameOf("Große Katastrophe"), "Great Calamity", "the printed name that just arrived is found");
  assert.equal(R.nameOf("Goblin Plate Mail"), "Goblin Plate Mail");
  R.load(null, null, { meta: M, dim: 4, count: 1, cards: [["c", "Stern Angel", "HOB", "3", 0]] }, "mtg");
  assert.equal(R.nameOf("Goblin Plate Mail"), null, "other cards: the old answer is gone");
  R.load(null, null, { meta: M, dim: 4, count: 2, cards }, "pokemon");
  assert.equal(R.nameOf("Goblin Plate Mail"), "Goblin Plate Mail", "another game: asked again");
  for (let i = 0; i < 300; i++) R.nameOf("no such name " + i);
  assert.ok(R._nameMemo().size <= 64, `at most 64 texts (${R._nameMemo().size})`);
  assert.equal(R.nameOf("Goblin Plate Mail"), "Goblin Plate Mail", "pushed out and found again");
});
