// The loading card's own thread (logic/loadcard.js): draws into the OffscreenCanvas it gets – it keeps moving while
// the page's JS is busy starting SCAN° (the PC does this with a UniformAnimator on the render thread).
// In: {canvas, dark, fps, any} start · {dark} · {run: true|false} · {leave} sink away (0.3 s) · {free} context gone.
// Out: {first} the first frame is drawn · {failed} no WebGL2 or only software drawing (the page shows the floating still picture) · {gone} sunk away · {freed} the context is gone.
import { card } from "./loadcard-gl.js";

const LEAVE_MS = 300;   // GAP in the shader: as long as between two cards
let gl = null, dark = true, frameMs = 0, run = false, raf = 0;
let shown = 0, pausedAt = 0, last = 0, leaveAt = 0, first = true;
const now = () => performance.now();

function tick(t) {
  raf = 0;
  if (!run || !gl) return;
  raf = requestAnimationFrame(tick);
  if (frameMs && t - last < frameMs - 2) return;   // a lower frame rate, if ever needed (lead 23.11.: > ~5 % on SCAN°)
  last = t;
  const leave = leaveAt ? Math.min(1, (t - leaveAt) / LEAVE_MS) : 0;
  gl.draw({ time: (t - shown) / 1000, dark, leave });
  if (first) { first = false; postMessage({ first: true }); }
  if (leave >= 1) { run = false; cancelAnimationFrame(raf); raf = 0; postMessage({ gone: true }); }
}
function setRun(on) {
  if (on === run) return;
  run = on;
  if (on) {
    if (pausedAt) { shown += now() - pausedAt; if (leaveAt) leaveAt += now() - pausedAt; pausedAt = 0; }   // no jump after a pause
    if (!raf) raf = requestAnimationFrame(tick);
  } else {
    pausedAt = now();
    cancelAnimationFrame(raf); raf = 0;
  }
}

onmessage = ({ data: m }) => {
  if (m.canvas) {
    try { gl = card(m.canvas, { any: !!m.any }); } catch (e) { gl = null; }
    if (!gl) { postMessage({ failed: true }); return; }
    dark = !!m.dark; frameMs = m.fps ? 1000 / m.fps : 0;
    shown = now();
    setRun(true);
  } else if ("dark" in m) dark = !!m.dark;
  else if ("run" in m) setRun(!!m.run);
  else if (m.leave) { if (!leaveAt) leaveAt = now(); if (!run) postMessage({ gone: true }); }
  else if (m.free) { setRun(false); gl?.free(); gl = null; postMessage({ freed: true }); }
};
