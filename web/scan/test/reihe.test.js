// 0.9.11.142 (lead 27.11.2026, „rules text instead of the collector line“; Gordon's phone pictures of 26.11.,
// labs/scan-live/kasten): a black-bordered card on a dark mat – the outline ends at the text box and the card's black
// foot with the collector line lies under it. The line is still in its strip, but its two rows stand as ONE band taller
// than a row may be: thrown away, never read, and the rules text above it read as „pairs“. Now that band is kept while
// the rows are searched and – only with the name read and no line read at any place – split at its thinnest row and read
// as the pair it is. The promises: nothing more is searched, nothing more is read in a round that reads its line as
// before, the split's reading counts by the unchanged rules, and a band too small to hold two readable rows is left alone.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as Ocr from "../recog/ocr.js";

const oc = readFileSync(new URL("../recog/ocr.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const read = oc.slice(oc.indexOf("export async function read("));

// a strip w wide: rows of „letters“ (a grey step every 4 pixels) in the given row ranges, flat elsewhere
function stripOf(w, h, rows, weak = []) {
  const g = new Uint8Array(w * h).fill(30);
  for (const [a, b, every = 4] of [...rows, ...weak]) for (let y = a; y < b; y++) for (let x = 0; x < w; x += every) g[y * w + x] = 230;
  return g;
}

test("the thinnest row: where two rows grown into one band part", () => {
  const w = 120;
  // rows 10–21 and 25–36 with three thin rows of smudge between them: one band 10–36, its thinnest rows 22–24
  const g = stripOf(w, 50, [[10, 22], [25, 36]], [[22, 25, 40]]);
  const bands = Ocr._bands(g, w, 50, 0.04, 1);
  assert.equal(bands.length, 1, "one band – the smudge keeps the two rows together");
  assert.ok(bands[0][0] <= 10 && bands[0][1] >= 36);
  const cut = Ocr._thinnest(g, w, bands[0][0], bands[0][1], 1);
  assert.ok(cut >= 22 && cut <= 24, `cut ${cut}`);
  // only the middle of the band is looked at (30–70 %): an empty row at its rim is no parting
  const rim = stripOf(w, 50, [[12, 36]]);
  const c2 = Ocr._thinnest(rim, w, 10, 36, 1);
  assert.ok(c2 >= Math.round(10 + 26 * 0.3) && c2 <= Math.round(10 + 26 * 0.7), `cut ${c2}`);
  // several rows equally thin: the first
  const gap = stripOf(w, 50, [[10, 20], [26, 36]]);
  assert.equal(Ocr._thinnest(gap, w, 10, 36, 1), 20);
});

test("which band is kept: two-row places only, taller than a row, at most THICK_MAX rows, under the foot, tall enough to read, on a card tall enough", () => {
  assert.match(oc, /\nconst THICK_MAX = 2\.6, THICK_FROM = 0\.97, THICK_PX = 16, THICK_CARD = 400;\n/);
  assert.match(read, /\n      const all = bands\(st, FOOT\.thr, s\), fb = all\.filter\(b => fits\(FOOT, b\)\);\n      if \(\(FOOT\.rows \?\? 2\) === 2\) for \(const b of all\) \{[^\n]*\n        const hh = b\[1\] - b\[0\];\n        if \(rect\.h >= THICK_CARD && hh > FOOT\.max \* ch && hh <= THICK_MAX \* FOOT\.max \* ch && hh \/ fs\.s >= THICK_PX\n            && \(fs\.sy \+ b\[0\] \/ fs\.s - rect\.y\) \/ rect\.h >= THICK_FROM && !thick\.some\(t => t\.FOOT === FOOT\)\) thick\.push\(\{fs, fss, FOOT, b, st, s\}\);\n      \}\n/);
  // nothing more is searched: bands() runs once per pass as before (the name's, the line's, and the test hook)
  assert.equal((oc.match(/\bbands\(/g) || []).length, 4);
  assert.equal((read.match(/\bstrip\(video, rect, /g) || []).length, 2, "no strip is cut a second time");
});

test("when it is read: last, only without a line, only with the name – and it counts by the same rules", () => {
  const i = read.indexOf("  if (!ok) for (const l of later)"), j = read.indexOf("  if (!ok && thick.length && out.name && isName(out.name))");
  assert.ok(i > 0 && j > i, "after every place and every pair put off");
  const part = read.slice(j, read.indexOf("  st.lineMs = ", j));
  assert.match(part, /const cut = thinnest\(bst, t, e, s\);/);
  assert.match(part, /const place = \(FOOTS\.indexOf\(FOOT\) \? "@2" : ""\) \+ "\/2", a = \[t, cut\], b = \[cut \+ 1, e\];/);
  // the set row only behind a number row with a digit, as everywhere
  assert.match(part, /const set = \/\\d\|\[oO\]\{2\}\/\.test\(num\) \? await rec\(/);
  assert.match(part, /ok = isLine\(num, set\);\n    if \(ok\) \{ out\.num = num; out\.set = set; break; \}/);
  // what was read before stays when the split reads no line (out.num / out.set untouched)
  assert.equal((part.match(/out\.num = /g) || []).length, 1);
  // one band per place at most: two readings (number, set) per place, four in all
  assert.equal((part.match(/await rec\(/g) || []).length, 2);
});
