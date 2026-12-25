// Cards that never arrived (z48/z49, 25.12.2026) – the desktop's collection/tradefix.py, the same rules and IDs.
// Older versions booked a trade although the card data didn't know a received card: the given copies left the library, the
// received card is only in the booking's "missing". Here they are found and added later. New bookings can't get there
// (bookings.unknownOf: all or nothing).
//
// Two devices may do this at the same time without a network, so both have to write the very same thing:
//   - the added card's time comes from the booking (slot) – the sync's key of a log card is "<log>|<added µs>"
//   - it goes into the trade's own log; if that isn't there: into a log whose ID comes from the booking (bookings.repairLog)
//   - a card counts as added when its slot is in one of these logs. The booking itself is NEVER changed: a change that is
//     later than another device's „Undo trade“ would bring the booking back without its log (measured: tradefix.test.js).
// „I already added them“ changes no card and is remembered on this device only (store.global settings DONE), for the same
// reason. A card seen in its slot at a start (find's settle) is remembered there too: taking it out of the log later on
// purpose brings no line back – but „Undo“ right after adding does.
import * as bookings from "./bookings.js";
import * as sessions from "./sessions.js";
import * as undo from "./undo.js";
import { us } from "./synclogs.js";

export const DONE = "trade_fix_done";   // {id, v: {booking ID: [place in the booking's "get"]}}

const key = c => [String(c[0] || "").toLowerCase(), String(c[1] || ""), c[2] || "en", !!c[3]].join("|");
const copies = c => Math.max(1, Math.trunc(Number(c[4] || 1)));
export const nameOf = c => String(c[5] || "") || `${String(c[0] || "").toUpperCase()} #${c[1]}`;

// the time of copy k of the card at place i, in seconds: whole µs, a second after the booking (its own cards lie before it)
export const slot = (b, i, k = 0) => (us(b.t || 0) + 1000000 + i * 1000 + k) / 1e6;

// the missing cards with their place in "get" -> [{i, c}]
export function places(b) {
  const left = [...(b.missing || [])], out = [];
  (b.get || []).forEach((c, i) => {
    const m = left.findIndex(x => key(x) === key(c) && copies(x) === copies(c));
    if (m >= 0) { left.splice(m, 1); out.push({ i, c }); }
  });
  return out;
}

const hasSlot = (d, b, i) => (d?.packs || []).some(p => (p.cards || []).some(e => us(e.added || 0) === us(slot(b, i))));
const doneOf = async global => (await global.get("settings", DONE).catch(() => null))?.v || {};
async function markDone(global, id, list) {
  const v = await doneOf(global);
  await global.put("settings", { id: DONE, v: { ...v, [id]: [...new Set([...(v[id] || []), ...list])].sort((a, b) => a - b) } });
}

// what is still missing of one booking (o.settle: remember the ones that are there): [{i, c, name, known, dup}] – known: the card data has it (now);
// dup: the same print came into the library after the trade (maybe added by hand)
async function open(o, b) {
  const all = places(b);
  if (!all.length) return [];
  const done = new Set((await doneOf(o.global))[b.id] || []);
  const logs = [b.session, bookings.repairLog(b.id)].filter(Boolean);
  const docs = await Promise.all(logs.map(id => sessions.load(o.store, id)));
  const there = all.filter(({ i }) => !done.has(i) && docs.some(d => hasSlot(d, b, i))).map(x => x.i);
  if (o.settle && there.length) await markDone(o.global, b.id, there);
  return all.filter(({ i }) => !done.has(i) && !there.includes(i)).map(({ i, c }) => ({
    i, c, name: nameOf(c), known: !bookings.unknownOf([c], o.cardsDb).length,
    dup: o.coll.items.some(it => key([it.set, it.number, it.lang, it.foil]) === key(c) && us(it.added || 0) > us(b.t || 0)) }));
}

// o: {store, global, coll, cardsDb, settle} -> [{id, name (partner), cards: open()}], the oldest trade first
export async function find(o) {
  const out = [];
  for (const b of await bookings.load(o.store)) {
    if (!(b.missing || []).length) continue;
    const cards = await open(o, b);
    if (cards.length) out.push({ id: b.id, name: (b.partner || [])[1] || "", cards });
  }
  return out;
}

// Add the cards the card data knows. o: find's, plus {game, title, entryFromRow, backup() – before anything is written}.
// ask: true = a card that may be there already isn't added, but asked about; skip: places the person says they have.
// -> {added: [name], ask: [open()'s cards]} – ask not empty: nothing was written
export async function add(o, bookingId, { ask = true, skip = [] } = {}) {
  const none = { added: [], ask: [] };
  const b = await o.store.get(bookings.COLL, bookingId);
  if (!b) return none;   // undone meanwhile
  const known = (await open(o, b)).filter(x => x.known), todo = known.filter(x => !skip.includes(x.i));
  if (ask && todo.some(x => x.dup)) return { added: [], ask: todo.filter(x => x.dup) };
  if (!todo.length && !skip.length) return none;
  if (todo.length) {
    await o.backup();
    const own = b.session ? await sessions.load(o.store, b.session) : null;
    // a log that is out of the library or in the trash can't hold them: its own log then
    const d = own && own.ended && own.collection !== false && !sessions.isHidden(own) ? own : await repairOf(o, b);
    const game = o.game || "mtg", helper = new sessions.Session([], null, { game });
    const pack = (d.packs[0] ||= { opened: b.t, type: "trade", cards: [] });
    for (const { i, c } of todo) {
      const [es] = bookings.entries([c], o.cardsDb, o.entryFromRow || (r => ({ ...r })), helper);
      pack.cards = [...(pack.cards || []), ...es.map((e, k) => ({ ...e, added: slot(b, i, k) }))];
    }
    d.stats = sessions.sessionStats(d.packs, d.info, game);
    await undo.track("sessions", () => sessions.save(o.store, d), "trade");
    o.coll.sync_session(d);
    await o.coll.save(o.store);
  }
  if (skip.length) await markDone(o.global, b.id, skip);
  return { added: todo.map(x => (copies(x.c) > 1 ? `${copies(x.c)}× ` : "") + x.name), ask: [] };
}

// the booking's repair log, or a new one – the same on every device (times from the booking, no device in the ID)
async function repairOf(o, b) {
  const id = bookings.repairLog(b.id), old = await sessions.load(o.store, id);
  if (old) return old;
  return new sessions.Session([], { id, started: b.t, ended: b.t, collection: true,
    info: { title: o.title || "", kind: "singles", pack_type: "trade", ticket: b.ticket ?? null, foreign: [] },
    packs: [{ opened: b.t, cards: [], type: "trade" }] }, { game: o.game || "mtg" }).toDict();
}

// „I already added them“: these places (or all that are open) are settled on this device; no card changes
export async function have(o, bookingId, list = null) {
  const b = await o.store.get(bookings.COLL, bookingId);
  if (b) await markDone(o.global, bookingId, list || (await open(o, b)).map(x => x.i));
}

// One device added the cards, another one undid the same trade: the repair log came through the sync, its booking is gone.
// Its cards belong to a trade that no longer exists – they leave with the log. Only with proof: the sync knows the booking
// as deleted (o.deleted() -> booking ID => bool, syncops State.deleted). A booking that just isn't here (not arrived yet,
// sorted out) is no proof: the log stays. -> how many logs
export async function sweep(o) {
  const ids = new Set((await bookings.load(o.store)).map(b => bookings.repairLog(b.id)));
  let lost = await lostLogs(o.store, ids);
  if (!lost.length) return 0;
  const deleted = await o.deleted();
  lost = lost.filter(id => deleted(id.slice(bookings.REPAIR.length)));
  if (!lost.length) return 0;
  await o.backup();
  for (const id of lost) {
    o.coll.remove_session(id);
    await undo.track("sessions", () => sessions.remove(o.store, id), "trade");
  }
  await o.coll.save(o.store);
  return lost.length;
}

async function lostLogs(store, ids) {
  const keys = store.keys ? await store.keys(sessions.COLL) : (await store.all(sessions.COLL)).map(d => d.id);
  return keys.map(String).filter(id => id.startsWith(bookings.REPAIR) && !ids.has(id));
}

// is there anything to look at at all? Without the card data and the library – most people have nothing here
export async function any(store, global, game) {
  const list = await bookings.load(store);
  return list.some(b => (b.missing || []).length) || (await global.all(bookings.PENDING)).some(x => x && x.game === game)
    || (await lostLogs(store, new Set(list.map(b => bookings.repairLog(b.id))))).length > 0;
}

// parts of mixed trades that keep waiting because the card data doesn't know a received card -> [{name, cards: [name]}]
export async function waiting(o) {
  return (await o.global.all(bookings.PENDING)).filter(x => x && x.game === o.game).sort((a, b) => (a.t || 0) - (b.t || 0))
    .map(x => ({ id: x.id, name: (x.partner || [])[1] || "", cards: bookings.unknownOf(x.get, o.cardsDb).map(nameOf) }))
    .filter(x => x.cards.length);
}
