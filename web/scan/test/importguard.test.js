// logic/importguard.js – the desktop's tests/test_import_guard.py cases (a Magic file while Yu-Gi-Oh! is open, a
// brand-new set, a list without sets, few found, Scryfall IDs, the deck-list rule), on the web's card data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Cards } from "../cards.js";
import { dbOf, verdict, nameOnlyOk } from "../logic/importguard.js";

const MTG = [["one-276", "Forest", "one", "276"], ["one-275", "Mountain", "one", "275"], ["lea-161", "Lightning Bolt", "lea", "161"],
             ["one-1", "Abaddon the Despoiler", "one", "1"], ["one-2", "Atraxa, Grand Unifier", "one", "2"]];
const YGO = [["ss03-enb17", "Forest", "ss03", "ENB17"], ["ss02-ena14", "Mountain", "ss02", "ENA14"],
             ["lob-001", "Blue-Eyes White Dragon", "lob", "001"], ["lob-005", "Dark Magician", "lob", "005"]];
const meta = rows => new Cards("x", null, { cards: rows.map(([id, n, s, num]) => [id + "_0", n, s, num]) });
const DBS = { mtg: dbOf(meta(MTG)), yugioh: dbOf(meta(YGO)) };
const v = (items, cur = "yugioh") => verdict(items, DBS, cur);

test("a Magic file while Yu-Gi-Oh! is open: Magic is offered, never the YGO Forest", () => {
  const r = v([["Forest", "one", "276", ""], ["Mountain", "one", "275", ""], ["Lightning Bolt", "lea", "161", ""],
               ["Abaddon the Despoiler", "one", "1", ""]]);
  assert.deepEqual([r.other, r.other_ok, r.n, r.ok, r.fits, r.few], ["mtg", 4, 4, 0, false, true]);
  assert.equal(nameOnlyOk("one", r.fits, DBS.yugioh), false);
});

test("a brand-new set in a Magic file: the file is Magic's, the name alone may decide", () => {
  const r = v([["Forest", "one", "276", ""], ["Mountain", "one", "275", ""], ["Lightning Bolt", "lea", "161", ""],
               ["Abaddon the Despoiler", "one", "1", ""], ["Atraxa, Grand Unifier", "zzz", "9", ""]], "mtg");
  assert.equal(r.fits, true);
  assert.equal(r.other, null);
  assert.equal(nameOnlyOk("zzz", r.fits, DBS.mtg), true);
});

test("no sets at all: the open game wins a tie; a better game only when it confirms more", () => {
  let r = v([["Forest", "", "", ""], ["Mountain", "", "", ""]]);
  assert.equal(r.other, null);
  assert.equal(r.fits, true);
  r = v([["Forest", "", "", ""], ["Mountain", "", "", ""], ["Lightning Bolt", "", "", ""], ["Atraxa, Grand Unifier", "", "", ""]]);
  assert.deepEqual([r.other, r.ok, r.few], ["mtg", 2, false]);
});

test("few found", () => {
  const r = v([["Blue-Eyes White Dragon", "lob", "001", ""], ["Nope", "lob", "999", ""], ["Nada", "", "", ""], ["Nix", "", "", ""]]);
  assert.deepEqual([r.ok, r.n, r.few, r.other, r.fits], [1, 4, true, null, false]);
});

test("an own ID counts only in its game", () => {
  assert.equal(v([["Forest", "", "", "one-276"], ["Mountain", "", "", "one-275"]]).other, "mtg");
});

test("deck lists: 'Forest (ONE) 276' in Yu-Gi-Oh! is not the field spell; a set this game knows is fine", () => {
  assert.equal(nameOnlyOk("ONE", false, DBS.yugioh), false);
  assert.equal(nameOnlyOk("", false, DBS.yugioh), true);
  assert.equal(nameOnlyOk("lob", false, DBS.yugioh), true);
});

test("the phone usually has only the active game's data: no better game, just 'few'", () => {
  const r = verdict([["Forest", "one", "276", ""], ["Lightning Bolt", "lea", "161", ""]], { yugioh: DBS.yugioh }, "yugioh");
  assert.deepEqual([r.other, r.ok, r.few, r.fits], [null, 0, true, false]);
});
