// Bent°Corner Web – a binder (the desktop's BinderView + ui/qbinder.py, made for the phone): #/binder/<id>.
//   one page at a time (the desktop shows a spread), swiped sideways and snapping; pockets cols × rows, a card you don't
//   own dimmed (still missing), an empty pocket a grey outline
//   on top: "Search binder …" (Enter: to the next match, it lights up) and ⋯ (Missing → wishlist, rename, delete)
//   at the bottom the binder's line: page a of b · n cards · n owned · n missing · value (never in Core Orbit)
//   a tap on a card: its card page; on an empty pocket: "Cards into the binder" right there (search the pack: tick single
//   prints or "Add all prints" – missing ones stand as gaps, like qbinder.add_dialog)
//   instead of dragging (phone, lead 02.11.): hold a pocket – it lights up, the row at the bottom offers "Take out" and
//   "Gap before", a tap on another pocket swaps the two (binders.move)
// Kept in the store like the desktop's binders.json (logic/binders.js, byte-equal); the slots name desktop ids (sid).
// View first, then edit (qprofile.openBinder → qbinder.open_other / edit, library 03.11.): a binder opens to look at –
// a tap on a card only marks it, holding does nothing; "Edit" opens the editor described above. Another game's binder
// (#/binder/<game>/<id>) is looked at without switching and without its card pack: the copies from store(game), the
// pictures and the value from its summary (lib-binders.js); "Edit in Pokémon" switches the game first (switchGame).
// Rename works in every game; "Missing → wishlist" and "Delete" only in the open one.
// W2 (lead 14.11.2026, „Binder auf dem Handy"):
// - "Cards into the binder" searches MY COLLECTION first (my prints, also without the card pack – qbinder's library
//   beside the binder), then all prints of the pack ("Add all prints" as before)
// - ⋯ "Post for friends" (qbinder.share): shared, encrypted, keeps itself up to date – only with friends and the
//   exchange on (else the desktop's hint); the Orbit page "Shared with friends" takes it back
// - a FRIEND'S binder (#/binder/friend/<code>/<game>/<slot>, from their profile – qtrade_friends' "Binder" list,
//   qbinder.open_friend): view only, "have" as the friend states it; pictures from the open game's pack (another game:
//   the no-image card with set and number)
// - the page strip stays inside the side margins: a swipe never starts at the screen's edge, where iOS Safari's
//   "back" swipe lives (lead 14.11.)
import * as B from "../logic/binders.js";
import * as LO from "../logic/listops.js";
import { binderCtx, binderValue, slotPrice, saveSums, loadSum } from "../lib-binders.js";
import { switchGame } from "../shell.js";
import { decodePart } from "../router.js";
import { store } from "../store.js";
import { pricesOn } from "../logic/orbit.js";
import { cardsText } from "../lib-lists.js";
import { scryfallId } from "../logic/collection.js";
import { resolve } from "../logic/importresolve.js";
import { esc, tr, money, addShared } from "../i18n.js";
import shared from "../i18n/shared.js";

addShared(shared);

const HOLD_MS = 450;          // a long press
let ctx = null, root = null, bid = null, bs = null, b = null, bc = null;
let page = 0;                 // the page in view
let sel = -1;                 // the held pocket (-1: none)
let hl = -1;                  // the found / last moved pocket
let ins = false;              // holding a pocket: a tap on another inserts it before that one (qbinder.insertSlot) – else swap
let add = null;               // {at, q, res, picked: Set} – "Cards into the binder" is open
let manage = null;            // null | "menu" | "rename"
let off = null;
let game = null;              // another game's binder (looked at without switching) – null: the open game's
let editing = false;          // false: the view; true: the editor (only in the open game)
let pendingEdit = null;       // "Edit in …": the binder to open for editing once the game has switched
let sum = null;               // another game's binder: its summary (pictures, value)
let fr = null;                // a friend's binder: {code, game, slot, who} – view only (W2)
let frErr = "";               // why a friend's binder can't be shown
let sumT = 0;
const NICK = { mtg: "Magic", pokemon: "Pokémon", yugioh: "Yu-Gi-Oh!", lorcana: "Lorcana" };   // games.NICK

const t = (k, v) => ctx.t(k, v);
const num = n => Number(n || 0).toLocaleString(ctx.lang() === "de" ? "de-DE" : "en-US");

export default {
  key: "binder",
  title: "bnd_title",
  nav: "more",
  back: true,
  async init(c) {
    ctx = c;
    addEventListener("bc-prices", () => { if (shown()) draw(); });
    addEventListener("bc-prefs", () => { if (shown()) draw(); });
  },
  async show(el, p) {
    root = el;
    const path = (p?.path || []).map(decodePart);
    const friend = path[0] === "friend" && path.length >= 4 ? { code: path[1], game: path[2], slot: path[3] } : null;
    const g = friend ? (friend.game !== ctx.game.key ? friend.game : null)
      : path.length > 1 && path[0] !== ctx.game.key ? path[0] : null;
    const id = friend ? `friend:${friend.code}:${friend.game}:${friend.slot}` : path.length > 1 ? path[1] : path[0] || "";
    const fresh = id !== bid || g !== game;
    if (fresh) { bid = id; game = g; fr = friend; page = 0; sel = -1; hl = -1; add = null; manage = null; editing = false; }   // another binder: in the view
    if (pendingEdit && pendingEdit === id && !g) editing = true;   // "Edit in …" after the switch
    pendingEdit = null;
    off?.();
    let tm = 0;
    const re = () => { clearTimeout(tm); tm = setTimeout(async () => { if (shown()) { await load(); draw(); } }, 100); };
    const st = game ? store(game) : ctx.store;
    const offs = fr ? [] : [st.on?.(B.COLL, re), st.on?.("items", re)].filter(Boolean);
    off = () => { for (const o of offs) o(); };
    await load();
    draw();
    scrollToPage(page, false);
    if (fresh) { root.scrollTop = 0; requestAnimationFrame(() => { root.scrollTop = 0; }); }   // from the top – also once the shell shows it
  },
  hide() { off?.(); off = null; sel = -1; },
  onGame() { if (shown() && !pendingEdit) ctx.nav.replace("#/profile"); },
  onLang() { if (shown()) draw(); },
};
const shown = () => root?.isConnected && !root.closest("[hidden]");

async function load() {
  if (fr) return loadFriend();
  if (!game) {
    [bs, bc] = await Promise.all([B.Binders.load(ctx.store), binderCtx(ctx)]);
    sum = null;
  } else {   // another game: its binders and copies from its own store, the rest from the summary – no card pack
    const st = store(game);
    const [list, items, s, orbit] = await Promise.all([B.Binders.load(st), st.all("items"), loadSum(game, bid),
                                                       ctx.store.global.get("settings", "orbit").catch(() => null)]);
    bs = list; sum = s;
    bc = { owned: B.ownedMap(items), priced: pricesOn(orbit) && !!ctx.prices.day };
  }
  // F4: slots from the sync lack set/number/name – filled from the open game's card data (another game: none here,
  // the tolerant key and „unknown card“ hold)
  if (!game) {
    await Promise.resolve(ctx.cards?.ready).catch(() => {});   // the card data first – else every card looked unknown
    B.complete(bs.list(), sid => ctx.cards?.get?.(sid + "_0") || null);
  }
  b = bs.get(bid);
}
async function save() {
  if (fr) return;   // a friend's binder is never written
  bs.put(b);
  await bs.save();
}

// a friend's binder (relay.binder – encrypted, from their post): slots [set, number, lang, foil, have?] -> the
// binder's own slots; "have" as the friend states it (qbinder.open_friend)
async function loadFriend() {
  frErr = "";
  b = null; bs = null; sum = null;
  try {
    const R = await import("../logic/relay.js");
    let net = null;
    try { net = R.relayClient(); } catch (e) { /* this version has no mailbox: the stored post only */ }
    const G = ctx.store.global;
    const [body, list] = await Promise.all([R.binder({ G, net }, fr.code, fr.game, fr.slot),
                                            R.friends({ G }).catch(() => [])]);
    fr.who = (list.find(f => f.code === fr.code) || {}).name || "";
    if (fr.game === ctx.game.key) await Promise.resolve(ctx.cards?.ready).catch(() => {});
    const raw = fr.game === ctx.game.key ? ctx.cards?.raw?.() || null : null;   // another game: its pack isn't open
    const mine = !!raw?.pack;
    const find = (set, number, lang, foil) => (mine ? resolve([[set, number, lang, foil ? 1 : 0, 1, ""]], raw).ok[0]?.card || null : null);
    const fb = B.fromFriend(body, find);
    b = { ...fb.b, id: fb.b.id || fr.slot, name: fb.b.name || tr("Binders") };
    bc = { owned: fb.owned, priced: false };   // a friend's binder shows no value (their prices are not ours)
  } catch (e) {
    console.warn("friend binder:", e);
    frErr = tr("This binder isn't posted (anymore).");
  }
}

// ---------- drawing ----------
function draw() {
  const h1 = root.closest("section")?.querySelector(".head h1");
  if (!b) {
    if (h1) h1.textContent = t("bnd_title");
    root.innerHTML = `<p class="bnd-note">${esc(frErr || t("bnd_none"))}</p>`;
    return;
  }
  if (h1) h1.textContent = [b.name, fr?.who, game ? NICK[game] || game : ""].filter(Boolean).join(" · ");   // qbinder.title: "Name · Pokémon"
  const per = B.perPage(b), n = B.pages(b), slots = b.slots || [];
  const scroll = root.querySelector(".bnd-pages")?.scrollLeft;
  let pages = "";
  for (let pg = 0; pg < n; pg++) {
    let cells = "";
    for (let k = 0; k < per; k++) {
      const i = pg * per + k, s = slots[i] || null;
      const cls = ["pk", s ? (bc.owned.get(B.ownKey(s)) ? "" : "miss") : "empty", i === sel ? "held" : "", i === hl ? "hl" : ""].filter(Boolean).join(" ");
      const label = s && (s.name ? `${s.name} · ${String(s.set || "").toUpperCase()} #${s.number || ""}` : t("bnd_unknown"));   // F4
      cells += s
        ? `<button type="button" class="${cls}" data-i="${i}" aria-label="${esc(label)}"><span class="img" data-sid="${esc(s.sid || "")}"></span>` +
          (fr && !s.sid ? `<span class="pk-t">${esc(String(s.set || "").toUpperCase())}<br>#${esc(s.number || "")}</span>` : "") + `</button>`
        : `<button type="button" class="${cls}" data-i="${i}" aria-label="${editing ? "+" : esc(t("bnd_empty"))}">${editing ? `<span class="plus">+</span>` : ""}</button>`;
    }
    pages += `<div class="bnd-page" style="--cols:${B.side(b.cols)};--rows:${B.side(b.rows)}">${cells}</div>`;
  }
  root.innerHTML =
    `<div class="bnd${sel >= 0 ? " selecting" : ""}${editing ? " editing" : " viewing"}">` +
    `<div class="bnd-top"><input class="search" type="search" data-role="find" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="${esc(tr("Search binder …"))}">` +
    (fr ? "" : `<button type="button" class="key sq${manage ? " on" : ""}" data-act="manage" aria-expanded="${!!manage}" aria-label="⋯">⋯</button>`) + `</div>` +
    manageHtml() +
    `<div class="bnd-pages">${pages}</div>` +
    `<div class="bnd-dots">${Array.from({ length: n }, (_, k) => `<span${k === page ? ' class="on"' : ""}></span>`).join("")}</div>` +
    `<p class="bnd-line" id="bnd-line">${esc(lineText())}</p>` +
    (fr ? "" : editing ? (sel < 0 && !add ? `<p class="bnd-hint">${esc(t("bnd_hold"))}</p>` : "")
      // the view: "Edit" (qbinder.editText) with what it is for – under the binder, the search keeps its width
      : `<div class="bnd-editrow"><p class="bnd-hint">${esc(tr("Insert cards, move them, rename …"))}</p>` +
        `<button type="button" class="key on bnd-edit" data-act="edit">${esc(game ? t("bnd_edit_in", { game: NICK[game] || game }) : tr("Edit"))}</button></div>`) +
    addHtml() + `</div>` + barHtml();
  const strip = root.querySelector(".bnd-pages");
  if (scroll != null) strip.scrollLeft = scroll;
  // pictures: the open game's from its cards; another game's from the summary (never drawn there yet: the no-image card)
  for (const el of root.querySelectorAll(".pk .img"))
    ctx.ui.thumb(el, fr ? (el.dataset.sid && !game ? ctx.cards.image(ctx.cards.get(el.dataset.sid + "_0"), "small") || "" : "")
      : game ? sum?.imgs?.[el.dataset.sid] || "" : ctx.cards.image(ctx.cards.get(el.dataset.sid + "_0"), "small") || "");
  wire();
  if (!game && !fr) { clearTimeout(sumT); sumT = setTimeout(() => saveSums(ctx, bs.list(), bc).catch(e => console.warn("binder_sum:", e)), 400); }
}

function lineText() {
  const [have, n] = B.progress(b, bc.owned), v = game ? (bc.priced ? sum?.value ?? null : null) : binderValue(ctx, b, bc);
  const parts = [t("bnd_page", { a: page + 1, n: B.pages(b) }), cardsText(n), t("bnd_have", { n: num(have) }) + (n && have === n ? " · ✓ " + tr("complete") : "")];
  if (n - have) parts.push(t("bnd_missing", { n: num(n - have) }));
  if (v != null && n) parts.push(money(v, ctx.prefs?.currency || "EUR"));
  return parts.join(" · ");
}

function manageHtml() {
  if (manage === "rename")
    return `<div class="bnd-manage"><input class="search" data-role="name" value="${esc(b.name)}" maxlength="60" autocomplete="off" enterkeyhint="done">` +
           `<button type="button" class="key" data-act="name-ok">${esc(tr("Done"))}</button></div>`;
  if (manage === "menu")   // qprofile.binderMenu: rename everywhere, the rest only in the open game
    return `<div class="bnd-manage"><button type="button" class="key" data-act="wish"${!game && B.missing(b, bc.owned).length ? "" : " disabled"}>${esc(tr("Missing → wishlist"))}</button>` +
           `<button type="button" class="key${b.shared ? " on" : ""}" data-act="share"${game ? " disabled" : ""}>${esc(tr("Post for friends"))}</button>` +
           `<button type="button" class="key" data-act="rename">${esc(tr("Rename binder"))}</button>` +
           `<button type="button" class="key" data-act="delete"${game ? " disabled" : ""}>${esc(tr("Delete binder"))}</button></div>` +
           (game ? `<p class="bnd-note">${esc(t("bnd_other_only", { game: NICK[game] || game }))}</p>` : "");
  return "";
}

function addHtml() {
  if (!add) return "";
  let h = `<section class="bnd-add" id="bnd-add"><p class="sec">${esc(tr("Cards into the binder"))}</p>` +
    `<input class="search" type="search" data-role="addq" value="${esc(add.q)}" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="${esc(tr("Card name, e.g. Sol Ring"))}">`;
  if (add.res.length) {
    h += `<div class="bnd-res">` + add.res.map((c, k) => {
      const on = add.picked.has(k);
      const head = k === 0 && add.mineN ? `<p class="bnd-sec">${esc(tr("My collection"))}</p>`
        : k === (add.mineN || 0) ? `<p class="bnd-sec">${esc(tr("All cards"))}</p>` : "";
      return head + `<button type="button" class="bnd-r${on ? " on" : ""}" data-act="pick" data-k="${k}" aria-pressed="${on}">` +
             `<span class="n">${esc(c.name)}${c.mine ? ` <span class="bnd-own">${esc(num(c.mine))}×</span>` : ""}</span>` +
             `<span class="m">${esc(String(c.set).toUpperCase())} #${esc(c.number)}${c.set_name ? " · " + esc(c.set_name) : ""}</span></button>`;
    }).join("") + `</div>` +
      `<div class="bnd-addkeys"><button type="button" class="key" data-act="addall">${esc(t("bnd_addall"))}</button>` +
      `<button type="button" class="key" data-act="addcancel">${esc(tr("Cancel"))}</button>` +
      `<button type="button" class="key on" data-act="addpicked"${add.picked.size ? "" : " disabled"}>${esc(tr("Add selected"))}</button></div>`;
  } else if (add.q.trim()) h += `<p class="bnd-note">${esc(t("bnd_nores"))}</p><div class="bnd-addkeys"><button type="button" class="key" data-act="addcancel">${esc(tr("Cancel"))}</button></div>`;
  else h += `<div class="bnd-addkeys"><button type="button" class="key" data-act="addcancel">${esc(tr("Cancel"))}</button></div>`;
  return h + `</section>`;
}

function barHtml() {
  if (sel < 0) return "";
  const full = !!(b.slots || [])[sel];
  // the desktop drags onto a pocket (swap) or between two (insert, the rest moves on) – the phone: this switch
  return `<div class="bnd-bar"><div class="seg bnd-mode" role="group">` +
    `<button type="button" data-act="mode-swap" class="${ins ? "" : "on"}" aria-pressed="${!ins}">${esc(t("bnd_m_swap"))}</button>` +
    `<button type="button" data-act="mode-ins" class="${ins ? "on" : ""}" aria-pressed="${ins}">${esc(t("bnd_m_ins"))}</button></div>` +
    `<p>${esc(t(ins ? "bnd_ins" : "bnd_swap"))}</p><div class="bnd-keys">` +
    (full ? `<button type="button" class="key" data-act="out">${esc(t("bnd_out"))}</button>` : "") +
    `<button type="button" class="key" data-act="gap">${esc(t("bnd_gap"))}</button>` +
    `<button type="button" class="key on" data-act="done">${esc(tr("Done"))}</button></div></div>`;
}

// ---------- the pages: which one is in view ----------
function scrollToPage(pg, smooth = true) {
  const strip = root?.querySelector(".bnd-pages");
  if (!strip) return;
  const calm = document.documentElement.classList.contains("calm");
  strip.scrollTo({ left: pg * strip.clientWidth, behavior: smooth && !calm ? "smooth" : "auto" });
}
function onPagesScroll(e) {
  const strip = e.currentTarget, pg = Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth));
  if (pg === page) return;
  page = pg;
  root.querySelector("#bnd-line").textContent = lineText();
  root.querySelectorAll(".bnd-dots span").forEach((d, k) => d.classList.toggle("on", k === page));
}

// ---------- taps ----------
function wire() {
  const strip = root.querySelector(".bnd-pages");
  strip.addEventListener("scroll", onPagesScroll, { passive: true });
  // hold = choose a pocket (no browser menu, no text selection: CSS + contextmenu)
  let timer = 0, start = null, held = false;
  strip.addEventListener("contextmenu", e => e.preventDefault());
  strip.addEventListener("pointerdown", e => {
    const pk = e.target.closest(".pk");
    if (!pk || !editing) return;   // the view: holding does nothing
    held = false; start = [e.clientX, e.clientY];
    clearTimeout(timer);
    timer = setTimeout(() => { held = true; hold(+pk.dataset.i); }, HOLD_MS);
  });
  const cancel = e => { if (start && e && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 10) return; clearTimeout(timer); start = null; };
  strip.addEventListener("pointermove", cancel, { passive: true });
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) strip.addEventListener(ev, () => { clearTimeout(timer); start = null; });
  strip.addEventListener("click", e => {
    const pk = e.target.closest(".pk");
    if (!pk) return;
    if (held) { held = false; return; }   // the long press already did its thing
    tapPocket(+pk.dataset.i);
  });
  root.querySelector(".bnd").addEventListener("click", onTap);
  root.querySelector(".bnd-bar")?.addEventListener("click", onTap);
  root.querySelector('[data-role="find"]').addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); find(e.target.value); } });
  const q = root.querySelector('[data-role="addq"]');
  q?.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); search(q.value); } });
  const nm = root.querySelector('[data-role="name"]');
  nm?.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); rename(nm.value); } });
}

function hold(i) {
  sel = i; hl = -1; add = null;
  navigator.vibrate?.(12);
  draw();
}
async function tapPocket(i) {
  const s = (b.slots || [])[i];
  if (!editing) {   // the view (qbinder.click with a viewed binder): a card is only marked, an empty pocket does nothing
    if (!s) return;
    hl = hl === i ? -1 : i;
    return draw();
  }
  if (sel >= 0) {   // holding one: a tap on another swaps them, on itself lets go
    if (i !== sel && ins) { B.moveTo(b, sel, i); hl = i > sel ? i - 1 : i; await save(); }   // qbinder.insertSlot's hl
    else if (i !== sel) { B.move(b, sel, i); hl = i; await save(); }
    sel = -1;
    return draw();
  }
  if (s) return ctx.nav.go("#/card/" + encodeURIComponent(s.sid + "_0"));
  add = { at: i, q: "", res: [], picked: new Set() };
  hl = i;
  draw();
  const q = root.querySelector('[data-role="addq"]');
  q?.focus({ preventScroll: true });
  root.querySelector("#bnd-add")?.scrollIntoView({ block: "nearest" });
}

async function onTap(e) {
  const btn = e.target.closest("button[data-act]");
  if (!btn || btn.disabled) return;
  switch (btn.dataset.act) {
    case "manage": manage = manage ? null : "menu"; return draw();
    case "edit": return edit();
    case "rename": manage = "rename"; draw(); root.querySelector('[data-role="name"]')?.focus(); return;
    case "name-ok": return rename(root.querySelector('[data-role="name"]').value);
    case "delete": return remove();
    case "share": return share();
    case "wish": {   // qbinder.missingToWishlist: exactly these prints onto the wish list – Undo takes them off again
      const miss = B.missing(b, bc.owned);
      if (!miss.length) return;
      const snap = await LO.snapshot(ctx.store);
      const n = await LO.missingToWish(ctx.store, miss);
      manage = null; draw();
      ctx.ui.toast(t("bnd_wished", { n: num(n) }), { label: tr("Undo"), run: async () => { await LO.restore(ctx.store, snap); } });
      return;
    }
    case "out": {   // the pocket empty – Undo brings the card back
      const i = sel, was = b.slots[i];
      B.removeSlot(b, i); sel = -1; hl = -1;
      await save(); draw();
      ctx.ui.toast(t("bnd_taken"), { label: tr("Undo"), run: async () => { await load(); if (b) { B.setSlot(b, i, was); hl = i; await save(); draw(); } } });
      return;
    }
    case "gap": B.insertGap(b, sel); hl = sel; sel = -1; await save(); return draw();
    case "mode-swap": ins = false; return draw();
    case "mode-ins": ins = true; return draw();
    case "done": sel = -1; return draw();
    case "pick": { const k = +btn.dataset.k; if (add.picked.has(k)) add.picked.delete(k); else add.picked.add(k); return draw(); }
    case "addall": return addCards(add.res);
    case "addpicked": return addCards(add.res.filter((_, k) => add.picked.has(k)));
    case "addcancel": add = null; hl = -1; return draw();
  }
}

// ---------- search, add, find ----------
const numKey = n => { const m = String(n).match(/^(\d+)(.*)$/); return m ? [Number(m[1]), m[2]] : [Infinity, String(n)]; };
function search(text) {
  add.q = text;
  add.picked = new Set();
  // W2: MY prints first (my copies of that name, one row per print, "n×" – also without the card pack), then
  // carddb.search(t, limit=120, no_tokens): the pack's English prints for the name, oldest set first (add_dialog's order)
  const q = text.trim().toLowerCase();
  const ownRows = B.ownPrints(bc.items, q);
  const have = new Set(ownRows.map(r => scryfallId(r.id || "")));
  let pack = [];
  try {
    pack = q ? ctx.cards.find(text, { limit: 120 }).filter(c => !/token/i.test(c.type_line || "") && !have.has(scryfallId(c.id)))
      .sort((x, y) => String(x.released || "").localeCompare(String(y.released || "")) || String(x.set).localeCompare(String(y.set)) ||
                      (numKey(x.number)[0] - numKey(y.number)[0]) || numKey(x.number)[1].localeCompare(numKey(y.number)[1])) : [];
  } catch (e) { pack = []; }   // no card pack yet: my collection only
  add.mineN = ownRows.length;
  add.res = ownRows.concat(pack);
  draw();
  root.querySelector('[data-role="addq"]')?.focus({ preventScroll: true });
  root.querySelector(".bnd-res, .bnd-add .bnd-note")?.scrollIntoView({ block: "nearest" });   // the results above the Scan key
}
async function addCards(cards) {
  if (!cards.length) return;
  const slots = cards.map(c => B.slotOf({ id: scryfallId(c.id), set: c.set, number: c.number, name: c.name }));
  B.addCards(b, slots, add.at);
  hl = add.at;
  add = null;
  await save();
  draw();
}
function find(text) {
  const q = String(text || "").trim().toLowerCase();
  if (!q) { hl = -1; return draw(); }
  const hits = (b.slots || []).map((s, i) => [s, i]).filter(([s]) => s && ((s.name || "").toLowerCase().includes(q) || q === `${s.set} ${s.number}`)).map(x => x[1]);
  if (!hits.length) { hl = -1; draw(); return ctx.ui.toast(tr("Not in this binder")); }
  hl = hits.find(i => i > hl) ?? hits[0];
  page = Math.floor(hl / B.perPage(b));
  draw();
  root.querySelector('[data-role="find"]').value = text;
  scrollToPage(page);
}

// "Edit" (qbinder.edit): the open game's binder goes straight into the editor; another game's switches first
async function edit() {
  if (!game) { editing = true; manage = null; hl = -1; return draw(); }
  pendingEdit = bid;
  if (await switchGame(game)) { location.hash = "#/binder/" + encodeURIComponent(bid); return; }
  pendingEdit = null;
  ctx.ui.toast(tr("Can't switch right now – wait for the running tasks first."));
}

// ⋯ "Post for friends" (qbinder.share): shared from now on, encrypted, keeps itself up to date – only with the
// exchange on and friends (sharing.setItem checks it; else the desktop's hint). Taken back on Orbit → "Shared with friends"
async function share() {
  if (fr || game || !b) return;
  const [SH, R, Games, RL] = await Promise.all([import("../logic/sharing.js"), import("../logic/relay.js"), import("../gamedata.js"),
                                                import("./relay-ui.js")]);
  RL.init(ctx);
  let net = null;
  try { net = R.relayClient(); } catch (e) { /* no mailbox in this version */ }
  const storeOf = await RL.storesOf(ctx);
  const c = { G: ctx.store.global, net, storeOf, game: ctx.game.key, games: storeOf.games(), tr, t: ctx.t, _games: Games };
  manage = null;
  if (!(await SH.enabled(c)) || !(await SH.setItem(c, "binder", b.id, ctx.game.key, true))) {
    draw();
    return ctx.ui.toast(tr("To share, first turn on the exchange in your profile and add friends."));
  }
  await load();
  draw();   // "Post for friends" now bright: shared
}

async function rename(name) {
  const x = String(name || "").trim().slice(0, 60);
  if (x) { b.name = x; await save(); }
  manage = null;
  draw();
}
async function remove() {
  const keep = JSON.parse(JSON.stringify(b)), at = bs.list().findIndex(x => x.id === b.id);
  bs.remove(b.id);
  await bs.save();
  ctx.nav.replace("#/profile");
  ctx.ui.toast(t("bnd_deleted"), { label: tr("Undo"), run: async () => {
    const again = await B.Binders.load(ctx.store);
    again.list().splice(Math.min(at, again.list().length), 0, keep);
    again.dirty = true;
    await again.save();
    location.hash = "#/binder/" + encodeURIComponent(keep.id);
  } });
}
