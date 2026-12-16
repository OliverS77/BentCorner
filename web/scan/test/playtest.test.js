// logic/playtest.js against the desktop's collection/playtest.py Goldfish (fixture from tools/web_playtest_fixture.py):
// fixed scripts without shuffling for every game's rules – after every step the same cards in the same zones.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Goldfish } from "../logic/playtest.js";

const CASES = JSON.parse(fs.readFileSync(new URL("./playtest.fixture.json", import.meta.url), "utf8"));
const ZONES = ["library", "hand", "play", "discard", "prizes", "active", "bench", "inkwell", "aside"];
const state = g => ({ ...Object.fromEntries(ZONES.map(z => [z, g[z].map(c => c.name)])), turn: g.turn, mulligans: g.mulligans,
                      toBottom: g.toBottom, choosing: g.choosing, swapped: g.swapped,
                      revealed: g.revealed.map(c => c.name), canMulligan: g.canMulligan() });

for (const c of CASES) {
  test(`Goldfish ${c.key} as playtest.py`, () => {
    const g = new Goldfish(c.cards, c.rules, { basic: r => r.basic, rng: { shuffle() {} } });
    assert.deepEqual(state(g), c.steps[0], "dealt");
    c.script.forEach((op, i) => {
      const [name, ...args] = op;
      g[name](...args);
      assert.deepEqual(state(g), c.steps[i + 1], `${c.key} step ${i + 1}: ${JSON.stringify(op)}`);
    });
  });
}
