// Magic web hotfix (lead 20.11.2026): the row search also on the strip stretched to its own contrast (a soft, dim phone
// picture: Oliver's Roxxon Brutes showed no row), and the fingerprint's load given up after FP_STALL without progress
// (a hung load kept the card at "Fingerprint" for ever) – said in the log, no second load beside the hung one.
import { test } from "node:test";
import assert from "node:assert/strict";
import { stretch, _bands } from "../recog/ocr.js";
import * as R from "../recog/scanner.js";

// a strip 200 × 40 with "letters" (alternating columns) in rows 15–24, the letters only `amp` grey levels apart
function strip(amp, bg = 90) {
  const w = 200, h = 40, g = new Uint8Array(w * h).fill(bg);
  for (let y = 15; y < 25; y++) for (let x = 10; x < 190; x++) if ((x >> 1) % 2) g[y * w + x] = bg + amp;
  return { g, w, h };
}

test("stretch: a dim strip's letters stand out again – the row is found only after it", () => {
  const st = strip(20);   // under GRAD (35): no row in the picture as it is
  assert.deepEqual(_bands(st.g, st.w, st.h, 0.05, 1), []);
  const s = stretch(st);
  assert.ok(s && s.w === st.w && s.h === st.h);
  const b = _bands(s.g, s.w, s.h, 0.05, 1);
  assert.equal(b.length, 1);
  assert.ok(b[0][0] >= 13 && b[0][1] <= 27, `row ${b[0]}`);
});

test("stretch: a flat strip (no text) gives nothing to search; a sharp one keeps its row", () => {
  assert.equal(stretch({ g: new Uint8Array(400).fill(120), w: 20, h: 20 }), null);
  const st = strip(120);
  assert.equal(_bands(st.g, st.w, st.h, 0.05, 1).length, 1);
  const s = stretch(st);
  assert.equal(_bands(s.g, s.w, s.h, 0.05, 1).length, 1);
});

const sleep = ms => new Promise(r => setTimeout(r, ms));

test("fingerprint load without progress: given up, the step in the log, no second load beside the hung one", async () => {
  let calls = 0, release = null;
  const t = R._fpTest(step => { calls++; step("session"); return new Promise(ok => { release = ok; }); }, 120);
  assert.equal(t.start(), false);
  await t.done();
  assert.deepEqual(t.state(), { loading: false, stuck: true, gaveUp: true, step: "session" });
  assert.equal(R.fpGivenUp(), true);
  t.retryNow();
  t.start();
  assert.equal(calls, 1, "no second load while the first one hangs");
  release();
  await sleep(10);
  assert.equal(t.state().stuck, false, "the hung one ended: a new try may start later");
  t.retryNow();
  t.start();
  assert.equal(calls, 2);
  release();
  await t.done();
});

test("fingerprint load with progress: not given up while it moves", async () => {
  const t = R._fpTest(async step => { for (let i = 0; i < 6; i++) { step("download"); await sleep(50); } }, 120);
  t.start();
  await t.done();
  assert.equal(t.state().gaveUp, false);   // 300 ms in all, never 120 ms without a sign of life
});
