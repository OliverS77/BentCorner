// logic/sphere.js – the sphere reader against sphere.py variant A (labs/webapp/stripcode/make_sphere_vectors.py ->
// sphere.fixture.json): geometry, marks, perspective, the score on real frames, cells, classifying, decode,
// candidates and fit_video exactly (to rounding: numpy sums pairwise and uses its own sin/cos); finding the sphere and
// the roll go another way (no OpenCV) – those with tolerances.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import * as S from "../logic/sphere.js";

const V = JSON.parse(readFileSync(new URL("./sphere.fixture.json", import.meta.url), "utf-8"));
const nan = x => (x === null ? NaN : x);
const close = (a, b, tol, what) => {
  a = nan(a); b = nan(b);
  if (a !== a || b !== b) return assert.ok(a !== a && b !== b, `${what}: ${a} vs ${b}`);
  assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${what}: ${a} vs ${b}`);
};
const allClose = (a, b, tol, what) => {
  assert.equal(a.length, b.length, `${what}: length`);
  for (let i = 0; i < b.length; i++) close(a[i], b[i], tol, `${what}[${i}]`);
};
const G = j => ({ cx: j.cx, cy: j.cy, A: j.A, pose: j.pose || null });
const frames = V.video.frames.map(fr => ({
  g: new Uint8Array(inflateSync(Buffer.from(fr.zlib_b64, "base64"))), w: fr.w, h: fr.h, t: fr.t,
}));

test("variant A and the band's constants are Python's", () => {
  assert.equal(V.variant, "A");
  assert.equal(S.SAMPLE, V.sample);
  assert.equal(S.CAND_MAX, V.cand_max);
  assert.equal(S.CAND_STEP, V.cand_step);
  for (const k of ["N", "TURNS", "TH0", "TH1", "TILT", "V_DATA", "V_FEED", "EDGE", "OUTLINE"])
    assert.equal(S[k], V.const[k === "N" ? k : k.toLowerCase()], k);
  close(S.LENGTH, V.const.length, 1e-12, "length");
  close(S.PITCH, V.const.pitch, 1e-12, "pitch");
  assert.deepEqual(S.ORDER, V.const.order);
  allClose(S.BEST_FACE, V.const.best_face, 1e-9, "best_face");
  assert.deepEqual(S.CHASE, V.const.chase);
});

test("band points", () => {
  for (const c of V.band_point) {
    const got = c.u.flatMap((u, i) => S.bandPoint(u, c.v[i], c.rot));
    allClose(got, c.p, 1e-10, `rot ${c.rot}`);
  }
});

test("marks: the visible feed holes, edges and their paper at an angle", () => {
  for (const c of V.marks) {
    const m = S.marks(c.rot), groups = [m.hm, m.hp, m.em, m.ep];
    assert.deepEqual(groups.map(g => g.length / 3), c.n, `rot ${c.rot}`);
    groups.forEach((g, k) => {
      const sum = [0, 0, 0];
      for (let i = 0; i < g.length; i++) sum[i % 3] += g[i];
      allClose(sum, c.sum[k], 1e-9, `sum ${k}`);
      allClose(Array.from(g.subarray(0, 3)), c.first[k], 1e-10, `first ${k}`);
    });
  }
});

test("perspective outline, geo and the map to the picture", () => {
  for (const c of V.persp_outline) {
    const r = S.perspOutline(...c.q);
    allClose(r.slice(0, 2), c.e, 1e-12, `e ${c.q}`);
    allClose(r.slice(2), c.S, 1e-9, `S ${c.q}`);
  }
  for (const c of V.geo) allClose(S.geo(...c.args).A, c.A, 1e-12, `geo ${c.args}`);
  const pts = V.to_image.pts;
  for (const c of V.to_image.cases) {
    for (let i = 0; i < pts.length / 3; i++) {
      const [x, y] = S.toImage(pts.slice(3 * i, 3 * i + 3), G(c.G));
      close(x, c.x[i], 1e-10, "x"); close(y, c.y[i], 1e-10, "y");
    }
  }
});

test("score on a real frame: plain, shifted, posed – both looks", () => {
  for (const c of V.score) {
    const f = frames[c.frame];
    c.angles.forEach((a, i) => {
      close(S.score(f, G(c.G), a, true), c.bright[i], 1e-9, `bright ${a}`);
      close(S.score(f, G(c.G), a, false), c.dark[i], 1e-9, `dark ${a}`);
    });
  }
});

test("cell features at the true angle", () => {
  const c = V.cell_features, got = S.cellFeatures(frames[c.frame], G(c.G), c.rot);
  allClose(got.c, c.c, 1e-9, "c");
  allClose(got.r, c.r, 1e-9, "r");
  allClose(got.face, c.face, 1e-10, "face");
});

test("classify and decode what Python's reader collected; three cells moved still read", () => {
  const d = V.decode, cls = S.classify(d.c.map(nan), d.r.map(nan), d.bright);
  assert.equal(cls.length, d.classify.length);
  cls.forEach((o, k) => {
    assert.deepEqual(o.val, d.classify[k].val, `val ${k}`);
    assert.deepEqual(o.second, d.classify[k].second, `second ${k}`);
    allClose(o.sure, d.classify[k].sure, 1e-9, `sure ${k}`);
  });
  const hex = u8 => Buffer.from(u8).toString("hex");
  assert.equal(hex(S.decodeBand(d.c.map(nan), d.r.map(nan), d.bright)), d.payload);
  const b = V.decode_broken;
  assert.equal(hex(S.decodeBand(b.c.map(nan), b.r.map(nan), b.bright) || []), b.payload);
  const grey = new Array(S.N).fill(100);
  assert.equal(S.decodeBand(grey, grey, true), null);
  assert.equal(S.decodeBand([NaN, ...grey.slice(1)], grey, true), null);
});

// the three kept frames with Python's geometry (find_sphere is checked on its own below)
const kept = () => frames.map((f, i) => ({ ...f, G: G(V.find_sphere[i]) }));

test("candidates over the kept frames (Python's roll)", () => {
  const rd = new S.Reader({ period: V.video.period });
  rd.frames = kept(); rd.bright = V.video.bright; rd.flow = V.candidates.flow;
  const got = rd.candidates();
  assert.equal(got.length, V.candidates.out.length);
  got.forEach(([phi, pose], i) => {
    close(phi, V.candidates.out[i][0], 1e-12, `phi ${i}`);
    allClose(pose, V.candidates.out[i][1], 1e-12, `pose ${i}`);
  });
});

test("fit_video, both outline models", () => {
  const omega = 2 * Math.PI / V.video.period;
  for (const c of V.fit_video) {
    const [best, phi, pose, shift] = S.fitVideoModel(kept(), c.phi0, omega, V.video.bright, c.pose0, [0, 0], S.SAMPLE, c.exact);
    close(best, c.best, 1e-8, "best");
    close(phi, c.phi, 1e-9, "phi");
    allClose(pose.slice(0, 3), c.pose, 1e-9, "pose");
    allClose(shift, c.shift, 1e-9, "shift");
  }
});

test("finding the sphere (own way): centre within 1 px, the map within 1.5 %", () => {
  frames.forEach((f, i) => {
    const want = V.find_sphere[i];
    for (const hint of [null, i ? S.findSphere(frames[i - 1]) : null]) {
      const got = S.findSphere(f, hint);
      assert.ok(got, `frame ${i}`);
      assert.ok(Math.hypot(got.cx - want.cx, got.cy - want.cy) <= 1.0, `frame ${i} centre ${got.cx},${got.cy}`);
      const scale = Math.sqrt(Math.abs(want.A[0] * want.A[3] - want.A[1] * want.A[2]));
      for (let k = 0; k < 4; k++)
        assert.ok(Math.abs(got.A[k] - want.A[k]) <= 0.015 * scale, `frame ${i} A[${k}] ${got.A[k]} vs ${want.A[k]}`);
    }
  });
});

test("the roll from the motion (own way): within 3° of Farneback's", () => {
  const a = S.flowAngle(frames[0], frames[1], G(V.find_sphere[1]));
  assert.ok(Math.abs(a - V.flow01) <= 3 * Math.PI / 180, `${a} vs ${V.flow01}`);
});
