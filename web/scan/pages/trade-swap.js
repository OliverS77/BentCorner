// Bent°Corner Web – the "Trade" tab with a friend (T1, ports 02.11.2026; desktop TradePage "Swap" + tradeview.fill_trade /
// update_trade_sum / book_offer / book_ticket). Phone: "You get | You give" as a segment instead of two columns; a tap on a
// card checks / unchecks it (bright = in the trade, dim = not – no ticks); the bottom line stays above the nav (thumb
// zone). "Book directly …" asks inline (no pop-up): the lists, the two switches, Cancel / Book trade – then
// bookings.bookTrade (your copies out, a log "Tausch mit …" in) + trade.afterTrade. Core: card counts only, by name,
// no money (lead 02.11.: no € anywhere in Core – the desktop follows). "Share as ticket …" (T2): the offer as a PNG
// (trade-ticket.js), then offers.recordSent; from an offer in "Trade offers" the same tab edits a counteroffer (sw.ctx).
import { t, tr, esc, money as fmt } from "../i18n.js";
import * as ticket from "../logic/ticket.js";
import * as offers from "../logic/offers.js";
import * as S from "../logic/tradeswap.js";
import { me, pricesNow, needPack, packReady, bookingHtml, wireBooking } from "./trade-book.js";
import { shareTicket } from "./trade-ticket.js";
import { Trade } from "../logic/trade.js";
import { resolve } from "../logic/importresolve.js";
import { cardsText } from "../lib-lists.js";
import * as F from "../logic/friends.js";

let ctx = null;
let sharing = false;   // the share key waits for the card data: one ticket, however often it is tapped
let sw = null;   // {fid, get, give, prices, side, money, cash (field open), confirm: {t, prefer, have, wish} | null, ctx}
let editCtx = null;   // an offer being answered ("Counteroffer …" / "Change …" in Trade offers) – the next build takes it
const extra = new Map();   // fid -> the friend's card rows put into "You get" by hand (Has / library: "Add to the trade")
export function initSwap(c) { ctx = c; }
export const resetSwap = () => { sw = null; extra.clear(); };
// your wishes changed (a card put on a list): the trade is counted again next time – the cards added by hand stay
export const recountSwap = () => { sw = null; };
// ForeignFriend "Add to the trade – you get it": the card goes into "You get" (kept when the trade is counted again)
export function addGet(fid, row) {
  extra.set(fid, [...(extra.get(fid) || []), row]);
  if (sw && sw.fid === fid) { addExtra(row); sw.side = "get"; sw.confirm = null; }
}
function addExtra(row) {
  const other = row[6] && row[6] !== ctx.game.key;   // another game: its pack isn't open – no price, no picture (NoImage)
  const x = S.withExtra(sw.get, other ? row : row.slice(0, 6), parseInt(row[4], 10) || 1,
                        sw.prices && !other ? priceIn(cardOf(row), !!row[3]) : null);
  if (x.img == null) { const c = other ? null : cardOf([row[0], row[1], row[2], row[3], 1, row[5]]); x.img = c ? ctx.cards.image(c, "small") : ""; }
}
const gameTag = r => (r.game && r.game !== ctx.game.key ? F.SHORT[r.game] || r.game.toUpperCase() : "");
// Trade offers → "Counteroffer …" / "Change …" (edit_offer_in_trade): this friend's Trade tab with the offer's cards checked
export function editOffer(o, myId) {
  editCtx = { x: o.id, n: Math.trunc(Number(offers.latest(o)?.n || 1)), t: offers.latest(o), myId };
  sw = null;
}

const eur = v => (v == null ? "–" : fmt(v, "EUR"));
// minors" trading tip (legal 2026-11-03, Oliver"s OK): always there, a grey line under the trade – no one-time hint
const TIP = "Tip: Trade only with people you know and check the value first. Don't give your address to people you only know online. If you're under 18, talk to your parents first.";
const minorsTip = () => `<p class="why tr-tip">${esc(tr(TIP))}</p>`;
// z8 (legal 16.12.2026): the fixed price line under the sum (logic/tradeswap.js VALUE_NOTE)
const valueNote = (v, get, game) => tr(S.VALUE_NOTE, { value: eur(v), source: S.priceSource(get, game) });

function cardOf(row) {   // [set, number, lang, foil, count, name] -> the card in the pack (with today's price) or null
  const raw = ctx.cards.raw?.();
  if (!raw?.pack) return null;
  const k = resolve([row], raw).ok[0]?.card;
  return k ? ctx.cards.get(k.id) || k : null;
}
const priceIn = (c, foil) => (c ? (foil && c.eur_foil != null ? c.eur_foil : c.eur) ?? null : null);

// tradeview.all_wanted: only the wishlists count – missing deck cards no longer on their own (Oliver 08.12.2026,
// DEV round A6: the deck puts them on a wishlist; the old setting wish_decks is ignored)

// what the rows' prices were counted with: the card data and the day's prices. Both may come after the page (a reload
// right on Orbit: nothing else loads them) – then refresh() counts the same rows again
const pricedWith = () => `${!!ctx.cards.raw?.()?.pack}|${ctx.prices?.day || ""}`;
const isLoaded = () => !!ctx.prices?.day;
function refresh() {
  const at = pricedWith();
  if (sw.at === at) return;
  sw.at = at;
  const open = r => !r.game || r.game === ctx.game.key;   // another game's card: its pack isn't open
  const card = r => (open(r) ? cardOf([r.set.toLowerCase(), r.number, r.lang, r.foil ? 1 : 0, r.count, r.name]) : null);
  for (const r of [...sw.get, ...sw.give]) { const c = card(r); if (c) r.img = ctx.cards.image(c, "small"); }
  S.reprice(sw.get, r => (sw.prices ? priceIn(card(r), r.foil) : null));
  S.reprice(sw.give, r => (sw.prices ? priceIn(ctx.cards.get(sw.ids.get(r.key)), r.foil) : null));
}

async function build(d, tr0, items, prices) {
  const at = pricedWith();
  const r = S.swap({ items, wishes: tr0.wishes(), friend: d, myHave: tr0.haveItems(items), prices,
                     priceOf: c => priceIn(cardOf(c), !!c[3]), itemPrice: it => priceIn(ctx.cards.get(it.id), !!it.foil) });
  for (const x of [...r.get, ...r.give]) {
    const c = cardOf([x.set.toLowerCase(), x.number, x.lang, x.foil ? 1 : 0, x.count, x.name]);
    x.img = c ? ctx.cards.image(c, "small") : "";
  }
  sw = { fid: d.id, ...r, prices, side: "get", money: 0, cash: false, confirm: null, ctx: null,
         at, ids: new Map(items.map(it => [it.uid, it.id])), typed: null };
  for (const row of extra.get(d.id) || []) addExtra(row);
  if (editCtx) {   // edit_offer_in_trade: "Share as ticket" becomes the next version of this trade, with the offer's money
    sw.money = editCtx.t ? ticket.moneyFromMe(editCtx.t, editCtx.myId) : 0;
    sw.ctx = { x: editCtx.x, n: editCtx.n };
    editCtx = null;
  }
}

export async function swapHtml(d, tr0, items) {
  const prices = await pricesNow();   // Orbit changed (Core ⇄ Near): count again – Core never shows €
  if (!sw || sw.fid !== d.id || sw.prices !== prices) await build(d, tr0, items, prices);
  else refresh();
  const who = d.name || "?";
  const b = S.balance(sw.get, sw.give, sw.money, sw.prices, isLoaded());
  let h = `<div class="seg tr-sides" role="group">${[["get", tr("You get"), sw.get], ["give", tr("You give"), sw.give]].map(([k, s, rows]) =>
    `<button type="button" data-side="${k}" class="${k === sw.side ? "on" : ""}" aria-pressed="${k === sw.side}">${esc(s)} <small>${rows.length}</small></button>`).join("")}</div>`;
  const rows = sw[sw.side];
  if (b.kind === "none") h += `<p class="why">${esc(tr("Nothing matches right now."))}</p>`;
  else if (!rows.length) h += `<p class="why">${esc(sw.side === "get" ? t("sw_none_get", { name: who }) : (d.wants || []).length ? t("sw_none_give", { name: who }) : t("sw_no_wish", { name: who }))}</p>`;
  else h += `<div class="tr-cards">${rows.map((r, i) =>
    `<button type="button" class="tr-card${r.checked ? "" : " off"}" data-sw="${i}" aria-pressed="${r.checked}">` +
    `<span class="thumb tr-cimg" data-img="${esc(r.img)}"></span><b>${esc(r.name)}</b>` +
    `<small>${esc([gameTag(r), r.pinned ? `📌 ${r.count}×` : `${r.count}×`, [r.set, r.number && "#" + r.number].filter(Boolean).join(" "), r.lang.toUpperCase(), r.foil ? "✦" : "",
                   sw.prices && r.price != null ? eur(r.price) : sw.prices && gameTag(r) ? "–" : ""].filter(Boolean).join(" · "))}</small></button>`).join("")}</div>`;
  if (sw.confirm) return h + `<div class="tr-bar">${await bookingHtml(sw.confirm)}${minorsTip()}</div>`;
  return h + notesHtml() + `<div class="tr-bar">${barHtml(b)}</div>`;
}

function line(b) {
  if (b.kind === "none") return esc(tr("Nothing matches right now."));
  if (b.kind === "count") return esc(t("sw_count", { a: cardsText(b.ng), b: cardsText(b.nv) }));
  const cash = Math.abs(b.money) >= 0.01 ? ` · ${b.money > 0 ? tr("you pay") : tr("you get")} ${eur(Math.abs(b.money))}` : "";
  const bal = b.bal === null ? "" : b.bal === "even" ? tr("even") : b.bal === "get" ? t("sw_more_get", { v: eur(b.diff) }) : t("sw_more_give", { v: eur(-b.diff) });
  return `<b>${esc(tr("You get"))}</b> ${esc(eur(b.gs))} · <b>${esc(tr("You give"))}</b> ${esc(eur(b.vs))}${esc(cash)}${bal && ` · <span class="tr-bal">${esc(bal)}</span>`}` +
         `<span class="tr-dim"> · ${esc(tr("only checked cards"))}</span>`;
}

function barHtml(b) {
  const any = sw.get.some(r => r.checked) || sw.give.some(r => r.checked);
  let h = `<p class="tr-sum">${line(b)}</p>`;
  if (sw.prices && b.kind !== "none" && b.kind !== "count") h += `<p class="why tr-value">${esc(valueNote(b.gs, sw.get, ctx.game.key))}</p>`;
  if (sw.prices && sw.cash) {
    const pay = sw.money >= 0;
    h += `<div class="tr-cash"><div class="seg" role="group"><button type="button" data-pay="1" class="${pay ? "on" : ""}">${esc(tr("you pay"))}</button>` +
      `<button type="button" data-pay="0" class="${pay ? "" : "on"}">${esc(tr("you get"))}</button></div>` +
      `<input class="search tr-money" type="number" inputmode="decimal" min="0" step="0.5" value="${esc(sw.typed ?? (Math.abs(sw.money) || ""))}" aria-label="€"><span>€</span></div>` +
      `<p class="why">${esc(tr("Bent°Corner handles no payments – you settle the amount yourselves."))}</p>`;
  }
  h += `<div class="tr-fkeys">` + (sw.prices ? `<button type="button" class="key${sw.cash ? " on" : ""}" data-sw-act="cash">${esc(tr("Add € …"))}</button>` : "") +
    `<button type="button" class="key" data-sw-act="share"${any ? "" : " disabled"}>${esc(sw.ctx ? t("tk_share_counter") : tr("Share as ticket …"))}</button>` +
    `<button type="button" class="key on" data-sw-act="book"${any ? "" : " disabled"}>${esc(tr("Book directly …"))}</button></div>`;
  return h;
}

// under the cards, above the bar (lead 03.11.: the bar had grown over the cards) – the ticket note (legal 02.11.: the PNG
// carries your names and profile IDs) and the trading tip (legal 03.11.: always there; while booking it's in the bar)
function notesHtml() {
  return `<div class="tr-notes"><p class="why">${esc(tr("The ticket contains your names, profile IDs and the cards. Share it only with your trade partner, not publicly."))}</p>` +
    minorsTip() + `</div>`;
}

// the ticket of what is checked now (tradeview.current_ticket): kind "o" offer, "f" closing; a counteroffer keeps the trade ID
async function current(d, kind) {
  const my = await me();
  return ticket.create([my.id, my.name], [d.id, d.name || ""], S.cardsOf(sw.give), S.cardsOf(sw.get),
                       { kind, money: sw.prices ? sw.money : 0, game: ctx.game.key, tradeId: sw.ctx?.x || null, version: sw.ctx ? sw.ctx.n + 1 : 1 });
}

export function wireSwap(root, redraw, friend) {
  for (const el of root.querySelectorAll(".tr-cards .tr-cimg")) ctx.ui.thumb(el, el.dataset.img || "");
  if (!sw) return;
  if (sw.get.length || sw.give.length) needPack(sw, redraw);
  for (const b of root.querySelectorAll("[data-side]")) b.addEventListener("click", () => { sw.side = b.dataset.side; redraw(); });
  const drawn = [...sw[sw.side]];   // the rows as drawn – refresh() may sort them before the next drawing
  for (const b of root.querySelectorAll("[data-sw]")) b.addEventListener("click", () => {
    const r = drawn[+b.dataset.sw]; r.checked = !r.checked; sw.confirm = null; redraw();
  });
  const act = (k, fn) => root.querySelector(`[data-sw-act="${k}"]`)?.addEventListener("click", fn);
  act("cash", () => { sw.cash = !sw.cash; redraw(); });
  for (const b of root.querySelectorAll("[data-pay]")) b.addEventListener("click", () => {
    const v = Math.abs(sw.money); sw.money = b.dataset.pay === "1" ? v : -v; redraw();
  });
  root.querySelector(".tr-money")?.addEventListener("input", e => { sw.typed = e.target.value; });   // kept when the page draws again
  root.querySelector(".tr-money")?.addEventListener("change", e => {
    sw.typed = null;
    const v = Math.max(0, Math.round((parseFloat(String(e.target.value).replace(",", ".")) || 0) * 100) / 100);
    sw.money = sw.money < 0 ? -v : v; redraw();
  });
  act("share", async () => {   // tradeview.share_offer: the ticket as an image, then "sent" in Trade offers
    const d = await friend();
    if (!d) return;
    // no ticket before the card data is there: its sums would be made up
    if (sharing) return;
    sharing = true;
    const there = await packReady().finally(() => { sharing = false; });
    if (!there) { ctx.ui.toast(t("load_failed")); return; }
    if (!sw || sw.fid !== d.id) return;   // the page moved on while it loaded
    refresh();
    const tk = await current(d, "o");
    const my = await me();
    if (await shareTicket(tk, [my.name, null], [d.name || "", null], sw.get.filter(r => r.checked), sw.give.filter(r => r.checked))) {
      await offers.recordSent(ctx.store.global, tk);
      sw.ctx = { x: tk.x, n: tk.n };   // a change from now on is the next version of this trade
      redraw();
    }
  });
  act("book", async () => {   // tradeview.book_offer: a closing ticket booked here – the copies you ticked first
    const d = await friend();
    if (!d) return;
    sw.confirm = { t: await current(d, "f"), prefer: S.preferOf(sw.give), have: true, wish: true,
                   was: sw.ctx?.x ? (await offers.get(ctx.store.global, sw.ctx.x))?.status || null : null };
    redraw();
  });
  const c = sw.confirm;
  if (c) wireBooking(root, c, redraw, b => { if (b) sw = null; else if (sw) sw.confirm = null; redraw(); }, () => sw?.confirm === c);
}
