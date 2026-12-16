// logic/scansets.js against the desktop's ui/scantiles.py set functions and recognizer.focus_sets (fixture from
// tools/web_scansets_fixture.py: random set catalogs with families, loops and missing parents).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as SS from "../logic/scansets.js";

const FIX = JSON.parse(fs.readFileSync(new URL("./scansets.fixture.json", import.meta.url), "utf8"));

test("set_roots, set_family, sets_flipped step by step, set_groups, sets_without as scantiles.py", () => {
  for (const [n, c] of FIX.cases.entries()) {
    assert.deepEqual(Object.fromEntries(SS.setRoots(c.catalog)), c.roots, `case ${n} roots`);
    for (const [code, fam] of Object.entries(c.families)) assert.deepEqual(SS.setFamily(code, c.catalog), fam, `case ${n} family ${code}`);
    let sets = [];
    for (const [k, st] of c.steps.entries()) {
      sets = SS.setsFlipped(sets, st.entry, c.catalog);
      assert.deepEqual(sets, st.sets, `case ${n} step ${k}`);
    }
    const groups = SS.setGroups(sets, c.catalog);
    assert.deepEqual(groups, c.groups, `case ${n} groups`);
    groups.forEach((g, i) => assert.deepEqual(SS.setsWithout(sets, g.key, c.catalog), c.without[i], `case ${n} without ${g.key}`));
    assert.deepEqual(SS.pickEntries(sets, c.catalog), c.pick, `case ${n} picker`);
  }
});

test("focus codes as recognizer.focus_sets: only opening boosters / scanning cards", () => {
  for (const [n, c] of FIX.cases.entries()) {
    const sets = c.steps[c.steps.length - 1].sets;
    for (const [k, want] of Object.entries(c.focus)) {
      assert.deepEqual(SS.focusCodes({ kind: k === "null" ? undefined : k, sets }), want, `case ${n} kind ${k}`);
    }
  }
});
