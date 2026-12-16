// Bloat B1 (08.11.): one libsodium build for the whole app – the sumo one through logic/sodium.js; no module loads a
// build of its own (with sync on, both builds downloaded and both started a WASM heap).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

test("every crypto module takes lib() from logic/sodium.js; the standard build is gone", () => {
  for (const f of ["identity", "devkeys", "guard", "pairing", "rescue"]) {
    const s = readFileSync(new URL(`../logic/${f}.js`, import.meta.url), "utf-8");
    assert.match(s, /import \{ lib \} from "\.\/sodium\.js";/, f);
    assert.doesNotMatch(s, /vendor\/sodium/, f);
  }
  assert.match(readFileSync(new URL("../logic/sodium.js", import.meta.url), "utf-8"), /sodium-sumo-0\.7\.15\.mjs/);
  assert.equal(existsSync(new URL("../vendor/sodium-0.7.15.mjs", import.meta.url)), false);
});
