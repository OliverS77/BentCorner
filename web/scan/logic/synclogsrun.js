// The collection in the sync on this device (SYNC-LOGS §3b) – the web's counterpart of the desktop's syncrun unit "logs"
// (performance, desk-logsync 2f687530), on top of logic/synclogs.js. Per game ONE unit: its logs ("sessions", hidden
// ones too), bookings, collection entries ("items") and the "hidden" set; kinds "<game>/logs|logrows|bookings|trademarks".
//
//   record     explode the game against its shadow (the last explode) -> ops. Saving a log, the collection or a booking
//              only asks for a run soon (store.js: bc-syncop) – no explode per scanned card.
//   seed       the first run of a game: the transition once (spread, the „By hand“ logs and logs whose id the vault has
//              from another device get "_<dev>", old hand lines their finish/edition – a silent backup first, all as
//              one write), then this device's logs against the vault like syncops.seedOps (unknown there -> create,
//              different -> the difference, only there -> untouched); shadow = the local explode.
//   writeBack  after foreign changes: the view from the State; the same content -> nothing. Else implode (never a log
//              still running here), logs taken over/deleted, bookings replaced, the collection recomputed (reconcile),
//              all as ONE write; shadow = the explode of what was written.
//
// io (store.js – one IndexedDB transaction each; test/fakes for the tests):
//   read(game)                   -> {logs, bookings, items, hidden: Set, stamp}
//   commit(game, puts, dels, stamp) -> true, or false if the game's documents changed since read (then: next run)
//   ops(fn)                      fn(clock) -> ops, synchronously; io stores them (sync_ops) with the clock in ONE transaction
//                                (more than SNAP_OPS of a kind: its snap marker too, like store.js)
//   meta(key) / setMeta(key, v)  this device's bookkeeping (shadow per game, seeded, ready, backup) – never synced
//   backup(game, data)           a silent copy before the transition changes saved logs (once per game)
import * as L from "./synclogs.js";
import { diffOps } from "./syncops.js";
import { sessionStats } from "./sessions.js";

export const COLLS = ["sessions", "items", "hidden", "bookings"];   // what one game's unit reads and writes
export const isLogKind = c => L.KINDS.includes(c.slice(c.indexOf("/") + 1)) && !c.startsWith("*/");
const VARIANT = ["finish", "edition", "grade_by", "grade", "cond_note"];   // manual.VARIANT
const shadowKey = game => `logs_shadow:${game}`;
const kindsOf = (game, x) => L.KINDS.map(k => [`${game}/${k}`, x[k] || {}]);

const explodeOf = data => L.explode(data.logs, data.bookings, data.items);

// shadow.fill_variant: old lines by hand without finish/edition/grading get the value the copy had right after the
// line (the "before" of the next edit of that field, else the entry's value now). Only empty fields, never overwritten.
export function fillVariant(items, logs) {
  const byUid = new Map(items.map(it => [it.uid, it]));
  const hand = [];
  for (const d of logs) {
    if ((d.info || {}).kind !== "manual") continue;
    for (const pk of d.packs || []) for (const ln of pk.cards || []) if (ln.uid) hand.push([ln, d]);
  }
  hand.sort((a, b) => (a[0].added || 0) - (b[0].added || 0));
  const changed = [];
  hand.forEach(([ln, d], i) => {
    const it = byUid.get(ln.uid);
    if (!it || (ln.delta || 0) < 0) return;
    for (const k of VARIANT) {
      if (ln[k] || !it[k]) continue;
      const later = hand.slice(i + 1).find(x => x[0].uid === ln.uid && k in (x[0].edit || {}));
      const val = later ? later[0].edit[k][0] : it[k];
      if (val) {
        ln[k] = val;
        if (!changed.includes(d.id)) changed.push(d.id);
      }
    }
  });
  return changed;
}

// ---------- the documents of one game: before -> after as puts and deletions ----------
const plain = d => { const { _t, ...o } = d || {}; return o; };
const same = (a, b) => JSON.stringify(sortDeep(a)) === JSON.stringify(sortDeep(b));
const sortDeep = v => (Array.isArray(v) ? v.map(sortDeep) : v && typeof v === "object"
  ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sortDeep(v[k])])) : v);

function asDocs(data, game) {
  const withStats = d => ({ ...d, stats: sessionStats(d.packs || [], d.info || {}, game) });
  return {
    sessions: new Map(data.logs.map(d => [d.id, d])),
    bookings: new Map(data.bookings.map(b => [b.id, b])),
    items: new Map(data.items.map(it => [String(it.uid), it])),
    hidden: new Map([...data.hidden].map(s => [s, { id: s }])),
    stats: withStats,
  };
}
export function changes(before, after, game) {
  const a = asDocs(before, game), b = asDocs(after, game);
  const puts = [], dels = [];
  for (const c of COLLS) {
    for (const [k, doc] of b[c]) if (!a[c].has(k) || !same(plain(a[c].get(k)), plain(doc))) puts.push([c, c === "sessions" ? b.stats(plain(doc)) : plain(doc)]);
    for (const k of a[c].keys()) if (!b[c].has(k)) dels.push([c, k]);
  }
  return { puts, dels };
}
const copy = data => ({ logs: structuredClone(data.logs), bookings: structuredClone(data.bookings), items: structuredClone(data.items),
                        hidden: new Set(data.hidden), stamp: data.stamp });

// ---------- record ----------
// -> number of ops (0 also when the game isn't seeded yet: seed() first)
export async function record(io, game) {
  if (!(await io.meta(`logs_seeded:${game}`))) return 0;
  const data = await io.read(game);
  const now = explodeOf(data), old = (await io.meta(shadowKey(game))) || {};
  let n = 0;
  await io.ops(clock => {
    const ops = [];
    for (const [c, ents] of kindsOf(game, now)) ops.push(...diffOps(clock, c, old[c.slice(c.indexOf("/") + 1)] || {}, ents));
    n = ops.length;
    return ops;
  });
  if (n) await io.setMeta(shadowKey(game), now);
  return n;
}

// ---------- the transition (once per game) ----------
// -> true if documents changed. Throws if the backup can't be made (then nothing changed).
export async function transition(io, game, { dev, vaultLogs = {} }) {
  if (await io.meta(`logs_ready:${game}`)) return false;
  const before = await io.read(game);
  const data = copy(before);
  L.spread(data.logs, data.items, data.hidden, data.bookings);
  for (const d of [...data.logs]) {
    const sid = d.id;
    if (!dev || sid.endsWith("_" + dev)) continue;
    if (sid.startsWith("manual_") || (sid in vaultLogs && vaultLogs[sid]?.started !== L.ms(d.started)))
      L.renameLog(data.logs, data.items, data.hidden, data.bookings, sid, `${sid}_${dev}`);
  }
  fillVariant(data.items, data.logs);
  const { puts, dels } = changes(before, data, game);
  if (puts.length || dels.length) {
    if (!(await io.meta(`logs_backup:${game}`))) {
      await io.backup(game, before);
      await io.setMeta(`logs_backup:${game}`, Date.now());
    }
    if (!(await io.commit(game, puts, dels, before.stamp))) return null;   // changed meanwhile: the next run
  }
  await io.setMeta(`logs_ready:${game}`, 1);
  return !!(puts.length || dels.length);
}

// ---------- seed ----------
// the first run of a game: transition, then the local entries against the vault's state. -> ops made (null: retry)
export async function seed(io, game, state, { dev }) {
  const vaultLogs = state.view(`${game}/logs`);
  if ((await transition(io, game, { dev, vaultLogs })) === null) return null;
  const data = await io.read(game);
  const local = explodeOf(data);
  let n = 0;
  await io.ops(clock => {
    const ops = [];
    for (const [c, ents] of kindsOf(game, local)) {
      const have = {};
      for (const k of Object.keys(ents)) {
        if (!state.present(c, k)) continue;
        have[k] = Object.fromEntries(Object.entries(state.value(c, k)).filter(([, v]) => v !== null && v !== undefined));
      }
      ops.push(...diffOps(clock, c, have, ents));
    }
    n = ops.length;
    return ops;
  });
  await io.setMeta(shadowKey(game), local);
  await io.setMeta(`logs_seeded:${game}`, 1);
  return n;
}

// ---------- write back ----------
// view(kind) -> State.view("<game>/<kind>"). -> true if documents changed, false if nothing to do, null: changed
// meanwhile (the next run tries again)
export async function writeBack(io, game, view, { cardOf = null } = {}) {
  if (!(await io.meta(`logs_seeded:${game}`))) return false;
  const before = await io.read(game);
  const v = Object.fromEntries(L.KINDS.map(k => [k, view(`${game}/${k}`)]));
  const local = explodeOf(before);
  if (L.KINDS.every(k => sameContent(local[k], v[k]))) return false;
  const data = copy(before);
  const running = data.logs.filter(d => !d.ended).map(d => d.id);
  const r = L.implode(data.logs, data.bookings, data.items, v, { cardOf, skip: running });
  const byId = new Map(data.logs.map(d => [d.id, d]));
  for (const [sid, d] of Object.entries(r.changed)) byId.set(sid, d);
  for (const sid of r.deleted) byId.delete(sid);
  data.logs = [...byId.values()];
  if (r.bookings !== null) data.bookings = r.bookings;
  L.reconcile(data.items, data.hidden, L.library(v), v, data.logs, { cardOf });
  const { puts, dels } = changes(before, data, game);
  if (puts.length || dels.length) {
    if (!(await io.commit(game, puts, dels, before.stamp))) return null;
  }
  await io.setMeta(shadowKey(game), explodeOf(data));
  return !!(puts.length || dels.length);
}
// the same content per kind (JSON texts compared parsed – synclogs.implode does the same)
function sameContent(a, b) {
  const norm = x => JSON.parse(JSON.stringify(x ?? {}), (k, val) => (["info", "doc", "item"].includes(k) && typeof val === "string" ? safe(val) : val));
  return L.text(norm(a)) === L.text(norm(b));
}
const safe = t => { try { return JSON.parse(t); } catch { return t; } };

// the games of the unit: those with documents here AND those the vault has logs of – a phone that just coupled has none
// of its own yet, the PC's collection must still come (found in the PC↔web round 07.11.)
export function gamesOf(local, state) {
  const vault = Object.keys(state?.kinds || {}).filter(isLogKind).map(c => c.slice(0, c.indexOf("/")));
  return [...new Set([...local, ...vault])].sort();
}

// ---------- one exchange (logic/sync.js): before sending, and after the State has everything ----------
// every game: seeded -> its changes since the shadow as ops, else the first run (transition + seed against the State).
// A game that fails (no backup possible …) stays as it is and is tried again next time; the others go on.
export async function beforeSend(io, games, state, { dev }) {
  let n = 0;
  for (const g of games) {
    try { n += (await io.meta(`logs_seeded:${g}`)) ? await record(io, g) : (await seed(io, g, state, { dev })) || 0; }
    catch (e) { console.warn("sync: the collection of", g, "not now:", e?.message || e); }
  }
  return n;
}
// every seeded game: what the State says back into its documents. -> the games written
export async function afterExchange(io, games, view, { cardOf = () => null } = {}) {
  const out = [];
  for (const g of games) {
    try { if (await writeBack(io, g, view, { cardOf: cardOf(g) })) out.push(g); }
    catch (e) { console.warn("sync: writing back the collection of", g, "not now:", e?.message || e); }
  }
  return out;
}

// ---------- after an undo with the sync on (SYNC-LOGS §5, the desktop's app.logs_fields_check) ----------
// Undo writes the collection back, not its logs – without lines the next sync would bring the undone change back. So
// what differs from the logs becomes lines: a copy by hand gets an edit line ("undone"), a scanned copy its old value
// in its log card again (the newer write wins everywhere). Counts are logsCheck's business (manual.closeGap).
// -> [[uid key, fields]] for edit lines and [[log id, µs, fields]] for log cards – the caller writes them.
export function undoneFields(items, logs, bookings) {
  const lib = L.library(L.explode(logs, bookings, items));
  const seen = new Set(), hand = [], cards = [];
  for (const it of items) {
    const k = L.libKey(it);
    if (seen.has(k) || !lib[k]) continue;
    seen.add(k);
    const have = L.fieldsOf(it), want = lib[k], diff = {};
    for (const f of L.SYNC_FIELDS) if (have[f] !== want[f]) diff[f] = [want[f], have[f]];
    if (!Object.keys(diff).length) continue;
    if (k.startsWith("uid:")) hand.push([it, diff]);
    else {
      const i = k.lastIndexOf("|");
      cards.push([k.slice(0, i), Number(k.slice(i + 1)), Object.fromEntries(Object.entries(diff).map(([f, v]) => [f, v[1]]))]);
    }
  }
  return { hand, cards };
}
