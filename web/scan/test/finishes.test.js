// logic/finishes.js against the desktop's cards/finishes.py + the games' finish_options/editions: random prints of
// Magic, Pokémon, Yu-Gi-Oh! and Lorcana (fixture from tools/web_finishes_fixture.py) – the same finishes, editions,
// defaults, labels, cycling and apply.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { forGame } from "../logic/finishes.js";

const FIX = JSON.parse(fs.readFileSync(new URL("./finishes.fixture.json", import.meta.url), "utf8"));

for (const [game, cases] of Object.entries(FIX.games)) {
  test(`finishes parity: ${game} (${cases.length} prints)`, () => {
    cases.forEach(({ card, data, res }, i) => {
      const fin = forGame(game, { variantsOf: () => data.variants || [], patterns: FIX.patterns,
                                  rarityOf: () => data.db_rarity || "" });
      const at = `${game} #${i}`;
      assert.deepEqual(fin.options(card), res.options, at + ": options");
      assert.deepEqual(fin.editions(card), res.editions, at + ": editions");
      assert.deepEqual([fin.defaultFor(card), fin.defaultFor(card, true), fin.defaultFor(card, false)], res.default,
                       at + ": default");
      for (const c of res.copies) {
        const e = { ...card, ...c.in };
        const w = `${at} ${JSON.stringify(c.in)}`;
        assert.equal(fin.current(e), c.current, w + ": current");
        assert.equal(fin.label(e), c.label, w + ": label");
        assert.equal(fin.short(e), c.short, w + ": short");
        assert.equal(fin.nextKey(e), c.next, w + ": next");
        assert.equal(fin.fullLabel(e), c.full, w + ": full");
      }
    });
  });
}

test("finishes: apply sets finish and the price switch, a finish the print lacks changes nothing", () => {
  const fin = forGame("pokemon", { variantsOf: () => ["normal", "reverse"] });
  const e = { id: "p_0", finishes: ["nonfoil", "foil"], foil: false };
  assert.equal(fin.apply(e, "reverse"), true);
  assert.deepEqual([e.finish, e.foil], ["reverse", true]);
  assert.equal(fin.apply(e, "etched"), false);
  assert.deepEqual([e.finish, e.foil], ["reverse", true]);
});
