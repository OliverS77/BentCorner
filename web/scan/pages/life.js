// Bent°Corner Web – Life counter (Oliver 13.11.2026 via Gordon/lead; plan labs/_ports/LEBENSPUNKTE-PLAN.md, lead + Gordon
// OK 14.11.). One screen for the whole table: the phone lies flat in the middle, every field turned toward its player
// (logic/life.js seats). Tap the left half −1 / the right half +1, hold for −10/+10; the sum of the last change shows
// briefly above the number. Commander damage, poison, tax … open INSIDE the field (no window); the round key in the
// middle opens a band across (dice, coin, who begins, undo, new game, settings, back) – no pop-up.
// Purely local: the game stays in this browser (localStorage "bc-life") – no server, no account, no Orbit, no backup.
// Pictures: Scryfall art_crop of the seat's commander, never filtered, with „Illus. {artist} · © Wizards of the Coast“
// (legal 13.11.); without network or picture a quiet colour instead – never a broken picture.
import * as L from "../logic/life.js";
import { esc } from "../i18n.js";
import { query } from "../logic/testhooks.js";
import { allowed as imgAllowed } from "../logic/off.js";
// R3b (Oliver 14.11., lead: the app's settings sign reads as a sun at this size): a clear gear of our own – 8 teeth
const GEAR = '<path d="M22.10 10.56 L22.10 13.44 L19.36 13.89 L18.54 15.87 L20.16 18.12 L18.12 20.16 L15.87 18.54 L13.89 19.36 L13.44 22.10 L10.56 22.10 L10.11 19.36 L8.13 18.54 L5.88 20.16 L3.84 18.12 L5.46 15.87 L4.64 13.89 L1.90 13.44 L1.90 10.56 L4.64 10.11 L5.46 8.13 L3.84 5.88 L5.88 3.84 L8.13 5.46 L10.11 4.64 L10.56 1.90 L13.44 1.90 L13.89 4.64 L15.87 5.46 L18.12 3.84 L20.16 5.88 L18.54 8.13 L19.36 10.11 Z"/><circle cx="12" cy="12" r="3.4"/>';

// own line icons (no game symbols, no colour emoji): poison drop, crossed blades, crown, bolt
const ICON = {
  poison: '<path d="M12 3c3 4.2 5.5 7.4 5.5 10.5a5.5 5.5 0 0 1-11 0C6.5 10.4 9 7.2 12 3z"/>',
  cmd: '<path d="M4 4l10 10M20 4L10 14M7 17l-3 3M17 17l3 3M12 12l-5 5M12 12l5 5"/>',
  crown: '<path d="M4 18h16M5 15l-1-8 5 4 3-6 3 6 5-4-1 8z"/>',
  bolt: '<path d="M13 3L6 13h5l-1 8 7-10h-5z"/>',
};
const ic = k => `<svg class="lf-ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

const KEY = "bc-life";
const HOLD_MS = 450, REPEAT_MS = 450, BURST_MS = 2000;
let ctx = null, root = null, g = null;
let open = null;          // {i, what: "cmd" | "more" | "seat"} – the panel inside one field
let band = null;          // null | "main" | a group of the round menu: "dice" | "game" | "table" | "out" | "new"
let result = "";          // the band's last dice/coin result (shown twice: 0° and 180°)
let lock = null;          // the Wake Lock sentinel
const bursts = new Map(); // seat -> {sum, timer}
let sizer = null;         // ResizeObserver of the fields
let lay = null;           // the current layout (logic/life.js layout): grid tracks, the fields' places and turns
let setup = null;         // round 3: the page „Runde einrichten“ is shown ({q: {i, text}} – the commander search of seat i)
const t = (k, v) => ctx.t(k, v);

export default {
  key: "life",
  title: "pg_life",
  nav: "more",
  back: true,
  async init(c) {
    ctx = c;
    (await import("../update.js")).blockReload("life", () => !saved);
    addEventListener("hashchange", () => { if (!onPage()) { release(); document.documentElement.classList.remove("lf-on"); } });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && onPage()) wake(); });
    // turned to landscape (a tablet) or back: the table is laid out again
    let wasWide = innerWidth > innerHeight;
    addEventListener("resize", () => { const w = innerWidth > innerHeight; if (w !== wasWide && visible()) { wasWide = w; refresh(); } });
  },
  async show(el) {
    root = el; g = load(); open = null; band = null; result = ""; setup = null;
    document.documentElement.classList.add("lf-on");   // the whole screen: the app's bottom keys and profile button step aside
    draw(); wake(); portrait();
  },
  onLang() { if (visible()) refresh(); },
};
const visible = () => root?.isConnected && !root.closest("[hidden]");
const onPage = () => /^#\/life\b/.test(location.hash);

// ---------- keeping the game (this browser only) ----------
function load() { try { return L.revive(JSON.parse(localStorage.getItem(KEY) || "null")); } catch (e) { return L.newGame(); } }
let saved = true;   // the last change reached the browser's storage (else a reload would lose it – no reload by itself)
function save() { root?.querySelector(".lf")?.classList.toggle("fresh", !g.undo.length); try { localStorage.setItem(KEY, JSON.stringify(g)); saved = true; } catch (e) { saved = false; /* private mode: the game lives as long as the page */ } }

// ---------- the screen stays on while the counter is open ----------
async function wake() {
  try { if (!lock && navigator.wakeLock) { lock = await navigator.wakeLock.request("screen"); lock.addEventListener?.("release", () => { lock = null; }); } }
  catch (e) { lock = null; }
}
function release() {
  try { lock?.release(); } catch (e) { /* gone */ } lock = null;
  try { screen.orientation?.unlock?.(); } catch (e) { /* not locked */ }
}
// 2 at the table: upright where the browser allows it (installed app / full screen); elsewhere nothing is forced – each
// field still faces its player (lead 14.11.)
function portrait() {
  if (g.n === 2 && L.baseOf(orientOf()) !== "me") screen.orientation?.lock?.("portrait").catch(() => {});
}

// ---------- pictures ----------
// legal Q5 (15.11.): an art_crop only together with its artist line – no artist known (yet): no picture, the seat's colour
const artOf = c => {
  const id = String(c?.id || "").replace(/_\d+$/, "");
  const url = c?.artist && /^[0-9a-f-]{36}$/i.test(id) ? `https://cards.scryfall.io/art_crop/front/${id[0]}/${id[1]}/${id}.jpg` : "";
  return url && imgAllowed(url) ? url : "";   // (logic/off.js) Magic's images switched off: the seat's colour
};
const nameOf = i => g.players[i].name || t("lf_seat", { n: i + 1 });

// ---------- drawing ----------
// the layout now: the menu's height (measured – 0 when closed), the big field (a panel open in it)
const orientOf = () => (L.ORIENTS.includes(g.opts.orient) ? g.opts.orient : "table");
function geom() {
  const inn = root?.querySelector(".lf-menu-in");
  return L.layout(g.n, { orient: orientOf(), landscape: innerWidth > innerHeight, big: open ? open.i : null, focus: open?.what === "cmd",
                         menuPx: band && inn ? inn.scrollHeight + 12 : 0 });
}
// only the tracks change (with a soft transition, css/life.css) – the fields keep their places, nothing jumps
function relayout() {
  const box = root?.querySelector(".lf");
  if (!box) return;
  lay = geom();
  box.style.gridTemplateColumns = lay.cols;
  box.style.gridTemplateRows = lay.rows;
  box.classList.toggle("banded", !!band);
  box.classList.toggle("bigopen", !!open);   // a field is big: the round key steps aside („Fertig“ in the field)
  // R3b 4b: the commander-damage view – the focus on that one person, the other fields strongly dimmed (a tap there: back)
  box.classList.toggle("focus", open?.what === "cmd");
  for (const c of box.querySelectorAll(".lf-cell")) c.classList.toggle("isbig", !!open && +c.dataset.i === open.i);
}
function draw() {
  lay = geom();
  const sheet = root.querySelector(".lfs");
  root.innerHTML = `<div class="lf back-${backKind()}${band ? " banded" : ""}${g.undo.length ? "" : " fresh"}${orientOf() === "me180" ? " upside" : ""}" style="grid-template-columns:${lay.cols};grid-template-rows:${lay.rows}">` +
    lay.cells.map((s, i) => `<div class="lf-cell" data-i="${i}" style="grid-column:${s.col};grid-row:${s.row}">` +
      `<div class="lf-in${g.players[i].life <= 0 ? " dead" : ""}" data-r="${s.r}">${cellHtml(i)}</div>` +
      // (Oliver 15.11.) the grip zone: round the table's middle (the gear), in each field's corner towards it – place() sets it
      `<button class="lf-grip" data-act="seat" aria-label="${esc(t("lf_grip"))}" hidden><span aria-hidden="true">⠛</span></button></div>`).join("") +
    `<div class="lf-menu" style="grid-column:${lay.menuCol};grid-row:${lay.menuRow}"><div class="lf-menu-in">${band ? bandHtml() : ""}</div></div>` +
    `<button class="lf-hub" data-act="hub" style="grid-column:${lay.menuCol};grid-row:${lay.menuRow}" aria-label="${esc(t("lf_settings"))}"><svg viewBox="0 0 24 24" aria-hidden="true">${GEAR}</svg></button></div>`;   // R3b: a gear
  if (sheet) root.appendChild(sheet);
  const box = root.querySelector(".lf");
  box.addEventListener("click", onClick);
  box.addEventListener("pointerdown", onDown);
  box.addEventListener("pointermove", dragMove);
  box.addEventListener("pointerup", e => dragEnd(e));
  box.addEventListener("pointercancel", () => dragEnd(null));
  box.addEventListener("change", onChange);
  box.addEventListener("input", onInput);
  box.addEventListener("error", e => { if (e.target.tagName === "IMG") { if (e.target.classList.contains("lf-mart")) { if (e.target.nextElementSibling?.classList.contains("lf-mcred")) e.target.nextElementSibling.remove(); e.target.remove(); } else noPicture(e.target); } }, true);
  // the turn needs the fields' real size: measured again whenever it changes (the page comes in with a transition)
  sizer?.disconnect();
  sizer = new ResizeObserver(() => place());
  for (const c of box.querySelectorAll(".lf-cell")) sizer.observe(c);
  requestAnimationFrame(() => { relayout(); place(); });
  if (band) camera(true);
}
// the menu opens / changes / closes: only its track grows or shrinks (it pushes in, the fields make room)
function menu() {
  const inn = root.querySelector(".lf-menu-in");
  if (!inn) return draw();
  if (band) {
    if (inn.querySelector(".lf-radial")) camera(false);   // already open: the camera swings (nothing is redrawn)
    else { inn.innerHTML = bandHtml(); camera(true); if (band === "main") inn.querySelector(".lf-radial")?.classList.add("intro"); }   // built up once (css)
  }
  relayout();
  if (!band) setTimeout(() => { if (!band && inn.isConnected) inn.innerHTML = ""; }, 320);
}
// the fields are turned: the inner frame gets the cell's size the other way round for ±90°, and learns where the round
// key touches its top row (so the name and the lines keep clear of it – lead/Gordon 14.11.)
function place() {
  const hub = root.querySelector(".lf-hub")?.getBoundingClientRect();
  for (const cell of root.querySelectorAll(".lf-cell")) {
    const inner = cell.querySelector(".lf-in"), r = +inner.dataset.r, b = cell.getBoundingClientRect();
    const side = Math.abs(r) === 90;
    inner.style.width = (side ? b.height : b.width) + "px";
    inner.style.height = (side ? b.width : b.height) + "px";
    inner.style.transform = `translate(-50%, -50%) rotate(${r}deg)`;
    const at = hub ? L.hubSide({ w: b.width, h: b.height }, { x: hub.left + hub.width / 2 - b.left, y: hub.top + hub.height / 2 - b.top }, r, hub.width / 2 + 6) : null;
    if (at) inner.dataset.hub = at; else delete inner.dataset.hub;
    const atB = hub ? L.hubSide({ w: b.width, h: b.height }, { x: hub.left + hub.width / 2 - b.left, y: hub.top + hub.height / 2 - b.top }, r, hub.width / 2 + 6, "bottom") : null;
    if (atB) inner.dataset.hubb = atB; else delete inner.dataset.hubb;
    gripZone(cell, b, hub);
  }
}
// (Oliver 15.11.) the grip zone: the part of the field within twice the gear's radius of the point of this field nearest
// the gear – for the fields round the middle a quarter round the gear, for the others their corner / edge towards it. The
// sign sits in it, a little into the field; the gear itself stays on top (still a key).
function gripZone(cell, b, hub) {
  const z = cell.querySelector(".lf-grip");
  if (!z) return;
  if (!hub || !hub.width) { z.hidden = true; delete cell.querySelector(".lf-in").dataset.grip; return; }
  const R = (root.querySelector(".lf-hub")?.offsetWidth || hub.width) / 2;   // its own size, not the scaled box (it grows back after the menu)
  const hx = hub.left + hub.width / 2 - b.left, hy = hub.top + hub.height / 2 - b.top;
  const ax = Math.min(Math.max(hx, 0), b.width), ay = Math.min(Math.max(hy, 0), b.height), Z = 2 * R;
  // the sign: beside the gear (1.5 radii from its middle, towards the field's middle); a field away from it: in its corner
  const far = Math.hypot(hx - ax, hy - ay) >= R, ox = far ? ax : hx, oy = far ? ay : hy;
  // (Oliver 15.11. evening) exactly on the 45° diagonal into the field (from the gear's middle, or the far field's corner)
  const sx = Math.abs(b.width / 2 - ox) < 1 ? 0 : Math.sign(b.width / 2 - ox), sy = Math.abs(b.height / 2 - oy) < 1 ? 0 : Math.sign(b.height / 2 - oy);
  const d = Math.hypot(sx, sy) || 1, k = far ? 0.9 * R : 1.7 * R;   // (Oliver 15.11. late: a little nearer the middle)
  z.hidden = false;
  z.style.left = `${ax - Z}px`; z.style.top = `${ay - Z}px`; z.style.width = z.style.height = `${2 * Z}px`;
  z.firstElementChild.style.left = `${ox + sx / d * k - ax + Z}px`; z.firstElementChild.style.top = `${oy + sy / d * k - ay + Z}px`;
  // which corner of the field (in its own, turned frame) the sign sits in – the artist line and the little table keep clear
  const inner = cell.querySelector(".lf-in"), a = (+inner.dataset.r || 0) * Math.PI / 180, dx = ox + sx / d * k - b.width / 2, dy = oy + sy / d * k - b.height / 2;
  inner.dataset.grip = (-dx * Math.sin(a) + dy * Math.cos(a) > 0 ? "b" : "t") + (dx * Math.cos(a) + dy * Math.sin(a) > 0 ? "r" : "l");
}
function noPicture(img) {
  const art = img.closest(".lf-art");
  img.remove();
  if (art && !art.querySelector("img")) art.closest(".lf-in")?.classList.add("noimg");
}

function cellHtml(i) {
  const p = g.players[i], pics = p.cmdrs.map(artOf).filter(Boolean);
  let html = `<div class="lf-art${pics.length > 1 ? " two" : ""}" style="background:${esc(p.color)}">` +
    pics.map(u => `<img src="${esc(u)}" alt="" crossorigin="anonymous" referrerpolicy="no-referrer" decoding="async">`).join("") + `</div>`;
  if (open?.i === i) return html + `<div class="lf-panel${open.what === "more" ? "" : " cmd"}">${panelHtml(i)}</div>` +
    (pics.length ? `<div class="lf-credbar">${rowCredit(i)}</div>` : "");   // (legal Q5: the artist line stays with the picture)
  // (Oliver 15.11.) the whole field is the ± area (left −, right +) – only the framed keys (name, grip, chips, little table) are not
  html += `<i class="lf-dead" aria-hidden="true"><svg viewBox="0 0 24 24">${SKULL}</svg></i>`;   // (Oliver 15.11. late) shown at life ≤ 0
  html += `<button class="lf-tap minus" data-d="-1" aria-label="−1"></button><button class="lf-tap plus" data-d="1" aria-label="+1"></button>`;
  // the name in the middle over the number; Monarch / Initiative at the end
  // (Oliver 15.11.) only the name over the number – a tap on it opens the player's menu (Gift, Tax, Monarch, Initiative, seat)
  html += `<div class="lf-top"><span class="lf-who"><button class="lf-name" data-act="more">${esc(nameOf(i))}</button></span></div>` +
    `<div class="lf-mid">` +
    // R3b (Oliver 14.11.): − and + right beside the number, big – the tap areas stay the field's halves
    `<span class="lf-num"><i class="lf-g" aria-hidden="true">−</i><b class="lf-life${u69c(p.life)}">${p.life}</b><i class="lf-g" aria-hidden="true">+</i></span>` +
    `<i class="lf-delta">${burstText(i)}</i></div>` +
    `<div class="lf-out">${outHtml(p)}</div>` +
    `<div class="lf-row">${rowHtml(i)}</div>` +
    `<div class="lf-foot">${rowCredit(i)}</div>`;   // (the artist line: a line of its own at the very bottom – whole width, names never squeezed)
  return html;
}
// commander damage (round 3, lead 14.11.): a little table in the field's corner – one small field per opponent where
// that one sits, seen from this seat (logic/life.js mapOf); only the number, the opponent's colour, from 21 lit; a partner
// gives two numbers. Too narrow for the table: one row of numbers in table order (css/life.css). Tap: the big view.
// (Oliver 15.11.) the bottom row: the little table, the artist line in the middle as the field's footer (quiet; a tap: the
// full line – legal 14.11.), the chips – all on one bottom edge
function rowHtml(i) {
  const p = g.players[i], artists = [...new Set(p.cmdrs.filter(c => artOf(c)).map(c => c.artist).filter(Boolean))];
  return badges(i);
}
function badges(i) {
  if (!L.MODES[L.modeOf(g)].dmg) return "";   // (Oliver 15.11. late) a mode without commander damage: no little table
  const p = g.players[i];
  const line = L.sources(g, i, lay ? L.ringOf(lay.cells) : null)
    .map(s => `<b style="background:${esc(g.players[s.seat].color)}"${(p.cmd[s.key] || 0) >= L.CMD_OUT ? ' class="hot"' : ""}>${p.cmd[s.key] || 0}</b>`).join("");
  return `<button class="lf-mapk" data-act="cmd" aria-label="${esc(t("lf_cmd_from"))}">${mapHtml(i, false)}<span class="lf-mapl">${line}</span>` +
    // a very short field (8 at the table on a small phone): one chip – the highest commander damage, lit from 21 (R3b 2)
    `<span class="lf-mapc${L.cmdMax(p) >= L.CMD_OUT ? " hot" : ""}">${ic("cmd")}${L.cmdMax(p)}</span></button>`;
}
// the little table. mode "cmd": the commander-damage view, big (the same places, + on each upper half, − on the lower);
// mode "seat": the seat change (round 3, lead 14.11.) – tap another place and the two change seats
function mapHtml(i, mode = false) {
  const big = !!mode;
  const p = g.players[i], m = L.mapOf(lay.cells, i), v = k => p.cmd[k] || 0;
  const one = c => {
    const at = `grid-area:${c.row} / ${c.col}`;
    if (c.self && !big) return `<i class="lf-mc du" style="${at}"></i>`;
    // (Oliver 15.11.) one's own place IS the „Fertig“ key – the whole tile, no „du“, no box in it
    if (c.self) return `<button class="lf-mc du big" data-act="done" style="${at}">${esc(t("lf_done"))}` +
      (mode === "cmd" ? `<span class="lf-cmdout"${L.outWhy(p) === "cmd" ? "" : " hidden"}>${esc(t("lf_out_cmd"))}</span>` : "") + `</button>`;
    if (mode === "seat") return `<button class="lf-mc big lf-swap" data-act="swap" data-j="${c.seat}" style="${at};background:${esc(g.players[c.seat].color)}">` +
      `<small>${esc(t("lf_seat", { n: c.seat + 1 }))}</small><b>${esc(nameOf(c.seat))}</b></button>`;
    const q = g.players[c.seat], two = L.twoOf(q), ks = two ? [L.src(c.seat), L.src(c.seat, 1)] : [L.src(c.seat)];
    const cls = `lf-mc${ks.some(k => v(k) >= L.CMD_OUT) ? " hot" : ""}${two ? " two" : ""}`;
    if (!big) return `<i class="${cls}" style="${at};background:${esc(q.color)}">${ks.map(k => `<b data-v="${k}">${v(k)}</b>`).join("")}</i>`;
    const who = nameOf(c.seat);
    // R3b 4b (Oliver 14.11.): − and + left / right beside the number like the life; the opponent's commander as picture
    // (darkened; a partner: each half its own); no picture: the opponent's colour
    const pic = n => {
      const c = artOf(q.cmdrs[two ? n : 0]) ? q.cmdrs[two ? n : 0] : !two && artOf(q.cmdrs[1]) ? q.cmdrs[1] : null;
      return c ? `<img class="lf-mart" src="${esc(artOf(c))}" alt="" crossorigin="anonymous" referrerpolicy="no-referrer" decoding="async">` +
        `<i class="lf-mcred"><i>© WotC ·</i> <i>${esc(t("lf_ill", { names: c.artist }))}</i></i>` : "";   // (legal Q5: every picture its line)
    };
    // (Oliver 15.11.) „2 Commander“ / „1 Commander“ top right – the same partner setting as in „Runde einrichten“; not when two
    // commanders are chosen there (then it is fixed by the cards)
    const twoKey = mode === "cmd" && q.cmdrs.length < 2
      ? `<button class="lf-two" data-act="two" data-j="${c.seat}" aria-pressed="${two}"><span class="lo">${esc(t(two ? "lf_one_cmdr" : "lf_two_cmdr"))}</span><span class="ls">${two ? "1×" : "2×"}</span></button>` : "";
    return `<div class="${cls} big" style="${at};background:${esc(q.color)}"><small>${esc(who)}</small>${twoKey}<div class="lf-mh">` +
      ks.map((k, n) => {
        const nm = esc(who + (two ? ` ${n + 1}` : ""));
        return `<div class="lf-mx">${pic(n)}<button class="lf-mt minus" data-kind="cmd:${k}" data-d="-1" aria-label="${nm} −1"></button>` +
          `<button class="lf-mt plus" data-kind="cmd:${k}" data-d="1" aria-label="${nm} +1"></button>` +
          `<span class="lf-mnum"><i aria-hidden="true">−</i><b data-v="${k}"${u69(v(k)) ? ' class="u69"' : ""}>${v(k)}</b><i aria-hidden="true">+</i></span></div>`;
      }).join("") + `</div></div>`;
  };
  // big: a column with a partner in it twice as wide (two halves, each ± at least 44 px)
  // big: a column with a partner in it twice as wide (its two halves stack, each with − left / + right ≥ 44 px)
  const colW = Array.from({ length: m.cols }, () => 1);   // (Oliver 15.11. late) the same room for everyone, two commanders or one
  const label = mode === "seat" ? t("lf_swap") : t("lf_cmd_from");
  // a row with a split tile that carries the „1 Commander“ key: its header line on top – each half still at least 44 px
  const rowH = Array.from({ length: m.rows }, (_, k) => !big ? "auto"
    : "minmax(88px, 1fr)");   // (every opponent the same room; never under two 44 px halves, also stacked – a very small phone scrolls)
  return `<span class="lf-map${big ? " big" + (m.cols >= 4 ? " c4" : "") : ""}"${big ? ` role="group" aria-label="${esc(label)}"` : ""} style="grid-template-columns:${colW.map(w => `minmax(0, ${w}fr)`).join(" ")};` +
    (big && m.cols >= 4 ? `--cw:${colW.map((_, k) => `minmax(0, ${mode === "cmd" && m.cells.some(c => c.col === k + 1 && !c.self && L.twoOf(g.players[c.seat])) ? 2 : 1}fr)`).join(" ")};` : "") +
    `grid-template-rows:${rowH.join(" ")}">${m.cells.map(one).join("")}</span>`;
}
// legal 14.11. (R3b): one line, the copyright first – „© WotC · Illus. {names}“, cut only at the end of the names; a tap
// opens the full line „Illus. {names} · © Wizards of the Coast“ in the same field, another tap closes it
function rowCredit(i) {
  const artists = [...new Set(g.players[i].cmdrs.filter(c => artOf(c)).map(c => c.artist))];
  return artists.length ? creditHtml(artists) : "";
}
// (Oliver 15.11. late) no tap any more: what has to stand there stands there – one line per commander's picture, partners
// side by side. legal 15.11.: „© WotC · Ill. {name}“; the name is never cut („…“) – short of room the line breaks in two
// (first „© WotC“, under it „Ill. {name}“); the type never below 10 px
const creditOpen = new Set();
const creditHtml = artists => `<span class="lf-credit${artists.length > 1 ? " two" : ""}" aria-label="${esc(artists.map(names => t("lf_illus", { names })).join(" · "))}">` +
  artists.map(names => `<span><i>© WotC ·</i> <i>${esc(t("lf_ill", { names }))}</i></span>`).join("") + `</span>`;
const outText = p => ({ cmd: t("lf_out_cmd"), poison: t("lf_out_poison"), life: t("lf_out_life") })[L.outWhy(p)] || "";
// the out line in its long and its short form – a tiny field (8 at the table on a small phone) shows the short one (R3b 2)
const outHtml = p => { const w = L.outWhy(p); return w ? `<span class="lo">${esc(outText(p))}</span><span class="ls">${esc(t("lf_out_" + w + "_s"))}</span>` : ""; };
const burstText = i => { const b = bursts.get(i); return b?.sum ? (b.sum > 0 ? "+" : "−") + Math.abs(b.sum) : ""; };

// one row with the whole left half − and the whole right half + (Gordon 14.11.: at least 44 px, like the life)
// a lone 6 or 9 gets a line under it (L.u69, Oliver 04.12.2026) – the big numbers in the field only
const u69 = L.u69;
const u69c = v => u69(v) ? " u69" : "";
function setNum(el, v) { el.textContent = v; el.classList.toggle("u69", u69(v)); }
const pmRow = (kind, label, value, i, cls = "") =>
  `<div class="lf-pm${cls}"><button data-act="pm" data-i="${i}" data-kind="${esc(kind)}" data-d="-1" aria-label="−">−</button>` +
  `<span><small>${esc(label)}</small><b${u69(value) ? ' class="u69"' : ""}>${esc(String(value))}</b></span>` +
  `<button data-act="pm" data-i="${i}" data-kind="${esc(kind)}" data-d="1" aria-label="+">+</button></div>`;

function panelHtml(i) {
  const p = g.players[i];
  if (open.what === "cmd") return mapHtml(i, "cmd");    // the whole field: the little table, big („Fertig“, the out hint on one's own place)
  if (open.what === "seat") return mapHtml(i, "seat");  // who sits where: tap a place to change seats
  if (open.what === "more") {   // (Oliver 15.11.) the player's menu – from the name: nothing of it in the field any more
    const two = L.twoOf(p);
    return pmRow("poison", t("lf_poison_s"), p.poison, i, " big" + (p.poison >= L.POISON_OUT ? " hot" : "")) +
      (L.MODES[L.modeOf(g)].cmdrs ? pmRow("tax0", t(two ? "lf_tax_s1" : "lf_tax_s"), "+" + p.tax[0], i, " big") + (two ? pmRow("tax1", t("lf_tax_s2"), "+" + p.tax[1], i, " big") : "") : "") +
      (g.opts.energy ? pmRow("energy", t("lf_energy_s"), p.energy, i, " big") + pmRow("exp", t("lf_exp_s"), p.exp, i, " big") : "") +
      `<div class="lf-keys"><button class="key${g.monarch === i ? " on" : ""}" data-act="crown" data-which="monarch">${ic("crown")}${esc(t("lf_monarch"))}</button>` +
      `<button class="key${g.initiative === i ? " on" : ""}" data-act="crown" data-which="initiative">◆ ${esc(t("lf_initiative"))}</button>` +
      `<button class="key" data-act="seat">${esc(t("lf_seat_change"))}</button></div>` + doneKey();
  }
  return "";
}
const doneKey = () => `<button class="key wide lf-done" data-act="done">${esc(t("lf_done"))}</button>`;

// the card search: Magic, legendary first, one hit per name
function hits(q) {
  q = String(q || "").trim();
  if (q.length < 2 || ctx.game?.key !== "mtg") return [];
  const seen = new Set(), all = ctx.cards.find(q, { limit: 400 }).filter(Boolean);
  const legend = c => /legendary/i.test(c.type_line || "") ? 0 : 1;
  return all.sort((a, b) => legend(a) - legend(b)).filter(c => !seen.has(c.name) && seen.add(c.name)).slice(0, 6);
}
function hitsHtml(i) {
  const q = setup?.q?.i === i ? setup.q.text : "";
  if (!q || q.trim().length < 2) return "";
  const hs = hits(q);
  return hs.length ? hs.map(c => `<button class="lf-hit" data-act="pick" data-id="${esc(c.id)}">${esc(c.name)}</button>`).join("")
                   : `<p class="lf-ph">${esc(t("lf_none"))}</p>`;
}

// (Oliver 15.11.) the middle: a round menu – a thin circle, four groups resting on its rim (never turning). Each group gets
// its own three points later; until then they stand plainly in the circle's middle, so nothing is lost on the way.
const RING = [
  ["dice", '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/><circle cx="12" cy="12" r="1.2"/>'],
  ["game", '<path d="M6 21V4M6 4h11l-2.5 4L17 12H6"/>'],
  ["table", '<circle cx="12" cy="12" r="5"/><circle cx="12" cy="3.5" r="1.3"/><circle cx="12" cy="20.5" r="1.3"/><circle cx="3.5" cy="12" r="1.3"/><circle cx="20.5" cy="12" r="1.3"/>'],
  ["out", '<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/>'],
];
// (Oliver 15.11., step 3 – replaces the zoom of step 2) a tap on a group = the camera PANS (no zoom): linear along one
// axis, ease-in-out, to the side the group lies on; the group stays lit and becomes the anchor (the middle) of its own
// circle with its points on the rim. Each group has its own circle, only the current one is visible. Back: pick a point
// or tap the group again – its icon fades to a back arrow meanwhile. Only transform and opacity move, nothing jumps.
const RPOS = [[0, -34], [34, 0], [0, 34], [-34, 0]];   // the four groups on the main rim, in % of the box from its middle
const SUBR = 29;                                        // a group's own circle (radius, % of the box)
// (Oliver 15.11., step 3b) a group's circle hangs OUTSIDE it: the group sits on that circle's rim (where it came from)
// and becomes the back key there; the camera pans to the circle's middle – the group itself never moves
const subMid = n => { const [x, y] = RPOS[n], l = Math.hypot(x, y); return [x + SUBR * x / l, y + SUBR * y / l]; };
const BACK = '<path d="M15 5l-7 7 7 7"/>';
const SKULL = '<path d="M12 3.5a7.5 7.5 0 0 0-7.5 7.5c0 2.5 1.1 4.3 2.9 5.4v2.9c0 .6.5 1.2 1.2 1.2h6.8c.7 0 1.2-.6 1.2-1.2v-2.9c1.8-1.1 2.9-2.9 2.9-5.4A7.5 7.5 0 0 0 12 3.5z"/><circle cx="9.2" cy="11.2" r="1.7"/><circle cx="14.8" cy="11.2" r="1.7"/><path d="M12 13.6l-.9 1.9h1.8zM10.3 20.5v-2.2M12 20.5v-2.2M13.7 20.5v-2.2"/>';
const ROT = '<path d="M12 3A9 9 0 1 1 4.21 7.5"/><path d="M0.9 9.2L4.21 7.5L4.6 11.2"/>';
// (Oliver 15.11. late) the words sit calmly under every icon, on one line; a point at the circle's side shifts its word
// inwards so the circle line never runs through it: "r" = the point on the right (word to the left), "l" = mirrored
const side = deg => { const c = Math.cos(deg * Math.PI / 180); return c > 0.9 ? "r" : c < -0.9 ? "l" : "c"; };
// (Oliver 15.11. late) the visible way back to the game, two kinds to compare (?v=1 / ?v=2 in the address):
// 1 = the gear stays where it is, inverted, and closes the menu; 2 (default) = a lit gear in the ring's middle that pans
// away with the ring (the middle of a group's circle stays free for the RNG result)
const backKind = () => { try { return query().get("v") === "1" ? 1 : 2; } catch (e) { return 2; } };   // (the URL only through logic/testhooks.js)
const SUBS = {                                          // [act, label key, icon, extra attributes]
  dice: [["d6", "lf_d6", '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/>'],
         ["d20", "lf_d20", '<path d="M12 3l8 5v8l-8 5-8-5V8z M12 3v6M4 8l8 1 8-1M12 9l-5 8h10z"/>'],
         ["coin", "lf_coin", '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/>']],
  // (Oliver 15.11. evening) Spiel → Reset · Setup · First – Setup itself can start a new game („New“ in its head)
  // (Oliver 15.11. late) top Einrichten, right Neustart (asks Ja / Nein in its own circle), bottom Start
  game: [["band", "lf_m_setup", '<path d="M5 19l1-4L16 5l3 3L9 18zM14 7l3 3"/>', ' data-b="setup"'],
         ["band", "lf_m_reset", '<path d="M4 12a8 8 0 0114-5l2-2v6h-6l2-2a5 5 0 10.5 6"/>', ' data-b="reset"'],
         ["first", "lf_m_first", '<path d="M6 21V4M6 4h11l-2.5 4L17 12H6"/>']],
  reset: [["new", "lf_m_yes", '<path d="M5 12l5 5L19 7"/>', ' data-same="1"'],   // Ja: everyone back to the start
          ["up", "lf_m_no", '<path d="M6 6l12 12M18 6L6 18"/>']],              // Nein: back to the Spiel circle
  // (Oliver 15.11. late) Spiel → Einrichten: Bearbeiten · Neu · Laden (Laden later – greyed out)
  setup: [["setup", "lf_m_edit", '<path d="M5 19l1-4L16 5l3 3L9 18zM14 7l3 3"/>'],
          ["setupnew", "lf_m_newgame", '<path d="M12 5v14M5 12h14"/>'],
          ["load", "lf_m_load", '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14"/>', ' disabled']],
  table: [["orient", "lf_m_rotate", ROT],   // (Oliver 15.11. late) a circle with an arrow, the current orientation's number inside
          ["grips", "lf_m_seats", '<circle cx="9" cy="7" r="1.4"/><circle cx="15" cy="7" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="9" cy="17" r="1.4"/><circle cx="15" cy="17" r="1.4"/>']],
  out: [["leave", "lf_m_yes", '<path d="M5 12l5 5L19 7"/>'],   // (Oliver 15.11. late) „End?“ – yes: to the app; no: back to the game
        ["hub", "lf_m_no", '<path d="M6 6l12 12M18 6L6 18"/>']],
};
const groupOf = k => (k === "new" || k === "setup" || k === "reset" ? "game" : k);
const isGroup = k => !!k && k !== "main";
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
// (Oliver 15.11. late, round 7b) a point of a group's circle can open its own circle, hanging outside that point the same
// way (Spiel → Einrichten → Bearbeiten · Neu · Laden): the view pans on to it, the point becomes the back arrow there
const PARENT = { setup: "game", reset: "game" };
const outOf = n => Math.atan2(RPOS[n][1], RPOS[n][0]) * 180 / Math.PI;
// the places on a circle's rim (the way back sits towards where it hangs): three = both sides + outwards, two = evenly
const angsOf = (k, out) => ((SUBS[k] || []).length === 2 ? [out - 60, out + 60] : [out - 90, out, out + 90]);
// a nested circle: its middle (in % of the box from the ring's middle) and the way it points out
function nestOf(k) {
  const par = PARENT[k], n = RING.findIndex(r => r[0] === par), [cx, cy] = subMid(n);
  const idx = SUBS[par].findIndex(it => (it[3] || "").includes(`data-b="${k}"`)), out = angsOf(par, outOf(n))[idx], a = out * Math.PI / 180;
  return { mid: [cx + 2 * SUBR * Math.cos(a), cy + 2 * SUBR * Math.sin(a)], out };
}
// a circle's points round its middle; the order of the build-up: clockwise from 12 o'clock
function subHtml(k, out) {
  const items = SUBS[k] || [], angs = angsOf(k, out);
  const pos = (d, r = SUBR) => { const a = d * Math.PI / 180; return `left:${(50 + r * Math.cos(a)).toFixed(2)}%;top:${(50 + r * Math.sin(a)).toFixed(2)}%`; };
  const clock = d => (((d + 90) % 360) + 360) % 360, rank = angs.map(d => angs.filter(o => clock(o) < clock(d)).length);
  const res = k === "dice" && result
    ? `<p class="lf-rres" style="${pos(0, 0)}"><b class="lf-rr flip">${esc(result)}</b><b class="lf-rr">${esc(result)}</b></p>` : "";
  return items.map(([act, lab, ico, extra = ""], n) => {
    const label = t(lab), rot = act === "orient", opens = extra.includes("data-b=");
    const num = rot ? `<em>${L.ORIENTS.indexOf(orientOf()) + 1}/${L.ORIENTS.length}</em>` : "";
    // a point that opens its own circle carries the back arrow too (pointing back to this circle's middle)
    const inner = opens ? `<b class="lf-ico">${svg(ico)}</b><b class="lf-back" style="transform:rotate(${Math.round(angs[n])}deg)">${svg(BACK)}</b>` : `${svg(ico)}${num}`;
    return `<button class="lf-rs" data-act="${act}"${extra} data-lx="${side(angs[n])}" data-lxs="${side(angs[n] + 180)}" style="${pos(angs[n])};--k:${rank[n]}"${rot ? ` aria-label="${esc(label + " " + t("lf_or_" + orientOf()))}"` : ""}>` +
      `<i${rot ? ' class="lf-rot"' : ""}>${inner}</i><span>${esc(label)}</span></button>`;
  }).join("") + res;
}
function bandHtml() {
  const ring = r => `<svg class="lf-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${r}" pathLength="100" transform="rotate(-90 50 50)"/></svg>`;
  const nests = Object.keys(PARENT).map(k => { const { mid } = nestOf(k); return `<div class="lf-sub lf-nest" data-g="${k}" style="--sx:${mid[0]}%;--sy:${mid[1]}%" inert>${ring(SUBR)}<div class="lf-subin"></div></div>`; }).join("");
  return `<div class="lf-radial"><div class="lf-world">${ring(34)}` +
    RING.map(([k], n) => `<div class="lf-sub" data-g="${k}" style="--sx:${subMid(n)[0]}%;--sy:${subMid(n)[1]}%" inert>${ring(SUBR)}<div class="lf-subin"></div></div>`).join("") + nests +
    (backKind() === 2 ? `<button class="lf-rhub" data-act="hub" aria-label="${esc(t("lf_back"))}"><i><svg viewBox="0 0 24 24" aria-hidden="true">${GEAR}</svg></i></button>` : "") +
    RING.map(([k, d], n) => `<button class="lf-rk" data-act="band" data-b="${k}" data-at="${n}" data-lx="${side(outOf(n))}" data-lxs="${side(outOf(n) + 180)}" style="left:${50 + RPOS[n][0]}%;top:${50 + RPOS[n][1]}%">` +
      `<i><b class="lf-ico">${svg(d)}</b><b class="lf-back" style="transform:rotate(${Math.round(outOf(n))}deg)">${svg(BACK)}</b></i><span>${esc(t("lf_g_" + k))}</span></button>`).join("") +
    `</div></div>`;
}
// the camera: where it looks. A group: the world pans so its circle's middle sits in the middle (a nested circle: on to
// that one); the main circle: back to the middle. `jump` – no glide (the menu has just opened). A circle that comes into
// view builds itself (icons, then the line, then the words – like the ring).
function camera(jump) {
  const rad = root?.querySelector(".lf-radial");
  if (!rad) return;
  const k = groupOf(band), at = RING.findIndex(r => r[0] === k), nest = PARENT[band] ? band : "";
  if (jump) rad.classList.add("still");
  const [x, y] = nest ? nestOf(nest).mid : at >= 0 ? subMid(at) : [0, 0];
  rad.style.setProperty("--cx", -x + "%"); rad.style.setProperty("--cy", -y + "%");
  rad.dataset.g = at >= 0 ? k : "";
  rad.dataset.g2 = nest;
  for (const s of rad.querySelectorAll(".lf-sub")) {
    const nested = s.classList.contains("lf-nest"), on = nested ? s.dataset.g === nest : s.dataset.g === k;
    const was = s.classList.contains("on");
    s.classList.toggle("on", on); s.inert = !on;
    if (!on) { s.classList.remove("intro"); s.dataset.done = ""; continue; }
    // (filled when it comes into view, or anew for a result; a parent stays as it is while a nested circle is open)
    if (!was || s.dataset.done !== "1" || s.dataset.g === "dice") {
      s.querySelector(".lf-subin").innerHTML = subHtml(s.dataset.g, nested ? nestOf(s.dataset.g).out : outOf(at));
      s.dataset.done = "1";
    }
    if (!was) {   // (only once – a result drawn anew later must not build the circle again)
      s.classList.remove("intro"); void s.offsetWidth; s.classList.add("intro");
      clearTimeout(s._intro); s._intro = setTimeout(() => s.classList.remove("intro"), 1000);
    }
    if (!nested) for (const p of s.querySelectorAll(".lf-rs[data-b]")) {
      const lit = p.dataset.b === nest;
      p.classList.toggle("on", lit);
      p.setAttribute("aria-label", lit ? t("lf_back") + " – " + p.textContent : p.textContent);
    }
  }
  for (const b of rad.querySelectorAll(".lf-rk")) {
    const on = b.dataset.b === k;
    b.classList.toggle("on", on); b.inert = at >= 0 && (!on || !!nest);
    const hub = rad.querySelector(".lf-rhub"); if (hub) hub.inert = at >= 0;
    b.setAttribute("aria-label", on ? t("lf_back") + " – " + t("lf_g_" + k) : t("lf_g_" + b.dataset.b));
  }
  if (jump) { void rad.offsetWidth; rad.classList.remove("still"); }
}

// ---------- round 3 (Oliver 14.11. via Gordon/lead): „Runde einrichten“ – upright, the device's own keyboard ----------
// Everything typed lives here: seats and their names, each seat's commander (card search, Magic) or a partner without a
// card, the background colour, starting life, the options. On the table itself nothing is typed any more.
const partnerKey = p => `<button class="pill${p.partner ? " on" : ""}" data-act="partner">${esc(t("lf_partner"))}</button>`;
function setupHtml() {
  const mtg = ctx.game?.key === "mtg";
  const pills = (act, list, on) => list.map(n => `<button class="pill${n === on ? " on" : ""}" data-act="${act}" data-n="${n}">${n}</button>`).join("");
  const mode = L.MODES[L.modeOf(g)], partners = L.modeOf(g) === "cmd";
  const seat = i => {
    const p = g.players[i], two = partners && p.cmdrs.length > 0 && p.cmdrs.length < 2;
    return `<section class="lfs-p" data-i="${i}" style="--seat:${esc(p.color)}">` +
      `<label class="lfs-f"><small>${esc(t("lf_seat", { n: i + 1 }))} · ${esc(t("lf_name"))}</small>` +
      `<input class="lf-nm" maxlength="24" autocomplete="off" enterkeyhint="done" value="${esc(p.name)}" placeholder="${esc(t("lf_seat", { n: i + 1 }))}"></label>` +
      p.cmdrs.map((c, k) => `<div class="lf-has"><span>${esc(c.name)}</span><button class="key" data-act="uncmdr" data-k="${k}">${esc(t("lf_remove"))}</button></div>`).join("") +
      // one search at a time (lead 14.11.: search and switch read twice): no commander yet – its search, then „Partner“;
      // one commander – only „Partner“, and with it on, the search for the partner's card (optional)
      (two ? partnerKey(p) : "") +
      (p.cmdrs.length === 0 || (two && p.partner) ? (mtg
        ? `<label class="lfs-f"><small>${esc(t(two ? "lf_cmdr2" : mode.cmdrs ? "lf_cmdr" : "lf_bgcard"))}</small><input class="lf-q" type="search" autocomplete="off" placeholder="${esc(t("lf_find"))}" value="${esc(setup?.q?.i === i ? setup.q.text : "")}"></label><div class="lf-hits">${hitsHtml(i)}</div>`
        : (two ? "" : `<p class="lfs-note">${esc(t("lf_find_mtg"))}</p>`)) : "") +
      (p.cmdrs.length === 0 && partners ? partnerKey(p) : "") +
      `<small class="lfs-h">${esc(t("lf_color"))}</small><div class="lf-colors">` +
      L.COLORS.map(c => `<button data-act="color" data-c="${c}" style="background:${c}"${c === p.color ? ' class="on"' : ""} aria-label="${c}"></button>`).join("") +
      `</div></section>`;
  };
  return `<header class="lfs-head"><button class="key" data-act="setup-cancel">${esc(t("lf_cancel"))}</button>` +
    `<button class="key" data-act="setup-done">${esc(t("lf_done"))}</button></header>` +
    `<section class="lfs-g"><small class="lfs-h">${esc(t("lf_mode"))}</small><div class="lf-pills">` +
    Object.keys(L.MODES).map(m => `<button class="pill${L.modeOf(g) === m ? " on" : ""}" data-act="mode" data-m="${m}">${esc(t("lf_mode_" + m))}</button>`).join("") + `</div>` +
    `<small class="lfs-h">${esc(t("lf_seats"))}</small><div class="lf-pills">` +
    pills("seats", Array.from({ length: L.MAX - L.MIN + 1 }, (_, k) => k + L.MIN), g.n) + `</div>` +
    `<small class="lfs-h">${esc(t("lf_start"))}</small><div class="lf-pills">` + pills("start", L.STARTS, g.start) +
    `<label class="pill lf-ownstart${L.STARTS.includes(g.start) ? "" : " on"}"><span>${esc(t("lf_own"))}</span><input type="number" inputmode="numeric" min="1" max="999" value="${L.STARTS.includes(g.start) ? "" : g.start}"></label></div>` +
    `<div class="lf-pills">${L.MODES[L.modeOf(g)].dmg ? `<button class="pill${g.opts.cmdLife ? " on" : ""}" data-act="opt" data-o="cmdLife">${esc(t("lf_cmdlife"))}</button>` : ""}` +
    `<button class="pill${g.opts.energy ? " on" : ""}" data-act="opt" data-o="energy">${esc(t("lf_extra"))}</button></div></section>` +
    g.players.map((_, i) => seat(i)).join("") +
    `<div class="lf-keys"><button class="key wide" data-act="setup-done">${esc(t("lf_done"))}</button>` +
    `<button class="key wide" data-act="setup-first">${esc(t("lf_done_first"))}</button></div>`;
}
// (Oliver 15.11. evening) the setup is a sheet over the table: it slides up from below and back down; drawn again in place
function drawSetup() {
  let box = root.querySelector(".lfs");
  if (!box) {
    box = document.createElement("div"); box.className = "lfs";
    box.addEventListener("click", onClick);
    box.addEventListener("change", onChange);
    box.addEventListener("input", onInput);
    root.appendChild(box);
    box.innerHTML = setupHtml();
    void box.offsetWidth; box.classList.add("in");
  } else {
    const y = box.scrollTop; box.innerHTML = setupHtml(); box.scrollTop = y;
  }
  try { screen.orientation?.unlock?.(); } catch (e) { /* not locked */ }   // upright like any page – nothing forced
}
// the table or the setup page – whichever is showing
const refresh = () => (setup ? drawSetup() : draw());
// fresh: „New“ already chosen in the head (Done then starts a new game with this setup)
// (Oliver 15.11. late) the sheet slides over the table as it is – the menu stays open under it, untouched
function openSetup(fresh = false) {
  if (!root.querySelector(".lf")) draw();
  setup = { snap: JSON.stringify(g), fresh };
  drawSetup();
}
// Cancel: only the sheet slides away – the game as it was, the menu still open where it was (nothing drawn anew)
function dropSetup() {
  if (setup?.snap) { g = JSON.parse(setup.snap); save(); }
  setup = null;
  const box = root.querySelector(".lfs");
  if (!box) return;
  box.classList.remove("in");
  setTimeout(() => box.remove(), 340);
}
function closeSetup(after = null) {
  setup = null; band = null; result = ""; open = null; draw(); portrait();   // Done: back to the table – drawn anew under the sheet, then the sheet slides away
  const box = root.querySelector(".lfs");
  if (!box) { after?.(); return; }
  box.classList.remove("in");
  setTimeout(() => { box.remove(); after?.(); }, 340);
}

// ---------- (Oliver 15.11. evening) who begins: a wheel of fortune – „surprise me“ ----------
// The wheel in the table's middle, a slice per seat in its colour with its name; it spins and slows down, the pin at the
// top shows who begins; that field lights up and says so. The fields are dimmed meanwhile; a tap after the stop ends it.
function wheel() {
  const box = root.querySelector(".lf");
  if (!box || root.querySelector(".lf-wheel")) return;
  const n = g.n, f = L.firstPlayer(n), seg = 360 / n;
  const pt = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`; };
  const slices = g.players.map((p, i) => {
    const a0 = i * seg, a1 = a0 + seg, mid = a0 + seg / 2, name = esc(nameOf(i)).slice(0, 14);
    return `<g class="lf-ws" data-i="${i}"><path d="M0 0L${pt(a0, 46)}A46 46 0 ${seg > 180 ? 1 : 0} 1 ${pt(a1, 46)}Z" fill="${esc(p.color)}"/>` +
      `<text transform="rotate(${mid.toFixed(2)}) translate(0 -30)">${name}</text></g>`;
  }).join("");
  const hub = root.querySelector(".lf-hub")?.getBoundingClientRect();
  const x = hub ? hub.left + hub.width / 2 : innerWidth / 2, y = hub ? hub.top + hub.height / 2 : innerHeight / 2;
  box.classList.add("spin");
  box.insertAdjacentHTML("beforeend", `<div class="lf-wheel" style="left:${x}px;top:${y}px" role="status" aria-live="polite">` +
    `<div class="lf-wh"><svg viewBox="-50 -50 100 100" aria-hidden="true">${slices}<circle r="47" class="lf-wrim"/><circle r="7" class="lf-wmid"/></svg></div>` +
    `<i class="lf-wpin" aria-hidden="true"></i></div>`);
  const w = box.querySelector(".lf-wheel"), wh = w.querySelector(".lf-wh");
  const turn = 360 * 6 - (f * seg + seg / 2) + (Math.random() - 0.5) * seg * 0.6;   // whole turns, then the slice under the pin
  requestAnimationFrame(() => requestAnimationFrame(() => { wh.style.transform = `rotate(${turn}deg)`; }));
  let done = false;
  const stop = () => {
    if (done) return; done = true;
    w.classList.add("won"); w.querySelector(`.lf-ws[data-i="${f}"]`)?.classList.add("on");
    const el = cellEl(f);
    if (el) { el.classList.add("glow"); el.querySelector(".lf-mid")?.insertAdjacentHTML("beforeend", `<i class="lf-delta lf-fl">${esc(t("lf_first_is", { name: nameOf(f) }))}</i>`); }   // where the ± sum shows
    const end = () => {
      clearTimeout(tm); w.removeEventListener("click", end);
      w.classList.add("out"); box.classList.remove("spin");
      setTimeout(() => { w.remove(); el?.classList.remove("glow"); el?.querySelector(".lf-fl")?.remove(); }, 900);
    };
    const tm = setTimeout(end, 1600);
    w.addEventListener("click", end);
  };
  wh.addEventListener("transitionend", stop, { once: true });
  setTimeout(stop, matchMedia("(prefers-reduced-motion: reduce)").matches ? 400 : 3600);   // (in case no transition ends)
}

// ---------- changes ----------
function bump(i, d) {
  L.change(g, i, "life", d);
  const b = bursts.get(i) || { sum: 0, timer: 0 };
  b.sum += d; clearTimeout(b.timer);
  b.timer = setTimeout(() => { bursts.delete(i); const el = cellEl(i)?.querySelector(".lf-delta"); if (el) el.textContent = ""; }, BURST_MS);
  bursts.set(i, b);
  save(); quick(i); flash(i, d);
}
// the whole field lights up briefly – from the pressed side, running out into nothing towards the other (Oliver 15.11.)
function flash(i, d) {
  const el = cellEl(i);
  if (el) sideFlash(el, d);
}
const cellEl = i => root.querySelector(`.lf-cell[data-i="${i}"] .lf-in`);
// only the numbers – the key under the thumb stays the same element while it is held
function quick(i) {
  const el = cellEl(i), p = g.players[i];
  if (!el || open?.i === i) return redrawCell(i);
  setNum(el.querySelector(".lf-life"), p.life);
  el.classList.toggle("dead", p.life <= 0);
  el.querySelector(".lf-delta").textContent = burstText(i);
  el.querySelector(".lf-out").innerHTML = outHtml(p);
  el.querySelector(".lf-row").innerHTML = rowHtml(i);
}
function redrawCell(i) {
  const el = cellEl(i);
  if (!el) return;
  el.innerHTML = cellHtml(i);
}

// tap −1/+1, hold −10/+10 (again every REPEAT_MS while held)
let hold = null;
function onDown(e) {
  if (root.querySelector(".lf.spin")) { e.preventDefault(); return; }   // the wheel is turning: the table counts nothing meanwhile
  if (open?.what === "cmd") {   // R3b 4b: a tap on another person – back to the normal layout, nothing counted there
    const c = e.target.closest(".lf-cell");
    if (c && +c.dataset.i !== open.i) { e.preventDefault(); noClickTill = performance.now() + 450; return closeOpen(); }
  }
  if (band && e.target.closest(".lf-cell")) {   // (Oliver 15.11.) the same with the round menu open: a dimmed field closes it
    e.preventDefault(); noClickTill = performance.now() + 450;   // (Oliver 15.11.) the follow-up click must not press the grip that comes back
    band = null; result = ""; return menu();
  }
  if (!open && !band) {
    const c = e.target.closest(".lf-cell");
    if (c && e.target.closest(".lf-grip")) { e.preventDefault(); return dragArm(e, +c.dataset.i, "grip"); }   // A
    if (c && e.target.closest(".lf-name")) return dragArm(e, +c.dataset.i, "name");                              // B (a tap still clicks)
  }
  const k = e.target.closest(".lf-tap, .lf-mt");
  if (!k) return;
  e.preventDefault();
  const i = +k.closest(".lf-cell").dataset.i, d = +k.dataset.d, kind = k.dataset.kind || "life";
  const go = (n) => (kind === "life" ? bump(i, n) : bumpCmd(i, kind, n));
  endHold();
  hold = { i, d, n: 0, timer: setTimeout(function rep() { hold.n++; go(d * 10); hold.timer = setTimeout(rep, REPEAT_MS); }, HOLD_MS) };
  const up = () => { const h = hold; endHold(); if (h && !h.n) go(h.d); };
  k.addEventListener("pointerup", up, { once: true });
  k.addEventListener("pointerleave", endHold, { once: true });
  k.addEventListener("pointercancel", endHold, { once: true });
}
function endHold() { if (hold) clearTimeout(hold.timer); hold = null; }

// ---------- R3b 5 (Oliver 14.11.): seats change by dragging ----------
// A the grip ⠿ (drag at once) · B hold the name (the field lifts and wiggles, then drag). Tapping the name stays the way
// for everyone who can't drag; holding on the life halves stays ±10 (nothing of this starts there). The grip is clear
// before the first change of the game („fresh“) and quieter after.
let drag = null, noClickTill = 0;
const DRAG_PX = 8, LIFT_MS = 450;
const cellBox = i => root.querySelector(`.lf-cell[data-i="${i}"]`);
function dragArm(e, i, how) {
  endHold();
  drag = { i, how, x: e.clientX, y: e.clientY, id: e.pointerId, cell: cellBox(i), home: cellBox(i).getBoundingClientRect(), on: false, over: null,
           slots: [...root.querySelectorAll(".lf-cell")].map(c => [+c.dataset.i, c.getBoundingClientRect()]),   // the seats as they are (a field gliding away keeps its seat)
           timer: how === "name" ? setTimeout(lift, LIFT_MS) : null };
}
// (captured only once lifted – a plain tap on the name or the grip still clicks it: the seat change by tapping)
function lift() {
  if (!drag || drag.on) return;
  drag.on = true;
  try { root.querySelector(".lf").setPointerCapture(drag.id); } catch (err) { /* the move still comes to the page */ }
  drag.cell.classList.add("lift");
  if (drag.how === "name") { drag.cell.classList.add("wig"); navigator.vibrate?.(12); }
}
function dragMove(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.on) {
    if (Math.hypot(dx, dy) < DRAG_PX) return;
    if (drag.how === "name") { dragEnd(null); return; }   // moved before the hold was over: no drag
    lift();
  }
  drag.cell.style.transform = `translate(${dx}px, ${dy}px) scale(1.04)`;
  const over = overCell(e.clientX, e.clientY, drag);
  if (over !== drag.over) {   // the ones between glide one place along, like apps on a phone's home screen (Oliver 15.11.)
    drag.over = over;
    const slot = new Map(drag.slots), mid = r => [r.left + r.width / 2, r.top + r.height / 2];
    for (const [k, r] of drag.slots) {
      if (k === drag.i) continue;
      const c = cellBox(k), n = over === null ? k : (k === over ? drag.i : k);   // (Oliver 15.11. late) swap again
      c?.classList.toggle("slot", k === over);
      if (!c) continue;
      const [x0, y0] = mid(r), [x1, y1] = mid(slot.get(n));
      c.style.transform = n === k ? "" : `translate(${x1 - x0}px, ${y1 - y0}px)`;
    }
  }
}
// where seat k goes when a moves to b (the ones between move up one)
const shifted = (k, a, b) => (a < b && k > a && k <= b ? k - 1 : a > b && k >= b && k < a ? k + 1 : k);
function overCell(x, y, d) {
  for (const [k, r] of d.slots) if (k !== d.i && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return k;
  return null;
}
function dragEnd(e) {
  if (!drag || (e && e.pointerId !== drag.id)) return;
  clearTimeout(drag.timer);
  const d = drag;
  drag = null;
  const dropped = d.cell.getBoundingClientRect();
  d.cell.classList.remove("lift", "wig");
  d.cell.style.transform = "";   // not dropped on a field: it glides back
  for (const c of root.querySelectorAll(".lf-cell.slot")) { c.classList.remove("slot"); if (!(e && d.on)) c.style.transform = ""; }
  if (!d.on) return;
  noClickTill = performance.now() + 400;   // the click that follows a lift does nothing
  if (e && d.over !== null) return moveNow(d.i, d.over, dropped);
  for (const c of root.querySelectorAll(".lf-cell")) if (c !== d.cell) c.style.transform = "";
}
// dropped: a takes seat b, the ones between move up one; every moved field comes from where it was seen and turns to its seat
function moveNow(a, b, dropped) {
  const from = {}, turnFrom = {};
  for (const c of root.querySelectorAll(".lf-cell")) {
    const k = +c.dataset.i, n = k === a ? b : k === b ? a : k;
    if (n === k) continue;
    from[n] = k === a ? dropped : c.getBoundingClientRect();   // (where it was seen – glided along)
    turnFrom[n] = +c.querySelector(".lf-in").dataset.r;
  }
  open = null;
  if (L.swapSeats(g, a, b)) save();   // (Oliver 15.11. late: moving along was too unpredictable)
  draw();
  glideIn(from, turnFrom);
  const el = cellEl(b); el?.classList.add("glow"); setTimeout(() => el?.classList.remove("glow"), 1400);
}
// after the swap both fields come from where they were seen and turn to their new seat – nothing jumps (Oliver 15.11.)
function glideIn(from, turnFrom) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {   // after draw()'s own frame (the tracks and the turn are set)
    for (const [k, r] of Object.entries(from)) {
      const c = cellBox(+k), inn = c?.querySelector(".lf-in");
      if (!c || !r) continue;
      const n = c.getBoundingClientRect(), to = +inn.dataset.r, was = turnFrom[k] ?? to;
      const turn = was + (((to - was) % 360) + 540) % 360 - 180;   // the short way round
      c.style.transition = inn.style.transition = "none";
      c.style.transform = `translate(${r.left + r.width / 2 - (n.left + n.width / 2)}px, ${r.top + r.height / 2 - (n.top + n.height / 2)}px)`;
      inn.style.transform = `translate(-50%, -50%) rotate(${was}deg)`;
      void c.offsetWidth;
      c.style.transition = "transform .3s ease-out"; inn.style.transition = "transform .3s ease-out, box-shadow .3s";
      c.style.transform = ""; inn.style.transform = `translate(-50%, -50%) rotate(${turn}deg)`;
      setTimeout(() => { c.style.transition = inn.style.transition = ""; inn.style.transform = `translate(-50%, -50%) rotate(${to}deg)`; }, 340);
    }
  }));
}
// tapping („Platz tauschen – mit wem?“): the two change seats; both fields light up briefly
function swapNow(i, j) {
  open = null;
  if (L.swapSeats(g, i, j)) save();
  draw();
  for (const k of [i, j]) { const el = cellEl(k); el?.classList.add("glow"); setTimeout(() => el?.classList.remove("glow"), 1400); }
}
// a change lights up from the pressed side and runs out into nothing towards the other (Oliver 15.11.)
function sideFlash(el, d) {
  el.dataset.side = d < 0 ? "minus" : "plus";
  el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
}
// „Fertig“ or a tap beside: the big field closes; the others' little tables follow (a new partner / colour)
function closeOpen() {
  const i = open?.i;
  open = null;
  if (i === undefined) return;
  redrawCell(i);
  for (let j = 0; j < g.n; j++) if (j !== i) quick(j);
  relayout();
}
// commander damage in the big view: only the numbers change (the key under the thumb stays while it is held)
function bumpCmd(i, kind, d) {
  const p = g.players[i];
  L.change(g, i, kind, d); save();
  const el = cellEl(i), key = kind.slice(4);
  if (!el) return;
  for (const b of el.querySelectorAll(`[data-v="${key}"]`)) {
    b.textContent = p.cmd[key] || 0;
    b.classList.toggle("u69", !!b.closest(".lf-mx") && u69(p.cmd[key] || 0));   // the big view only
    const mc = b.closest(".lf-mc");
    mc?.classList.toggle("hot", [...mc.querySelectorAll("[data-v]")].some(x => (p.cmd[x.dataset.v] || 0) >= L.CMD_OUT));
    if (mc) sideFlash(b.closest(".lf-mx") || mc, d);   // R3b 4b: only briefly – from the pressed side (Oliver 15.11.)
  }
  const out = el.querySelector(".lf-cmdout");
  if (out) out.hidden = L.outWhy(p) !== "cmd";
}

function onClick(e) {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  if (performance.now() < noClickTill) return;   // a field was just lifted / dropped
  if (root.querySelector(".lf.spin") && !setup) return;   // the wheel is turning
  const a = b.dataset.act, cell = b.closest(".lf-cell, .lfs-p"), i = cell ? +cell.dataset.i : null;
  if (a === "hub") {
    band = band ? null : "main"; result = "";
    if (open) { const was = open.i; open = null; redrawCell(was); }
    return menu();
  }
  if (a === "close") { band = null; return menu(); }
  if (a === "band") {   // (step 3) the lit group tapped again = back (from „Neues Spiel“ back to „Spiel“, else to the main circle)
    const back = b.classList.contains("on") && (b.classList.contains("lf-rk") || b.classList.contains("lf-rs"));
    band = back ? (PARENT[band] || (band === "new" ? "game" : "main")) : b.dataset.b; result = ""; return menu();
  }
  if (a === "leave") { band = null; return ctx.nav.back(); }
  if (a === "up") { band = PARENT[band] || "main"; result = ""; return menu(); }   // „Nein“: one circle back
  if (a === "grips") {   // „Plätze tauschen“: the menu closes, the grip zones light up briefly – where to drag (no text)
    band = null; menu();
    const box = root.querySelector(".lf");
    box?.classList.add("showgrip"); setTimeout(() => box?.classList.remove("showgrip"), 1800);
    return;
  }
  if (a === "orient") {   // am Tisch -> am Tisch gedreht -> alle nach unten -> alle nach oben (lead 14.11., round 3)
    g.opts.orient = L.ORIENTS[(L.ORIENTS.indexOf(orientOf()) + 1) % L.ORIENTS.length]; save();
    draw(); portrait(); return;
  }
  if (a === "d6" || a === "d20") { result = `${t("lf_" + a)}: ${L.roll(a === "d6" ? 6 : 20)}`; return menu(); }
  if (a === "coin") { result = t(L.coin() === "heads" ? "lf_heads" : "lf_tails"); return menu(); }
  if (a === "first") { band = null; menu(); setTimeout(wheel, 300); return; }   // (Oliver 15.11.) a wheel of fortune, once the menu is shut
  if (a === "undo") { if (L.undo(g)) save(); band = null; return draw(); }
  if (a === "new") {   // Reset: the same seats, names, commanders – everyone back to the start
    g = L.newGame({ n: g.n, start: g.start }, g); save(); band = null; open = null;
    return draw();
  }
  if (a === "setup" || a === "setupnew") return openSetup(a === "setupnew");
  if (a === "setup-done" || a === "setup-first") {   // Done (with „New“ on: a new game with this setup); or Done & draw
    if (setup?.fresh) { g = L.newGame({ n: g.n, start: g.start, opts: g.opts }, g); save(); }
    return closeSetup(a === "setup-first" ? wheel : null);
  }
  if (a === "setup-cancel") return dropSetup();   // everything as it was, the menu still open behind (Oliver 15.11. late)
  if (a === "seats") { g = L.newGame({ n: +b.dataset.n, start: g.start }, g); save(); return refresh(); }
  if (a === "start") { g = L.newGame({ n: g.n, start: +b.dataset.n }, g); save(); return refresh(); }
  if (a === "opt") { g.opts[b.dataset.o] = !g.opts[b.dataset.o]; save(); return refresh(); }
  if (a === "mode") {   // (Oliver 15.11. late) a mode sets its starting life; no partners outside Commander
    const m = b.dataset.m; if (!L.MODES[m]) return;
    g.opts.mode = m;
    g = L.newGame({ n: g.n, start: L.MODES[m].start }, g);
    if (m !== "cmd") for (const p of g.players) { p.partner = false; p.cmdrs = p.cmdrs.slice(0, 1); }
    save(); return refresh();
  }
  if (i === null) return;
  if (a === "seat" || a === "cmd" || a === "more") {   // the field grows, the others make room (lead 14.11.)
    const was = open?.i; open = { i, what: a, q: "" };
    if (was !== undefined && was !== i) redrawCell(was);
    if (band) { band = null; menu(); }
    redrawCell(i); return relayout();
  }
  if (a === "done") return closeOpen();   // the tracks change softly as before
  if (a === "two") {   // a second commander for that opponent, or back to one – only the view's content changes (no new panel)
    const j = +b.dataset.j;
    L.setPartner(g, j, !g.players[j].partner); save();
    const pn = cellEl(i)?.querySelector(".lf-panel");
    if (pn) pn.innerHTML = panelHtml(i); else redrawCell(i);
    return;
  }
  if (a === "credit") { if (creditOpen.has(i)) creditOpen.delete(i); else creditOpen.add(i); return redrawCell(i); }
  if (a === "pm") {   // (Oliver 15.11.: only the number changes – a new panel each time flickered; the pressed side lights up)
    const p = g.players[i], kind = b.dataset.kind, d = +b.dataset.d;
    L.change(g, i, kind, d); save();
    const row = b.closest(".lf-pm"), v = { poison: p.poison, energy: p.energy, exp: p.exp, tax0: "+" + p.tax[0], tax1: "+" + p.tax[1] }[kind];
    if (!row || v === undefined) return redrawCell(i);
    setNum(row.querySelector("b"), v);
    if (kind === "poison") row.classList.toggle("hot", p.poison >= L.POISON_OUT);
    return sideFlash(row, d);
  }
  if (a === "crown") {   // (Oliver 15.11.: the open panel stays – only its keys change; the field shows no crown any more)
    L.crown(g, b.dataset.which, i); save();
    for (const k of b.closest(".lf-panel")?.querySelectorAll('[data-act="crown"]') || []) k.classList.toggle("on", g[k.dataset.which] === i);
    return;
  }
  if (a === "swap") return swapNow(i, +b.dataset.j);   // tapping: the two change seats
  // the setup page
  if (a === "color") { g.players[i].color = b.dataset.c; save(); return drawSetup(); }
  if (a === "uncmdr") { const p = g.players[i]; p.cmdrs.splice(+b.dataset.k, 1); if (!L.twoOf(p)) p.tax[1] = 0; save(); return drawSetup(); }
  if (a === "partner") { L.setPartner(g, i, !g.players[i].partner); save(); return drawSetup(); }
  if (a === "pick") { pick(i, b.dataset.id); }
}
async function pick(i, id) {
  const c = ctx.cards.get(id);
  if (!c) return;
  const entry = { id, name: c.name, artist: "" };
  g.players[i].cmdrs.push(entry);
  if (setup) setup.q = null;
  save(); if (setup) drawSetup();
  try { entry.artist = (await ctx.cards.details(id))?.artist || ""; save(); if (!setup && root?.querySelector(".lf")) draw(); } catch (e) { /* no artist: no picture (legal Q5) */ }
}
// the setup page: the name is kept with every letter (nothing lost when the page is left), the search shows its hits
function onInput(e) {
  const sec = e.target.closest(".lfs-p");
  if (!sec || !setup) return;
  const i = +sec.dataset.i;
  if (e.target.closest(".lf-nm")) { g.players[i].name = e.target.value.trim().slice(0, 24); save(); return; }
  if (!e.target.closest(".lf-q")) return;
  setup.q = { i, text: e.target.value };
  const show = () => { const h = root.querySelector(`.lfs-p[data-i="${i}"] .lf-hits`); if (h) h.innerHTML = hitsHtml(i); };
  show();
  if (ctx.cards.size === 0) ctx.cards.ready.then(show).catch(() => {});
}
function onChange(e) {
  const own = e.target.closest(".lf-ownstart input");
  if (own) { const v = Math.round(+own.value); if (v >= 1 && v <= 999) { g = L.newGame({ n: g.n, start: v }, g); save(); refresh(); } }
}
