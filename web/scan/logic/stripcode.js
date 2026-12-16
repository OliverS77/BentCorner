// Strip code ("Lochstreifen"): a short secret (pairing code, later friend code) as a picture a camera reads back –
// 1:1 port of labs/webapp/stripcode/stripcode.py (comes to the desktop after Oliver's review; same layouts, same shapes,
// same reading steps; no OpenCV).
//
// Looks like the tear-off stub of the trade ticket: punched dots between two bars, brackets at three corners, a dot
// at the fourth. Every layout has its own key (LAYOUTS) – drawing and reading go through it, so the look can change
// later without touching what is carried (the payload's own first byte is its format version, e.g. pairing v2).
//
// Carried: payload bytes + Reed-Solomon parity (rscode), XORed with a fixed pattern, row by row from the top, bit 7
// first. Geometry in module units (1 = distance between two dots), origin = top left of the dot field; every shape
// is [x0, y0, x1, y1, r, kind]: kind 0 = capsule (a line with round ends, radius r – a round dot is one of length 0),
// kind 1 = square around (x0, y0) with half side r. The same list for SVG, canvas, raster and the tests.
//
// Reading (decode): 3 × 3 smoothing, adaptive threshold (bright and dark – dark and light theme), connected
// components, two long parallel bars -> their centre lines -> homography -> sample the dot grid -> Reed-Solomon.
// Four orientations (upside down, mirrored) are tried; Reed-Solomon decides.

import * as rscode from "./rscode.js";

export class Layout {
  // dot/bar: radius of a dot / half thickness of a bar; gap: bar centre line to the dot field; side: bracket corner to
  // the bar (outwards and sideways); arm: bracket arm length; stroke: half thickness of an arm.
  constructor(key, cols, rows, data, nsym, { dot = 0.4, bar = 0.3, gap = 1.2, side = 1.3, arm = 1.4, stroke = 0.14,
                                             margin = 0.7, seed = 0x51A7 } = {}) {
    Object.assign(this, { key, cols, rows, data, nsym, dot, bar, gap, side, arm, stroke, margin, seed });
    if ((data + nsym) * 8 > cols * rows) throw new Error("layout too small");
    this.top = -gap;              // centre line of the top bar
    this.bottom = rows + gap;     // … and of the bottom bar
    this.x0 = 0; this.x1 = cols;  // bar centre line from x0 to x1 (plus round caps)
  }
}

// c1: 24 × 6 (Oliver's choice "Lochstreifen"), c2: 18 × 8 – same look, dots ~25 % larger at the same width; the
// standard since the test bench (2026-10-28). Both: 8 bytes payload + 10 parity.
export const LAYOUTS = {
  c1: new Layout("c1", 24, 6, 8, 10),
  c2: new Layout("c2", 18, 8, 8, 10),
};
export const DEFAULT = "c2";
export const DOTS = ["round", "square"];   // dot shape – only the look, reading does not care

// Fixed scrambling pattern (so the dots look evenly spread, even for zeros). x·a mod 2^31 via Math.imul (the low
// 32 bits of the product), the same numbers as Python's (x * 1103515245 + 12345) & 0x7FFFFFFF.
import { mask } from "./stripmask.js";   // the app's part (bloat B-2): sphere.js/sphererender.js import it from there
export { mask };

// payload (bytes, exactly layout.data long) -> [0/1] per dot, row by row from the top.
export function bits(payload, key = DEFAULT) {
  const lay = LAYOUTS[key];
  payload = Uint8Array.from(payload);
  if (payload.length !== lay.data) throw new Error("payload length");
  const block = rscode.encode(payload, lay.nsym);
  const raw = [];
  for (const b of block) for (let k = 0; k < 8; k++) raw.push((b >> (7 - k)) & 1);
  while (raw.length < lay.cols * lay.rows) raw.push(0);
  const m = mask(raw.length, lay.seed);
  return raw.map((a, i) => a ^ m[i]);
}

// Picture frame in module units: [x, y, w, h] – shapes plus a quiet margin.
export function box(key = DEFAULT) {
  const lay = LAYOUTS[key];
  const ext = lay.side + lay.stroke + lay.margin;
  return [-ext, lay.top - ext, lay.cols + 2 * ext, lay.bottom - lay.top + 2 * ext];
}

// -> [[x0, y0, x1, y1, r, kind]]: bars, three brackets, the corner mark, then the dots that are on.
// dots: "round" or "square" (square dots: the same area as the round ones).
export function shapes(payload, key = DEFAULT, dots = "round") {
  const lay = LAYOUTS[key];
  const sq = dots === "square";
  const out = [[lay.x0, lay.top, lay.x1, lay.top, lay.bar, 0], [lay.x0, lay.bottom, lay.x1, lay.bottom, lay.bar, 0]];
  const gx = -lay.side, gy = lay.top - lay.side;            // bracket corner top left
  const rx = lay.cols + lay.side, by = lay.bottom + lay.side;
  const s = lay.stroke, a = lay.arm;
  out.push([gx, gy, gx + a, gy, s, 0], [gx, gy, gx, gy + a, s, 0],      // top left
           [rx, gy, rx - a, gy, s, 0], [rx, gy, rx, gy + a, s, 0],      // top right
           [gx, by, gx + a, by, s, 0], [gx, by, gx, by - a, s, 0],      // bottom left
           [rx, by, rx, by, 2.2 * s * (sq ? 0.886 : 1), sq ? 1 : 0]);   // bottom right: a dot
  const r = lay.dot * (sq ? 0.886 : 1);   // sqrt(pi)/2: a square of the same area
  bits(payload, key).forEach((v, i) => {
    if (!v) return;
    const x = i % lay.cols + 0.5, y = Math.floor(i / lay.cols) + 0.5;
    out.push([x, y, x, y, r, sq ? 1 : 0]);
  });
  return out;
}

const num = v => +v.toFixed(4);
// Shapes as SVG markup (fill/stroke = currentColor, so the page's color applies). width: CSS width of the picture.
export function svg(payload, { key = DEFAULT, dots = "round", width = null, label = "" } = {}) {
  const [x, y, w, h] = box(key);
  const parts = shapes(payload, key, dots).map(([x0, y0, x1, y1, r, kind]) => {
    if (kind === 1) return `<rect x="${num(x0 - r)}" y="${num(y0 - r)}" width="${num(2 * r)}" height="${num(2 * r)}"/>`;
    if (x0 === x1 && y0 === y1) return `<circle cx="${num(x0)}" cy="${num(y0)}" r="${num(r)}"/>`;
    return `<line x1="${num(x0)}" y1="${num(y0)}" x2="${num(x1)}" y2="${num(y1)}" stroke="currentColor" stroke-width="${num(2 * r)}"/>`;
  });
  const size = width ? ` width="${width}" height="${num(width * h / w)}"` : "";
  const aria = label ? ` role="img" aria-label="${label.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)}"` : ` aria-hidden="true"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${num(x)} ${num(y)} ${num(w)} ${num(h)}"${size}${aria}>`
    + `<g fill="currentColor" stroke-linecap="round">${parts.join("")}</g></svg>`;
}

// Draws the code onto a canvas 2D context: the frame box(key) mapped to [left, top, width] (pixels), in g.fillStyle.
export function draw(g, payload, left, top, width, { key = DEFAULT, dots = "round" } = {}) {
  const [x, y, w] = box(key);
  const s = width / w;
  g.save();
  g.translate(left - x * s, top - y * s);
  g.scale(s, s);
  g.strokeStyle = g.fillStyle;
  g.lineCap = "round";
  for (const [x0, y0, x1, y1, r, kind] of shapes(payload, key, dots)) {
    g.beginPath();
    if (kind === 1) { g.rect(x0 - r, y0 - r, 2 * r, 2 * r); g.fill(); }
    else if (x0 === x1 && y0 === y1) { g.arc(x0, y0, r, 0, 2 * Math.PI); g.fill(); }
    else { g.lineWidth = 2 * r; g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  }
  g.restore();
}

// The code should never be drawn smaller than this on a screen (CSS px ≈ 5.5 cm on a phone; lead 2026-10-28).
export const MIN_WIDTH_PX = 210;

// ---------- Reading ----------
// gray: {data (one byte per pixel), width, height} -> {key, payload: Uint8Array} or null
const MAX_SIDE = 960;
const MIN_AREA = 24;

// Box-average by an integer factor so the longer side is at most MAX_SIDE.
function shrink({ data, width: w, height: h }) {
  const f = Math.ceil(Math.max(h, w) / MAX_SIDE);
  if (f <= 1) return { g: Float64Array.from(data.subarray ? data.subarray(0, w * h) : data.slice(0, w * h)), w, h };
  const w2 = Math.floor(w / f), h2 = Math.floor(h / f);
  const g = new Float64Array(w2 * h2);
  for (let y = 0; y < h2 * f; y++) {
    const row = y * w, oy = Math.floor(y / f) * w2;
    for (let x = 0; x < w2 * f; x++) g[oy + Math.floor(x / f)] += data[row + x];
  }
  for (let i = 0; i < g.length; i++) g[i] /= f * f;
  return { g, w: w2, h: h2 };
}

// 3 × 3 box average, borders clamped (takes out pixel noise and the finest screen grid).
function smooth(g, w, h) {
  const out = new Float64Array(w * h);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    for (let y = 0; y < h; y++) {
      const sy = Math.min(h - 1, Math.max(0, y + dy)) * w, oy = y * w;
      for (let x = 0; x < w; x++) out[oy + x] += g[sy + Math.min(w - 1, Math.max(0, x + dx))];
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= 9;
  return out;
}

// Mean over a square window (radius = 1/16 of the shorter side, at least 6), borders clamped.
function localMean(g, w, h) {
  const r = Math.max(6, Math.floor(Math.min(h, w) / 16));
  const W = w + 1, ii = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y++) {
    let run = 0;
    for (let x = 0; x < w; x++) {
      run += g[y * w + x];
      ii[(y + 1) * W + x + 1] = ii[y * W + x + 1] + run;
    }
  }
  const out = new Float64Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      const s = ii[y1 * W + x1] - ii[y0 * W + x1] - ii[y1 * W + x0] + ii[y0 * W + x0];
      out[y * w + x] = s / ((y1 - y0) * (x1 - x0));
    }
  }
  return out;
}

// 8-connected components of a 0/1 picture -> {lab (Int32Array, 0 = none), n}; labels in raster order of their
// first pixel. Two passes with union-find.
function components(m, w, h) {
  const lab = new Int32Array(w * h);
  const parent = [0];
  const find = a => {
    while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; }
    return a;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!m[i]) continue;
      let best = 0;
      const nbs = [x ? lab[i - 1] : 0, y && x ? lab[i - w - 1] : 0, y ? lab[i - w] : 0, y && x + 1 < w ? lab[i - w + 1] : 0];
      for (const nb of nbs) {
        if (!nb) continue;
        if (!best) { best = find(nb); continue; }
        const a = find(nb);
        if (a !== best) {
          if (a < best) { parent[best] = a; best = a; } else parent[a] = best;
        }
      }
      if (!best) { best = parent.length; parent.push(best); }
      lab[i] = best;
    }
  }
  const remap = new Map();
  let n = 0;
  for (let i = 0; i < lab.length; i++) {
    if (!lab[i]) continue;
    const r = find(lab[i]);
    let v = remap.get(r);
    if (v === undefined) { v = ++n; remap.set(r, v); }
    lab[i] = v;
  }
  return { lab, n };
}

// Per label: area, centroid, covariance -> Map(label -> {area, cx, cy, ax, ay (unit major axis), l1, l2})
function blobs(lab, n, w) {
  const area = new Float64Array(n + 1), sx = new Float64Array(n + 1), sy = new Float64Array(n + 1);
  const sxx = new Float64Array(n + 1), syy = new Float64Array(n + 1), sxy = new Float64Array(n + 1);
  for (let i = 0; i < lab.length; i++) {
    const l = lab[i];
    if (!l) continue;
    const x = i % w, y = (i - x) / w;
    area[l]++; sx[l] += x; sy[l] += y; sxx[l] += x * x; syy[l] += y * y; sxy[l] += x * y;
  }
  const out = new Map();
  for (let i = 1; i <= n; i++) {
    const a = area[i];
    if (a < MIN_AREA) continue;
    const cx = sx[i] / a, cy = sy[i] / a;
    const vxx = sxx[i] / a - cx * cx, vyy = syy[i] / a - cy * cy, vxy = sxy[i] / a - cx * cy;
    const tr = vxx + vyy, det = vxx * vyy - vxy * vxy;
    const d = Math.sqrt(Math.max(0, tr * tr / 4 - det));
    const l1 = tr / 2 + d, l2 = Math.max(tr / 2 - d, 1e-6);
    const ang = 0.5 * Math.atan2(2 * vxy, vxx - vyy);
    out.set(i, { area: a, cx, cy, ax: Math.cos(ang), ay: Math.sin(ang), l1, l2 });
  }
  return out;
}

// Long thin blobs (bar candidates), longest first.
function barsOf(bl) {
  const out = [];
  for (const [id, b] of bl) if (b.l1 / b.l2 >= 36 && b.area >= 40) out.push({ ...b, id, len: Math.sqrt(12 * b.l1) });
  out.sort((p, q) => q.len - p.len || p.id - q.id);
  return out.slice(0, 12);
}

// Both ends of every bar's centre line: extreme projections onto its axis (the round caps included).
function endsOf(bars, lab, w) {
  const by = new Map(bars.map(b => [b.id, { b, t0: Infinity, t1: -Infinity }]));
  for (let i = 0; i < lab.length; i++) {
    const e = by.get(lab[i]);
    if (!e) continue;
    const x = i % w, y = (i - x) / w;
    const t = (x - e.b.cx) * e.b.ax + (y - e.b.cy) * e.b.ay;
    if (t < e.t0) e.t0 = t;
    if (t > e.t1) e.t1 = t;
  }
  const out = new Map();
  for (const [id, { b, t0, t1 }] of by)
    out.set(id, [[b.cx + b.ax * t0, b.cy + b.ay * t0], [b.cx + b.ax * t1, b.cy + b.ay * t1]]);
  return out;
}

// Pairs of bars that could be the top and bottom bar of this layout, best first.
function pairsOf(bars, lay) {
  const want = (lay.bottom - lay.top) / (lay.x1 - lay.x0 + 2 * lay.bar);
  const out = [];
  for (let i = 0; i < bars.length; i++) for (let j = i + 1; j < bars.length; j++) {
    const p = bars[i], q = bars[j];
    const dot = Math.abs(p.ax * q.ax + p.ay * q.ay);
    if (dot < 0.95) continue;                 // more than ~18° apart
    const L = (p.len + q.len) / 2;
    if (!(0.6 <= p.len / q.len && p.len / q.len <= 1 / 0.6)) continue;
    const dx = q.cx - p.cx, dy = q.cy - p.cy;
    const along = Math.abs(dx * p.ax + dy * p.ay);
    const across = Math.abs(-dx * p.ay + dy * p.ax);
    if (along > 0.6 * L || across < 1e-6) continue;   // perspective shifts the bars against each other
    const ratio = across / L / want;
    if (!(0.45 <= ratio && ratio <= 2.2)) continue;
    out.push([Math.abs(Math.log(ratio)) + (1 - dot) * 4 + along / L, i, j]);
  }
  out.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  return out.slice(0, 4).map(([, i, j]) => [bars[i], bars[j]]);
}

// Gaussian elimination with partial pivoting (8 × 8) -> x or null.
function solve(a, b) {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    if (Math.abs(m[p][c]) < 1e-12) return null;
    [m[c], m[p]] = [m[p], m[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = m[r][c] / m[c][c];
      if (f) for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k];
    }
  }
  return m.map((row, i) => row[n] / row[i]);
}

// 4 point pairs (model -> picture) -> 3×3 as a flat array of 9, or null.
export function homography(src, dst) {
  const a = [], b = [];
  src.forEach(([x, y], i) => {
    const [u, v] = dst[i];
    a.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    a.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  });
  const h = solve(a, b);
  return h && [...h, 1];
}

// Model points per dot: centre and four points at ±0.18.
function samplePoints(lay) {
  const pts = [];
  for (let i = 0; i < lay.cols * lay.rows; i++) {
    const x = i % lay.cols + 0.5, y = Math.floor(i / lay.cols) + 0.5;
    for (const [ox, oy] of [[0, 0], [-0.18, 0], [0.18, 0], [0, -0.18], [0, 0.18]]) pts.push(x + ox, y + oy);
  }
  return pts;
}

// Mean of the five bilinear samples per dot, or null if any point lies outside the picture.
function sample(g, w, h, H, pts) {
  const vals = new Float64Array(pts.length / 10);
  for (let k = 0; k < pts.length; k += 2) {
    const x = pts[k], y = pts[k + 1];
    const z = H[6] * x + H[7] * y + H[8];
    const u = (H[0] * x + H[1] * y + H[2]) / z, v = (H[3] * x + H[4] * y + H[5]) / z;
    if (!(u >= 0 && v >= 0 && u <= w - 1.001 && v <= h - 1.001)) return null;
    const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0, i = y0 * w + x0;
    const a = g[i] * (1 - fx) + g[i + 1] * fx, b = g[i + w] * (1 - fx) + g[i + w + 1] * fx;
    vals[k / 10 | 0] += a * (1 - fy) + b * fy;
  }
  for (let i = 0; i < vals.length; i++) vals[i] /= 5;
  return vals;
}

function read(g, w, h, H, lay, pts, bright) {
  const vals = sample(g, w, h, H, pts);
  if (!vals) return null;
  const srt = Float64Array.from(vals).sort();
  const k = Math.floor(srt.length / 10);
  const thr = (srt[k] + srt[srt.length - k - 1]) / 2;
  const m = mask(vals.length, lay.seed);
  const n = lay.data + lay.nsym, block = new Uint8Array(n);
  for (let i = 0; i < n * 8; i++) {
    const on = bright ? vals[i] > thr : vals[i] < thr;
    if ((on ? 1 : 0) ^ m[i]) block[i >> 3] |= 1 << (7 - (i & 7));
  }
  try {
    return Uint8Array.from(rscode.decode(block, lay.nsym));
  } catch (e) {
    return null;
  }
}

const STEPS = [0, -0.35, 0.35, -0.7, 0.7];   // nudges of the bar ends along the bar (module units) when reading fails

// Four orientations, then nudged bar ends -> payload or null.
function tryPair(g, w, h, p, q, pe, qe, lay, pts, bright) {
  const model = [[lay.x0 - lay.bar, lay.top], [lay.x1 + lay.bar, lay.top],
                 [lay.x0 - lay.bar, lay.bottom], [lay.x1 + lay.bar, lay.bottom]];
  if ((qe[1][0] - qe[0][0]) * p.ax + (qe[1][1] - qe[0][1]) * p.ay < 0) qe = [qe[1], qe[0]];   // q's ends along p
  const hyps = [];
  for (const [top, bot] of [[pe, qe], [qe, pe]]) {
    hyps.push([top[0], top[1], bot[0], bot[1]]);
    hyps.push([top[1], top[0], bot[1], bot[0]]);
  }
  const L = (p.len + q.len) / 2 / (lay.x1 - lay.x0 + 2 * lay.bar);   // pixels per module along the bars
  const attempt = c => {
    const H = homography(model, c);
    return H && read(g, w, h, H, lay, pts, bright);
  };
  for (const c of hyps) {
    const r = attempt(c);
    if (r) return r;
  }
  for (const c of hyps) {
    const dirs = [[0, 1], [1, 0], [2, 3], [3, 2]].map(([a, b]) => {   // unit vector pointing outwards at each end
      const dx = c[a][0] - c[b][0], dy = c[a][1] - c[b][1];
      const n = Math.sqrt(dx * dx + dy * dy) || 1;
      return [dx / n, dy / n];
    });
    for (const s0 of STEPS) for (const s1 of STEPS) for (const s2 of STEPS) for (const s3 of STEPS) {
      const ss = [s0, s1, s2, s3];
      const moved = ss.filter(Boolean).length;
      if (!moved || moved > 2) continue;
      const r = attempt(ss.map((s, k) => [c[k][0] + dirs[k][0] * s * L, c[k][1] + dirs[k][1] * s * L]));
      if (r) return r;
    }
  }
  return null;
}

// Grayscale picture {data, width, height} (any size) -> {key, payload} or null. keys: layouts to try (default:
// all, the standard one first).
export function decode(gray, keys = null) {
  const s = shrink(gray);
  const { w, h } = s;
  const g = smooth(s.g, w, h);
  const mean = localMean(g, w, h);
  const order = keys || [DEFAULT, ...Object.keys(LAYOUTS).filter(k => k !== DEFAULT)];
  const m = new Uint8Array(w * h);
  for (const bright of [true, false]) {
    for (let i = 0; i < m.length; i++) m[i] = bright ? g[i] > mean[i] + 6 : g[i] < mean[i] - 6;
    const { lab, n } = components(m, w, h);
    const bars = barsOf(blobs(lab, n, w));
    if (bars.length < 2) continue;
    const ends = endsOf(bars, lab, w);
    for (const key of order) {
      const lay = LAYOUTS[key];
      const pts = samplePoints(lay);
      for (const [p, q] of pairsOf(bars, lay)) {
        const r = tryPair(g, w, h, p, q, ends.get(p.id), ends.get(q.id), lay, pts, bright);
        if (r) return { key, payload: r };
      }
    }
  }
  return null;
}

// RGBA (canvas ImageData) -> gray {data, width, height} (the same weights as OpenCV's BGR2GRAY, rounded).
export function grayOf({ data, width, height }) {
  const out = new Uint8Array(width * height);
  for (let i = 0, j = 0; j < out.length; i += 4, j++)
    out[j] = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
  return { data: out, width, height };
}
