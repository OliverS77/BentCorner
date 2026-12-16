// 0.9.11.126 (lead 24./25.11.2026, phone: ~3 scans a second and a warm device while nothing happens): resting rounds.
// While the picture stays the same and the table is empty, or the counted card's face was compared and matched, a round
// looks at nothing but the search gate's thumbnail (r.rest) and the page waits longer (pauseAfter). The flow itself is
// measured on the sequences (labs/scan-live/drossel: ruhe, o1124, s0314).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pauseAfter, REST_COUNTED_MS, REST_EMPTY_MS } from "../recog/scanner.js";
import { FindGate, W, H, MAX_AGE, MAX_SKIP } from "../recog/findgate.js";

const src = f => readFileSync(new URL(f, import.meta.url), "utf8");

test("the page's round time: as before while something goes on, longer only for resting rounds", () => {
  assert.equal(pauseAfter({ status: "none", code: "hold" }), 60);
  assert.equal(pauseAfter({ status: "none", code: "looking" }), 60);
  assert.equal(pauseAfter({ status: "empty", code: "empty" }), 60);            // a table just found empty: as before
  assert.equal(pauseAfter({ status: "none", code: "counted" }), 250);          // counted, not yet settled: as before
  assert.equal(pauseAfter({ status: "none", code: "counted", rest: true }), REST_COUNTED_MS);
  assert.equal(pauseAfter({ status: "empty", code: "empty", rest: true }), REST_EMPTY_MS);
  assert.equal(REST_COUNTED_MS, 500);    // twice a second: measured, a card swapped in starts no later than before
  assert.ok(REST_EMPTY_MS <= 250);       // a card laid on an empty table starts at most a quarter second later
  assert.equal(pauseAfter(null), 60);
});

test("the search gate's safety net is wider only when asked (resting)", () => {
  const thumb = new Uint8Array(W * H).fill(90);
  const g = new FindGate();
  assert.equal(g.need(thumb, 0), true); g.store(null, 0);
  assert.equal(g.need(thumb, MAX_AGE - 1), false);
  assert.equal(g.need(thumb, MAX_AGE), true);                        // as before: searched again after MAX_AGE
  g.store(null, MAX_AGE);
  assert.equal(g.need(thumb, MAX_AGE + 9000, 10000, Infinity), false);   // resting: not for 10 s …
  assert.equal(g.need(thumb, MAX_AGE + 10000, 10000, Infinity), true);   // … then once
  g.store(null, 20000);
  for (let i = 0; i < MAX_SKIP + 5; i++) assert.equal(g.need(thumb, 20001 + i, 10000, Infinity), false);   // no frame limit while resting
  const other = thumb.slice(); other.fill(200, 0, 40);
  assert.equal(g.need(other, 20100, 10000, Infinity), true);         // a changed picture always searches
});

test("the page and the scanner use the one rule; a resting round needs the same picture", () => {
  const app = src("../app.js"), sc = src("../recog/scanner.js");
  assert.match(app, /await sleep\(Math\.max\(0, \(Scanner\.pauseAfter\?\.\(r\) \?\? \(r\.code === "counted" \? 250 : 60\)\) - spent\)\);/);
  assert.match(sc, /if \(!sameView\) \{ restEmpty = false; settled = false; \}/);
  assert.match(sc, /if \(sameView && restEmpty && !quad\) return \{status: "empty"[^}]*rest: true\};/);
  assert.match(sc, /if \(sameView && counted && settled\) \{\s*return \{status: "none", code: "counted"[^}]*rest: true\};/);
  assert.match(sc, /settled = faceOk \|\| !countedFace;/);
});

test("126: after the start the status is drawn even when the stage didn't change; a picked thread count drops ?threads", () => {
  const app = src("../app.js");
  assert.match(app, /if \(!\$\("scan"\)\.hidden\) \{ stage\("empty"\); renderStage\(\); \}/);
  assert.match(app, /if \(u\.searchParams\.has\("threads"\)\) \{ u\.searchParams\.delete\("threads"\); location\.replace\(u\.href\); \} else location\.reload\(\);/);
});
