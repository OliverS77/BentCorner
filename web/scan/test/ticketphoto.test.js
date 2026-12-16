// logic/ticketphoto.js – a trade ticket from a camera picture (the desktop's ticket.decode_photo, WEB-LUECKEN 79).
// The fixture is a real ticket drawn by the desktop (labs/ticket-synth/make_fixture.py, made-up names); the test lays it
// into a 1280×720 camera frame the way a phone screen in front of a camera looks: straight, turned, smaller, upside
// down, darker with noise, held at an angle (one side nearer, both axes) – each must give the same ticket, an empty
// frame none. The comparison with the desktop on spoiled "photos" (blur, glare, JPEG …) runs in labs/ticket-synth
// (run_web.mjs against eval_desk.py: 03.11. desktop 46, web 45 of 63, 44 both, 0 wrong).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { decodePhoto, otsu, hull, minAreaRect, order } from "../logic/ticketphoto.js";
import { homography } from "../recog/quad.js";

const fx = JSON.parse(readFileSync(new URL("./ticketphoto.fixture.json", import.meta.url), "utf-8"));
const src = { width: fx.w, height: fx.h, data: new Uint8Array(inflateSync(Buffer.from(fx.gray, "base64"))) };

// the ticket's corners -> where they land in the frame; background grey, brightness ×gain, fixed noise
function frame(dst, { W = 1280, H = 720, bg = 40, gain = 1, noise = 0 } = {}) {
  const M = homography(dst, [[0, 0], [src.width, 0], [src.width, src.height], [0, src.height]]);   // frame -> ticket
  const out = new Uint8Array(W * H);
  let seed = 7;
  const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) - 0.5;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = M[6] * x + M[7] * y + M[8], sx = (M[0] * x + M[1] * y + M[2]) / d, sy = (M[3] * x + M[4] * y + M[5]) / d;
    let v = bg;
    if (sx >= 0 && sy >= 0 && sx < src.width - 1 && sy < src.height - 1) {
      const x0 = Math.floor(sx), y0 = Math.floor(sy), fx_ = sx - x0, fy = sy - y0, g = src.data, w = src.width;
      v = (g[y0 * w + x0] * (1 - fx_) + g[y0 * w + x0 + 1] * fx_) * (1 - fy) + (g[(y0 + 1) * w + x0] * (1 - fx_) + g[(y0 + 1) * w + x0 + 1] * fx_) * fy;
    }
    out[y * W + x] = Math.max(0, Math.min(255, Math.round(v * gain + noise * rand())));
  }
  return { width: W, height: H, data: out };
}
const box = (cx, cy, w, h, deg = 0) => {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
};
const W2 = 900, H2 = W2 * fx.h / fx.w;   // the ticket as wide as a phone held at ~70 % of the frame
// held at an angle: one side farther away by pct % – "x": the right edge shorter, "y": the bottom edge (as the desktop's
// tests/test_ticket_photo.py and labs/ticket-synth)
const tilted = (axis, pct, deg = 0) => {
  const f = pct / 100, d = [[-W2 / 2, -H2 / 2], [W2 / 2, -H2 / 2], [W2 / 2, H2 / 2], [-W2 / 2, H2 / 2]];
  if (axis === "x") { d[1][0] -= f * W2 * 0.3; d[1][1] += f * H2 / 2; d[2][0] -= f * W2 * 0.3; d[2][1] -= f * H2 / 2; }
  else { d[2][0] -= f * W2 / 2; d[2][1] -= f * H2 * 0.3; d[3][0] += f * W2 / 2; d[3][1] -= f * H2 * 0.3; }
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return d.map(([x, y]) => [640 + x * c - y * s, 360 + x * s + y * c]);
};

test("a screenshot (the whole picture is the ticket) reads as it is", async () => {
  assert.equal((await decodePhoto(src))?.id, fx.id);
});

for (const [name, dst, opts] of [
  ["straight, in the middle", box(640, 360, W2, H2), {}],
  ["turned 7°", box(640, 360, W2, H2, 7), {}],
  ["smaller, farther away", box(560, 330, W2 * 0.6, H2 * 0.6, 3), {}],
  ["upside down", box(640, 360, W2, H2, 180), {}],
  ["darker, with noise", box(620, 380, W2 * 0.85, H2 * 0.85, -4), { gain: 0.5, noise: 18 }],
  // held at an angle: straightened by the code block's four corners (desktop 0.9.7.38; before, 8 px were too many)
  ...["x", "y"].flatMap(axis => [6, 10, 15].flatMap(pct => [0, -4].map(deg =>
    [`held at an angle (${axis}, ${pct} %, ${deg}°)`, tilted(axis, pct, deg), {}]))),
]) test(`camera frame: ${name}`, async () => {
  const t = await decodePhoto(frame(dst, opts));
  assert.ok(t, "read");
  assert.equal(t.id, fx.id);
});

test("an empty frame gives no ticket", async () => {
  assert.equal(await decodePhoto({ width: 640, height: 360, data: new Uint8Array(640 * 360).fill(60) }), null);
});

test("the pieces: Otsu splits two levels, the rotated rectangle of a tilted bar, the corner order", () => {
  assert.ok((t => t >= 20 && t < 200)(otsu(Uint8Array.from([...Array(100).fill(20), ...Array(100).fill(200)]))));
  const pts = [];
  const a = 10 * Math.PI / 180;
  for (let x = -50; x <= 50; x += 5) for (let y = -10; y <= 10; y += 5) pts.push([100 + x * Math.cos(a) - y * Math.sin(a), 100 + x * Math.sin(a) + y * Math.cos(a)]);
  const r = minAreaRect(hull(pts));
  assert.ok(Math.abs(Math.max(r.rw, r.rh) - 100) < 1 && Math.abs(Math.min(r.rw, r.rh) - 20) < 1);
  assert.deepEqual(order([[10, 0], [0, 0], [0, 10], [10, 10]]), [[0, 0], [10, 0], [10, 10], [0, 10]]);
});
