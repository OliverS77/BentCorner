// Bent°Corner Web – parts of mixed trades waiting for this game (Mehrspiel f; the desktop's tradeview.apply_pending):
// booked when the game opens (app.js – at the start and after a switch), with the trade's log and trade.after_trade;
// a ticket booked here before is skipped. A note says how many – nothing when there were none.
import { t, addTexts } from "../i18n.js";
import texts from "../i18n/trade.js";
import { Collection } from "../logic/collection.js";
import * as bookings from "../logic/bookings.js";
import { Trade } from "../logic/trade.js";
import { resolve } from "../logic/importresolve.js";

addTexts(texts);

export async function runPending(ctx) {
  const game = ctx.game.key;
  const waiting = await ctx.store.global.all(bookings.PENDING).catch(() => []);
  if (!waiting.some(x => x && x.game === game)) return 0;
  await ctx.cards.ready;   // the log's cards need this game's pack (carddb.by_prints)
  return bookings.exclusive(() => ctx.game.key === game ? book(ctx, game) : 0);
}

// inside bookings.exclusive: two runs at once (the game opened twice in a row, a second tab) never book a part twice
async function book(ctx, game) {
  const store = ctx.store;   // this game's, also when another one is opened while it writes (ctx.store follows the open game)
  const raw = ctx.cards.raw?.();
  const cardsDb = (s, n) => {
    const k = raw?.pack ? resolve([[s, n, "en", 0, 1, ""]], raw).ok[0]?.card : null;
    return k ? ctx.cards.get(k.id) || k : null;
  };
  const coll = await Collection.load(store);
  const tr0 = await Trade.load(store, coll);
  const n = await bookings.applyPending(store.global, store, coll, game, {
    cardsDb, titleOf: p => t("sw_log", { name: p?.[1] || "?" }),
    after: b => tr0.afterTrade(coll, b.taken, b.get, true, true) });
  if (!n) return 0;
  await tr0.save();
  await coll.save(store);
  ctx.ui.toast(t("pn_booked", { n, game: ctx.game.name }));
  return n;
}
