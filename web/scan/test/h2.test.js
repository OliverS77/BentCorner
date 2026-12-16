// 0.9.11.140 H2 (lead 26.11.2026, Gordon's phone run on 139): swapping cards in the hand gained nothing from H1 – the
// look under „counted“ (136) read the new card's name, number and set and ended with „looking“; the card counted one
// whole round later (1.6–4.5 s). Now the look itself counts when it read the name AND the collector line of a card with
// ANOTHER NAME than the counted one. The promises: the same four conditions as planned, the old way to count untouched
// (the look falls through into it), another print of the same name still waits for the second reading.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sc = readFileSync(new URL("../recog/scanner.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const fn = name => { const i = sc.indexOf(`function ${name}(`); assert.ok(i > 0, name); return sc.slice(i, sc.indexOf("\n}\n", i) + 2); };
const body = fn("scanOnce");
const look = body.slice(body.indexOf("\n  if (recheck) {\n    recheckArm();"), body.indexOf("\n  // P9: on a phone, while a line-alone reading waits"));

// the switch as scanner.js builds it, with a page of our own
const recount = search => {
  const i = sc.indexOf("const RECOUNT = ");
  const src = sc.slice(i, sc.indexOf("})();\n", i) + 6);
  const query = () => new URLSearchParams(search);
  return new Function("query", "globalThis", `${src}; return RECOUNT;`)(query, search == null ? {} : {location: {}});
};

test("?recount=0 only measures: everything else counts in the look", () => {
  assert.equal(recount(""), true);
  assert.equal(recount(null), true);   // no page (tests, a worker)
  assert.equal(recount("?recount=0"), false);
  for (const other of ["?recount=1", "?recount=", "?recount=x", "?recheck=0"]) assert.equal(recount(other), true, other);
});

test("H2: the look counts only name + collector line of a card with another name", () => {
  assert.ok(look.length > 400, "the look under „counted“");
  // inside „the lines read another card“ (another id than the counted one) …
  assert.match(look, /\n    if \(res && res\.status === "ok" && lastId != null && cards\[res\.row\]\[0\] !== lastId\) \{\n/);
  // … the conditions, all of them
  assert.match(look, /\n      recount = RECOUNT && !!game\.counts && !!res\.exact && !res\.alone && READ_BOTH\.has\(res\.how\)\n\s+&& lastName != null && cards\[res\.row\]\[1\] !== lastName;\n/);
  // everything else ends as before: „looking“ (another card, not sure enough) or „counted“ (the same card, nothing clear)
  assert.match(look, /\n      if \(!recount\) return \{status: "none", code: "looking", how: "looking … \(the lines read another card than the counted one\)", ms: performance\.now\(\) - t0, recheck: 2\};\n/);
  assert.match(look, /\n    if \(!recount\) \{\n      recheckStep\+\+;\n      return \{status: "none", code: "counted", how: "already counted – take the card away for the next one", ms: performance\.now\(\) - t0, recheck: 1\};\n    \}\n/);
  // no other way out of the look, and none that counts by itself
  assert.equal([...look.matchAll(/\breturn\b/g)].length, 2);
  assert.ok(!/status: "ok"/.test(look.replace('res.status === "ok"', "")));
});

test("H2: the counted card's name is kept with its id and dropped with it", () => {
  assert.match(sc, /\nlet lastId = null, lastName = null, history = \[\], counted = false;\n/);
  // every place that sets lastId sets lastName beside it
  const ids = [...sc.matchAll(/\blastId = [^;]+;/g)].map(m => m.index);
  for (const i of ids) assert.match(sc.slice(i, i + 80), /^lastId = (?:null, lastName = null,|[^;]+; lastName = )/, sc.slice(i, i + 60));
  assert.equal(ids.length, 6);   // the declaration, a new game, the empty frame, a count, confirm, forget
  assert.match(body, /\n    counted = true; lastId = cards\[res\.row\]\[0\]; lastName = cards\[res\.row\]\[1\];\n/);
  assert.match(fn("confirm"), /lastId = e\?\.id \|\| null; lastName = e\?\.name \|\| null;/);
});

test("H2 counts by the old way: the look falls through, the rule and its guards are the ones of 139", () => {
  const i = body.indexOf("\n  if (recheck) {\n    recheckArm();"), j = body.indexOf("const agreed = ");
  assert.ok(i > 0 && j > i);
  // between the look and „agreed“ nothing counts a result that came from the lines: no return with status „ok“
  assert.ok(!/return \{status: "ok"/.test(body.slice(i, j)));
  const after = body.slice(j);
  for (const guard of ['if (!agreed) return {status: "none", code: "looking", how: "looking …", ms};',
    'if (counted) return {status: "none", code: "counted"',
    'if (res.status === "ok" && moved && cards[res.row][0] === lastId) {',
    "|| id && askedKey && askedKey.split(\"|\").includes(id))) {"]) assert.ok(after.includes(guard), guard);
  // one place counts, and it marks a count made by the look (BC_ROUND.recheck 3)
  assert.equal([...body.matchAll(/return \{status: "ok"/g)].length, 1);
  assert.match(after, /, ms, \.\.\.\(recount \? \{recheck: 3\} : \{\}\)\};\n/);
  // 136 unchanged: what the look read is still the first of two readings for everything that doesn't count at once
  assert.match(look, /history = \[cards\[res\.row\]\[0\]\]; holds = HOLD_MAX;/);
});
