// .148: the key page gone after „Create“ – an older account draw ended last and covered the key page.
// Both account draws (Settings › Account, the setup's account step) write only if they are still the newest.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = f => readFileSync(new URL(`../pages/${f}`, import.meta.url), "utf8");

test("settings: drawAccount writes only as the newest draw (also the lamp)", () => {
  const s = src("settings.js"), f = s.slice(s.indexOf("async function drawAccount"), s.indexOf("export function leaveAccount"));
  assert.match(f, /const latest = accDrawGuard\(\);/);
  assert.match(f, /if \(!latest\(\) \|\| !el\.isConnected\) return;\s*el\.innerHTML = h;/);
  assert.match(f, /if \(!latest\(\)\) return;\s*lampAt\("account", lamp\);/);   // 0.9.15 l: the dot at the list's row
});

test("setup: drawAcc writes only as the newest draw", () => {
  const s = src("setup.js"), f = s.slice(s.indexOf("async function drawAcc"), s.indexOf("async function drawAcc") + 600);
  assert.match(f, /const n = \+\+accDraw, h = await ACC\.settingsHtml/);
  assert.match(f, /if \(n !== accDraw \|\| !el\.isConnected\) return;\s*el\.innerHTML = h;/);
});

test("the guard: an older draw is no longer the newest once a newer one started", async () => {
  // the same counter as settings.js accDrawGuard, without the page (settings.js needs the DOM)
  let n0 = 0; const guard = () => { const n = ++n0; return () => n === n0; };
  const older = guard(), newer = guard();
  assert.equal(older(), false); assert.equal(newer(), true);
});
