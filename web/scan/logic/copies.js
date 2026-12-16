// Changing the library by hand – the desktop's app.collection_add / collection_count / collection_change 1:1, in one
// place for every page (library, card sheet, compare …; legal: the library never writes the store itself):
//   addCopy     add copies – and a line in the day's "By hand" log (manual.js)
//   countCopy   set the number of copies (0 = take out: the entry goes into the trash for 60 days) – and a ±line
//   removeCopy  countCopy(…, 0)
//   removeCopies several copies out at once (the library's choice → "To the trash"): ONE trash entry, so they come back
//               together (qselect.trash), and a −line each
//   changeCopy  language / finish / foil / edition / condition of a copy: a scanned copy also in its log (Session.setCard
//               + noteEdit: the grey line under the log card), a copy without a log of its own as a line with delta 0
// The logs are the library's source (SYNC-PLAN §3b): every change leaves a line. As on the desktop the change itself
// comes first; a line that can't be written is logged, not thrown.
import { Collection } from "./collection.js";
import { Session, load as loadSession, save as saveSession } from "./sessions.js";
import * as manual from "./manual.js";
import * as trash from "./trash.js";
import * as conditions from "./conditions.js";
import { forGame } from "./finishes.js";

const warn = (what, e) => console.warn(what, e);

async function line(fn) {
  try { return await fn(); } catch (e) { warn("change by hand not recorded:", e); return null; }
}

// -> the new entry
export async function addCopy(store, card, { lang = "en", foil = false, count = 1, finish = null, edition = null, cond = null,
                                             game = "mtg" } = {}) {
  const coll = await Collection.load(store);
  const it = coll.add(card, lang, foil, count, finish, edition, cond);
  await coll.save(store);
  await line(() => manual.record(store, it, count, { game }));
  return it;
}

// -> the entry as it was, with trashId when it went into the trash (null if it isn't there)
export async function countCopy(store, uid, n, { game = "mtg" } = {}) {
  const coll = await Collection.load(store);
  const it = coll.get(uid);
  if (!it) return null;
  const before = { ...it };
  const trashId = n <= 0 ? await trash.put(store, "cards", it.name || "?", { items: [{ ...it }] }) : null;   // 60 days
  coll.set_count(uid, n);
  await coll.save(store);
  await line(() => manual.record(store, before, Math.max(0, Math.trunc(n)) - Math.trunc(Number(before.count ?? 1)), { game }));
  return { ...before, trashId };
}

export const removeCopy = (store, uid, opts = {}) => countCopy(store, uid, 0, opts);

// -> the trash entry's id (restoreCopy brings them all back) or null when none of them is there
export async function removeCopies(store, uids, title, { game = "mtg" } = {}) {
  const coll = await Collection.load(store);
  const its = uids.map(uid => coll.get(uid)).filter(Boolean).map(it => ({ ...it }));
  if (!its.length) return null;
  const trashId = await trash.put(store, "cards", title || its[0].name || "?", { items: its });   // 60 days
  for (const it of its) coll.set_count(it.uid, 0);
  await coll.save(store);
  for (const it of its) await line(() => manual.record(store, it, -Math.trunc(Number(it.count ?? 1)), { game }));
  return trashId;
}

// patch: {lang, foil, finish, edition ("" = none), cond: {cond, grade_by, grade, cond_note}} -> {item, changes} or null
export async function changeCopy(store, uid, patch = {}, { game = "mtg", finishes = null } = {}) {
  const coll = await Collection.load(store);
  const item = coll.get(uid);
  if (!item) return null;
  const F = finishes || forGame(game);
  const { lang = null, foil = null, finish = null, edition = null, cond = null } = patch;
  const fields = {};
  if (cond !== null) {
    const tmp = { ...item };
    conditions.apply(tmp, cond.cond, cond.grade_by ?? null, cond.grade ?? null, cond.cond_note ?? null);
    for (const k of ["cond", "grade_by", "grade", "cond_note"]) fields[k] = tmp[k] ?? null;
  }
  if (lang !== null) fields.lang = lang;
  if (finish !== null) {
    const tmp = { ...item };
    if (F.apply(tmp, finish)) Object.assign(fields, { finish: tmp.finish, foil: tmp.foil });
  } else if (foil !== null) fields.foil = !!foil;
  if (edition !== null) fields.edition = edition || null;
  const changes = {};
  for (const [k, v] of Object.entries(fields)) if ((item[k] ?? null) !== v) changes[k] = [item[k] ?? null, v];
  coll.update(uid, fields);
  await coll.save(store);
  const src = item.src;
  if (!src) {   // no log of its own: a line in the day's "By hand" log
    if (Object.keys(changes).length) await line(() => manual.recordEdit(store, { ...item, ...fields }, changes, { game }));
    return { item: coll.get(uid), changes };
  }
  const i = src.indexOf("/");
  const sid = src.slice(0, i), added = Number(src.slice(i + 1));
  if (!Number.isFinite(added)) return { item: coll.get(uid), changes };
  await line(async () => {   // the log the copy came from (an ended one: the running log isn't in the library)
    const d = await loadSession(store, sid);
    if (!d) return;
    const s = new Session([], d, { game, finishes: F, conditions: { default: conditions.deflt, nextKey: conditions.nextKey,
                                                                    apply: conditions.apply, fields: conditions.fields } });
    if (s.setCard(added, { lang, foil, finish, edition, cond })) {
      s.noteEdit(added, changes);
      await saveSession(store, { ...d, ...s.toDict() });   // fields the Session doesn't carry (hidden, gone) stay
    }
  });
  return { item: coll.get(uid), changes };
}

// "Undo" of removeCopy / restoring a card from the trash: the entry comes back as it was (same uid) and a +line says so
// (SYNC-PLAN §3b gap list: a restore without a line made a later undo of the −line count twice). -> the entry or null
export async function restoreCopy(store, trashId, { game = "mtg" } = {}) {
  const e = await trash.take(store, trashId);
  if (!e || e.kind !== "cards") return null;
  const coll = await Collection.load(store);
  const back = [];
  for (const it of (e.data && e.data.items) || []) {
    if (coll.get(it.uid)) continue;
    coll.restore_items([it]);
    if (it.src) coll.hidden.delete(it.src);
    back.push(it);
  }
  await coll.save(store);
  for (const it of back) await line(() => manual.record(store, it, Math.trunc(Number(it.count ?? 1)), { game, why: "restored" }));
  return back[0] || null;
}
