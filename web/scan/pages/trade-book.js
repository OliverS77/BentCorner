// Bent°Corner Web – booking a closing ticket (tradeview.book_ticket), shared by "Book directly …" (trade-swap.js) and a
// ticket read in from a friend (trade-ticket.js). Inline (no pop-up): what you get / give with prices (none in Core),
// money on top, what's no longer in the collection, the two switches, Cancel / Book trade. Booking: bookings.bookTrade
// (your copies out, a log "Trade with …" in) + trade.afterTrade + an offer with this trade ID becomes "accepted".
// Mixed-game tickets (Mehrspiel f): this game's part is booked now, every other game's part waits and is booked the next
// time that game opens (bookings.bookMixed / applyPending – the web never opens a second pack); the confirmation lists them.
import { t, tr, esc, money as fmt } from "../i18n.js";
import { Collection } from "../logic/collection.js";
import * as bookings from "../logic/bookings.js";
import * as ticket from "../logic/ticket.js";
import * as offers from "../logic/offers.js";
import * as orbit from "../logic/orbit.js";
import * as F from "../logic/friends.js";
import { Trade, samePrint } from "../logic/trade.js";
import { resolve } from "../logic/importresolve.js";
import { moneyText } from "../logic/tradelib.js";
import * as Games from "../gamedata.js";

let ctx = null;
export function initBook(c) { ctx = c; }
const eur = v => (v == null ? "–" : fmt(v, "EUR"));
const NICK = { mtg: "Magic", pokemon: "Pokémon", yugioh: "Yu-Gi-Oh!", lorcana: "Lorcana" };   // games.NICK

// my profile (userprofile.ensure: made once)
export async function me() {
  let p = F.profile(await ctx.store.global.get(F.COLL, "profile").catch(() => null));
  if (!p) { const r = F.withName(null, ""); await ctx.store.global.put(F.COLL, r); p = F.profile(r); }
  return p;
}
export const pricesNow = async () => orbit.pricesOn(await ctx.store.global.get("settings", "orbit").catch(() => null));

// the card data loads on first use (gamedata.js) – what shows prices here needs it: asked once per owner (the trade, the
// dialog), then drawn again; the day's prices come after it ("bc-prices")
const asked = new WeakSet();
export function needPack(owner, redraw) {
  if (asked.has(owner) || ctx.cards.raw?.()?.pack) return;
  asked.add(owner);
  Promise.resolve(ctx.cards.ready).then(() => { if (ctx.cards.raw?.()?.pack) redraw(); }, () => { /* offline: „–“ stays */ });
}

// booking and sharing wait for this game's card data (said in a note) – after a failed load a tap loads it again.
// -> is it there, and still the same game's?
export async function packReady() {
  const game = ctx.game.key, there = () => !!ctx.cards.raw?.()?.pack;
  if (there()) return true;
  ctx.ui.toast(t("pack_loading"));
  await Promise.resolve(ctx.cards.ready).catch(() => null);
  if (!there() && ctx.game.key === game) await Games.packLoad().catch(() => null);
  return there() && ctx.game.key === game;
}

// carddb.by_prints for this game's pack: (set lowercase, number) -> card with today's price, or null
export function cardsDb() {
  const raw = ctx.cards.raw?.();
  return (s, n) => {
    const k = raw?.pack ? resolve([[s, n, "en", 0, 1, ""]], raw).ok[0]?.card : null;
    return k ? ctx.cards.get(k.id) || k : null;
  };
}

// a side's sum – null („–“) while the day's prices aren't there and a card has none, and when no card of the side has
// a price (as logic/tradeswap.js balance)
function sumOf(cards, db) {
  const [sum, unknown] = bookings.pricesOf(cards, db);
  return unknown && (!ctx.prices?.day || unknown === cards.length) ? null : sum;
}

// a closing ticket -> what the confirmation needs. c: {t, prefer, have, wish}; null when it isn't mine
export async function plan(c) {
  const my = await me();
  const sd = ticket.side(c.t, my.id);
  if (!sd) return null;
  const game = ctx.game.key, here = x => ticket.cardGame(x, c.t) === game;
  const db = cardsDb();
  const named = cards => cards.map(x => {   // pixel code without card names: from the card data (this game's only)
    const g = ticket.cardGame(x, c.t);
    x = [...x]; while (x.length < 6) x.push("");
    if (!x[5]) x[5] = (g === game ? db(String(x[0]).toLowerCase(), String(x[1]))?.name : "") || `${String(x[0]).toUpperCase()} #${x[1]}`;
    return [...x.slice(0, 6), ...(g !== game ? [g] : [])];
  });
  const [allGive, allGet, partner] = [named(sd[0]), named(sd[1]), sd[2]];
  const give = allGive.filter(here), get = allGet.filter(here);
  const other = bookings.parts(allGive, allGet, c.t, game).other;
  const coll = await Collection.load(ctx.store);
  const [, short] = bookings.plan(coll, give, c.prefer || null);
  const prices = await pricesNow();
  return { give, get, allGive, allGet, other, partner, short, prices, money: ticket.moneyFromMe(c.t, my.id),
           gs: prices ? sumOf(get, db) : null, vs: prices ? sumOf(give, db) : null };
}

// the same print once with its count ("2× Counterspell" – trade.samePrint) – the ticket keeps one line per copy
const lines = all => {
  const cards = samePrint(all);
  return (cards.slice(0, 12).map(x => `${x[4]}× ${x[5]}  ·  ${String(x[0]).toUpperCase()} #${x[1]}${x[3] ? "  ·  Foil" : ""}`)
    .concat(cards.length > 12 ? [t("sw_more", { n: cards.length - 12 })] : []).join("\n")) || tr("nothing");
};

export async function bookingHtml(c) {
  const p = await plan(c);
  if (!p) return "";
  const head = (key, v) => (p.prices ? t(key, { v: eur(v) }) : tr(key === "sw_get_h" ? "You get" : "You give") + ":");
  let info = `${head("sw_get_h", p.gs)}\n${lines(p.get)}\n\n${head("sw_give_h", p.vs)}\n${lines(p.give)}`;
  if (p.prices && Math.abs(p.money) >= 0.01) info += "\n\n" + (p.money > 0 ? t("sw_pay_top", { v: eur(p.money) }) : t("sw_get_top", { v: eur(-p.money) }));
  else if (Math.abs(p.money) >= 0.01) {   // Core: the entered amount is part of the deal – as a proposal, no sums (lead/legal 06.11.)
    const mt = moneyText(c.t, (await me()).id);
    if (mt) info += "\n\n" + t(...mt) + "\n" + t("tw_pay_note");
  }
  const others = Object.entries(p.other);
  // a mixed trade (tradeview.book_ticket): this game's block under its name, left out when it has no cards
  if (others.length) info = p.give.length || p.get.length ? `${NICK[ctx.game.key] || ctx.game.name}\n${info}` : "";
  for (const [g, part] of others)   // the other games' parts: one block per game (no prices – their pack isn't open)
    info += `${info ? "\n\n" : ""}${NICK[g] || g}\n${tr("You get")}:\n${lines(part.get)}\n\n${tr("You give")}:\n${lines(part.give)}`;
  if (Object.keys(p.other).length)
    info += "\n\n" + tr("Will be booked the next time you open: ") + Object.keys(p.other).map(g => Games.game(g)?.name || g).join(", ");
  if (p.short.length) info += "\n\n" + tr("Not (or no longer) in your collection – skipped:") + "\n" + lines(p.short);
  const sw = (k, s) => `<button type="button" class="pill${c[k] ? " on" : ""}" data-bk-opt="${k}" aria-pressed="${!!c[k]}">${esc(s)}</button>`;
  return `<div class="tr-ask"><b class="tr-cttl">${esc(t("sw_title", { name: p.partner[1] || "?", n: ticket.label(c.t) }))}</b>` +
    `<p class="tr-info">${esc(info)}</p>` +
    `<div class="tr-opts">${sw("have", tr("Remove given cards from my trade lists"))}${sw("wish", tr("Remove received cards from my wishlists"))}</div>` +
    `<div class="tr-fkeys"><button type="button" class="key" data-bk-act="cancel">${esc(tr("Cancel"))}</button>` +
    `<button type="button" class="key on" data-bk-act="ok">${esc(tr("Book trade"))}</button></div></div>`;
}

// the switches and the two keys; done(booking | null) afterwards. open(): this confirmation is still the one shown – cancelled
// or changed while the card data loads, it books nothing any more
export function wireBooking(root, c, redraw, done, open = () => true) {
  needPack(c, redraw);
  for (const b of root.querySelectorAll("[data-bk-opt]")) b.addEventListener("click", () => { c[b.dataset.bkOpt] = !c[b.dataset.bkOpt]; redraw(); });
  root.querySelector('[data-bk-act="cancel"]')?.addEventListener("click", () => { if (!c.writing) done(null); });
  root.querySelector('[data-bk-act="ok"]')?.addEventListener("click", async () => {
    if (c.busy) return;   // the card data may take a moment: a second tap books nothing twice – nor one after the booking
    c.busy = true;
    let b;
    try { b = await book(c, open); } finally { c.writing = false; if (!b) c.busy = false; }
    if (b !== undefined) done(b);
  });
}

// -> the booking, or a message when the ticket was booked before
export async function already(tk) {
  const old = await bookings.byTicket(ctx.store, tk.id);
  return old ? t("tk_redeemed", { n: ticket.label(tk), d: new Date(old.t * 1000).toLocaleDateString("de-DE") }) : "";   // the desktop's %d.%m.%Y
}

// -> the booking; null: not mine; undefined: nothing booked, the dialog stays – without this game's card data the
// received cards could not go into the library, while the given ones would already be gone
async function book(c, open) {
  const game = ctx.game.key, pack = await packReady();
  if (!open() || ctx.game.key !== game) return undefined;
  c.writing = true;
  return bookings.exclusive(() => write(c, pack));
}

// inside bookings.exclusive
async function write(c, pack) {
  const store = ctx.store;   // this game's, also when another one is opened while it writes (ctx.store follows the open game)
  const game = ctx.game.key;
  const old = await already(c.t);
  if (old) { ctx.ui.toast(old); return null; }   // booked meanwhile (another tab)
  // c.was: the offer's status when this confirmation opened. Every tab makes its own closing ticket, so the ticket ID
  // can't tell – an offer that was booked, declined or withdrawn meanwhile is not booked here
  const now = c.was ? (await offers.get(store.global, c.t.x))?.status : null;
  if (now && now !== c.was) { ctx.ui.toast(t("of_" + now)); return null; }
  const p = await plan(c);
  if (!p) return null;
  if (ctx.game.key !== game) return undefined;   // nothing written yet
  if (p.get.length && !pack) { ctx.ui.toast(t("load_failed")); return undefined; }
  const coll = await Collection.load(store);
  // this game's part now, the others wait in store.global (one undo step over both stores – logic/undo.js WATCH)
  const r = await bookings.bookMixed({ store: store, global: store.global, coll, t: c.t, give: p.allGive, get: p.allGet,
    partner: p.partner, game,
    opts: { prefer: c.prefer || null, cardsDb: cardsDb(), title: t("sw_log", { name: p.partner[1] || "?" }) } });
  if (r.unknown.length) {   // all or nothing: the dialog stays, nothing was written
    ctx.ui.toast(t("sw_unknown", { name: p.get.find(x => r.unknown.some(u => u[0] === x[0] && u[1] === x[1]))?.[5] || `${String(r.unknown[0][0]).toUpperCase()} #${r.unknown[0][1]}` }));
    return undefined;
  }
  const b = r.booking || { id: null, taken: [], waiting: r.waiting };
  if (r.booking) {
    const tr0 = await Trade.load(store, coll);
    tr0.afterTrade(coll, b.taken, p.get, c.have, c.wish);
    await tr0.save();
    await coll.save(store);
  }
  if (c.t.x && await offers.get(store.global, c.t.x)) await offers.setStatus(store.global, c.t.x, "accepted");
  ctx.ui.toast(t("sw_booked", { n: ticket.label(c.t) }) +
    (r.waiting.length ? " · " + tr("Will be booked the next time you open: ") + r.waiting.map(g => Games.game(g)?.name || g).join(", ") : ""));
  return b;
}
