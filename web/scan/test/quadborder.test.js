// recog/quad.js borderOut (Oliver 20.11.2026): a black-bordered card in the hand – the outline found was the coloured
// frame inside the border. Each side looks outward: a dark band, then the card's real edge (up to a bright
// background, down to a darker one) – the outline moves out to it. No band: nothing moves.
import { test } from "node:test";
import assert from "node:assert/strict";
import { borderOut } from "../recog/quad.js";

const W = 200, H = 240;
// background bg, the card's outer edge [40, 40]–[140, 180] (100 × 140, 63:88-ish) in `border`, its frame 6 px in: frame
function picture(bg, border, frame) {
  const g = new Float32Array(W * H).fill(bg);
  const fill = (x0, y0, x1, y1, v) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) g[y * W + x] = v; };
  if (border != null) fill(40, 40, 140, 180, border);
  fill(46, 46, 134, 174, frame);
  return g;
}
const INNER = [[46, 46], [134, 46], [134, 174], [46, 174]];
const near = (q, want, tol = 1.6) => q.every((p, i) => Math.abs(p[0] - want[i][0]) <= tol && Math.abs(p[1] - want[i][1]) <= tol);
const OUTER = [[40, 40], [140, 40], [140, 180], [40, 180]];

test("black border, bright hand behind: the outline moves out to the card's edge", () => {
  const q = borderOut(picture(160, 30, 170), W, H, INNER);
  assert.ok(near(q, OUTER), JSON.stringify(q));
});

test("black border, darker room behind (the edge steps down): out to the card's edge too", () => {
  const q = borderOut(picture(5, 45, 170), W, H, INNER);
  assert.ok(near(q, OUTER), JSON.stringify(q));
});

test("browser downscale: the frame's edge blurred into the band, letters in the bottom border – out to the card's edge", () => {
  const g = picture(160, 30, 170);
  const ring = (k, v) => {   // the ring k px outside the frame
    for (let x = 46 - k; x < 134 + k; x++) { g[(46 - k) * W + x] = v; g[(173 + k) * W + x] = v; }
    for (let y = 46 - k; y < 174 + k; y++) { g[y * W + 46 - k] = v; g[y * W + 133 + k] = v; }
  };
  ring(1, 110); ring(2, 75); ring(3, 55);   // the blur reaches 3 px into the 6 px border
  for (let x = 52; x < 128; x += 9) for (let y = 175; y < 178; y++) for (let dx = 0; dx < 3; dx++) g[y * W + x + dx] = 150;
  assert.ok(near(borderOut(g, W, H, INNER), OUTER, 2.1), JSON.stringify(borderOut(g, W, H, INNER)));
});

test("no border (the outline is the card on a dark table): nothing moves", () => {
  const q = borderOut(picture(20, null, 170), W, H, INNER);
  assert.deepEqual(q, INNER);
});

test("a dark band on one side only (a shadow): nothing moves", () => {
  const g = picture(160, null, 170);
  for (let y = 46; y < 174; y++) for (let x = 36; x < 46; x++) g[y * W + x] = 30;   // left only
  assert.deepEqual(borderOut(g, W, H, INNER), INNER);
});
