// Your card back (system/userprofile.py + qml/components/PixelEditor.qml) – pixel art in a card's aspect ratio, stored as
// text, one character per pixel:
//   old (v1):  280 hex characters = 14 × 20 pixels, the 16 PICO-8 colours – stays readable (friends!)
//   v2:        "v2;28x40;c1;<chars>" – 14 × 20, 28 × 40 or 56 × 80, 32 fixed colours, characters 0-9a-v
//   new (v3):  "v3;28x40;c1;<colours>;<chars>" – always 28 × 40, the back's own palette ("ff004d,1d2b53,…", at most
//              62), each character (0-9a-zA-Z) points to one of them
// Drawing happens only on 28 × 40 (normalize). The presets and the 32 fixed colours: logic/backpresets.js, generated
// from the desktop (tools/export_web_backs.py). parse/normalize have parity tests (tools/web_backs_fixture.py).
// The editor's painting (put, line, shape, fill, compact, code) is PixelEditor.qml's, as pure functions on a cell array.
// The picture (backCanvas, backUrl, backThumb – PixelBack.qml) is the only part that needs a document.
import P from "./backpresets.js";

export const GW = 14, GH = 20, W = 28, H = 40, SCALES = [1, 2, 4];
export const PALETTE = P.palette;
export const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const MAX_COLORS = DIGITS.length;
export const PRESETS = P.presets.map(([key, name, data]) => ({ key, name, data }));
export const DEFAULT_BACK = PRESETS.find(p => p.key === P.default).data;
// the back a new user gets (Sternennacht, lead 04.12.2026 via Gordon): stored ONCE when the profile is made on a real
// first install (pages/setup.js) – never on joining, a backup or an existing profile; a profile without a back keeps
// showing DEFAULT_BACK (Magic). Missing in the presets: DEFAULT_BACK (nothing flips silently)
export const NEW_USER_BACK = (PRESETS.find(p => p.key === P.new_default) || PRESETS.find(p => p.key === P.default)).data;

export const encode = (w, h, corner, cells, colors) =>
  `v3;${w}x${h};c${corner | 0};${colors.map(c => c.replace(/^#/, "").toLowerCase()).join(",")};${cells}`;

const pyInt = s => (/^\s*[+-]?\d+(_\d+)*\s*$/.test(s) ? parseInt(s.replace(/_/g, ""), 10) : NaN);
const isHex = s => /^#[0-9a-f]{6}$/.test(s);

// userprofile.parse -> {w, h, corner, cells, colors} or null
export function parse(back) {
  if (typeof back !== "string") return null;
  if (back.startsWith("v3;")) {
    const p = back.split(";");
    if (p.length < 5) return null;
    const [, size, corner, cols] = p, cells = p.slice(4).join(";");
    const wh = size.split("x");
    const w = wh.length === 2 ? pyInt(wh[0]) : NaN, h = wh.length === 2 ? pyInt(wh[1]) : NaN, c = pyInt(corner.slice(1));
    if ([w, h, c].some(Number.isNaN)) return null;
    const colors = cols ? cols.split(",").map(x => "#" + x.toLowerCase()) : [];
    const ok = DIGITS.slice(0, colors.length);
    if (w !== W || h !== H || cells.length !== w * h || ![0, 1, 2].includes(c) || !(colors.length > 0 && colors.length <= MAX_COLORS) ||
        colors.some(x => !isHex(x)) || [...cells].some(ch => !ok.includes(ch))) return null;
    return { w, h, corner: c, cells, colors };
  }
  if (back.startsWith("v2;")) {
    const p = back.split(";");
    if (p.length < 4) return null;
    const [, size, corner] = p, cells = p.slice(3).join(";");
    const wh = size.split("x");
    const w = wh.length === 2 ? pyInt(wh[0]) : NaN, h = wh.length === 2 ? pyInt(wh[1]) : NaN, c = pyInt(corner.slice(1));
    if ([w, h, c].some(Number.isNaN)) return null;
    const ok = DIGITS.slice(0, 32);
    if (!SCALES.some(k => w === GW * k && h === GH * k) || cells.length !== w * h || ![0, 1, 2].includes(c) ||
        [...cells].some(ch => !ok.includes(ch))) return null;
    return { w, h, corner: c, cells, colors: [...PALETTE] };
  }
  if (back.length === GW * GH && /^[0-9a-f]+$/.test(back)) return { w: GW, h: GH, corner: 1, cells: back, colors: [...PALETTE] };
  return null;
}

// userprofile.normalize: any back -> v3 at 28 × 40 (finer ones by the most frequent colour per block, coarser ones
// upscaled; only used colours stay in the palette)
export function normalize(back) {
  const d = parse(back) || parse(DEFAULT_BACK);
  const cells = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const x0 = Math.floor(x * d.w / W), x1 = Math.max(x0 + 1, Math.floor((x + 1) * d.w / W));
    const y0 = Math.floor(y * d.h / H), y1 = Math.max(y0 + 1, Math.floor((y + 1) * d.h / H));
    const block = [];
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) block.push(d.cells[yy * d.w + xx]);
    const n = new Map();
    for (const ch of block) n.set(ch, (n.get(ch) || 0) + 1);
    let best = block[0];
    for (const ch of block) if (n.get(ch) > n.get(best)) best = ch;   // max(): the first of the most frequent
    cells.push(best);
  }
  const used = [...new Set(cells)].sort((a, b) => DIGITS.indexOf(a) - DIGITS.indexOf(b));
  const remap = new Map(used.map((ch, i) => [ch, DIGITS[i]]));
  return encode(W, H, d.corner, cells.map(ch => remap.get(ch)).join(""), used.map(ch => d.colors[DIGITS.indexOf(ch)]));
}

// ---------- the editor (PixelEditor.qml) ----------
// the state: {corner, cells: [characters], cols: ["#rrggbb"]} – always 28 × 40
export function load(back) {
  const d = parse(normalize(back));
  return { corner: d.corner, cells: [...d.cells], cols: d.colors };
}

// keep only used colours, renumber the characters (PixelEditor.encoded)
export function compact(st) {
  const used = new Map(), order = [];
  for (const ch of st.cells) if (!used.has(ch)) { used.set(ch, DIGITS[order.length]); order.push(ch); }
  return encode(W, H, st.corner, st.cells.map(ch => used.get(ch)).join(""), order.map(ch => st.cols[DIGITS.indexOf(ch)] || "#000000"));
}

const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);

// the character for a colour: a new one joins the palette; full (62): the most similar one (PixelEditor.code)
export function code(st, c) {
  const i = st.cols.indexOf(c);
  if (i >= 0) return DIGITS[i];
  if (st.cols.length >= DIGITS.length) {
    const [r, g, b] = rgb(c);
    let best = 0, bd = 1e9;
    st.cols.forEach((o, k) => {
      const [or, og, ob] = rgb(o), dd = (or - r) ** 2 * 2 + (og - g) ** 2 * 4 + (ob - b) ** 2 * 3;
      if (dd < bd) { bd = dd; best = k; }
    });
    return DIGITS[best];
  }
  st.cols = [...st.cols, c];
  return DIGITS[st.cols.length - 1];
}

// one pixel – also mirrored on the chosen axes (mirror: {x, y})
export function put(arr, x, y, ch, mirror = {}) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const mx = W - 1 - x, my = H - 1 - y;
  arr[y * W + x] = ch;
  if (mirror.x) arr[y * W + mx] = ch;
  if (mirror.y) arr[my * W + x] = ch;
  if (mirror.x && mirror.y) arr[my * W + mx] = ch;
}

export function line(arr, x0, y0, x1, y1, fn) {   // Bresenham
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  for (;;) {
    fn(arr, x0, y0);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * e;
    if (e2 >= dy) { e += dy; x0 += sx; }
    if (e2 <= dx) { e += dx; y0 += sy; }
  }
}

// line / rect / rectFill / ellipse from (x0, y0) to (x1, y1) -> the new cells (a copy)
export function shape(st, tool, color, x0, y0, x1, y1, mirror = {}) {
  const arr = [...st.cells], c = code(st, color);
  const dot = (a, x, y) => put(a, x, y, c, mirror);
  if (tool === "line") line(arr, x0, y0, x1, y1, dot);
  else if (tool === "rect" || tool === "rectFill") {
    const ax = Math.min(x0, x1), bx = Math.max(x0, x1), ay = Math.min(y0, y1), by = Math.max(y0, y1);
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++)
      if (tool === "rectFill" || x === ax || x === bx || y === ay || y === by) dot(arr, x, y);
  } else if (tool === "ellipse") {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = Math.abs(x1 - x0) / 2 + 0.5, ry = Math.abs(y1 - y0) / 2 + 0.5;
    for (let yy = Math.min(y0, y1); yy <= Math.max(y0, y1); yy++)
      for (let xx = Math.min(x0, x1); xx <= Math.max(x0, x1); xx++) {
        const v = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2;
        const vin = ((xx - cx) / Math.max(0.5, rx - 1)) ** 2 + ((yy - cy) / Math.max(0.5, ry - 1)) ** 2;
        if (v <= 1 && vin > 1) dot(arr, xx, yy);
      }
  }
  return arr;
}

// fill: the contiguous area of the same colour (mirrored: also from the mirror positions) -> the new cells
export function fill(st, color, x, y, mirror = {}) {
  const arr = [...st.cells], to = code(st, color);
  const starts = [[x, y]];
  if (mirror.x) starts.push([W - 1 - x, y]);
  if (mirror.y) starts.push([x, H - 1 - y]);
  if (mirror.x && mirror.y) starts.push([W - 1 - x, H - 1 - y]);
  for (const [sx, sy] of starts) {
    const from = arr[sy * W + sx];
    if (from === to) continue;
    const stack = [[sx, sy]];
    while (stack.length) {
      const [px, py] = stack.pop();
      if (px < 0 || py < 0 || px >= W || py >= H || arr[py * W + px] !== from) continue;
      arr[py * W + px] = to;
      stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
    }
  }
  return arr;
}

// the colour of a pixel (the eyedropper)
export const colorAt = (st, x, y) => st.cols[DIGITS.indexOf(st.cells[y * W + x])] || "#000000";

// ---------- colours (the wheel: hue counter-clockwise from the right, saturation = distance to the centre) ----------
export function hsv2hex(h, s, v) {
  const f = n => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return "#" + [f(5), f(3), f(1)].map(x => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
}
export function hex2hsv(c) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h / 6, s: mx ? d / mx : 0, v: mx };
}

// ---------- the picture (the desktop's PixelBack.qml): sharp pixels, corners always rounded ----------
//   backCanvas(back, h, scale)  a canvas h × scale pixels high – the picture itself (the Scalper ship draws it)
//   backUrl(back, h)            the same as a data: URL, cached per back and height
//   backThumb(back, h)          <img class="pback"> h CSS pixels high with the thin border (profile, friends, tickets)
// The card back for a picture that leaves the app (trade ticket, log and deck image; lead 03.11.2026, the desktop's
// userprofile.shared_back): only one the person chose – never the default back (a pixel copy of a game's own back) and
// nothing unreadable. null = no back on the picture (its place stays empty, or the name alone).
export function sharedBack(back) {
  return parse(back) && normalize(back) !== normalize(DEFAULT_BACK) ? back : null;
}

// Every format (v1, v2, v3); an unreadable one or null = the default back.
export const backW = h => Math.round(h * GW / GH);
export function backCanvas(back, h, scale = 2) {
  const d = parse(back) || parse(DEFAULT_BACK);
  const w = backW(h), cv = document.createElement("canvas");
  cv.width = Math.round(w * scale); cv.height = Math.round(h * scale);
  const g = cv.getContext("2d"), cw = cv.width / d.w, ch = cv.height / d.h;
  g.beginPath();
  g.roundRect(0, 0, cv.width, cv.height, Math.max(2, w * 0.09) * scale);
  g.clip();
  for (let y = 0; y < d.h; y++) {   // equal colours of a row in one go
    let x = 0;
    while (x < d.w) {
      const c = d.cells[y * d.w + x];
      let x1 = x + 1;
      while (x1 < d.w && d.cells[y * d.w + x1] === c) x1++;
      g.fillStyle = d.colors[DIGITS.indexOf(c)] || "#000";
      g.fillRect(Math.round(x * cw), Math.round(y * ch), Math.round(x1 * cw) - Math.round(x * cw), Math.round((y + 1) * ch) - Math.round(y * ch));
      x = x1;
    }
  }
  return cv;
}
const urls = new Map();
export function backUrl(back, h) {
  const k = (back || "") + "|" + h;
  if (!urls.has(k)) {
    if (urls.size > 60) urls.delete(urls.keys().next().value);
    urls.set(k, backCanvas(back, h, Math.min(3, Math.max(2, globalThis.devicePixelRatio || 1))).toDataURL());
  }
  return urls.get(k);
}
const escAttr = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
export const backThumb = (back, h = 60, cls = "") =>
  `<img class="pback${cls ? " " + escAttr(cls) : ""}" alt="" draggable="false" src="${backUrl(back, h)}" width="${backW(h)}" height="${h}" ` +
  `style="border-radius:${Math.max(2, backW(h) * 0.09).toFixed(1)}px">`;
