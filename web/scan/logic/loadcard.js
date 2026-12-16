// THE loading card of the PC (qml/components/Loading.qml, Oliver 31.10.2026) – every loading sign of the web app is it
// (lead 23.11.2026 for the SCAN° start, Oliver 10.12. „everywhere“, 0.9.15 m): the logo card first, then the next ones,
// drawn by the PC shader (logic/loadcard-gl.js) in its own thread (logic/loadcard.worker.js), so it keeps moving while
// the phone is busy.
//
// One building block: <bc-loadcard> (class "deck" / "deck small" from ui.js deck(), class "lcard" for the SCAN° start).
// It builds itself when it comes on the page and frees its worker + WebGL context when it leaves – innerHTML is enough.
//   - Only ONE card draws at a time (a phone, many signs at once: the card page's folds). The others show the logo
//     card's still picture, standing. A card that can't be seen gives its turn to a new one; the SCAN° card always
//     takes it.
//   - Can't be seen (another page, scrolled away, the app in the background): the drawing pauses.
//   - Less motion (Settings, html.calm) or reduced motion: the still picture, standing.
//   - No WebGL2 / OffscreenCanvas, or only software drawing (lead 23.11.: SCAN°'s start +17–24 %): the still picture,
//     floating gently (CSS transform, like the PC's software fallback).
//   - Small: the card drawn at 0.42 (Loading.qml small) into a smaller canvas – fewer pixels, not a scaled big one.
//
// The SCAN° start (wireLoadCard): scanner's hook "bc-scan-state" {state, pct, background} (window.BC_SCAN_STATE from
// the page load on): "loading" (not in the background) -> the card comes; "ready" / "failed" -> it sinks away (0.3 s)
// and the worker and its WebGL context are freed – not only paused (lead 23.11.).
// Where: start page – in the free room above the key (absolute, nothing moves; too little room: the small one, none at
// all: no card); scan page – over the middle of the camera frame, only until the camera shows a picture (then it sinks).
//
// Measuring (logic/testhooks.js query, works on bentcorner.app too – Oliver's phone test):
// ?loadcard=0 no SCAN° card, every other sign the standing still picture · ?loadcard=still the floating still picture
// everywhere · ?loadcard=gl drawn even with software drawing · ?loadcard_fps=N · ?loadcard_dpr=N

import { query } from "./testhooks.js";
const BOX_W = 108, BOX_H = 144;          // its place, like Loading.qml's box (ui.css .deck / .lcard)
const DRAW = Math.round(128 / 70 * 130); // the shader shows 130 units, the card is 70 of them high (as on the PC)
const SMALL = 0.42;                      // Loading.qml small
const $ = id => document.getElementById(id);
const q = query();
const OFF = q.get("loadcard") === "0";
const FPS = Number(q.get("loadcard_fps")) || 0;
const STILL = q.get("loadcard") === "still";
const ANY = q.get("loadcard") === "gl";
const DPR = Number(q.get("loadcard_dpr")) || 0;

const isLight = () => {
  const t = document.documentElement.dataset.theme;
  return t === "light" || (!t && matchMedia("(prefers-color-scheme: light)").matches);
};
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("calm");
const canDraw = () => typeof OffscreenCanvas === "function" && typeof Worker === "function" &&
  typeof HTMLCanvasElement.prototype.transferControlToOffscreen === "function";
const stillSrc = () => `icons/loading-still-${isLight() ? "auf-hell" : "auf-dunkel"}.svg`;

// ---------- <bc-loadcard> ----------
let drawing = null;        // the one card that draws now
let broken = false;        // the worker said "no WebGL2 / software only": still pictures from now on
const live = new Set();    // every card on the page (theme, visibility)
let io = null;

// worker + context go for sure (lead 23.11.: SCAN° may want the graphics chip next): the worker drops the context and
// says so, then it ends – a worker that doesn't answer ends after 250 ms anyway (its context goes with it)
function endWorker(w) {
  const end = () => { clearTimeout(t); w.terminate(); };
  const t = setTimeout(end, 250);
  w.onmessage = ({ data }) => { if (data.freed) end(); };
  w.onerror = end;
  w.postMessage({ free: true });
}

const Base = typeof HTMLElement === "function" ? HTMLElement : class {};
export class LoadCard extends Base {
  connectedCallback() {
    live.add(this);
    if (this.built) { this.run(); return; }   // only moved (the SCAN° card from page to page)
    this.built = true;
    this.seen = true;
    this.setAttribute("aria-hidden", "true");
    if (this.mayDraw()) this.draw(); else this.still(STILL || (!OFF && (broken || !canDraw())));   // waiting: standing
    io ??= new IntersectionObserver(es => { for (const e of es) { e.target.seen = e.isIntersecting; e.target.run(); } });
    io.observe(this);
  }
  disconnectedCallback() {
    queueMicrotask(() => { if (!this.isConnected) this.drop(); });   // a move is a disconnect + connect: keep going
  }
  mayDraw() {
    if (OFF || STILL || broken || calm() || !canDraw()) return false;
    if (drawing && drawing !== this) {
      if (drawing.seen && !this.classList.contains("lcard")) return false;   // one draws, the others stand
      drawing.still(false);   // it can't be seen (or SCAN° starts): its turn goes to this one
    }
    return true;
  }
  draw() {
    const c = document.createElement("canvas");
    const big = this.classList.contains("lcard") || !this.classList.contains("small");   // .lcard.small scales as a whole
    c.width = c.height = Math.round((big ? DRAW : DRAW * SMALL) * (DPR || Math.min(2, devicePixelRatio || 1)));
    this.replaceChildren(c);
    const off = c.transferControlToOffscreen();
    const w = this.worker = new Worker(new URL("./loadcard.worker.js", import.meta.url), { type: "module" });
    drawing = this;
    this.mode = "webgl";
    w.onmessage = ({ data }) => {
      if (data.failed) { broken = true; this.still(true); }   // no WebGL2 here: the floating still picture
      else if (data.gone) this.gone?.();
      else if (data.first) this.dataset.drawn = "1";   // tours wait for it
    };
    w.onerror = () => { broken = true; this.still(true); };
    w.postMessage({ canvas: off, dark: !isLight(), fps: FPS, any: ANY }, [off]);
    this.run();
  }
  still(float) {
    this.stop();
    const img = new Image();
    img.crossOrigin = "anonymous";   // same origin, but as every image of the app (COEP require-corp)
    img.alt = "";
    img.src = stillSrc();
    if (float && !calm()) img.className = "float";
    this.replaceChildren(img);
    this.mode = "still";
    this.gone?.();
  }
  stop() {
    if (this.worker) endWorker(this.worker);
    this.worker = null;
    if (drawing === this) drawing = null;
  }
  run() {
    this.worker?.postMessage({ run: this.isConnected && !this.hidden && !document.hidden && (this.seen || !!this.leaving) });
  }
  looks() {
    this.worker?.postMessage({ dark: !isLight() });
    const img = this.querySelector("img");
    if (img) img.src = stillSrc();
  }
  // sink away (0.3 s, the shader's GAP) -> resolves when it's gone (a still picture: at once)
  leave() {
    if (!this.worker) return Promise.resolve();
    return new Promise(done => {
      const t = setTimeout(() => { this.gone = null; done(); }, 600);   // the worker said nothing (hidden, or busy)
      this.gone = () => { clearTimeout(t); this.gone = null; done(); };
      this.leaving = true;
      this.run();   // the sinking is drawn even if it just paused
      this.worker.postMessage({ leave: true });
    });
  }
  drop() {
    this.stop();
    live.delete(this);
    io?.unobserve(this);
    this.replaceChildren();
    this.built = false; this.leaving = false; this.mode = "";
    this.gone?.();
  }
}

if (typeof customElements === "object" && customElements && !customElements.get("bc-loadcard")) {
  customElements.define("bc-loadcard", LoadCard);
  document.addEventListener("visibilitychange", () => { for (const c of live) c.run(); });
  const looks = () => { for (const c of live) c.looks(); };
  new MutationObserver(looks).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme: light)").addEventListener?.("change", looks);
}

// its markup for innerHTML (ui.js deck()): the big one 108 x 144, the small one 46 x 61
export const cardHtml = (small = false) => `<bc-loadcard class="deck${small ? " small" : ""}" aria-hidden="true"></bc-loadcard>`;

// ---------- the SCAN° start ----------
let el = null, leaving = false;

// where it stands now: the screen in view, or nowhere (then it doesn't draw)
function place() {
  if (!el) return;
  const scan = $("scan"), start = $("start");
  let host = null;
  el.classList.remove("small");
  if (scan && !scan.hidden) {
    const f = $("frame").getBoundingClientRect(), s = scan.getBoundingClientRect();
    const cx = f.width ? f.left + f.width / 2 - s.left : s.width / 2, cy = f.height ? f.top + f.height / 2 - s.top : s.height / 2;
    el.style.left = `${cx - BOX_W / 2}px`; el.style.top = `${cy - BOX_H / 2}px`; el.style.bottom = "";
    host = scan;
  } else if (start && !start.hidden) {
    const go = start.querySelector(".go"), prev = go?.previousElementSibling;
    // the free room between the page's last line and the key – the card never covers text
    let room = 0;
    for (let p = prev; p; p = p.previousElementSibling) if (!p.hidden && p.offsetHeight) { room = go.getBoundingClientRect().top - p.getBoundingClientRect().bottom; break; }
    if (go && room >= BOX_H + 8) host = go;
    else if (go && room >= BOX_H * SMALL + 8) { host = go; el.classList.add("small"); }
    el.style.left = ""; el.style.top = "";
  }
  if (host && el.parentElement !== host) host.append(el);
  el.hidden = !host;
  if (el.mode) window.BC_LOADCARD = el.mode;
  el.run?.();
}

// the camera shows a picture on the scan page: never a card over it (lead 23.11.) – the status bar says "starting" there
function cameraOn() {
  const scan = $("scan"), v = $("video");
  return !!scan && !scan.hidden && !!v && !!v.srcObject && !v.paused && v.readyState >= 2;
}
function want() {
  const s = window.BC_SCAN_STATE;
  return !OFF && s === "loading" && !window.BC_SCAN_BACKGROUND && !cameraOn();
}
const update = () => (want() ? show() : hide());
function show() {
  if (el && !leaving) return;   // "loading" comes with every progress step: no layout reads during SCAN°'s start
  if (el && leaving) free();    // it was just sinking away: a fresh card (the logo card first, like the PC)
  el = document.createElement("bc-loadcard");
  el.className = "lcard";
  place();
}
function hide() {
  if (!el || leaving) return;
  leaving = true;
  const e = el;
  e.leave().then(() => { if (el === e) free(); else e.remove(); });
}
function free() {
  el?.remove();   // leaving the page frees its worker and WebGL context (<bc-loadcard>)
  el = null; leaving = false;
}

// what ran, for the debug text (lead 23.11.: every phone measurement says it): webgl | still | off – "–" not shown yet
export const loadCardLine = () => (OFF ? "off" : window.BC_LOADCARD || "–");

export function wireLoadCard() {
  if (OFF) return;
  document.addEventListener("bc-scan-state", e => {   // scanner sends it to document
    window.BC_SCAN_BACKGROUND = !!e.detail?.background;
    update();
  });
  // the screens switch by their hidden attribute: follow it (and stop drawing where it can't be seen)
  const mo = new MutationObserver(() => { update(); if (el && !leaving) place(); });
  for (const id of ["start", "scan"]) if ($(id)) mo.observe($(id), { attributes: true, attributeFilter: ["hidden"] });
  addEventListener("resize", () => el && !leaving && place());
  for (const ev of ["playing", "pause", "emptied"]) $("video")?.addEventListener(ev, update);
  update();
}
