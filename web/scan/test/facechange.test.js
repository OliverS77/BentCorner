// 0.9.11.124 (Oliver 24.11.2026, Chrome Android): a card swapped for another at the same spot, the picture never empty, stayed
// on "counted" for ~35 s. While counted, the card's face (a small grey thumbnail, zero mean) is compared with the counted
// one's; faceCorr says how alike they are. The scanner's flow itself is checked on the sequences (labs/scan-live/wechsel).
import { test } from "node:test";
import assert from "node:assert/strict";
import { faceCorr } from "../recog/scanner.js";

const face = f => { const a = Float32Array.from({ length: 16 * 22 }, (_, i) => f(i)); const m = a.reduce((s, v) => s + v, 0) / a.length; return a.map(v => v - m); };
const art = face(i => (i * 37) % 101), other = face(i => (i * 53 + 17) % 89);

test("the same face is alike (1), also brighter or with more contrast (glare spread evenly)", () => {
  assert.ok(Math.abs(faceCorr(art, art) - 1) < 1e-6);
  assert.ok(faceCorr(art, art.map(v => v * 1.8)) > 0.999);
});

test("another card's face is unlike – below the switch (0.15)", () => {
  assert.ok(faceCorr(art, other) < 0.15, String(faceCorr(art, other)));
});

test("a flat face (nothing to see, a covered card) counts as unlike, never as the same", () => {
  assert.equal(faceCorr(art, new Float32Array(art.length)), 0);
  assert.equal(faceCorr(new Float32Array(art.length), new Float32Array(art.length)), 0);
});
