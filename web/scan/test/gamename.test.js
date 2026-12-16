// The mini game's name (lead 13.11.2026, Gordon + legal): ONE place for PC and web – ui/scalper.py TITLE, in the web as
// logic/scalperart.js "title" (tools/export_web_scalper.py). The old name is nowhere in the web code any more; the
// patch notes keep what was shipped back then.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { missing } from "./skipprivate.js";

const SCAN = join(dirname(fileURLToPath(import.meta.url)), "..");   // web/scan
const ROOT = join(SCAN, "..", "..");
const OLD = "Scalper " + "Invaders";                                // put together: this file must not match itself
const CODE = /\.(js|mjs|css|html|json|txt|webmanifest)$/i;
const SKIP = new Set(["vendor", "dist", "node_modules", "models", "data"]);
const HISTORY = /^notes-\d+\.txt$|patchnotes/i;                    // shipped history stays as it was
const EXPORT = new URL("../../../tools/export_web_scalper.py", import.meta.url);   // private: skipped without it

function* files(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) { if (!SKIP.has(f)) yield* files(p); }
    else if (CODE.test(f) && !HISTORY.test(f)) yield p;
  }
}

test("the old name is nowhere in the web code", () => {
  const hits = [];
  for (const p of files(SCAN)) {
    readFileSync(p, "utf8").split("\n").forEach((line, i) => {
      if (line.toLowerCase().includes(OLD.toLowerCase())) hits.push(`${relative(ROOT, p)}:${i + 1}`);
    });
  }
  assert.deepEqual(hits, []);
});

test("the old name is not in the export tool either", { skip: missing(EXPORT) }, () => {
  assert.ok(!readFileSync(EXPORT, "utf8").toLowerCase().includes(OLD.toLowerCase()), "tools/export_web_scalper.py");
});

test("the name comes from the export (ui/scalper.py TITLE)", async () => {
  const art = (await import("../logic/scalperart.js")).default;
  const py = readFileSync(join(ROOT, "ui", "scalper.py"), "utf8").match(/^TITLE = "([^"]+)"/m);
  assert.ok(py, "ui/scalper.py has TITLE");
  assert.equal(art.title, py[1]);
  assert.notEqual(art.title.toLowerCase(), OLD.toLowerCase());
});

test("the name is never shown in capitals (legal 14.11.2026)", async () => {
  const art = (await import("../logic/scalperart.js")).default;
  assert.notEqual(art.title, art.title.toUpperCase());
  const page = readFileSync(join(SCAN, "pages", "scalper.js"), "utf8");
  assert.ok(!/title\.toUpperCase|sc_title"\)\.toUpperCase/.test(page), "pages/scalper.js uppercases the name");
  assert.ok(!/text-transform:\s*uppercase/i.test(readFileSync(join(SCAN, "css", "scalper.css"), "utf8")));
  // the page head (.head h1 is uppercase for every page) and the setup's Play key (.key is uppercase) keep it as written
  assert.match(readFileSync(join(SCAN, "css", "scalper.css"), "utf8"), /#page-scalper \.head h1 \{ text-transform: none; \}/);
  assert.match(readFileSync(join(SCAN, "pages", "setup.js"), "utf8"), /key\("play", "▶ " \+ art\.title, false, ' style="text-transform: none"'\)/);
});
