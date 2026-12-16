// logic/completion.js against the desktop (completion.fixture.json from cards/completion.py via
// tools/web_completion_fixture.py): invented card database, every measure, the sets you own something of, families, the
// four sorts and the money format. Without a price function "Missing €" is null, not 0.
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as C from "../logic/completion.js";
import { noEstimates } from "./estimates.js";   // z18: the desktop's est/day fields, while off

const FIX = noEstimates(JSON.parse(readFileSync(new URL("./completion.fixture.json", import.meta.url), "utf8")));
const price = r => r.eur;
const strip = s => ({ ...Object.fromEntries(Object.entries(s).filter(([k]) => k !== "missing" && k !== "sets")), missing: s.missing.map(m => m.id) });
const stripFam = f => ({ ...strip(f), missing: f.missing.map(m => [m.id, m._set]), sets: f.sets.map(strip) });
const same = (got, want, at) => assert.deepEqual(JSON.parse(JSON.stringify(got)), want, at);

test("modes, sorts and texts are the desktop's", () => {
  assert.deepEqual(C.MODES.map(m => m[0]), FIX.modes.map(m => m[0]));
  assert.deepEqual(C.SORTS.map(m => m[0]), FIX.sorts.map(m => m[0]));
  assert.deepEqual(Object.keys(C.SORT_KEYS), FIX.sorts.map(m => m[0]));
});

test("eur like the desktop", () => {
  for (const [v, want] of Object.entries(FIX.eur)) assert.equal(C.eur(Number(v)), want, v);
});

test("compute + families + sorts like the desktop (every measure)", () => {
  let owned = 0, fams = 0;
  for (const [i, c] of FIX.cases.entries()) {
    const at = `case ${i} (${c.mode})`;
    const data = C.compute(c.rows, c.items, c.mode, { price });
    same(data.map(strip), c.sets, at);
    const f = C.families(data, c.catalog);
    same(f.map(stripFam), c.fams, `${at} families`);
    for (const [key, want] of Object.entries(c.sorts)) {
      assert.deepEqual(C.sortSets(data.slice(), key).map(s => s.code), want.sets, `${at} sort ${key}`);
      assert.deepEqual(C.sortSets(f.slice(), key).map(s => s.code), want.fams, `${at} sort ${key} (families)`);
    }
    owned += data.length;
    fams += f.filter(x => x.sets.length > 1).length;
  }
  assert.ok(owned > 40 && fams > 3, `${owned} sets, ${fams} multi-set families`);
});

test("without a price: Missing € is null, not 0 (Orbit Kern); everything else the same", () => {
  for (const c of FIX.cases) {
    const data = C.compute(c.rows, c.items, c.mode);
    assert.deepEqual(data.map(s => [s.code, s.have, s.total, s.missing.map(m => m.id)]),
                     c.sets.map(s => [s.code, s.have, s.total, s.missing]));
    for (const s of data) { assert.equal(s.missing_value, null); assert.equal(s.total_value, null); }
    for (const f of C.families(data, c.catalog)) { assert.equal(f.missing_value, null); assert.equal(f.total_value, null); }
    C.sortSets(data, "missing");   // does not throw; keeps the order of equal sets
  }
});

test("small cases: booster fallback, tokens skipped, one copy is enough", () => {
  const row = (id, set, number, extra = {}) => ({ id, set, number, set_name: set.toUpperCase(), layout: "normal", booster: 1, rarity: "rare", released: "2020-01-01", eur: 1, ...extra });
  const rows = [row("a", "x", "1"), row("b", "x", "2"), row("c", "x", "3", { booster: 0 }), row("t", "x", "4", { layout: "token" }),
                row("n", "x", "5", { layout: null }), row("d", "y", "1", { booster: 0 }), row("e", "y", "2", { booster: 0, rarity: "common" })];
  const items = [{ set: "X", number: "1" }, { set: "x", number: "1" }, { set: "y", number: "2" }, { set: "z", number: "1" }];
  const b = C.compute(rows, items, "booster", { price });
  assert.deepEqual(b.map(s => [s.code, s.have, s.total]), [["x", 1, 2], ["y", 1, 2]]);   // x: booster cards only; y: none marked = all (equal progress: stays in order)
  assert.deepEqual(C.compute(rows, items, "all").map(s => [s.code, s.total]), [["y", 2], ["x", 3]]);   // token + no layout out
  assert.deepEqual(C.compute(rows, items, "rare").map(s => [s.code, s.total]), [["x", 2]]);   // y has no rare owned set left
  assert.equal(b[1].missing_value, 1);   // y misses #1 (1 €)
  assert.deepEqual(C.compute(rows, [], "all"), []);
  assert.equal(C.eur(1234.5), "1.234,50 €");
});
