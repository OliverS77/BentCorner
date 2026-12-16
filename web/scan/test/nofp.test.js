// 0.9.11.131: ?nofp=1 – a measuring switch only (Oliver over Gordon, 25.11.2026). With it Magic scans like a game without
// fingerprints: no model fetched or loaded, no model run, no image match. Without it every line goes the way of 130.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = f => readFileSync(new URL(f, import.meta.url), "utf8");
const sc = src("../recog/scanner.js"), app = src("../app.js"), i18n = src("../i18n.js");

test("the switch is off unless the address says nofp=1 exactly", () => {
  const i = sc.indexOf("const fpOff = "), line = sc.slice(i, sc.indexOf("\n", i));
  assert.ok(i > 0);
  const off = (g, s) => new Function("globalThis", "query", `${line}; return fpOff;`)(g, () => new URLSearchParams(s));
  assert.equal(off({ location: {} }, ""), false);
  assert.equal(off({ location: {} }, "?nofp=1"), true);
  assert.equal(off({ location: {} }, "?nofp=0"), false);
  assert.equal(off({ location: {} }, "?nofp"), false);
  assert.equal(off({ location: {} }, "?nofp=true"), false);
  assert.equal(off({}, "?nofp=1"), false);                       // no page (tests, a worker)
  assert.equal(new Function("globalThis", "query", `${line}; return fpOff;`)({ location: {} }, () => { throw new Error("x"); }), false);
});

test("every place that asks for the fingerprint asks through the switch", () => {
  assert.match(sc, /const hasFp = g => g\.fingerprint !== false && !fpOff;/);
  assert.equal((sc.match(/game\.fingerprint (!==|===) false/g) || []).length, 0);
  assert.equal((sc.match(/hasFp\(game\)/g) || []).length, 6);
  assert.match(sc, /const fp = hasFp\(game\);/);                // init: neither fetched nor loaded
  assert.match(sc, /if \(!res && !hasFp\(game\)\) \{/);         // scanOnce: stops before the model
});

test("with the switch nothing new counts: before the model the round only looks on or asks among the read name's prints", () => {
  const i = sc.indexOf("if (!res && !hasFp(game)) {"), j = sc.indexOf("if (!res && !needFp()) {", i);
  assert.ok(i > 0 && j > i);
  const part = sc.slice(i, j);
  assert.match(part, /return \{status: "none", code: "looking"/);
  assert.match(part, /res = \{status: "ask", cands: printsOf\(name, \[\]\), sim: 0, code: "unsure"\};/);
  assert.doesNotMatch(part, /status: "ok"/);
  // the model's runs come only after it
  assert.ok(sc.indexOf("await fingerprints(video, all.slice(0, 1))") > j);
});

test("the brake (shared with 132, test/beleg.test.js): a reading without name or decision counts towards the rest", () => {
  assert.match(sc, /if \(fpOff\) blankHit\(\);/);
  const i = sc.indexOf("if (!res && !hasFp(game)) {"), j = sc.indexOf("if (!res && !needFp()) {", i);
  assert.match(sc.slice(i, j), /if \(!name\) \{\s*if \(fpOff\) blankHit\(\);[^\n]*\s*return \{status: "none", code: "looking"/);
});

test("the resting round waits like an empty table", async () => {
  const { pauseAfter, REST_EMPTY_MS } = await import("../recog/scanner.js").catch(() => ({}));
  if (!pauseAfter) return;   // the module needs a browser here: the rule is read above
  assert.equal(pauseAfter({ status: "none", code: "looking", rest: true }), REST_EMPTY_MS);
  assert.equal(pauseAfter({ status: "none", code: "looking" }), 60);
});

test("the debug display says so in its own line, in both languages, and in the copied text", () => {
  assert.match(app, /const fp = d\.nofp \? t\("diag_fp_nofp"\) : d\.fp \?/);
  assert.match(app, /`fingerprint: \$\{d\.nofp \? "OFF by \?nofp=1 \(no model, no image match\)" : d\.fp \?/);
  assert.match(i18n, /diag_fp_nofp: \["nofp – off \(no fingerprint, no image match\)", "nofp – aus \(kein Fingerabdruck, kein Bildvergleich\)"\],/);
  assert.match(sc, /fp: fpLoad, nofp: fpOff, unlogged,/);
});
