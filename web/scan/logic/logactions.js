// What you can do with a saved log (the desktop's Logs tab, app.py stats_* / sess_* / trash_*, 1:1):
//   inLibrary / toggleLibrary   the switch "in the library" (sess_in_library, sess_toggle_library)
//   apply                       change a saved log and let the library follow (stats_apply)
//   removeCard / deletePack     out of the log, into the trash ("sesscard" / "sesspack") – Undo brings them back
//   toTrash / tradeOf           "To the trash" (keep cards / incl. cards), a trade's log: bookings.cancel instead
//   toDeck / toList             the log's cards as a deck (deck_from_session) / an own list (session_to_list)
//   trashRows / restore / dropForGood / emptyTrash / purge   the trash tab (qsessions._make_trash, trash_restore,
//                               log_for_good, trash_empty, logs_purge)
// The running log is not changed here: it lives in the scan screen (scansession.js) – its next card would write the old
// state back. The page passes `running` (sid -> a function that applies fn to the running Session) where it matters.
// The logs are the library's source (SYNC-PLAN §3b): after every function here the library is the sum of its logs.
import { Collection, scryfallId } from "./collection.js";
import * as S from "./sessions.js";
import * as trash from "./trash.js";
import * as manual from "./manual.js";
import * as bookings from "./bookings.js";
import * as decks from "./decks.js";
import { restoreCopy } from "./copies.js";
import { Trade } from "./trade.js";
import { now as timeNow } from "./py.js";
import { forGame } from "./finishes.js";
import * as conditions from "./conditions.js";

const EN = s => s;

// "12.03.2026" – the desktop's time.strftime("%d.%m.%Y") (titles in the trash, deck and list names)
export function dateText(t) {
  const d = new Date((t || timeNow()) * 1000), p = n => String(n).padStart(2, "0");
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
}
// _sess_title: the log's title, else its date
export const titleOf = d => ((d.info || {}).title || "").trim() || dateText(d.started);

// ---------- in the library ----------
export const inLibrary = (coll, sid) => coll.items.some(it => (it.src || "").startsWith(sid + "/"));

// -> "on" | "off" | null (running, by hand, gone). Taking out: the UI asks first (the desktop's question).
export async function toggleLibrary(store, sid, { game = "mtg" } = {}) {
  const d = await S.load(store, sid);
  if (!d || !d.ended || manual.isManual(d)) return null;
  const coll = await Collection.load(store);
  let on;
  if (inLibrary(coll, sid)) { coll.remove_session(sid); d.collection = false; on = false; }
  else { d.collection = true; coll.sync_session(d); on = true; }
  await S.save(store, d);
  await coll.save(store);
  return on ? "on" : "off";
}

// ---------- changing a saved log ----------
// the real finishes and conditions (as copies.js) – "F" on a Pokémon card goes Normal → Holo → Reverse
const sessOpts = (game, opts) => ({ game, finishes: forGame(game), conditions: { default: conditions.deflt, nextKey: conditions.nextKey,
                                    apply: conditions.apply, fields: conditions.fields }, ...opts });

// fn(Session) on a saved log -> fn's answer; the library follows when the log is in it (sync_collection)
export async function apply(store, sid, fn, { game = "mtg", sessionOpts = {} } = {}) {
  const d = await S.load(store, sid);
  if (!d) return undefined;
  const s = new S.Session([], d, sessOpts(game, sessionOpts));
  const out = fn(s);
  const nd = { ...d, ...s.toDict() };   // fields the Session doesn't carry (hidden …) stay
  await S.save(store, nd);
  if (nd.ended && nd.collection !== false) {
    const coll = await Collection.load(store);
    if (coll.sync_session(nd)) await coll.save(store);
  }
  return out;
}

// One card out of a log: into the trash first, then out (stats_remove_card). -> trash id or null
export async function removeCard(store, sid, pi, ci, { game = "mtg", running = null } = {}) {
  const d = await S.load(store, sid);
  const entry = d?.packs?.[pi]?.cards?.[ci];
  if (!entry) return null;
  const id = await trash.put(store, "sesscard", `${entry.name || "?"} · ${titleOf(d)}`, { sid, pi, ci, entry });
  if (running) running(s => s.undo(ci, pi));
  else await apply(store, sid, s => s.undo(ci, pi), { game });
  return id;
}

// A whole pack out (stats_delete_pack; the UI asks first). -> trash id or null
export async function deletePack(store, sid, pi, { game = "mtg", tr = EN, running = null } = {}) {
  const d = await S.load(store, sid);
  const pack = d?.packs?.[pi];
  if (!pack) return null;
  const id = await trash.put(store, "sesspack", `${tr("Pack")} ${pi + 1} · ${titleOf(d)}`, { sid, pi, pack });
  if (running) running(s => s.deletePack(pi));
  else await apply(store, sid, s => s.deletePack(pi), { game });
  return id;
}

// ---------- to the trash ----------
// The booking of a trade's log (its "Undo trade") or null
export async function tradeOf(store, sid) {
  return (await bookings.load(store)).find(b => b.session === sid || bookings.repairLog(b.id) === sid) || null;
}
// How many copies of the log are in the library (the question's "{n} cards from it are in your collection.")
export async function cardsInLibrary(store, sid) {
  const coll = await Collection.load(store);
  return coll.items.filter(it => (it.src || "").startsWith(sid + "/")).reduce((n, it) => n + Math.trunc(Number(it.count ?? 1)), 0);
}

// how: "keep" (the cards stay, the log keeps holding them) | "drop" (they leave the library, back with the log)
export async function toTrash(store, sid, how) {
  if (how === "drop") {
    const coll = await Collection.load(store);
    coll.remove_session(sid);
    await coll.save(store);
  }
  return S.hide(store, sid, how !== "drop");
}

// "Undo trade": the cards you gave come back, the ones you got leave (the log goes with it)
export async function undoTrade(store, bookingId) {
  const coll = await Collection.load(store);
  const ok = await bookings.cancel(store, coll, bookingId);
  if (ok) await coll.save(store);
  return ok;
}

// ---------- as a deck / as a list ----------
// deck_from_session: every card once, Commander when all packs are Commander decks. -> the deck or null
export async function toDeck(store, d, { game = "mtg", tr = EN, packs = null } = {}) {
  const chosen = (d.packs || []).filter((p, i) => packs === null || packs.includes(i));
  const cards = chosen.flatMap(p => p.cards || []).filter(e => !e.hidden);
  if (!cards.length) return null;
  const info = d.info || {};
  const name = [info.title || info.product, dateText(d.started)].filter(Boolean).join(" · ");
  const fmt = chosen.length && chosen.every(p => p.type === "commander") ? "commander" : (game === "mtg" ? "casual" : null);
  const deck = decks.newDeck(name || tr("Deck from log"), fmt, game);
  for (const e of cards) decks.addCard(deck, scryfallId(e.id), 1);
  await decks.save(store, deck);
  return deck;
}

// session_to_list: the exact prints (name, set, number, language, foil) counted, as an own list -> list id or null
export async function toList(store, d, { kind = "custom", tradeOpts = {} } = {}) {
  const entries = new Map();
  for (const p of d.packs || []) for (const e of p.cards || []) {
    if (e.hidden) continue;
    const k = JSON.stringify([e.name, String(e.set || "").toLowerCase(), String(e.number || ""), e.lang || "en", !!e.foil]);
    const x = entries.get(k) || entries.set(k, { name: e.name, set: String(e.set || "").toLowerCase() || null, number: e.number,
                                                 count: 0, lang: e.lang || "en", foil: !!e.foil, uid: null }).get(k);
    x.count += 1;
  }
  if (!entries.size) return null;
  const coll = await Collection.load(store);
  const t = await Trade.load(store, coll, tradeOpts);
  const lid = t.addList(kind, titleOf(d));
  t.putEntries(kind, lid, [...entries.values()], coll);
  await t.save();
  return lid;
}

// ---------- the trash tab ----------
export const TRASH_KINDS = { session: "Log", deck: "Deck", friend: "Freund", cards: "Karte", sesscard: "Karte aus Log",
                             sesspack: "Pack aus Log" };

// -> [{id, kind (desktop text, tr it), title, at}] newest first: the trash entries and the hidden logs ("log:<sid>")
export async function trashRows(store, { tr = EN } = {}) {
  const rows = (await trash.list(store)).map(([id, e]) => ({ id, kind: TRASH_KINDS[e.kind] || e.kind, title: e.title || "",
                                                               at: e.deleted || 0 }));
  for (const d of await S.hiddenAll(store)) {
    const title = manual.isManual(d) ? `${tr("By hand")} ${dateText(d.started)}` : titleOf(d);
    rows.push({ id: "log:" + d.id, kind: "Log", title, at: (d.hidden || {}).at || 0 });
  }
  return rows.map((r, i) => [r, i]).sort((a, b) => b[0].at - a[0].at || a[1] - b[1]).map(x => x[0]);
}

// Back in its place (restoreTrash / trash_restore). -> "ok" | "nolog" (its log is gone: stays in the trash) | "gone"
export async function restore(store, id, { game = "mtg", running = null, runningId = null } = {}) {
  if (id.startsWith("log:")) return (await S.unhide(store, id.slice(4))) ? "ok" : "gone";
  const peek = await store.get(trash.COLL, id);
  if (!peek) return "gone";
  if (peek.kind === "cards") return (await restoreCopy(store, id, { game })) ? "ok" : "gone";
  const { kind, data } = peek;
  if (!["session", "deck", "friend", "sesscard", "sesspack"].includes(kind)) return "gone";   // unknown: stays put
  if ((kind === "sesscard" || kind === "sesspack") && data.sid !== runningId && !(await S.exists(store, data.sid))) return "nolog";
  await trash.take(store, id);
  if (kind === "session") {
    const d = data.session;
    if (data.kept) d.collection = false;   // the cards are still (detached) in the collection – not twice
    await S.save(store, d);
    if (data.items && data.items.length) {
      const coll = await Collection.load(store);
      coll.restore_items(data.items);
      await coll.save(store);
    }
  } else if (kind === "deck") {
    await decks.save(store, data);
  } else if (kind === "friend") {
    const t = await Trade.load(store, null);
    t.saveFriend(data);
    await t.save();
  } else if (kind === "sesscard" || kind === "sesspack") {
    const putBack = s => {
      if (kind === "sesspack") s.packs.splice(Math.min(Math.max(0, data.pi), s.packs.length), 0, data.pack);
      else {
        if (!s.packs.length) s.packs.push({ opened: timeNow(), cards: [], type: null });
        const pk = s.packs[Math.min(Math.max(0, data.pi), s.packs.length - 1)];
        pk.cards.splice(Math.min(Math.max(0, data.ci), pk.cards.length), 0, data.entry);
      }
      s.rev += 1;
    };
    if (running && data.sid === runningId) running(putBack);
    else await apply(store, data.sid, putBack, { game });
  }
  return "ok";
}

// log_for_good: cards the hidden log still holds stay in the library – as lines in the day's "By hand" log first
export async function logForGood(store, sid, { game = "mtg", tr = EN } = {}) {
  const d = await S.load(store, sid);
  if (!d) return;
  if ((d.hidden || {}).kept && d.collection !== false) {
    const coll = await Collection.load(store);
    const held = coll.items.filter(it => (it.src || "").startsWith(sid + "/")).map(it => ({ ...it }));
    coll.detach_session(sid);
    await coll.save(store);
    for (const it of held) {
      try { await manual.record(store, { ...coll.get(it.uid), src: null }, Math.trunc(Number(it.count ?? 1)), { game, why: tr("from a log deleted for good") }); }
      catch (err) { console.warn("log for good: line", err); }
    }
  }
  await S.remove(store, sid);
}

// ✕ in the trash: for good
export async function dropForGood(store, id, opts = {}) {
  if (id.startsWith("log:")) await logForGood(store, id.slice(4), opts);
  else await trash.drop(store, id);
}

// "Empty trash" (the UI asks first): everything, the hidden logs too
export async function emptyTrash(store, opts = {}) {
  await trash.drop(store);
  for (const d of await S.hiddenAll(store)) await logForGood(store, d.id, opts);
}

// logs_purge: hidden longer than 60 days -> for good, oldest first
export async function purge(store, opts = {}) {
  for (const d of await S.dueForGood(store, opts.now)) await logForGood(store, d.id, opts);
}
