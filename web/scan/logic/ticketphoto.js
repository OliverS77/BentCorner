// Trade ticket from a camera picture – the desktop's collection/ticket.decode_photo without OpenCV (WEB-LUECKEN 79,
// lead 03.11.2026): a phone screen with a ticket held in front of the camera. Step by step as there:
//   1. the picture as it is (a screenshot fills the width) – ticket.decodeGray
//   2. adaptive threshold (mean of 31×31, +18), dilate k×k, close (2k+1)² – the bright block strip becomes one blob
//   3. the six largest blobs (8-connected): their minimal rotated rectangle (convex hull + rotating calipers), long
//      and flat enough (the code block is much wider than tall)
//   4. that rectangle, a little larger (×1.04 wide, ×1.25 tall), straightened to WIDE.COLS·8 px (bilinear) – also
//      turned by 180° (the phone held upside down)
//   5. Otsu, the bright part's box = the band; it is put onto a clean "virtual ticket" of each layout (the empty left
//      and right columns tried 0–2) and read with decodeGray
// Pixel-exact like OpenCV it isn't (borders, rounding of the warp); what counts is the same result: the desktop's
// pictures (labs/ticket-synth, real photos) are read here too – test/ticketphoto.test.js.
import { decodeGray, LAYOUTS, WIDE, BOTTOM } from "./ticket.js";
import { homography } from "../recog/quad.js";
import { pyRound } from "./py.js";

const rnd = x => pyRound(x);   // Python's round(): half to even

// gray: {width, height, data: Uint8Array|Uint8ClampedArray} -> ticket or null
export async function decodePhoto(gray) {
  const t = await decodeGray(gray);
  if (t) return t;
  const { width: w, height: h, data: g } = gray;
  const th = adaptiveMean(g, w, h, 31, -18);
  const k = Math.max(3, Math.trunc(Math.min(h, w) / 160));
  const blob = erode(dilate(dilate(th, w, h, k), w, h, 2 * k + 1), w, h, 2 * k + 1);   // dilate k, then close 2k+1
  const comps = components(blob, w, h);
  for (const [n, comp] of comps.slice(0, 6).entries()) {
    const r = rect(comp.pts);
    if (!r) continue;
    const { cx, cy, rw, rh, ux, uy } = r;
    if (Math.min(rw, rh) < 6 || Math.max(rw, rh) < w * 0.15) continue;
    if (rw / Math.max(rh, 1) < 1.15) continue;                    // receipt: the code block is almost square
    const got = await readBox(g, w, h, order(corners(cx, cy, rw * 1.04, rh * 1.25, ux, uy)), rw, rh);
    if (got) return got;
    // held at an angle (one side nearer): the rectangle cuts the code askew – straighten by the block's own four
    // corners (desktop 0.9.7.38). Second, not instead: each way reads some the other doesn't
    if (n >= 3) continue;   // the code is among the three largest blobs; a frame without it must stay quick
    for (const pts of pieces(comps, comp)) {
      const q = quad(pts);
      if (!q) continue;
      const t = await readBox(g, w, h, q.box, q.rw, q.rh);
      if (t) return t;
    }
  }
  return null;
}

// the quadrilateral box (tl, tr, br, bl) straightened to WIDE.COLS·8 px, also turned by 180°, the band read
async function readBox(g, w, h, box, rw, rh) {
  const tw = WIDE.COLS * 8;
  const tht = Math.max(8, Math.trunc(rnd(tw * rh * 1.25 / (rw * 1.04))));
  const wg = warp(g, w, h, box, tw, tht);
  for (const img of [wg, rot180(wg)]) for (const lay of LAYOUTS) {
    const got = await readBand(img, lay);
    if (got) return got;
  }
  return null;
}

// ---------- the four corners (ticket._pieces/_grow/_quad) ----------
// minAreaRect of the points with the long side along u -> {cx, cy, rw, rh, ux, uy} or null
export function rect(pts) {
  const r = minAreaRect(hull(pts));
  if (!r) return null;
  if (r.rh > r.rw) return { cx: r.cx, cy: r.cy, rw: r.rh, rh: r.rw, ux: -r.uy, uy: r.ux };
  return r;
}

// the points to fit the edges to: the blob alone, then – if others join – the blob with its neighbours
function* pieces(comps, comp) {
  yield comp.pts;
  const p = grow(comps, comp);
  if (p.length > comp.pts.length) yield p;
}

// Held close the blocks are big, and a run of empty ones splits the code into pieces side by side; a piece joins
// when it lies wholly within the block's height (+10 %) and starts at most 0.15 heights past an end (three rounds;
// text lines above, the screen's frame and stray dots lie outside)
export function grow(comps, comp) {
  let p = comp.pts;
  for (let round = 0; round < 3; round++) {
    const r = rect(p);
    if (!r) break;
    const { cx, cy, rw, rh, ux, uy } = r, vx = -uy, vy = ux;
    const keep = [...comp.pts];
    for (const o of comps) {
      if (o === comp || Math.abs((o.mid[0] - cx) * vx + (o.mid[1] - cy) * vy) > rh * 0.5) continue;
      let vmax = 0, umin = Infinity, umax = -Infinity;
      for (const [x, y] of o.pts) {
        const dx = x - cx, dy = y - cy, u = dx * ux + dy * uy, v = Math.abs(dx * vx + dy * vy);
        if (v > vmax) vmax = v;
        if (u < umin) umin = u;
        if (u > umax) umax = u;
      }
      if (vmax <= rh * 0.6 && umin <= rw / 2 + rh * 0.15 && umax >= -rw / 2 - rh * 0.15) keep.push(...o.pts);
    }
    const before = p.length;
    p = keep;
    if (p.length === before) break;
  }
  return p;
}

// The code block's four corners: each edge a robust line (Huber) through its outermost points strip by strip, the
// corners where the lines meet. Not the hull's corners: the last block row is mostly only partly filled, a corner at
// its end would tilt the whole edge by a block – here it is an outlier, or the line runs one row lower but parallel
// (the band reading measures the height itself). Long side on top, widened like the rectangle (×1.04 along, ×1.25
// across – in the quadrilateral's own coordinates) -> {box, rw, rh} or null
export function quad(p) {
  const r = rect(p);
  if (!r || Math.min(r.rw, r.rh) < 6 || r.rw / Math.max(r.rh, 1) < 1.15) return null;
  const { cx, cy, rw, rh, ux, uy } = r, vx = -uy, vy = ux;
  const U = p.map(([x, y]) => (x - cx) * ux + (y - cy) * uy), V = p.map(([x, y]) => (x - cx) * vx + (y - cy) * vy);
  const outer = (along, across, half, n, side) => {   // per strip along the edge the point farthest out
    const out = [], step = half * 1.7 / n;
    for (let s = 0; s < n; s++) {
      const lo = -half * 0.85 + s * step;
      let best = -1, bv = -Infinity;
      for (let i = 0; i < p.length; i++) if (along[i] >= lo && along[i] < lo + step && across[i] * side > bv) { bv = across[i] * side; best = i; }
      if (best >= 0) out.push(p[best]);
    }
    return out.length >= 4 ? out : null;
  };
  const lines = [];
  for (const [along, across, half, n, side] of [[U, V, rw / 2, 24, -1], [V, U, rh / 2, 8, 1], [U, V, rw / 2, 24, 1],
                                                 [V, U, rh / 2, 8, -1]]) {   // top, right, bottom, left
    const pts = outer(along, across, half, n, side);
    if (!pts) return null;
    lines.push(fitLineHuber(pts));
  }
  const cs = [];
  for (let i = 0; i < 4; i++) {
    const [x1, y1, dx1, dy1] = lines[i], [x2, y2, dx2, dy2] = lines[(i + 1) % 4];
    const den = dx1 * dy2 - dy1 * dx2;
    if (Math.abs(den) < 0.2) return null;   // nearly parallel neighbours: no corner
    const t = ((x2 - x1) * dy2 - (y2 - y1) * dx2) / den;
    cs.push([x1 + t * dx1, y1 + t * dy1]);
  }
  let q = order(cs);
  const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len(q[0], q[3]) > len(q[0], q[1])) q = [q[3], q[0], q[1], q[2]];   // portrait: the long side to the top
  const qw = (len(q[0], q[1]) + len(q[3], q[2])) / 2, qh = (len(q[0], q[3]) + len(q[1], q[2])) / 2;
  if (Math.min(qw, qh) < 6 || qw / Math.max(qh, 1) < 1.15) return null;
  const H = homography([[0, 0], [1, 0], [1, 1], [0, 1]], q);
  const at = ([x, y]) => { const d = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / d, (H[3] * x + H[4] * y + H[5]) / d]; };
  return { box: [[-0.02, -0.125], [1.02, -0.125], [1.02, 1.125], [-0.02, 1.125]].map(at), rw: qw, rh: qh };
}

// cv2.fitLine(points, DIST_HUBER, 0, 0.01, 0.01) as OpenCV computes it (imgproc/linefit.cpp fitLine2D): 20 starts from
// 10 random points (its own RNG, fixed seed), each re-weighted up to 30 times (a point farther than C px counts C/r);
// kept is the line with the smallest sum of distances. Plain re-weighting from all points differs by up to a pixel.
// -> [x0, y0, dx, dy] (a point on the line, unit direction)
export function fitLineHuber(pts, C = 1.345, reps = 0.01, aeps = 0.01) {
  const n = pts.length, EPS = n * 1.1920929e-7, f32 = Math.fround;
  let state = 0xffffffffffffffffn;   // cv::RNG((uint64)-1): multiply-with-carry
  const uniform = (a, b) => {
    state = ((state & 0xffffffffn) * 4164903690n + (state >> 32n)) & 0xffffffffffffffffn;
    return a + Number(state & 0xffffffffn) % (b - a);
  };
  const wods = w => {   // weighted least squares: [dx, dy, x, y] (float like OpenCV's result)
    let sw = 0, x = 0, y = 0, x2 = 0, y2 = 0, xy = 0;
    for (let i = 0; i < n; i++) {
      const [px, py] = pts[i], wi = w[i];
      x += wi * px; y += wi * py; x2 += wi * px * px; y2 += wi * py * py; xy += wi * px * py; sw += wi;
    }
    x /= sw; y /= sw; x2 /= sw; y2 /= sw; xy /= sw;
    const t = Math.atan2(2 * (xy - x * y), (x2 - x * x) - (y2 - y * y)) / 2;
    return [f32(Math.cos(t)), f32(Math.sin(t)), f32(x), f32(y)];
  };
  const dist = l => pts.map(([px, py]) => Math.abs((py - l[3]) * l[0] - (px - l[2]) * l[1]));
  let best = null, minErr = Infinity;
  for (let k = 0; k < 20; k++) {
    let w = new Array(n).fill(0);
    for (let i = 0; i < Math.min(n, 10);) { const j = uniform(0, n); if (w[j] < 1.1920929e-7) { w[j] = 1; i++; } }
    let line = wods(w), prev = null, err = 0;
    for (let it = 0; it < 30; it++) {
      if (prev) {
        const t = Math.max(-1, Math.min(1, line[0] * prev[0] + line[1] * prev[1]));
        if (Math.abs(Math.acos(t)) < aeps && Math.max(Math.abs(line[2] - prev[2]), Math.abs(line[3] - prev[3])) < reps) break;
      }
      const r = dist(line);
      err = r.reduce((a, b) => a + b, 0);
      if (err < minErr) { minErr = err; best = line; if (err < EPS) break; }
      w = r.map(ri => (ri < C ? 1 : C / ri));
      const sw = w.reduce((a, b) => a + b, 0);
      w = Math.abs(sw) > 1.1920929e-7 ? w.map(wi => wi / sw) : w.map(() => 1);
      prev = line;
      line = wods(w);
    }
    err = dist(line).reduce((a, b) => a + b, 0);
    if (err < minErr) { minErr = err; best = line; if (err < EPS) break; }
  }
  return [best[2], best[3], best[0], best[1]];
}

// ---------- step 5: the band onto a virtual ticket ----------
async function readBand(img, lay) {
  const { width: w, height: h, data } = img;
  const thr = otsu(data);
  let x0 = w, x1 = -1, y0 = h, y1 = -1, n = 0;
  const darks = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = data[y * w + x];
    if (v > thr) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    else darks.push(v);
  }
  if (n < 50) return null;
  x1 += 1; y1 += 1;
  const bw = x1 - x0, bh = y1 - y0;
  const bg = darks.length ? median(darks) : 10;
  for (let kl = 0; kl < 3; kl++) for (let kr = 0; kr < 3; kr++) {   // at the far left/right a column may be empty
    const m = bw / (lay.COLS - kl - kr);
    const s2 = m / lay.M;
    const rows = Math.max(1, Math.trunc(rnd(bh / m)));
    const cw = Math.trunc(rnd(lay.W * s2)), ch = Math.trunc(rnd((BOTTOM + rows * lay.M + 24) * s2));
    const bx = Math.trunc(rnd((lay.X0 + kl * lay.M) * s2));
    const by = Math.trunc(rnd(ch - BOTTOM * s2)) - bh;
    if (by < 0 || bx + bw > cw || cw <= 0 || ch <= 0) continue;
    const canvas = new Uint8Array(cw * ch).fill(bg);
    for (let y = 0; y < bh; y++) canvas.set(data.subarray((y0 + y) * w + x0, (y0 + y) * w + x1), (by + y) * cw + bx);
    const t = await decodeGray({ width: cw, height: ch, data: canvas }, [lay]);
    if (t) return t;
  }
  return null;
}

function median(arr) {   // numpy's median of integers (two middles averaged, then int as the desktop's int())
  const s = Uint8Array.from(arr).sort();
  const n = s.length;
  return Math.trunc(n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2);
}

// Otsu's threshold (cv2.THRESH_OTSU) over a 256-bin histogram; pixels > it are "bright"
export function otsu(data) {
  const hist = new Float64Array(256);
  for (const v of data) hist[v]++;
  const total = data.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, best = 0, thr = 0;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) { best = between; thr = t; }
  }
  return thr;
}

// ---------- step 2: threshold and morphology ----------
// cv2.adaptiveThreshold(MEAN_C, BINARY, block, C): 255 where v > mean(block×block) − C (the window clamped at the edges)
export function adaptiveMean(g, w, h, block, C) {
  const ii = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) { row += g[y * w + x]; ii[(y + 1) * (w + 1) + x + 1] = ii[y * (w + 1) + x + 1] + row; }
  }
  const r = block >> 1, out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const ya = Math.max(0, y - r), yb = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const xa = Math.max(0, x - r), xb = Math.min(w, x + r + 1);
      const s = ii[yb * (w + 1) + xb] - ii[ya * (w + 1) + xb] - ii[yb * (w + 1) + xa] + ii[ya * (w + 1) + xa];
      out[y * w + x] = g[y * w + x] > s / ((yb - ya) * (xb - xa)) - C ? 255 : 0;
    }
  }
  return out;
}

// a square k×k rectangle as structuring element – separable: max (dilate) / min (erode) along rows, then columns;
// outside the picture counts as 0 for dilate and as 255 for erode (OpenCV's default border)
function morph(src, w, h, k, isMax) {
  const a = Math.floor((k - 1) / 2), b = k - 1 - a, pad = isMax ? 0 : 255;
  const pick = isMax ? Math.max : Math.min;
  const tmp = new Uint8Array(w * h), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = pad === 0 ? 0 : 255;
    for (let d = -a; d <= b; d++) { const xx = x + d; v = pick(v, xx < 0 || xx >= w ? pad : src[y * w + xx]); }
    tmp[y * w + x] = v;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = pad === 0 ? 0 : 255;
    for (let d = -a; d <= b; d++) { const yy = y + d; v = pick(v, yy < 0 || yy >= h ? pad : tmp[yy * w + x]); }
    out[y * w + x] = v;
  }
  return out;
}
export const dilate = (s, w, h, k) => morph(s, w, h, k, true);
export const erode = (s, w, h, k) => morph(s, w, h, k, false);

// ---------- step 3: blobs, hull, rotated rectangle ----------
// the 8-connected bright blobs, largest first: {area, hull, pts, mid} – pts: each row's left- and rightmost and each
// column's top- and bottommost pixel (the outline's outermost points), hull of them, mid their mean
// (cv2.findContours + contourArea: the outline's area ranks the same as the pixel count here; a blob inside a ring
// is a blob of its own – the desktop needs RETR_LIST for that)
export function components(img, w, h) {
  const seen = new Uint8Array(w * h), out = [], stack = new Int32Array(w * h);
  for (let start = 0; start < w * h; start++) {
    if (!img[start] || seen[start]) continue;
    let sp = 0, area = 0;
    const rows = new Map(), cols = new Map();
    stack[sp++] = start; seen[start] = 1;
    while (sp) {
      const p = stack[--sp], x = p % w, y = (p - x) / w;
      area++;
      const r = rows.get(y);
      if (!r) rows.set(y, [x, x]); else { if (x < r[0]) r[0] = x; if (x > r[1]) r[1] = x; }
      const c = cols.get(x);
      if (!c) cols.set(x, [y, y]); else { if (y < c[0]) c[0] = y; if (y > c[1]) c[1] = y; }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (img[q] && !seen[q]) { seen[q] = 1; stack[sp++] = q; }
      }
    }
    const pts = [];
    for (const [y, [a, b]] of rows) { pts.push([a, y]); if (b !== a) pts.push([b, y]); }
    for (const [x, [a, b]] of cols) { pts.push([x, a]); if (b !== a) pts.push([x, b]); }
    let mx = 0, my = 0;
    for (const [x, y] of pts) { mx += x; my += y; }
    out.push({ area, hull: hull(pts), pts, mid: [mx / pts.length, my / pts.length] });
  }
  return out.sort((a, b) => b.area - a.area);
}

// Andrew's monotone chain
export function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

// the smallest rotated rectangle around a convex hull (one side lies on a hull edge): centre, side along u (rw) and
// across (rh), u as a unit vector
export function minAreaRect(hp) {
  if (!hp || hp.length < 3) return null;
  let best = null;
  for (let i = 0; i < hp.length; i++) {
    const [ax, ay] = hp[i], [bx, by] = hp[(i + 1) % hp.length];
    const len = Math.hypot(bx - ax, by - ay);
    if (!len) continue;
    const ux = (bx - ax) / len, uy = (by - ay) / len;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, y] of hp) {
      const pa = x * ux + y * uy, pb = -x * uy + y * ux;
      if (pa < a0) a0 = pa; if (pa > a1) a1 = pa; if (pb < b0) b0 = pb; if (pb > b1) b1 = pb;
    }
    const area = (a1 - a0) * (b1 - b0);
    if (!best || area < best.area) {
      const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2;
      best = { area, cx: ca * ux - cb * uy, cy: ca * uy + cb * ux, rw: a1 - a0, rh: b1 - b0, ux, uy };
    }
  }
  return best;
}

function corners(cx, cy, W, H, ux, uy) {
  const vx = -uy, vy = ux, a = W / 2, b = H / 2;
  return [[cx - ux * a - vx * b, cy - uy * a - vy * b], [cx + ux * a - vx * b, cy + uy * a - vy * b],
          [cx + ux * a + vx * b, cy + uy * a + vy * b], [cx - ux * a + vx * b, cy - uy * a + vy * b]];
}

// ticket._order: top left (smallest x+y), top right (smallest y−x), bottom right (largest x+y), bottom left (largest y−x)
export function order(pts) {
  const by = f => pts.reduce((m, p) => (f(p) < f(m) ? p : m));
  const byMax = f => pts.reduce((m, p) => (f(p) > f(m) ? p : m));
  return [by(p => p[0] + p[1]), by(p => p[1] - p[0]), byMax(p => p[0] + p[1]), byMax(p => p[1] - p[0])];
}

// ---------- step 4: straighten ----------
// cv2.warpPerspective(g, getPerspectiveTransform(box -> tw×tht), INTER_LINEAR): each target pixel samples the source
// bilinearly through the inverse homography; outside the picture = 0
function warp(g, w, h, box, tw, tht) {
  const H = homography([[0, 0], [tw, 0], [tw, tht], [0, tht]], box);   // target -> source
  const out = new Uint8Array(tw * tht);
  for (let y = 0; y < tht; y++) for (let x = 0; x < tw; x++) {
    const d = H[6] * x + H[7] * y + H[8];
    const sx = (H[0] * x + H[1] * y + H[2]) / d, sy = (H[3] * x + H[4] * y + H[5]) / d;
    const x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0;
    const at = (xx, yy) => (xx < 0 || yy < 0 || xx >= w || yy >= h ? 0 : g[yy * w + xx]);
    const v = (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
    out[y * tw + x] = Math.round(v);
  }
  return { width: tw, height: tht, data: out };
}

function rot180(img) {
  const n = img.data.length, out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = img.data[n - 1 - i];
  return { width: img.width, height: img.height, data: out };
}
