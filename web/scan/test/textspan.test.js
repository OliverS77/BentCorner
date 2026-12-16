// T2 (lead 23.11.2026): a row's box only as wide as its text – textSpan finds the first and last column with letter edges.
import { test } from "node:test";
import assert from "node:assert/strict";
import { _textSpan } from "../recog/ocr.js";

function picture(w, h, letters) {   // white, with black 2-px strokes at the given columns in rows 4..9
  const g = new Uint8Array(w * h).fill(230);
  for (const x0 of letters) for (let y = 4; y < 10; y++) for (let x = x0; x < x0 + 2; x++) g[y * w + x] = 20;
  return g;
}

test("text at the left of a wide strip: the span covers only the letters", () => {
  const w = 300, h = 14, g = picture(w, h, [20, 26, 32, 40, 48]);
  const [a, b] = _textSpan(g, w, h, [3, 11]);
  assert.ok(a >= 17 && a <= 20, `first ${a}`);
  assert.ok(b >= 48 && b <= 50, `last ${b}`);
});

test("an empty band: no span (the box stays as it was)", () => {
  const w = 300, h = 14, g = new Uint8Array(w * h).fill(200);
  assert.equal(_textSpan(g, w, h, [3, 11]), null);
});

test("a single stray edge doesn't count as text", () => {
  const w = 300, h = 14, g = picture(w, h, [30, 36]);
  g[12 * w + 250] = 0;   // one dark pixel below the band's letters, in the band
  const [, b] = _textSpan(g, w, h, [3, 13]);
  assert.ok(b < 100, `last ${b}`);
});

test("?ocrminw is no test hook: it stays in query() on bentcorner.app too (Oliver's phone test)", async () => {
  const { query } = await import("../logic/testhooks.js");
  assert.equal(query("?ocrminw=160&fakecam=x", false).get("ocrminw"), "160");
  assert.equal(query("?ocrminw=160&fakecam=x", false).get("fakecam"), null);
});
