// Bent°Corner Web – the mini game (#/scalper): the desktop's mini game (qml ScalperGame.qml + ui/scalper.py), 1:1 in
// its rules and numbers, drawn on one canvas (the playfield 480 × 640, scaled to the width).
// Your card back is the ship. Collect boosters (+1, golden +5), shoot down scalpers (+1, with a "Sold out" sign 2 hits
// = +2). If a scalper reaches the line above the ship: −1 of 3 lives; boosters that fall past are simply gone.
// Phone: the ship follows the finger, while it is down it fires (the desktop's "hold = autofire"); a tap starts or
// continues; the Pause key under the field. Keyboard as on the desktop (←/→ A/D move, space W ↑ shoot, P/Esc pause).
// It pauses itself when the page is left or the phone hides it. "Less motion" (html.calm): no shaking, no bursts, the
// stars and the engine stand still, nothing blinks – the game itself runs, you start it on purpose.
// The best score: store.global settings "game_best" (the desktop's key). Pictures: logic/scalperart.js (generated from
// the desktop's own pixel images); the ship is your card back (settings "profile" → back, #/profile/back), without one
// the default back (ui/scalper.node: prof.back or DEFAULT_BACK, logic/backs.backCanvas) – never the logo.
// In the first-run setup (scanner 13.11.2026, ports' pages/setup.js): mount(el, {onBack, onGo}) -> {stop, setDone} plays
// the same game in place of the step while the data loads – "Back to setup" above it; setDone(true) while it is open
// shows the strip "Done – keep playing or let's go" (only with onGo). The setup imports this module directly, before
// the shell ever opened #/scalper – so mount needs no init(): texts from i18n.js, the best score from store.js.
// The game's name lives in ONE place: ui/scalper.py TITLE, here as art.title (tools/export_web_scalper.py); sc_title is
// set from it, so the shell's page title follows (lead 13.11.).
import art from "../logic/scalperart.js";
import { esc, tr, t as text_, addShared, addTexts } from "../i18n.js";
import { backCanvas } from "../logic/backs.js";
import * as F from "../logic/friends.js";
import shared from "../i18n/shared.js";
import { store, GLOBAL } from "../store.js";

addShared(shared);
addTexts({
  sc_title: [art.title, art.title],   // the name: ui/scalper.py TITLE through the export – never written here   // the setup's strip – web-own wording (operation only), the desktop has the same in ui/scalper.py
  sc_back: ["Back to setup", "Zurück zur Einrichtung"],
  sc_done: ["Done – everything is downloaded.", "Fertig – alles ist geladen."],
  sc_keep: ["Keep playing", "Weiterspielen"],
  sc_go: ["Let's go", "Los geht's"],
});

const FW = 480, FH = 640, LINE_Y = FH - 112, SHIP_Y = FH - 92;
const MAX = { ents: 40, shots: 24, parts: 90, floats: 8 };
let ctx = null, root = null, cv = null, g = null, raf = 0, last = 0, dpr = 1;
let imgs = null;
let G = null;            // the game (a new one per reset)
let best = 0;
let state = "start";     // start · play · pause · over
let pointerX = -1, pointerAt = 0, firing = false;
const keys = {};
let stars = [];
let blink = true, blinkT = 0;

const t = (k, v) => text_(k, v);
const glob = () => ctx?.store?.global || store(GLOBAL);   // the page's store, or – mounted in the setup – the same one directly
let listening = false;
const calm = () => document.documentElement.classList.contains("calm");
const fine = () => matchMedia("(pointer: fine)").matches;   // mouse and keyboard: the desktop's words

export default {
  key: "scalper",
  title: "sc_title",
  nav: "more",
  back: true,
  async init(c) {
    ctx = c;
    prep();
  },
  async show(el) {
    const h1 = el.closest("section")?.querySelector(".head h1");
    if (h1) h1.textContent = art.title;
    await open(el, "");
  },
  hide,
  onLang() { if (shown()) this.show(root); },
};

// pictures, stars and the keys – once (the page's init, or the setup's first mount)
function prep() {
  if (!imgs) {
    imgs = loadArt();
    stars = Array.from({ length: 60 }, () => ({ x: Math.random() * FW, y: Math.random() * FH, s: Math.random() * 1.5 + 0.4, v: Math.random() * 20 + 8 }));
  }
  if (!listening) {
    listening = true;
    addEventListener("keydown", onKey);
    addEventListener("keyup", onKeyUp);
    document.addEventListener("visibilitychange", () => { if (document.hidden && state === "play") state = "pause"; });
  }
}
// the field into el (top: extra HTML above it – the setup's "Back to setup" row)
async function open(el, top) {
  root = el;
  best = Number((await glob().get("settings", "game_best").catch(() => null))?.v) || 0;
  imgs.ship = backCanvas(F.profile(await glob().get("settings", "profile").catch(() => null))?.back, 120, 2);
  if (root !== el) return;   // stopped/remounted while loading
  root.innerHTML = top + `<div class="sc-wrap"><canvas class="sc-cv" aria-label="${esc(art.title)}"></canvas></div>` +
    `<div class="sc-row"><p class="sc-help">${esc(fine() ? tr("Move: mouse · A/D · ←/→    Shoot: click · space · W · ↑") : t("sc_touch"))}</p>` +
    `<button type="button" class="key sc-pause" data-act="pause">${esc(t("sc_pause"))}</button></div>`;
  cv = root.querySelector(".sc-cv");
  g = cv.getContext("2d");
  size();
  wire();
  if (state === "play") state = "pause";
  last = 0;
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(frame);
}
function hide() {
  if (state === "play") state = "pause";
  keysOff();
  cancelAnimationFrame(raf);
  raf = 0;
}

// ---------- in the first-run setup (ports' pages/setup.js) ----------
export function mount(el, { onBack, onGo } = {}) {
  prep();
  let done = false, stopped = false;
  if (!document.querySelector('link[data-page="scalper"]')) {   // the shell adds it only when #/scalper opens
    document.head.insertAdjacentHTML("beforeend", '<link rel="stylesheet" href="./css/scalper.css" data-page="scalper">');
  }
  el.classList.add("sc-mount");
  const top = `<div class="sc-top"><button type="button" class="key sc-back" data-act="back">‹ ${esc(t("sc_back"))}</button></div>` +
    `<div class="sc-done" role="status" hidden><p>${esc(t("sc_done"))}</p><div class="sc-done-keys">` +
    `<button type="button" class="key" data-act="keep">${esc(t("sc_keep"))}</button>` +
    `<button type="button" class="key on" data-act="go">${esc(t("sc_go"))}</button></div></div>`;
  const ready = open(el, top).then(() => {
    if (stopped || root !== el) return;
    el.querySelector('[data-act="back"]').addEventListener("click", () => onBack?.());
    el.querySelector('[data-act="keep"]').addEventListener("click", () => { el.querySelector(".sc-done").hidden = true; });
    el.querySelector('[data-act="go"]').addEventListener("click", () => onGo?.());
    if (done) strip();
  });
  function strip() {   // only with onGo, and only while a game runs (playing or paused) – never over the start screen
    const s = el.querySelector(".sc-done");   // or after game over (lead 13.11., = the desktop's ScalperGame.qml)
    if (s && onGo && (state === "play" || state === "pause")) s.hidden = false;
  }
  return {
    ready,
    stop() {
      if (stopped) return;
      stopped = true;
      if (state === "play") state = "pause";
      if (G && G.score > best) { best = G.score; glob().put("settings", { id: "game_best", v: best }).catch(e => console.warn("game_best:", e)); }
      hide();
      if (root === el) root = null;
      el.classList.remove("sc-mount");
    },
    setDone(on = true) {
      if (stopped || !on || done) return;
      done = true;
      strip();
    },
  };
}
const shown = () => root?.isConnected && !root.closest("[hidden]");

function loadArt() {
  const im = src => Object.assign(new Image(), { src });
  return { packs: art.packs.map(im), gold: im(art.gold), scalper: im(art.scalper), ship: null };   // ship: show()
}
function size() {
  dpr = Math.min(3, window.devicePixelRatio || 1);
  const w = cv.clientWidth || FW;
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(w * FH / FW * dpr);
}
function keysOff() { for (const k of Object.keys(keys)) keys[k] = false; firing = false; }

// ---------- the game (ScalperGame.qml: reset, burst, float, spawn, update) ----------
function reset() {
  G = { score: 0, lives: 3, t: 0, spawnIn: 0.6, sx: FW / 2, fireCd: 0, shake: 0, ents: [], shots: [], parts: [], floats: [] };
  state = "play";
}
function burst(x, y, col, n) {
  if (calm()) return;
  for (let i = 0; i < n && G.parts.length < MAX.parts; i++) {
    const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 160;
    G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.3, col });
  }
}
function float(x, y, s) { if (G.floats.length >= MAX.floats) G.floats.shift(); G.floats.push({ x, y, s, life: 1 }); }
function spawn() {
  if (G.ents.length >= MAX.ents) return;
  const r = Math.random(), vy = 70 + G.t * 1.3 + Math.random() * 40;
  if (r < 0.55) {
    const gold = Math.random() < 0.04;
    G.ents.push({ kind: gold ? "gold" : "pack", img: gold ? imgs.gold : imgs.packs[Math.floor(Math.random() * 3)], w: 30, h: 42,
                  x: 30 + Math.random() * (FW - 60), y: -50, vy: Math.min(260, vy * 0.9), wob: Math.random() * 6, dx: 0 });
  } else {
    const sold = G.t > 30 && Math.random() < 0.18;
    G.ents.push({ kind: "scalper", sold, hp: sold ? 2 : 1, img: imgs.scalper, w: 48, h: 36, x: 40 + Math.random() * (FW - 80), y: -50,
                  vy: Math.min(230, vy * 0.8), phase: Math.random() * 6, amp: 20 + Math.min(1, G.t / 150) * 40, dx: 0 });
  }
  G.spawnIn = Math.max(0.34, 1.05 - G.t * 0.01) * (0.7 + Math.random() * 0.6);
}
function update(dt) {
  G.t += dt;
  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (dir) { G.sx += dir * 380 * dt; pointerAt = 0; }
  else if (pointerX >= 0 && Date.now() - pointerAt < 4000) G.sx += (pointerX - G.sx) * Math.min(1, dt * 14);
  G.sx = Math.max(24, Math.min(FW - 24, G.sx));
  G.fireCd -= dt;
  if ((firing || keys.fire) && G.fireCd <= 0 && G.shots.length < MAX.shots) { G.shots.push({ x: G.sx, y: SHIP_Y - 30 }); G.fireCd = 0.19; }
  for (const s of G.shots) s.y -= 560 * dt;
  G.shots = G.shots.filter(s => s.y > -20 && !s.dead);
  G.spawnIn -= dt;
  if (G.spawnIn <= 0) spawn();
  for (const e of G.ents) {
    e.y += e.vy * dt;
    e.dx = e.kind === "scalper" ? Math.sin(G.t * 1.6 + e.phase) * e.amp : Math.sin(G.t * 3 + e.wob) * 3;
    const ex = e.x + e.dx, hw = e.w / 2, hh = e.h / 2;
    if (e.kind === "scalper") for (const s of G.shots) {
      if (!s.dead && Math.abs(s.x - ex) < hw && Math.abs(s.y - e.y) < hh) {
        s.dead = true; e.hp--; burst(s.x, s.y, "#ededed", 5);
        if (e.hp <= 0) { e.dead = true; const pts = e.sold ? 2 : 1; G.score += pts; burst(ex, e.y, "#d95926", 12); float(ex, e.y, "+" + pts); }
      }
    }
    if (e.dead) continue;
    if (e.y + hh >= LINE_Y) {
      if (e.kind === "scalper") {
        e.dead = true; G.lives--; G.shake = calm() ? 0 : 10; burst(ex, LINE_Y, "#d03b3b", 18); float(ex, LINE_Y - 20, "−1 ♥");
        if (G.lives <= 0) over();
      } else if (Math.abs(ex - G.sx) < hw + 20) {
        e.dead = true; const p2 = e.kind === "gold" ? 5 : 1; G.score += p2;
        burst(ex, LINE_Y, e.kind === "gold" ? "#e3c063" : "#bdbdc1", e.kind === "gold" ? 24 : 10); float(ex, LINE_Y - 20, "+" + p2);
      } else if (e.y - hh > LINE_Y) e.dead = true;
    }
  }
  G.shots = G.shots.filter(s => !s.dead);
  G.ents = G.ents.filter(e => !e.dead);
}
function over() {
  state = "over";
  keysOff();
  if (G.score > best) {
    best = G.score;
    G.newBest = true;
    glob().put("settings", { id: "game_best", v: best }).catch(e => console.warn("game_best:", e));
  }
}

// ---------- the frame ----------
function frame(now) {
  if (!root?.isConnected) { raf = 0; return; }
  raf = requestAnimationFrame(frame);   // runs while the page is open (hide() stops it); the shell may still hold it hidden
  if (!shown()) { last = 0; return; }
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
  last = now;
  if (!calm()) {
    const slow = state === "play" ? 1 : 0.3;
    for (const s of stars) { s.y += s.v * dt * slow; if (s.y > FH) { s.y = 0; s.x = Math.random() * FW; } }
  }
  if (state === "play") update(dt);
  if (G) {
    for (const p of G.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; p.life -= dt; }
    G.parts = G.parts.filter(p => p.life > 0);
    for (const f of G.floats) { f.y -= 40 * dt; f.life -= dt; }
    G.floats = G.floats.filter(f => f.life > 0);
    G.shake = Math.max(0, G.shake - dt * 30);
  }
  blinkT += dt;
  if (blinkT >= 0.5) { blinkT = 0; blink = !blink; }
  if (cv.width !== Math.round((cv.clientWidth || FW) * dpr)) size();
  draw();
}

function text(s, x, y, { size = 14, bold = false, color = "#ededed", display = false, align = "center", spacing = 0 } = {}) {
  g.font = `${bold ? (display ? "700" : "600") : "400"} ${size}px ${display ? '"Barlow", "Inter", sans-serif' : '"Inter", system-ui, sans-serif'}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = "middle";
  if ("letterSpacing" in g) g.letterSpacing = spacing + "px";
  for (const [i, line] of String(s).split("\n").entries()) g.fillText(line, x, y + i * size * 1.3);
}
function draw() {
  const k = cv.width / FW;
  g.setTransform(k, 0, 0, k, 0, 0);
  g.imageSmoothingEnabled = false;
  // the field: dark, rounded, a thin edge
  g.clearRect(0, 0, FW, FH);
  g.save();
  g.beginPath(); g.roundRect(0.5, 0.5, FW - 1, FH - 1, 16); g.fillStyle = "#0a0a0b"; g.fill();
  g.strokeStyle = "rgba(237,237,237,.12)"; g.lineWidth = 1; g.stroke();
  g.clip();
  const sh = G?.shake || 0;
  g.translate(sh ? (Math.random() - 0.5) * sh : 0, sh ? (Math.random() - 0.5) * sh : 0);
  for (const s of stars) { g.globalAlpha = 0.15 + s.s * 0.25; g.fillStyle = "#ededed"; g.fillRect(Math.round(s.x), Math.round(s.y), s.s, s.s); }
  g.globalAlpha = 1;
  g.fillStyle = "rgba(237,237,237,.22)";   // the line above the ship
  for (let i = 0; i < 40; i++) g.fillRect(i * 12, LINE_Y, 6, 1);
  if (G) {
    for (const e of G.ents) {
      const x = Math.round(e.x + e.dx - e.w / 2), y = Math.round(e.y - e.h / 2);
      if (e.kind === "gold") { g.fillStyle = "rgba(227,192,99,.22)"; g.beginPath(); g.roundRect(x - 6, y - 6, e.w + 12, e.h + 12, 8); g.fill(); }
      g.drawImage(e.img, x, y, e.w, e.h);
      if (e.sold) {   // the "Sold out" sign
        g.fillStyle = e.hp <= 1 ? "#8e8e8e" : "#ededed"; g.beginPath(); g.roundRect(x - 2, y - 16, 54, 13, 2); g.fill();
        text("SOLD OUT", x + 25, y - 9.5, { size: 9, bold: true, color: "#d03b3b" });
      }
    }
    g.fillStyle = "#ededed";
    for (const s of G.shots) g.fillRect(Math.round(s.x) - 1, Math.round(s.y), 3, 10);
  }
  if (state !== "start" && G) {   // the ship + its engine
    const sx = Math.round(G.sx - 21);
    g.fillStyle = "rgba(237,237,237,.55)";
    const f1 = calm() ? 6 : 4 + Math.random() * 6, f2 = calm() ? 5 : 3 + Math.random() * 5;
    g.fillRect(sx + 15, SHIP_Y + 30, 4, f1); g.fillRect(sx + 23, SHIP_Y + 30, 4, f2);
    g.drawImage(imgs.ship, sx, SHIP_Y - 30, 42, 60);
  }
  if (G) {
    for (const p of G.parts) { g.globalAlpha = Math.min(1, p.life * 1.6); g.fillStyle = p.col; g.fillRect(p.x, p.y, 3, 3); }
    g.globalAlpha = 1;
    for (const f of G.floats) { g.globalAlpha = Math.max(0, f.life); text(f.s, f.x, f.y - 8, { size: 16, bold: true }); }
    g.globalAlpha = 1;
  }
  g.restore();
  // the head: points · best · lives
  const score = G ? G.score : 0;
  text(String(score).padStart(4, "0"), 18, 24, { size: 22, bold: true, display: true, align: "left" });
  text("BEST " + best, FW / 2, 24, { size: 11, display: true, color: "#686868", spacing: 1 });
  for (let i = 0; i < 3; i++) { g.globalAlpha = i < (G ? G.lives : 3) ? 1 : 0.18; g.drawImage(imgs.ship, FW - 18 - 14 - (2 - i) * 20, 14, 14, 20); }
  g.globalAlpha = 1;
  if (state !== "play") overlay();
}
function overlay() {
  g.fillStyle = "rgba(10,10,12,.72)";
  g.beginPath(); g.roundRect(0.5, 0.5, FW - 1, FH - 1, 16); g.fill();
  const on = blink || calm(), cy = FH / 2, touch = !fine();
  if (state === "start") {
    g.drawImage(imgs.ship, FW / 2 - 42, cy - 200, 84, 120);
    text(art.title, FW / 2, cy - 50, { size: 40, bold: true, display: true });
    text(t("sc_intro"), FW / 2, cy, { size: 14, color: "#b5b5b5" });
    g.drawImage(imgs.packs[0], FW / 2 - 99, cy + 50, 30, 42); g.drawImage(imgs.gold, FW / 2 - 39, cy + 50, 30, 42);
    g.drawImage(imgs.scalper, FW / 2 + 21, cy + 53, 48, 36);
    if (on) text(touch ? t("sc_tap_start") : tr("Click or space to start"), FW / 2, cy + 130, { size: 14, bold: true });
    if (!touch) text(tr("Move: mouse · A/D · ←/→    Shoot: click · space · W · ↑"), FW / 2, cy + 162, { size: 11, color: "#686868" });
  } else if (state === "pause") {
    text(tr("PAUSED"), FW / 2, cy - 14, { size: 34, bold: true, display: true });
    text(touch ? t("sc_tap_on") : tr("P, click or space – continue"), FW / 2, cy + 22, { size: 14, color: "#b5b5b5" });
  } else if (state === "over") {
    text("SOLD OUT.", FW / 2, cy - 70, { size: 38, bold: true, display: true });
    text(String(G.score), FW / 2, cy - 10, { size: 64, bold: true, display: true });
    text(G.newBest && G.score > 0 ? tr("NEW BEST") : "BEST " + best, FW / 2, cy + 36, { size: 12, display: true, color: "#8e8e8e" });
    if (on) text(touch ? t("sc_tap_again") : tr("Click or space – again"), FW / 2, cy + 90, { size: 14, bold: true });
  }
}

// ---------- input ----------
function wire() {
  const field = x => (x - cv.getBoundingClientRect().left) * FW / cv.clientWidth;
  cv.addEventListener("contextmenu", e => e.preventDefault());
  cv.addEventListener("pointerdown", e => {
    e.preventDefault();
    cv.setPointerCapture?.(e.pointerId);
    pointerX = field(e.clientX); pointerAt = Date.now();
    if (state === "start" || state === "over") return reset();
    if (state === "pause") { state = "play"; return; }
    firing = true;
  });
  cv.addEventListener("pointermove", e => { pointerX = field(e.clientX); pointerAt = Date.now(); });
  for (const ev of ["pointerup", "pointercancel"]) cv.addEventListener(ev, () => { firing = false; });
  root.querySelector('[data-act="pause"]').addEventListener("click", () => {
    if (state === "play") state = "pause";
    else if (state === "pause") state = "play";
  });
}
function onKey(e) {
  if (!shown()) return;
  const k = e.key, fire = k === " " || k === "w" || k === "W" || k === "ArrowUp";
  const left = k === "a" || k === "A" || k === "ArrowLeft", right = k === "d" || k === "D" || k === "ArrowRight";
  if (k === "p" || k === "P" || k === "Escape") {
    if (state === "play") { state = "pause"; e.preventDefault(); }
    else if (state === "pause") { state = "play"; e.preventDefault(); }
    return;
  }
  if (!(fire || left || right || k === "Enter")) return;
  if (e.target?.matches?.("input, textarea")) return;
  e.preventDefault();
  if ((fire || k === "Enter") && !e.repeat && (state === "start" || state === "over")) return reset();
  if (state === "pause" && fire) { state = "play"; return; }
  if (fire) keys.fire = true;
  if (left) keys.left = true;
  if (right) keys.right = true;
}
function onKeyUp(e) {
  const k = e.key;
  if (k === " " || k === "w" || k === "W" || k === "ArrowUp") keys.fire = false;
  if (k === "a" || k === "A" || k === "ArrowLeft") keys.left = false;
  if (k === "d" || k === "D" || k === "ArrowRight") keys.right = false;
}
