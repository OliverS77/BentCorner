// The wish card bar on the scan page (0.9.9, Oliver via Gordon 14.11.2026; the desktop's scanner/wishbar.py + WishBar.qml,
// PC = web). A card that is really counted (not a preview, not a discarded scan) is asked once at logic/wishhit.js: on
// one of my wish lists, or on a friend's shared one? Then a bar at the top of the camera image, headed by the Orbit sign
// + "Orbit" (Oliver's texts):
//   "Wish card hit – removed from Modern · Undo"          one list, auto-remove on
//   "… – removed from 3 lists · Details"                  several (Details = a full screen of its own, #/wish)
//   "… – on Modern" / "… – on 3 lists · Details"          auto-remove off
//   "… – removed from 1 list, on 2 more · Details"        mixed (auto-remove is per list)
//   "Kim is looking for this card" / "3 friends are looking for this card · Details"
// The bar can be dragged up and down (kept on this device), has no ✕, dims after 8 s and stays; the next hit replaces
// it. Undo holds until the next hit; taking the hit card back (the last-card undo, the list's ✕) undoes every list.
// Friends stay local – nothing goes to the friend or the server (legal). The undo token lives only in memory.
import { esc, t, tr, addTexts } from "./i18n.js";
import texts from "./i18n/wish.js";
import { Trade, MAIN_WISH } from "./logic/trade.js";
import * as W from "./logic/wishhit.js";

export const DIM_MS = 8000;
const POS_KEY = "bc-wishbar-y";
let ctx = null;        // the app's page context (store, game, nav)
let st = null;         // {added, result, token, undone: Set, serial}
let serial = 0, dimTm = 0;
const listeners = new Set();

export function init(c) {
  ctx = c; addTexts(texts);
  // an undo still open (its token lives only in memory): never reloaded by itself (0.9.9, lead 14.11.)
  import("./update.js").then(U => U.blockReload("wish", () => !!st?.token && tookIds().some(i => !st.undone.has(i)))).catch(() => {});
}
export const state = () => st;
export const onChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const changed = () => { render(); for (const fn of listeners) try { fn(st); } catch (e) { console.error(e); } };

const nameOf = x => (x.id === MAIN_WISH ? tr(x.name) : x.name);
const tradeNow = () => Trade.load(ctx.store);

// a card was counted -> true when it is a wish hit (own lists or a friend's; then the bar is new). Never throws.
export async function check(added, card) {
  if (!ctx || !card?.name) return false;
  try {
    const game = ctx.game?.key || "mtg";
    const r = await W.hit({ trade: await tradeNow(), card: { name: card.name, set: card.set, number: card.number }, game,
                            nameOf, friendName: t("wh_friend") });
    if (!r.lists.length && !r.friends.length) return false;
    st = { added, game, result: r, token: r.removed ? r.undo : null, undone: new Set(), serial: ++serial };
    changed();
    return true;
  } catch (e) { console.warn("wish hit:", e); return false; }   // a wish list problem never stops scanning
}

const took = x => !!st?.token && x.removed;
const tookIds = () => (st?.result.lists || []).filter(took).map(x => x.id);

// Undo in the bar (null = every list) or on the Details screen (one list) -> true when something changed
export async function undo(listId = null) {
  if (!st?.token) return false;
  let todo = tookIds().filter(i => !st.undone.has(i));
  if (listId !== null) todo = todo.filter(i => i === listId);
  if (!todo.length) return false;
  try {
    const trade = await tradeNow();
    for (const i of todo) await W.undo({ trade, token: st.token, game: st.game, listId: i });
  } catch (e) { console.warn("wish undo:", e); return false; }
  for (const i of todo) st.undone.add(i);
  changed();
  return true;
}
// the hit card itself was taken back -> all its wishes go back
export function cardRemoved(added) { if (st && added != null && added === st.added) return undo(); return Promise.resolve(false); }

// ---------- the view (shared with the Details screen) ----------
export function view() {
  if (!st) return null;
  const lists = st.result.lists.filter(x => String(x.name || "").trim());
  const nTook = lists.filter(took).length;
  const allUndone = nTook > 0 && lists.filter(took).every(x => st.undone.has(x.id));
  let text = "", link = "", kind = "";
  if (lists.length === 1) {
    const list = lists[0].name;
    if (nTook) { text = t("wh_removed1", { list }); [link, kind] = allUndone ? [t("wh_undone"), ""] : [t("wh_undo"), "undo"]; }
    else text = t("wh_on1", { list });
  } else if (lists.length) {
    const n = lists.length;
    text = nTook === n ? t("wh_removedN", { n }) : !nTook ? t("wh_onN", { n })
      : nTook === 1 ? t("wh_mixed1", { k: n - 1 }) : t("wh_mixedN", { r: nTook, k: n - nTook });
    [link, kind] = [t("wh_details"), "details"];
  }
  const friends = (st.result.friends || []).filter(f => String(f.name || "").trim());
  const ftext = friends.length === 1 ? t("wh_friend1", { name: friends[0].name }) : friends.length ? t("wh_friendN", { n: friends.length }) : "";
  const flink = friends.length > 1 ? t("wh_details") : "";
  const rows = lists.map(x => ({ id: x.id, name: x.name, n: x.n, undone: st.undone.has(x.id), took: took(x),
                                 link: took(x) ? (st.undone.has(x.id) ? t("wh_undone") : t("wh_undo")) : "", note: took(x) ? "" : t("wh_stays") }));
  return { serial: st.serial, text, link, kind, ftext, flink, rows, friends };
}

// ---------- the bar ----------
const ORBIT = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="f" cx="12" cy="12" r="3.5"/><path d="M20.19 10.63A8.3 8.3 0 1 1 13.37 3.81"/><circle class="f" cx="17.87" cy="6.13" r="2.2"/></svg>';
let el = null;
function mount() {
  if (el?.isConnected) return el;
  const scan = document.getElementById("scan");
  if (!scan) return null;
  el = document.createElement("div");
  el.id = "wishbar";
  el.className = "wishbar";
  el.hidden = true;
  scan.appendChild(el);
  el.addEventListener("click", e => {
    const k = e.target.closest("[data-wb]");
    if (!k || el.dataset.dragged === "1") return;
    if (k.dataset.wb === "undo") undo();
    else if (k.dataset.wb === "details") ctx?.nav?.go("#/wish");
  });
  drag(el);
  return el;
}
function render() {
  const v = view(), bar = mount();
  if (!bar) return;
  if (!v) { bar.hidden = true; return; }
  // „· Details“ stays together (never the dot at the end of one line and the word on the next)
  const linkKey = (txt, kind) => (txt ? `<span class="wb-tail"> · ${kind ? `<button class="wb-link" data-wb="${kind}">${esc(txt)}</button>` : `<span class="wb-done">${esc(txt)}</span>`}</span>` : "");
  bar.innerHTML = `<div class="wb-head">${ORBIT}<span>Orbit</span></div>` +
    (v.text ? `<p class="wb-line">${esc(v.text)}${linkKey(v.link, v.kind)}</p>` : "") +
    (v.ftext ? `<p class="wb-line">${esc(v.ftext)}${linkKey(v.flink, v.flink ? "details" : "")}</p>` : "");
  bar.hidden = false;
  bar.style.top = `${Math.round(posY() * 100)}%`;
  if (bar.dataset.serial !== String(v.serial)) {   // a new hit: lit again, dims after 8 s
    bar.dataset.serial = String(v.serial);
    bar.classList.remove("dim"); void bar.offsetWidth;
    bar.classList.add("new");
    clearTimeout(dimTm);
    dimTm = setTimeout(() => { bar.classList.add("dim"); bar.classList.remove("new"); }, DIM_MS);
  }
}

// dragged up and down over the camera image; the place is kept (0–1 of the screen height)
function posY() {
  try { const v = parseFloat(localStorage.getItem(POS_KEY)); if (Number.isFinite(v)) return Math.min(0.8, Math.max(0.08, v)); } catch (e) { /* private mode */ }
  return 0.12;
}
function drag(bar) {
  let y0 = 0, top0 = 0, moved = false;
  bar.addEventListener("pointerdown", e => {
    if (e.target.closest("[data-wb]")) return;
    y0 = e.clientY; top0 = bar.getBoundingClientRect().top; moved = false; bar.dataset.dragged = "";
    bar.setPointerCapture?.(e.pointerId);
    bar.classList.remove("dim");
  });
  bar.addEventListener("pointermove", e => {
    if (!bar.hasPointerCapture?.(e.pointerId)) return;
    const dy = e.clientY - y0;
    if (Math.abs(dy) > 4) moved = true;
    if (!moved) return;
    const h = innerHeight || 1;
    bar.style.top = `${Math.round(Math.min(0.8, Math.max(0.08, (top0 + dy) / h)) * 1000) / 10}%`;
  });
  bar.addEventListener("pointerup", e => {
    if (!moved) return;
    bar.dataset.dragged = "1";
    setTimeout(() => { bar.dataset.dragged = ""; }, 0);
    try { localStorage.setItem(POS_KEY, String(parseFloat(bar.style.top) / 100)); } catch (err) { /* private mode */ }
    clearTimeout(dimTm);
    dimTm = setTimeout(() => bar.classList.add("dim"), DIM_MS);
  });
}
