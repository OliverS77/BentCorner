// recog/quad.js growBottom (Oliver's video 21.11.2026, Web 0.9.11.107): a card in the hand, its dark border against a
// dark palm – the outline stopped on a light box inside the card (type line, text box) and the collector line lay
// outside. The bottom moves out to the card's edge: inside bright, the border dark, beyond bright again. Not over a dark
// table, not when the outline already is the card's own edge.
import { test } from "node:test";
import assert from "node:assert/strict";
import { growBottom, edges } from "../recog/quad.js";

const W = 200, H = 240;
// background bg; the card [40, 30]–[140, 166] with a dark border; inside it a light box [48, 38]–[132, 154]; under the box
// the collector line (light dots in the border)
function picture(bg) {
  const g = new Float32Array(W * H).fill(bg);
  const fill = (x0, y0, x1, y1, v) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) g[y * W + x] = v; };
  fill(40, 30, 140, 166, 25);
  fill(48, 38, 132, 154, 200);
  for (let x = 50; x < 90; x += 4) fill(x, 158, x + 2, 161, 150);
  return g;
}
const BOX = [[48, 38], [132, 38], [132, 154], [48, 154]];
const near = (a, b, tol = 2.1) => Math.abs(a - b) <= tol;

test("the outline on the light box inside: the bottom moves out to the card's edge (the collector line inside)", () => {
  const g = picture(165), { mask } = edges(g, W, H);
  const q = growBottom(g, W, H, BOX, mask);
  assert.ok(near(q[2][1], 166) && near(q[3][1], 166), JSON.stringify(q));
  assert.deepEqual(q.slice(0, 2), BOX.slice(0, 2), "the top stays");
});

test("a dark table behind the card: nothing moves (the band and beyond alike)", () => {
  const g = picture(22), { mask } = edges(g, W, H);
  assert.deepEqual(growBottom(g, W, H, BOX, mask), BOX);
});

test("the outline is the card's own edge already (dark right inside): nothing moves", () => {
  const g = picture(165), { mask } = edges(g, W, H);
  const CARD = [[40, 30], [140, 30], [140, 166], [40, 166]];
  assert.deepEqual(growBottom(g, W, H, CARD, mask), CARD);
});
