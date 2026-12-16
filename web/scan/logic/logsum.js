// collection/logsum.py 1:1 – the library as the sum of all logs (SYNC-PLAN §3b, Oliver 29.10.: the logs are the source).
//
// Every copy in the collection must come from a log line:
//   - a scan / import / trade-in log (sessions, collection not false): each card entry is one copy, keyed by its "src"
//     (<session-id>/<repr(added)>) – exactly as Collection.sync_session takes it over;
//   - a change by hand (manual.js, the day's "Manual" log, and the one-off migration log): "delta" on a collection
//     entry (+ added, - taken out);
//   - a trade booking (bookings.js): "taken" copies leave the collection.
// A log counts once it has ended (its cards come into the library then – the running one doesn't count yet). A log card
// that had already left the library without a line is in a "By hand" log's "gone" list: it counts 0.
// count(key) = copies from logs + all deltas on that key − all taken. key = src for log cards, "uid:<uid>" for cards
// added by hand. This module only computes and compares – it changes nothing.
import { CARD_KEYS, price } from "./collection.js";
import * as conditions from "./conditions.js";
import { pyReprFloat, localDay } from "./py.js";
import { freeAdded, newId } from "./synclogs.js";

const int = x => Math.trunc(Number(x ?? 0));
export const keyOf = item => item.src || "uid:" + pyStr(item.uid);
const pyStr = v => v == null ? "None" : String(v);   // str(None) on the desktop

// -> {key: copies} from the logs (a Map). items: the collection entries now; logs: all session dicts (hidden ones too);
// bookings: bookings.load().
export function expected(items, logs, bookings) {
  const byUid = new Map(items.map(it => [it.uid, keyOf(it)]));
  const gone = new Set();
  for (const d of logs) if ((d.info || {}).kind === "manual") for (const k of d.gone || []) gone.add(k);
  const out = new Map();
  const add = (key, n) => out.set(key, (out.get(key) || 0) + n);
  const keyOfUid = (uid, snapshot = null, src = null) => {
    if (byUid.has(uid)) return byUid.get(uid);
    if (src) return src;                    // the line says which log card it changed
    if (snapshot) return keyOf(snapshot);   // the entry is gone (taken out): its saved state says where it came from
    return "uid:" + pyStr(uid);
  };
  for (const d of logs) {
    const info = d.info || {};
    if (info.kind === "manual") {
      for (const pk of d.packs || []) for (const ln of pk.cards || []) {
        if (ln.uid && ln.delta) add(keyOfUid(ln.uid, ln.item || null, ln.src || null), int(ln.delta));
      }
      continue;
    }
    if (d.collection === false || !d.ended) continue;   // = sync_session: a log's cards come when it ends
    const prefix = d.id + "/";
    for (const pk of d.packs || []) for (const e of pk.cards || []) {
      const k = prefix + pyReprFloat(e.added ?? 0);
      if (!e.out && !gone.has(k)) add(k, 1);
    }
  }
  for (const b of bookings) for (const tk of b.taken || []) add(keyOfUid(tk.uid, tk.item || null), -int(tk.n || 0));
  return out;
}

// -> {key: copies} in the collection now (a Map).
export function actual(items) {
  const out = new Map();
  for (const it of items) { const k = keyOf(it); out.set(k, (out.get(k) || 0) + int(it.count ?? 1)); }
  return out;
}

// -> Map key -> [from logs, in the collection] where they differ. Empty = the library is exactly the sum of its logs.
export function diff(items, logs, bookings) {
  const want = expected(items, logs, bookings), have = actual(items);
  const out = new Map();
  for (const k of new Set([...want.keys(), ...have.keys()])) {
    const w = Math.max(0, want.get(k) || 0), h = have.get(k) || 0;
    if (w !== h) out.set(k, [w, h]);
  }
  return out;
}

// ---------- the one-off migration: what the logs can't explain yet becomes one "By hand" log ----------
export const MIGRATION_PREFIX = "manual_migrated_";

const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;   // Python's sorted() on str

// -> a log of kind "manual" whose lines make the library exactly the sum of its logs (or null: nothing to do). Plus
// lines; a log card that left without a line goes into the log's "gone" list instead. A minus on a copy added by hand
// (uid key – "+1 by hand" taken back with Undo) is a minus line with the card as its newest line by hand had it
// (lead 03.11.: skipping it left a gap of 1). The copy's finish/edition/grading go along (manual.copy_variant).
const VARIANT = ["finish", "edition", "grade_by", "grade", "cond_note"];
export function migration(items, logs, bookings, when) {
  const gap = diff(items, logs, bookings);
  if (!gap.size) return null;
  const byKey = new Map();
  for (const it of items) if (!byKey.has(keyOf(it))) byKey.set(keyOf(it), it);
  const last = new Map();   // uid -> its newest line by hand
  for (const d of logs) {
    if ((d.info || {}).kind !== "manual") continue;
    for (const pk of d.packs || []) for (const ln of pk.cards || []) {
      const u = ln.uid;
      if (u && (!last.has(String(u)) || (ln.added || 0) >= (last.get(String(u)).added || 0))) last.set(String(u), ln);
    }
  }
  const lines = [], gone = [];
  let t = when;
  for (const k of [...gap.keys()].sort(cmp)) {
    const [want, have] = gap.get(k);
    const delta = have - want;
    const it = byKey.get(k);
    if (delta < 0 && !k.startsWith("uid:")) { gone.push(k); continue; }   // a log card no longer (as often) in the library
    const src = it !== undefined ? it : last.get(k.slice(4));
    if (src === undefined) continue;   // a uid no line knows
    t = freeAdded(lines, t);   // its own µs (the row key in the sync)
    const line = {};
    for (const kk of CARD_KEYS) line[kk] = src[kk] ?? null;
    Object.assign(line, { lang: src.lang || "en", foil: !!src.foil, delta, uid: it !== undefined ? it.uid : src.uid,
                          price: it !== undefined ? price(it) : (src.price ?? null), added: t, migrated: true });
    for (const v of VARIANT) if (src[v]) line[v] = src[v];   // manual.copy_variant
    const f = conditions.fields(src);
    Object.assign(line, f && Object.keys(f).length ? f : { cond: src.cond || conditions.DEFAULT });
    lines.push(line);
    t += 1e-6;
  }
  if (!lines.length && !gone.length) return null;
  const d = { id: newId(MIGRATION_PREFIX + localDay(when)), started: when - 1, ended: when, collection: false,
              info: { kind: "manual", title: "", migrated: when, active: false },
              packs: [{ opened: when, type: "manual", cards: lines }] };
  if (gone.length) d.gone = gone;
  return d;
}

// Rebuild the copies added by hand from the "By hand" lines (collection lost): [entry] – those with a uid not in
// haveUids. count = sum of its deltas minus what trades took.
export function handItems(logs, bookings, haveUids = new Set()) {
  const acc = new Map(), card = new Map();
  for (const d of logs) {
    if ((d.info || {}).kind !== "manual") continue;
    for (const pk of d.packs || []) for (const ln of pk.cards || []) {
      const uid = ln.uid;
      if (!uid || !ln.delta || String(uid).startsWith("gone:")) continue;
      const snap = ln.item || {};
      if (ln.src || snap.src) continue;   // a scanned card changed by hand: it lives through its log
      acc.set(uid, (acc.get(uid) || 0) + int(ln.delta));
      if (!card.has(uid) || (ln.delta || 0) > 0) card.set(uid, ln);
    }
  }
  for (const b of bookings) for (const tk of b.taken || []) if (acc.has(tk.uid)) acc.set(tk.uid, acc.get(tk.uid) - int(tk.n || 0));
  const out = [];
  for (const [uid, n] of acc) {
    if (n <= 0 || haveUids.has(uid)) continue;
    const ln = card.get(uid);
    const it = {};
    for (const k of CARD_KEYS) it[k] = ln[k] ?? null;
    for (const k of ["lang", "foil", "finish", "edition", "cond", "grade_by", "grade", "cond_note"]) if (ln[k] != null) it[k] = ln[k];
    Object.assign(it, { uid, count: n, added: ln.added ?? null, src: null });
    out.push(it);
  }
  return out;
}

// The collection was lost and sync_session has put the log cards back (one copy each): bring every count to the sum of
// the logs and add the copies that came by hand. -> number of entries changed.
export function repair(coll, logs, bookings) {
  const want = expected(coll.items, logs, bookings);
  let n = 0;
  const keep = [];
  for (const it of coll.items) {
    const w = want.get(keyOf(it));
    if (w === undefined || w === int(it.count ?? 1)) { keep.push(it); continue; }
    n += 1;
    if (w > 0) { it.count = w; keep.push(it); }
    else if (it.src) coll.hidden.add(it.src);
  }
  const have = new Set(keep.map(it => it.uid));
  for (const it of handItems(logs, bookings, have)) { keep.push(it); n += 1; }
  coll.items = keep;
  coll.rev = (coll.rev || 0) + 1;
  return n;
}
