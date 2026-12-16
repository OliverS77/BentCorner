// logic/libview.js against the desktop (libview.fixture.json from ui/librarycore.py via tools/web_libview_fixture.py):
// random library rows, every display setting – the tiles (grouping, variants, sets, value), their chips, the condition
// chip and the line under the name; and copies -> tiles (tilesOf: coll.groups, row_from_group, group_rows).
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as V from "../logic/libview.js";
import { langShort, price as itemPrice } from "../logic/collection.js";
import * as Conditions from "../logic/conditions.js";
import { forGame } from "../logic/finishes.js";

const FIX = JSON.parse(readFileSync(new URL("./libview.fixture.json", import.meta.url), "utf8"));
const clone = o => JSON.parse(JSON.stringify(o));

test("display: the desktop's defaults, only known keys", () => {
  assert.deepEqual(V.display({}), V.DISPLAY_DEFAULTS);
  assert.deepEqual(V.display({ display: { chips: "count", nonsense: 1 } }), { ...V.DISPLAY_DEFAULTS, chips: "count" });
  for (const c of FIX.cases) assert.deepEqual(V.display(c.prefs), c.disp);
});

test("tiles, chips, condition and set line like the desktop", () => {
  for (const [i, c] of FIX.cases.entries()) {
    const disp = V.display(c.prefs);
    const tiles = V.groupRows(clone(c.rows), disp);
    assert.equal(tiles.length, c.tiles.length, `case ${i}`);
    for (const [k, t] of tiles.entries()) {
      const want = c.tiles[k], at = `case ${i} tile ${k}`;
      for (const f of ["key", "sid", "set", "number", "lang", "count"]) assert.equal(t[f] ?? null, want[f], `${at} ${f}`);
      if (want.value !== null) assert.ok(Math.abs(t.value - want.value) < 1e-6, `${at} value`);
      assert.deepEqual(t.variants, want.variants, `${at} variants`);
      assert.deepEqual(t.sets, want.sets, `${at} sets`);
      assert.deepEqual(t.conds ?? null, want.conds, `${at} conds`);
      assert.deepEqual(V.chipTexts(t, disp, "mine", { langShort }), want.chips, `${at} chips`);
      assert.deepEqual(V.chipTexts(t, disp, "all", { langShort }), want.chips_all, `${at} chips (all)`);
      assert.equal(V.condChip(t), want.cond, `${at} cond`);
      assert.equal(V.setsText(t, disp), want.line, `${at} line`);
    }
  }
});

test("tilesOf: copies -> tiles as mine_rows (identical copies one row first – v17 V2/V4)", () => {
  const F = forGame("mtg", {});
  const h = { fullLabel: it => F.fullLabel(it), price: itemPrice, rank: Conditions.rank, short: Conditions.short,
              isPlain: Conditions.isPlain, game: "mtg" };
  // the web keeps the whole card id in a grouped tile's key (the card page opens it), the desktop the Scryfall id
  const norm = k => String(k).replace(/_\d+\|\*$/, "|*");
  for (const [i, c] of FIX.copies.entries()) {
    const tiles = V.tilesOf(clone(c.items), h, V.display(c.prefs));
    assert.equal(tiles.length, c.tiles.length, `copies ${i}`);
    for (const [k, t] of tiles.entries()) {
      const want = c.tiles[k], at = `copies ${i} tile ${k}`;
      assert.equal(norm(t.key), want.key, `${at} key`);
      for (const f of ["lang", "foil", "count", "price"]) assert.equal(t[f] ?? null, want[f], `${at} ${f}`);
      if (want.value !== null) assert.ok(Math.abs(t.value - want.value) < 1e-6, `${at} value`);
      assert.deepEqual(t.variants, want.variants, `${at} variants`);
      assert.deepEqual(t.sets, want.sets, `${at} sets`);
      assert.deepEqual(t.conds ?? null, want.conds, `${at} conds`);
    }
  }
});

test("rowOf: a web copy as the desktop's library row", () => {
  const r = V.rowOf({ id: "a_0", name: "Bolt", set: "2xm", number: "137", lang: "de", foil: true, count: 2, added: 5 },
                    { fullLabel: () => "Foil", price: () => 1.5, rank: () => 2, short: () => "EX", isPlain: () => false, game: "mtg" });
  assert.deepEqual([r.sid, r.lang, r.foil, r.fin, r.count, r.price, r.added, r.game], ["a_0", "de", true, "Foil", 2, 1.5, 5, "mtg"]);
  assert.deepEqual(r.conds, [[2, "EX", false]]);
});
