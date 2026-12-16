// Bent°Corner Web – the shell around the screens: the bottom nav ([Scan] · Library · Decks · Orbit · More), the "More"
// sheet, page transitions, and the router's other end: a URL (#/decks …) becomes a screen. The fixed screens (start,
// scan, list, library) are app.js's; the pages from PAGES.md (pages/<key>.js, listed in pages/index.js) are loaded
// here with their CSS and texts and get ctx; an area without its page yet shows the placeholder (what's coming + a
// skeleton). Settings and "Switch game" are the shell's own.
import { t, tr, apply, esc, getLang, setLang, addTexts } from "./i18n.js";
import { nav, startRouter } from "./router.js";
import { openSheet, closeSheet, whenClosed, sheet, toast, busy } from "./ui.js";
import BUILT from "./pages/index.js";
import * as Games from "./gamedata.js";
import * as Undo from "./logic/undo.js";
import { gameOrder, moveGame, ready } from "./logic/gameorder.js";
import { isLoadFail, loadFailLine } from "./logic/loadfail.js";
import { store } from "./store.js";
import { updateReady, onUpdate, check, version, shortVersion } from "./update.js";
import { BETA } from "./logic/version.js";
import { homeKind, homeOffered } from "./logic/setup.js";
import * as Install from "./logic/install.js";
import * as PM from "./profilemenu.js";   // the round profile button: Profile · Edit · Devices (Oliver 07.11.)

const $ = id => document.getElementById(id);
// left to right as in the nav: a page further right slides in from the right
// the nav's order from left to right – a page further right slides in from the right. v2 (16.11.2026) moved Scan into
// the middle, but this still had the old order (Scan first): Library → Scan slid the wrong way (Oliver 29.11.2026)
// Oliver 30.11.2026: the nav's pages, then More's from top to bottom, then Orbit, the profile last (both keys top right);
// the life counter is no page in the row – it comes up over the page ("over") and goes down again ("under")
// Playtest (#/play) is a sub-tab of Decks since 04.12.2026 (Oliver): right of Decks, left of Scan
const ORDER = { lib: 0, decks: 1, play: 1.5, start: 2, scan: 2, trade: 3, more: 4, sessions: 4, import: 6, settings: 7, help: 8,
                games: 8, orbit: 9, profile: 10, devices: 10 };
// "More": the rest in the PC's order with its groups as dividers (NavStatic.qml: [Scan, Logs] | [Library, Decks, Play] |
// [Orbit, Import/Export], then Settings, Profile – Oliver 02.11.); "Switch game" and help are the web's own, at the end
// "Switch game" is out of the list (Oliver 29.11.2026: the game bar at the top does it; #/games stays for Settings' link)
// Oliver 30.11.2026: one list in this order; Profile & friends out (the round key top right has it), "Save backup" and
// "Update" out – they live in Settings (its row carries their orange lamp)
// Oliver 04.12.2026: "Play" out – it is "Decks | Playtest" now (pages/decktabs.js)
const MORE_GROUPS = [["sessions", "life", "import", "settings", "help"]];
const MORE = MORE_GROUPS.flat();
const NAV_OF = { lib: "lib", decks: "decks", play: "decks", trade: "trade", start: "scan", scan: "scan" };
const THEME_KEY = "bc-scan-theme";
const ICON = {
  lib: '<rect x="4" y="6" width="11" height="15" rx="2"/><path d="M8 3h10a2 2 0 0 1 2 2v13"/>',
  decks: '<rect x="3" y="7" width="10" height="14" rx="2" transform="rotate(-8 8 14)"/><rect x="11" y="5" width="10" height="14" rx="2" transform="rotate(8 16 12)"/>',
  scan: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><rect x="9" y="8" width="6" height="8" rx="1"/>',
  // Orbit like the desktop's NavIcon "orbit" (22 px canvas -> 24 grid, x1.09): filled core, one track open at the top right
  // with the planet (the ° of Bent°Corner) in the gap; a tap runs the planet one lap round (.orb-run, ui.css)
  // "Lists" (Oliver 29.11.2026): the lines of a list – the Orbit symbol moved to its own key top right (profilemenu.js)
  trade: '<path d="M9 6h11M9 12h11M9 18h11"/><circle class="f" cx="4.8" cy="6" r="1.1"/><circle class="f" cx="4.8" cy="12" r="1.1"/><circle class="f" cx="4.8" cy="18" r="1.1"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  // Logs & stats, Play, Import/Export, Settings, Help: the desktop's NavIcon pictograms (Oliver 30.11.2026), standing still
  sessions: '<g transform="translate(12 12) scale(1.09)"><rect class="f" x="-8.9" y="3.87" width="4.2" height="4.73" rx="1.2"/><rect class="f" x="-8.9" y="-2.37" width="4.2" height="4.73" rx="1.2"/><rect class="f" x="-8.9" y="-8.6" width="4.2" height="4.73" rx="1.2"/><rect class="f" x="-2.1" y="1.6" width="4.2" height="7" rx="1.4"/><rect class="f" x="4.7" y="-2.9" width="4.2" height="11.5" rx="1.4"/></g>',
  play: '<g transform="translate(12 12) scale(1.09)"><rect x="-8" y="-8" width="16" height="16" rx="3.5"/><circle class="f" cx="-3.6" cy="-3.6" r="1.45"/><circle class="f" cx="3.6" cy="3.6" r="1.45"/><circle class="f" cx="0" cy="0" r="1.45"/><circle class="f" cx="3.6" cy="-3.6" r="1.45"/><circle class="f" cx="-3.6" cy="3.6" r="1.45"/></g>',   // the PC's "testing" die
  import: '<g transform="translate(12 12) scale(1.09)"><path d="M-3.5-8.5V2M-6.5-1l3 3 3-3M3.5 2V-8.5M.5-5.5l3-3 3 3M-8 3v5h16V3"/></g>',
  // life counter (14.11.): a heart-free mark – two stacked counters with a plus
  life: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 12h18M12 6.5v3M10.5 8h3M10.5 16h3"/>',
  profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  games: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/>',
  settings: '<g transform="translate(12 12) scale(1.09)"><path d="M-6-8V8M0-8V8M6-8V8"/><rect class="f" x="-8.6" y=".8" width="5.2" height="3.4" rx="1.2"/><rect class="f" x="-2.6" y="-5.2" width="5.2" height="3.4" rx="1.2"/><rect class="f" x="3.4" y="-.7" width="5.2" height="3.4" rx="1.2"/></g>',   // three sliders
  help: '<g transform="translate(12 12) scale(1.09)"><path d="M0 7.5C-11 0-6-10 0-4C6-10 11 0 0 7.5z"/></g>',   // the PC's "About" heart
  update: '<path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4.5h-4.5"/>',
  home: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>',   // the plus in a box of the home screen page's step 2
  undo: '<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 0 12"/>',
  redo: '<path d="M15 7l5 5-5 5"/><path d="M20 12H10a6 6 0 0 0 0 12"/>',
};
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

let hooks = null;
let cur = null, area = "lib", curKey = null;   // the screen shown, its area (direction + nav), its key

// ---------- screens + transitions ----------
// The PC's "slide" (app.py PAGE_ANIMS, Oliver 02.11. "smooth everywhere"): the old page glides out to one side while the
// new one comes in from the other – with the View Transitions API the browser keeps a picture of the old page, so
// nothing is laid out twice; the nav stays put (view-transition-name). Without it: the new page slides in (as before).
// Settings → Less motion / the phone's reduced motion: no animation at all.
let vt = null;
const calm = () => document.documentElement.classList.contains("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches;
// The card zoom (Oliver 29.11.2026): a tile tapped in the library grows into the card page's big card while the rest
// fades out and the page's parts fade in around it – back to the library the same backwards (only to the tile it came
// from: lib.js window.__bcZoom = { el, id }, the card page window.__bcCardId). View Transitions; without them: as before.
const zoomTile = (name, from) => {
  const z = window.__bcZoom;
  if (!z?.el?.isConnected) return null;
  if (name === "page-card" && from === "lib") return z.el;
  if (name === "lib" && from === "page-card" && window.__bcCardId === z.id) return z.el;
  return null;
};
// fill (optional): what the new screen draws before it is shown (a page's show) – inside the transition, so the new
// picture has it; returns when it is drawn
export function showScreen(name, key = name, fill = null) {
  const next = MORE.includes(key) ? "more" : NAV_OF[key] === "scan" ? "scan" : key;
  const from = ORDER[curKey] ?? ORDER[area] ?? 0, to = ORDER[key] ?? ORDER[next] ?? 0;
  const moving = cur !== null && (cur !== name || area !== next || curKey !== key);
  const dir = key === "life" && curKey !== "life" ? "over" : curKey === "life" && key !== "life" ? "under"
    : to > from ? "r" : to < from ? "l" : "up";
  const zt = moving ? zoomTile(name, cur) : null;
  const swap = () => {
    for (const s of document.querySelectorAll("section.screen")) s.hidden = s.id !== name;
    cur = name; area = next; curKey = key;
    $("nav").classList.toggle("cam", name === "scan");   // under the camera the nav stays dark too
    renderNav(navOf());
    gameBarOpen(false);
    drawGameBar();
    PM.lamps();   // the lamp under the Orbit / profile key
  };
  // the camera screen: no picture of a live video – it only fades
  if (moving && !calm() && document.startViewTransition && name !== "scan" && cur !== "scan") {
    vt?.skipTransition();
    const kind = zt ? "zoom" : dir;
    document.querySelectorAll(".zoomsrc").forEach(x => x.classList.remove("zoomsrc"));
    zt?.classList.add("zoomsrc");   // its picture carries the name "card-hero" (ui.css)
    document.documentElement.dataset.vt = kind;
    vt = document.startViewTransition(async () => { swap(); if (fill) await fill(); });
    // a transition skipped by the next one (two page changes at once) rejects ready – no error, the page is right
    vt.ready.catch(() => {});
    // z17: a page whose module didn't load says so (the line + „Reload“) – any other error stays quiet here as before
    const drawn = vt.updateCallbackDone ? vt.updateCallbackDone.catch(e => { loadFailed(e); }) : Promise.resolve();
    vt.finished.catch(() => {}).finally(() => { if (document.documentElement.dataset.vt === kind) delete document.documentElement.dataset.vt; zt?.classList.remove("zoomsrc"); vt = null; });
    return drawn;
  }
  swap();
  const filled = fill ? fill() : null;
  const el = $(name);
  if (moving) {
    el.classList.remove("in-l", "in-r", "in-up", "in-over", "in-under");
    void el.offsetWidth;   // restart the animation
    el.classList.add("in-" + dir);
  }
  return filled;
}
const navOf = () => NAV_OF[curKey] || (area === "more" ? "more" : curKey);
document.addEventListener("animationend", e => {
  if (e.target.matches?.("section.screen")) e.target.classList.remove("in-l", "in-r", "in-up", "in-over", "in-under");
});

// ---------- the router's other end ----------
// z17 (16.12.2026): a module that didn't load (a dead spot on the phone) left the page empty without a word – now the quiet
// line at the top with „Reload“ (logic/loadfail.js). -> true when it was such a failure
function loadFailed(e) {
  if (!isLoadFail(e)) return false;
  console.error("a part of the app didn't load:", e?.message || e);
  loadFailLine(document, t, esc);
  return true;
}
const routeSafe = r => route(r).catch(e => { if (!loadFailed(e)) throw e; });
let prevKey = null;
async function route(r) {
  const key = r.key;
  if (prevKey && (prevKey === "scan") && key !== "scan") hooks.leaveScan();
  if (pageOpen && pageOpen.key !== key) { try { pageOpen.hide?.(); } catch (e) { console.error(e); } pageOpen = null; }
  prevKey = key;
  if (key === "lib" || key === "start") return hooks.enter(key, r);
  if (key === "scan") return hooks.enter(r.path[0] === "list" ? "list" : "scan", r);
  if (key === "games") { renderGames(); return showScreen("games", key); }
  if (BUILT.includes(key)) return showPage(key, r);
  nav.replace("#/lib");
}

// ---------- nav ----------
// the keys' middles, read after the layout (ResizeObserver) – never right after a screen changed, where reading
// offsetLeft would lay out the whole page at once (a full library: seconds)
let keyMid = null, navOn = null;
function renderNav(on) {
  navOn = on;
  let lit = false;
  for (const b of $("nav").querySelectorAll("[data-nav]")) {
    b.classList.toggle("on", b.dataset.nav === on);
    lit ||= b.dataset.nav === on;
  }
  // the lamp (the ° of Bent°Corner) wanders to the lit key; on Scan the big key lights itself
  const x = lit ? keyMid?.[on] ?? null : null;
  const dot = $("nav-dot");
  dot.classList.toggle("off", !lit || x === null || on === "scan");
  if (x !== null) dot.style.transform = `translateX(${x}px)`;
}
function measureNav() {
  keyMid = {};
  for (const b of $("nav").querySelectorAll("[data-nav]")) keyMid[b.dataset.nav] = b.offsetLeft + b.offsetWidth / 2;
  if (navOn !== null) renderNav(navOn);
}

function pick(key) {
  if (!$("more").hidden) { closeMore(key === "more" ? null : () => pick(key)); return; }
  if (key === "more") { openMore(); return; }
  nav.go("#/" + key);
}

// ---------- "More" ----------
function openMore() {
  const list = $("more-list");
  const live = k => k === "settings" || k === "help" || k === "games" || BUILT.includes(k);
  let i = 0;
  // only what is there (WEB-KEINE-PLATZHALTER: nothing "soon" – a part that isn't built isn't listed)
  const row = k => `<button data-more="${k}" style="--i:${i++}">${svg(k)}<span>${esc(t("pg_" + k))}</span><b class="chev">›</b></button>`;
  // the PC's group gap: a short space with a grey dot in the middle
  list.innerHTML = MORE_GROUPS.map(g => g.filter(live).map(row).join("")).filter(Boolean).join("");   // no dots between the groups (Oliver 29.11.2026: "brauchen wir nicht")
  // the home screen page again (Oliver 12.12.2026): the last row, only while the web app is not on the home screen
  // and only where the page has something to show (a phone – logic/setup.js homeKind)
  if (homeOffered(homeKind({ ua: navigator.userAgent, standalone: Install.standalone(), prompt: Install.offered(),
    touchMac: navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1 })))
    list.insertAdjacentHTML("beforeend", `<button data-more="setup/home" style="--i:${i++}">${svg("home")}<span>${esc(t("more_home"))}</span><b class="chev">›</b></button>`);
  for (const b of list.querySelectorAll("[data-more]")) b.addEventListener("click", () => closeMore(() => nav.go("#/" + b.dataset.more)));
  // Undo / Redo for the whole app (logic/undo.js – the desktop's Ctrl+Z / Ctrl+Y, which the phone has no keys for)
  // nothing to undo since a game switch: say why in grey (lead 03.11. – a mixed trade is never taken back by halves)
  const ul = Undo.undoLabel(), rl = Undo.redoLabel(), why = !Undo.canUndo() && Undo.clearedWhy() ? t("undo_cleared_" + Undo.clearedWhy()) : "";
  // Oliver 16.11.2026 ("too much to read"): the two rows only while there is something to take back or redo – the grey
  // Undo row with its reason stays (lead 03.11.); nothing at all = no rows and no gap
  const undoRow = Undo.canUndo() || why ? `<button id="more-undo" style="--i:0"${Undo.canUndo() ? "" : " disabled"}>${svg("undo")}<span>${esc(tr("Undo"))}</span><b>${ul ? esc(t("undo_" + ul)) : esc(why)}</b></button>` : "";
  const redoRow = Undo.canRedo() ? `<button id="more-redo" style="--i:0">${svg("redo")}<span>${esc(t("redo"))}</span><b>${rl ? esc(t("undo_" + rl)) : ""}</b></button>` : "";
  if (undoRow || redoRow) list.insertAdjacentHTML("afterbegin", undoRow + redoRow + `<i class="msep" aria-hidden="true"></i>`);
  // the public beta (logic/version.js BETA, Gordon 12.12.2026): a small mark with its one line under the rows – no
  // pop-up at the start, not in every page's head
  if (BETA) list.insertAdjacentHTML("beforeend", `<p class="mbeta"><span class="betaname">Bent°Corner <b class="betamark">Beta</b></span><span>${esc(t("beta_short"))}</span></p>`);
  $("more-undo")?.addEventListener("click", () => closeMore(() => runUndo(false)));
  $("more-redo")?.addEventListener("click", () => closeMore(() => runUndo(true)));
  // „Load new sets“ lives in Settings → Data now (lead 30.11.2026, like Update / Save backup): its lamp at „Settings“
  cardsLamp();
  // "Update" lives in Settings → About now (Oliver 29.11.2026); here only while one is READY (it says so, like the backup row)
  // "Update" and "Save backup" are Settings' (Oliver 30.11.2026): its row carries their orange lamp
  backupLamp();
  renderUpdate();
  openSheet("more");
  // dims the rest like every drop-down (Oliver 29.11.2026; before: no dimming); the tap there only closes
  $("nav").classList.add("lift");
  renderNav("more");
}
// undo / redo and its note (app.undo_redo): "Undone (Collection)" – or that there is nothing
export async function runUndo(redo = false) {
  const res = await (redo ? Undo.redo() : Undo.undo());
  if (!res) return toast(tr(redo ? "Nothing to redo" : "Nothing to undo"));
  if (res.keys.some(k => /\|(items|hidden)\|/.test(k))) await logsCheck(res.keys[0].split("|")[0]).catch(e => console.warn("logs check:", e));
  toast(tr(redo ? "Redone" : "Undone") + (res.label ? ` (${t("undo_" + res.label)})` : ""));
}
// the library went back past its logs (undo writes the collection, not the logs): what differs now becomes lines in the
// day's "By hand" log, quietly – the desktop's app.after_undo → logs_check(why="undone"); the library = the sum of its logs
async function logsCheck(game) {
  const [{ store }, { Collection }, sessions, bookings, manual] = await Promise.all([import("./store.js"),
    import("./logic/collection.js"), import("./logic/sessions.js"), import("./logic/bookings.js"), import("./logic/manual.js")]);
  const st = store(game);
  await Undo.quiet(async () => {
    const [coll, logs, book] = await Promise.all([Collection.load(st), sessions.loadAll(st, true), bookings.load(st)]);
    if (await manual.closeGap(st, coll, logs, book, tr("undone"), { game })) await coll.save(st);
    // with the sync on: changed fields too (an undone language …) – else the next sync brings them back
    if ((await store("*").get("settings", "sync_on").catch(() => null))?.v !== true) return;
    const { undoneFields } = await import("./logic/synclogsrun.js");
    const { us } = await import("./logic/synclogs.js");
    const now = await sessions.loadAll(st, true);
    const { hand, cards } = undoneFields(coll.items, now, book);
    for (const [it, diff] of hand) await manual.recordEdit(st, { ...it }, diff, { game, why: tr("undone") });
    for (const [sid, u, fields] of cards) {
      const d = now.find(x => x.id === sid);
      const e = d?.packs?.flatMap(p => p.cards || []).find(c => us(c.added ?? 0) === u);
      if (!e) continue;
      Object.assign(e, fields);
      await sessions.save(st, d);
    }
  });
}
// with a keyboard: Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z) like the desktop – a page with its own history (the card back editor)
// takes the keys first (preventDefault), typing in a field keeps the browser's own
addEventListener("keydown", e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.target.closest?.("input, textarea, [contenteditable]")) return;
  const k = e.key.toLowerCase(), redo = k === "y" || (k === "z" && e.shiftKey);
  if (k !== "z" && k !== "y") return;
  setTimeout(() => { if (!e.defaultPrevented) runUndo(redo); }, 0);
});

function closeMore(then) {
  const s = $("more");
  s.classList.add("out");
  $("veil").classList.add("out");
  setTimeout(() => { s.classList.remove("out"); $("veil").classList.remove("out"); closeSheet(); then?.(); }, 170);
}

// ---------- Update (update.js): the lamp on "More" and in its last row ----------
let looking = false;
function renderUpdate() {
  const on = updateReady();
  $("nav").classList.toggle("upd", on);
  setLamp();
}
// the orange lamp on the Settings row in "More": an update is ready or the backup asks for attention
function setLamp() { document.querySelector('#more-list [data-more="settings"]')?.classList.toggle("new", updateReady() || !!bkp || cardsWait); }
export async function runUpdate() {
  if (updateReady()) { location.reload(); return; }
  if (looking) return;
  looking = true; renderUpdate();
  const found = await check();
  looking = false; renderUpdate();
  for (const el of document.querySelectorAll(".st-upd span")) el.textContent = t(updateReady() ? "upd_ready" : "upd");
  if (found) { toast(t("upd_go")); setTimeout(() => location.reload(), 700); }
  else toast(t("upd_none"));
}
onUpdate(renderUpdate);

// ---------- Backup lamp (logic/backup.js – the desktop's autobackup.lamp): the update's dot on "More", a row in it ----------
// lit: personal data never saved to a file, or the last file older than 14 days with changes since; off with "I'm aware
// of the risks" (Settings → Data). Read once after the start, after a backup file was saved, and when "More" opens.
let bkp = "";
export const backupState = () => bkp;
// the online backup holds this device's collection (legal 07.11.): the sync built in, on, and at least one exchange went
// through (a vault version read) – before that it wouldn't be true yet
export async function syncHolds(g) {
  const F = await import("./logic/buildflags.js");
  if (F.SYNC !== true) return false;
  const ver = (await g.get("settings", "sync_ver").catch(() => null))?.v || 0;
  if (!(ver > 0)) return false;
  const A = await import("./logic/syncaccount.js");
  return (await A.backupState({ G: g }).catch(() => ({}))).active === true;
}
export async function backupLamp() {
  try {
    const [{ store, GLOBAL, personal }, B] = await Promise.all([import("./store.js"), import("./logic/backup.js")]);
    const g = store(GLOBAL), get = k => g.get("settings", k).catch(() => null);
    const [last, risk, p] = await Promise.all([get("backup_last"), get("backup_risk_ok"), personal()]);
    bkp = B.attention({ last, risk, newest: p.newest });
    // PC = web (PLAN-EINFACH C, lead 08.11.): one backup is enough – while the online backup holds the collection, no
    // „never saved“ lamp and no line (the PC's autobackup.lamp likewise); a stale file still lights it
    if (bkp === "never" && await syncHolds(g)) bkp = "";
    bkp = "";   // „Koppeln neu“ (library PLAN 7, lead 08.12.2026): the backup stays quiet – no orange dot, no urging
    if ((await get("sync_code_new_note"))?.v || (await get("sync_code_unnoted"))?.v) bkp = "newcode";   // + the code page not confirmed yet (legal 09.12.)   // the new code after the update: until „Got it“ (Settings › Account)
  } catch (e) { console.warn("backup lamp:", e); bkp = ""; }
  $("nav").classList.toggle("bkp", !!bkp);
  setLamp();
  return bkp;
}
addEventListener("bc-backup", backupLamp);
// new card data held (switch off, or on but held for data saving) and the server has newer: the lamp on „More“ and at
// „Settings“ in it – the box with „Load new sets“ is in Settings → Data (lead 30.11.2026)
let cardsWait = false;
export async function cardsLamp() {
  let c = null;
  try { c = await Games.cardsAuto(); } catch (e) { console.warn("cards lamp:", e); }
  cardsWait = !!c && c.games.length > 0 && !c.busy;
  $("nav")?.classList.toggle("cards", cardsWait);
  setLamp();
  return cardsWait;
}
addEventListener("bc-cardsauto", cardsLamp);

whenClosed(() => { $("nav").classList.remove("lift"); $("veil").classList.remove("clear"); renderNav(navOf()); });

// ---------- pages (PAGES.md) ----------
const loaded = new Map();    // key -> page module (init done)
let pageOpen = null;
// a page's first open takes longer than this: the loading sign shows meanwhile (no flicker for quick ones)
const BUSY_AFTER_MS = 150;
async function showPage(key, r) {
  let p = loaded.get(key);
  // busy() resolves two frames after the timer fired – the page may be open by then: hide at once, never leave the
  // sign standing (live 02.11.: "Wird geladen …" stayed on the card page)
  let hide = null, over = false;
  const late = p ? 0 : setTimeout(async () => { const h = await busy(t("loading")); if (over) h(); else hide = h; }, BUSY_AFTER_MS);
  try { await openPage(key, r, p); } finally { over = true; clearTimeout(late); hide?.(); }
}
async function openPage(key, r, p) {
  if (!p) {
    const [mod, texts] = await Promise.all([
      import(`./pages/${key}.js`),
      import(`./i18n/${key}.js`).catch(() => ({ default: {} })),
    ]);
    addTexts(texts.default || {});
    p = mod.default;
    if (!document.querySelector(`link[data-page="${key}"]`)) {
      document.head.insertAdjacentHTML("beforeend", `<link rel="stylesheet" href="./css/${key}.css" data-page="${key}">`);
    }
    const sec = document.createElement("section");
    sec.className = "screen";
    sec.id = "page-" + key;
    sec.hidden = true;
    sec.innerHTML = `<div class="page"><div class="head"><button class="key back" aria-label="Back"${p.back ? "" : " hidden"}>` +
      `<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h1></h1></div><div class="rule"></div>` +
      `<div class="pbody"></div></div>`;
    sec.querySelector(".back").addEventListener("click", () => nav.back());
    $("pages-end").before(sec);
    await p.init?.(hooks.ctx());
    loaded.set(key, p);
  }
  const sec = $("page-" + key);
  sec.querySelector("h1").textContent = t(p.title);
  pageOpen = p;
  await showScreen("page-" + key, key, () => p.show(sec.querySelector(".pbody"), { path: r.path, query: r.query }));
}

// the game or the language changed: tell every loaded page (the open one redraws)
export function pagesGame(g) { for (const p of loaded.values()) try { p.onGame?.(g); } catch (e) { console.error(e); } }
function pagesLang() {
  for (const [key, p] of loaded) {
    const h = $("page-" + key)?.querySelector("h1");
    if (h) h.textContent = t(p.title);
    try { p.onLang?.(); } catch (e) { console.error(e); }
  }
}

// ---------- switch game: the ready ones can be picked, the others say why not ----------
// Order like the desktop's game row (quickshell.gameChoices): ready first, the user's own order (settings "game_order"),
// otherwise by card count. The desktop drags a game onto the edge of another – here "Order" shows ↑ ↓ at the ready ones.
let gameSort = false, gameOrderKeys = [], gameCounts = {};
async function loadGameOrder() {
  const rec = await store("*").get("settings", "game_order").catch(() => null);
  gameOrderKeys = Array.isArray(rec?.v) ? rec.v : [];
  const counts = {};
  for (const g of Games.list().filter(ready)) {   // the cards of each game (count of every item, like the desktop)
    counts[g.key] = (await store(g.key).all("items").catch(() => [])).reduce((a, it) => a + (Number(it.count) || 1), 0);
  }
  gameCounts = counts;
}
async function renderGames() {
  await loadGameOrder();
  drawGames();
}
function drawGames() {
  const act = Games.activeGame()?.key;
  const tag = g => g.key === act ? t("game_active") : { ready: "", soon: t("soon_short"), held: t("game_held"), off: t("game_off") }[g.status] || "";
  const games = gameOrder(Games.list(), gameOrderKeys, gameCounts), shown = games.filter(ready).map(g => g.key);
  const arrows = g => !gameSort || !ready(g) ? "" : `<div class="gm-keys">` +
    `<button type="button" class="key sq" data-gmove="up" data-k="${g.key}" aria-label="↑"${shown.indexOf(g.key) ? "" : " disabled"}>↑</button>` +
    `<button type="button" class="key sq" data-gmove="down" data-k="${g.key}" aria-label="↓"${shown.indexOf(g.key) < shown.length - 1 ? "" : " disabled"}>↓</button></div>`;
  $("games-body").innerHTML = `<div class="list${gameSort ? " gm-sorting" : ""}">` + games.map(g =>
    (gameSort && ready(g) ? `<div class="lrow gm-row${g.key === act ? " on" : ""}"><span class="lamp${g.key === act ? " on" : ""}"></span><span>${esc(g.name)}</span>${arrows(g)}</div>` :
    `<button class="lrow${g.key === act ? " on" : ready(g) ? "" : " dim"}" data-g="${g.key}"${ready(g) && !gameSort ? "" : " disabled"}>` +
    `<span class="lamp${g.key === act ? " on" : ""}"></span><span>${esc(g.name)}</span><b>${esc(tag(g))}</b></button>`) +
    (g.why ? `<div class="lwhy">${esc(g.why[getLang()] || g.why.en || "")}</div>` : "")).join("") + `</div>` +
    (shown.length > 1 ? `<p class="why gm-hint">${esc(t(gameSort ? "gm_hint" : gameOrderKeys.length ? "gm_own" : "gm_auto"))}</p>` +
      `<div class="gm-foot"><button type="button" class="key${gameSort ? " on" : ""}" data-gsort>${esc(gameSort ? tr("Done") : t("gm_sort"))}</button></div>` : "");
  $("games-body").querySelector("[data-gsort]")?.addEventListener("click", () => { gameSort = !gameSort; drawGames(); });
  for (const b of $("games-body").querySelectorAll("[data-gmove]")) b.addEventListener("click", async () => {
    gameOrderKeys = moveGame(shown, b.dataset.k, b.dataset.gmove === "up");
    drawGames();
    await store("*").put("settings", { id: "game_order", v: gameOrderKeys });
  });
  for (const b of $("games-body").querySelectorAll("button[data-g]:not([disabled])")) b.addEventListener("click", () => {
    if (b.dataset.g !== act) switchGame(b.dataset.g);
  });
}

// ---------- the game bar (Oliver 29.11.2026): the open game at the very top; a tap folds the games open under it,
// in the same order and with the same lamps as "Switch game" – picking one switches like there ----------
function drawGameBar() {
  const g = Games.activeGame();
  $("gbar-name").textContent = g?.name || "";
  $("gbar").classList.toggle("cam", cur === "scan");
}
function gameBarOpen(open) {
  $("gbar-fold").classList.toggle("open", open);
  $("gbar").classList.toggle("open", open);   // dims the rest of the screen (Oliver 29.11.)
  $("gbar-b").setAttribute("aria-expanded", String(open));
}
async function toggleGameBar() {
  if ($("gbar-fold").classList.contains("open")) return gameBarOpen(false);
  await loadGameOrder();
  const act = Games.activeGame()?.key;
  const tag = g => g.key === act ? t("game_active") : { ready: "", soon: t("soon_short"), held: t("game_held"), off: t("game_off") }[g.status] || "";
  $("gbar-list").innerHTML = gameOrder(Games.list(), gameOrderKeys, gameCounts).map(g =>
    `<button type="button" class="lrow${g.key === act ? " on" : ready(g) ? "" : " dim"}" data-gb="${g.key}"${ready(g) ? "" : " disabled"}>` +
    `<span class="lamp${g.key === act ? " on" : ""}"></span><span>${esc(g.name)}</span><b>${esc(tag(g))}</b></button>`).join("");
  for (const b of $("gbar-list").querySelectorAll("button[data-gb]:not([disabled])")) b.addEventListener("click", async () => {
    gameBarOpen(false);
    if (b.dataset.gb !== act) { await switchGame(b.dataset.gb); drawGameBar(); }
  });
  gameBarOpen(true);
}

// Switch the open game (the desktop's ctrl.switch_game) – for "Switch game" and every other place that opens something
// of another game (a binder's "Edit", ports' lists/friends/trade): its library and log load meanwhile ("Loading …"),
// every page hears of it. A second switch while one runs is refused (the desktop: "wait for the running tasks first").
//   switchGame(key) -> true when that game is open afterwards
let switching = false;
// the server said 410 for the open game's files (gamedata.js goneOff): like a start with that game switched off – the
// default game opens (after a switch that is still running); the game lists show it as off
if (typeof addEventListener === "function") addEventListener("bc-gameoff", async e => {
  for (let i = 0; i < 120 && switching; i++) await new Promise(r => setTimeout(r, 250));
  if (e.detail?.game === Games.activeGame()?.key) await switchGame(Games.DEFAULT);
  else if (cur === "games") drawGames();
});
export async function switchGame(key) {
  if (key === Games.activeGame()?.key) return true;
  if (switching || Games.game(key)?.status !== "ready") return false;
  switching = true;
  const done = await busy(t("loading"));
  try {
    await Games.setActive(key);
    await hooks.onGame(Games.activeGame());
    pagesGame(Games.activeGame());
    if (cur === "games") drawGames();
    drawGameBar();
    return true;
  } catch (e) {
    console.error(e);
    return false;
  } finally { switching = false; done(); }
}

// ---------- settings: language + appearance work, the rest to come ----------
// ---------- appearance: system | light | dark (the camera screen stays dark) ----------
export function theme() {
  try { return localStorage.getItem(THEME_KEY) || "system"; } catch (e) { return "system"; }
}
export function setTheme(v) {
  try { localStorage.setItem(THEME_KEY, v); } catch (e) { /* private mode */ }
  applyTheme();
}
function applyTheme() {
  const v = theme(), root = document.documentElement;
  if (v === "system") delete root.dataset.theme; else root.dataset.theme = v;
  const light = v === "light" || (v === "system" && matchMedia("(prefers-color-scheme: light)").matches);
  document.querySelector('meta[name="theme-color"]').content = light ? "#ececee" : "#141416";
}

// the language changed somewhere: texts that the shell drew itself
// for the settings page (pages/settings.js): language + the texts every open part draws itself; SCAN° status
export function changeLang(v) { setLang(v); hooks.onLang(); }
export const aiReady = () => !!hooks?.aiReady?.();
export const aiStored = async () => !!(await hooks?.aiStored?.());   // in the cache, ready without a download

export function relabel() {
  if (cur === "games") drawGames();
  pagesLang();
  renderNav(navOf());
}

// hooks (app.js): enter(name, route), leaveScan(), ctx(), aiReady(), aiStored(), onLang(), onGame(game)
export function initShell(h, fallback) {
  hooks = h;
  applyTheme();
  matchMedia("(prefers-color-scheme: light)").addEventListener?.("change", applyTheme);
  for (const b of $("nav").querySelectorAll("[data-nav]")) {
    b.insertAdjacentHTML("afterbegin", svg(b.dataset.nav));
    b.addEventListener("click", () => pick(b.dataset.nav));
  }
  $("veil").addEventListener("click", () => { if (!$("more").hidden) closeMore(); });
  $("games-back").addEventListener("click", () => nav.back());
  $("gbar-b").addEventListener("click", () => toggleGameBar().catch(e => console.error(e)));
  // a tap anywhere else folds it again (the tap itself still does what it does there)
  document.addEventListener("pointerdown", e => { if (!$("gbar").contains(e.target) || e.target === $("gbar-veil")) gameBarOpen(false); }, true);
  drawGameBar();
  if ("ResizeObserver" in window) {   // first call after the first layout, then whenever the nav or a key changes size
    const ro = new ResizeObserver(measureNav);
    ro.observe($("nav"));
    for (const b of $("nav").querySelectorAll("[data-nav]")) ro.observe(b);
  } else {
    measureNav();
    addEventListener("resize", measureNav);
  }
  apply($("nav"));
  startRouter(routeSafe, fallback);
  // z17: a module loaded later (a key, a sheet) that didn't come: the same line – the error itself stays in the console
  addEventListener("unhandledrejection", e => { loadFailed(e.reason); });
  PM.mountButton();
  // the online backup's expiry warning at the start (legal/lead 07.11.): a closable notice at the top, not on Scan;
  // in the same place, before it, „Go back to before the update?“ (0.9.15 d) – that one also without the sync
  import("./logic/buildflags.js").then(async F => {
    const [S, X] = await Promise.all([import("./store.js"), import("./pages/expirynote.js")]);
    X.mountNotice(S.store(S.GLOBAL), h => nav.go(h), { sync: F.SYNC === true });
  }).catch(() => {});
  const idle = fn => ("requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 5000 }) : setTimeout(fn, 2500));
  setTimeout(() => idle(backupLamp), 2500);   // after the start settled (it reads every document once)
  // the 30-day copies (switch, signing out, removed …) go after 30 days also when their page is never opened (legal 10.12.,
  // PC = web): removedCopies() drops the expired ones – it only opens its small database when there is one
  setTimeout(() => idle(() => import("./store.js").then(S => S.removedCopies()).catch(() => {})), 4000);
}
export { nav };
