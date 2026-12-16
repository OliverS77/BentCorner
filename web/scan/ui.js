// Bent°Corner Web – the small things every page uses (ctx.ui): card images (politely, one after another), the toast,
// sheets. A sheet takes one step in the browser's history, so the phone's back key closes it before it leaves the page.
import { cardHtml } from "./logic/loadcard.js";   // THE loading sign (deck())
import { t, esc } from "./i18n.js";
import { gate } from "./logic/off.js";
const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- images: only what's visible, one after another (gap), cached; the crossed-out card when there is none ----------
const IMG_GAP_MS = 110;   // Scryfall: at most ~10 images per second
const imgCache = new Map();   // url -> "ok" | "fail"
const imgQueue = [];
let imgBusy = false;

// Only what is on screen loads and shimmers (an IntersectionObserver says so – no layout read per image): a thumb off
// screen keeps its plain background until it scrolls in.
export function setThumb(el, url) {
  el.innerHTML = "";
  el.classList.remove("none", "loading");
  url = gate(url);   // (logic/off.js) a game's images switched off: the crossed-out card, nothing is fetched
  if (!url) { el.classList.add("none"); return; }
  if (imgCache.get(url) === "fail") { el.classList.add("none"); return; }
  el.dataset.src = url;
  if (imgCache.get(url) === "ok") { el.classList.add("loading"); place(el, url); return; }
  if (!io) { el.classList.add("loading"); imgQueue.push(el); pump(); return; }
  io.unobserve(el);   // observed anew: the observer reports where it is now (also after it was put back in a list)
  io.observe(el);
}

function place(el, url) {
  if (el.dataset.src !== url) return;    // reused meanwhile
  io?.unobserve(el);
  const img = new Image();
  img.alt = "";
  img.decoding = "async";
  img.crossOrigin = "anonymous";    // the page is cross-origin isolated (COEP require-corp): Scryfall's images via CORS
  img.onload = () => { el.classList.remove("loading"); };
  img.onerror = () => { imgCache.set(url, "fail"); el.innerHTML = ""; el.classList.remove("loading"); el.classList.add("none"); };
  img.src = url;
  el.appendChild(img);
}

async function pump() {
  if (imgBusy) return;
  imgBusy = true;
  while (imgQueue.length) {
    const el = imgQueue.shift();
    const url = el.dataset.src;
    if (!el.isConnected || !url || imgCache.has(url)) { if (url && imgCache.get(url) === "ok") place(el, url); continue; }
    if (io ? !onScreen.has(el) : !visible(el)) continue;   // scrolled away meanwhile: back in line when it shows again
    const ok = await new Promise(res => {
      const im = new Image();
      im.onload = () => res(true);
      im.onerror = () => res(false);
      im.crossOrigin = "anonymous";   // same request as place() – one cache entry
      im.src = url;
    });
    imgCache.set(url, ok ? "ok" : "fail");
    if (ok) place(el, url); else { io?.unobserve(el); el.classList.remove("loading"); el.classList.add("none"); }
    await sleep(IMG_GAP_MS);
  }
  imgBusy = false;
}

// without IntersectionObserver (old browsers): ask the layout
function visible(el) {
  if (el.closest("[hidden]")) return false;
  const r = el.getBoundingClientRect();
  return r.bottom > 0 && r.top < innerHeight && r.width > 0;
}
const onScreen = new WeakSet();
const io = "IntersectionObserver" in window ? new IntersectionObserver(es => {
  for (const e of es) {
    const el = e.target;
    if (e.isIntersecting) {
      onScreen.add(el);
      if (el.firstChild || el.classList.contains("none") || !el.dataset.src) continue;
      el.classList.add("loading");
      if (!imgQueue.includes(el)) imgQueue.push(el);
      pump();
    } else {
      onScreen.delete(el);
      if (!el.firstChild) el.classList.remove("loading");
    }
  }
}) : null;

// ---------- toast ----------
// a short note; with action {label, run} it carries a key (e.g. "Undo") and stays a little longer
export function toast(text, ...actions) {
  const el = $("toast");
  el.textContent = text;
  const action = actions.filter(Boolean).length > 0;
  el.classList.toggle("act", action);
  for (const a of actions.filter(Boolean)) {
    const b = document.createElement("button");
    b.textContent = a.label;
    b.addEventListener("click", () => { el.hidden = true; a.run(); }, { once: true });
    el.append(b);
  }
  el.hidden = false;
  clearTimeout(toast.tm);
  toast.tm = setTimeout(() => { el.hidden = true; }, action ? 5000 : 1800);
}

// a new action begins: the last note (and its "Undo") goes, so it can't be taken for the new one
export function hideToast() {
  clearTimeout(toast.tm);
  $("toast").hidden = true;
}

// ---------- sheets ----------
// every element with class "sheet" (fixed ones in index.html, made ones from sheet()); one history step while any is open
const onClose = new Set();
let entry = false;        // our history step is there
let leaving = null;       // the step is being taken back (history.back() runs async): navigation waits for it
export const sheetOpen = () => !$("veil").hidden;

export function openSheet(id) {
  if (!entry) { history.pushState({ sheet: 1 }, ""); entry = true; }
  $("veil").hidden = false;
  $(id).hidden = false;
}

// closes all sheets; byBack: the back key did it (the history step is gone already)
export function closeSheet(byBack = false) {
  for (const el of document.querySelectorAll(".sheet")) {
    el.hidden = true;
    if (el.dataset.made) el.remove();
  }
  $("veil").hidden = true;
  for (const fn of onClose) fn();
  if (!entry) return;
  entry = false;
  if (byBack) return;
  leaving = new Promise(res => addEventListener("popstate", () => res(), { once: true }));
  history.back();
}
// the router's popstate: true when it was only our sheet step
export function takeBack() {
  if (leaving) { leaving = null; return true; }
  if (entry && sheetOpen()) { closeSheet(true); return true; }
  return false;
}
export const settled = () => leaving || Promise.resolve();
// the handle (the short line) of a sheet closes it – tap it or pull it away (down; a sheet that came from the top: up).
// The sheet follows the finger; let go early and it springs back. (Oliver 17.11.2026, built 29.11. in the live round)
let grabbing = null;
addEventListener("pointerdown", e => {
  const g = e.target.closest?.(".sheet .grab");
  if (!g || e.button > 0) return;
  const el = g.closest(".sheet");
  grabbing = { el, y: e.clientY, dy: 0, dir: el.classList.contains("fromtop") ? -1 : 1 };
  try { g.setPointerCapture(e.pointerId); } catch (err) { /* */ }
  el.style.transition = "none";
  e.preventDefault();
});
addEventListener("pointermove", e => {
  if (!grabbing) return;
  grabbing.dy = e.clientY - grabbing.y;
  const along = Math.max(0, grabbing.dy * grabbing.dir);
  grabbing.el.style.transform = along ? `translateY(${along * grabbing.dir}px)` : "";
});
const grabEnd = () => {
  if (!grabbing) return;
  const { el, dy, dir } = grabbing;
  grabbing = null;
  el.style.transition = ""; el.style.transform = "";
  if (Math.abs(dy) < 8 || dy * dir > 56) closeSheet();
};
addEventListener("pointerup", grabEnd);
addEventListener("pointercancel", () => { if (grabbing) { grabbing.el.style.transition = ""; grabbing.el.style.transform = ""; grabbing = null; } });
addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".sheet .grab")) { e.preventDefault(); closeSheet(); } });
export function whenClosed(fn) { onClose.add(fn); }

// a sheet made on the spot (ctx.ui.sheet): { title, body: Element | HTML string } -> { el, close }
export function sheet({ title = "", body = "" } = {}) {
  const el = document.createElement("div");
  el.className = "sheet";
  el.dataset.made = "1";
  el.hidden = true;
  el.innerHTML = `<div class="grab"></div>${title ? `<h2></h2>` : ""}<div class="sbody"></div>`;
  if (title) el.querySelector("h2").textContent = title;
  const b = el.querySelector(".sbody");
  if (typeof body === "string") b.innerHTML = body; else if (body) b.appendChild(body);
  $("veil").before(el);
  el.id = "sheet-" + Math.random().toString(36).slice(2, 8);
  openSheet(el.id);
  return { el, close: () => closeSheet() };
}

// ---------- secret codes (pairing, friend, account): blurred until tapped, so a stream or a screenshot doesn't leak them ----------
// secret({code, label, renew, picture, group}) -> Element. Tap shows it, tap again (or 30 s, or leaving the page) blurs it
// again. renew: optional async () => new code (or {code, picture}) – "New code" for a code that may have leaked (the old
// one stops working). picture: SVG string or Element (e.g. the strip code), blurred and shown with the text. group:
// characters per group with a space between (the pairing code XXXXX XXXXX: 5 – library 13.11.), 0 = as given; default 4.
const SHOW_MS = 30000;
export function secret({ code = "", label = "", renew = null, picture = null, group = 4 } = {}) {
  const el = document.createElement("div");
  el.className = "secret";
  el.innerHTML = `${label ? `<div class="slabel"></div>` : ""}<button class="spic" type="button" hidden></button>`
    + `<button class="scode" type="button"><span></span></button>`
    + `<div class="shint"></div>${renew ? `<button class="key snew" type="button"></button>` : ""}`;
  if (label) el.querySelector(".slabel").textContent = label;
  const btn = el.querySelector(".scode"), hint = el.querySelector(".shint"), pic = el.querySelector(".spic");
  let tm = 0;
  const txt = btn.firstChild;
  const sep = " ";
  const set = c => {
    const raw = String(c);
    txt.textContent = group > 0 ? raw.replace(/[\s-]/g, "").replace(new RegExp(`(.{${group}})(?=.)`, "g"), "$1" + sep) : raw;
  };
  const setPic = p => {
    pic.hidden = !p;
    pic.innerHTML = "";
    if (typeof p === "string") pic.innerHTML = p; else if (p) pic.appendChild(p);
  };
  const show = on => {
    el.classList.toggle("shown", on);
    hint.textContent = t(on ? "secret_hide" : "secret_show");
    btn.setAttribute("aria-label", on ? txt.textContent : t("secret_show"));
    clearTimeout(tm);
    if (on) tm = setTimeout(() => show(false), SHOW_MS);
  };
  set(code);
  setPic(picture);
  show(false);
  btn.onclick = pic.onclick = () => show(!el.classList.contains("shown"));
  document.addEventListener("visibilitychange", () => { if (document.hidden) show(false); });
  if (renew) {
    const nb = el.querySelector(".snew");
    nb.textContent = t("secret_new");
    let armed = 0;   // no pop-up: the first tap asks ("Sure? Tap again"), the second within 4 s does it
    nb.onclick = async () => {
      if (!armed) {
        nb.textContent = t("secret_new_q");
        armed = setTimeout(() => { armed = 0; nb.textContent = t("secret_new"); }, 4000);
        return;
      }
      clearTimeout(armed); armed = 0;
      nb.textContent = t("secret_new");
      nb.disabled = true;
      try {
        const r = await renew();
        if (r && typeof r === "object" && "code" in r) { set(r.code); if ("picture" in r) setPic(r.picture); } else set(r);
        show(false); toast(t("secret_new_done"));
      }
      catch { toast(t("secret_new_fail")); }
      finally { nb.disabled = false; }
    };
  }
  el.setCode = (c, p) => { set(c); if (p !== undefined) setPic(p); show(false); };
  return el;
}

// ---------- choices instead of native dropdowns: a drop-down list over the page (no pop-out, no sheet over a sheet) ----------
// choices(trigger, after, options, value, onPick) -> the panel: options [{value, label, soon?}]; the list opens right
// under `after` (the row the trigger sits in) as its full width, LYING OVER the page – nothing below moves (Oliver
// 29.11.2026: "wir machen Overlays, nicht Content moving"; before, the chips opened in place and pushed the page down).
// Each choice a row with its lamp, the chosen one lit (like the game bar). Tapping the trigger again, picking, a tap
// anywhere else, scrolling the page or leaving it closes it; one open at a time.
// sideScroll(el): a row that scrolls sideways also with a mouse (Oliver 29.11.2026, the PC preview: a finger swipes it,
// a mouse could not) – drag it, or turn the wheel; a drag doesn't count as a tap on the chip under it. Touch: as before.
export function sideScroll(el) {
  if (!el || el.dataset.side) return;
  el.dataset.side = "1";
  let down = null, moved = false;
  el.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && e.button === 0) { down = { x: e.clientX, left: el.scrollLeft }; moved = false; } });
  addEventListener("pointermove", e => {
    if (!down) return;
    const dx = e.clientX - down.x;
    if (Math.abs(dx) > 5) moved = true;
    if (moved) el.scrollLeft = down.left - dx;
  });
  addEventListener("pointerup", () => { down = null; });
  el.addEventListener("click", e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  el.addEventListener("wheel", e => {
    if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    el.scrollLeft += e.deltaY; e.preventDefault();
  }, { passive: false });
}
// spot(key, onTap) -> remove(): while a drop-down is open, the rest of the screen dims (Oliver 29.11.2026, like the game
// bar) – all but the drop-down itself and the key that opened it (a hole in the dimming over it). A tap on the dimmed
// part only calls onTap (closes) and does nothing underneath. z-index 5: over the page and the nav, under the drop-down.
export function spot(key, onTap) {
  const r = key.getBoundingClientRect(), radius = getComputedStyle(key).borderRadius || "12px";
  const catcher = Object.assign(document.createElement("div"), { className: "spotc" });
  const hole = Object.assign(document.createElement("div"), { className: "spoth" });
  Object.assign(hole.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", borderRadius: radius });
  catcher.addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); onTap?.(); });
  document.body.append(catcher, hole);
  return () => { catcher.remove(); hole.remove(); };
}
let openChoices = null;
export function closeChoices() {
  if (!openChoices) return;
  openChoices.unspot?.();
  openChoices.panel.remove();
  openChoices.trigger.classList.remove("open");
  openChoices.trigger.setAttribute("aria-expanded", "false");
  openChoices = null;
}
addEventListener("pointerdown", e => {
  if (openChoices && !openChoices.panel.contains(e.target) && !openChoices.trigger.contains(e.target)) closeChoices();
}, true);
addEventListener("hashchange", () => closeChoices());
addEventListener("scroll", e => { if (openChoices && !openChoices.panel.contains(e.target)) closeChoices(); }, true);
export function choices(trigger, after, options, value, onPick) {
  const was = openChoices?.trigger === trigger;
  closeChoices();
  if (was) return null;
  const panel = document.createElement("div");
  panel.className = "choices";
  panel.setAttribute("role", "listbox");
  for (const o of options) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chrow" + (o.value === value ? " on" : "");
    if (o.soon) b.dataset.soon = "1";
    b.setAttribute("role", "option");
    b.setAttribute("aria-selected", String(o.value === value));
    b.innerHTML = `<span class="lamp${o.value === value ? " on" : ""}"></span><span></span>`;
    b.lastChild.textContent = o.label;
    b.addEventListener("click", () => { closeChoices(); onPick(o.value); });
    panel.appendChild(b);
  }
  // under the row, as wide as it; never below the nav (it scrolls inside then)
  const r = after.getBoundingClientRect(), nav = document.getElementById("nav")?.getBoundingClientRect();
  const cs = getComputedStyle(after), pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;   // the row's content, not its padding
  const floor = nav && nav.height ? nav.top : innerHeight;
  panel.style.left = Math.round(r.left + pl) + "px";
  panel.style.width = Math.round(r.width - pl - pr) + "px";
  panel.style.top = Math.round(r.bottom + 6) + "px";
  panel.style.maxHeight = Math.max(120, Math.round(floor - r.bottom - 18)) + "px";
  const unspot = spot(trigger, () => closeChoices());
  document.body.appendChild(panel);
  trigger.classList.add("open");
  trigger.setAttribute("aria-expanded", "true");
  openChoices = { trigger, panel, unspot };
  return panel;
}
// the trigger: looks like a field with a chevron
export const ddButton = (label, attrs = "") =>
  `<button type="button" class="sel dd" aria-expanded="false" ${attrs}><span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>`
    .replace("<span></span>", `<span>${label}</span>`);

// ---------- THE loading sign (ui.css .deck) ----------
// The PC's loading card (Loading.qml) everywhere: logic/loadcard.js <bc-loadcard> draws the logo card folding open,
// then the next ones (Oliver 10.12.2026, 0.9.15 m). Only one draws at a time, the others show its still picture;
// Less motion / reduced motion: the still picture, standing. It frees itself when it leaves the page.
// deck(small): its markup; loading(text): deck + a line below (for a panel that fills later).
export const deck = small => cardHtml(!!small);
export const loading = text => `<div class="loadline">${deck(true)}<span>${text || ""}</span></div>`;
// busy(text): the deck in a small card over the page; resolves once it is surely painted (two frames), so work
// that blocks the page right after (SCAN° start, unpacking) still shows it. -> done() hides it again.
export async function busy(text = "") {
  let el = $("busy");
  if (!el) {
    el = document.createElement("div");
    el.id = "busy";
    el.hidden = true;
    document.body.appendChild(el);
  }
  el.innerHTML = `<div class="bcard">${deck(true)}<span></span></div>`;
  el.querySelector("span").textContent = text;
  el.hidden = false;
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  return () => { el.hidden = true; el.innerHTML = ""; };
}

// ---------- fold: a collapsible section like the desktop's Fold.qml ----------
// A heading with a divider above it, no frame of its own ("no boxes in boxes"); closed it is just the header with a
// grey extra, opening grows the height softly (CSS grid 0fr -> 1fr, no measuring). foldHtml(key, title, sub, open,
// content, soon) -> HTML; wireFolds(root, onToggle(key, body, open)) wires every .fold under root; a fold with "soon"
// doesn't open. Fire "bc-open" on a header to open it from code.
export function foldHtml(key, title, sub = "", open = false, content = "", soon = false) {
  return `<section class="fold${open ? " open" : ""}${soon ? " soon" : ""}" data-fold="${esc(key)}">` +
    `<button type="button" class="fold-h" aria-expanded="${open}"${soon ? " disabled" : ""}><span class="fold-t">${esc(title)}</span>` +
    `<span class="fold-s">${esc(sub)}</span>${soon ? "" : `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`}</button>` +
    `<div class="fold-b"><div class="fold-i">${content}</div></div></section>`;
}
export function wireFolds(root, onToggle) {
  for (const f of root.querySelectorAll(".fold")) {
    const h = f.querySelector(".fold-h"), body = f.querySelector(".fold-i");
    const set = open => { f.classList.toggle("open", open); h.setAttribute("aria-expanded", String(open)); onToggle?.(f.dataset.fold, body, open); };
    h.addEventListener("click", () => { if (!f.classList.contains("soon")) set(!f.classList.contains("open")); });
    h.addEventListener("bc-open", () => set(true));
    if (f.classList.contains("open")) onToggle?.(f.dataset.fold, body, true);
  }
}

// ---------- the print strip (the desktop's qml PrintStrip): every print of a card as a strip of small cards ----------
// One building block for the card page ("All prints"), the log ("Another print") and the deck editor ("Pin a print").
//   stripPrints(cards, id)  the prints of card id, one per set + number in printsOf's order (English first) – [] if none
//   printStripHtml(prints, {me(p), attrs(p), price(p), mark(p)})  the strip: me = the lit one, attrs = its data-… (the
//                           tap is the page's), price = "" in Core Orbit, mark = e.g. " ✓" behind set · number
//   wirePrintStrip(root)    the small pictures (setThumb: NoImage where there is none), the lit one in the middle
export function stripPrints(cards, id) {
  const seen = new Set(), out = [];
  for (const p of cards.printsOf?.(id) || []) {
    const k = String(p?.set_code || p?.set || "").toLowerCase() + " " + p?.number;
    if (!p || seen.has(k)) continue;
    seen.add(k); out.push(p);
  }
  return out;
}
export function printStripHtml(prints, { me = () => false, attrs = () => "", price = () => "", mark = () => "", image = () => "" } = {}) {
  return `<div class="pstrip" role="list">` + prints.map(p => {
    const pr = price(p);
    return `<button type="button" class="pst${me(p) ? " me" : ""}" ${attrs(p)} role="listitem">` +
      `<span class="pst-img" data-img="${esc(image(p))}"></span>` +
      `<span class="pst-set">${esc(String(p.set_code || p.set || "").toUpperCase())} · ${esc(p.number)}${esc(mark(p))}</span>` +
      (pr ? `<span class="pst-pr">${esc(pr)}</span>` : "") + `</button>`;
  }).join("") + `</div>`;
}
export function wirePrintStrip(root) {
  for (const strip of root.querySelectorAll(".pstrip")) {
    for (const el of strip.querySelectorAll(".pst-img")) setThumb(el, el.dataset.img);
    const me = strip.querySelector(".pst.me");
    if (me) strip.scrollLeft = Math.max(0, me.offsetLeft - strip.offsetLeft - (strip.clientWidth - me.offsetWidth) / 2);
  }
}
