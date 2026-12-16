// The pairing sphere – the DRAWING side (the desktop's ui/sphere.py, PAIRING.md §2): the phone shows the code as a
// punched band wound four times round a turning sphere, the PC's camera reads it (lead 07.11.: coupling works both
// ways). Checked against performance's docs/web/sphere-vectors.json (desk-vectors f1363606): cells, order, strip
// values and the arc exactly, the band picture and the rendered frames within the given tolerance. The reading side is
// logic/sphere.js (its constants are the same – the tests compare).
//
//   cells(payload)                  8 bytes -> 72 cell values 0–3 (Reed-Solomon, mask, 2 bits a cell)
//   stripValues(payload)            the 72 band slots' values (data cells moved to their slots: ORDER)
//   texture(payload, S = 48)        the band as a flat picture {w, h, data: Float32Array 0/1}
//   render(tex, rot, opts)          one frame (gray, size × size): {size, radius, fg, bg, outline}
//   frames(payload, n, size, dark)  one full turn (PERIOD s at FPS)
import * as rscode from "./rscode.js";
import { mask } from "./stripmask.js";

export const PERIOD = 4.0, FPS = 30;
export const KINDS = ["gap", "hole", "ring", "bar"];
export const F5 = { cols: 12, rows: 6, data: 8, nsym: 10, seed: 0x51A7 };
export const BAND = { dot: 0.34, ring: 0.36, neck: 0.2, rneck: 0.25, rt: 0.18, band: 0.13 };   // stripcode Layout "s1"
export const TURNS = 4, TH0 = 0.1, TH1 = 0.9, TILT = 0.35, N = 72, BW = 1.5, V_DATA = 0.12, V_FEED = -0.5, EDGE = 0.72;
const K = TURNS * 2 * Math.PI / ((TH1 - TH0) * Math.PI);   // dφ/dθ of the spiral

// ---------- the cells ----------
export function cells(payload) {
  const p = [...payload];
  if (p.length !== F5.data) throw new RangeError("payload length");
  const block = rscode.encode(p, F5.nsym);
  const raw = [];
  for (const b of block) for (let k = 0; k < 8; k++) raw.push((b >> (7 - k)) & 1);
  while (raw.length < F5.cols * F5.rows * 2) raw.push(0);
  const m = mask(raw.length, F5.seed);
  const b = raw.map((a, i) => a ^ m[i]);
  return Array.from({ length: b.length / 2 }, (_, i) => b[2 * i] * 2 + b[2 * i + 1]);
}

// ---------- the band on the sphere ----------
const spiralTh = t => Math.PI * (TH0 + (TH1 - TH0) * t);
const spiralPh = t => TURNS * 2 * Math.PI * t;
const TAB_M = 20000;
export const T_TAB = new Float64Array(TAB_M), S_TAB = new Float64Array(TAB_M);
{
  const step = 1 / (TAB_M - 1);   // np.linspace(0, 1, m)
  for (let i = 0; i < TAB_M; i++) T_TAB[i] = i * step;
  T_TAB[TAB_M - 1] = 1;
  let s = 0;
  for (let i = 1; i < TAB_M; i++) {
    const a = spiralTh(T_TAB[i]) - spiralTh(T_TAB[i - 1]), b = Math.sin(spiralTh(T_TAB[i - 1])) * (spiralPh(T_TAB[i]) - spiralPh(T_TAB[i - 1]));
    s += Math.sqrt(a * a + b * b);
    S_TAB[i] = s;
  }
}
// np.interp, xp ascending, clamped at both ends
function interp(x, xp, fp) {
  const n = xp.length;
  if (!(x > xp[0])) return fp[0];
  if (x >= xp[n - 1]) return fp[n - 1];
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (xp[mid] <= x) lo = mid; else hi = mid; }
  return (fp[hi] - fp[lo]) / (xp[hi] - xp[lo]) * (x - xp[lo]) + fp[lo];
}
export const LENGTH = S_TAB[TAB_M - 1];
export const PITCH = LENGTH / N;

// which band slot carries data cell j: the 4 cells of byte b a quarter turn apart (by the slot's longitude)
export const ORDER = (() => {
  const TAU = 2 * Math.PI, pools = [[], [], [], []];
  for (let i = 0; i < N; i++) {
    const ph = ((spiralPh(interp((i + 0.5) * PITCH, S_TAB, T_TAB)) % TAU) + TAU) % TAU;
    pools[Math.floor(ph / (Math.PI / 2))].push(i);
  }
  const order = new Array(N).fill(0);
  for (let b = 0; b < N / 4; b++) {
    for (let k = 0; k < 4; k++) {
      let q = 0;   // max(range(4), key=len(pools[(k+q)%4])): the first of the longest
      for (let j = 1; j < 4; j++) if (pools[(k + j) % 4].length > pools[(k + q) % 4].length) q = j;
      q = pools[k % 4].length ? k % 4 : (k + q) % 4;
      order[b * 4 + k] = pools[q].shift();
    }
  }
  return order;
})();

export function stripValues(payload) {
  const vals = cells(payload), out = new Array(N).fill(0);
  ORDER.forEach((slot, j) => { out[slot] = vals[j]; });
  return out;
}

// row by row: equal neighbours melt into one shape (ink capsules, then "paper" capsules cut into it).
// A shape is [x0, y0, x1, y1, r, kind]: kind 0 = ink, 2 = cut out
function runs(vals) {
  const L = BAND, ink = [], cut = [], y = 0.5;
  let c = 0;
  while (c < N) {
    const d = vals[c];
    let k = 1;
    while (c + k < N && vals[c + k] === d) k++;
    const xa = c + 0.5, xb = c + k - 0.5, kind = KINDS[d];
    if (kind === "hole") {
      for (let j = 0; j < k; j++) ink.push([xa + j, y, xa + j, y, L.dot, 0]);
      if (k > 1) ink.push([xa, y, xb, y, L.neck, 0]);
    } else if (kind === "ring") {
      for (let j = 0; j < k; j++) { ink.push([xa + j, y, xa + j, y, L.ring, 0]); cut.push([xa + j, y, xa + j, y, L.ring - L.rt, 2]); }
      if (k > 1) { ink.push([xa, y, xb, y, L.rneck, 0]); cut.push([xa, y, xb, y, L.rneck - L.rt, 2]); }
    } else if (kind === "bar") {
      ink.push([xa - 0.45 + L.band, y, xb + 0.45 - L.band, y, L.band, 0]);
    }
    c += k;
  }
  return [...ink, ...cut];
}

// the band as a flat picture: N·S × BW·2·S, ink = 1 (data shapes, feed holes, edges)
export function texture(payload, S = 48) {
  const shp = runs(stripValues(payload));
  const fy = 0.5 + V_FEED - V_DATA;
  const feed = Array.from({ length: N }, (_, i) => [i + 0.5, fy, i + 0.5, fy, 0.09, 0]);
  const edges = [[0, 0.5 - EDGE - V_DATA, N, 0.5 - EDGE - V_DATA, 0.04, 0], [0, 0.5 + EDGE - V_DATA, N, 0.5 + EDGE - V_DATA, 0.04, 0]];
  const H = Math.trunc(2 * BW * S), W = N * S;
  const hit = new Uint8Array(W * H);
  for (const [x0, y0, x1, y1, r, kind] of [...feed, ...edges, ...shp]) {
    const dx = x1 - x0, dy = y1 - y0, ll = dx * dx + dy * dy;
    // only the pixels the shape can reach (u = (x+0.5)/S, v = (y+0.5)/S - BW + 0.5 - V_DATA)
    const ua = Math.min(x0, x1) - r, ub = Math.max(x0, x1) + r, va = Math.min(y0, y1) - r, vb = Math.max(y0, y1) + r;
    const xa = Math.max(0, Math.floor(ua * S - 1)), xb = Math.min(W - 1, Math.ceil(ub * S + 1));
    const off = BW - 0.5 + V_DATA;
    const ya = Math.max(0, Math.floor((va + off) * S - 1)), yb = Math.min(H - 1, Math.ceil((vb + off) * S + 1));
    for (let yy = ya; yy <= yb; yy++) {
      const v = (yy + 0.5) / S - off;
      for (let xx = xa; xx <= xb; xx++) {
        const u = (xx + 0.5) / S;
        let tt = 0;
        if (ll) tt = Math.min(1, Math.max(0, ((u - x0) * dx + (v - y0) * dy) / ll));
        const ex = u - x0 - tt * dx, ey = v - y0 - tt * dy;
        if (ex * ex + ey * ey <= r * r) hit[yy * W + xx] = kind === 2 ? 0 : 1;
      }
    }
  }
  return { w: W, h: H, S, data: hit };
}

// numpy's round: half to even
const roundEven = x => { const f = Math.floor(x), d = x - f; return d > 0.5 ? f + 1 : d < 0.5 ? f : (f % 2 === 0 ? f : f + 1); };

// the rotation q = p · (Rx @ Ry), as the desktop's p @ _rot(rot)
function rotMatrix(rot) {
  const c = Math.cos(rot), s = Math.sin(rot), ct = Math.cos(TILT), st = Math.sin(TILT);
  const Ry = [[c, 0, s], [0, 1, 0], [-s, 0, c]], Rx = [[1, 0, 0], [0, ct, -st], [0, st, ct]];
  return Rx.map(row => [0, 1, 2].map(j => row[0] * Ry[0][j] + row[1] * Ry[1][j] + row[2] * Ry[2][j]));
}

// one frame: the sphere's front at turning angle rot, a faint outline -> Uint8ClampedArray (gray, size × size)
export function render(tex, rot, { size = 640, radius = 270, fg = 230, bg = 24, outline = true } = {}) {
  const S = tex.w / N, M = rotMatrix(rot), img = new Float64Array(size * size).fill(bg);
  const half = size / 2;
  for (let yy = 0; yy < size; yy++) {
    const y = -(yy + 0.5 - half) / radius;
    for (let xx = 0; xx < size; xx++) {
      const x = (xx + 0.5 - half) / radius, r2 = x * x + y * y;
      if (!(r2 < 1)) continue;
      const z = Math.sqrt(Math.min(1, Math.max(0, 1 - r2)));
      const q0 = x * M[0][0] + y * M[1][0] + z * M[2][0];
      const q1 = x * M[0][1] + y * M[1][1] + z * M[2][1];
      const q2 = x * M[0][2] + y * M[1][2] + z * M[2][2];
      const th = Math.acos(Math.min(1, Math.max(-1, q1))), ph = Math.atan2(q2, q0);
      const tth = (th / Math.PI - TH0) / (TH1 - TH0);
      const n = roundEven(tth * TURNS - ph / (2 * Math.PI));
      const t = (ph / (2 * Math.PI) + n) / TURNS;
      let ink = 0;
      if (t >= 0 && t <= 1) {
        const ths = spiralTh(t), s = interp(t, T_TAB, S_TAB);
        const sk = Math.sin(ths) * K, nrm = Math.sqrt(1 + sk * sk), d = th - ths;
        const v = d * sk / nrm / PITCH, u = (s + d / nrm) / PITCH;
        const tx = Math.min(Math.max(u * S, 0), tex.w - 1.001), ty = (v + BW) * S;
        if (ty >= 0 && ty <= tex.h - 1.001) {
          const x0 = Math.trunc(tx), y0 = Math.trunc(ty), fx = tx - x0, fy = ty - y0, D = tex.data, W = tex.w;
          const a = D[y0 * W + x0] * (1 - fx) + D[y0 * W + x0 + 1] * fx;
          const b = D[(y0 + 1) * W + x0] * (1 - fx) + D[(y0 + 1) * W + x0 + 1] * fx;
          ink = a * (1 - fy) + b * fy;
        }
      }
      img[yy * size + xx] = bg + (fg - bg) * ink;
    }
  }
  if (outline) {   // cv2.circle(…, round(radius·1.03), fg, max(2, round(radius·0.012)), LINE_AA) – close enough for the eye
    const R = Math.round(radius * 1.03), w = Math.max(2, Math.round(radius * 0.012)), c = Math.floor(size / 2);
    for (let yy = 0; yy < size; yy++) for (let xx = 0; xx < size; xx++) {
      const cov = Math.min(1, Math.max(0, w / 2 + 0.5 - Math.abs(Math.hypot(xx - c, yy - c) - R)));
      if (cov > 0) img[yy * size + xx] = img[yy * size + xx] * (1 - cov) + fg * cov;
    }
  }
  const out = new Uint8ClampedArray(size * size);
  for (let i = 0; i < out.length; i++) out[i] = Math.trunc(Math.min(255, Math.max(0, img[i])));   // astype(uint8)
  return out;
}

// one full turn as n frames (shown at FPS: a turn takes PERIOD s, as the readers expect). dark: light band on a dark
// ground (the app's look); the readers take both
export function frames(payload, n = Math.trunc(PERIOD * FPS), size = 300, dark = true) {
  const tex = texture(payload), [fg, bg] = dark ? [230, 24] : [30, 245], radius = size * 270 / 640;
  return Array.from({ length: n }, (_, i) => render(tex, 2 * Math.PI * i / n, { size, radius, fg, bg }));
}
