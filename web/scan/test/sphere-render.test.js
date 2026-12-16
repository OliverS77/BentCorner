// logic/sphererender.js against performance's docs/web/sphere-vectors.json (desk-vectors f1363606, ui/sphere.py):
// exact – the constants, ORDER, cells, strip values, the arc table; within the tolerance – the band picture (ink runs
// per row, at most max_diff pixels apart) and the rendered frames (samples inside 0.95 radius, the mean inside).
// And: the reading side (logic/sphere.js) has the same geometry, and reads a turn this module drew.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as R from "../logic/sphererender.js";
import * as Read from "../logic/sphere.js";

const V = JSON.parse(readFileSync(new URL("./sphere-render.fixture.json", import.meta.url), "utf-8"));
const hex = h => Uint8Array.from(h.match(/../g).map(x => parseInt(x, 16)));

test("constants, ORDER and the arc are Python's (and the reader's)", () => {
  const c = V.consts;
  for (const k of ["PERIOD", "FPS", "TURNS", "TH0", "TH1", "TILT", "N", "BW", "V_DATA", "V_FEED", "EDGE"]) assert.equal(R[k], c[k], k);
  assert.deepEqual(R.F5, c.F5);
  assert.deepEqual(R.KINDS, c.KINDS);
  assert.deepEqual(R.BAND, c.band);
  assert.deepEqual(R.ORDER, V.order);
  assert.deepEqual(Read.ORDER, V.order);
  // the arc to 1e-12: numpy's sin and JS's Math.sin may differ in the last bit (1 ulp in LENGTH) – ORDER above is exact
  const near = (a, b, what) => assert.ok(Math.abs(a - b) <= 1e-12 * Math.max(1, Math.abs(b)), `${what}: ${a} vs ${b}`);
  near(R.LENGTH, V.arc.length, "length");
  near(R.PITCH, V.arc.pitch, "pitch");
  near(Read.PITCH, V.arc.pitch, "reader pitch");
  const idx = Array.from({ length: 21 }, (_, i) => Math.trunc(i * (c.arc_table_points - 1) / 20));   // np.linspace(…).astype(int)
  idx.forEach((i, k) => { near(R.T_TAB[i], V.arc.samples[k][0], `t ${i}`); near(R.S_TAB[i], V.arc.samples[k][1], `s ${i}`); });
});

for (const c of V.cases) {
  test(`payload ${c.payload}: cells and strip values exact, the band picture within ${V.tolerance.max_diff} px`, () => {
    const p = hex(c.payload);
    assert.deepEqual(R.cells(p), c.cells);
    assert.deepEqual(R.stripValues(p), c.strip_values);
    const tex = R.texture(p, c.texture.S);
    assert.deepEqual([tex.w, tex.h], [c.texture.width, c.texture.height]);
    let ink = 0, diff = 0;
    for (let y = 0; y < tex.h; y++) {
      const want = new Uint8Array(tex.w);
      for (const [a, b] of c.texture.rows[y]) want.fill(1, a, b);
      for (let x = 0; x < tex.w; x++) { const g = tex.data[y * tex.w + x]; ink += g; if (g !== want[x]) diff++; }
    }
    assert.ok(diff <= V.tolerance.max_diff, `${diff} pixels differ`);
    assert.ok(Math.abs(ink - c.texture.ink) <= V.tolerance.max_diff, `ink ${ink} vs ${c.texture.ink}`);
  });
  test(`payload ${c.payload}: the frames at ${c.render.map(r => r.rot).join(", ")} rad within ${V.tolerance.tol} grey levels`, () => {
    const tex = R.texture(hex(c.payload)), size = V.size, radius = size * 270 / 640;
    for (const r of c.render) {
      const img = R.render(tex, r.rot, { size, radius, fg: 230, bg: 24 });
      let worst = 0;
      for (const [x, y, g] of r.samples) worst = Math.max(worst, Math.abs(img[y * size + x] - g));
      assert.ok(worst <= V.tolerance.tol, `rot ${r.rot}: a sample ${worst} grey levels off`);
      let sum = 0, n = 0;
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        if ((x + 0.5 - size / 2) ** 2 + (y + 0.5 - size / 2) ** 2 < (0.95 * radius) ** 2) { sum += img[y * size + x]; n++; }
      }
      assert.ok(Math.abs(sum / n - r.mean_inner) <= V.tolerance.tol_mean, `rot ${r.rot}: mean ${sum / n} vs ${r.mean_inner}`);
    }
  });
}

test("round trip: a full turn drawn here (dark and light) is read by the web's reader (logic/sphere.js)", () => {
  for (const [code, dark] of [["5a17c0de0b0e2026", true], ["0001020304050607", false]]) {
    const p = hex(code), size = 300, fr = R.frames(p, 120, size, dark);
    const rd = new Read.Reader();
    let got = null;
    for (let i = 0; i < fr.length * 2 && !got; i++) got = rd.add({ data: fr[i % fr.length], width: size, height: size }, i / R.FPS);
    assert.ok(got, `${code}: not read`);
    assert.equal(Buffer.from(got).toString("hex"), code);
  }
});
