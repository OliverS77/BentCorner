// Updates: the page files come network first, but an open page (a home-screen app stays in memory for days) keeps
// running the code it started with. sw.js tells when a newer version is on the server: the new worker takes over
// right away (skipWaiting), this page sees it as "controllerchange" – then "More" lights its lamp and "Update" reloads.
// Looks on its own only when the page comes back into view, at most every 30 minutes (sw.js, ~6 KB, mostly a 304) –
// never polls. The first visit (no worker yet) is no update.
import { t } from "./i18n.js";
import { VERSION, BETA } from "./logic/version.js";
const sw = globalThis.navigator?.serviceWorker;   // ?. – the tests load this file without a browser
const had = !!sw?.controller;
let ready = false, last = Date.now();
const subs = new Set();

export const updateReady = () => ready;
export const onUpdate = f => { subs.add(f); };
sw?.addEventListener("controllerchange", () => {
  if (!had || ready) return;
  ready = true;
  subs.forEach(f => f());
});

// the worker's version ("v12") – "" without one, or when it's older than this question
export const version = () => new Promise(res => {
  const c = sw?.controller;
  if (!c) return res("");
  const ch = new MessageChannel();
  ch.port1.onmessage = e => res(String(e.data || ""));
  c.postMessage("version", [ch.port2]);
  setTimeout(() => res(""), 3000);
});

// what the app shows as its version: "0.9.14 · SCAN° c8252461" (a ship), "0.9.14.153 · f68a3ff · SCAN° c8252461" (a
// test package) or "work state · f68a3ff · SCAN° …" (a local build). The number is logic/version.js' VERSION, stamped
// by tools/web_dist.py --version – the same one as in the package name (Oliver 12.12.2026; before: "0." + the worker's
// cache name, "0.24"). The code is the commit the build stamped into files.json ("code") – only for test packages and
// work states: a ship is built from the public export, the private commit means nothing there (lead 12.12.). SCAN° is
// the version of the big files (files.json "version"). Missing parts drop out.
// shortVersion(): the bare number ("" in a work state) – what „Your devices“ carries; shownVersion(): for the eye.
const SHIP = /^\d+\.\d+\.\d+$/, STAMPED = /^\d+\.\d+\.\d+(\.\d+)?$/;
export const shortVersion = (ver = VERSION) => STAMPED.test(ver || "") ? ver : "";
export const shownVersion = (ver = VERSION, beta = BETA) => (shortVersion(ver) || t("ver_work")) + (beta ? " Beta" : "");
export const versionLine = (build = {}, ver = VERSION, beta = BETA) => [
  shownVersion(ver, beta),
  !SHIP.test(ver || "") && /^[0-9a-f]{7,40}(-dirty)?$/.test(build.code || "") ? build.code.replace(/^([0-9a-f]{7})[0-9a-f]*/, "$1") : "",
  build.version ? "SCAN° " + String(build.version).slice(0, 8) : "",
].filter(Boolean).join(" · ");

// asks the server now; true when a newer version is there (it's then already in place, a reload shows it)
export async function check() {
  last = Date.now();
  if (ready || !sw) return ready;
  try {
    const reg = await sw.getRegistration();
    if (!reg) return false;
    await reg.update();
    if (reg.installing || reg.waiting) await new Promise(res => { onUpdate(res); setTimeout(res, 8000); });
  } catch (e) { /* offline: nothing new */ }
  return ready;
}

globalThis.document?.addEventListener("visibilitychange", () => {
  if (!document.hidden && Date.now() - last > 30 * 60e3) check();
});

// ---------- reloading by itself (lead 14.11.2026, 0.9.9) ----------
// A home-screen app stays in memory for days: the worker is new, the page still runs the old code (Oliver found no
// „Lebenspunkte“ on 0.28 until he reloaded). Now: when the app comes back into view, a newer worker is in place, the
// page really runs an older shell than the worker (its version asked when the page started) and nothing is in the way
// -> ONE reload. Never in a loop: the worker version is marked before reloading (localStorage, else sessionStorage);
// when it can't be marked, no reload – only the lamp, as before. Each module enters what must not be lost.
const blocks = new Map();
export const blockReload = (name, fn) => { blocks.set(name, fn); };
export function blockedBy() {
  const out = [];
  for (const [name, fn] of blocks) { try { if (fn()) out.push(name); } catch (e) { out.push(name); } }   // in doubt: blocked
  return out;
}
// anything typed and not saved yet, an open field, the busy screen, import / export
blockReload("input", () => {
  const a = globalThis.document?.activeElement;
  return !!(a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) || !!document.querySelector("[data-dirty]");
});
blockReload("busy", () => { const b = document.getElementById("busy"); return !!(b && !b.hidden); });   // ui.js busy(): fixed, so no offsetParent
blockReload("import", () => /^#\/(import|settings\/data)\b/.test(location.hash));

const MARK = "bc-reloaded-for";
const stores = () => [globalThis.localStorage, globalThis.sessionStorage];
function markOf() {
  for (const s of stores()) { try { const v = s?.getItem(MARK); if (v) return v; } catch (e) { /* blocked storage */ } }
  return null;
}
function mark(v) {   // -> true only when it outlives the reload
  for (const s of stores()) { try { s.setItem(MARK, v); if (s.getItem(MARK) === v) return true; } catch (e) { /* next */ } }
  return false;
}
// the shell this page runs = the worker's when it started (no worker at the start: unknown – never by itself)
export const pageVersion = had ? version().then(v => v || null) : Promise.resolve(null);

// pure: may this page reload by itself now?
export function shouldReload({ ready: r, page, worker, marked, blocked }) {
  return !!(r && page && worker && page !== worker && marked !== worker && !blocked.length);
}
let reloading = false;
export async function maybeReload({ reload = () => location.reload() } = {}) {
  if (reloading || !ready) return false;
  const [page, worker] = await Promise.all([pageVersion, version()]);
  if (!shouldReload({ ready, page, worker, marked: markOf(), blocked: blockedBy() })) return false;
  if (!mark(worker)) return false;   // can't remember it: in doubt never (no loop)
  reloading = true;
  reload();
  return true;
}
globalThis.document?.addEventListener("visibilitychange", () => { if (!document.hidden) maybeReload().catch(() => {}); });
