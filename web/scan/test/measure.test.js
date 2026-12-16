// 0.9.11.128: measuring switches only – ?reread=1 (a phone reads the lines once more before the fingerprint), ?cam=720,
// ?fps=15. Without a switch the page and the scanner go exactly the way of 0.9.11.127; the debug display names the
// switches in effect. Measured: labs/scan-live/mess3a/r2 (with) and r3 (without: every bank as 127).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = f => readFileSync(new URL(f, import.meta.url), "utf8");
const sc = src("../recog/scanner.js"), app = src("../app.js");

test("reading again is off by default: the round goes on to the fingerprint as in 127", () => {
  // the one place it acts: only when the switch gives a count above the rounds already read again (0 < 0 is never true)
  assert.match(sc, /if \(!res && phone && reread < Math\.min\(REREAD_MAX, qms\("reread", REREAD_N\)\) && hasFp\(game\)\) \{\s*reread\+\+;\s*return \{status: "none", code: "reading"/);
  assert.match(sc, /const REREAD_N = 0, REREAD_MAX = 2;/);   // ?reread=5000 reads again twice at most
  assert.equal((sc.match(/reread < /g) || []).length, 1);
  assert.equal((sc.match(/reread\+\+/g) || []).length, 1);
});

test("a switch counts only when it stands in the address with a number – else the default", () => {
  const i = sc.indexOf("const qms = (k, d) =>"), line = sc.slice(i, sc.indexOf("\n", i));
  assert.ok(i > 0);
  const qms = new Function("globalThis", "query", `${line}; return qms;`);
  const q = s => () => new URLSearchParams(s);
  assert.equal(qms({ location: {} }, q(""))("reread", 0), 0);            // no switch: off
  assert.equal(qms({ location: {} }, q("?reread=1"))("reread", 0), 1);   // the switch
  assert.equal(qms({ location: {} }, q("?reread=x"))("reread", 0), 0);   // not a number: off
  assert.equal(qms({ location: {} }, q("?reread=-1"))("reread", 0), 0);
  assert.equal(qms({}, q("?reread=1"))("reread", 0), 0);                 // no page (tests, a worker): the default
});

test("reading again is forgotten with the card, never inside a card's own rounds", () => {
  assert.equal((sc.match(/reread = 0/g) || []).length, 8);   // the declaration + 7 places a card ends (136: lifted by the lines)
  assert.doesNotMatch(sc, /if \(res\.alone && !again\) \{[^}]*reread = 0/);
});

test("the camera is asked as before unless a switch says otherwise", () => {
  assert.match(app, /const cam720 = Q\.get\("cam"\) === "720", camFps = \[10, 15, 24\]\.includes\(Number\(Q\.get\("fps"\)\)\) \? Number\(Q\.get\("fps"\)\) : 0;/);
  assert.match(app, /width: \{ ideal: cam720 \? 1280 : 1920 \}, height: \{ ideal: cam720 \? 720 : 1080 \},\s*\.\.\.\(camFps \? \{ frameRate: \{ ideal: camFps, max: camFps \} \} : \{\}\) \},/);
  // a switch drops the second try (its applyConstraints would replace the frame rate asked for)
  assert.match(app, /if \(!Q\.has\("fakecam"\) && !cam720 && !camFps\) \{\s*const tried = await CamRes\.raise\(track\);/);
});

test("the debug display and its copied text name the switches in effect", () => {
  assert.match(app, /const MEASURE = \["reread", "cam", "fps", "rest", "ocrmaxw", "ocrminw", "nofp", "onegrab"\];/);
  assert.match(app, /measureLine\(\) \? `\? \$\{measureLine\(\)\}` : ""\]\.filter\(Boolean\);/);
  assert.match(app, /`measuring switches: \$\{measureLine\(\) \|\| "none"\}`,/);
});

test("the switches are no test hooks: they work on bentcorner.app", async () => {
  const { HOOKS } = await import("../logic/testhooks.js");
  for (const k of ["reread", "cam", "fps", "rest", "nofp", "onegrab"]) assert.ok(!HOOKS.includes(k), k);
});
