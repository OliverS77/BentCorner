// Sphere reader ("Kugel"): the pairing code as a punched band wound four times round a turning sphere – only a camera
// watching it turn reads it, a screenshot shows the front half only. Port of labs/webapp/stripcode/sphere.py, variant
// A (12 sample frames, lead 04.11.2026), checked step by step against web/scan/test/sphere.fixture.json
// (make_sphere_vectors.py). Pure – no DOM; the camera loop and the worker sit around it.
//
// The band: 72 cells of 4 forms (gap · hole · ring · bar, 2 bits each = the 8 + 10 bytes of stripcode's f5), feed
// holes along one edge and two edge lines – those are data-independent and give the turning angle. The desktop turns
// the sphere at a known speed: in frame t the angle is φ + ω·t, so one number φ (plus the phone's pose, the same for
// the whole video) places the band in every frame. After about a turn: candidates for φ and the roll, a fit over a
// sample of frames, the cells averaged over all frames, Reed-Solomon decides.
//
// Two steps differ from Python (no OpenCV): finding the sphere (a small gradient Hough instead of cv2.HoughCircles,
// the last frame's circle as the start, the outline as a thin line most rays agree on – reads at least as often as
// Python, which leans on cv2.HoughCircles' rough circle; cv2.fitEllipse itself is ported) and the roll (block
// matching at the sphere's centre instead of Farneback flow) – the fixture checks them with tolerances, the rest
// exactly.

import * as rscode from "./rscode.js";
import { mask } from "./stripmask.js";

export const TURNS = 4, TH0 = 0.1, TH1 = 0.9, TILT = 0.35, N = 72, V_DATA = 0.12, V_FEED = -0.5, EDGE = 0.72;
export const OUTLINE = 1.03;          // the outline's radius / the sphere's
export const PERIOD = 4.0;            // s per turn – the desktop turns the sphere steadily, always the same way
export const SAMPLE = 12, CAND_MAX = 10, CAND_STEP = 1.0;   // variant A
const HOLE_WEIGHT = 3, EXACT_OUTLINE = true, BOTH_MODELS = true;
const PERSP_GRID = [-0.3, -0.2, -0.1, 0.0, 0.1, 0.2, 0.3];
const MAX_ROLL = 25 * (Math.PI / 180), MAX_PERSP = 0.35, MAX_SHIFT = 8.0;
const TAU = 2 * Math.PI, DEG = Math.PI / 180;
const K_SPIRAL = TURNS * 2 * Math.PI / ((TH1 - TH0) * Math.PI);   // dφ/dθ of the spiral
const pmod = (a, n) => ((a % n) + n) % n;                          // Python's % (never negative)

// ---------- the band on the sphere ----------
const spiralTh = t => Math.PI * (TH0 + (TH1 - TH0) * t);
const spiralPh = t => TURNS * 2 * Math.PI * t;

const TAB_M = 20000;
const T_TAB = new Float64Array(TAB_M), S_TAB = new Float64Array(TAB_M);
{
  const step = 1 / (TAB_M - 1);
  for (let i = 0; i < TAB_M; i++) T_TAB[i] = i * step;
  T_TAB[TAB_M - 1] = 1;
  let s = 0, thp = spiralTh(0), php = spiralPh(0);
  for (let i = 1; i < TAB_M; i++) {
    const th = spiralTh(T_TAB[i]), ph = spiralPh(T_TAB[i]);
    const a = th - thp, b = Math.sin(thp) * (ph - php);
    s += Math.sqrt(a * a + b * b);
    S_TAB[i] = s;
    thp = th; php = ph;
  }
}

// np.interp (xp ascending): clamped at both ends
function interp(x, xp, fp) {
  const n = xp.length;
  if (!(x > xp[0])) return fp[0];
  if (x >= xp[n - 1]) return fp[n - 1];
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xp[mid] <= x) lo = mid; else hi = mid;
  }
  return (fp[hi] - fp[lo]) / (xp[hi] - xp[lo]) * (x - xp[lo]) + fp[lo];
}

export const LENGTH = S_TAB[TAB_M - 1];   // band length (sphere radius = 1)
export const PITCH = LENGTH / N;          // one cell along the band

// Which band slot carries data cell j: the 4 cells of byte b go to slots a quarter turn apart.
export const ORDER = (() => {
  const pools = [[], [], [], []];
  for (let i = 0; i < N; i++) {
    const ph = pmod(spiralPh(interp((i + 0.5) * PITCH, S_TAB, T_TAB)), TAU);
    pools[Math.floor(ph / (Math.PI / 2))].push(i);
  }
  const order = new Array(N).fill(0);
  for (let b = 0; b < N / 4; b++) {
    for (let k = 0; k < 4; k++) {
      let q = 0;
      for (let j = 1; j < 4; j++) if (pools[(k + j) % 4].length > pools[(k + q) % 4].length) q = j;
      q = pools[k % 4].length ? k % 4 : (k + q) % 4;
      order[b * 4 + k] = pools[q].shift();
    }
  }
  return order;
})();

// Band coordinates (u along in cells, v across) -> the point on the unit sphere before turning (x, y up, z).
function bandLocal(u, v) {
  const t = interp(u * PITCH, S_TAB, T_TAB);
  const th = spiralTh(t), ph = spiralPh(t), sn = Math.sin(th);
  const nrm = Math.sqrt(1.0 + (sn * K_SPIRAL) ** 2);
  const th2 = th + v * PITCH * (sn * K_SPIRAL / nrm);
  const ph2 = ph - v * PITCH * (1.0 / nrm) / Math.max(sn, 0.2);
  return [Math.sin(th2) * Math.cos(ph2), Math.cos(th2), Math.sin(th2) * Math.sin(ph2)];
}

// sphere (local) -> view: turn about the axis, then tip the axis towards the camera. Row-major 3 × 3.
function rotation(rot) {
  const c = Math.cos(rot), s = Math.sin(rot), ct = Math.cos(TILT), st = Math.sin(TILT);
  return [c, 0, s, st * s, ct, -st * c, -ct * s, st, ct * c];
}

function turn(R, p) {
  return [R[0] * p[0] + R[1] * p[1] + R[2] * p[2], R[3] * p[0] + R[4] * p[1] + R[5] * p[2],
          R[6] * p[0] + R[7] * p[1] + R[8] * p[2]];
}

export function bandPoint(u, v, rot) {
  return turn(rotation(rot), bandLocal(u, v));
}

// data-independent marks: feed holes (one per cell) and the two edges – each with its paper neighbours
const MARK_HOLES = [], MARK_EDGES = [], PAPER_HOLES = [], PAPER_EDGES = [];
for (let i = 0; i < N; i++) MARK_HOLES.push(bandLocal(i + 0.5, V_FEED));
for (const v of [-EDGE, EDGE]) for (let i = 0; i < 2 * N; i++) MARK_EDGES.push(bandLocal(i * 0.5, v));
for (let i = 0; i < N; i++) PAPER_HOLES.push(bandLocal(i + 0.0, V_FEED));
for (const v of [-EDGE - 0.25, EDGE + 0.25]) for (let i = 0; i < 2 * N; i++) PAPER_EDGES.push(bandLocal(i * 0.5, v));

function visible(R, pts) {
  const out = [];
  for (const p of pts) {
    const q = turn(R, p);
    if (q[2] > 0.35) out.push(q[0], q[1], q[2]);
  }
  return Float64Array.from(out);
}

const MARKS = new Map();
// The marks at an angle, the visible ones: {hm, hp, em, ep} as flat xyz (holes/paper, edges/paper). Cached by the
// angle to 5 decimals like Python (the first angle seen with a key stands for it).
export function marks(rot) {
  const key = Math.round(pmod(rot, TAU) * 1e5);
  let m = MARKS.get(key);
  if (!m) {
    const R = rotation(rot);
    m = { hm: visible(R, MARK_HOLES), hp: visible(R, PAPER_HOLES), em: visible(R, MARK_EDGES), ep: visible(R, PAPER_EDGES) };
    if (MARKS.size > 20000) MARKS.clear();
    MARKS.set(key, m);
  }
  return m;
}

// ---------- the sphere in the photo ----------
// G = {cx, cy, A: [a00, a01, a10, a11], pose: null | [roll, px, py, exact]}: centre + the 2 × 2 map from the sphere's
// (x right, y down) to pixels; pose = the phone's roll, then a perspective x/(1 + px·x + py·y), exact: the slanted
// circle put back onto the outline.
export function geo(cx, cy, k, a = 1.0, b = null, ang = 0.0) {
  if (b === null) return { cx, cy, A: [k, 0, 0, k], pose: null };
  const t = ang * DEG, c = Math.cos(t), s = Math.sin(t), p = a * k, q = b * k;
  return { cx, cy, A: [c * c * p + s * s * q, c * s * (p - q), c * s * (p - q), s * s * p + c * c * q], pose: null };
}

export const shifted = (G, dx, dy) => ({ ...G, cx: G.cx + dx, cy: G.cy + dy });
export const posed = (G, pose) => ({ ...G, pose: [...pose] });

const PERSP = new Map();
// The unit circle under v = u / (1 + q·u) is an ellipse: centre e and S = ((I − qqᵀ)/k)^½ put it back onto the unit
// circle (sphere.py _persp_outline). -> [ex, ey, s00, s01, s10, s11]
export function perspOutline(px, py) {
  const kx = Math.round(px * 1e6) / 1e6, ky = Math.round(py * 1e6) / 1e6, key = kx + "," + ky;
  let r = PERSP.get(key);
  if (!r) {
    const m00 = 1 - kx * kx, m01 = -kx * ky, m11 = 1 - ky * ky, det = m00 * m11 - m01 * m01;
    const i00 = m11 / det, i01 = -m01 / det, i11 = m00 / det;
    const ex = -(i00 * kx + i01 * ky), ey = -(i01 * kx + i11 * ky);
    const k = 1 + kx * (i00 * kx + i01 * ky) + ky * (i01 * kx + i11 * ky);
    const a = m00 / k, b = m01 / k, d = m11 / k;   // symmetric square root of [[a, b], [b, d]]
    const sd = Math.sqrt(Math.max(a * d - b * b, 1e-24)), tt = Math.sqrt(a + d + 2 * sd);
    r = [ex, ey, (a + sd) / tt, b / tt, b / tt, (d + sd) / tt];
    if (PERSP.size > 50000) PERSP.clear();
    PERSP.set(key, r);
  }
  return r;
}

// G -> the numbers one projection needs (computed once per score call)
function proj(G) {
  const P = { cx: G.cx, cy: G.cy, a: G.A[0], b: G.A[1], c: G.A[2], d: G.A[3], roll: 0, cr: 1, sr: 0, persp: false,
              px: 0, py: 0, exact: false, s: null };
  if (G.pose) {
    const [roll, px, py] = G.pose, exact = G.pose.length > 3 ? G.pose[3] : EXACT_OUTLINE;
    if (roll) { P.roll = roll; P.cr = Math.cos(roll); P.sr = Math.sin(roll); }
    if (px || py) {
      P.persp = true; P.px = px; P.py = py;
      if (exact) { P.exact = true; P.s = perspOutline(px, py); }
    }
  }
  return P;
}

// sphere point (x right, y up) -> [X, Y] pixel
function project(P, x3, y3) {
  let x = x3, y = -y3;
  if (P.roll) { const xx = P.cr * x - P.sr * y; y = P.sr * x + P.cr * y; x = xx; }
  if (P.persp) {
    const w = 1 + P.px * x + P.py * y;
    x /= w; y /= w;
    if (P.exact) {
      const s = P.s;
      x -= s[0]; y -= s[1];
      const xx = s[2] * x + s[3] * y; y = s[4] * x + s[5] * y; x = xx;
    }
  }
  return [P.cx + P.a * x + P.b * y, P.cy + P.c * x + P.d * y];
}

export function toImage(p, G) {
  return project(proj(G), p[0], p[1]);
}

// bilinear sample of a frame {g, w, h} (NaN outside, like sphere.py _bilinear)
function bil(f, X, Y) {
  const { g, w, h } = f;
  if (!(X >= 0 && Y >= 0 && X < w - 1 && Y < h - 1)) return NaN;
  const x0 = X | 0, y0 = Y | 0, fx = X - x0, fy = Y - y0, o = y0 * w + x0;
  return (g[o] * (1 - fx) + g[o + 1] * fx) * (1 - fy) + (g[o + w] * (1 - fx) + g[o + w + 1] * fx) * fy;
}

// mean brightness at the marks pts (flat xyz), the ones inside the frame; NaN if none
function meanAt(f, pts, P) {
  const { g, w, h } = f;
  let s = 0, n = 0;
  for (let i = 0; i < pts.length; i += 3) {
    let x = pts[i], y = -pts[i + 1];
    if (P.roll) { const xx = P.cr * x - P.sr * y; y = P.sr * x + P.cr * y; x = xx; }
    if (P.persp) {
      const ww = 1 + P.px * x + P.py * y;
      x /= ww; y /= ww;
      if (P.exact) {
        const q = P.s;
        x -= q[0]; y -= q[1];
        const xx = q[2] * x + q[3] * y; y = q[4] * x + q[5] * y; x = xx;
      }
    }
    const X = P.cx + P.a * x + P.b * y, Y = P.cy + P.c * x + P.d * y;
    if (!(X >= 0 && Y >= 0 && X < w - 1 && Y < h - 1)) continue;
    const x0 = X | 0, y0 = Y | 0, fx = X - x0, fy = Y - y0, o = y0 * w + x0;
    s += (g[o] * (1 - fx) + g[o + 1] * fx) * (1 - fy) + (g[o + w] * (1 - fx) + g[o + w + 1] * fx) * fy;
    n++;
  }
  return n ? s / n : NaN;
}

// How well the marks sit on ink (and their neighbours on paper) at angle rot: ink minus paper, holes weighted.
export function score(f, G, rot, bright) {
  const m = marks(rot), P = proj(G);
  const dh = meanAt(f, m.hm, P) - meanAt(f, m.hp, P);
  const de = meanAt(f, m.em, P) - meanAt(f, m.ep, P);
  const d = (HOLE_WEIGHT * dh + de) / (1 + HOLE_WEIGHT) * 2;
  return bright ? d : -d;
}

// ---------- cells ----------
const PROBE = 0.28;                                   // f5: where a cell is felt above and below its centre
const PROBES_C = [[0, 0], [-0.05, 0], [0.05, 0]];
const PROBES_R = [[0, -PROBE], [-0.05, -PROBE], [0.05, -PROBE], [0, PROBE], [-0.05, PROBE], [0.05, PROBE]];
const CELL_C = PROBES_C.map(([du, dv]) => Array.from({ length: N }, (_, i) => bandLocal(i + 0.5 + du, V_DATA + dv)));
const CELL_R = PROBES_R.map(([du, dv]) => Array.from({ length: N }, (_, i) => bandLocal(i + 0.5 + du, V_DATA + dv)));
const CELL_FACE = Array.from({ length: N }, (_, i) => bandLocal(i + 0.5, V_DATA));

function nanmeanOver(f, P, R, sets, i) {
  let s = 0, n = 0;
  for (const set of sets) {
    const q = turn(R, set[i]);
    const [X, Y] = project(P, q[0], q[1]);
    const v = bil(f, X, Y);
    if (v === v) { s += v; n++; }
  }
  return n ? s / n : NaN;
}

// Per band slot: centre and above/below brightness, how squarely it faces the camera (0 = edge-on).
export function cellFeatures(f, G, rot) {
  const R = rotation(rot), P = proj(G);
  const c = new Float64Array(N), r = new Float64Array(N), face = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    c[i] = nanmeanOver(f, P, R, CELL_C, i);
    r[i] = nanmeanOver(f, P, R, CELL_R, i);
    face[i] = turn(R, CELL_FACE[i])[2];
  }
  return { c, r, face };
}

// How squarely each slot ever faces the camera over a whole turn (some are only ever seen slanted).
export const BEST_FACE = (() => {
  const best = new Float64Array(N).fill(-Infinity);
  for (let k = 0; k < 360; k++) {
    const R = rotation(k * (TAU / 359));
    for (let i = 0; i < N; i++) best[i] = Math.max(best[i], turn(R, CELL_FACE[i])[2]);
  }
  return best;
})();

// numpy's percentile ("linear") of an ascending array
function pctSorted(a, q) {
  const idx = q / 100 * (a.length - 1), lo = Math.floor(idx), t = idx - lo;
  if (lo + 1 >= a.length) return a[a.length - 1];
  const x = a[lo], y = a[lo + 1], d = y - x;
  return t >= 0.5 ? y - d * (1 - t) : x + d * t;
}

function nanmedian(a) {
  const v = Float64Array.from(Array.from(a).filter(x => x === x)).sort();
  if (!v.length) return NaN;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

// stripcode.py _seeds("f5"): where the four forms sit in (centre, above/below), ink scaled 0..1 – one set per
// sharpness (0, 0.12, 0.2, 0.3 module units of blur); measured in Python, the fixture checks them.
const SEEDS = [
  [[0, 0], [1, 0.9877952941176462], [0, 0.9935458823529417], [1, 0]],
  [[-0.0000010625930572684865, 0.0006074278744363138], [1.0821797099462043, 0.6661815671825158],
   [0.40713348330260873, 0.6009518390989579], [0.7977493160799449, 0.13516259520722587]],
  [[-0.00035877447169190935, 0.01398723001858956], [1.1103549640733512, 0.7081853555354222],
   [0.6964684007403612, 0.563323374574357], [0.7042507930620353, 0.32320975826885334]],
  [[-0.005164092194206673, 0.03749203419871248], [1.0839212901361763, 0.8344518352677346],
   [0.7790954910682389, 0.6372113870198614], [0.6215588480533031, 0.45982033668695393]],
];
export const CHASE = [0, 1, 2, 3, 4, 6, 8, 10, 12];   // how many of the least sure cells try their second choice
const F5_SEED = 0x51A7;

function argsortAsc(a) {
  return Array.from(a, (_, i) => i).sort((i, j) => a[i] - a[j] || i - j);
}

// Each cell's (centre, above/below) -> candidate readings {val, second, sure}, one per seed set (stripcode
// _classify): ink scaled between the faint and the strong tenth, four groups found by k-means in this very picture,
// named by what they are (gap faintest, hole strongest, the ring reaches further above/below than its centre).
export function classify(centre, rim, bright) {
  const n = centre.length, f = new Float64Array(2 * n);
  for (let i = 0; i < n; i++) { f[2 * i] = bright ? centre[i] : -centre[i]; f[2 * i + 1] = bright ? rim[i] : -rim[i]; }
  const srt = Float64Array.from(f).sort();
  const lo = pctSorted(srt, 10), hi = pctSorted(srt, 90), span = Math.max(hi - lo, 1e-6);
  for (let i = 0; i < f.length; i++) f[i] = (f[i] - lo) / span;
  const out = [];
  for (const seed of SEEDS) {
    const c = seed.map(p => [...p]);
    const lab = new Int32Array(n), d = Array.from({ length: n }, () => new Float64Array(4));
    for (let it = 0; it < 8; it++) {
      for (let i = 0; i < n; i++) {
        let best = 0;
        for (let k = 0; k < 4; k++) {
          const a = f[2 * i] - c[k][0], b = f[2 * i + 1] - c[k][1];
          d[i][k] = a * a + b * b;
          if (d[i][k] < d[i][best]) best = k;
        }
        lab[i] = best;
      }
      for (let k = 0; k < 4; k++) {
        let s0 = 0, s1 = 0, m = 0;
        for (let i = 0; i < n; i++) if (lab[i] === k) { s0 += f[2 * i]; s1 += f[2 * i + 1]; m++; }
        if (m) c[k] = [s0 / m, s1 / m];
      }
    }
    const total = c.map(p => p[0] + p[1]);
    let gap = 0, hole = 0;
    for (let k = 1; k < 4; k++) { if (total[k] < total[gap]) gap = k; if (total[k] > total[hole]) hole = k; }
    const rest = [0, 1, 2, 3].filter(k => k !== gap && k !== hole);
    if (rest.length !== 2) continue;
    const [bar, ring] = rest.slice().sort((a, b) => (c[a][1] - c[a][0]) - (c[b][1] - c[b][0]));
    const name = new Int32Array(4);
    name[gap] = 0; name[hole] = 1; name[ring] = 2; name[bar] = 3;
    const val = Array.from(lab, k => name[k]);
    if (out.some(o => o.val.every((x, i) => x === val[i]))) continue;
    const second = [], sure = [];
    for (let i = 0; i < n; i++) {
      const o = argsortAsc(d[i]);
      second.push(name[o[1]]);
      sure.push(d[i][o[1]] - d[i][o[0]]);
    }
    out.push({ val, second, sure });
  }
  return out;
}

// Collected (centre, above/below) per slot -> payload (Uint8Array) or null: 4-form classifying, the least sure cells
// tried with their second choice, slots back into data order, unmasked, Reed-Solomon.
export function decodeBand(c, r, bright) {
  for (let i = 0; i < c.length; i++) if (c[i] !== c[i] || r[i] !== r[i]) return null;
  const m = mask(2 * N, F5_SEED);
  for (const { val, second, sure } of classify(c, r, bright)) {
    const order = argsortAsc(sure);
    for (const k of CHASE) {
      const v = val.slice();
      for (let j = 0; j < k; j++) v[order[j]] = second[order[j]];
      const block = new Uint8Array(18);
      for (let j = 0; j < N; j++) {
        const x = v[ORDER[j]];
        for (const [bit, b] of [[2 * j, (x >> 1) & 1], [2 * j + 1, x & 1]]) {
          if (bit < 144 && (b ^ m[bit])) block[bit >> 3] |= 1 << (7 - (bit & 7));
        }
      }
      try {
        return Uint8Array.from(rscode.decode(block, 10));
      } catch (e) {
        continue;
      }
    }
  }
  return null;
}

// ---------- finding the sphere ----------
// Gaussian blur (σ 1.5, 11 taps, borders mirrored like OpenCV's REFLECT_101) of the box x0..x1 × y0..y1 of an 8-bit
// frame -> {g: Float32Array of the whole frame size, w, h}; only the box is valid (the buffers are reused from frame
// to frame – rays() reads inside the box only).
const GK = (() => {
  const k = [];
  let s = 0;
  for (let i = -5; i <= 5; i++) { const v = Math.exp(-(i * i) / (2 * 1.5 * 1.5)); k.push(v); s += v; }
  return k.map(v => v / s);
})();
const [K0, K1, K2, K3, K4, K5, K6, K7, K8, K9, K10] = GK;
const refl = (i, n) => (i < 0 ? -i : i >= n ? 2 * n - 2 - i : i);
let BLUR_TMP = new Float32Array(0), BLUR_OUT = new Float32Array(0);

function blurBox(f, x0, y0, x1, y1) {
  const { g, w, h } = f;
  x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(w, Math.ceil(x1)); y1 = Math.min(h, Math.ceil(y1));
  if (BLUR_TMP.length !== w * h) { BLUR_TMP = new Float32Array(w * h); BLUR_OUT = new Float32Array(w * h); }
  const tmp = BLUR_TMP, out = BLUR_OUT;
  const ya = Math.max(0, y0 - 5), yb = Math.min(h, y1 + 5);
  const xa = Math.max(x0, 5), xb = Math.min(x1, w - 5);   // inside: no mirroring needed
  for (let y = ya; y < yb; y++) {
    const row = y * w;
    for (let x = x0; x < x1; x++) {
      if (x === xa && xa < xb) {
        for (; x < xb; x++) {
          const o = row + x;
          tmp[o] = K0 * g[o - 5] + K1 * g[o - 4] + K2 * g[o - 3] + K3 * g[o - 2] + K4 * g[o - 1] + K5 * g[o] +
                   K6 * g[o + 1] + K7 * g[o + 2] + K8 * g[o + 3] + K9 * g[o + 4] + K10 * g[o + 5];
        }
        if (x >= x1) break;
      }
      let s = 0;
      for (let k = -5; k <= 5; k++) s += GK[k + 5] * g[row + refl(x + k, w)];
      tmp[row + x] = s;
    }
  }
  for (let y = y0; y < y1; y++) {
    if (y >= 5 && y < h - 5) {
      const w1 = w, w2 = 2 * w, w3 = 3 * w, w4 = 4 * w, w5 = 5 * w;
      for (let x = x0, o = y * w + x0; x < x1; x++, o++) {
        out[o] = K0 * tmp[o - w5] + K1 * tmp[o - w4] + K2 * tmp[o - w3] + K3 * tmp[o - w2] + K4 * tmp[o - w1] + K5 * tmp[o] +
                 K6 * tmp[o + w1] + K7 * tmp[o + w2] + K8 * tmp[o + w3] + K9 * tmp[o + w4] + K10 * tmp[o + w5];
      }
      continue;
    }
    for (let x = x0; x < x1; x++) {
      let s = 0;
      for (let k = -5; k <= 5; k++) s += GK[k + 5] * tmp[refl(y + k, h) * w + x];
      out[y * w + x] = s;
    }
  }
  return { g: out, w, h };
}

// The rough circle when there is no last one: gradient Hough at half size – every strong edge votes along its
// gradient for the centre, then the radius the most edges agree on. -> {cx, cy, r} or null
function hough(f) {
  const { g, w, h } = f, w2 = w >> 1, h2 = h >> 1;
  const s = new Float32Array(w2 * h2);
  for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) {
    const o = 2 * y * w + 2 * x;
    s[y * w2 + x] = (g[o] + g[o + 1] + g[o + w] + g[o + w + 1]) / 4;
  }
  const b = new Float32Array(w2 * h2);   // 3 × 3 box: takes out the screen grid and noise
  for (let y = 1; y < h2 - 1; y++) for (let x = 1; x < w2 - 1; x++) {
    let t = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) t += s[(y + dy) * w2 + x + dx];
    b[y * w2 + x] = t / 9;
  }
  const gx = new Float32Array(w2 * h2), gy = new Float32Array(w2 * h2), mag = new Float32Array(w2 * h2);
  const hist = new Uint32Array(1024);
  for (let y = 2; y < h2 - 2; y++) for (let x = 2; x < w2 - 2; x++) {
    const i = y * w2 + x;
    const ax = b[i - w2 + 1] + 2 * b[i + 1] + b[i + w2 + 1] - b[i - w2 - 1] - 2 * b[i - 1] - b[i + w2 - 1];
    const ay = b[i + w2 - 1] + 2 * b[i + w2] + b[i + w2 + 1] - b[i - w2 - 1] - 2 * b[i - w2] - b[i - w2 + 1];
    gx[i] = ax; gy[i] = ay; mag[i] = Math.sqrt(ax * ax + ay * ay);
    hist[Math.min(1023, mag[i] | 0)]++;
  }
  let need = Math.floor(0.06 * (w2 - 4) * (h2 - 4)), thr = 1023;   // the strongest 6 %
  while (thr > 8 && need > 0) need -= hist[thr--];
  thr = Math.max(thr, 8);
  const rmin = 20, rmax = Math.floor(0.55 * Math.min(w, h) / 2);
  const acc = new Float32Array(w2 * h2), edges = [];
  for (let y = 2; y < h2 - 2; y++) for (let x = 2; x < w2 - 2; x++) {
    const i = y * w2 + x;
    if (mag[i] <= thr) continue;
    const ux = gx[i] / mag[i], uy = gy[i] / mag[i];
    edges.push(x, y, ux, uy);
    for (const sg of [1, -1]) for (let r = rmin; r <= rmax; r++) {
      const cx = Math.round(x + sg * ux * r), cy = Math.round(y + sg * uy * r);
      if (cx < 0 || cy < 0 || cx >= w2 || cy >= h2) break;
      acc[cy * w2 + cx]++;
    }
  }
  let best = -1, bx = 0, by = 0;
  for (let y = 1; y < h2 - 1; y++) for (let x = 1; x < w2 - 1; x++) {
    let t = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) t += acc[(y + dy) * w2 + x + dx];
    if (t > best) { best = t; bx = x; by = y; }
  }
  if (best < 30) return null;
  const rh = new Float64Array(rmax + 2);
  for (let k = 0; k < edges.length; k += 4) {
    const dx = edges[k] - bx, dy = edges[k + 1] - by, dd = Math.sqrt(dx * dx + dy * dy);
    if (dd < rmin || dd > rmax) continue;
    if (Math.abs((dx * edges[k + 2] + dy * edges[k + 3]) / dd) < 0.9) continue;   // not facing the centre
    rh[Math.round(dd)]++;
  }
  let br = 0, bv = -1;
  for (let r = rmin; r <= rmax; r++) {
    const v = rh[r - 1] + 2 * rh[r] + rh[r + 1];
    if (v > bv) { bv = v; br = r; }
  }
  if (bv < 20) return null;
  return { cx: 2 * bx + 0.5, cy: 2 * by + 0.5, r: 2 * br };
}

// the median (numpy's: the mean of the two middle ones for an even count); reorders v
function medianInPlace(v) {
  const n = v.length, k = n >> 1, m = kth(v, k);
  if (n % 2) return m;
  let lower = -Infinity;   // after the selection everything before k is ≤ v[k]: the lower middle is their largest
  for (let i = 0; i < k; i++) if (v[i] > lower) lower = v[i];
  return (lower + m) / 2;
}

// k-th smallest (0-based) – quickselect in place: afterwards v[i] ≤ v[k] for i < k and ≥ for i > k
function kth(v, k) {
  let lo = 0, hi = v.length - 1;
  while (lo < hi) {
    const p = v[(lo + hi) >> 1];
    let i = lo, j = hi;
    while (i <= j) {
      while (v[i] < p) i++;
      while (v[j] > p) j--;
      if (i <= j) { const t = v[i]; v[i] = v[j]; v[j] = t; i++; j--; }
    }
    if (k <= j) hi = j; else if (k >= i) lo = i; else return v[k];
  }
  return v[k];
}

// OpenCV's fitEllipse (fitEllipseNoDirect, OpenCV 4.x) – the same three least-squares steps (checked in numpy against
// cv2 to 4e-5 px): general conic with the constant fixed, centre from its derivative, axes refitted round that centre.
// -> {cx, cy, M (xᵀMx = 1 around the centre), axes [a, b] (half), G (the 2 × 2 map of the unit circle onto it)} or null
function lstsq(rows, rhs, m) {   // normal equations (full rank here; OpenCV's SVD gives the same solution)
  const AtA = Array.from({ length: m }, () => new Array(m).fill(0)), Atb = new Array(m).fill(0);
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    for (let p = 0; p < m; p++) {
      Atb[p] += r[p] * rhs[i];
      for (let q = 0; q < m; q++) AtA[p][q] += r[p] * r[q];
    }
  }
  return gauss(AtA, Atb);
}

function fitEllipse(P) {
  const n = P.length / 2;
  if (n < 5) return null;
  const f32 = Math.fround;
  let sx = 0, sy = 0;
  for (let i = 0; i < n; i++) { sx = f32(sx + f32(P[2 * i])); sy = f32(sy + f32(P[2 * i + 1])); }
  const cx = f32(sx / n), cy = f32(sy / n);
  let s = 0;
  for (let i = 0; i < n; i++) s += Math.abs(f32(f32(P[2 * i]) - cx)) + Math.abs(f32(f32(P[2 * i + 1]) - cy));
  const scale = 100 / (s > 1.1920929e-7 ? s : 1.1920929e-7);
  const X = new Float64Array(n), Y = new Float64Array(n);
  for (let i = 0; i < n; i++) { X[i] = f32(f32(P[2 * i]) - cx) * scale; Y[i] = f32(f32(P[2 * i + 1]) - cy) * scale; }
  const rows = [], b = [];
  for (let i = 0; i < n; i++) { rows.push([-X[i] * X[i], -Y[i] * Y[i], -X[i] * Y[i], X[i], Y[i]]); b.push(10000); }
  const g = lstsq(rows, b, 5);
  if (!g) return null;
  const c0 = gauss([[2 * g[0], g[2]], [g[2], 2 * g[1]]], [g[3], g[4]]);
  if (!c0) return null;
  const rows3 = [], ones = [];
  for (let i = 0; i < n; i++) {
    const dx = X[i] - c0[0], dy = Y[i] - c0[1];
    rows3.push([dx * dx, dy * dy, dx * dy]); ones.push(1);
  }
  const h = lstsq(rows3, ones, 3);
  if (!h) return null;
  const ang = -0.5 * Math.atan2(h[2], h[1] - h[0]);
  const t = Math.abs(h[2]) > 1e-8 ? h[2] / Math.sin(-2 * ang) : h[1] - h[0];
  let r2 = Math.abs(h[0] + h[1] - t), r3 = Math.abs(h[0] + h[1] + t);
  if (r2 > 1e-8) r2 = Math.sqrt(2 / r2);
  if (r3 > 1e-8) r3 = Math.sqrt(2 / r3);
  let w = f32(r2 * 2 / scale), hh = f32(r3 * 2 / scale), deg = f32(ang * 180 / Math.PI);
  if (w > hh) { const tmp = w; w = hh; hh = tmp; deg = f32(90 + ang * 180 / Math.PI); }
  if (deg < -180) deg += 360;
  if (deg > 360) deg -= 360;
  const ex = f32(c0[0] / scale + cx), ey = f32(c0[1] / scale + cy);
  if (!(Number.isFinite(ex) && Number.isFinite(ey) && Number.isFinite(w) && Number.isFinite(hh)) || !(w > 0 && hh > 0)) return null;
  // geo(x0, y0, 1, w/2, h/2, ang) like sphere.py, and M = G⁻² for the distances in rays()
  const G = geo(ex, ey, 1.0, w / 2, hh / 2, deg).A, dt = G[0] * G[3] - G[1] * G[2];
  const i00 = G[3] / dt, i01 = -G[1] / dt, i11 = G[0] / dt;   // G symmetric: inverse symmetric
  const M = [i00 * i00 + i01 * i01, i00 * i01 + i01 * i11, i01 * i01 + i11 * i11];
  return { cx: ex, cy: ey, M, axes: [w / 2, hh / 2], G };
}

function gauss(a, b) {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    if (Math.abs(m[p][c]) < 1e-12) return null;
    [m[c], m[p]] = [m[p], m[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const k = m[r][c] / m[c][c];
      if (k) for (let j = c; j <= n; j++) m[r][j] -= k * m[c][j];
    }
  }
  return m.map((row, i) => row[n] / row[i]);
}

// fit, drop the worst (100 − keep) % by distance to the ellipse, `passes` times, fit again
function trimFit(P, keep, passes) {
  for (let pass = 0; pass < passes; pass++) {
    const e = fitEllipse(P);
    if (!e || Math.min(...e.axes) * 2 < 20) return null;
    const n = P.length / 2, err = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const x = P[2 * i] - e.cx, y = P[2 * i + 1] - e.cy;
      err[i] = Math.abs(Math.sqrt(e.M[0] * x * x + 2 * e.M[1] * x * y + e.M[2] * y * y) - 1);
    }
    const lim = pctSorted(Float64Array.from(err).sort(), keep), kept = [];
    for (let i = 0; i < n; i++) if (err[i] <= lim) kept.push(P[2 * i], P[2 * i + 1]);
    P = Float64Array.from(kept);
  }
  return fitEllipse(P);
}

const RAYS = 180, RAD_N = 140;
const RAY_COS = Float64Array.from({ length: RAYS }, (_, i) => Math.cos(i * (TAU / RAYS)));
const RAY_SIN = Float64Array.from({ length: RAYS }, (_, i) => Math.sin(i * (TAU / RAYS)));
const SIDE = 0.06;              // a line's sides are felt this far (radii) from it
const PAPER = 0.5;              // ... and must both be nearer the paper than the ink (share of paper → ink)
const LINE_REL = 0.4, LINE_MIN = 0.25;   // a line: ≥ 0.4 of its ray's strongest and ≥ 0.25 of the median ray's
const TRIES = 150, ENOUGH = 0.85, ON_CIRCLE = 0.04, NEAR_CIRCLE = 0.08, MIN_RAYS = 30, REFINE = 0.08;

// How far ink stands out at s[j] against BOTH sides (3 samples each, from d on) – a step such as a screen's edge gives
// nothing; NaN where a side is not paper (> sideMax: the dark around a phone's screen is no paper).
function lineAt(s, n, j, d, sideMax) {
  if (j - d - 2 < 0 || j + d + 2 >= n) return NaN;
  const L = (s[j - d] + s[j - d - 1] + s[j - d - 2]) / 3, R = (s[j + d] + s[j + d + 1] + s[j + d + 2]) / 3;
  const m = Math.max(L, R);
  return m > sideMax ? NaN : s[j] - m;
}

// The outline from a rough circle (own way, not sphere.py's – which takes the outermost run of ink on each ray and
// misses the faint outline when a ray leaves a phone's screen): on 180 rays over 0.85–1.4 r every thin line with paper
// on both sides is a candidate; the circle most rays agree on (tried from triples of rays a third of a turn apart) –
// only the outline closes all the way round, band lines, the screen's edge and noise do not; per ray the candidate
// nearest it, an ellipse through those (worst fifth dropped twice); then once more from that ellipse's own centre: on
// each ray the strongest line within ±8 % of it, to a fraction of a step, and the ellipse through those (worst tenth
// dropped twice). -> G (the sphere, not its outline), "few" (too few rays agree: the rough circle will do) or null.
function rays(f, rough) {
  const { cx, cy, r } = rough, R0 = 1.45 * r;
  const b = blurBox(f, cx - R0 - 3, cy - R0 - 3, cx + R0 + 4, cy + R0 + 4);
  // theme and paper from inside the sphere (0.15–0.75 r): the ink is the minority there
  const inner = [];
  for (let i = 0; i < RAYS; i += 2) for (let k = 0; k < 16; k++) {
    const rr = (0.15 + 0.04 * k) * r, v = bil(b, cx + RAY_COS[i] * rr, cy + RAY_SIN[i] * rr);
    if (v === v) inner.push(v);
  }
  if (inner.length < 50) return null;
  const sv = Float64Array.from(inner).sort(), p5 = pctSorted(sv, 5), p50 = pctSorted(sv, 50), p95 = pctSorted(sv, 95);
  const bright = p50 < (p5 + p95) / 2, sg = bright ? 1 : -1;   // s = sg · grey: ink high
  const paper = sg * p50, sideMax = paper + PAPER * (sg * (bright ? p95 : p5) - paper);

  const r0 = 0.85 * r, step = (1.4 * r - r0) / (RAD_N - 1), d = Math.max(2, Math.round(SIDE * r / step));
  const line = new Float64Array(RAYS * RAD_N), rayMax = new Float64Array(RAYS), s = new Float64Array(RAD_N);
  for (let i = 0; i < RAYS; i++) {
    for (let j = 0; j < RAD_N; j++) s[j] = sg * bil(b, cx + RAY_COS[i] * (j * step + r0), cy + RAY_SIN[i] * (j * step + r0));
    let mx = 0;
    for (let j = 0; j < RAD_N; j++) { const v = lineAt(s, RAD_N, j, d, sideMax); line[i * RAD_N + j] = v; if (v > mx) mx = v; }
    rayMax[i] = mx;
  }
  const floor = LINE_MIN * medianInPlace(Float64Array.from(rayMax));
  const cand = [], byRay = Array.from({ length: RAYS }, () => []);
  for (let i = 0; i < RAYS; i++) {
    const thr = Math.max(floor, LINE_REL * rayMax[i]);
    for (let j = 1; j < RAD_N - 1; j++) {
      const v = line[i * RAD_N + j];
      if (!(v > thr) || !(v >= line[i * RAD_N + j - 1]) || !(v >= line[i * RAD_N + j + 1])) continue;
      const rr = j * step + r0;
      byRay[i].push(cand.length / 2);
      cand.push(cx + RAY_COS[i] * rr, cy + RAY_SIN[i] * rr);
    }
  }
  if (cand.length / 2 < MIN_RAYS) return "few";

  // the circle most rays agree on (a fixed sequence of tries: the same frame gives the same circle)
  let seed = 12345, best = -1, bc = null;
  const rnd = k => { seed = (seed * 1103515245 + 12345) >>> 0; return seed % k; };
  const third = Math.round(RAYS / 3), wobble = Math.floor(RAYS / 9), tol = ON_CIRCLE * r;
  for (let it = 0; it < TRIES; it++) {
    const i0 = rnd(RAYS), ids = [i0, (i0 + third + rnd(wobble)) % RAYS, (i0 + 2 * third + rnd(wobble)) % RAYS];
    if (ids.some(i => !byRay[i].length)) continue;
    const [p, q, u] = ids.map(i => byRay[i][rnd(byRay[i].length)]);
    const ax = cand[2 * p], ay = cand[2 * p + 1], bx = cand[2 * q], by = cand[2 * q + 1], qx = cand[2 * u], qy = cand[2 * u + 1];
    const D = 2 * (ax * (by - qy) + bx * (qy - ay) + qx * (ay - by));
    if (Math.abs(D) < 1e-9) continue;
    const a2 = ax * ax + ay * ay, b2 = bx * bx + by * by, q2 = qx * qx + qy * qy;
    const ux = (a2 * (by - qy) + b2 * (qy - ay) + q2 * (ay - by)) / D, uy = (a2 * (qx - bx) + b2 * (ax - qx) + q2 * (bx - ax)) / D;
    const rc = Math.hypot(ax - ux, ay - uy);
    if (rc < 0.85 * r || rc > 1.4 * r || Math.hypot(ux - cx, uy - cy) > 0.35 * r) continue;
    let n = 0;
    for (let i = 0; i < RAYS; i++)
      for (const k of byRay[i]) if (Math.abs(Math.hypot(cand[2 * k] - ux, cand[2 * k + 1] - uy) - rc) < tol) { n++; break; }
    if (n > best) { best = n; bc = [ux, uy, rc]; }
    if (best >= ENOUGH * RAYS) break;   // nearly every ray agrees: no other circle can beat it by much
  }
  if (!bc || best < MIN_RAYS) return "few";
  const pts = [], near = NEAR_CIRCLE * bc[2];
  for (let i = 0; i < RAYS; i++) {
    let bk = -1, bd = near;
    for (const k of byRay[i]) {
      const dd = Math.abs(Math.hypot(cand[2 * k] - bc[0], cand[2 * k + 1] - bc[1]) - bc[2]);
      if (dd < bd) { bd = dd; bk = k; }
    }
    if (bk >= 0) pts.push(cand[2 * bk], cand[2 * bk + 1]);
  }
  const e1 = trimFit(Float64Array.from(pts), 80, 2);
  if (!e1) return null;

  // once more from the ellipse's own centre, finer: the strongest line within ±REFINE of it on each ray
  const R1 = Math.max(...e1.axes) * 1.15, st = 0.5, pts2 = [];
  // (the first blur still lies in the buffer – blurred again only when the box reaches beyond it)
  const inside = Math.abs(e1.cx - cx) + R1 <= R0 && Math.abs(e1.cy - cy) + R1 <= R0;
  const b2 = inside ? b : blurBox(f, e1.cx - R1 - 3, e1.cy - R1 - 3, e1.cx + R1 + 4, e1.cy + R1 + 4);
  for (let i = 0; i < RAYS; i++) {
    const ux = RAY_COS[i], uy = RAY_SIN[i];
    const rho = 1 / Math.sqrt(e1.M[0] * ux * ux + 2 * e1.M[1] * ux * uy + e1.M[2] * uy * uy);
    const dd = Math.max(2, Math.round(SIDE * rho / st)), a0 = rho * (1 - REFINE) - (dd + 3) * st;
    const n = Math.ceil(2 * REFINE * rho / st) + 2 * dd + 6, sr = new Float64Array(n), lv = new Float64Array(n).fill(NaN);
    for (let j = 0; j < n; j++) sr[j] = sg * bil(b2, e1.cx + ux * (a0 + j * st), e1.cy + uy * (a0 + j * st));
    for (let j = dd + 2; j < n - dd - 2; j++) lv[j] = lineAt(sr, n, j, dd, sideMax);
    let bj = -1, bv = floor;
    for (let j = dd + 3; j < n - dd - 3; j++) if (lv[j] > bv && lv[j] >= lv[j - 1] && lv[j] >= lv[j + 1]) { bv = lv[j]; bj = j; }
    if (bj < 0) continue;
    const ym = lv[bj - 1], yp = lv[bj + 1], den = ym - 2 * lv[bj] + yp;
    const off = den < 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (ym - yp) / den)) : 0;
    const rr = a0 + (bj + off) * st;
    pts2.push(e1.cx + ux * rr, e1.cy + uy * rr);
  }
  const e = pts2.length / 2 >= MIN_RAYS ? trimFit(Float64Array.from(pts2), 90, 2) : e1;
  if (!e) return null;
  const [ha, hb] = e.axes;
  if (Math.min(ha, hb) < 0.7 * Math.max(ha, hb) || Math.min(ha, hb) * 2 < 20) return null;
  return { cx: e.cx, cy: e.cy, A: e.G.map(v => v / OUTLINE), pose: null };
}

// The sphere in a frame {g, w, h} -> G or null. hint: the last frame's G (its outline is the rough circle; the
// Hough only when there is none or it no longer fits).
export function findSphere(f, hint = null) {
  if (hint) {
    const r = Math.sqrt(Math.abs(hint.A[0] * hint.A[3] - hint.A[1] * hint.A[2])) * OUTLINE;
    const G = rays(f, { cx: hint.cx, cy: hint.cy, r });
    if (G && G !== "few") return G;
  }
  const rough = hough(f);
  if (!rough) return null;
  const G = rays(f, rough);
  if (G === "few") return geo(rough.cx, rough.cy, rough.r / OUTLINE);
  return G;
}

// ---------- the roll: which way the front moves ----------
// Direction (rad) of the motion at the sphere's centre from frame a to frame b: block matching at half size in the
// disc of 0.45 radii, ±12 px (half size), a parabola through the neighbours for the fraction.
const FLOW_R = 12;
function half(f) {
  const { g, w, h } = f, w2 = w >> 1, h2 = h >> 1, s = new Float32Array(w2 * h2);
  for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) {
    const o = 2 * y * w + 2 * x;
    s[y * w2 + x] = (g[o] + g[o + 1] + g[o + w] + g[o + w + 1]) / 4;
  }
  return { s, w2, h2 };
}

export function flowAngle(a, b, G) {
  // b's half size is kept on b for the next pair (it is the next a); a's is dropped (memory: frames are kept)
  const A = a._half || half(a), B = half(b), { w2, h2 } = A;
  a._half = null;
  b._half = B;
  const rr = Math.sqrt(Math.abs(G.A[0] * G.A[3] - G.A[1] * G.A[2])) * 0.45 / 2;
  const cx = (G.cx - 0.5) / 2, cy = (G.cy - 0.5) / 2;
  const pts = [];
  for (let y = Math.ceil(cy - rr); y <= cy + rr; y++) for (let x = Math.ceil(cx - rr); x <= cx + rr; x += 2) {
    if ((x - cx) ** 2 + (y - cy) ** 2 >= rr * rr) continue;
    if (x - FLOW_R < 0 || y - FLOW_R < 0 || x + FLOW_R >= w2 || y + FLOW_R >= h2) continue;
    pts.push(y * w2 + x);
  }
  if (pts.length < 20) return NaN;
  const n = 2 * FLOW_R + 1, cost = new Float64Array(n * n);
  let best = 0;
  for (let dy = -FLOW_R; dy <= FLOW_R; dy++) for (let dx = -FLOW_R; dx <= FLOW_R; dx++) {
    const off = dy * w2 + dx;
    let s = 0;
    for (const p of pts) s += Math.abs(B.s[p + off] - A.s[p]);
    const k = (dy + FLOW_R) * n + dx + FLOW_R;
    cost[k] = s;
    if (s < cost[best]) best = k;
  }
  const by = Math.floor(best / n), bx = best % n;
  const par = (l, c, r) => (l - 2 * c + r > 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (l - r) / (l - 2 * c + r))) : 0);
  const fx = bx > 0 && bx < n - 1 ? par(cost[best - 1], cost[best], cost[best + 1]) : 0;
  const fy = by > 0 && by < n - 1 ? par(cost[best - n], cost[best], cost[best + n]) : 0;
  const mx = bx - FLOW_R + fx, my = by - FLOW_R + fy;
  if (!mx && !my) return NaN;
  return Math.atan2(my, mx);
}

// ---------- reading over the video ----------
const det2 = A => Math.abs(A[0] * A[3] - A[1] * A[2]);

// φ and the phone's pose for the whole video, one outline model: coordinate descent on the marks' fit summed over a
// sample of the frames. -> [fit, φ, [roll, px, py, exact], [dx, dy]]
export function fitVideoModel(frames, phi, omega, bright, pose, shift, sample, exact) {
  const pick = frames.filter((_, i) => i % Math.max(1, Math.floor(frames.length / sample)) === 0);
  const lim = MAX_SHIFT * Math.sqrt(det2(pick[0].G.A)) / 150 * 1.5;
  let cur = [phi, pose[0], pose[1], pose[2], shift[0], shift[1]];
  const bounds = [null, MAX_ROLL, MAX_PERSP, MAX_PERSP, lim, lim];
  const fit = v => {
    let s = 0, n = 0;
    for (const fr of pick) {
      const x = score(fr, posed(shifted(fr.G, v[4], v[5]), [v[1], v[2], v[3], exact]), v[0] + omega * fr.t, bright);
      if (x === x) { s += x; n++; }
    }
    return n ? s / n : NaN;
  };
  let best = fit(cur);
  if (exact) {
    // the outline is kept exactly: no centre shift; the slant first on a coarse grid
    bounds[4] = bounds[5] = 0.0;
    cur[4] = cur[5] = 0.0;
    best = fit(cur);
    for (const qx of PERSP_GRID) for (const qy of PERSP_GRID) {
      const v = cur.slice();
      v[2] = qx; v[3] = qy;
      const s = fit(v);
      if (s > best) { best = s; cur = v; }
    }
  }
  for (const steps of [[3 * DEG, 3 * DEG, 0.05, 0.05, 2.0, 2.0], [1 * DEG, 1 * DEG, 0.015, 0.015, 0.7, 0.7],
                       [0.3 * DEG, 0.3 * DEG, 0.005, 0.005, 0.3, 0.3]]) {
    for (let it = 0; it < 4; it++) {
      let moved = false;
      for (let i = 0; i < 6; i++) for (const d of [-steps[i], steps[i]]) {
        const v = cur.slice();
        v[i] = bounds[i] === null ? v[i] + d : Math.min(bounds[i], Math.max(-bounds[i], v[i] + d));
        const s = fit(v);
        if (s > best) { best = s; cur = v; moved = true; }
      }
      if (!moved) break;
    }
  }
  return [best, cur[0], [cur[1], cur[2], cur[3], exact], [cur[4], cur[5]]];
}

export function fitVideo(frames, phi, omega, bright, pose = [0, 0, 0], shift = [0, 0], sample = SAMPLE) {
  const a = fitVideoModel(frames, phi, omega, bright, pose, shift, sample, true);
  if (!BOTH_MODELS) return a.slice(1);
  const b = fitVideoModel(frames, phi, omega, bright, pose, shift, sample, false);
  return (a[0] >= b[0] ? a : b).slice(1);
}

// argsort descending with NaN first (numpy's argsort puts NaN last, sphere.py reverses it)
function argsortDesc(a) {
  return Array.from(a, (_, i) => i).sort((i, j) => {
    const x = a[i], y = a[j];
    if (x !== x || y !== y) return (x !== x ? 0 : 1) - (y !== y ? 0 : 1) || j - i;
    return y - x || j - i;
  });
}

const wrapDiff = d => pmod(d + Math.PI, TAU) - Math.PI;

export class Reader {
  // period: s per turn (known: the desktop turns it); every: read every few frames once about a turn is in
  constructor({ period = PERIOD, every = 10, keepTurns = 3 } = {}) {
    this.omega = TAU / period;
    this.frames = [];        // {g, w, h, G, t}
    this.bright = null;
    this.shift = [0, 0];
    this.pose = [0, 0, 0];
    this.flow = [];          // direction of the motion at the centre per frame pair – the phone's roll
    this.prev = null;
    this.every = every;
    this.keepTurns = keepTurns;   // older frames are dropped (memory; the bench reads within 12 s = 3 turns)
    this.n = 0;
    this.hyp = [];
  }

  // (φ, pose) to start fitVideo from: the roll from the motion ± a few degrees, for each a φ scan at 1° steps over a
  // sample of frames.
  candidates(rolls = [-8, -4, 0, 4, 8], top = 2, sample = SAMPLE) {
    const fl = this.flow.filter(x => x === x);
    const rFlow = fl.length ? nanmedian(fl) : 0.0;
    const pick = this.frames.filter((_, i) => i % Math.max(1, Math.floor(this.frames.length / sample)) === 0);
    const out = [];
    const nc = Math.round(360 / CAND_STEP);
    for (const dr of rolls) {
      const roll = rFlow + dr * DEG;
      if (Math.abs(roll) > MAX_ROLL) continue;
      const sc = new Float64Array(nc);
      for (const fr of pick) {
        const Gr = posed(fr.G, [roll, 0.0, 0.0]);
        for (let i = 0; i < nc; i++) sc[i] += score(fr, Gr, i * CAND_STEP * DEG + this.omega * fr.t, this.bright);
      }
      const mine = [];
      for (const i of argsortDesc(sc).slice(0, 20)) {
        if (mine.length >= top) break;
        const c = i * CAND_STEP * DEG;
        if (mine.every(o => Math.abs(wrapDiff(c - o[0])) > 5 * DEG)) mine.push([c, [roll, 0.0, 0.0], sc[i]]);
      }
      out.push(...mine);
    }
    out.sort((a, b) => b[2] - a[2]);
    return out.slice(0, CAND_MAX).map(o => [o[0], o[1]]);
  }

  // One camera frame {data (8-bit gray), width, height} at t seconds -> payload (Uint8Array) or null.
  add(gray, t) {
    this.n++;
    const f = { g: Uint8Array.from(gray.data.subarray(0, gray.width * gray.height)), w: gray.width, h: gray.height };
    const last = this.frames.length ? this.frames[this.frames.length - 1].G : null;
    const G = findSphere(f, last);
    if (!G) return null;
    if (this.bright === null) {   // dark or light theme: the band's ink is the minority inside the sphere
      const rr = Math.sqrt(det2(G.A)), hist = new Uint32Array(256);
      let n = 0;
      for (let y = Math.max(0, Math.floor(G.cy - rr)); y <= Math.min(f.h - 1, G.cy + rr); y++)
        for (let x = Math.max(0, Math.floor(G.cx - rr)); x <= Math.min(f.w - 1, G.cx + rr); x++)
          if ((x - G.cx) ** 2 + (y - G.cy) ** 2 < (rr * 0.8) ** 2) { hist[f.g[y * f.w + x]]++; n++; }
      const at = k => { let s = 0; for (let v = 0; v < 256; v++) { s += hist[v]; if (s > k) return v; } return 255; };
      const pct = q => {
        const idx = q / 100 * (n - 1), lo = Math.floor(idx), tt = idx - lo, x = at(lo), y = at(Math.min(n - 1, lo + 1));
        return tt >= 0.5 ? y - (y - x) * (1 - tt) : x + (y - x) * tt;
      };
      this.bright = pct(50) < (pct(5) + pct(95)) / 2;
    }
    if (this.prev) {   // the front moves sideways (+x) as the sphere turns: its direction = the roll
      const a = flowAngle(this.prev, f, G);
      if (a === a) this.flow.push(a);
    }
    this.prev = f;
    f.G = G; f.t = t;
    this.frames.push(f);
    while (this.frames.length > 1 && this.omega * (t - this.frames[0].t) > this.keepTurns * TAU) this.frames.shift();
    if (this.n % this.every || this.omega * (t - this.frames[0].t) < TAU * 0.9) return null;
    return this.read();
  }

  // The cells over all frames for each candidate -> payload or null
  read() {
    this.hyp = this.candidates();
    for (const [phi0, pose0] of this.hyp) {
      const [phi, pose, shift] = fitVideo(this.frames, phi0, this.omega, this.bright, pose0, this.shift);
      const C = new Float64Array(N), Rr = new Float64Array(N), W = new Float64Array(N);
      for (const fr of this.frames) {
        const Gf = posed(shifted(fr.G, shift[0], shift[1]), pose);
        const { c, r, face } = cellFeatures(fr, Gf, phi + this.omega * fr.t);
        for (let i = 0; i < N; i++) {
          if (!(BEST_FACE[i] > 0.2)) continue;
          const w = Math.min(1, Math.max(0, (face[i] - 0.6 * BEST_FACE[i]) / (0.4 * Math.max(BEST_FACE[i], 1e-3)))) ** 2;
          if (c[i] !== c[i] || r[i] !== r[i] || !(w > 0)) continue;
          C[i] += w * c[i]; Rr[i] += w * r[i]; W[i] += w;
        }
      }
      if (!W.some(w => w > 0)) continue;
      let c = Array.from(C, (v, i) => (W[i] > 0 ? v / Math.max(W[i], 1e-9) : NaN));
      let r = Array.from(Rr, (v, i) => (W[i] > 0 ? v / Math.max(W[i], 1e-9) : NaN));
      const mc = nanmedian(c), mr = nanmedian(r);   // never seen: a neutral guess, Reed-Solomon corrects it
      c = c.map(v => (v === v ? v : mc));
      r = r.map(v => (v === v ? v : mr));
      const out = decodeBand(c, r, this.bright);
      if (out) {
        this.pose = pose; this.shift = shift;
        return out;
      }
    }
    return null;
  }
}
