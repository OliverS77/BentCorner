// 125 (phone test 25.11.2026, a wrong card in the log): while the panel's question "Which card?" stands, SCAN° waits –
// no other sheet closing ("More", …) may let the loop run again; a card SCAN° counts itself takes a standing question
// away without counting anything; every count leaves a line in the start log. The flow itself runs in the browser:
// labs/scan-live/frage/askhold.mjs (red on 0.9.11.124, green here).
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = f => readFileSync(new URL(f, import.meta.url), "utf8");
const app = src("../app.js"), panel = src("../scanpanel.js");

test("a closing sheet frees the loop only for the old sheet question", () => {
  assert.doesNotMatch(app, /whenClosed\(\(\) => \{ asking = false; \}\)/);
  assert.match(app, /whenClosed\(\(\) => \{ if \(askSheet\) \{ askSheet = false; asking = false; \} \}\)/);
  assert.match(app, /asking = true; askSheet = true;/);
});

test("the loop sleeps while a question stands", () => {
  assert.match(app, /if \(asking \|\| paused \|\| document\.hidden \|\| \$\("scan"\)\.hidden\) \{ await sleep\(150\); continue; \}/);
  assert.match(panel, /if \(el === \$\("panel"\)\) hooks\.pause\(\);/);
});

test("a card counted by SCAN° itself closes a standing print question without an answer", () => {
  const i = app.indexOf('if (r.status === "ok" && r.entry) {'), part = app.slice(i, i + 500);
  assert.ok(i > 0);
  assert.match(part, /if \(Panel\.panelMode\(\) === "print"\) Panel\.close\(true\);[\s\S]*logCount\(r\.entry, r\.code\);\s*counted\(r\.entry, null, true\);/);
  // close(true) = closed by an answer: the question's own "nothing chosen" (confirm(null)) does not run
  assert.match(panel, /if \(fn && !fromAnswer\) fn\(\);/);
});

test("every count writes card, set, number and the way into the start log", () => {
  assert.match(app, /const logCount = \(entry, way\) => Scanner\?\.slog\?\.\(`count: \$\{entry\.name\} · \$\{\(entry\.set \|\| ""\)\.toUpperCase\(\)\} · \$\{entry\.number\} · \$\{way \|\| "\?"\}`\);/);
  assert.match(app, /counted: \(c, how, way\) => \{ logCount\(c, way\); counted\(c, how\); \},/);
  assert.match(panel, /hooks\.counted\(c, finish \? \{ finish \} : null, "question"\);/);
  assert.match(panel, /hooks\.counted\(hits\[i\], null, "search"\);/);
});
