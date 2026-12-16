// 0.9.11.139 H1 (Oliver over Gordon/lead, 26.11.2026): a card held in the hand took 6.2 s to count on the phone, a card
// laid down 3.3 s (labs/scan-live/zeitstrahl-135) – its first right reading did not count, the picture was not calm.
// H1a: name + collector line read count at once, calm or not. H1b: 4 restless frames instead of 8 before a round computes.
// The promises that must hold: only readings with BOTH lines read on the card skip the calm picture – never the line
// with the fingerprint, a line alone, a name alone, a question; the flow itself is measured on the benches (labs/scan-live/h1).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sc = readFileSync(new URL("../recog/scanner.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const fn = name => { const i = sc.indexOf(`function ${name}(`); assert.ok(i > 0, name); return sc.slice(i, sc.indexOf("\n}\n", i) + 2); };
const body = fn("scanOnce");

// the switch as scanner.js builds it, with a page of our own
const holdMax = search => {
  const src = sc.slice(sc.indexOf("const HOLD_DEFAULT = "), sc.indexOf("// H1a: the readings in which"));
  const query = () => new URLSearchParams(search);
  return new Function("query", "globalThis", `${src}; return HOLD_MAX;`)(query, search == null ? {} : {location: {}});
};

test("H1b: a restless picture is computed after 4 frames, not 8", () => {
  assert.equal(holdMax(""), 4);
  assert.equal(holdMax(null), 4);   // no page (tests, a worker)
  // the three places that wait for it all use the one constant
  assert.match(body, /\n  if \(!calm && !recheck && \+\+holds < HOLD_MAX\) \{/);
  assert.match(body, /if \(still\(video0, boxOf\(quad\)\) \|\| \+\+faceHold >= HOLD_MAX\) \{/);
  assert.match(body, /history = \[cards\[res\.row\]\[0\]\]; holds = HOLD_MAX;/);
});

test("?holdmax only measures: whole numbers 1–20, everything else is the default", () => {
  assert.equal(holdMax("?holdmax=8"), 8);    // as before H1b
  assert.equal(holdMax("?holdmax=1"), 1);    // the hard test
  assert.equal(holdMax("?holdmax=20"), 20);
  for (const bad of ["?holdmax=0", "?holdmax=21", "?holdmax=-1", "?holdmax=2.5", "?holdmax=x", "?holdmax="]) assert.equal(holdMax(bad), 4, bad);
});

test("H1a: only a reading with the name AND the collector line read skips the calm picture", () => {
  // 141: with the set rest (setrest.test.js) – the name, the whole number and the set code but for its first character
  assert.match(sc, /\nconst HOW_REST = "name \+ collector line \(set rest\)";\nconst READ_BOTH = new Set\(\["name \+ collector line", "collector line \+ name rest", HOW_REST\]\);\n/);
  assert.match(body, /\n  const both = res\.status === "ok" && res\.exact && !res\.alone && READ_BOTH\.has\(res\.how\);\n/);
  // the rule: the old three ways unchanged, „both“ beside them
  assert.match(body, /\n  const agreed = key && \(\(\(res\.exact && !res\.alone\) \|\| named\) && calm\n\s+\|\| both\n\s+\|\| \(history\.length === AGREE && history\.every\(h => h === key\)\) \|\| again\);\n/);
});

test("H1a: the readings that still wait – the fingerprint's, the line alone, the name with its set, a question", () => {
  // every way a result is called exact, and which of them is in READ_BOTH
  const hows = [...body.matchAll(/exact\([^,]+, (?:1|sim), ([^)]+)\)/g)].map(m => m[1]);
  assert.deepEqual(hows, ['line.rest ? HOW_REST : "name + collector line"', '"name + set"', 'fits ? "collector line + name rest" : "collector line alone"', '"collector line + fingerprint"']);
  // „name + set“ and „collector line alone“ are marked alone – both needs !res.alone
  assert.match(body, /res = \{\.\.\.exact\(row, 1, "name \+ set"\), alone: true\};/);
  assert.match(body, /res = \{\.\.\.exact\(row, 1, fits \? "collector line \+ name rest" : "collector line alone"\), alone: !fits\};/);
  // a question (status „ask“) never is „both“: res.status === "ok" comes first
  assert.ok(body.indexOf('const both = res.status === "ok"') > 0);
});

test("H1a changes when a card counts, not what counts twice: the guards after „agreed“ stay", () => {
  const i = body.indexOf("const agreed = ");
  const after = body.slice(i);
  for (const guard of ['if (!agreed) return {status: "none", code: "looking", how: "looking …", ms};',
    'if (counted) return {status: "none", code: "counted"',
    'if (res.status === "ok" && moved && cards[res.row][0] === lastId) {']) assert.ok(after.includes(guard), guard);
  // the look under „counted“ (136) ends before the rule: it never counts
  assert.ok(body.indexOf("  if (recheck) {\n") < i);
});
