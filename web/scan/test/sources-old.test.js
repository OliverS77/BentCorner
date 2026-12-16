// z14: what the web version that is live today (0.9.14.124, rel-036-pkg12 d6e7da07) does with the new switch file.
// test/old/off-0.9.14.124.js is its logic/off.js, byte for byte (git show rel-036-pkg12:web/scan/logic/off.js).
// Proof for quellen-schalter.md §3.1: written WRAPPED, prices_off / sources_off are never read as a game there; flat
// they would be – that is why owner.py writes the wrapped form as soon as a new field is set.
import { test } from "node:test";
import assert from "node:assert/strict";

const WHY = (de, en) => ({ de, en });
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const Old = await import("./old/off-0.9.14.124.js");

test(".124 reads the wrapped file: games and images as meant, the new fields not as games", () => {
  const file = { games_off: { lorcana: WHY("a", "b") }, images_off: { pokemon: WHY("c", "d") },
                 prices_off: { yugioh: WHY("e", "f") }, sources_off: { tcgdex: WHY("g", "h") } };
  const st = Old.set(file);
  assert.deepEqual(Object.keys(st.games), ["lorcana"]);
  assert.deepEqual(Object.keys(st.images), ["pokemon"]);
  assert.equal(Old.gameOff("prices_off"), false);
  assert.equal(Old.gameOff("sources_off"), false);
  assert.equal(Old.gameOff("yugioh"), false, "prices off is not 'game off' in the old version");
  assert.deepEqual(Old.blocked().sort(), ["lorcana", "pokemon"], "its worker gets real games only");
});

test(".124 and Magic in stage 2: off, and its images with it (no Magic filter in the web)", () => {
  Old.set({ games_off: { mtg: WHY("m", "m") } });
  assert.equal(Old.gameOff("mtg"), true);
  assert.equal(Old.imagesOff("mtg"), true);
  assert.equal(Old.gate("https://cards.scryfall.io/small/front/a/b/ab.jpg"), "", "Scryfall not asked by the old version");
});

test("why wrapped: the flat form would make .124 read the new fields as games", () => {
  Old.set({ lorcana: WHY("a", "b"), prices_off: { yugioh: WHY("e", "f") } });
  assert.equal(Old.gameOff("prices_off"), true, "flat + new field = a game called prices_off in the old version");
});
