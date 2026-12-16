// Bent°Corner mobile scanner – find the card anywhere in the camera picture (no OpenCV on the phone). The JS twin of
// tools/web_quad.py: same steps, same numbers (tools/web_ocr_sim.py --scene measures them on the scan bench).
//   picture -> grey, long side QUAD_PX -> Sobel gradients -> the strongest edge pixels
//   -> Hough lines, each edge pixel votes only near its own gradient direction
//   -> two pairs of nearly parallel lines at nearly right angles, card-shaped (88:63 ±15 %) – or three lines and the
//      fourth placed by the card's shape (a dark card edge on a dark table)
//   -> scored by the edge support along the four sides – gaps are fine (a finger, a card on top); a card seen all round
//      beats a bigger outline with gaps; a card-shaped frame inside the card loses to the outline around it – when
//      that scores nearly as well (a table edge above a card in the hand is no outline)
// find(source, w, h, hint, aspect) -> [[x, y] × 4] in source pixels – top-left, top-right, bottom-right, bottom-left as the card
// stands (upright assumed: the short side nearer the top is the top) – or null. aspect = the game's card shape
// (height : width, games/<game>.js), Magic's by default.
// warpRect(source, quad, u0, v0, u1, v1, outW, outH) -> canvas: the part [u0..u1]×[v0..v1] of the card (0..1, may reach
// beyond it) straightened.

const QUAD_PX = 320;
const EDGE_KEEP = 0.18;
const EDGE_MIN = 24;
const THETA_STEP = 1.5;
const THETA_SPREAD = 2;
const PEAKS = 24;
const PAR_DEG = 12;
const PERP_DEG = 18;
export const ASPECT = 88 / 63;   // Magic's – a game's own comes from its profile
const ASPECT_TOL = 0.15;
const SIDE_MIN = 0.30;
const SUPPORT_MIN = 0.55;
const OUTER_MAX = 1.7;
const OUTER_SUPPORT = 0.45;
const OUTER_SCORE = 0.8;
const AREA_MIN = 0.03;
const NEAR = 2;
const RAD = Math.PI / 180;

let small = null, sctx = null;

// the picture small and grey (the canvas averages when it scales down)
function grey(src, sw, sh) {
  const f = Math.min(1, QUAD_PX / Math.max(sw, sh));
  const w = Math.max(1, Math.floor(sw * f)), h = Math.max(1, Math.floor(sh * f));
  if (!small) {
    small = document.createElement("canvas");
    sctx = small.getContext("2d", {willReadFrequently: true});
  }
  small.width = w; small.height = h;
  sctx.drawImage(src, 0, 0, w, h);
  const d = sctx.getImageData(0, 0, w, h).data;
  const g = new Float32Array(w * h);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
  return {g, w, h, f: w / sw};
}

// -> edge mask, gradient angle (0..π)
export function edges(g, w, h) {
  const mag = new Float32Array(w * h), ang = new Float32Array(w * h);
  const at = (x, y) => g[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const gx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1)) / 4;
      const gy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1)) / 4;
      const i = y * w + x;
      mag[i] = Math.hypot(gx, gy);
      let a = Math.atan2(gy, gx);
      if (a < 0) a += Math.PI;
      ang[i] = a >= Math.PI ? 0 : a;
    }
  }
  // threshold = the (1 - EDGE_KEEP) quantile, by a histogram (0..255 in steps of 0.5 is plenty)
  const hist = new Uint32Array(1024);
  for (let i = 0; i < mag.length; i++) hist[Math.min(1023, mag[i] * 2 | 0)]++;
  let want = mag.length * EDGE_KEEP, k = 1023;
  for (; k > 0 && want > 0; k--) want -= hist[k];
  const thr = Math.max(EDGE_MIN, (k + 1) / 2);
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < mag.length; i++) mask[i] = mag[i] >= thr ? 1 : 0;
  return {mask, ang};
}

function hough(mask, ang, w, h) {
  const nt = Math.round(180 / THETA_STEP);
  const diag = Math.ceil(Math.hypot(h, w));
  const nr = 2 * diag + 1;
  const acc = new Int32Array(nt * nr);
  const cos = new Float32Array(nt), sin = new Float32Array(nt);
  for (let t = 0; t < nt; t++) { cos[t] = Math.cos(t * THETA_STEP * RAD); sin[t] = Math.sin(t * THETA_STEP * RAD); }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!mask[i]) continue;
      const tb = Math.round(ang[i] / (THETA_STEP * RAD));
      for (let d = -THETA_SPREAD; d <= THETA_SPREAD; d++) {
        const t = ((tb + d) % nt + nt) % nt;
        acc[t * nr + Math.round(x * cos[t] + y * sin[t]) + diag]++;
      }
    }
  }
  return {acc, diag, nt, nr};
}

function peaks({acc, diag, nt, nr}, n = PEAKS, vmin = 12) {
  const a = acc.slice();
  const out = [];
  for (let k = 0; k < n; k++) {
    let bi = 0;
    for (let i = 1; i < a.length; i++) if (a[i] > a[bi]) bi = i;
    const v = a[bi];
    if (v < vmin) break;
    const t = Math.floor(bi / nr), r = bi % nr;
    out.push([t * THETA_STEP, r - diag, v]);
    for (let dt = -4; dt <= 4; dt++) {
      let tt = t + dt, rr = r;
      if (tt < 0 || tt >= nt) { tt = (tt % nt + nt) % nt; rr = 2 * diag - r; }
      for (let q = Math.max(0, rr - 6); q <= Math.min(nr - 1, rr + 6); q++) a[tt * nr + q] = 0;
    }
  }
  return out;
}

function meet(l1, l2) {
  const t1 = l1[0] * RAD, t2 = l2[0] * RAD;
  const d = Math.cos(t1) * Math.sin(t2) - Math.sin(t1) * Math.cos(t2);
  if (Math.abs(d) < 1e-6) return null;
  return [(l1[1] * Math.sin(t2) - l2[1] * Math.sin(t1)) / d, (l2[1] * Math.cos(t1) - l1[1] * Math.cos(t2)) / d];
}

const angdiff = (a, b) => { const d = Math.abs(a - b) % 180; return Math.min(d, 180 - d); };
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
// distance of two nearly parallel lines
const ldist = (a, b) => angdiff(a[0], b[0]) === Math.abs(a[0] - b[0]) % 180 && Math.abs(a[0] - b[0]) < 90 ? a[1] - b[1] : a[1] + b[1];

function support(mask, w, h, p, q) {
  const n = Math.max(8, Math.floor(dist(p, q) / 2));
  let nx = -(q[1] - p[1]), ny = q[0] - p[0];
  const ln = Math.hypot(nx, ny) || 1;
  nx /= ln; ny /= ln;
  let hit = 0;
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    const x = p[0] + (q[0] - p[0]) * f, y = p[1] + (q[1] - p[1]) * f;
    for (let k = -NEAR; k <= NEAR; k++) {
      const xi = Math.round(x + nx * k), yi = Math.round(y + ny * k);
      if (xi >= 0 && xi < w && yi >= 0 && yi < h && mask[yi * w + xi]) { hit++; break; }
    }
  }
  return hit / n;
}

const area = q => 0.5 * Math.abs(q.reduce((s, p, i) => s + p[0] * q[(i + 1) % 4][1] - q[(i + 1) % 4][0] * p[1], 0));

function order(pts) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / 4, cy = pts.reduce((s, p) => s + p[1], 0) / 4;
  pts = [...pts].sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  const side = i => dist(pts[i], pts[(i + 1) % 4]);
  const i = side(0) + side(2) < side(1) + side(3) ? 0 : 1;
  const k = pts[i][1] + pts[(i + 1) % 4][1] <= pts[(i + 2) % 4][1] + pts[(i + 3) % 4][1] ? i : (i + 2) % 4;
  return [0, 1, 2, 3].map(j => pts[(k + j) % 4]);
}

function inside(p, q, tol = 2) {
  let sgn = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4];
    const d = ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / (dist(a, b) || 1);
    if (Math.abs(d) <= tol) continue;
    if (sgn === 0) sgn = d > 0 ? 1 : -1;
    else if ((d > 0) !== (sgn > 0)) return false;
  }
  return true;
}

// the search on a grey picture (also for tests in Node) -> quad in its pixels or null
export function findIn(g, w, h, hint = null, aspect = ASPECT) {
  const {mask, ang} = edges(g, w, h);
  const lines = peaks(hough(mask, ang, w, h));
  let best = null, bestScore = 0, bestRaw = 0;
  const seen = [];
  const cxi = hint ? hint[0] + hint[2] / 2 : w / 2, cyi = hint ? hint[1] + hint[3] / 2 : h / 2;
  const pairs = [];
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      if (angdiff(lines[i][0], lines[j][0]) <= PAR_DEG && Math.abs(ldist(lines[i], lines[j])) >= 12) pairs.push([lines[i], lines[j]]);
    }
  }
  const judge = (a, b, c, d, weight = 1) => {
    const pts = [meet(a, c), meet(c, b), meet(b, d), meet(d, a)];
    if (pts.some(p => !p || p[0] < -2 || p[0] > w + 1 || p[1] < -2 || p[1] > h + 1)) return;
    const q = order(pts);
    const s1 = (dist(q[0], q[1]) + dist(q[3], q[2])) / 2, s2 = (dist(q[1], q[2]) + dist(q[0], q[3])) / 2;
    if (Math.min(s1, s2) < 1) return;
    const ratio = Math.max(s1, s2) / Math.min(s1, s2);
    if (Math.abs(ratio - aspect) > aspect * ASPECT_TOL) return;
    const ar = area(q);
    if (ar < AREA_MIN * w * h || ar > 0.98 * w * h) return;
    const sup = [0, 1, 2, 3].map(k => support(mask, w, h, q[k], q[(k + 1) % 4]));
    const mean = sup.reduce((s, v) => s + v, 0) / 4;
    if (Math.min(...sup) < SIDE_MIN || mean < SUPPORT_MIN) return;
    const raw = weight * Math.sqrt(ar) * mean ** 3 * (1 - Math.abs(ratio - aspect) / aspect);
    seen.push([q, ar, mean, raw]);
    const mx = q.reduce((s, p) => s + p[0], 0) / 4, my = q.reduce((s, p) => s + p[1], 0) / 4;
    const off = Math.hypot(mx - cxi, my - cyi) / Math.hypot(w, h);
    const score = raw * (1 - off);
    if (score > bestScore) { best = q; bestScore = score; bestRaw = raw; }
  };
  for (let i = 0; i < pairs.length; i++) {
    const [a, b] = pairs[i];
    for (let j = i + 1; j < pairs.length; j++) {
      const [c, d] = pairs[j];
      if (Math.abs(angdiff(a[0], c[0]) - 90) <= PERP_DEG) judge(a, b, c, d);
    }
    const gap = Math.abs(ldist(a, b));
    for (const c of lines) {
      if (c === a || c === b || Math.abs(angdiff(a[0], c[0]) - 90) > PERP_DEG) continue;
      for (const len of [gap * aspect, gap / aspect]) {
        for (const sign of [-1, 1]) judge(a, b, c, [c[0], c[1] + sign * len, 0], 0.8);
      }
    }
  }
  if (!best) return null;
  const ba = area(best);
  let outer = null;
  for (const [q, ar, mean, raw] of seen) {
    if (ar > ba && ar <= OUTER_MAX * ba && mean >= OUTER_SUPPORT && raw >= OUTER_SCORE * bestRaw && best.every(p => inside(p, q)) && (!outer || ar > outer[1])) {
      outer = [q, ar];
    }
  }
  return growBottom(g, w, h, borderOut(g, w, h, outer ? outer[0] : best, mask, aspect), mask, aspect);
}

// the card's border (Oliver 20.11.2026: a black-bordered Magic card in the hand – the outline found was the coloured
// frame inside the border; the collector line lay outside it, the fingerprint saw a card without its edge): each side
// looked at from outside – a dark band right outside it (BORDER_IN darker than the inside next to it), then the first
// place where the grey stays BORDER_STEP away from the band for BORDER_HOLD samples (at least BORDER_RUN at the picture's
// end; up: a bright background, down: a dark one; a letter in the border is no edge), at most BORDER_MAX of the card's size out, on BORDER_HIT of BORDER_N
// samples, on a straight line – that line is the card's real edge. Only when BORDER_SIDES sides show it, and the
// outline stays card-shaped. A side that didn't move while the one opposite did (the bottom border carries the
// collector line – no clean band) is put where the card's shape says, when an edge shows there (BORDER_PLACE).
// Same steps and numbers as tools/web_quad.py border_out.
const BORDER_MAX = 0.12, BORDER_N = 13, BORDER_HIT = 5, BORDER_DARK = 90, BORDER_IN = 40, BORDER_STEP = 20,
  BORDER_RUN = 3, BORDER_HOLD = 6, BORDER_FIT = 1.5, BORDER_SIDES = 2, BORDER_PLACE = 0.45;

function greyAt(g, w, h, x, y) {
  if (!(x >= 0 && x < w - 1 && y >= 0 && y < h - 1)) return null;
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, i = y0 * w + x0;
  return g[i] * (1 - fx) * (1 - fy) + g[i + 1] * fx * (1 - fy) + g[i + w] * (1 - fx) * fy + g[i + w + 1] * fx * fy;
}
const median = v => { const s = [...v].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };

// one side a->b, outward normal out -> the line [point, unit direction] of the card's real edge, or null
function sideOut(g, w, h, a, b, out, size) {
  const far = Math.max(3, Math.round(BORDER_MAX * size));
  const pts = [];
  for (let i = 0; i < BORDER_N; i++) {
    const t = 0.12 + 0.76 * i / (BORDER_N - 1);
    const px = a[0] + (b[0] - a[0]) * t, py = a[1] + (b[1] - a[1]) * t;
    const prof = [];
    for (let d = 1; d <= far; d++) prof.push(greyAt(g, w, h, px + out[0] * d, py + out[1] * d));
    const ins = [2, 3, 4].map(d => greyAt(g, w, h, px - out[0] * d, py - out[1] * d));
    if ([...prof.slice(0, 8), ...ins].some(v => v == null)) continue;
    // the band: the darkest median of 3 samples starting at d 2..4 – in a small picture the frame's blurred edge
    // reaches into the first samples (a browser's drawImage blurs more than the area average); a darker room right
    // behind a thin border starts too late to count
    let band = Infinity, d0 = -1;
    for (let s = 1; s < 4; s++) {
      const m = median(prof.slice(s, s + 3));
      if (m < band) { band = m; d0 = s; }
    }
    if (d0 < 0) continue;
    const inner = median(ins);
    if (band > BORDER_DARK || inner - band < BORDER_IN) continue;
    for (let d = d0 + 1; d <= prof.length - BORDER_RUN; d++) {   // the step: only past the band's start
      const run = prof.slice(d, d + BORDER_HOLD).filter(v => v != null);   // a letter in the border drops back: no edge
      if (run.length < BORDER_RUN) break;
      if (run.every(v => v >= band + BORDER_STEP) || run.every(v => v <= band - BORDER_STEP)) {
        pts.push([px + out[0] * (d + 0.5), py + out[1] * (d + 0.5)]);
        break;
      }
    }
  }
  // a straight line through the steps; a letter of the collector line is no step: fit, drop what lies more than
  // 2 × BORDER_FIT off, fit again
  const fit = P => {
    const cx = P.reduce((s, p) => s + p[0], 0) / P.length, cy = P.reduce((s, p) => s + p[1], 0) / P.length;
    let sxx = 0, sxy = 0, syy = 0;
    for (const [x, y] of P) { sxx += (x - cx) ** 2; sxy += (x - cx) * (y - cy); syy += (y - cy) ** 2; }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), dir = [Math.cos(th), Math.sin(th)], nrm = [-dir[1], dir[0]];
    return { cx, cy, dir, res: P.map(([x, y]) => Math.abs((x - cx) * nrm[0] + (y - cy) * nrm[1])) };
  };
  if (pts.length < BORDER_HIT) return null;
  const first = fit(pts), kept = pts.filter((p, i) => first.res[i] <= 2 * BORDER_FIT);
  if (kept.length < BORDER_HIT) return null;
  const { cx, cy, dir, res } = fit(kept);
  if (median(res) > BORDER_FIT) return null;
  const sd = [b[0] - a[0], b[1] - a[1]];
  if (Math.abs(sd[0] * dir[0] + sd[1] * dir[1]) / (Math.hypot(...sd) || 1) < Math.cos(8 * RAD)) return null;
  return [[cx, cy], dir];
}

function cross([c1, d1], [c2, d2]) {
  const det = d1[0] * -d2[1] - -d2[0] * d1[1];
  if (Math.abs(det) < 1e-9) return null;
  const rx = c2[0] - c1[0], ry = c2[1] - c1[1];
  const s = (rx * -d2[1] - -d2[0] * ry) / det;
  return [c1[0] + d1[0] * s, c1[1] + d1[1] * s];
}

// the outline q (TL, TR, BR, BL in g's pixels) -> moved out to the card's border where one shows (see above)
export function borderOut(g, w, h, q, mask = null, aspect = ASPECT) {
  const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4;
  const wid = (dist(q[0], q[1]) + dist(q[3], q[2])) / 2, hei = (dist(q[1], q[2]) + dist(q[0], q[3])) / 2;
  const lines = [], moving = [];
  for (let k = 0; k < 4; k++) {
    const a = q[k], b = q[(k + 1) % 4];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0];
    const ln = Math.hypot(nx, ny) || 1;
    nx /= ln; ny /= ln;
    if (((a[0] + b[0]) / 2 - cx) * nx + ((a[1] + b[1]) / 2 - cy) * ny < 0) { nx = -nx; ny = -ny; }
    const found = sideOut(g, w, h, a, b, [nx, ny], k % 2 === 0 ? hei : wid);
    moving.push(!!found);
    const d = [b[0] - a[0], b[1] - a[1]], dl = Math.hypot(...d) || 1;
    lines.push(found || [[a[0], a[1]], [d[0] / dl, d[1] / dl]]);
  }
  if (moving.filter(Boolean).length < BORDER_SIDES) return q;
  const corners = () => [0, 1, 2, 3].map(k => cross(lines[(k + 3) % 4], lines[k]));   // corner k = side k-1 meets side k
  let nq = corners();
  if (nq.some(p => !p)) return q;
  if (mask) {
    for (let k = 0; k < 4; k++) {
      if (moving[k] || !moving[(k + 2) % 4]) continue;
      const w2 = (dist(nq[0], nq[1]) + dist(nq[3], nq[2])) / 2, h2 = (dist(nq[1], nq[2]) + dist(nq[0], nq[3])) / 2;
      const across = k % 2 === 0 ? w2 * aspect : h2 / aspect;
      const [c, d] = lines[(k + 2) % 4];
      let nrm = [-d[1], d[0]];
      const mid = [(nq[k][0] + nq[(k + 1) % 4][0]) / 2, (nq[k][1] + nq[(k + 1) % 4][1]) / 2];
      if ((mid[0] - c[0]) * nrm[0] + (mid[1] - c[1]) * nrm[1] < 0) nrm = [-nrm[0], -nrm[1]];
      const now = (mid[0] - c[0]) * nrm[0] + (mid[1] - c[1]) * nrm[1];
      if (across <= now + 2) continue;
      const cand = [[c[0] + nrm[0] * across, c[1] + nrm[1] * across], d];
      const t0 = cross(lines[(k + 3) % 4], cand), t1 = cross(cand, lines[(k + 1) % 4]);
      if (!t0 || !t1 || support(mask, w, h, t0, t1) < BORDER_PLACE) continue;
      lines[k] = cand;
      nq = corners();
      if (nq.some(p => !p)) return q;
    }
  }
  if (nq.some(p => p[0] < -2 || p[0] > w + 1 || p[1] < -2 || p[1] > h + 1)) return q;
  const s1 = (dist(nq[0], nq[1]) + dist(nq[3], nq[2])) / 2, s2 = (dist(nq[1], nq[2]) + dist(nq[0], nq[3])) / 2;
  const ratio = Math.max(s1, s2) / Math.max(1e-6, Math.min(s1, s2));
  if (Math.abs(ratio - aspect) > aspect * ASPECT_TOL || !(area(q) < area(nq) && area(nq) <= 1.6 * area(q))) return q;
  if (!q.every(p => inside(p, nq))) return q;
  return nq;
}

// the bottom side moved out to the card's real edge (Oliver's video 21.11.2026, Web 0.9.11.107: a card in the hand, its
// dark border against a dark palm – the outline stopped on the type line / text box inside the card and the collector
// line lay outside it). Only the bottom (the collector line's side), only when right inside it is bright (a light box
// inside the card, not the card's own dark edge), right outside it dark, the band crossed dark and beyond it bright
// again (the hand, a sleeve – not a dark table), on a line with edge pixels: the FIRST such place between GROW_MIN and
// GROW_MAX of the card's height (a neighbour's border lies further). The outline stays card-shaped. Same steps and
// numbers as tools/web_quad.py grow_bottom; measured on the scene bench (no kind worse) + 43 video frames.
const GROW_MIN = 0.04, GROW_MAX = 0.12, GROW_SUP = 0.50, GROW_DARK = 90, GROW_STEP = 25, GROW_N = 13;
const medianUp = v => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

export function growBottom(g, w, h, q, mask, aspect = ASPECT) {
  if (!q) return q;
  const a = q[2], b = q[3];
  const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4;
  let nx = -(b[1] - a[1]), ny = b[0] - a[0];
  const ln = Math.hypot(nx, ny) || 1;
  nx /= ln; ny /= ln;
  if (((a[0] + b[0]) / 2 - cx) * nx + ((a[1] + b[1]) / 2 - cy) * ny < 0) { nx = -nx; ny = -ny; }
  const hei = (dist(q[1], q[2]) + dist(q[0], q[3])) / 2;
  const greyLine = (lo, hi) => {   // the grey at depths lo..hi-1 out (negative: in) at GROW_N places along the side
    const vals = [];
    for (let i = 0; i < GROW_N; i++) {
      const f = 0.12 + 0.76 * i / (GROW_N - 1);
      const px = a[0] + (b[0] - a[0]) * f, py = a[1] + (b[1] - a[1]) * f;
      for (let dd = lo; dd < hi; dd++) {
        const x = Math.round(px + nx * dd), y = Math.round(py + ny * dd);
        if (x >= 0 && x < w && y >= 0 && y < h) vals.push(g[y * w + x]);
      }
    }
    return vals;
  };
  const inner = greyLine(-4, -1), near = greyLine(1, 3);
  if (!inner.length || !near.length || medianUp(near) > GROW_DARK) return q;
  const far = Math.floor(GROW_MAX * hei), lo = Math.max(3, Math.ceil(GROW_MIN * hei)), sup = [];
  for (let d = 0; d <= far; d++) {   // only from just inside the smallest step on (time: ~ a tenth of the search)
    sup.push(d < lo - 2 ? 0 : support(mask, w, h, [a[0] + nx * d, a[1] + ny * d], [b[0] + nx * d, b[1] + ny * d]));
  }
  for (let d0 = lo; d0 <= far; d0++) {
    if (sup[d0] < GROW_SUP || sup[d0] < Math.max(...sup.slice(Math.max(0, d0 - 2), d0 + 3))) continue;
    let e = d0;   // an edge counts ± a few px (support's NEAR): the middle of the run with this support is the edge
    while (e + 1 <= far && sup[e + 1] === sup[d0]) e++;
    const d = Math.round((d0 + e) / 2);
    const band = greyLine(1, Math.max(2, d - 1)), beyond = greyLine(d + 2, d + 6);
    if (!band.length || beyond.length < GROW_N) continue;
    const bm = medianUp(band);
    if (bm > GROW_DARK || medianUp(inner) < bm + GROW_STEP || medianUp(beyond) < bm + GROW_STEP) continue;
    const n0 = [a[0] + nx * d, a[1] + ny * d], n1 = [b[0] + nx * d, b[1] + ny * d];
    const line = (p0, p1) => [p0, [p1[0] - p0[0], p1[1] - p0[1]]];
    const bot = line(n0, n1), br = cross(line(q[1], q[2]), bot), bl = cross(line(q[0], q[3]), bot);
    if (!br || !bl) return q;
    const nq = [[...q[0]], [...q[1]], br, bl];
    if (nq.some(p => p[0] < -2 || p[0] > w + 1 || p[1] < -2 || p[1] > h + 1)) return q;
    const s1 = (dist(nq[0], nq[1]) + dist(nq[3], nq[2])) / 2, s2 = (dist(nq[1], nq[2]) + dist(nq[0], nq[3])) / 2;
    const ratio = Math.max(s1, s2) / Math.max(1e-6, Math.min(s1, s2));
    if (Math.abs(ratio - aspect) > aspect * ASPECT_TOL || area(nq) > 1.6 * area(q)) return q;
    return nq;
  }
  return q;
}

// video/canvas -> quad in its pixels (hint = the page's frame rect in the same pixels: among several cards it wins)
export function find(src, sw, sh, hint = null, aspect = ASPECT) {
  const {g, w, h, f} = grey(src, sw, sh);
  const q = findIn(g, w, h, hint && [hint.x * f, hint.y * f, hint.w * f, hint.h * f], aspect);
  return q && q.map(([x, y]) => [x / f, y / f]);
}

// 3×3 homography with dst ~ H·src (4 point pairs), by Gaussian elimination with h33 = 1
export function homography(src, dst) {
  const A = [], bv = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); bv.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); bv.push(v);
  }
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [bv[c], bv[p]] = [bv[p], bv[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c || !A[c][c]) continue;
      const m = A[r][c] / A[c][c];
      for (let k = c; k < 8; k++) A[r][k] -= m * A[c][k];
      bv[r] -= m * bv[c];
    }
  }
  const h = bv.map((v, i) => v / A[i][i]);
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
}

let wsrc = null, wctx = null;

// part of the card (u, v in 0..1 of its width/height, may reach beyond) straightened into outW×outH (bilinear);
// srcData = {data, width, height} of the full picture (ImageData)
// 147 (lead 28.11.2026, labs/scan-live/runde: straightening the whole card was ~100 ms of a reading round at CPU 6×, and
// the lines are read from two or three strips of it): `parts` = [[x0, y0, x1, y1], …] in output pixels – only those are
// computed now, the rest of the picture stays transparent until warpRest() fills it in (the fingerprint and the loupe
// ask for it, scanner.js). Every pixel is computed by warpPixels from its own x, y alone, so a pixel has the same bytes
// whether it comes with a part, with the rest or with the whole picture (test/warpparts.test.js)
let pending = null;   // the picture whose rest is not computed yet
export function warpPart(srcData, quad, u0, v0, u1, v1, outW, outH, parts = null) {
  const out = new ImageData(outW, outH);
  if (parts) for (const [x0, y0, x1, y1] of parts) warpPixels(out.data, outW, outH, srcData, quad, u0, v0, u1, v1, x0, y0, x1, y1);
  else warpPixels(out.data, outW, outH, srcData, quad, u0, v0, u1, v1);
  pending = parts ? {out, srcData, quad, u0, v0, u1, v1, outW, outH} : null;
  if (!wsrc) {
    wsrc = document.createElement("canvas");
    wctx = wsrc.getContext("2d", {willReadFrequently: true});
  }
  wsrc.width = outW; wsrc.height = outH;
  wctx.putImageData(out, 0, 0);
  return wsrc;
}
// the rest of the picture warpPart(…, parts) left out, into the same canvas -> true when there was one
export function warpRest() {
  if (!pending) return false;
  const p = pending;
  pending = null;
  warpPixels(p.out.data, p.outW, p.outH, p.srcData, p.quad, p.u0, p.v0, p.u1, p.v1);
  wctx.putImageData(p.out, 0, 0);
  return true;
}
// the pixels x0..x1-1 × y0..y1-1 of the output (RGBA bytes in o) that are not computed yet (alpha 0)
export function warpPixels(o, outW, outH, srcData, quad, u0, v0, u1, v1, x0 = 0, y0 = 0, x1 = outW, y1 = outH) {
  const H = homography([[0, 0], [1, 0], [1, 1], [0, 1]], quad);   // card (u, v) -> picture
  const {data, width: iw, height: ih} = srcData;
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(outW, x1); y1 = Math.min(outH, y1);
  for (let y = y0; y < y1; y++) {
    const v = v0 + (v1 - v0) * (y + 0.5) / outH;
    for (let x = x0; x < x1; x++) {
      const j = (y * outW + x) * 4;
      if (o[j + 3]) continue;
      const u = u0 + (u1 - u0) * (x + 0.5) / outW;
      const den = H[6] * u + H[7] * v + H[8];
      const sx = (H[0] * u + H[1] * v + H[2]) / den - 0.5, sy = (H[3] * u + H[4] * v + H[5]) / den - 0.5;
      const sx0 = Math.min(iw - 2, Math.max(0, Math.floor(sx))), sy0 = Math.min(ih - 2, Math.max(0, Math.floor(sy)));
      const fx = Math.min(1, Math.max(0, sx - sx0)), fy = Math.min(1, Math.max(0, sy - sy0));
      const i00 = (sy0 * iw + sx0) * 4, i10 = i00 + 4, i01 = i00 + iw * 4, i11 = i01 + 4;
      for (let c = 0; c < 3; c++) {
        o[j + c] = (data[i00 + c] * (1 - fx) + data[i10 + c] * fx) * (1 - fy) + (data[i01 + c] * (1 - fx) + data[i11 + c] * fx) * fy;
      }
      o[j + 3] = 255;
    }
  }
}
