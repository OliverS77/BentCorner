// logic/stripcode.js against the desktop's stripcode.py (stripcode.fixture.json): scrambling pattern, dots and
// shapes for both layouts and dot shapes, homography, and camera-like pictures (tilted, blurred, dim, moiré, upside
// down, light theme …) – JS must read exactly what Python reads, and nothing where Python reads nothing.
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import * as sc from "../logic/stripcode.js";

const ref = JSON.parse(readFileSync(new URL("./stripcode.fixture.json", import.meta.url), "utf-8"));
const hex = h => Uint8Array.from(h.match(/../g) || [], x => parseInt(x, 16));
const toHex = b => Buffer.from(b).toString("hex");
const close = (a, b, msg) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9 * Math.max(1, Math.abs(b[i])), `${msg} [${i}] ${v} ≠ ${b[i]}`));

describe("Strip code: drawing", () => {
  test("scrambling pattern", () => {
    for (const [n, m] of Object.entries(ref.mask)) assert.deepEqual(sc.mask(+n, 0x51A7), m);
  });

  test("layouts and frame like the desktop", () => {
    for (const [k, l] of Object.entries(ref.layouts)) {
      const lay = sc.LAYOUTS[k];
      assert.deepEqual([lay.cols, lay.rows, lay.data, lay.nsym], [l.cols, l.rows, l.data, l.nsym], k);
      close(sc.box(k), l.box, `box ${k}`);
    }
  });

  test("dots and shapes (round and square) like the desktop", () => {
    for (const c of ref.codes) {
      const p = hex(c.payload);
      assert.equal(sc.bits(p, c.key).join(""), c.bits, `${c.key} ${c.payload}`);
      for (const dots of sc.DOTS) {
        const got = sc.shapes(p, c.key, dots), want = c[dots];
        assert.equal(got.length, want.length, `${c.key} ${dots}`);
        got.forEach((s, i) => close(s, want[i], `${c.key} ${dots} shape ${i}`));
      }
    }
  });

  test("pairing v2 test vector (98): 7K3M9-QXA4H -> 02008575cb329ec4 fits the standard layout", () => {
    const b = sc.bits(hex("02008575cb329ec4"));
    assert.equal(b.length, 18 * 8);
    assert.throws(() => sc.bits(hex("0200")), /payload length/);
  });

  test("SVG: one element per shape, currentColor, size and label", () => {
    const p = hex("02008575cb329ec4");
    const s = sc.svg(p, { width: 320, label: "Pairing code" });
    assert.match(s, /^<svg [^>]*viewBox="[-\d. ]+" width="320" height="[\d.]+" role="img" aria-label="Pairing code">/);
    const n = (s.match(/<(circle|line|rect) /g) || []).length;
    assert.equal(n, sc.shapes(p).length);
    assert.ok(sc.svg(p, { dots: "square" }).includes("<rect "));
    assert.ok(s.includes('fill="currentColor"'));
    assert.doesNotMatch(s, /<(circle|rect) [^>]*stroke/, "dots carry no outline (it would make them a module thicker)");
  });

  test("canvas: draw() calls (recorded) – bars as lines, dots as arcs or rects", () => {
    const calls = [];
    const g = new Proxy({ fillStyle: "#ccc" }, {
      get: (o, k) => (k in o ? o[k] : (...a) => calls.push(k)),
      set: (o, k, v) => { o[k] = v; return true; },
    });
    const p = hex("02008575cb329ec4");
    sc.draw(g, p, 10, 10, 300);
    const shp = sc.shapes(p);
    assert.equal(calls.filter(c => c === "beginPath").length, shp.length);
    assert.equal(calls.filter(c => c === "stroke").length, 8);   // 2 bars + 6 bracket arms
    sc.draw(g, p, 10, 10, 300, { dots: "square" });
    assert.ok(calls.includes("rect"));
  });
});

describe("Strip code: reading", () => {
  test("homography like the desktop", () => {
    for (const c of ref.homography) close(sc.homography(c.src, c.dst), c.h, "homography");
  });

  test("camera-like pictures: JS reads exactly what Python reads", () => {
    for (const p of ref.pictures) {
      const gray = { data: inflateSync(Buffer.from(p.gray, "base64")), width: p.w, height: p.h };
      const r = sc.decode(gray);
      const got = r && [r.key, toHex(r.payload)];
      assert.deepEqual(got, p.read, p.name);
      if (p.read) assert.equal(p.read[1], p.payload, `${p.name}: Python read the right code`);
    }
    assert.ok(ref.pictures.filter(p => p.read).length >= 9, "most pictures readable");
  });

  test("drawn by JS, read by JS (both layouts, both dot shapes, dark and light, upside down)", () => {
    for (const key of Object.keys(sc.LAYOUTS)) for (const dots of sc.DOTS) {
      const p = hex("02" + "13579bdf2468ac".slice(0, 14));
      // rasterize the shapes (centre sampling, 9 px per module) into a frame with a margin
      const [bx, by, bw, bh] = sc.box(key), s = 9, W = Math.round(bw * s) + 40, H = Math.round(bh * s) + 40;
      const shp = sc.shapes(p, key, dots);
      for (const [fg, bg, flip] of [[220, 30, false], [40, 240, true]]) {
        const data = new Uint8Array(W * H).fill(bg);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const px = (x - 20 + 0.5) / s + bx, py = (y - 20 + 0.5) / s + by;
          const hit = shp.some(([x0, y0, x1, y1, r, kind]) => {
            if (kind === 1) return Math.abs(px - x0) <= r && Math.abs(py - y0) <= r;
            const dx = x1 - x0, dy = y1 - y0, ll = dx * dx + dy * dy;
            const t = ll ? Math.min(1, Math.max(0, ((px - x0) * dx + (py - y0) * dy) / ll)) : 0;
            return (px - x0 - t * dx) ** 2 + (py - y0 - t * dy) ** 2 <= r * r;
          });
          if (hit) data[(flip ? H - 1 - y : y) * W + (flip ? W - 1 - x : x)] = fg;
        }
        const r = sc.decode({ data, width: W, height: H });
        assert.ok(r, `${key} ${dots} ${flip ? "light, upside down" : "dark"}`);
        assert.equal(r.key, key);
        assert.equal(toHex(r.payload), toHex(p));
      }
    }
  });

  test("grayOf: RGBA -> gray like OpenCV", () => {
    const g = sc.grayOf({ data: Uint8Array.from([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 10, 20, 30, 255]), width: 4, height: 1 });
    assert.deepEqual([...g.data], [76, 150, 29, 18]);
  });
});
