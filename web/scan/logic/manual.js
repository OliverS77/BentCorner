// collection/manual.py 1:1 – changes by hand as session entries: every card added to or taken out of the collection
// outside the scanner (library, card sheet …) becomes a line in the day's session of kind "manual" – one session per
// day ("Changed by hand · 27.10."), saved like every session (store collection "sessions", same format as the desktop's
// data/sessions/manual_<date>.json, so the logs travel between both).
//
// A line: the card as it was (name, set, number, language, finish …), its price at that moment, "delta" (+n added,
// -n taken out), "uid" of the collection entry and "added" (the line's own key, as in scan sessions). A removed entry
// also keeps the whole collection entry ("item") – so taking the removal back brings exactly that entry back.
//
// The collection is already changed when a line is written: these sessions never go into the collection themselves
// (info kind "manual", "collection": false; Collection.sync_session skips them). Each line can be taken back on its own
// (undo): it reverts exactly that change and says when the card has moved on since – then only with force.
// The texts of undo come in English through tr (the page passes its own t()).
import * as conditions from "./conditions.js";
import { CARD_KEYS, price } from "./collection.js";
import { sessionStats, load as loadSession, save as saveSession } from "./sessions.js";
import * as logsum from "./logsum.js";
import { freeAdded, newId } from "./synclogs.js";
import { now as timeNow, localDay } from "./py.js";

export const KIND = "manual";

export const dayId = (when = null) => newId("manual_" + localDay(when || timeNow()));

export const isManual = d => (d.info || {}).kind === KIND;

async function loadDay(store, sid, when) {
  const d = await loadSession(store, sid);
  if (d) return d;
  return { id: sid, started: when, ended: when, collection: false,
           info: { kind: KIND, title: "", active: true },
           packs: [{ opened: when, type: KIND, cards: [] }] };
}

// a whole "By hand" log (the migration log too): with its figures, like every session
export async function save(store, d, game = "mtg") {
  d.stats = sessionStats(d.packs, d.info, game);
  await saveSession(store, d);
}

const condOf = item => {
  const f = conditions.fields(item);
  return f && Object.keys(f).length ? f : { cond: item.cond || conditions.DEFAULT };
};

function cardLine(item) {
  const line = {};
  for (const k of CARD_KEYS) line[k] = item[k] ?? null;
  return line;
}

function append(cards, line) {
  line.added = freeAdded(cards, line.added);   // two changes in the same instant: +1 µs (its own row key in the sync)
  cards.push(line);
}

// One change by hand: collection entry `item` (as it is/was) changed by `delta` copies (+ added, - taken out).
// why: a short note shown under the line (e.g. "undone"). -> the line written (or null for delta 0).
export async function record(store, item, delta, { when = null, why = "", game = "mtg" } = {}) {
  delta = Math.trunc(Number(delta));
  if (!delta) return null;
  const now = when || timeNow();
  const d = await loadDay(store, dayId(now), now);
  const line = cardLine(item);
  Object.assign(line, { lang: item.lang || "en", foil: !!item.foil, uid: item.uid ?? null, delta, price: price(item),
                        added: now });
  if (item.src) line.src = item.src;   // a scanned card: the line belongs to its log card (logsum)
  for (const k of ["finish", "edition", "grade_by", "grade", "cond_note"]) if (item[k]) line[k] = item[k];
  Object.assign(line, condOf(item));
  if (delta < 0) line.item = { ...item };   // taken out: the whole entry, to bring it back as it was
  if (why) line.why = why;
  append(d.packs[0].cards, line);
  d.ended = Math.max(d.ended || now, now);
  await save(store, d, game);
  return line;
}

export async function lines(store, sid) {
  const d = await loadSession(store, sid);
  return d && d.packs && d.packs[0] ? [...(d.packs[0].cards || [])] : [];
}

const fmt = (s, kw) => s.replace(/\{(\w+)\}/g, (_, k) => kw[k]);
const EN = x => x;

// Take one line back. -> ["ok", ""] done, ["moved", why] the card moved on since (nothing done unless force), ["gone",
// why] nothing left to take back. The line leaves the session when done.
export async function undo(store, coll, sid, added, { force = false, tr = EN, game = "mtg" } = {}) {
  const d = await loadSession(store, sid);
  if (!d) return ["gone", tr("This change no longer exists.")];
  const cards = d.packs[0].cards;
  const line = cards.find(c => c.added === added);
  if (!line) return ["gone", tr("This change no longer exists.")];
  const delta = Math.trunc(Number(line.delta || 0));
  const it = line.uid ? coll.get(line.uid) : null;
  if (delta > 0) {   // added by hand: take those copies out again
    if (!it) return ["gone", tr("The card is no longer in your collection.")];
    const have = Math.trunc(Number(it.count ?? 1)), trade = Math.trunc(Number(it.trade || 0));
    const why = have < delta ? fmt(tr("Only {n} left in your collection."), { n: have })
      : trade > have - delta ? fmt(tr("{n} of them are marked for trading."), { n: trade }) : "";
    if (why && !force) return ["moved", why];
    coll.set_count(it.uid, Math.max(0, have - delta));
  } else {           // taken out by hand: bring them back
    if (it) coll.set_count(it.uid, Math.trunc(Number(it.count ?? 1)) - delta);
    else if (line.item) {
      const back = { ...line.item, count: -delta };
      coll.restore_items([back]);
      if (back.src) coll.hidden.delete(back.src);
    } else return ["gone", tr("The card can't be brought back.")];
  }
  cards.splice(cards.indexOf(line), 1);
  await save(store, d, game);
  return ["ok", ""];
}

// A copy without a log of its own changed (condition, language, foil …): a line with delta 0 and what changed
// ({field: [before, after]}) – the copies stay, the change is written down. -> the line.
export async function recordEdit(store, item, changes, { when = null, game = "mtg", why = "" } = {}) {
  if (!changes || !Object.keys(changes).length) return null;
  const now = when || timeNow();
  const d = await loadDay(store, dayId(now), now);
  const line = cardLine(item);
  const edit = {};
  for (const [k, v] of Object.entries(changes)) edit[k] = [...v];
  Object.assign(line, { lang: item.lang || "en", foil: !!item.foil, uid: item.uid ?? null, delta: 0, price: price(item),
                        added: now, edit });
  if (why) line.why = why;   // e.g. "undone" (the sync after an undo – synclogsrun.undoneFields)
  Object.assign(line, condOf(item));
  append(d.packs[0].cards, line);
  d.ended = Math.max(d.ended || now, now);
  await save(store, d, game);
  return line;
}

// Log cards a gap/migration log lists as gone ("gone", older: lines with uid "gone:…"): their src into "hidden", so
// sync_session doesn't bring them back.
export function hideGone(coll, log) {
  for (const src of log.gone || []) coll.hidden.add(src);
  for (const ln of log.packs[0].cards) {
    const src = (ln.item || {}).src;
    if (src && Math.trunc(Number(ln.delta || 0)) < 0 && String(ln.uid ?? "").startsWith("gone:")) coll.hidden.add(src);
  }
}

// What differs between the library and the sum of its logs (logsum.diff) becomes lines in the day's log, each with
// why. -> lines written.
export async function closeGap(store, coll, logs, bookings, why, { when = null, game = "mtg" } = {}) {
  const now = when || timeNow();
  const gapLog = logsum.migration(coll.items, logs, bookings, now);
  if (!gapLog) return 0;
  hideGone(coll, gapLog);
  const d = await loadDay(store, dayId(now), now);
  if (gapLog.gone) d.gone = [...new Set([...(d.gone || []), ...gapLog.gone])].sort();
  const cards = d.packs[0].cards;
  for (const ln of gapLog.packs[0].cards) {
    delete ln.migrated;
    ln.why = why;
    append(cards, ln);
  }
  d.ended = Math.max(d.ended || now, now);
  await save(store, d, game);
  return gapLog.packs[0].cards.length;
}
