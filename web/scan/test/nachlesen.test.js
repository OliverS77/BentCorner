// 0.9.11.136 (lead 26.11.2026): under „counted“ the lines are read again now and then – another card held in the counted
// one's place stood on „counted“ for 23 s (the face comparison called it the same; labs/scan-live/ausschnitte-135). The
// promises that must hold: the look only reads and never counts (since 0.9.11.140, H2: but for a card with another name
// whose name AND collector line it read – h2.test.js); a card lying still gets no look (126's rest stays);
// lastId and askedKey stay, so the same card never counts twice. The flow itself is checked on the sequence „hand-wechsel“.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RECHECK_MS } from "../recog/scanner.js";

const sc = readFileSync(new URL("../recog/scanner.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const fn = name => { const i = sc.indexOf(`function ${name}(`); assert.ok(i > 0, name); return sc.slice(i, sc.indexOf("\n}\n", i) + 2); };
const body = fn("scanOnce");
const look = (() => { const i = body.indexOf("  if (recheck) {\n"); assert.ok(i > 0); return body.slice(i, body.indexOf("\n  }\n", i) + 5); })();

test("the steps: first soon after the count, then ever longer – 0.7 s, 1.5 s, 3 s, 6 s", () => {
  assert.deepEqual(RECHECK_MS, [700, 1500, 3000, 6000]);
  assert.match(sc, /const recheckWait = \(\) => qms\("recheck", RECHECK_MS\[Math\.min\(recheckStep, RECHECK_MS\.length - 1\)\]\);/);
});

test("a look is due only when the whole picture has changed since the last one – a card lying still gets none", () => {
  assert.match(sc, /const recheckDue = now => !!\(recheckThumb && viewThumb && now - recheckAt >= recheckWait\(\) && viewChanged\(viewThumb, recheckThumb\)\);/);
  // … and only in a round whose face was compared (calm, or HOLD_MAX restless frames), with an outline and a kept face
  assert.match(body, /recheck = !!\(quad && countedFace && faceLast != null && recheckDue\(t0\)\);/);
  assert.equal((body.match(/recheck = /g) || []).length, 2);   // „let recheck = false“ and this one
  // the rest of 126 comes first: the same picture under a settled card never reaches the look
  assert.ok(body.indexOf("if (sameView && counted && settled) {") < body.indexOf("recheck = !!("));
});

test("the look only reads: it ends before the model, the image match, the brake and every waiting round", () => {
  for (const later of ["if (!res && phone && aloneHit", "if (!res && phone && reread <", "if (!res && !hasFp(game)) {", "const unread = ", "const all = crops(frameRect);"]) {
    assert.ok(body.indexOf("  if (recheck) {\n") < body.indexOf(later), later);
  }
  assert.ok(body.indexOf("  if (recheck) {\n") > body.indexOf("const row = lineAlone(line);"));   // after all the lines decide
  for (const no of ["blankHit", "fingerprints", "byPatches", "startFp", "aloneHit = {", "askedKey", "lastId =", "lastId=", "status: \"ok\"", "status: \"ask\"", "entry("]) {
    assert.ok(!look.includes(no), `the look must not use ${no}`);
  }
  // every way out of it is a return: nothing below it runs in such a round – but for H2 (0.9.11.140, h2.test.js): a look
  // that read name + collector line of a card with another name goes on to „agreed“, where no step in between runs
  // for a result from the lines
  assert.match(look, /    if \(!recount\) \{\n\s*recheckStep\+\+;\n\s*return \{status: "none", code: "counted"[^\n]*recheck: 1\};\n    \}\n  \}\n$/);
  assert.equal((look.match(/\breturn\b/g) || []).length, 2);
  assert.equal((look.match(/if \(!recount\)/g) || []).length, 2);   // both returns hang on it and on nothing else
});

test("only another card named by the lines lifts „counted“ – as a changed face does, nothing more", () => {
  assert.match(look, /if \(res && res\.status === "ok" && lastId != null && cards\[res\.row\]\[0\] !== lastId\) \{/);
  const lift = "counted = false; history = []; moved = true; countedAt = null; aloneHit = null; aloneWaits = 0; reread = 0; countedFace = null; faceOff = 0;";
  assert.ok(look.includes(lift));
  // the very line of 124's changed face (moved = true: the counted card, read again, is „already counted“)
  assert.equal((body.split(lift).length - 1), 3);
  assert.match(look, /return \{status: "none", code: "looking"[^\n]*recheck: 2\};/);
});

test("the same card never counts twice: what holds it is untouched (moved + lastId, the open question's candidates)", () => {
  assert.match(body, /if \(res\.status === "ok" && moved && cards\[res\.row\]\[0\] === lastId\) \{   \/\/ the counted card, only moved\n\s*counted = true;/);
  assert.match(body, /if \(moved && \(askKey && \(askedKey && res\.cands\.some/);
});

test("armed at every count, the steps anew only at a card counted, no look under an open question, forgotten with the rest", () => {
  assert.match(body, /countedFace = faceOf\(video0, quad\); faceOff = 0; faceHold = 0; \}\n\s*recheckArm\(\);/);
  assert.match(body, /counted = true; lastId = cards\[res\.row\]\[0\]; lastName = cards\[res\.row\]\[1\];\n\s*recheckStep = 0;/);
  assert.match(body, /counted = true;   \/\/ the question is open for this card[^\n]*\n\s*recheckThumb = null;/);
  assert.match(fn("forget"), /recheckThumb = null; recheckStep = 0;/);
});

test("the status line stays „counted“ during the look", () => {
  assert.match(body, /if \(recheck\) onStage = null;/);
  assert.ok(body.indexOf("if (recheck) onStage = null;") < body.indexOf("onStage?.({code: \"reading\"});"));
});

test("the measuring field BC_ROUND: written once at the end of a round, read nowhere, no card and no text in it", () => {
  const all = sc.match(/BC_ROUND/g) || [];
  assert.equal(all.length, 1);   // the one assignment below
  assert.match(sc, /\n  globalThis\.BC_ROUND = \{n: \+\+roundN, status: r\.status, code: r\.code, how: r\.how, ms: Math\.round\(r\.ms\), rest: !!r\.rest, recheck: r\.recheck \|\| 0\};\n  laps\.push\(/);   // 141: the laps (BC_LAPS, setrest.test.js) follow, then return r
  assert.equal((sc.match(/BC_ROUND\s*[.\[)]/g) || []).length, 0);   // never read: no member, no index, no argument
  assert.equal((sc.match(/roundN/g) || []).length, 3);   // declared, counted up here, and the round's number in the laps (141)
});

test("the look's reading is the first of the two that must agree – it counts by itself only as H2 allows (h2.test.js)", () => {
  assert.match(look, /history = \[cards\[res\.row\]\[0\]\]; holds = HOLD_MAX;\n\s*recheckThumb = null;\n(?:\s*\/\/[^\n]*\n)*\s*recount = RECOUNT && [^;]+;\n\s*if \(!recount\) return \{status: "none", code: "looking"/);
  // one entry only: AGREE (2) same results in a row are needed, the second comes from a round of its own
  assert.match(sc, /const AGREE = 2;/);
  assert.match(body, /history = \[\.\.\.history, key\]\.slice\(-AGREE\);/);
  assert.match(body, /\(history\.length === AGREE && history\.every\(h => h === key\)\)/);
});

test("the look never ends as „hold the card still“ and leaves the hold count alone", () => {
  assert.match(body, /\n  if \(!calm && !recheck && \+\+holds < HOLD_MAX\) \{[^\n]*\n\s*return \{status: "none", code: "hold"/);
  assert.match(body, /\n  if \(calm && !recheck\) holds = 0;\n/);
  // the only places the count is written: the gate (never in a look), the calm reset (never in a look), the lift's own
  // start, and where a card ends (empty frame)
  assert.equal((body.match(/\+\+holds/g) || []).length, 1);
  assert.equal((body.match(/holds = /g) || []).length, 2);   // 143: where a card ends is away() now – called there, one place
  assert.match(body, /\n    restEmpty = true;\n    away\(\);\n/);
  assert.equal((sc.match(/holds = 0;/g) || []).length - (body.match(/holds = 0;/g) || []).length, 2);   // away() and the change of game
  // „hold“ is returned in one place only
  assert.equal((body.match(/code: "hold"/g) || []).length, 1);
  // between the look's start (recheck set) and its block no other return can take a reading round away with „hold“
  assert.ok(body.indexOf("recheck = !!(") < body.indexOf("if (!calm && !recheck && ++holds < HOLD_MAX) {"));
});
