// Bent°Corner Web – the line at the top about received cards that never arrived (z48/z49, the desktop's ui/tradefixui.py,
// the same words). The place and the look are the expiry notice's (pages/expirynote.js draws it), no pop-up:
//   missing   „Cards you received in a trade with Mika are missing: X.“ [Add the cards] [I already added them] ✕
//   question  a card that came into the library after the trade: „X is already in your library. Add it anyway?“
//   waiting   a mixed trade's part that can't be booked yet, because the card data doesn't know a card: only ✕
// ✕ closes the line until the next start; settled is only what was added or is there already. What is written and how:
// logic/tradefix.js. Before every change a 30-day copy (Settings › Data).
import { t, addTexts } from "../i18n.js";
import trade from "../i18n/trade.js";
import { Collection } from "../logic/collection.js";
import * as bookings from "../logic/bookings.js";
import * as F from "../logic/tradefix.js";
import { resolve } from "../logic/importresolve.js";
import { setTradeLine } from "./expirynote.js";

addTexts(trade);

const closed = new Set();   // this run
const SHOW = 3;             // names in the line
export const names = list => list.slice(0, SHOW).join(", ") + (list.length > SHOW ? " " + t("tf_more", { n: list.length - SHOW }) : "");

// two prints with the same name: with set and number, so it is clear which one is meant
const label = (c, all) => (all.filter(x => x.name === c.name).length > 1 ? `${c.name} (${String(c.c[0]).toUpperCase()} #${c.c[1]})` : c.name);

// what the line says and its keys: [[key, text]] – pure (tested). ask: the cards in question (tradefix.add), or null
export function lineOf(x, ask = null) {
  if (x.waiting) return { text: t("tf_waiting", { name: x.name || "?", cards: names(x.cards) }), keys: [] };
  if (ask) return { text: t(ask.length === 1 ? "tf_ask_1" : "tf_ask", { cards: names(ask.map(c => label(c, x.cards))) }), keys: [["anyway", t("tf_anyway")], ["have", t("tf_have")]] };
  const counted = c => (Number(c.c[4] || 1) > 1 ? `${Math.trunc(Number(c.c[4]))}× ` : "") + label(c, x.cards);
  const unknown = x.cards.filter(c => !c.known);
  let text = t("tf_missing", { name: x.name || "?", cards: names(x.cards.map(counted)) });
  if (unknown.length) text += " " + (unknown.length === x.cards.length ? t("tf_unknown_all") : t("tf_unknown", { cards: names(unknown.map(c => label(c, x.cards))) }));
  return { text, keys: [...(unknown.length < x.cards.length ? [["add", t("tf_add")]] : []), ["have", t("tf_have")]] };
}

const dbOf = cards => {
  const raw = cards.raw?.();
  if (!raw?.pack) return null;
  return (s, n) => { const k = resolve([[s, n, "en", 0, 1, ""]], raw).ok[0]?.card; return k ? cards.get(k.id) || k : null; };
};

async function backup() {
  const [S, R] = await Promise.all([import("../store.js"), import("../logic/removal.js")]);
  await S.makeRemovedCopy({ kind: "repair", keep: R.keepInCopy });   // throws when it couldn't be written: nothing changed
}

// what the sync knows as deleted among this game's bookings (logic/tradefix.js sweep). Never synced: nothing is
async function deletedIn(global, game) {
  const st = await (await import("../logic/sync.js")).loadState(global);
  return id => st.deleted(`${game}/bookings`, id);
}

// the open game's line, looked for once it is there (app.js: at the start and after a switch). onChange(): the library
// has new cards. settle: the first look of this run (logic/tradefix.js find)
export async function run(ctx, onChange = () => {}, { settle = true } = {}) {
  const game = ctx.game.key, st = ctx.store, global = st.global;
  setTradeLine(null);
  if (!(await F.any(st, global, game))) return;
  await ctx.cards.ready;
  const cardsDb = dbOf(ctx.cards), here = () => ctx.game.key === game;
  if (!cardsDb || !here()) return;   // without the card data nothing can be said about a card
  const opts = async (partner = "", more = {}) => ({ store: st, global, game, cardsDb, coll: await Collection.load(st), backup, deleted: () => deletedIn(global, game),
    title: t("sw_log", { name: partner || "?" }), ...more });
  // one at a time in every tab, like booking
  const locked = fn => bookings.exclusive(async () => (here() ? fn() : null));
  if (await locked(async () => F.sweep(await opts()))) onChange();

  const next = async first => {
    const missing = (await F.find(await opts("", { settle: first }))).filter(x => !closed.has(x.id));
    const wait = missing.length ? [] : (await F.waiting({ global, game, cardsDb })).filter(x => !closed.has("w" + x.id));
    if (!here()) return;
    const x = missing[0] || (wait[0] ? { ...wait[0], waiting: true } : null);
    if (x) show(x, null); else setTradeLine(null);
  };
  const show = (x, ask) => setTradeLine({ get: () => lineOf(x, ask), async act(what) {
    if (what === "close") { closed.add((x.waiting ? "w" : "") + x.id); return next(false); }
    try {
      if (what === "have" && !ask) await locked(async () => F.have(await opts(), x.id, x.cards.map(c => c.i)));
      else {
        const skip = what === "have" ? ask.map(c => c.i) : [];
        const r = await locked(async () => F.add(await opts(x.name), x.id, { ask: what === "add", skip }));
        if (r?.ask.length) return show(x, r.ask);
        if (r?.added.length) { onChange(); ctx.ui.toast(t("tf_added", { cards: names(r.added) })); }
      }
    } catch (e) {
      console.warn("add the missing cards:", e?.message || e);
      ctx.ui.toast(t("tf_failed"));
    }
    return next(false);
  } });
  await next(settle);
}
