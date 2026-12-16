// The parts of logic/sessions.js that came with "the logs are the library's source" and the log language – the same
// cases as the desktop's tests (test_scan_lang.py, sessions.py hide/unhide/load_all/due_for_good, core.put_back and
// note_edit).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../logic/sessions.js";
import { memStore } from "./fakes.js";

const card = kw => ({ id: "dp1-103_0", name: "Turtwig", set: "DP1", number: "103", finishes: ["nonfoil"], eur: 0.2,
                      eur_foil: null, img: "x.jpg", ...kw });
let t = 1000;
const sess = (opts = {}) => new S.Session([], null, { now: () => (t += 1), ...opts });

test("log language: all languages keeps the default", () => {
  const s = sess();
  s.addManual(card());
  assert.equal(s.current.lang, "en");
});

test("log language: new cards come in it", () => {
  const s = sess();
  s.setInfo({ scan_lang: "de" });
  s.addManual(card());
  assert.equal(s.current.lang, "de");
});

test("log language: a print that doesn't exist in it keeps the default", () => {
  const s = sess({ lacksLanguage: (st, nr, lg) => st === "PROMO" && lg === "de" });
  s.setInfo({ scan_lang: "de" });
  s.addManual(card({ set: "PROMO" }));
  assert.equal(s.current.lang, "en");
  assert.equal(s.scanLangFor(card()), "de");
});

test("log language: a read or Asian language wins", () => {
  const s = sess();
  s.setInfo({ scan_lang: "de" });
  s.addManual(card(), null, "fr");
  assert.equal(s.current.lang, "fr");
  s.addManual(card({ id: "sv1-1_0", plang: "ja" }));
  assert.equal(s.current.lang, "ja");
});

test("putBack: the very same entry back at its place", () => {
  const s = sess();
  for (const n of ["1", "2", "3"]) s.addManual(card({ number: n }));
  const e = s.packs[0].cards[1];
  s.removeEntry(e);
  s.putBack(e, 1, 0);
  assert.deepEqual(s.packs[0].cards.map(x => x.number), ["1", "2", "3"]);
  assert.equal(s.packs[0].cards[1], e);
  s.putBack({ number: "x" }, 99, 0);   // past the end: at the end
  assert.equal(s.packs[0].cards.at(-1).number, "x");
  const rev = s.rev;
  s.putBack({ number: "y" }, 0, 5);    // no such pack: nothing
  assert.equal(s.rev, rev);
});

test("noteEdit: a grey line under the log card", () => {
  const s = sess();
  s.addManual(card());
  const added = s.current.added;
  assert.equal(s.noteEdit(added, {}), false);
  assert.equal(s.noteEdit(-1, { lang: ["en", "de"] }), false);
  assert.equal(s.noteEdit(added, { lang: ["en", "de"] }), true);
  const [ed] = s.packs[0].cards[0].edits;
  assert.deepEqual(ed.changes, { lang: ["en", "de"] });
  assert.equal(typeof ed.t, "number");
  assert.ok(s.toDict().packs[0].cards[0].edits, "goes into the saved log");
});

test("trash: hide keeps the log, load_all leaves it out, include_hidden and hiddenAll show it", async () => {
  const store = memStore();
  await S.save(store, { id: "a", started: 1, ended: 2, packs: [] });
  await S.save(store, { id: "b", started: 2, ended: 3, collection: true, packs: [] });
  const d = await S.hide(store, "b", false, 5000);
  assert.deepEqual(d.hidden, { at: 5000, kept: false });
  assert.equal(d.collection, false, "not kept: out of the library");
  assert.deepEqual((await S.loadAll(store)).map(x => x.id), ["a"]);
  assert.deepEqual((await S.loadAll(store, true)).map(x => x.id), ["b", "a"]);
  await S.hide(store, "a", true, 6000);
  const a = await S.load(store, "a");
  assert.deepEqual(a.hidden, { at: 6000, kept: true });
  assert.ok(!("collection" in a) || a.collection !== false, "kept: still counts for the library");
  assert.deepEqual((await S.hiddenAll(store)).map(x => x.id), ["a", "b"], "newest hidden first");
  assert.equal(await S.hide(store, "nope", true), null);
});

test("trash: unhide brings it back; due for good after 60 days, oldest first", async () => {
  const store = memStore();
  for (const [id, at] of [["x", 100], ["y", 50], ["z", 9e9]]) {
    await S.save(store, { id, started: 1, ended: 2, packs: [] });
    await S.hide(store, id, true, at);
  }
  const now = 100 + S.HIDE_DAYS * 86400 + 1;
  assert.deepEqual((await S.dueForGood(store, now)).map(x => x.id), ["y", "x"]);
  await S.unhide(store, "y");
  assert.ok(!(await S.load(store, "y")).hidden);
  assert.deepEqual((await S.dueForGood(store, now)).map(x => x.id), ["x"]);
  assert.equal(await S.unhide(store, "nope"), null);
});

test("latestOpen never resumes a log from the trash", async () => {
  const store = memStore();
  await S.save(store, { id: "r", started: 5, ended: null, packs: [{ cards: [{ id: "c" }] }] });
  await S.hide(store, "r", true, 7);
  assert.equal(await S.latestOpen(store), null);
});

test("import log: one log of kind import, a copy per count, condition from the file or Near Mint, into the library", async () => {
  const { importIntoCollection, buildImportLog } = await import("../logic/importlog.js");
  const st = memStore();
  const put = st.put.bind(st);
  st.put = (c, o) => put(c, { ...o, id: c === "items" ? o.uid : o.id });   // store.js keys items by uid
  st.putMany = async (c, list) => { for (const o of list) await st.put(c, o); };
  const c = card({ eur: 1, eur_foil: 3 });
  const now = 1762084800;
  const r = await importIntoCollection(st, [{ card: c, lang: "de", foil: true, count: 2, cond: "excellent" },
                                            { card: c, count: 1 }], "Import: test.csv", { now });
  assert.equal(r.n, 3);
  const d = await S.load(st, r.sid);
  assert.ok(r.sid.startsWith("import_"));
  assert.deepEqual([d.info.kind, d.info.import, d.collection, d.ended], ["import", true, true, now]);
  assert.deepEqual(d.packs[0].cards.map(e => [e.lang, e.foil, e.cond, e.price]),
                   [["de", true, "excellent", 3], ["de", true, "excellent", 3], ["en", false, "near_mint", 1]]);
  assert.equal(S.isImport(d), true);
  assert.equal(S.countsInStats(d), false);
  assert.equal((await st.all("items")).length, 3);
  const again = await buildImportLog(st, [{ card: c, count: 1 }], "x", { now });
  assert.equal(again.id, r.sid + "b", "same second: its own id");
});
