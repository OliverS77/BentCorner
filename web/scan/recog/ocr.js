// Bent°Corner mobile scanner – reads the card's lines at fixed places, given by the game's profile (games/<game>.js):
// the name and the collector line (Magic: bottom left, number line + set line, e.g. "R 0262" / "ECL • EN"; one row
// for a card ID like Yu-Gi-Oh!'s "LOB-EN001"). The user holds the card in the frame, so no text
// detection is needed – only recognition (PP-OCRv4 rec, the model RapidOCR uses on the desktop). The rows are found by
// a cheap text profile inside each strip (a card never sits exactly in the frame). Same steps as the bench check
// (scratchpad policy/ocr_first.py): 240 bench frames, name + set + number -> 0 wrong.
// API (scanner.js): await init(ort, modelBytes, chars)
//   await read(video, rect, game, {isName(text), isLine(num, set)}) -> {name, num, set, bands} (texts, "" = none;
//   a one-row line comes as num, set "")
//   the strips reach a little past the frame (a card sits ~5–10 % off); up to 2 candidate rows per line are read, the
//   first one that makes sense (isName / isLine) wins
import { query } from "../logic/testhooks.js";
const H = 48;               // the model's input height (rec_img_shape 3×48×320)
const MAX_W = 640;           // the widest the model's input ever gets
// The widest input of THIS game (its profile's ocrMaxW, else MAX_W): a line wider than it is squeezed. A run costs in
// proportion to its width (labs/scan-live/option4: 5.1 ms per 100 px, no fixed part) and the name run is the widest.
// Magic reads the same at 480 as at 640 – 7 benches, 378 pictures, not one result differs, a reading ~10 % cheaper.
// Other games keep 640 until they are measured (long names). ?ocrmaxw=<320…640> sets it for measuring – no test hook,
// it works on bentcorner.app too (like ocrminw).
let maxW = MAX_W, askedMaxW = 0;
try { const q = Number(query().get("ocrmaxw")); if (query().has("ocrmaxw") && q >= 320 && q <= MAX_W) askedMaxW = q; } catch (e) { /* the game's */ }
export const maxWidthOf = game => askedMaxW || Math.max(320, Math.min(MAX_W, Number(game?.ocrMaxW) || MAX_W));
// the model's smallest input width: a narrower line is padded to it (PaddleOCR's own 320). T2 (lead 23.11.2026): it takes less
// (labs/scan-live/tempo1/width.out: 96…640 all run, the time grows with W) – ?ocrminw=<48…320> tries a smaller one. The URL only
// through logic/testhooks.js; "ocrminw" is no test hook – it works on bentcorner.app too (Oliver's later phone test), like loadcard
let MIN_W = 320;
try { const q = Number(query().get("ocrminw")); if (q >= 48 && q <= 320) MIN_W = q; } catch (e) { /* 320 */ }
const CARD_PX = 1000;       // the strips are looked at as if the card were this tall (phones film it at ~1000–1400)
const GRAD = 35;            // a "text" pixel: grey step to the pixel `step` to the right above this – first 1 (a sharp
const STEPS = [1, 2];       // picture: two thin lines stay apart), then 2 (a phone's picture: a letter's edge is spread
                            // over 2–3 pixels, with 1 not a single row is found – Oliver's lab photos, 2026-10-27)
const TRIES = 2;
// 148 (lead/Gordon 28.11.2026, labs/scan-live/plan2 + /cap: a card lying badly cost a phone 8–10 model runs a reading,
// 1.7–2.9 s for the collector line alone, and still ended as a question): at most LINE_RUNS_MAX model runs for the
// collector line in one reading, whatever is still untried – the name's runs are not counted. Bench (507 pictures:
// decision, card, way and the texts read; 4 sequences): nothing differs with 6; with 4 two counted cards became
// questions. A rule that left a place after a row pair without a number changed the way of 5 pictures – not built.
// out.stats.capped: the runs this reading did not make
export const LINE_RUNS_MAX = 6;
// 149 (lead/Gordon 28.11.2026, labs/scan-live/namen): the name is read from up to five row candidates until one reads as
// a name. A card whose name does not read (a sleeve, a saga's layout, small print) had all of them read, every round –
// half of the bench's model runs were name runs. At most NAME_RUNS_MAX of them in one reading. Bench (507 pictures:
// decision, card, way and the texts read; 4 sequences): nothing differs with 3 – in the sequences a name was found by
// the first or second run, never later; with 1 two counted cards were lost, with 2 one question changed.
// out.stats.nameCapped: the candidates this reading did not read
export const NAME_RUNS_MAX = 3;
// 142, the thick row (lead 27.11.2026, labs/scan-live/kasten: a black-bordered card on a dark mat – the outline ends at
// the text box, the card's black foot with the collector line lies under it. The line is still inside its strip (at
// 1.04–1.08 of the outline's height) but its two rows stand as ONE row band, taller than a row may be (0.036 against
// max 0.03) – thrown away, never read, and the rules text above it was read as „pairs“ instead. Gordon's phone pictures:
// the line read in 14 of 51 readings with an outline shorter than 1.35 : 1). Such a band – taller than one row, at most
// THICK_MAX rows, beginning under the outline's foot (THICK_FROM of its height), at least THICK_PX camera pixels tall
// (the same phone pictures made smaller in steps: read at 17 pixels and more, not at 12–13, once of two at 14 – and at
// 14 the tries cost a low picture sequence counts, labs/scan-live/kasten/h1), on a card at least THICK_CARD camera
// pixels tall (a recording at half size, cards ~330 tall: never read, and the tries cost it counts – h2; the phone's
// own picture shows a card 600 and more tall) – is kept while the rows are
// searched (no extra search) and, ONLY when
// the name was read and no place read a line, split at its thinnest row and read as the pair it is. What it reads counts
// by the unchanged rules (isLine, then name + line in scanner.js)
const THICK_MAX = 2.6, THICK_FROM = 0.97, THICK_PX = 16, THICK_CARD = 400;

let ort = null, session = null, chars = null, canvas = null, ctx = null;

function surface(w, h) {
  if (!canvas) {
    canvas = document.createElement("canvas");
    ctx = canvas.getContext("2d", {willReadFrequently: true});
  }
  canvas.width = w; canvas.height = h;
  return ctx;
}

// WebGPU (lead 23.11.2026; 145: the measuring package – only with ?gpu=ocr, scanner.js gpuRuntime): the session on ORT's WebGPU build; it
// fails (create, a run, the stall guard) -> wasm from then on until the page starts again – a log line, no reload, no loop.
// The lab (labs/scan-live/gpu): the same text as wasm, every width ~18 ms on a PC GPU; the first run builds the shaders
// (1.9 s on the PC) – warm() does it at the start, not on the first card. gpuRun(width) before a reading run on WebGPU
// and gpuRun(0) after it: scanner.js keeps a mark that outlives a blocked page (labs/scan-live/gpu3b)
let way = "wasm", wasmOrt = null, wasmModel = null, onGpuFail = null, onGpuRun = null, toWasmRun = null;
let gpuTurn = Promise.resolve();   // one WebGPU run at a time, see runOcr
export const runsOn = () => way;

export async function init(ortModule, model, charList, {gpu = null, gpuFailed = null, gpuRun = null} = {}) {
  chars = ["", ...charList, " "];   // CTC: 0 = blank, the model's dictionary, then the space
  wasmOrt = ortModule; way = "wasm"; onGpuFail = gpuFailed; onGpuRun = gpuRun;
  if (gpu) {
    // the bytes stay for the way back (the wasm runtime may hand them to its worker); only with ?gpu=ocr
    wasmModel = model.slice();
    try {
      session = await ortGuard(() => gpu.InferenceSession.create(model, {executionProviders: ["webgpu"], graphOptimizationLevel: "all"}),
                               {ms: ORT_CREATE_MS, what: "ocr session (webgpu)"});
      ort = gpu; way = "webgpu";
      return;
    } catch (e) { onGpuFail?.("ocr session", e); model = wasmModel; wasmModel = null; }
  }
  ort = ortModule;
  session = await ortGuard(() => ort.InferenceSession.create(model, {executionProviders: ["wasm"], graphOptimizationLevel: "all"}),
                            {ms: ORT_CREATE_MS, what: "ocr session"});
}

// a WebGPU step failed: the wasm session (once – readings meanwhile wait for the same switch)
function toWasm(what, e) {
  if (!toWasmRun) toWasmRun = (async () => {
    onGpuFail?.(what, e);
    const old = session; session = null; way = "wasm"; ort = wasmOrt;
    try { old?.release?.().catch(() => {}); } catch (x) { /* a hung one: dropped */ }
    const model = wasmModel; wasmModel = null;
    session = await ortGuard(() => ort.InferenceSession.create(model, {executionProviders: ["wasm"], graphOptimizationLevel: "all"}),
                             {ms: ORT_CREATE_MS, what: "ocr session"});
  })();
  return toWasmRun;
}
// on WebGPU: a run that fails switches to wasm and gives "" (this reading reads nothing) – never a stall to the page
async function runOcr(feeds, what, w = 0) {
  if (toWasmRun) await toWasmRun.catch(() => {});
  if (!session) return null;
  if (way !== "webgpu") return ortGuard(() => session.run(feeds()), {what});
  // one WebGPU run at a time: the warm-up may still be running when the first reading comes, and two runs inside the
  // runtime at once froze the page on the PC (labs/scan-live/gpu4/s1) – the next one waits for its turn
  const before = gpuTurn;
  let free;
  gpuTurn = new Promise(r => { free = r; });
  await before;
  try {
    if (toWasmRun) await toWasmRun.catch(() => {});
    if (!session) return null;
    if (way !== "webgpu") return await ortGuard(() => session.run(feeds()), {what});   // fell back while it waited
    if (w) onGpuRun?.(w);
    try { return await ortGuard(() => session.run(feeds()), {what: what + " (webgpu)"}); }
    catch (e) { await toWasm(what, e); return null; }
    finally { if (w) onGpuRun?.(0); }
  } finally { free(); }
}

export const ready = () => !!session;
// M1: the last runs ({part, W, ms, txt}) for the debug text; the model's input width of a box (as input() makes it)
const RUNS_KEPT = 20;
const runsLog = [];
export const lastRuns = () => runsLog.slice();
const widthOf = box => Math.max(MIN_W, Math.max(1, Math.min(maxW, Math.ceil(H * box[2] / box[3]))));

// S3 (lead 23.11.2026): one run on an empty line right after the session is up – the first run pays for bringing the
// runtime's kernels up; done here (off the page's thread, in ORT's worker) while the camera starts, not on the first card
export async function warm() {
  if (!session) return 0;
  const t0 = performance.now();
  await runOcr(() => ({[session.inputNames[0]]: new ort.Tensor("float32", new Float32Array(3 * H * MIN_W), [1, 3, H, MIN_W])}),
               "ocr warm-up");
  return performance.now() - t0;
}

// The watch on ORT (lead 23.11.2026): a create or run that doesn't come back is reported („… stalled“, e.stalled) instead of
// standing still – scanner.js then restarts the page (in 0.9.11.114–118 nothing ever did). Only a time limit: no queue,
// the steps run as before (a reading isn't held up while the fingerprint model is being created). Limits: a reading run
// ~0.8 s on Oliver's phone -> 15 s; creating a session (fingerprint ~4 s there) -> 60 s
export const ORT_RUN_MS = 15000, ORT_CREATE_MS = 60000;
export function ortGuard(fn, {ms = ORT_RUN_MS, what = "onnx runtime"} = {}) {
  let timer = null;
  const limit = new Promise((_, no) => {
    timer = setTimeout(() => no(Object.assign(new Error(`${what} stalled (${ms / 1000} s)`), {stalled: true, what})), ms);
  });
  return Promise.race([Promise.resolve().then(fn), limit]).finally(() => clearTimeout(timer));
}

// a strip of the card in grey (video pixels -> CARD_PX scale): {g, w, h, sx, sy, s}
function strip(video, rect, [fx0, fy0, fx1, fy1]) {
  const s = Math.min(1.5, CARD_PX / rect.h);
  const sx = rect.x + fx0 * rect.w, sy = Math.max(0, rect.y + fy0 * rect.h);
  const sw = (fx1 - fx0) * rect.w, sh = Math.min(video.videoHeight || video.height || Infinity, rect.y + fy1 * rect.h) - sy;
  const w = Math.max(2, Math.round(sw * s)), h = Math.max(2, Math.round(sh * s));
  const c = surface(w, h);
  c.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);
  const d = c.getImageData(0, 0, w, h).data;
  const g = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  return {g, w, h, sx, sy, s};
}

// text rows of a strip: share of "text" pixels per row, smoothed over 3 rows -> [[top, bottom) …] in strip rows
function bands({g, w, h}, thr, step) {
  const p = new Float32Array(h);
  for (let y = 0; y < h; y++) {
    let n = 0;
    for (let x = 0, i = y * w; x < w - step; x++, i++) if (Math.abs(g[i + step] - g[i]) > GRAD) n++;
    p[y] = n / (w - step);
  }
  const out = [];
  let start = -1;
  for (let y = 0; y <= h; y++) {
    const on = y < h && (p[y] + (y > 0 ? p[y - 1] : 0) + (y < h - 1 ? p[y + 1] : 0)) / 3 > thr;
    if (on && start < 0) start = y;
    if (!on && start >= 0) {
      let d = 0;
      for (let k = start; k < y; k++) d += p[k];
      out.push([start, y, d / (y - start)]);   // [top, bottom, mean text density]
      start = -1;
    }
  }
  return out;
}

// the strip's grey values stretched to its own range (2nd–98th percentile -> 0–255): a soft or dim phone picture
// (a sleeve, a black border, out of focus) has letter edges well under GRAD – Oliver's Roxxon Brutes (20.11.2026)
// showed no row at all. Only the row search uses it; the model still reads the picture as it is
export function stretch(st) {
  const {g} = st, hist = new Uint32Array(256);
  for (let i = 0; i < g.length; i++) hist[g[i]]++;
  const at = q => { let n = 0; for (let v = 0; v < 256; v++) if ((n += hist[v]) > q * g.length) return v; return 255; };
  const lo = at(0.02), hi = at(0.98);
  if (hi - lo < 8) return null;   // a flat strip: nothing to stretch (no text in it)
  const k = 255 / (hi - lo), out = new Uint8Array(g.length);
  for (let i = 0; i < g.length; i++) out[i] = Math.max(0, Math.min(255, (g[i] - lo) * k));
  return {...st, g: out};
}
// the row searches in order: the picture as it is (step 1, then 2 – see STEPS), then stretched (Magic web hotfix,
// 20.11.2026) – a later pass only adds rows the earlier ones didn't find, and is read only when those didn't make sense
const passes = st => {
  const s = stretch(st);
  return [...STEPS.map(k => [st, k]), ...(s ? STEPS.map(k => [s, k]) : [])];
};

export const _bands = (g, w, h, thr, step) => bands({g, w, h}, thr, step);   // tests only

// one text line (video pixels) -> the model's input (BGR like OpenCV, (x/255 - 0.5) / 0.5, padded to the width)
function input(video, x, y, w, h) {
  const rw = Math.max(1, Math.min(maxW, Math.ceil(H * w / h)));
  const W = Math.max(MIN_W, rw);
  const c = surface(rw, H);
  c.drawImage(video, x, y, w, h, 0, 0, rw, H);
  const d = c.getImageData(0, 0, rw, H).data;
  const out = new Float32Array(3 * H * W);   // zeros = the padding
  for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < rw; xx++) {
    const i = (yy * rw + xx) * 4, o = yy * W + xx;
    out[o] = d[i + 2] / 127.5 - 1;                 // B
    out[H * W + o] = d[i + 1] / 127.5 - 1;         // G
    out[2 * H * W + o] = d[i] / 127.5 - 1;         // R
  }
  return {x: out, W};
}

// CTC: best class per step, repeats merged, blanks dropped
async function recognize(video, box) {
  const {x, W} = input(video, ...box);
  const out = await runOcr(() => ({[session.inputNames[0]]: new ort.Tensor("float32", x, [1, 3, H, W])}), "ocr run", W);
  if (!out) return "";   // WebGPU failed: this one reads nothing, the next one runs on wasm
  const o = out[session.outputNames[0]];
  const [, T, C] = o.dims, d = o.data;   // 147: the output's array once (6625 classes a step – the same comparison)
  let text = "", prev = 0;
  for (let t = 0; t < T; t++) {
    let best = 0, bv = -1;
    for (let k = 0, at = t * C; k < C; k++) { const v = d[at + k]; if (v > bv) { bv = v; best = k; } }
    if (best && best !== prev) text += chars[best] || "";
    prev = best;
  }
  return text;
}

// a band of a strip -> the line's box in video pixels (padded; x range as card fractions). span: [first, last] text column
// of the band in strip pixels (textSpan) – the box then only that wide (+ a row's height each side), never wider than before
function lineBox(st, rect, [t, b], pad, fx0, fx1, span = null) {
  const p = (b - t) * pad;
  const y0 = st.sy + Math.max(0, t - p) / st.s, y1 = st.sy + Math.min(st.h, b + p) / st.s;
  let x0 = rect.x + fx0 * rect.w, x1 = rect.x + fx1 * rect.w;
  if (span) {
    const m = b - t;
    x0 = Math.max(x0, st.sx + (span[0] - m) / st.s);
    x1 = Math.min(x1, st.sx + (span[1] + 1 + m) / st.s);
    if (x1 - x0 < 2 * (y1 - y0)) { x0 = rect.x + fx0 * rect.w; x1 = rect.x + fx1 * rect.w; }   // nothing sensible: as before
  }
  return [x0, y0, x1 - x0, y1 - y0];
}

// T2 (lead 23.11.2026): the text's own width in a row band. A collector line fills a part of its strip only („0151 R“ in a
// strip a third of the card wide went in at W≈625; the model's time grows with W – labs/scan-live/tempo1/width.out).
// Columns with letter edges over the band's rows, in the picture as it is and stretched, both steps -> [first, last]
const SPAN_EDGES = 2;   // a column counts as text with at least this many edge pixels in the band
function textSpan(sts, [t, b]) {
  let first = Infinity, last = -1;
  for (const {g, w, h} of sts) for (const step of STEPS) {
    const col = new Uint16Array(w);
    for (let y = Math.max(0, t); y < Math.min(h, b); y++)
      for (let x = 0, i = y * w; x < w - step; x++, i++) if (Math.abs(g[i + step] - g[i]) > GRAD) col[x]++;
    for (let x = 0; x < w; x++) if (col[x] >= SPAN_EDGES) { if (x < first) first = x; if (x > last) last = x; }
  }
  return last < 0 ? null : [first, last];
}
export const _textSpan = (g, w, h, band) => textSpan([{g, w, h}], band);   // tests only

// 142: the row with the fewest letter edges in the middle of a band (30–70 % of its height) – where two rows that grew
// into one band part. The first such row when several are equally thin
function thinnest({g, w}, t, e, step) {
  let cut = -1, least = Infinity;
  for (let y = Math.round(t + (e - t) * 0.3); y <= Math.round(t + (e - t) * 0.7); y++) {
    let n = 0;
    for (let x = 0, i = y * w; x < w - step; x++, i++) if (Math.abs(g[i + step] - g[i]) > GRAD) n++;
    if (n < least) { least = n; cut = y; }
  }
  return cut;
}
export const _thinnest = (g, w, t, e, step) => thinnest({g, w}, t, e, step);   // tests only

// 147: the parts of the picture read() looks at for a card at `rect` – the name's strip and every place of the collector
// line, each as wide as its line boxes reach (lineBox: from the strip's left to the strip's right, for a line to the
// place's x1) -> [[x0, y0, x1, y1], …] in the picture's pixels. scanner.js straightens only these (with a few pixels
// around them) before the reading. Whoever makes read() look somewhere else adds it here
export function regions(rect, game) {
  const out = [];
  const add = ([fx0, fy0, fx1, fy1], x1 = fx1) => out.push([rect.x + fx0 * rect.w, rect.y + fy0 * rect.h,
                                                             rect.x + Math.max(fx1, x1) * rect.w, rect.y + fy1 * rect.h]);
  if (game.name) add(game.name.strip);
  for (const f of [].concat(game.line || [])) add(f.strip, f.x1 ?? f.strip[2]);
  return out;
}

export async function read(video, rect, game, {isName = () => true, isLine = () => true} = {}) {
  const NAME = game.name;
  const out = {name: "", num: "", set: "", bands: ""};   // bands: name rows / line pairs found – for the debug display
  if (!session) return out;
  maxW = maxWidthOf(game);
  // P8 (lead 22.11.2026): what one reading costs – recognizer runs, ms of the name part, the line part and of the runs
  // themselves (the rest is strips + row search); the debug display and the copied text show it, measured on the phone
  const st = {runs: 0, nameMs: 0, lineMs: 0, recMs: 0, capped: 0};
  out.stats = st;
  let lineRuns = 0;
  const rec = async (v, box, part) => {
    if (part !== "name") { if (lineRuns >= LINE_RUNS_MAX) { st.capped++; return ""; } lineRuns++; }   // 148: no run, nothing read
    const t = performance.now(); st.runs++;
    let txt = "";
    try { txt = await recognize(v, box); return txt; }
    finally {
      const ms = performance.now() - t; st.recMs += ms;
      // M1 (lead 23.11.2026): each run – part, the model's input width, ms, text – the debug text keeps the last RUNS_KEPT
      runsLog.push({part, W: widthOf(box), ms: Math.round(ms), txt: txt.slice(0, 16)});
      if (runsLog.length > RUNS_KEPT) runsLog.splice(0, runsLog.length - RUNS_KEPT);
    }
  };
  let tPart = performance.now();
  const ch = Math.min(1.5, CARD_PX / rect.h) * rect.h;   // the card's height in strip pixels
  const fits = (cfg, [t, b]) => b - t >= cfg.min * ch && b - t <= cfg.max * ch;
  // per step the best TRIES candidates – one already read (the same rows) isn't read twice
  const near = (a, b) => Math.abs(a[0] - b[0]) <= 2 && Math.abs(a[1] - b[1]) <= 2;
  const tries = (perStep, same, n = TRIES) => {
    const out = [];
    for (const found of perStep) for (const c of found.slice(0, n)) if (!out.some(o => same(o, c))) out.push(c);
    return out;
  };
  // name: the densest rows of a line's height first
  const ns = strip(video, rect, NAME.strip);
  const nb = tries(passes(ns).map(([st, s]) => bands(st, NAME.thr, s).filter(b => fits(NAME, b)).sort((a, b) => b[2] - a[2])), near);
  let nameRuns = 0;
  for (const band of nb) {
    if (nameRuns >= NAME_RUNS_MAX) { st.nameCapped = nb.length - nameRuns; break; }   // 149: the candidates left stay unread
    nameRuns++;
    const txt = await rec(video, lineBox(ns, rect, band, NAME.pad, NAME.strip[0], NAME.strip[2]), "name");
    if (!out.name || isName(txt)) out.name = txt;
    if (isName(txt)) break;
  }
  // collector line: two rows close together (number line, set line), from the bottom up – or one row; a profile may
  // give several places for it (game.line as a list: Yu-Gi-Oh!'s code right under the art, else left, else bottom),
  // tried in order until one reads as a line
  st.nameMs = performance.now() - tPart;
  tPart = performance.now();
  let found = 0;
  // V1 (lead 26.11.2026, P0 labs/scan-live/zeile-p0: in 42 of 283 counted bench pictures the first place read the right
  // line without its first letter – „0151“ / „SH·EN“ for „R0151“ / „MSH·EN“ – then 1–4 pairs of rules text above it,
  // and only then the next place read the whole line): a pair read WITH digits that is no line, and another place
  // follows -> that place first; this place's other pairs (the rules text) come after it. Nothing is left unread
  let ok = false;
  const later = [], thick = [];
  const readPairs = async (fs, fss, FOOT, place, pairs, more) => {
    for (let k = 0; k < pairs.length; k++) {
      const [a, b] = pairs[k];
      const num = await rec(video, lineBox(fs, rect, a, FOOT.pad, FOOT.strip[0], FOOT.x1, textSpan(fss, a)), "num" + place);
      // … and a number row without a single digit (rules text, a smudge) gets no run for its set row: no line reads so
      const set = b && /\d|[oO]{2}/.test(num) ? await rec(video, lineBox(fs, rect, b, FOOT.pad, FOOT.strip[0], FOOT.x1, textSpan(fss, b)), "set" + place) : "";
      ok = isLine(num, set);
      if (!out.num || ok) { out.num = num; out.set = set; }
      if (ok) return;
      if (more && /\d|[oO]{2}/.test(num)) { later.push([fs, fss, FOOT, place, pairs.slice(k + 1)]); return; }
    }
  };
  const FOOTS = [].concat(game.line);
  for (const FOOT of FOOTS) {
    const fs = strip(video, rect, FOOT.strip);
    const fss = [fs, stretch(fs)].filter(Boolean);   // T2: the text's width from both
    const pairs = tries(passes(fs).map(([st, s]) => {
      const all = bands(st, FOOT.thr, s), fb = all.filter(b => fits(FOOT, b));
      if ((FOOT.rows ?? 2) === 2) for (const b of all) {   // 142: a band of two rows grown together, under the outline's foot
        const hh = b[1] - b[0];
        if (rect.h >= THICK_CARD && hh > FOOT.max * ch && hh <= THICK_MAX * FOOT.max * ch && hh / fs.s >= THICK_PX
            && (fs.sy + b[0] / fs.s - rect.y) / rect.h >= THICK_FROM && !thick.some(t => t.FOOT === FOOT)) thick.push({fs, fss, FOOT, b, st, s});
      }
      if (FOOT.rows === 1) return fb.map(b => [b]);   // one row: from the top
      const out = [];
      for (let i = fb.length - 2; i >= 0; i--) {
        const [a, b] = [fb[i], fb[i + 1]];
        if (b[0] - a[1] <= 1.5 * Math.max(a[1] - a[0], b[1] - b[0])) out.push([a, b]);
      }
      return out;
    }), (p, q) => p.every((b, k) => near(b, q[k])), FOOT.tries || TRIES);
    found += pairs.length;
    // T1 (lead 23.11.2026, tempo finding: rules text at the text box's foot was read as „pairs“ first – the Scarlet
    // Witch 15–16 runs): two-row lines are read from the lowest pair up, over all passes – the collector line is the lowest
    // text in its strip. Every pair is still tried (no limit), only in a better order
    if ((FOOT.rows ?? 2) === 2) pairs.sort((p, q) => q[q.length - 1][1] - p[p.length - 1][1]);
    const place = [].concat(game.line).indexOf(FOOT) ? "@2" : "";
    await readPairs(fs, fss, FOOT, place, pairs, (FOOT.rows ?? 2) === 2 && FOOTS.indexOf(FOOT) + 1 < FOOTS.length);
    if (ok) break;
  }
  if (!ok) for (const l of later) { await readPairs(...l, false); if (ok) break; }
  // 142: no place read a line, the name is read – the thick row of each place (its first found), split at its thinnest row
  if (!ok && thick.length && out.name && isName(out.name)) for (const {fs, fss, FOOT, b: [t, e], st: bst, s} of thick) {
    const cut = thinnest(bst, t, e, s);
    const place = (FOOTS.indexOf(FOOT) ? "@2" : "") + "/2", a = [t, cut], b = [cut + 1, e];
    const num = await rec(video, lineBox(fs, rect, a, FOOT.pad, FOOT.strip[0], FOOT.x1, textSpan(fss, a)), "num" + place);
    const set = /\d|[oO]{2}/.test(num) ? await rec(video, lineBox(fs, rect, b, FOOT.pad, FOOT.strip[0], FOOT.x1, textSpan(fss, b)), "set" + place) : "";
    ok = isLine(num, set);
    if (ok) { out.num = num; out.set = set; break; }
  }
  st.lineMs = performance.now() - tPart;
  out.bands = `${nb.length}/${found}`;
  return out;
}
