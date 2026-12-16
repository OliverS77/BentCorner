// logic/alternatives.js and logic/suggest.js (upgrades) against the desktop's cards/alternatives.py and
// collection/suggest.py (fixture from tools/web_deck_suggest_fixture.py: random Magic cards, EDHREC off as in the web):
// the same candidates in the same order with the same scores and categories; the same upgrades, reasons and swaps.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as Alt from "../logic/alternatives.js";
import * as Sg from "../logic/suggest.js";
import * as D from "../logic/decks.js";

const FIX = JSON.parse(fs.readFileSync(new URL("./decksuggest.fixture.json", import.meta.url), "utf8"));
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} vs ${b}`);

test("alternatives.rank as cards/alternatives.py", () => {
  for (const [n, c] of FIX.cases.entries()) {
    const got = Alt.rank(c.cards[0], c.cards.slice(1), c.wanted, c.exclude);
    assert.deepEqual(got.map(x => x[0].id), c.rank.map(x => x[0]), `case ${n}`);
    got.forEach((x, i) => { near(x[1], c.rank[i][1], `case ${n} ${x[0].id}`); assert.deepEqual([...x[2]].sort(), c.rank[i][2]); });
  }
});

test("suggest.upgrades as collection/suggest.py (offline: no EDHREC)", () => {
  for (const [n, c] of FIX.cases.entries()) {
    const rows = Object.fromEntries(c.cards.map(r => [r.id, r]));
    const a = D.analyze(c.deck, rows, {}, {});
    assert.equal(a.identity, c.identity, `case ${n} identity`);
    const got = Sg.upgrades(c.deck, rows, a, c.cards.slice(30));
    assert.deepEqual(got.map(x => x.row.id), c.upgrades.map(x => x.id), `case ${n}`);
    got.forEach((x, i) => {
      const w = c.upgrades[i];
      near(x.score, w.score, `case ${n} ${x.row.id}`);
      assert.deepEqual(x.why.map(([k, v]) => k === "gap" ? `${FIX.gap} ${FIX.roles_en[v.role]} (${v.have}/${v.target})` : FIX.played), w.why);
      assert.equal(x.out?.id ?? null, w.out);
      assert.deepEqual(x.options.map(o => o.id), w.options);
    });
  }
});
