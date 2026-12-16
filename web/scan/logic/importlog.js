// An import into your own collection, as on the desktop (ui/importview.py do_collection): its own log of kind "import"
// ("Import: file") – listed under Logs & stats, removable there like any log, not counted in the statistics; its cards
// come into the library through Collection.sync_session like every log's. The same dict as the desktop's
// data/sessions/import_<date>.json, so it travels with the logs (SYNC-PLAN §3b).
//
// rows: [{card, lang, foil, count, cond}] – card = a full card row (cards.js), cond = a condition key or null.
import { Session, save as saveSession, load as loadSession, priceOf } from "./sessions.js";
import { Collection } from "./collection.js";
import { now as timeNow, stamp } from "./py.js";
import { newId } from "./synclogs.js";   // new log ids carry the device id while the sync is on (SYNC-LOGS §2)

// -> the log dict (not saved). title: "Import: <file>" in the user's language (the page builds it).
export async function buildImportLog(store, rows, title, { game = "mtg", now = timeNow() } = {}) {
  let sid = newId("import_" + stamp(now));
  while (await loadSession(store, sid)) sid += "b";
  const entries = [];
  const lang = new Session([], null, { game });   // only for setLang (img / img_en as on the desktop)
  for (const { card, lang: lg, foil, count, cond } of rows) {
    for (let k = 0; k < Math.max(1, Math.trunc(Number(count) || 1)); k++) {
      const e = { ...card, foil: !!foil, added: now + entries.length * 0.001 };   // unique per copy
      e.cond = cond || "near_mint";   // from the file – otherwise Near Mint (as before)
      delete e.thumb;
      lang.setLang(e, lg || "en");
      e.price = priceOf(e);
      entries.push(e);
    }
  }
  const sess = new Session([], { id: sid, started: now, ended: now, collection: true,
                                 info: { title, import: true, kind: "import", pack_type: "import" },
                                 packs: [{ opened: now, cards: entries, type: "import" }] }, { game });
  return sess.toDict();
}

// Save the import log and bring its cards into the library. -> {sid, n}
export async function importIntoCollection(store, rows, title, opts = {}) {
  const d = await buildImportLog(store, rows, title, opts);
  await saveSession(store, d);
  const coll = await Collection.load(store);
  if (coll.sync_session(d)) await coll.save(store);
  return { sid: d.id, n: d.packs[0].cards.length };
}
