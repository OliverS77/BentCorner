// Bent°Corner Web – Orbit, one friend's page (F1 round 2, ports 02.11.2026; desktop tradeview FRIEND_TABS without
// "Trade" – the offer comes with part 3). Read-only, never mixed with your own collection.
//   Trade       what you get / give, the balance, "Book directly …" (pages/trade-swap.js, T1) – the first tab, as on the desktop
//   Has         the cards they sent (d.cards) – chips ★ on my wishlist · I'm missing | I have it too · Foil (fill_has)
//   Wants       their wishes (d.wants) – chips I have | I don't have it · in my lists (fill_wants)
//   <name>'s library   d.library, only when they sent it (fill_flib, the chips of Has)
//   Profile     name, where it came from (a file), what it holds   ·   Note   your note (settings "friend_notes")
// The rows find their card in the card pack like an import does (logic/importresolve.js, set + number, else the name);
// a tap opens the card's quick actions under its row (ForeignFriend.qml's panel: "To your list" with your wishlists and
// own lists, "Add to the trade – you get it", the card page) – the grid below slides down, nothing jumps. Chips: tradelib.Browser (all on must match, I'm missing / I have it too exclude each other).
import { t, tr, esc, getLang } from "../i18n.js";
import { Browser } from "../logic/tradelib.js";
import { resolve } from "../logic/importresolve.js";
import * as F from "../logic/friends.js";
import { backThumb } from "../logic/backs.js";
import { initSwap, resetSwap, recountSwap, swapHtml, wireSwap, addGet } from "./trade-swap.js";
import * as LO from "../logic/listops.js";
import { Trade } from "../logic/trade.js";
import { addTexts } from "../i18n.js";
import dsTexts from "../i18n/deckshare.js";

addTexts(dsTexts);

let ctx = null, tab = "trade";
let qa = -1, qaNew = false;   // the card whose quick actions are open (index in the shown rows), just opened (slides in)
let shown = [];               // the rows on screen (for the quick actions)
let fgame = null;            // a friend only in another game (ForeignFriend.qml): their game – no pack, no chips, NoImage
const chips = new Map();   // tab -> Set of the chips on (kept while you switch tabs, like the desktop's filters)

export function initFriend(c) { ctx = c; initSwap(c); }
export const setTab = k => { tab = k; qa = -1; };
export const resetFriend = () => { tab = "trade"; qa = -1; chips.clear(); resetSwap(); };

const tabs = d => [["trade", t("fr_tab_trade")], ["has", t("fr_tab_has")], ["wants", t("fr_tab_wants")],
  ...(Array.isArray(d.library) ? [["library", t("fr_tab_library", { name: d.name || "?" })]] : []),
  ["profile", t("fr_tab_profile")], ["note", t("fr_tab_note")]];

// a friend's card row [set, number, lang, foil, count, name, …] -> {name, set, number, lang, foil, count, id, img}
function rowsOf(list, cards) {
  return (list || []).map(r => {
    const hit = cards?.pack ? resolve([r], cards).ok[0]?.card : null;
    return { raw: r, name: r[5] || hit?.name || "?", set: String(r[0] || "").toUpperCase(), number: String(r[1] || ""), lang: r[2] || "en",
             foil: !!r[3], count: Math.max(1, parseInt(r[4], 10) || 1), id: hit?.id || "", img: hit ? ctx.cards.image(hit, "small") : "" };
  });
}

// the friend's binders (qtrade_friends.friendProfile, W2 library 14.11.2026): what they posted for me via the mailbox,
// from all games – a tap opens it to look at (pages/binder.js, #/binder/friend/<code>/<game>/<slot>). Only the
// stored keys are read here; the binder itself is fetched when it opens. An expired post stays, dimmed.
const NICK = { mtg: "Magic", pokemon: "Pokémon", yugioh: "Yu-Gi-Oh!", lorcana: "Lorcana" };   // games.NICK
async function friendBinders(d) {
  let f = null;
  try {
    const R = await import("../logic/relay.js");
    f = (await R.friends({ G: ctx.store.global })).find(x => x.pid && x.pid === d.id) || null;
  } catch (e) { f = null; }   // no mailbox in this version
  if (!f) return `<p class="why tr-fbline">${esc(tr("Doesn't share a profile via the server – only the trade file."))}</p>`;
  return sharedHtml(f);
}
const binderRows = f => {
  const cur = ctx.game.key;
  return Object.entries(f.boards || {}).map(([k, b]) => { const [game, slot] = k.split("/"); return { game, slot, b }; })
    .filter(x => x.slot?.startsWith("binder-"))
    .sort((x, y) => (x.game !== cur) - (y.game !== cur) || String(x.b.title || "").localeCompare(String(y.b.title || "")));
};
// what a mailbox friend shares with me besides lists (deck sharing 04.12.2026, lead: PC = web – DECKS always where the
// friend's BINDERS stand): „Shared with you – from all games“, BINDERS (when there are any), DECKS
async function sharedHtml(f) {
  const now = Date.now() / 1000, rows = binderRows(f);
  return `<p class="why tr-fbline">${esc(t("ds_from_all"))}</p>` + (rows.length ? `<p class="ds-fhead">${esc(t("ds_binders_head"))}</p><div class="tr-fbinders">` +
    rows.map(({ game, slot, b }) => `<a class="tr-fbinder${(b.until || 0) < now ? " old" : ""}" href="#/binder/friend/${encodeURIComponent(f.code)}/` +
      `${encodeURIComponent(game)}/${encodeURIComponent(slot)}"><span>${esc(b.title || tr("Binders"))}</span><small>${esc(NICK[game] || game)}</small></a>`).join("") +
    `</div>` : "") + await friendDecksHtml(f);
}

// a mailbox friend without lists here (pages/trade-friends.js bareLine – no profile page): their binders and decks
// right under the name, the same section – only when they share one of them
export async function bareSharedHtml(code) {
  const [R, DF, RL] = await Promise.all([import("../logic/relay.js"), import("../logic/deckfriends.js"), import("./relay-ui.js")]);
  const f = (await R.friends({ G: ctx.store.global }).catch(() => [])).find(x => x.code === code);
  if (!f) return "";
  const storeOf = await RL.storesOf(ctx);
  const decks = (await DF.allFriendDecks(storeOf, storeOf.games())).some(x => x.code === code);
  return decks || binderRows(f).length ? sharedHtml(f) : "";
}
// the decks the friend shares with me (the copy here, logic/deckfriends.js): a row „Name“ · „Game · Format · n cards“ –
// a tap opens it to look at (pages/decks.js #/decks/friend/…); another game's: „Switch to … to open it“
async function friendDecksHtml(f) {
  const DF = await import("../logic/deckfriends.js"), RL = await import("./relay-ui.js");
  const storeOf = await RL.storesOf(ctx), cur = ctx.game.key;
  const all = (await DF.allFriendDecks(storeOf, storeOf.games())).filter(x => x.code === f.code)
    .sort((x, y) => (x.game !== cur) - (y.game !== cur));
  const rows = all.flatMap(x => x.decks.map(d => ({ game: x.game, d })));
  const [{ deckGame }, { trw }] = await Promise.all([import("../logic/deckgames.js"), import("./deckinfo.js")]);
  const fmt = (g, k) => (k ? trw(deckGame(g).formatName(k), getLang(), g) : "");
  let h = `<p class="ds-fhead">${esc(t("ds_decks_head"))}</p>`;
  if (!rows.length) return h + `<p class="why">${esc(t("ds_none"))}</p>`;
  return h + `<div class="tr-fbinders">` + rows.map(({ game, d }) => {
    const sub = [NICK[game] || game, fmt(game, d.format), t("ds_cards", { n: DF.cardCount(d) })].filter(Boolean).join(" · ");
    return game === cur
      ? `<a class="tr-fbinder ds-frow" href="#/decks/friend/${encodeURIComponent(f.code)}/${encodeURIComponent(game)}/${encodeURIComponent(d.id)}"><span>${esc(d.name)}</span><small>${esc(sub)}</small></a>`
      : `<div class="tr-fbinder ds-frow old" title="${esc(t("ds_switch_game", { game: NICK[game] || game }))}"><span>${esc(d.name)}</span><small>${esc(t("ds_switch_game", { game: NICK[game] || game }))}</small></div>`;
  }).join("") + `</div>`;
}

export async function friendViewHtml(d, tr0, items, opts = {}) {
  fgame = opts.foreign || null;
  const keys = tabs(d).map(x => x[0]);
  if (!keys.includes(tab)) tab = "trade";
  let h = `<button type="button" class="key tr-mine" data-f="mine">${esc(t("fr_mine"))}</button>` +
    `<div class="tr-tabs" role="tablist">${tabs(d).map(([k, s]) =>
      `<button type="button" role="tab" data-tab="${k}" class="${k === tab ? "on" : ""}" aria-selected="${k === tab}">${esc(s)}</button>`).join("")}</div>`;
  if (tab === "trade" && fgame) {   // no shared game: "Trading works in a game you both share" – cards added by hand still go in
    const trC = await Trade.load(ctx.store, { items });
    return h + `<p class="why tr-fhint2">${esc(tr("Trading works in a game you both share. Cards from Has or Library still go into the trade (mixed ticket)."))}</p>` +
      await swapHtml({ id: d.id, name: d.name, back: d.back, cards: [], wants: [] }, trC, items);
  }
  if (tab === "trade") return h + await swapHtml(d, tr0, items);
  if (tab === "profile") {
    const when = d.imported ? new Date(d.imported * 1000).toLocaleDateString(getLang()) : "–";
    const n = (d.cards || []).reduce((s, c) => s + (parseInt(c[4], 10) || 1), 0);
    return h + `<div class="tr-prof"><span class="tr-ava tr-back big" aria-hidden="true">${backThumb(d.back, 64)}</span>` +
      // a mailbox friend: no „From a file · imported …“ (that is the last fetch, not a file – PC qtrade_friends.friendProfile, lead 05.12.)
      `<div><b>${esc(d.name || "?")}</b>${d.source === "relay" ? "" : `<small>${esc(t("fr_from_file", { date: when }))}</small>`}` +
      `<small>${esc(t("fr_sent", { n: n.toLocaleString(getLang()), w: (d.wants || []).length.toLocaleString(getLang()) }))}</small></div></div>` +
      await friendBinders(d);
  }
  if (tab === "note") {
    const note = F.note(await ctx.store.global.get(F.COLL, "friend_notes").catch(() => null), d.id);
    return h + `<textarea class="search tr-notetext" rows="5" maxlength="${F.NOTE_MAX}">${esc(note)}</textarea>`;
  }
  // card tabs
  const owned = new Map();
  for (const it of items) owned.set(it.name, (owned.get(it.name) || 0) + (it.count ?? 1));
  const cards = fgame ? null : ctx.cards.raw?.() || null;   // another game: its pack isn't open
  const b = new Browser({}, tab);
  if (tab === "wants") {
    const myHave = new Set(tr0.haveItems(items).map(([it]) => it.name));
    b.setRows(rowsOf((d.wants || []).map(w => [w[2] || "", w[3] || "", "en", 0, w[1], w[0]]), cards));
    b.setFilters([["have", t("fr_c_have"), r => !!owned.get(r.name)], ["missing", t("fr_c_nothave"), r => !owned.get(r.name)],
                  ["list", t("fr_c_lists"), r => myHave.has(r.name)]], [["have", "missing"]]);
  } else {
    const wishes = new Set(tr0.wishes().map(w => w.name));
    b.setRows(rowsOf(tab === "library" ? d.library : d.cards, cards));
    b.setFilters([["wish", t("fr_c_wish"), r => wishes.has(r.name)], ["missing", t("fr_c_missing"), r => !owned.get(r.name)],
                  ["have", t("fr_c_too"), r => !!owned.get(r.name)], ["foil", t("fr_c_foil"), r => r.foil]], [["missing", "have"]]);
  }
  if (fgame) b.setFilters([], []);   // the chips compare with this game's collection – not for another game
  for (const k of chips.get(tab) || []) if (!fgame) b.chip(k, true);
  const rows = b.shownRows();
  const rk = r => r && [r.name, r.set, r.number, r.lang, r.foil].join("|");
  if (qa >= 0 && rk(shown[qa]) !== rk(rows[qa])) qa = -1;   // other chips / another card there now: the panel closes
  shown = rows;
  const n = rows.reduce((s, r) => s + r.count, 0);
  h += `<div class="tr-chips">${b.filters.map(([k, s]) =>
    `<button type="button" class="pill sm${b.active.has(k) ? " on" : ""}" data-chip="${k}" aria-pressed="${b.active.has(k)}">${esc(s)}</button>`).join("")}</div>` +
    `<p class="tr-count">${esc(t("fr_count", { n: n.toLocaleString(getLang()) }))}</p>`;
  if (!rows.length) return h + `<p class="why">${esc(b.allRows.length ? t("fr_nothing_found") : t("fr_empty"))}</p>`;
  const panel = qa >= 0 ? qaHtml(rows[qa], tr0) : "";
  return h + `<div class="tr-cards${qa >= 0 ? " qa" : ""}">${rows.map((r, i) =>
    `<button type="button" class="tr-card${i === qa ? " on" : ""}" ${r.id || fgame ? `data-qa="${i}" aria-expanded="${i === qa}"` : "disabled"}>` +
    `<span class="thumb tr-cimg" data-img="${esc(r.img)}"></span>` +
    `<b>${esc(r.name)}</b><small>${esc([`${r.count}×`, [r.set, r.number && "#" + r.number].filter(Boolean).join(" "), r.lang.toUpperCase(), r.foil ? "✦" : ""].filter(Boolean).join(" · "))}</small></button>` +
    (i === qa ? panel : "")).join("")}</div>`;
}

// ForeignFriend's card panel: your wishlists and own lists (desktop listsOf: kinds wish + custom), the trade (not for
// their wishes – foreignToTrade), the card page. A full grid row right after the card's row (grid-auto-flow: dense).
function qaHtml(r, tr0) {
  const lists = [...tr0.lists("wish"), ...tr0.lists("custom")];   // another game: that game's lists (qtrade_lists.listsOf)
  let h = `<div class="tr-qa${qaNew ? " new" : ""}" role="region" aria-label="${esc(r.name)}"><div>` +
    `<small>${esc(tr("To your list") + (fgame ? ` (${F.SHORT[fgame] || fgame.toUpperCase()})` : ""))}</small><div class="tr-chips">${lists.map(x =>
      `<button type="button" class="pill sm" data-qa-list="${esc(x.id)}">+ ${esc(LO.shownName(x, tr))}</button>`).join("")}</div>` +
    `<div class="tr-fkeys">` + (tab !== "wants" ? `<button type="button" class="key" data-qa-trade>${esc(tr("Add to the trade – you get it"))}</button>` : "") +
    (r.id ? `<button type="button" class="key" data-qa-card>${esc(t("fr_qa_card"))}</button>` : "") + `</div></div></div>`;
  qaNew = false;
  return h;
}

export function wireFriendView(root, redraw, back, friend = async () => null) {
  if (tab === "trade") wireSwap(root, redraw, friend);
  root.querySelector('[data-f="mine"]')?.addEventListener("click", back);
  for (const b of root.querySelectorAll("[data-tab]")) b.addEventListener("click", () => { if (b.dataset.tab !== tab) { tab = b.dataset.tab; redraw(); } });
  for (const b of root.querySelectorAll("[data-chip]")) b.addEventListener("click", () => {
    const on = new Set(chips.get(tab) || []), k = b.dataset.chip;
    if (on.has(k)) on.delete(k);
    else { on.add(k); for (const [a, z] of [["missing", "have"], ["have", "missing"]]) if (k === a) on.delete(z); }
    chips.set(tab, on); redraw();
  });
  for (const el of root.querySelectorAll(".tr-cimg")) ctx.ui.thumb(el, el.dataset.img || "");
  for (const b of root.querySelectorAll("[data-qa]")) b.addEventListener("click", () => {
    const i = +b.dataset.qa; qaNew = qa !== i; qa = qa === i ? -1 : i; redraw();
  });
  const r = qa >= 0 ? shown[qa] : null;
  root.querySelector("[data-qa-card]")?.addEventListener("click", () => ctx.nav.go("#/card/" + encodeURIComponent(r.id)));
  for (const b of root.querySelectorAll("[data-qa-list]")) b.addEventListener("click", async () => {   // foreignToList
    if (fgame) {   // a list of THAT game, without switching (trade.add_wish_in): name, set and number from their file
      const trH = await Trade.load(ctx.store.forGame(fgame), { items: [] });
      trH.addWish(r.name, 1, r.set ? r.set.toLowerCase() : null, r.number || null, "", b.dataset.qaList);
      await trH.save();
      ctx.ui.toast(t("fr_qa_listed", { name: r.name, list: b.textContent.replace(/^\+\s*/, "") }));
      return;
    }
    const card = ctx.cards.get(r.id);
    if (!card) return;
    await LO.wish(ctx.store, card, { listId: b.dataset.qaList });
    recountSwap();
    ctx.ui.toast(t("fr_qa_listed", { name: r.name, list: b.textContent.replace(/^\+\s*/, "") }));
  });
  root.querySelector("[data-qa-trade]")?.addEventListener("click", async () => {   // foreignToTrade: into "You get", the Trade tab
    const d = await friend();
    if (!d) return;
    addGet(d.id, fgame ? [...r.raw.slice(0, 6), fgame] : r.raw);   // another game: the card keeps its game (add_other)
    tab = "trade"; qa = -1;
    ctx.ui.toast(t("fr_qa_traded", { name: r.name }));
    redraw();
  });
  const note = root.querySelector(".tr-notetext");
  note?.addEventListener("change", async () => {   // like the desktop's note field: kept when you leave it
    const fid = root.querySelector(".tr-fr.on")?.dataset.fid;
    if (fid) await ctx.store.global.put(F.COLL, F.withNote(await ctx.store.global.get(F.COLL, "friend_notes").catch(() => null), fid, note.value));
  });
}
