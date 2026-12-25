// Bookings – 1:1 port of the desktop app's collection/bookings.py: what leaves or enters the collection through trades.
//
// A trade is booked once and can be undone:
//   - given cards: copies are taken out of the collection. If they come from a session, the collection remembers that
//     ("hidden") – if the session is later removed from the library and added back, the traded card does NOT come
//     back, and nothing can drop below 0 either (only what is there gets removed).
//   - received cards: a singles session "Tausch mit …" (Sessions → Trade/Purchase), from there into the collection.
// Each booking remembers which copies it took – undoing puts exactly those back.
//
// Booking (store collection "bookings", one object per booking, same fields as the desktop file's list):
// {id, t, kind: "trade", ticket, partner: [ID, name], give: [card], get: [card], taken: [{uid, n, item}],
//  short: [card] (missing at booking time), missing: [card] (received, but unknown here), session: session ID}
// A card is [set, number, language, foil, count, …] as in tickets.
//
// coll: the collection object with the desktop API (logic/collection.js: get, update, set_count, restore_items,
// sync_session, remove_session, hidden, items, save) – synchronous, only save() is async.
import * as sessions from "./sessions.js";
import * as undo from "./undo.js";
import { hexId, now as timeNow, stamp, pyRound } from "./py.js";
import { newId } from "./synclogs.js";   // new log ids carry the device id while the sync is on (SYNC-LOGS §2)
// a ticket card's game (ticket.cardGame – not imported: ticket.js isn't part of the start, bookings.js is)
const cardGame = (c, t) => (Array.isArray(c) && c.length > 6 && c[6] ? c[6] : null) || t?.g || "mtg";

export const COLL = "bookings";
export const PENDING = "pending_trades";   // in store.global: parts of mixed trades for another game

// One booking at a time, in every tab of this browser (Web Locks; without them: in this tab). What decides – is the ticket
// booked already, what is in the library – is read inside, never before.
let last = Promise.resolve();
export function exclusive(fn) {
  const locks = globalThis.navigator?.locks;
  if (locks?.request) return locks.request("bc-booking", fn);
  const run = last.then(fn);
  last = run.catch(() => null);
  return run;
}

// In the order they were booked (the desktop file's list order).
export async function load(store) {
  return (await store.all(COLL)).filter(Boolean).sort((a, b) => (a.t || 0) - (b.t || 0));
}

export async function byTicket(store, ticketId) {
  return (await load(store)).find(b => ticketId && b.ticket === ticketId) || null;
}

// Card [set, number, language, foil, …] -> comparison key.
const key = c => [String(c[0] || "").toLowerCase(), String(c[1] || ""), c[2] || "en", !!c[3]].join("\u0000");
const itemKey = it => [String(it.set || "").toLowerCase(), String(it.number || ""), it.lang || "en", !!it.foil].join("\u0000");

// Which copies would a trade take? prefer: {card index: uid} (exactly this copy first).
// -> [[[card index, uid, count]], [missing cards with count]]
export function plan(coll, give, prefer = null) {
  const take = [], short = [];
  const used = new Map();
  give.forEach((c, i) => {
    let want = Math.trunc(Number(c[4] || 1));
    const k = key(c);
    const uid0 = (prefer || {})[i];
    // first the chosen copy, then trade cards, then manually added ones, then the oldest (stable like Python's sort)
    const rank = it => [it.uid !== uid0 ? 1 : 0, it.trade ? 0 : 1, it.src ? 1 : 0, it.added || 0];
    const cands = coll.items.filter(it => itemKey(it) === k).map((it, n) => [rank(it), n, it])
      .sort((a, b) => {
        for (let j = 0; j < 4; j++) if (a[0][j] !== b[0][j]) return a[0][j] - b[0][j];
        return a[1] - b[1];
      }).map(x => x[2]);
    for (const it of cands) {
      const free = Math.trunc(Number(it.count ?? 1)) - (used.get(it.uid) || 0);
      if (want <= 0 || free <= 0) continue;
      const n = Math.min(want, free);
      take.push([i, it.uid, n]);
      used.set(it.uid, (used.get(it.uid) || 0) + n);
      want -= n;
    }
    if (want > 0) short.push([...c.slice(0, 4), want, ...c.slice(5, 6)]);
  });
  return [take, short];
}

// Received cards -> session entries (one per copy). cardsDb(set lowercase, number) -> card row | null;
// entryFromRow(row) -> session entry (like carddb.entry_from_row); session: a Session for setLang.
export function entries(get, cardsDb, entryFromRow, session) {
  const now = timeNow();
  const out = [], missing = [];
  for (const c of get) {
    const r = cardsDb ? cardsDb(String(c[0]).toLowerCase(), String(c[1])) : null;
    if (r == null) { missing.push(c); continue; }
    for (let k = 0; k < Math.max(1, Math.trunc(Number(c[4] || 1))); k++) {
      const e = { ...entryFromRow(r), foil: !!c[3], added: now + out.length * 0.001 };
      delete e.thumb;
      session.setLang(e, c[2] || "en");
      e.price = sessions.priceOf(e);
      out.push(e);
    }
  }
  return [out, missing];
}

// The received cards this device's card data doesn't know (or all of them while it isn't loaded). A trade with one of them is
// not booked at all: the given copies would leave the library while the received card never gets there.
export const unknownOf = (get, cardsDb) =>
  (get || []).filter(c => (cardsDb ? cardsDb(String(c[0]).toLowerCase(), String(c[1])) : null) == null);

// Book a trade (t: ticket). -> booking. Saves collection, session and booking.
// opts: prefer, cardsDb, entryFromRow, foreign (cards of the same trade from other games – greyed out in the session),
// game (key), archive(ticket, "booked", info) – the collectibles archive.
export async function bookTrade(store, coll, t, give, get, partner, opts = {}) {
  const { prefer = null, cardsDb = null, entryFromRow = r => ({ ...r }), foreign = null, game = "mtg" } = opts;
  const [take, short] = plan(coll, give, prefer);
  const taken = [];
  for (const [, uid, n] of take) {
    const it = coll.get(uid);
    if (it == null) continue;
    taken.push({ uid, n, item: { ...it } });
    coll.set_count(uid, Math.trunc(Number(it.count ?? 1)) - n);
  }
  let sid = null;
  const [ents, missing] = entries(get, cardsDb, entryFromRow, new sessions.Session([], null, { game }));
  if (ents.length || (foreign && foreign.length)) {
    const now = timeNow();
    sid = newId("trade_" + stamp(now));
    while (await sessions.exists(store, sid)) sid += "b";
    const name = partner && partner.length > 1 ? partner[1] : "";
    const sess = new sessions.Session([], {
      id: sid, started: now, ended: now, collection: true,
      // the log's title in the user's language (opts.title, the page builds it – lead 02.11.: the desktop's fixed German is a bug)
      info: { title: opts.title || (name ? `Tausch mit ${name}`.trim() : "Tausch"), kind: "singles", pack_type: "trade",
              ticket: t.id ?? null, foreign: [...(foreign || [])] },
      packs: [{ opened: now, cards: ents, type: "trade" }] }, { game });
    const d = sess.toDict();
    await undo.track("sessions", () => sessions.save(store, d), "trade");   // the trade's log is part of the undo step (bookings.py)
    coll.sync_session(d);
  }
  const b = { id: hexId(10), t: timeNow(), kind: "trade", ticket: t.id ?? null, partner: [...(partner || ["", ""])],
              give, get, taken, short, missing, session: sid };
  await store.put(COLL, b);
  await coll.save(store);   // the real Collection writes into the store it gets (logic/collection.js)
  if (!String(t.id || "").startsWith("session-") && opts.archive)
    await opts.archive(t, "booked", { booking: b.id, session: sid, short: short.length, missing: missing.length });
  return b;
}

// Queue part of a mixed trade for another game (booked as soon as that game is open). global = ctx.store.global
export async function addPending(global, game, t, give, get, partner, foreign) {
  const items = await global.all(PENDING);
  if (items.some(x => (x.ticket || {}).id === t.id)) return;
  await global.put(PENDING, { id: String(t.id), game, ticket: t, give, get, partner: [...(partner || ["", ""])],
                              foreign, t: timeNow() });
}

// Fetch the queued trade parts of the open game (and remove them). -> [object]
export async function takePending(global, game) {
  const items = (await global.all(PENDING)).filter(x => x && x.game === game).sort((a, b) => (a.t || 0) - (b.t || 0));
  for (const x of items) await global.del(PENDING, x.id);
  return items;
}

// ---------- trades with cards of several games (tradeview.book_ticket / apply_pending, Mehrspiel f) ----------
// The web never opens a second card pack: the open game's part is booked at once, every other game's part waits in
// store.global "pending_trades" (addPending) and is booked the next time that game opens (applyPending) – the desktop's
// fallback when book_in_game can't run. Booking it is one undo step over both stores (undo.WATCH has pending_trades).

// give/get (cards with c[6] = game, else the ticket's) -> {here: {give, get}, other: {game: {give, get}}} – cards as
// [set, number, lang, foil, count, name] (without the game tag), the other games in the order they come up
export function parts(give, get, t, cur) {
  const here = { give: [], get: [] }, other = {};
  for (const [side, cards] of [["give", give || []], ["get", get || []]]) for (const c of cards) {
    const g = cardGame(c, t), row = [...c.slice(0, 5), c[5] ?? ""];
    if (g === cur) here[side].push(row);
    else (other[g] ||= { give: [], get: [] })[side].push(row);
  }
  return { here, other };
}

// the cards of the other games than skip – shown greyed out in that game's trade log (tradeview.foreign_of / cards_of)
export function foreignOf(p, skip, cur) {
  const all = [[cur, p.here], ...Object.entries(p.other)];
  return all.filter(([g]) => g !== skip).flatMap(([g, part]) => ["get", "give"].flatMap(dir => part[dir].map(c => ({
    g, dir, name: c[5], set: String(c[0]).toUpperCase(), number: String(c[1]), count: Math.trunc(Number(c[4] || 1)), foil: !!c[3] }))));
}

// book a mixed trade: the open game's part now (if it has cards, or the ticket has no other game), the others wait.
// All or nothing: a received card of the open game that the card data doesn't know -> {booking: null, waiting: [], unknown:
// [card]} and nothing is written anywhere.
// -> {booking (or null), waiting: [game], unknown: []}. o: {store, global, coll, t, give, get, partner, game, opts (bookTrade's)}
export async function bookMixed(o) {
  const p = parts(o.give, o.get, o.t, o.game);
  const others = Object.keys(p.other);
  const unknown = unknownOf(p.here.get, o.opts?.cardsDb);
  if (unknown.length) return { booking: null, waiting: [], unknown };
  let booking = null;
  if (p.here.give.length || p.here.get.length || !others.length)
    booking = await bookTrade(o.store, o.coll, o.t, p.here.give, p.here.get, o.partner,
                              { ...(o.opts || {}), game: o.game, foreign: foreignOf(p, o.game, o.game) });
  for (const g of others)
    await addPending(o.global, g, o.t, p.other[g].give, p.other[g].get, o.partner, foreignOf(p, g, o.game));
  return { booking, waiting: others, unknown: [] };
}

// the open game's waiting parts, booked now (a ticket booked here before is skipped). A part with a received card the card
// data doesn't know (yet) stays waiting, whole, for the next time; a part leaves the queue only after it was booked.
// -> how many were booked
// opts: bookTrade's, plus titleOf(partner) (the log's title) and after(booking) (trade.after_trade – the page's)
export async function applyPending(global, store, coll, game, opts = {}) {
  const { titleOf = null, after = null, ...rest } = opts;
  let n = 0;
  const items = (await global.all(PENDING)).filter(x => x && x.game === game).sort((a, b) => (a.t || 0) - (b.t || 0));
  for (const x of items) {
    if (await byTicket(store, x.ticket?.id)) { await global.del(PENDING, x.id); continue; }
    if (unknownOf(x.get, rest.cardsDb).length) continue;
    const partner = x.partner || ["", ""];
    const b = await bookTrade(store, coll, x.ticket, x.give || [], x.get || [], partner,
                              { ...rest, game, foreign: x.foreign || [], ...(titleOf ? { title: titleOf(partner) } : {}) });
    if (after) await after(b);
    await global.del(PENDING, x.id);
    n++;
  }
  return n;
}

// The log for cards added later to a booking whose own log isn't there (logic/tradefix.js): its ID comes from the booking,
// so every device writes the same one.
export const REPAIR = "repair-";
export const repairLog = bookingId => REPAIR + bookingId;

// Undo a trade: given copies come back, trade session is removed. -> true if the booking existed.
export async function cancel(store, coll, bookingId) {
  const b = await store.get(COLL, bookingId);
  if (b == null) return false;
  for (const tk of b.taken || []) {
    const it = coll.get(tk.uid);
    if (it != null) {
      coll.update(tk.uid, { count: Math.trunc(Number(it.count ?? 1)) + Math.trunc(Number(tk.n)) });
      continue;
    }
    const old = { ...tk.item, count: Math.trunc(Number(tk.n)) };
    if (old.src) coll.hidden.delete(old.src);
    coll.restore_items([old]);
  }
  if (b.session) {
    coll.remove_session(b.session);
    await undo.track("sessions", () => sessions.remove(store, b.session), "trade");
  }
  if (b.session !== repairLog(b.id) && await sessions.exists(store, repairLog(b.id))) {   // cards added later go too
    coll.remove_session(repairLog(b.id));
    await undo.track("sessions", () => sessions.remove(store, repairLog(b.id)), "trade");
  }
  await store.del(COLL, bookingId);
  await coll.save(store);   // the real Collection writes into the store it gets (logic/collection.js)
  return true;
}

// Total in € (trend) of the cards [set, number, language, foil, count] -> [total, number without a price].
// cardsDb(set lowercase, number) -> row {eur, eur_foil} | null
export function pricesOf(cards, cardsDb) {
  const parts = [];
  let unknown = 0;
  for (const c of cards) {
    const r = cardsDb(String(c[0]).toLowerCase(), String(c[1]));
    const p = r == null ? null : (c[3] && r.eur_foil != null ? r.eur_foil : r.eur);
    if (p == null) unknown += 1;
    else parts.push(p * Math.trunc(Number(c[4] || 1)));
  }
  return [pyRound(sumInOrder(parts), 2), unknown];
}

// total += x one by one, as the desktop loop does (not Python's sum())
const sumInOrder = xs => xs.reduce((s, x) => s + x, 0.0);
