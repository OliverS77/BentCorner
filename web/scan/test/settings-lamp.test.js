// library's cross-check A1 (03.11.): the backup lamp on Settings → Data put ui.css's ".lamp" (a 9-px dot) on the whole
// fold – "Data" collapsed over "Game", "About & legal" slid under the nav. The page's own marks must never use the
// global "lamp" class on anything but a lamp; the fold has "st-lamp".
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("Settings → Data: the lamp mark is st-lamp, never ui.css's global lamp", () => {
  const js = fs.readFileSync(path.join(WEB, "pages/settings.js"), "utf8");
  assert.ok(!/classList\.(toggle|add)\(\s*["']lamp["']/.test(js), "settings.js must not put the class 'lamp' on an element");
  assert.ok(/classList\.toggle\(\s*["']st-lamp["']/.test(js));
  const css = fs.readFileSync(path.join(WEB, "css/settings.css"), "utf8");
  assert.ok(!/\.st-mrow\.lamp\b/.test(css));
  assert.ok(/\.st-mrow\.st-lamp\b/.test(css));   // 0.9.15 l: the lamp sits at the list's row
});

test("PC = web: while the online backup holds the collection, no „never saved“ lamp and no line (lead 08.11.)", () => {
  const js = fs.readFileSync(path.join(WEB, "shell.js"), "utf8");
  assert.match(js, /if \(bkp === "never" && await syncHolds\(g\)\) bkp = "";/);
  assert.match(js, /export async function syncHolds\(g\)/);
  const st = fs.readFileSync(path.join(WEB, "pages/settings.js"), "utf8");
  assert.ok(!/bk_never_online/.test(st));
});

