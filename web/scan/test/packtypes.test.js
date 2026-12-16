// logic/packtypes.js against the desktop's cards/packtypes.py (fixture from tools/web_packtypes_fixture.py: every web
// game, random saved settings): the same types in the same order, names, "counts as pack", keys for new types.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as PT from "../logic/packtypes.js";

const FIX = JSON.parse(fs.readFileSync(new URL("./packtypes.fixture.json", import.meta.url), "utf8"));

test("types / name / counts / new_key as packtypes.py", () => {
  for (const [n, c] of FIX.cases.entries()) {
    assert.deepEqual(PT.types(c.saved, c.game), c.types, `case ${n} types`);
    for (const [k, v] of c.names) assert.equal(PT.name(c.saved, k, c.game), v, `case ${n} name ${k}`);
    for (const [k, v] of c.counts) assert.equal(PT.counts(c.saved, k, c.game), v, `case ${n} counts ${k}`);
    for (const [lb, v] of c.new_keys) assert.equal(PT.newKey(c.saved, lb, c.game), v, `case ${n} key ${lb}`);
  }
});

test("import is the word Import; save keeps key, name, counts", () => {
  assert.equal(PT.name(null, "import", "mtg"), "Import");
  assert.deepEqual(PT.toSaved([{ key: "u_x", name: "X", counts: 0, builtin: false }]), [{ key: "u_x", name: "X", counts: false }]);
});
