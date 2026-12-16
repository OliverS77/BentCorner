// z17 (16.12.2026, from z2): „Your devices“ draws after many awaits – a sync tick, the language and a tap can start
// draws that overtake each other; an older one ending last put an old picture back. Like settings.js accDrawGuard:
// only the newest draw writes the page.
//     node --test --test-force-exit web/scan/test/devdrawrace.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { devDrawGuard } from "../pages/devices.js";

const src = readFileSync(new URL("../pages/devices.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const drawFn = () => { const a = src.indexOf("async function draw()"); return src.slice(a, src.indexOf("\n}\n", a)); };

test("devices: draw takes a ticket first and every write of the page checks it", () => {
  const f = drawFn();
  assert.ok(f.length > 1000, "draw() found");
  assert.match(f, /^async function draw\(\) \{\n\s*if \(!root\) return;\n\s*const latest = devDrawGuard\(\);/);
  const writes = [...f.matchAll(/root\.innerHTML = /g)].length;
  assert.ok(writes >= 3, "the page's writes found");
  // every write after the first await: right before it „not the newest (any more) -> nothing“
  const guarded = [...f.matchAll(/if \(!latest\(\)\) return;\s*root\.innerHTML = /g)].length;
  assert.equal(guarded, writes - 1, "every write after an await checks latest() (the !SYNC line comes before any await)");
});

test("the guard: an older draw is no longer the newest once a newer one started", () => {
  const older = devDrawGuard(), newer = devDrawGuard();
  assert.equal(older(), false);
  assert.equal(newer(), true);
});
