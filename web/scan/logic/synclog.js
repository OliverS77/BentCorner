// The sync's recorder (Sync W1 part 2, lead 03.11.; SYNC-PLAN §3 "Einhängen": ops come from the difference between the
// last saved and the new state, when saving – the web the same in store.js). The kinds, keys and fields are
// performance's schema (logic/syncops.js SCHEMA = collection/syncops.py, checked against the vectors); here only which
// web store document feeds which kinds. store.js calls recordWrite() only with the switch on ({id: "sync_on", v: true}
// in store.global "settings", off by default – this module isn't even loaded then).
// No DOM, no network: the vault client (W2) reads the ops later.
//
//   device     4 characters, random once per installation – {id: "sync_dev", v} in store.global "settings"
//   clock      the HLC (syncops Clock), its last [ms, n] kept – {id: "sync_clock", v: [ms, n]} – never backwards
//   record()   (game, coll, key, old doc, new doc) -> {ops, snap: [kinds with more than SNAP_OPS ops]}; a document the
//              map doesn't know (the library, logs, settings in LOCAL_SETTINGS …) -> no ops
import { Clock, diffDoc, seedOps, newDevice, LOCAL_SETTINGS, SCHEMA } from "./syncops.js";
export { SNAP_OPS } from "./syncops.js";

// web store (per game, or "*" global) -> the schema kinds of each document. The web keeps each deck as its own
// document (performance: collect it as decks[] and explode – a deck document gone = the deck and its cards deleted).
export const STORE = {
  decks: { kinds: () => ["decks", "deckcards"], doc: d => ({ decks: [d] }) },
  lists: { kinds: key => ({ lists: ["lists", "havecards"], wishlist: ["wishcards"], binders: ["binders", "binderslots"] })[key] || [],
           doc: d => d },
  friends: { kinds: () => ["friendlibs"], doc: (d, key) => ({ [key]: d }) },
};
// store.global "settings" records {id, v}: only these travel (everything in LOCAL_SETTINGS stays on the device).
// Paket 2 (performance desk-units ab499707): the mailbox state "relay" carries the friends and their board keys –
// only its "friends" part travels (GLOBAL_DOC), the rest (registered, posted, audience …) stays on the device
// Price alerts (web-preisalarme 16.12.2026): the desktop's settings price_alarms / list_alarms, the same shape here –
// they travel like on the PC (its syncrun: "price_alarms" -> alarms, "list_alarms" -> listalarms)
export const GLOBAL = { profile: ["profile"], friend_notes: ["friendnotes"], friend_folders: ["friendfolders"],
  relay: ["friends", "friendboards"], price_alarms: ["alarms"], list_alarms: ["listalarms"] };
const GLOBAL_DOC = { relay: v => v?.friends ?? null };
const settingsDoc = key => rec => (rec ? (GLOBAL_DOC[key] ? GLOBAL_DOC[key](rec.v) : rec.v ?? null) : null);
// store.global collections whose documents belong to a game (Weg a): each trade in progress "offers" (its game), each
// waiting part of a mixed trade "pending_trades" (the game it waits for) – the desktop's offers.json / pending-trades.json
// per game. The web's own fields (id, game) are not part of what travels.
export const GCOLL = {
  offers: { kind: "offers", doc: d => ({ offers: [d] }) },
  pending_trades: { kind: "pending", doc: d => { const { id, game, ...rest } = d; return { pending: [rest] }; } },
};
const gameOf = d => (d && typeof d.game === "string" && d.game) || "mtg";
export const OPS = "sync_ops";   // store.global collection of the device's ops not yet sent (W2 empties it)

// the alphabet of syncops.newDevice (= Python syncops.new_device): no l, o, 0, 1
export const deviceOf = rec => (typeof rec?.v === "string" && /^[a-km-np-z2-9]{4}$/.test(rec.v) ? rec.v : null);
export const withDevice = (dev = newDevice()) => ({ id: "sync_dev", v: dev });
export const clockOf = (dev, rec, now = null) => {
  const [ms, n] = Array.isArray(rec?.v) ? rec.v : [0, 0];
  return new Clock(dev, Math.trunc(Number(ms) || 0), Math.trunc(Number(n) || 0), now);
};
export const withClock = clock => ({ id: "sync_clock", v: [clock.ms, clock.n] });

// does a write to (game, coll, key) feed the sync? (store.js reads the old document only then)
export function watches(game, coll, key) {
  if (game === "*") return (coll === "settings" && !LOCAL_SETTINGS.includes(key) && !!GLOBAL[key]) || !!GCOLL[coll];
  const m = STORE[coll];
  return !!m && m.kinds(key).length > 0;
}

// one store transaction (store.js, behind the switch): writes = [[key, old doc, new doc], …] of one (game, coll).
// -> {put: documents for the OPS collection, clock: the new clock record} or null when nothing travels. Each op as
// {id: its "o", op} (wrapped: the store keeps its own "c" on every document, the op has one too). A kind with more
// than SNAP_OPS ops (a big import) leaves its ops AND one {id: "snap|<game>/<kind>", snap} marker – the exchange
// (logic/sync.js) applies the ops to its State and then sends one snap instead of thousands of ops (SYNC-PLAN §3).
export function recordWrite(device, clockRec, game, coll, writes, now = null) {
  const todo = writes.filter(([k]) => watches(game, coll, k));
  if (!todo.length) return null;
  const clock = clockOf(device, clockRec, now);
  const ops = [], snaps = new Set();
  for (const [k, o, n] of todo) {
    const r = record(clock, game, coll, k, o, n);
    ops.push(...r.ops);
    for (const kind of r.snap) snaps.add(`${SCHEMA[kind]?.global ? "*" : game}/${kind}`);
  }
  if (!ops.length && !snaps.size) return null;
  const put = ops.map(o => ({ id: o.o, op: o }));
  for (const c of snaps) put.push({ id: `snap|${c}`, snap: c });
  return { put, clock: withClock(clock) };
}

// the first exchange after switching on (store.js syncSeedFrom): the documents already here -> creates for the entries
// the vault (state, after fetching it) does not know – same output as recordWrite. docs = [[key, doc], …] of one
// (game, coll).
export function seedWrite(device, clockRec, game, coll, docs, state, now = null) {
  const clock = clockOf(device, clockRec, now);
  const ops = [], snaps = new Set();
  for (const [key, doc] of docs) {
    if (!watches(game, coll, key)) continue;
    const { kinds, wrap } = kindsOf(game, coll, key);
    const g = game === "*" && GCOLL[coll] ? gameOf(doc) : game;   // a trade in progress: its game
    for (const kind of kinds) {
      const r = seedOps(clock, g, kind, wrap(doc), state);
      ops.push(...r.ops);
      if (r.snap) snaps.add(`${SCHEMA[kind]?.global ? "*" : g}/${kind}`);
    }
  }
  if (!ops.length && !snaps.size) return null;
  const put = ops.map(o => ({ id: o.o, op: o }));
  for (const c of snaps) put.push({ id: `snap|${c}`, snap: c });
  return { put, clock: withClock(clock) };
}
const kindsOf = (game, coll, key) => {
  if (game === "*" && GCOLL[coll]) return { kinds: [GCOLL[coll].kind], wrap: d => (d ? GCOLL[coll].doc(d) : null) };
  if (game === "*") return { kinds: GLOBAL[key] || [], wrap: settingsDoc(key) };
  const m = STORE[coll];
  return { kinds: m ? m.kinds(key) : [], wrap: d => (d ? m.doc(d, key) : null) };
};

// the ops for one written document (old/new: the stored documents, null = none / deleted)
export function record(clock, game, coll, key, oldDoc, newDoc) {
  let kinds, wrap;
  if (game === "*" && GCOLL[coll]) {   // a trade in progress: recorded under its game (moving game: gone there, new here)
    const { kind, doc } = GCOLL[coll], go = oldDoc ? gameOf(oldDoc) : null, gn = newDoc ? gameOf(newDoc) : null;
    const ops = [], snap = [];
    for (const g of [...new Set([go, gn].filter(Boolean))]) {
      const r = diffDoc(clock, g, kind, oldDoc && go === g ? doc(oldDoc) : null, newDoc && gn === g ? doc(newDoc) : null);
      ops.push(...r.ops);
      if (r.snap) snap.push(kind);
    }
    return { ops, snap };
  }
  if (game === "*") {
    if (coll !== "settings" || LOCAL_SETTINGS.includes(key) || !GLOBAL[key]) return { ops: [], snap: [] };
    kinds = GLOBAL[key]; wrap = settingsDoc(key);
  } else {
    const m = STORE[coll];
    if (!m) return { ops: [], snap: [] };
    kinds = m.kinds(key); wrap = d => (d ? m.doc(d, key) : null);
  }
  const ops = [], snap = [];
  for (const kind of kinds) {
    const r = diffDoc(clock, game, kind, wrap(oldDoc), wrap(newDoc));
    ops.push(...r.ops);
    if (r.snap) snap.push(kind);
  }
  return { ops, snap };
}
