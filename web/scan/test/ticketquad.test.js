// logic/ticketphoto.js quad/grow = the desktop's collection/ticket._quad/_grow (0.9.7.38: a camera picture of a trade
// ticket straightened by the code block's four corners). Fixture: tools/web_ticketquad_fixture.py – made-up code blocks
// held at an angle (x/y, 0–22 %, turned), the same outermost points on both sides. The corners may differ by a hair
// (OpenCV's fitLine vs. the re-weighted least squares here), the joined pieces must be the same points.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { quad, grow } from "../logic/ticketphoto.js";

const { cases } = JSON.parse(readFileSync(new URL("./ticketquad.fixture.json", import.meta.url), "utf-8"));

for (const c of cases.filter(c => c.kind === "quad")) test(`the four corners: ${c.name}`, () => {
  const q = quad(c.pts);
  if (!c.quad) return assert.equal(q, null);
  assert.ok(q, "a quadrilateral");
  c.quad.box.forEach(([x, y], i) => {
    const d = Math.hypot(q.box[i][0] - x, q.box[i][1] - y);
    assert.ok(d < 0.75, `corner ${i}: ${q.box[i].map(v => v.toFixed(1))} vs ${x.toFixed(1)},${y.toFixed(1)} (${d.toFixed(2)} px)`);
  });
  assert.ok(Math.abs(q.rw - c.quad.rw) < 0.5 && Math.abs(q.rh - c.quad.rh) < 0.5, `rw/rh ${q.rw}/${q.rh} vs ${c.quad.rw}/${c.quad.rh}`);
});

for (const c of cases.filter(c => c.kind === "grow")) test(`pieces join: ${c.name}`, () => {
  const comps = c.comps.map(pts => {
    let mx = 0, my = 0;
    for (const [x, y] of pts) { mx += x; my += y; }
    return { pts, mid: [mx / pts.length, my / pts.length] };
  });
  const got = grow(comps, comps[0]);
  assert.ok(c.grown.length > comps[0].pts.length, "the fixture's block really is in pieces");
  assert.deepEqual(got, c.grown);
});
