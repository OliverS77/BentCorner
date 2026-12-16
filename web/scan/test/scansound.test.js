// logic/scansound.js against the desktop's scanner/scansound.py: the same choice of sound and the same tones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { kindFor, render, NOTES, RARE_EUR } from "../logic/scansound.js";

test("only the highest sound: rare from 50 € > hit from the threshold > tick", () => {
  assert.equal(kindFor(null, 0.5), "tick");
  assert.equal(kindFor(0.49, 0.5), "tick");
  assert.equal(kindFor(0.5, 0.5), "hit");
  assert.equal(kindFor(12, 20), "tick");
  assert.equal(kindFor(RARE_EUR, 100), "rare", "rare doesn't depend on the threshold");
  assert.equal(kindFor(3, null), "tick");
});

// samples of the desktop's _render (16 bit): length, then the samples at 10, 500, 2000 and the middle
const DESKTOP = { tick: [8643, 502, -6131, 331, -48], hit: [40351, 439, -4297, -6175, -139], rare: [101209, 415, -7034, 1035, -101],
                  wish: [134505, 266, -7529, 5832, 274] };   // 0.9.9 (qtquick 27ed66b5)

test("the tones: the very samples of the desktop's _render", () => {
  for (const [kind, notes] of Object.entries(NOTES)) {
    const buf = render(notes, 44100), q = i => Math.trunc(buf[i] * 32767);
    assert.deepEqual([buf.length, q(10), q(500), q(2000), q(Math.trunc(buf.length / 2))], DESKTOP[kind], kind);
  }
});
