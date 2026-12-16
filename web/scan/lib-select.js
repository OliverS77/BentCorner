// Bent°Corner Web – several cards at once in the library (the desktop's ui/qselect.py, Oliver's backlog review .106).
// Only through "Select" (a key in the thumb bar above the main nav): nothing starts a choice by itself. While it is on, a tap chooses a
// card (or takes it out) instead of opening it; "All" chooses everything shown (after search, filters and the Group-by
// branch – in "All cards" what has been on screen so far, like the desktop's paged rows), "None" clears, "Done", the back
// key and another page end it. Selection is brightness: from the first chosen card on the others are dimmed (0.38, the
// desktop's one allowed dimming), a chosen one keeps its brightness and gets a thin frame. No ticks.
// The bar sits at the bottom, in the thumb's reach (the desktop slides it in above the grid): "n cards chosen · value",
// Done, then To list ▾ · To deck ▾ · For trade · More … (W3, lead 14.11.: the word "More" is the main nav's) – More …
// holds All · None · Change ▾ · To the trash. In "All cards" only To list, To deck and More … with All · None (there are
// no own copies there). The ▾ targets open inline above the bar, the trash asks inline from two
// copies on – no pop-ups. Every action ends the choice and says what it did; Undo in the toast takes it back.
// Not on the phone: Shift+click ranges and the lasso frame (lead 03.11.). Instead (W3, lead 14.11.): a long press on a
// card starts choosing with that card (light vibration, like the binder's hold), and the finger sliding on over more
// tiles chooses them too – or takes them out when the press began on a chosen one. Scrolling stays scrolling: the
// slide only counts after the long press; a finger that moves first is a scroll.
import * as LO from "./logic/listops.js";
import { Trade, MAIN_WISH, MAIN_HAVE } from "./logic/trade.js";
import * as D from "./logic/decks.js";
import * as Copies from "./logic/copies.js";
import * as Conditions from "./logic/conditions.js";
import { TRASH_DAYS } from "./logic/trash.js";
import { gameLangs, langShort, ALL_LANGS } from "./logic/collection.js";
import { GROUP_GAMES } from "./logic/grouping.js";
import { t, tr, esc, money } from "./i18n.js";
import { hideToast } from "./ui.js";

const $ = id => document.getElementById(id);
let api = null;      // from lib.js: db(), mode(), shown(), keyOf(p), itemsOf(p), drawnTo(), price(p), pricesOn(), currency(), game(),
                     // finishes(), toast(text, action), changed()
let on = false;
const keys = new Set();
let open = null;     // the open ▾: "list" | "deck" | "change" | "more" (All · None · Change · trash) | "trash" (the trash's question)
let targets = [];    // what the open ▾ offers: [{text, key, head}]

const HOLD_MS = 450;      // a long press (pages/binder.js)
let swipe = null;        // after a long press: { add: true | false, seen: Set of keys } while the finger stays down
let eatUntil = 0;        // the click right after the long press (within 400 ms of lifting) must not take the card out again

export function initSelect(a) {
  api = a;
  $("lib-sel-b").addEventListener("click", toggle);
  $("lib-selbar").addEventListener("click", onBar);
  addEventListener("hashchange", () => { if (on && !location.hash.startsWith("#/lib")) end(); });   // another page ends it
  paint();   // the pill says "Select" from the start (it was empty until first used)
}
export const choosing = () => on;

function toggle() { hideToast(); if (on) end(); else { on = true; paint(); } }
export function end() {
  on = false; open = null;
  keys.clear();
  paint();
}

// a tap on a tile: chosen / not chosen – true while choosing (the tile then doesn't open)
export function tap(p) {
  if (performance.now() < eatUntil) { eatUntil = 0; return true; }
  if (!on) return false;
  hideToast();   // a new choice: the last action's note (and its Undo) goes
  const k = api.keyOf(p);
  if (keys.has(k)) keys.delete(k); else keys.add(k);
  if (open !== "trash") open = open && keys.size ? open : null;
  paint();
  return true;
}
// long press + slide over the grid (W3). rowOf(tile) -> the tile's row (lib.js keeps it on the tile)
export function initPress(grid, rowOf) {
  let timer = 0, start = null, tile = null;
  const stop = () => { clearTimeout(timer); timer = 0; start = null; tile = null; };
  const tileAt = (x, y) => document.elementFromPoint(x, y)?.closest?.("#lib-grid .ct") || null;
  const mark = b => {   // one tile under the sliding finger
    const p = b && rowOf(b), k = p && api.keyOf(p);
    if (!k || swipe.seen.has(k)) return;
    swipe.seen.add(k);
    if (swipe.add) keys.add(k); else keys.delete(k);
    paintTile(b);
  };
  grid.addEventListener("contextmenu", e => { if (e.target.closest(".ct")) e.preventDefault(); });   // no browser menu on the hold
  grid.addEventListener("pointerdown", e => {
    eatUntil = 0;
    if (e.button > 0 || e.target.closest("[data-dkb], .lsrow")) return;   // the deck badge and a list's steppers keep their taps
    tile = e.target.closest(".ct");
    if (!tile) return;
    start = [e.clientX, e.clientY];
    clearTimeout(timer);
    timer = setTimeout(() => {
      const p = rowOf(tile), k = p && api.keyOf(p);
      timer = 0;
      if (!k) return;
      hideToast();
      if (!on) { on = true; open = null; }
      swipe = { add: !keys.has(k), seen: new Set() };
      mark(tile);
      navigator.vibrate?.(12);
      paint();
    }, HOLD_MS);
  });
  grid.addEventListener("pointermove", e => {
    if (swipe) return mark(tileAt(e.clientX, e.clientY));
    if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) >= 10) stop();   // the finger moved first: a scroll
  }, { passive: true });
  // while sliding, the page must not scroll (the browser would cancel the pointer): only after the long press
  grid.addEventListener("touchmove", e => { if (swipe && e.cancelable) e.preventDefault(); }, { passive: false });
  const up = () => { stop(); if (swipe) { swipe = null; eatUntil = performance.now() + 400; paint(); } };
  for (const ev of ["pointerup", "pointercancel"]) grid.addEventListener(ev, up);
}
export const sliding = () => !!swipe;

// new rows (search, filter, node): what is no longer shown is no longer chosen
export function prune() {
  if (!keys.size) return;
  const shown = new Set(api.shown().map(api.keyOf));
  for (const k of [...keys]) if (!shown.has(k)) keys.delete(k);
}
// a tile as it is drawn (the grid keeps only the rows on screen)
export function paintTile(b) { b.classList.toggle("picked", keys.has(b.dataset.k)); }

const mine = () => api.mode() !== "all";
const chosen = () => api.shown().filter(p => keys.has(api.keyOf(p)));

function info(rows) {
  if (!rows.length) return t("sel_hint");
  const cards = mine() ? rows.reduce((s, p) => s + (p.count || 0), 0) : rows.length;
  const head = cards === 1 ? tr("1 card chosen") : t("sel_n", { n: cards });
  if (!api.pricesOn()) return head;   // Orbit Core: no money
  const value = rows.reduce((s, p) => s + (api.price(p) || 0) * (mine() ? p.count || 0 : 1), 0);
  return head + " · " + tr("value") + " " + money(value, api.currency());
}

export function paint() {
  const pill = $("lib-sel-b"), bar = $("lib-selbar"), grid = $("lib-grid");
  if (!pill) return;
  pill.textContent = on ? tr("Done") : tr("Select");
  pill.classList.toggle("on", on);
  pill.setAttribute("aria-pressed", String(on));
  grid.classList.toggle("selmode", on && keys.size > 0);   // dimmed from the first chosen card on (the button alone dims nothing)
  for (const b of grid.querySelectorAll(".ct")) paintTile(b);
  bar.hidden = !on;
  document.getElementById("lib")?.classList.toggle("selbar-on", on);
  if (!on) { bar.innerHTML = ""; document.documentElement.style.removeProperty("--selbar"); return; }
  const rows = chosen(), n = rows.length, own = mine();
  const key = (act, label, { dd = false, off = false, cls = "" } = {}) =>
    `<button type="button" class="key sb-k${open === act ? " on" : ""}${cls}" data-sb="${act}"${off ? " disabled" : ""}` +
    `${dd ? ` aria-expanded="${open === act}"` : ""}>${esc(label)}${dd ? " ▾" : ""}</button>`;
  let h = "";
  if (open === "trash") {
    const copies = rows.reduce((s, p) => s + api.itemsOf(p).reduce((k, it) => k + (it.count ?? 1), 0), 0);
    h += `<div class="sb-ask"><p>${esc(t("sel_trash_q", { n: copies, days: TRASH_DAYS }))}</p>` +
         `<div class="sb-row"><button type="button" class="key" data-sb="close">${esc(tr("Cancel"))}</button>` +
         `<button type="button" class="key on" data-sb="trash-yes">${esc(tr("To the trash"))}</button></div></div>`;
  } else if (open === "more") {
    h += `<div class="sb-targets sb-more">` +
         `<button type="button" class="pill" data-sb="all">${esc(tr("All"))}</button>` +
         `<button type="button" class="pill" data-sb="none"${n ? "" : " disabled"}>${esc(tr("None"))}</button>` +
         (own ? `<button type="button" class="pill" data-sb="change"${n ? "" : " disabled"}>${esc(tr("Change"))} ▾</button>` +
                `<button type="button" class="pill" data-sb="trash"${n ? "" : " disabled"}>${esc(tr("To the trash"))}</button>` : "") +
         `</div>`;
  } else if (open) {
    h += `<div class="sb-targets" role="listbox">` + targets.map(x => x.head
      ? `<p class="sb-th">${esc(x.text)}</p>`
      : `<button type="button" class="pill" data-sb="go" data-k="${esc(x.key)}"${x.off ? " disabled" : ""}>${esc(x.text)}</button>`).join("") + `</div>`;
  }
  // row 1: what is chosen · Done (the thumb bar with "Select" makes room for this bar); row 2: the actions, the rarer
  // ones behind More …
  h += `<div class="sb-top"><span class="sb-info">${esc(info(rows))}</span>` +
       `<button type="button" class="key sb-s" data-sb="done">${esc(tr("Done"))}</button></div>` +
       `<div class="sb-acts">` +
       key("list", tr("To list"), { dd: true, off: !n }) + key("deck", tr("To deck"), { dd: true, off: !n }) +
       (own ? key("trade", tr("For trade"), { off: !n }) : "") +
       key("more", t("sel_more"), { cls: open === "change" || open === "trash" ? " on" : "" }).replace("<button", `<button aria-expanded="${open === "more"}"`) +
       `</div>`;
  bar.innerHTML = h;
  document.documentElement.style.setProperty("--selbar", `${bar.offsetHeight}px`);   // the toast stands above the bar
}

// ---------- the ▾ targets ----------
async function listTargets() {
  const tr8 = await Trade.load(api.db());
  const out = [];
  for (const [kind, title] of [["wish", "Wishlists"], ["have", "Trade lists"], ["custom", "Own lists"]]) {
    const xs = tr8.lists(kind) || [];
    if (!xs.length) continue;
    out.push({ text: tr(title), head: true });
    for (const x of xs) {
      out.push({ text: LO.shownName({ ...x, kind }, tr), key: `${kind}:${x.id}`, off: !!x.rule });   // an automatic list fills itself
    }
  }
  return out;
}
async function deckTargets() {
  const ds = (await D.load(api.db())).sort((a, b) => (b.updated || 0) - (a.updated || 0)).slice(0, 30);
  return [...ds.map(d => ({ text: d.name || "?", key: d.id })), { text: tr("New deck"), key: "new" }];
}
function changeTargets() {
  const g = api.game();
  const out = [{ text: tr("Condition"), head: true }];
  for (const [k, short, name] of Conditions.scale()) out.push({ text: `${short} · ${tr(name)}`, key: `cond:${k}` });
  out.push({ text: tr("Finish"), head: true }, { text: tr("Normal"), key: "foil:0" },
           { text: GROUP_GAMES[g]?.foilWord || "Foil", key: "foil:1" });
  out.push({ text: tr("Language"), head: true });
  for (const code of gameLangs(g)) out.push({ text: `${langShort(code)} · ${ALL_LANGS.find(x => x[0] === code)?.[2] || code}`, key: `lang:${code}` });
  return out;
}

// ---------- what you can do with them (qselect) ----------
// list entries of the chosen cards – exactly these prints (own copies: all of them when each)
const entries = (rows, each = false) => rows.map(p => ({
  name: p.name, set: String(p.set || "").toLowerCase() || null, number: p.number,
  count: each && mine() ? p.count || 1 : 1, lang: p.lang || "en", foil: !!p.foil, uid: null }));

async function toList(key, rows) {
  const [kind, lid] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)];
  const st = api.db(), snap = await LO.snapshot(st);
  await LO.putEntries(st, kind, lid, entries(rows));
  const x = (await Trade.load(st)).lists(kind).find(l => l.id === lid);
  const name = x ? LO.shownName({ ...x, kind }, tr) : "";
  done(t("sel_to", { n: rows.length, name }), async () => { await LO.restore(st, snap); });
}
async function toTrade(rows) {   // the chosen copies onto the trade list – each copy once, all copies of a tile
  const st = api.db(), snap = await LO.snapshot(st);
  await LO.putEntries(st, "have", MAIN_HAVE, entries(rows, true));
  done(t("sel_trade", { n: rows.length }), async () => { await LO.restore(st, snap); });
}
async function toDeck(did, rows) {   // main deck, one each – own copies: as many as you have
  const st = api.db(), all = await D.load(st);
  let d, before = null;
  if (did === "new") d = D.newDeck(tr("New deck"), null, api.game());
  else {
    d = all.find(x => x.id === did);
    if (!d) return;
    before = JSON.parse(JSON.stringify(d));
  }
  for (const p of rows) {
    const sid = String(p.id || p.sid || "").replace(/_\d+$/, "");
    if (sid) D.addCard(d, sid, mine() ? p.count || 1 : 1);
  }
  await D.save(st, d);
  done(t("sel_to", { n: rows.length, name: d.name || "" }), async () => { if (before) await D.save(st, before); else await D.remove(st, d.id); });
}
async function change(key, rows) {   // every chosen copy – each leaves its grey line in its own log (copies.changeCopy)
  const [what, v] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)];
  const patch = what === "cond" ? { cond: { cond: v } } : what === "foil" ? { foil: v === "1" } : { lang: v };
  const opts = { game: api.game(), finishes: api.finishes() };
  const back = [];
  for (const p of rows) for (const it of api.itemsOf(p)) {
    const r = await Copies.changeCopy(api.db(), it.uid, patch, opts);
    if (r && Object.keys(r.changes).length) back.push([it.uid, r.changes]);
  }
  const n = rows.reduce((s, p) => s + api.itemsOf(p).length, 0);
  done(t("sel_changed", { n }), back.length ? async () => {
    for (const [uid, ch] of back) {
      const old = {};
      if (ch.cond) old.cond = { cond: ch.cond[0], grade_by: ch.grade_by?.[0] ?? null, grade: ch.grade?.[0] ?? null, cond_note: ch.cond_note?.[0] ?? null };
      if (ch.foil) old.foil = ch.foil[0];
      if (ch.lang) old.lang = ch.lang[0];
      await Copies.changeCopy(api.db(), uid, old, opts);
    }
  } : null);
}
async function trash(rows) {   // one trash entry: everything comes back as one
  const items = rows.flatMap(p => api.itemsOf(p));
  if (!items.length) return;
  const copies = items.reduce((s, it) => s + (it.count ?? 1), 0);
  const name = rows.length === 1 ? rows[0].name : t("sel_cards", { n: rows.length });
  const id = await Copies.removeCopies(api.db(), items.map(it => it.uid), name, { game: api.game() });
  done(t("sel_trashed", { n: copies }), id ? async () => { await Copies.restoreCopy(api.db(), id, { game: api.game() }); } : null);
}

// done: the choice ends (Oliver's test of 0.9.2) – a tap opens a card again; the toast says what happened
function done(text, undo) {
  end();
  api.changed();
  if (undo) api.toast(text, { label: tr("Undo"), run: async () => { await undo(); api.changed(); } });
  else api.toast(text);
}

async function onBar(e) {
  const b = e.target.closest("button[data-sb]");
  if (!b || b.disabled) return;
  hideToast();
  const act = b.dataset.sb, rows = chosen();
  try {
    switch (act) {
      case "all": {   // everything shown – in "All cards" what has been on screen so far (the desktop pages its rows)
        const shown = api.shown(), upto = api.mode() === "all" ? api.drawnTo() : shown.length;
        for (const p of shown.slice(0, upto)) keys.add(api.keyOf(p));
        open = null;
        return paint();
      }
      case "none": keys.clear(); open = null; return paint();
      case "done": return end();
      case "close": open = null; return paint();
      case "more": open = open === "more" ? null : "more"; return paint();
      case "list": case "deck": case "change":
        if (open === act) { open = null; return paint(); }
        targets = act === "list" ? await listTargets() : act === "deck" ? await deckTargets() : changeTargets();
        open = act;
        return paint();
      case "go": {
        const k = b.dataset.k;
        if (open === "list") return await toList(k, rows);
        if (open === "deck") return await toDeck(k, rows);
        if (open === "change") return await change(k, rows);
        return;
      }
      case "trade": return await toTrade(rows);
      case "trash": {   // asks only if it is serious (more than one copy)
        const copies = rows.reduce((s, p) => s + api.itemsOf(p).reduce((k, it) => k + (it.count ?? 1), 0), 0);
        if (copies > 1) { open = "trash"; return paint(); }
        return await trash(rows);
      }
      case "trash-yes": return await trash(rows);
    }
  } catch (err) {
    console.error(err);
    api.toast(String(err.message || err));
  }
}
