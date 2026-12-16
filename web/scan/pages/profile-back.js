// Bent°Corner Web – Profile → your card back (#/profile/back; library 03.11.2026): the desktop's PixelEditor.qml (in
// ui/qprofile "Your card back") for the phone, one below the other:
//   the tools in two rows – pen · fill · line · rectangle · filled rectangle · oval, then mirror ⇆ · mirror ⇅ ·
//   eyedropper · undo · redo (the desktop's one row + right mouse button: 10 keys of 44 px don't fit 360 px);
//   the canvas 28 × 40 – the pixel size whole-numbered to the width (12 px at 390, 11 at 360: sharp, nothing scrolls
//   sideways), drawn with the finger (touch-action: none – the page doesn't scroll while you paint), the mirror lines
//   while mirroring;
//   the colour: wheel, brightness, the last 9 (3 × 3 keys of 44 px – fixed in place, only a new one shifts them), the
//   current colour large as a bar below;
//   the presets as a strip (a tap loads one – Undo brings the drawing back); "This is how friends see you."
// Every finished stroke is saved at once (the desktop's edited → userprofile.ensure): store.global settings "profile"
// → v.back (logic/friends.withBack, the text "v3;28x40;c1;…" of logic/backs.js). No save key, no pop-ups.
// Keyboard as on the desktop: Ctrl+Z / Ctrl+Y.
import * as B from "../logic/backs.js";
const { backThumb } = B;
import * as F from "../logic/friends.js";
import { t, tr, esc, addTexts } from "../i18n.js";
import texts from "../i18n/profile-back.js";

addTexts(texts);
if (typeof document !== "undefined" && !document.querySelector('link[data-page="profile-back"]'))
  document.head.insertAdjacentHTML("beforeend", `<link rel="stylesheet" href="./css/profile-back.css" data-page="profile-back">`);

const COLL = "settings";
const RECENT = ["#ededed", "#1b1b1e", "#8a8a8e", "#e34948", "#eb6834", "#eda100", "#1baf7a", "#2a78d6", "#6250d6"];
const ICON = {   // 24 × 24, stroke = currentColor (ui.css .key svg)
  pen: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
  fill: '<path d="M5 11l7-7 7 7-7 7z"/><path d="M19 15c0 1.5 1 3 2 3"/><path d="M5 11h14"/>',
  line: '<path d="M5 19L19 5"/>',
  rect: '<rect x="4" y="6" width="16" height="12"/>',
  rectFill: '<rect x="4" y="6" width="16" height="12" fill="currentColor"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="8" ry="6"/>',
  mirrorX: '<path d="M12 3v18" stroke-dasharray="2 2"/><path d="M9 7L4 12l5 5z"/><path d="M15 7l5 5-5 5z"/>',
  mirrorY: '<path d="M3 12h18" stroke-dasharray="2 2"/><path d="M7 9l5-5 5 5z"/><path d="M7 15l5 5 5-5z"/>',
  pick: '<path d="M14 6l4 4"/><path d="M15 3.5a2.1 2.1 0 0 1 3 0l2.5 2.5a2.1 2.1 0 0 1 0 3L18 11.5 12.5 6z"/><path d="M13.5 7.5L6 15v3h3l7.5-7.5"/><path d="M4 20l2-2"/>',
  undo: '<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 0 12"/>',
  redo: '<path d="M15 7l5 5-5 5"/><path d="M20 12H10a6 6 0 0 0 0 12"/>',
};
const TOOLS = [["pen", () => tr("Pen")], ["fill", () => tr("Fill")], ["line", () => tr("Line")], ["rect", () => tr("Rectangle")],
               ["rectFill", () => tr("Filled rectangle")], ["ellipse", () => t("pb_oval")]];

let ctx = null, root = null;
let st = null;                 // {corner, cells, cols} (logic/backs.js)
let preview = null;            // the cells while a stroke or a shape is being drawn
let tool = "pen", picking = false, mirror = { x: false, y: false };
let color = "#fff1e8", hue = 0, sat = 0, val = 1;
let recent = [...RECENT];
let undoStack = [], redoStack = [];
let cell = 12, saveTimer = 0, lastSaved = "", seen = "";   // lastSaved: what this editor wrote; seen: the stored text it shows

// the pixel size for this width: whole pixels (sharp), the canvas never wider than the page
function cellFor() {
  const w = (root?.clientWidth || Math.min(document.documentElement.clientWidth, 600) - 36) - 2;   // 2 = the frame
  return Math.max(8, Math.min(14, Math.floor(w / B.W)));
}

// the back: what is saved, else the default (userprofile: null shows DEFAULT_BACK)
async function loadBack() {
  const rec = await ctx.store.global.get(COLL, "profile").catch(() => null);
  return F.profile(rec)?.back || B.DEFAULT_BACK;
}

export async function renderBack(el, c) {
  ctx = c; root = el;
  const back = await loadBack();
  if (!st || back !== seen) {   // changed elsewhere (or the first visit): the saved one, a fresh history
    st = B.load(back);
    undoStack = []; redoStack = [];
    seen = back; lastSaved = B.compact(st);   // only showing it writes nothing
  }
  ({ h: hue, s: sat, v: val } = B.hex2hsv(color));
  draw();
  addEventListener("keydown", onKey);
  addEventListener("resize", onResize);
}
export function hideBack() {
  flush();
  removeEventListener("keydown", onKey);
  removeEventListener("resize", onResize);
  picking = false;
}
export const backLang = () => { if (root?.isConnected) draw(); };
function onResize() { if (root?.isConnected && cellFor() !== cell) draw(); }

function key(k, label, { on = false, dis = false, cls = "" } = {}) {
  return `<button type="button" class="key pb-k${on ? " on" : ""}${cls ? " " + cls : ""}" data-pb="${k}" aria-label="${esc(label)}" title="${esc(label)}"` +
    `${on !== null ? ` aria-pressed="${on}"` : ""}${dis ? " disabled" : ""}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg></button>`;
}

function draw() {
  cell = cellFor();
  const shown = B.compact(st), strip = root.querySelector(".pb-presets")?.scrollLeft || 0;
  root.innerHTML =
    `<p class="orb-note pb-note">${esc(tr("This is how your friends see you."))}</p>` +
    `<div class="pb-tools" role="toolbar">` + TOOLS.map(([k, l]) => key(k, l(), { on: tool === k && !picking })).join("") + `</div>` +
    `<div class="pb-tools" role="toolbar">` +
      key("mirrorX", tr("Mirror: paint left and right the same"), { on: mirror.x }) +
      key("mirrorY", tr("Mirror: paint top and bottom the same"), { on: mirror.y }) +
      key("pick", t("pb_pick"), { on: picking, cls: "pb-gap" }) +
      key("undo", tr("Undo"), { on: null, dis: !undoStack.length, cls: "pb-gap" }) +
      key("redo", t("pb_redo"), { on: null, dis: !redoStack.length }) + `</div>` +
    `<div class="pb-frame${picking ? " picking" : ""}" style="width:${B.W * cell + 2}px;height:${B.H * cell + 2}px">` +
      `<canvas class="pb-cv" role="img" aria-label="${esc(t("pb_canvas"))}" style="width:${B.W * cell}px;height:${B.H * cell}px"></canvas>` +
      (mirror.x ? `<i class="pb-mx" aria-hidden="true"></i>` : "") + (mirror.y ? `<i class="pb-my" aria-hidden="true"></i>` : "") + `</div>` +
    `<h3 class="sec">${esc(tr("Color"))}</h3>` +
    `<div class="pb-color">` +
      `<div class="pb-wheel" role="slider" aria-label="${esc(t("pb_wheel"))}" aria-valuetext="${color}"><canvas></canvas><i class="pb-dot"></i></div>` +
      `<div class="pb-val" role="slider" aria-label="${esc(t("pb_bright"))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(val * 100)}"><i></i></div>` +
      `<div class="pb-recent" role="group" aria-label="${esc(t("pb_recent"))}">` + recent.map(c =>
        `<button type="button" class="pb-sw${c === color ? " on" : ""}" data-c="${c}" style="background:${c}" aria-label="${c}" aria-pressed="${c === color}"></button>`).join("") + `</div></div>` +
    `<div class="pb-now" style="background:${color}" aria-hidden="true"></div>` +
    `<h3 class="sec">${esc(tr("Presets"))}</h3>` +
    `<div class="pb-presets" role="list">` + B.PRESETS.map(p =>
      `<button type="button" class="pb-pre${p.data === shown ? " on" : ""}" data-pre="${p.key}" role="listitem" aria-label="${esc(p.name)}">${backThumb(p.data, 60)}</button>`).join("") + `</div>` +
    `<div class="pb-friends">${backThumb(shown, 96, "pb-me")}<span>${esc(t("pb_friends"))}</span></div>`;
  root.querySelector(".pb-presets").scrollLeft = strip;
  paint();
  paintWheel();
  placeMarks();
  wire();
}

// ---------- the canvas ----------
function paint() {
  const cv = root.querySelector(".pb-cv");
  if (!cv) return;
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  cv.width = Math.round(B.W * cell * dpr); cv.height = Math.round(B.H * cell * dpr);
  const g = cv.getContext("2d"), cs = cell * dpr, src = preview || st.cells;
  for (let y = 0; y < B.H; y++) {   // equal colours of a row in one go
    let x = 0;
    while (x < B.W) {
      const ch = src[y * B.W + x];
      let x1 = x + 1;
      while (x1 < B.W && src[y * B.W + x1] === ch) x1++;
      g.fillStyle = st.cols[B.DIGITS.indexOf(ch)] || "#000";
      g.fillRect(Math.round(x * cs), Math.round(y * cs), Math.round(x1 * cs) - Math.round(x * cs), Math.round((y + 1) * cs) - Math.round(y * cs));
      x = x1;
    }
  }
  g.strokeStyle = "rgba(255,255,255,0.06)"; g.lineWidth = 1;
  g.beginPath();
  for (let gx = 1; gx < B.W; gx++) { const p = Math.round(gx * cs) + 0.5; g.moveTo(p, 0); g.lineTo(p, cv.height); }
  for (let gy = 1; gy < B.H; gy++) { const p = Math.round(gy * cs) + 0.5; g.moveTo(0, p); g.lineTo(cv.width, p); }
  g.stroke();
}

function commit(next) {   // a new state: onto the undo stack, then save
  const before = B.compact(st);
  st.cells = next;
  const now = B.compact(st);
  if (now === before) return;
  undoStack = [...undoStack, before].slice(-60); redoStack = [];
  changed();
}
function changed() { draw(); save(); }
function undo() {
  if (!undoStack.length) return;
  redoStack = [...redoStack, B.compact(st)];
  st = B.load(undoStack.at(-1)); undoStack = undoStack.slice(0, -1);
  changed();
}
function redo() {
  if (!redoStack.length) return;
  undoStack = [...undoStack, B.compact(st)];
  st = B.load(redoStack.at(-1)); redoStack = redoStack.slice(0, -1);
  changed();
}

// saved right after a stroke (a short wait collects quick taps); leaving the page writes what is still open
function save() { clearTimeout(saveTimer); saveTimer = setTimeout(flush, 250); }
async function flush() {
  clearTimeout(saveTimer); saveTimer = 0;
  const back = st && B.compact(st);
  if (!back || back === lastSaved) return;
  lastSaved = seen = back;
  const rec = await ctx.store.global.get(COLL, "profile").catch(() => null);   // fresh: the name may have changed meanwhile
  await ctx.store.global.put(COLL, F.withBack(rec, back));
}

function choose(c) {   // a colour picked (eyedropper, recent): a new one joins the front of "recent", the others stay put
  if (!recent.includes(c)) recent = [c, ...recent].slice(0, 9);
  color = c;
  ({ h: hue, s: sat, v: val } = B.hex2hsv(c));
}

function wireCanvas() {
  const cv = root.querySelector(".pb-cv");
  let start = null, last = null, work = null;
  const at = e => {
    const r = cv.getBoundingClientRect();
    return [Math.floor((e.clientX - r.left) / cell), Math.floor((e.clientY - r.top) / cell)];
  };
  const clamp = ([x, y]) => [Math.max(0, Math.min(B.W - 1, x)), Math.max(0, Math.min(B.H - 1, y))];
  cv.addEventListener("pointerdown", e => {
    if (e.button > 0 && e.pointerType === "mouse" && e.button !== 2) return;
    const [x, y] = at(e);
    if (x < 0 || y < 0 || x >= B.W || y >= B.H) return;
    e.preventDefault();
    if (e.button === 2 || picking) {   // the eyedropper (on the desktop also the right mouse button)
      choose(B.colorAt(st, x, y)); picking = false; draw(); return;
    }
    if (tool === "fill") { commit(B.fill(st, color, x, y, mirror)); return; }
    cv.setPointerCapture(e.pointerId);
    start = last = [x, y];
    if (tool === "pen") { work = [...st.cells]; B.put(work, x, y, B.code(st, color), mirror); preview = work; }
    else preview = B.shape(st, tool, color, x, y, x, y, mirror);
    paint();
  });
  cv.addEventListener("pointermove", e => {
    if (!start) return;
    const p = clamp(at(e));
    if (p[0] === last[0] && p[1] === last[1]) return;   // still in the same pixel: redraw nothing
    if (work) { const ch = B.code(st, color); B.line(work, last[0], last[1], p[0], p[1], (a, x, y) => B.put(a, x, y, ch, mirror)); preview = work; }
    else preview = B.shape(st, tool, color, start[0], start[1], p[0], p[1], mirror);
    last = p;
    paint();
  });
  const end = () => {
    if (!start) return;
    const p = preview;
    start = last = work = null; preview = null;
    if (p) commit(p);
  };
  cv.addEventListener("pointerup", end);
  cv.addEventListener("pointercancel", end);
  cv.addEventListener("contextmenu", e => e.preventDefault());
}

// ---------- colour: wheel (angle = hue counter-clockwise from the right, distance = saturation), brightness ----------
function paintWheel() {
  const cv = root.querySelector(".pb-wheel canvas");
  if (!cv) return;
  const size = cv.clientWidth || 132, dpr = Math.min(3, window.devicePixelRatio || 1), n = Math.round(size * dpr);
  cv.width = cv.height = n;
  const g = cv.getContext("2d"), r = n / 2;
  const con = g.createConicGradient(0, r, r);   // clockwise on screen: hue runs backwards
  for (let i = 0; i <= 6; i++) con.addColorStop(i / 6, B.hsv2hex(((6 - i) % 6) / 6, 1, 1));
  g.beginPath(); g.arc(r, r, r, 0, Math.PI * 2); g.fillStyle = con; g.fill();
  const rad = g.createRadialGradient(r, r, 0, r, r, r);
  rad.addColorStop(0, "rgba(255,255,255,1)"); rad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = rad; g.fill();
  g.fillStyle = `rgba(0,0,0,${1 - val})`; g.fill();
}
function placeMarks() {
  const w = root.querySelector(".pb-wheel"), dot = w?.querySelector(".pb-dot");
  if (dot) {
    const r = w.clientWidth / 2;
    dot.style.transform = `translate(${r + Math.cos(hue * 2 * Math.PI) * sat * r - 8}px, ${r - Math.sin(hue * 2 * Math.PI) * sat * r - 8}px)`;
    dot.classList.toggle("dark", val > 0.55 && sat < 0.6);
  }
  const v = root.querySelector(".pb-val");
  if (v) {
    v.style.background = `linear-gradient(${B.hsv2hex(hue, sat, 1)}, #000)`;
    v.firstChild.style.transform = `translateY(${(1 - val) * v.clientHeight - 3}px)`;
  }
  const now = root.querySelector(".pb-now");
  if (now) now.style.background = color;
}
function wireColor() {
  const drag = (el, pick) => {
    let startColor = null;
    el.addEventListener("pointerdown", e => { e.preventDefault(); el.setPointerCapture(e.pointerId); startColor = color; picking = false; pick(e); });
    el.addEventListener("pointermove", e => { if (startColor !== null) pick(e); });
    const up = () => {   // finished on the wheel/slider: the new colour goes into "recent"
      if (startColor === null) return;
      if (startColor !== color && !recent.includes(color)) recent = [color, ...recent].slice(0, 9);
      startColor = null;
      draw();
    };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };
  const wheel = root.querySelector(".pb-wheel"), bar = root.querySelector(".pb-val");
  drag(wheel, e => {
    const b = wheel.getBoundingClientRect(), r = b.width / 2, dx = e.clientX - b.left - r, dy = e.clientY - b.top - r;
    hue = (Math.atan2(-dy, dx) / (2 * Math.PI) + 1) % 1;
    sat = Math.min(1, Math.hypot(dx, dy) / r);
    color = B.hsv2hex(hue, sat, val);
    placeMarks();
  });
  drag(bar, e => {
    const b = bar.getBoundingClientRect();
    val = Math.max(0, Math.min(1, 1 - (e.clientY - b.top) / b.height));
    color = B.hsv2hex(hue, sat, val);
    paintWheel(); placeMarks();
  });
}

function wire() {
  wireCanvas();
  wireColor();
  root.querySelector(".pb-frame").addEventListener("contextmenu", e => e.preventDefault());
  for (const b of root.querySelectorAll("[data-pb]")) b.addEventListener("click", () => {
    const k = b.dataset.pb;
    if (TOOLS.some(([x]) => x === k)) { tool = k; picking = false; }
    else if (k === "mirrorX") mirror = { ...mirror, x: !mirror.x };
    else if (k === "mirrorY") mirror = { ...mirror, y: !mirror.y };
    else if (k === "pick") picking = !picking;
    else if (k === "undo") return undo();
    else if (k === "redo") return redo();
    draw();
  });
  for (const b of root.querySelectorAll(".pb-sw")) b.addEventListener("click", () => {
    color = b.dataset.c; ({ h: hue, s: sat, v: val } = B.hex2hsv(color)); picking = false; draw();
  });
  for (const b of root.querySelectorAll(".pb-pre")) b.addEventListener("click", () => {   // a preset: Undo brings the drawing back
    const p = B.PRESETS.find(x => x.key === b.dataset.pre);
    const before = B.compact(st), next = B.load(p.data);
    if (B.compact(next) === before) return;
    undoStack = [...undoStack, before].slice(-60); redoStack = [];
    st = next;
    changed();
  });
}

function onKey(e) {
  if (!root?.isConnected || root.closest("[hidden]") || !(e.ctrlKey || e.metaKey) || e.target.closest?.("input, textarea")) return;
  const k = e.key.toLowerCase();
  if (k === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
  else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); redo(); }
}
