// V1 (lead 26.11.2026, P0 labs/scan-live/zeile-p0): the collector line's first place cut the line's first letter off in 42
// of 283 counted bench pictures („0151“ / „SH·EN“ for „R0151“ / „MSH·EN“) – the reader then tried the pairs above it (rules
// text, 1–4 runs) before the second place read the whole line. Now: a pair read WITH digits that is no line, and another
// place follows -> that place first; the first place's other pairs come after it. The promise: only the ORDER of the
// readings changes – every pair that was read before is still read when nothing reads as a line.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const oc = readFileSync(new URL("../recog/ocr.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const read = (() => { const i = oc.indexOf("export async function read("); assert.ok(i > 0); return oc.slice(i, oc.indexOf("\n}\n", i) + 2); })();

test("a pair with digits that is no line puts the place's other pairs off – only when another two-row place follows", () => {
  assert.match(read, /if \(more && \/\\d\|\[oO\]\{2\}\/\.test\(num\)\) \{ later\.push\(\[fs, fss, FOOT, place, pairs\.slice\(k \+ 1\)\]\); return; \}/);
  assert.match(read, /await readPairs\(fs, fss, FOOT, place, pairs, \(FOOT\.rows \?\? 2\) === 2 && FOOTS\.indexOf\(FOOT\) \+ 1 < FOOTS\.length\);/);
});

test("nothing is left unread: what was put off is read after the last place, in the order it was put off", () => {
  assert.match(read, /\n  if \(!ok\) for \(const l of later\) \{ await readPairs\(\.\.\.l, false\); if \(ok\) break; \}\n/);
  // … and those late pairs can't be put off again (more = false)
  assert.equal((read.match(/later\.push\(/g) || []).length, 1);
  assert.ok(read.indexOf("for (const FOOT of FOOTS) {") < read.indexOf("if (!ok) for (const l of later)"));
});

test("what a reading is and when it counts as the line is as before", () => {
  // the two runs of a pair, word for word as they were
  assert.match(read, /const num = await rec\(video, lineBox\(fs, rect, a, FOOT\.pad, FOOT\.strip\[0\], FOOT\.x1, textSpan\(fss, a\)\), "num" \+ place\);/);
  assert.match(read, /const set = b && \/\\d\|\[oO\]\{2\}\/\.test\(num\) \? await rec\(video, lineBox\(fs, rect, b, FOOT\.pad, FOOT\.strip\[0\], FOOT\.x1, textSpan\(fss, b\)\), "set" \+ place\) : "";/);
  assert.match(read, /ok = isLine\(num, set\);\n\s*if \(!out\.num \|\| ok\) \{ out\.num = num; out\.set = set; \}\n\s*if \(ok\) return;/);
  // the first line that reads ends everything
  assert.match(read, /await readPairs\([^\n]*\n\s*if \(ok\) break;\n  \}/);
  // the lowest pair first, as since T1
  assert.match(read, /if \(\(FOOT\.rows \?\? 2\) === 2\) pairs\.sort\(\(p, q\) => q\[q\.length - 1\]\[1\] - p\[p\.length - 1\]\[1\]\);/);
});

test("a game with one place (or one-row places) reads exactly as before: nothing is ever put off", () => {
  // more is false for the last place and for every one-row place – the loop then is the old loop
  const more = "(FOOT.rows ?? 2) === 2 && FOOTS.indexOf(FOOT) + 1 < FOOTS.length";
  assert.equal(read.split(more).length - 1, 1);
});
