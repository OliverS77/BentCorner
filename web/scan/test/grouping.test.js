// logic/grouping.js against the desktop (grouping.fixture.json from ui/grouping.py via tools/web_grouping_fixture.py):
// the games' table, the keys, the branch of every row, the tree and the grid filter – for "My Collection" (library rows)
// and for "All cards" (card rows; the desktop ran the real SQL on an in-memory table).
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as G from "../logic/grouping.js";
import { noEstimates } from "./estimates.js";   // z18: the desktop's est/day fields, while off

const FIX = noEstimates(JSON.parse(readFileSync(new URL("./grouping.fixture.json", import.meta.url), "utf8")));

// same shape, numbers within rounding (the desktop's SQL sums in another order than we do)
function close(got, want, at) {
  if (typeof want === "number" && typeof got === "number") return assert.ok(Math.abs(got - want) < 1e-6, `${at}: ${got} vs ${want}`);
  if (Array.isArray(want)) {
    assert.ok(Array.isArray(got), at);
    assert.equal(got.length, want.length, `${at} length`);
    return want.forEach((w, i) => close(got[i], w, `${at}[${i}]`));
  }
  if (want && typeof want === "object") {
    assert.deepEqual(Object.keys(got).sort(), Object.keys(want).sort(), `${at} keys`);
    return Object.keys(want).forEach(k => close(got[k], want[k], `${at}.${k}`));
  }
  assert.equal(got, want, at);
}
// the tree as the desktop returns it (no rows inside)
const clean = t => JSON.parse(JSON.stringify(t));

test("the games' table is the desktop's (types, rarities, colours, finish word)", () => {
  for (const [k, want] of Object.entries(FIX.games)) assert.deepEqual({ ...G.GROUP_GAMES[k], key: undefined, typeMode: undefined },
    { ...want, key: undefined, typeMode: undefined }, k);
  assert.equal(G.GROUP_GAMES.mtg.typeMode, "front");
  for (const k of ["pokemon", "yugioh", "lorcana"]) assert.equal(G.GROUP_GAMES[k].typeMode, "start");
});

test("keys: per game, with and without 'All cards'", () => {
  for (const [k, want] of Object.entries(FIX.keys)) {
    assert.deepEqual(G.keys(k), want.mine, `${k} mine`);
    assert.deepEqual(G.keys(k, { allCards: true }), want.all, `${k} all`);
    for (const [key, label] of Object.entries(want.labels)) assert.equal(G.labelOfKey(k, key), label, `${k} ${key}`);
  }
  assert.ok(!G.keys("pokemon").some(([k]) => k === "mv"));
  assert.ok(G.keys("mtg").some(([k]) => k === "mv"));
  assert.equal(G.labelOfKey("pokemon", "color"), "Energy type");
  assert.equal(G.labelOfKey("mtg", "nonsense"), "nonsense");
  assert.equal(G.keys("mtg", { tr: s => s.toUpperCase() })[0][1], "SET");
});

test("value(): the branch of every library row, every property", () => {
  for (const [i, c] of FIX.lib.entries()) c.rows.forEach((r, j) => {
    for (const [k, v] of Object.entries(c.values[j])) assert.equal(G.value(r, k, c.game), v, `case ${i} row ${j} ${k}`);
  });
});

test("tree + keep for My Collection like the desktop", () => {
  let n = 0;
  for (const [i, c] of FIX.lib.entries()) for (const t of c.trees) {
    const at = `case ${i} ${c.game} ${t.chain} ${t.path} by ${t.by}`;
    const got = G.tree(c.rows, t.chain, t.path, c.game, { more: new Set(t.more), by: t.by });
    close(clean(got), t.tree, at);
    const kp = G.keep(t.chain, t.path, c.game);
    assert.deepEqual(kp ? c.rows.map((r, j) => (kp(r) ? j : -1)).filter(j => j >= 0) : null, t.keep, `${at} keep`);
    n++;
  }
  assert.ok(n > 50);
});

test("the numbers add up: every card sits in exactly one branch", () => {
  for (const c of FIX.lib) for (const [k] of G.keys(c.game)) {
    const kids = G.children(c.rows, k, c.game);
    assert.equal(kids.reduce((s, b) => s + b.cards, 0), G.cards(c.rows), `${c.game} ${k}`);
    assert.equal(new Set(kids.map(b => b.v)).size, kids.length);
  }
});

test("cardValue / keepAll / treeAll for 'All cards' like the desktop's SQL", () => {
  let n = 0;
  for (const [i, c] of FIX.all.entries()) {
    for (const [k, vals] of Object.entries(c.values)) {
      if (vals === null) { assert.equal(G.cardValue(c.cards[0] || {}, k, c.game), null, `${k} has no SQL expression`); continue; }
      c.cards.forEach((card, j) => assert.equal(G.cardValue(card, k, c.game), vals[j], `case ${i} ${c.game} card ${j} ${k}`));
    }
    for (const t of c.trees) {
      const at = `all ${i} ${c.game} ${t.chain} ${t.path} by ${t.by}`;
      close(clean(G.treeAll(c.cards, t.chain, t.path, c.game, { more: t.more, by: t.by })), t.tree, at);
      const kp = G.keepAll(t.chain, t.path, c.game);
      assert.deepEqual(kp ? c.cards.filter(kp).map(x => x.id).sort() : null, t.keep ? t.keep.slice().sort() : null, `${at} keep`);
      n++;
    }
  }
  assert.ok(n > 30);
});

test("small things: price bands, more link, colour of multicoloured, texts", () => {
  const row = (p) => ({ set: "x", price: p, count: 1 });
  assert.deepEqual([0, 0.99, 1, 4.99, 5, 19, 20, 99.99, 100, 5000].map(p => G.value(row(p), "price", "mtg")), ["0", "0", "1", "1", "2", "2", "3", "3", "4", "4"]);
  const sets = Array.from({ length: 12 }, (_, i) => ({ set: "s" + i, count: i + 1, price: 1, db: { set_name: "Set " + i, released: `20${10 + i}-01-01` } }));
  const t = G.tree(sets, ["set"], ["S0"], "mtg");
  assert.equal(t.cols[0].nodes.length, 10);   // the 9 biggest + the lit one (S0 is the smallest)
  assert.equal(t.cols[0].hidden, 2);
  assert.equal(t.cols[0].all, 12);
  assert.equal(G.tree(sets, ["set"], [], "mtg", { more: [0] }).cols[0].hidden, 0);
  assert.equal(G.tree(sets, ["set"], [], "mtg").cols[0].nodes[0].v, "S11");   // newest set first
  assert.equal(G.value({ db: { colors: "W,U" } }, "color", "mtg"), "M");
  assert.equal(G.value({ db: {} }, "type", "mtg"), "–");
  assert.equal(G.branchLabel("mtg", "color", "M", [], s => s), "Multicolored");
  assert.equal(G.branchLabel("mtg", "mv", "7"), "7+");
  assert.equal(G.branchLabel("pokemon", "foil", "foil"), "Reverse Holo");
  assert.equal(G.branchLabel("mtg", "price", "0"), "under 1 €");
  assert.equal(G.branchLabel("mtg", "set", "–"), "unknown");
});
