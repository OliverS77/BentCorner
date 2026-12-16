// Bent°Corner Scan – the library's lists, made for the phone (step 7). The documents and every rule are the desktop's:
// logic/trade.js (collection/trade.py: lists.json / wishlist.json in the game's store, Tauschkarten = field "trade" of
// the copies) and logic/listops.js (ui/librarycore.py's list filter and counts, the card page's actions). This file draws
// what qml/components/ListsPanel.qml and the list bar of LibraryView.qml show:
// - the sheet "Lists" (key in the chip bar): Wishlists / Trade lists (with Tauschkarten) / Own lists, per list its name,
//   count (and value – only with prices, never in Core Orbit); "+ New list" per section (name field in place), and per
//   list (⋯): rename in place, up / down, delete – the row stays grey with ↺ for a moment (like the filter chips);
//   on wishlists "Remove automatically when scanning" (wishhit, per list, default on – bright = on, dim = off, like
//   the desktop's menu entry); "private / shared" and "Price alert" are left out (no friends here; a list's price alert is made in Lists → Price alerts; nothing "coming
//   soon" – WEB-KEINE-PLATZHALTER; own lists always stay private, trade.SHAREABLE). No darkening behind it.
// - a tap on a list: the library shows only its cards (pick_list: wishlists under "All cards" – also the cards you don't
//   own, dimmed –, trade lists and own lists you own under "My collection"), the tiles with the count ON THE LIST, the
//   chip "List: name" in the filter chip row (lib-adv.js draws it, ↺ like the others), the status line "n cards on the
//   list · n hidden by search or filters".
// - on each tile of the picked list: − n + (listStep; at 1, − takes it off – toast with "Undo") and on wish and own lists
//   "any version" (bright = any version, dim = exactly this print; a tap switches, listPin / pinEntry).
// The picked list is not kept (the desktop's list_sel neither); it ends with a game switch.
import { t, tr, esc, money } from "./i18n.js";
import { Trade, MAIN_WISH, MAIN_HAVE, scanRemoves } from "./logic/trade.js";
import * as LO from "./logic/listops.js";
import { word } from "./lib-adv.js";
import { whenClosed } from "./ui.js";

const $ = id => document.getElementById(id);
const UNDO_MS = 2500, FADE_MS = 450;   // like the filter chips (searchbox.UNDO_HOLD)

let api = null;     // from lib.js: db(), items(), mode(), setMode(m), pack() (bool), pricesOn(), currency(), itemPrice(it),
                    // wishPrice(w), printOfName(name), matchingIds, openSheet, closeSheet, toast, changed()
let trade = null, tradeDb = null, offLists = null;
let ver = 0;        // goes up with every change of the lists
let sel = null;     // {kind, lid} – the picked list
let sheetEl = null, open = false;
let editing = null; // {what: "new" | "rename", kind, lid}
let manage = null;  // "kind|lid" of the list whose tools are open
let undos = [];     // deleted lists, grey with ↺: {kind, lid, name, pos, snap, fading}

let firstLoad = null;
const loaded = new Promise(ok => { firstLoad = ok; });   // the lists of the active game are there (app start: loadLib)
const subs = new Set();   // onLists(fn): other pages that show lists
const tell = () => { for (const fn of subs) try { fn(); } catch (e) { console.error(e); } };
const collOf = () => ({ get items() { return api.items(); } });   // Trade reads the library's copies (counts only)
const isWish = kind => kind === "wish" || kind === "custom";

// ---------- the documents: loaded per game, again after every change (card page, sync, another tab) ----------
export async function loadLists(db) {
  if (db !== tradeDb) {
    offLists?.();
    tradeDb = db;
    sel = null; editing = null; manage = null; undos = [];
    let again = 0;
    offLists = db.on?.("lists", () => { clearTimeout(again); again = setTimeout(() => reloadLists().catch(e => console.error(e)), 60); }) || null;
  }
  await reloadLists();
}
async function reloadLists() {
  const db = tradeDb;
  if (!db) return;
  const tr0 = await Trade.load(db, collOf(), { matchingIds: api.matchingIds });
  if (db !== tradeDb) return;
  trade = tr0;
  ver++;
  if (sel && !trade.kindOf(sel.lid)) sel = null;   // deleted elsewhere
  firstLoad();
  api.changed();
  if (open) render();
  tell();
}
// the copies changed (field "trade", automatic lists): counts again
export function itemsChanged() { if (trade) { trade.ruleCache.clear(); ver++; } if (open) render(); if (trade) tell(); }

export const listSel = () => (sel && trade ? sel : null);
export const listKey = () => (listSel() ? `${sel.kind}|${sel.lid}|${ver}` : "");
export const listTrade = () => trade;
export const listItems = () => (api ? api.items() : []);   // the library's copies (price alerts on trade lists: your own copy)
export const listsReady = () => loaded;
export const listName = () => { const x = sel && trade?.lists(sel.kind).find(y => y.id === sel.lid); return x ? LO.shownName(x, tr) : ""; };
export function listValue() {   // the picked list's value (only with prices)
  if (!listSel()) return null;
  const sec = LO.overview(trade, api.items(), { wishPrice: api.wishPrice, itemPrice: api.itemPrice }).find(x => x.kind === sel.kind);
  return sec?.lists.find(x => x.id === sel.lid)?.value ?? null;
}
export const listTotal = () => (listSel() ? LO.listCount(trade, sel.kind, sel.lid, api.items()) : 0);

// pick a list (again = all cards again) – pick_list: the mode the list wants (All cards only with the card pack)
export function pickList(kind, lid) {
  sel = sel && sel.kind === kind && sel.lid === lid ? null : { kind, lid };
  if (sel) {
    const want = LO.wantMode(trade, kind, lid, api.items());
    if (api.mode() !== want && (want === "mine" || api.pack())) return api.setMode(want);
    if (want === "all" && api.mode() === "alt") return api.setMode("mine");
  }
  api.changed();
}

// ---------- for other pages (the Orbit area, pages/trade.js): they work without the library ever being shown ----------
// the lists per kind as the sheet shows them: [{kind, title, lists: [{id, name, main, count, value, auto, shared, art}]}]
// – title and name in the current language, value only with prices (never in Core Orbit: null), art: a card id for the
// list's picture (its most valuable card, LO.listArt) or null
export async function listsOverview() {
  await loaded;
  const prices = api.pricesOn(), items = api.items();
  const p = prices ? { wishPrice: api.wishPrice, itemPrice: api.itemPrice } : {};
  return LO.overview(trade, items, p).map(sec => ({
    kind: sec.kind, title: tr(sec.title),
    lists: sec.lists.map(x => ({ id: x.id, name: LO.shownName(x, tr), main: x.main, count: x.count,
                                 value: prices && x.count ? x.value : null, auto: x.auto, shared: x.shared,
                                 art: LO.listArt(trade, x.kind, x.id, items, { ...p, printOfName: api.printOfName }) })),
  }));
}
// fn() after every change of the lists or the copies (also a game switch) -> off()
export function onLists(fn) { subs.add(fn); return () => subs.delete(fn); }
// the library with this list picked (as a tap in the sheet: the mode the list wants) – an already picked list stays picked
export async function openList(kind, lid) {
  await loaded;
  if (trade.kindOf(lid) !== kind) return false;
  if (!(sel && sel.kind === kind && sel.lid === lid)) pickList(kind, lid);
  if (location.hash !== "#/lib") location.hash = "#/lib";
  return true;
}

// the picked list as a chip {title, values, offTake} – take() clears the list, returns how to bring it back. Not in the
// filter chip row any more (the list bar shows it, lead 05.11.); the bar's ✕ uses offTake
export function listChips() {
  if (!listSel()) return [];
  const back = { ...sel };
  const take = () => { sel = null; api.changed(); return () => { if (trade?.kindOf(back.lid)) { sel = back; api.changed(); } }; };
  return [{ title: "List", values: [{ shown: listName(), take }], offTake: take }];
}

// ---------- the tiles of a picked list ----------
// the copies for "My collection" (each with the list's count) – null: no list picked
export function listCopies() {
  if (!listSel()) return null;
  const f = LO.listFilter(trade, sel.kind, sel.lid, "mine");
  return LO.mineCopies(trade, sel.kind, sel.lid, api.items(), f.keep);
}
// "All cards": {keep(row), counts: Map(id -> on the list), any: Set} for the pack's rows
let allMemo = null;
export function listAll(rows) {
  if (!listSel()) return null;
  const key = `${listKey()}|${rows.length}`;
  if (allMemo?.[0] === key) return allMemo[1];
  const f = LO.listFilter(trade, sel.kind, sel.lid, "all", { rows, price: r => ({ eur: r.eur, eur_foil: r.eur_foil }) });
  let keep = f.keep;
  if (sel.kind === "have") {   // a trade list in "All cards" (no card pack yet for the mode change): its prints
    const ids = new Set(trade.haveItems(api.items(), [sel.lid]).map(([it]) => it.id));
    keep = r => ids.has(r.id);
  }
  const kept = rows.filter(keep);
  const out = { keep, any: f.any, counts: LO.allCounts(trade, sel.kind, sel.lid, kept, api.items(), f.anyByName) };
  allMemo = [key, out];
  return out;
}

// the step row under a tile: − n + and (wish and own lists) "any version"; card = {id, name, set, number, lang, foil}
export function stepHtml(n, card) {
  if (!listSel()) return "";
  let pin = "";
  if (isWish(sel.kind)) {
    const key = LO.entryFor(trade, sel.lid, card, api.mode() === "all" ? "all" : "mine");
    if (key) {
      const any = !key.split("|")[1];
      pin = `<span class="lpin${any ? " on" : ""}" role="button" data-step="pin" title="${esc(tr(any ? "Any version – click: pin exactly this printing" : "Exactly this printing – click: any version"))}">${esc(tr("any version"))}</span>`;
    }
  }
  const auto = sel.kind === "have" && trade.isAuto(sel.lid);
  return `<span class="lstep">` + (auto ? `<span class="ln">${n}×</span>` :
    `<span class="lk" role="button" data-step="-1" aria-label="${esc(tr("One less"))}">−</span><span class="ln">${n}</span>` +
    `<span class="lk" role="button" data-step="1" aria-label="${esc(tr("One more"))}">+</span>`) + `</span>` + pin;
}
// a tap on the step row of a tile (lib.js: the tile's click, before it opens the card) -> true when it was one
export function stepTap(e, card) {
  const s = e.target.closest?.("[data-step]");
  if (!s || !listSel()) return false;
  e.stopPropagation();
  e.preventDefault();
  const what = s.dataset.step, { kind, lid } = sel, db = tradeDb, mode = api.mode() === "all" ? "all" : "mine";
  (async () => {
    if (what === "pin") {
      const key = LO.entryFor(trade, lid, card, mode);
      if (!key) return;
      const any = !key.split("|")[1];
      await LO.setPinned(db, lid, key, any, card);
      api.toast(t(any ? "lists_pinned" : "lists_unpinned", { name: card.name }));
      return;
    }
    const delta = Number(what);
    const n = Number(s.parentElement.querySelector(".ln")?.textContent) || 0;
    if (delta < 0 && n <= 1) {   // off the list: with "Undo"
      const snap = await LO.snapshot(db);
      await LO.addToList(db, card, lid, 0, { mode });
      api.toast(t("lists_off", { name: card.name }), { label: tr("Undo"), run: () => LO.restore(db, snap) });
      return;
    }
    if (kind === "have" && delta > 0 && !api.items().some(it => it.id === card.id && trade.haveCount(it, lid) < (it.count ?? 1))) {
      api.toast(tr("All your copies are already on the list"));
      return;
    }
    await LO.addToList(db, card, lid, delta, { mode });
  })().catch(err => { console.error(err); api.toast(String(err.message || err)); });
  return true;
}

// ---------- the sheet ----------
function ensureSheet() {
  if (sheetEl) return sheetEl;
  sheetEl = document.createElement("div");
  sheetEl.className = "sheet adv lists";
  sheetEl.id = "lib-lists";
  sheetEl.hidden = true;
  sheetEl.innerHTML = `<div class="grab"></div><h2 id="lists-h"></h2><div class="advbody" id="lists-body"></div>`;
  $("veil").before(sheetEl);
  sheetEl.addEventListener("click", onTap);
  sheetEl.addEventListener("keydown", e => {
    if (e.key === "Enter" && e.target.matches("input[data-role]")) { e.preventDefault(); commitEdit(); }
    if (e.key === "Escape" && e.target.matches("input[data-role]")) { editing = null; render(); }
  });
  return sheetEl;
}

export function openLists() {
  if (!trade) return;
  ensureSheet();
  render();
  api.openSheet("lib-lists");
  $("veil").classList.add("clear");
  open = true;
  $("lists-body").scrollTop = 0;
}

const num = n => Number(n || 0).toLocaleString(document.documentElement.lang === "de" ? "de-DE" : "en-US");
// "1 card" / "n cards" (also the library's total and pages/trade.js)
export const cardsText = n => (Number(n) === 1 ? t("lib_count_1") : t("lib_count", { n: num(n) }));

function render() {
  $("lists-h").textContent = tr("Lists");
  const prices = api.pricesOn();
  const ov = LO.overview(trade, api.items(), prices ? { wishPrice: api.wishPrice, itemPrice: api.itemPrice } : {});
  let h = "";
  for (const sec of ov) {
    const adding = editing?.what === "new" && editing.kind === sec.kind;
    h += `<section class="as" data-kind="${sec.kind}"><div class="lhead"><p class="sec">${esc(tr(sec.title))}</p>` +
         (adding ? "" : `<button type="button" class="lnew" data-act="new" data-kind="${sec.kind}">+ ${esc(tr("New list"))}</button>`) + `</div>`;
    if (adding) h += editHtml("new", "");
    const rows = sec.lists.map((x, i) => listHtml(x, i, sec.lists.length));
    for (const u of undos.filter(u => u.kind === sec.kind)) rows.splice(Math.min(u.pos, rows.length), 0,
      `<div class="lrow gone${u.fading ? " fade" : ""}"><button type="button" class="lgo" data-act="undo" data-lid="${esc(u.lid)}"><span class="lnm">↺ ${esc(u.name)}</span></button></div>`);
    h += rows.join("") + `</section>`;
  }
  $("lists-body").innerHTML = h;
  $("lists-body").querySelector("input[data-role]")?.focus();
}

function listHtml(x, i, n) {
  const on = sel && sel.kind === x.kind && sel.lid === x.id;
  const key = `${x.kind}|${x.id}`, name = LO.shownName(x, tr);
  const value = x.value != null && x.count && api.pricesOn() ? money(x.value, api.currency()) : "";
  const meta = [cardsText(x.count), value].filter(Boolean).join(" · ");
  const renaming = editing?.what === "rename" && editing.lid === x.id;
  let h = `<div class="lrow${on ? " on" : ""}">` + (renaming ? editHtml("rename", name) :
    `<button type="button" class="lgo" data-act="pick" data-kind="${x.kind}" data-lid="${esc(x.id)}" aria-pressed="${on}">` +
    `<span class="lnm">${esc(name)}</span>` + (x.auto ? `<span class="lauto">${esc(tr("automatic"))}</span>` : "") +
    `<span class="lmeta">${esc(meta)}</span></button>` +
    `<button type="button" class="lmore${manage === key ? " on" : ""}" data-act="manage" data-key="${esc(key)}" aria-label="${esc(tr("Manage list"))}" aria-expanded="${manage === key}">⋯</button>`) + `</div>`;
  if (manage === key && !renaming) {
    const keys = [`<button type="button" class="key" data-act="rename" data-kind="${x.kind}" data-lid="${esc(x.id)}">${esc(tr("Rename"))}</button>`,
      `<button type="button" class="key sq" data-act="up" data-kind="${x.kind}" data-lid="${esc(x.id)}" aria-label="${esc(t("lists_up"))}"${i ? "" : " disabled"}>↑</button>`,
      `<button type="button" class="key sq" data-act="down" data-kind="${x.kind}" data-lid="${esc(x.id)}" aria-label="${esc(t("lists_down"))}"${i < n - 1 ? "" : " disabled"}>↓</button>`];
    if (x.kind === "wish") {
      const on = scanRemoves(trade.lists("wish").find(l => l.id === x.id));
      keys.push(`<button type="button" class="key scan${on ? " on" : ""}" data-act="scan" data-kind="${x.kind}" data-lid="${esc(x.id)}" aria-pressed="${on}">${esc(tr("Remove automatically when scanning"))}</button>`);
    }
    if (!x.main) keys.push(`<button type="button" class="key" data-act="delete" data-kind="${x.kind}" data-lid="${esc(x.id)}">${esc(tr("Delete"))}</button>`);
    h += `<div class="lman"><div class="lkeys">${keys.join("")}</div></div>`;
  }
  return h;
}

function editHtml(what, value) {
  const ph = what === "new" ? tr("Name of the list:").replace(/:$/, "") : "";
  return `<div class="ledit"><input class="search" data-role="${what}" type="text" autocomplete="off" spellcheck="false" enterkeyhint="done" maxlength="60" value="${esc(value)}" placeholder="${esc(ph)}">` +
         `<div class="lkeys"><button type="button" class="key" data-act="cancel">${esc(tr("Cancel"))}</button>` +
         `<button type="button" class="key on" data-act="ok">${esc(tr(what === "new" ? "Create" : "Done"))}</button></div></div>`;
}

async function change(fn) {
  const tr0 = await Trade.load(tradeDb, collOf(), { matchingIds: api.matchingIds });
  const out = fn(tr0);
  await tr0.save();
  return out;
}

// the picked list renamed from the library's list bar (qlibrary.renameListTo – the desktop's click on the name)
export async function renameSel(name) {
  const s = listSel(), nm = String(name || "").trim();
  if (!s || !nm) return;
  await change(tr0 => tr0.renameList(s.kind, s.lid, nm));
  await reloadLists();
  api.changed();
}

async function commitEdit() {
  const inp = sheetEl.querySelector("input[data-role]");
  const name = (inp?.value || "").trim(), e = editing;
  if (!e) return;
  editing = null;
  if (!name) return render();
  if (e.what === "new") await LO.newList(tradeDb, e.kind, name, null, { top: true });   // the list bar: on top (newListNamed)
  else await change(tr0 => tr0.renameList(e.kind, e.lid, name));
  await reloadLists();
  render();
}

function onTap(ev) {
  const b = ev.target.closest("button[data-act]");
  if (!b || b.disabled) return;
  const { kind, lid } = b.dataset;
  const run = p => p.catch(err => { console.error(err); api.toast(String(err.message || err)); });
  switch (b.dataset.act) {
    case "pick": pickList(kind, lid); api.closeSheet(); return;
    case "manage": manage = manage === b.dataset.key ? null : b.dataset.key; editing = null; return render();
    case "new": editing = { what: "new", kind }; manage = null; return render();
    case "rename": editing = { what: "rename", kind, lid }; return render();
    case "cancel": editing = null; return render();
    case "ok": return run(commitEdit());
    case "up": case "down": {
      const rows = trade.lists(kind), i = rows.findIndex(x => x.id === lid);
      const other = rows[i + (b.dataset.act === "up" ? -1 : 1)];
      if (!other) return;
      return run(change(tr0 => tr0.reorderList(kind, lid, other.id, b.dataset.act === "down")).then(reloadLists));
    }
    case "scan": {
      const on = scanRemoves(trade.lists("wish").find(l => l.id === lid));
      return run(change(tr0 => tr0.setScanRemove(lid, !on)).then(reloadLists));
    }
    case "delete": return run(remove(kind, lid));
    case "undo": return run(undoRemove(undos.find(u => u.lid === lid)));
  }
}

// delete: at once, the row stays grey with ↺ for a moment (trade.snapshotLists / restoreLists bring it back)
async function remove(kind, lid) {
  const rows = trade.lists(kind), pos = rows.findIndex(x => x.id === lid);
  const x = rows[pos];
  if (!x || lid === MAIN_WISH || lid === MAIN_HAVE) return;
  const snap = await LO.snapshot(tradeDb);
  await change(tr0 => tr0.removeList(kind, lid));
  if (sel?.lid === lid) sel = null;
  manage = null;
  const u = { kind, lid, name: LO.shownName(x, tr), pos, snap, fading: false };
  undos.push(u);
  setTimeout(() => {
    if (!undos.includes(u)) return;
    u.fading = true; if (open) render();
    setTimeout(() => { if (undos.includes(u)) { undos = undos.filter(y => y !== u); if (open) render(); } }, FADE_MS);
  }, UNDO_MS);
  await reloadLists();
}
async function undoRemove(u) {
  if (!u) return;
  undos = undos.filter(y => y !== u);
  await LO.restore(tradeDb, u.snap);
  await reloadLists();
}

// ---------- Set completion: "Missing (n) → list" (qcompletion.listTargets / missingTo) ----------
// the targets: wish and own lists -> [{kind, title, lists: [{id, name}]}]
export function missingTargets() {
  if (!trade) return [];
  return [["wish", "Wishlists"], ["custom", "Own lists"]].map(([kind, title]) => ({ kind, title,
    lists: trade.lists(kind).map(x => ({ id: x.id, name: LO.shownName(x, tr) })) })).filter(s => s.lists.length);
}
// rows onto list lid (or a new own list "Missing: <set>" when lid is null) -> {n, name}
export async function missingTo(lid, rows, setName, setCode) {
  let name;
  if (!lid) {
    name = t("lists_missing_name", { name: setName || String(setCode || "").toUpperCase() }).slice(0, 60);
    lid = (await LO.newList(tradeDb, "custom", name)).id;
  }
  const n = await LO.putMissing(tradeDb, lid, rows, setCode);
  await reloadLists();
  const x = ["wish", "custom"].flatMap(k => trade.lists(k)).find(y => y.id === lid);
  return { n, name: x ? LO.shownName(x, tr) : name || "" };
}

export function initLists(a) {
  api = a;
  whenClosed(() => { open = false; editing = null; });
}
