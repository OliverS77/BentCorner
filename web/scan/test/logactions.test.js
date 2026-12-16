// Step 3a (Logs): logic/logactions.js and scansession.endAsk against the desktop's Logs tab (app.py stats_* / sess_* /
// trash_*): the switch "in the library", a card / a pack out and back, "To the trash" keep / incl. cards, the trash tab
// (restore, for good, empty, 60 days), as a deck / as a list, "End log …" with its four answers – and after every step
// the library is the sum of its logs (logsum).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as L from "../logic/logactions.js";
import * as Sess from "../scansession.js";
import * as S from "../logic/sessions.js";
import * as trash from "../logic/trash.js";
import * as logsum from "../logic/logsum.js";
import * as decks from "../logic/decks.js";
import { Collection } from "../logic/collection.js";
import { addCopy, removeCopy } from "../logic/copies.js";
import * as conditions from "../logic/conditions.js";
import { memStore } from "./fakes.js";

conditions.bind({});
function appStore() {
  const st = memStore();
  const put = st.put.bind(st);
  st.put = (c, o) => put(c, { ...o, id: c === "items" ? o.uid : o.id });
  st.putMany = async (c, list) => { for (const o of list) await st.put(c, o); };
  return st;
}
const CARDS = new Map([
  ["a_0", { id: "a_0", name: "Bolt", set: "lea", number: "1", finishes: ["nonfoil", "foil"], eur: 1, eur_foil: 5, img: "" }],
  ["b_0", { id: "b_0", name: "Shock", set: "m10", number: "2", finishes: ["nonfoil"], eur: 0.5, eur_foil: null, img: "" }],
]);
const api = { get: id => CARDS.get(id) || null, langsOf: () => ["en"], lacksLanguage: () => false };
const scanned = id => ({ id, name: CARDS.get(id).name, set: CARDS.get(id).set, number: CARDS.get(id).number, lang: "en" });

const items = async st => (await Collection.load(st)).items;
const copies = async st => (await items(st)).reduce((n, it) => n + Math.trunc(Number(it.count ?? 1)), 0);
const sumOk = async st => logsum.diff(await items(st), await S.loadAll(st, true), []).size === 0;

// a fresh store with one ended log of `ids` (in the library) -> [store, sid]
async function withLog(ids = ["a_0", "a_0", "b_0"], { packs = false } = {}) {
  const st = appStore();
  await Sess.openSession(st, "mtg", api, { defaultLang: () => "en" });
  if (packs) await Sess.setKind("packs");
  ids.forEach((id, i) => { if (packs && i === 1) Sess.apply(s => s.newPack()); Sess.count(scanned(id)); });
  const r = await Sess.endNow("Test", true);
  await Sess.saved();
  return [st, r.sid];
}

test("in the library: off takes the log's cards out (the log stays), on brings them back", async () => {
  const [st, sid] = await withLog();
  assert.equal(await copies(st), 3);
  assert.equal(await L.toggleLibrary(st, sid), "off");
  assert.equal(await copies(st), 0);
  assert.equal((await S.load(st, sid)).collection, false);
  assert.ok(await sumOk(st));
  assert.equal(await L.toggleLibrary(st, sid), "on");
  assert.equal(await copies(st), 3);
  assert.ok(await sumOk(st));
});

test("in the library: never for the running log or a By-hand day", async () => {
  const [st] = await withLog();
  assert.equal(await L.toggleLibrary(st, Sess.session().id), null);
  await addCopy(st, CARDS.get("b_0"));
  const day = (await S.loadAll(st)).find(d => d.info.kind === "manual");
  assert.equal(await L.toggleLibrary(st, day.id), null);
});

test("a card out of a log: into the trash, out of the library; restored: back in its place", async () => {
  const [st, sid] = await withLog();
  const id = await L.removeCard(st, sid, 0, 2);
  assert.equal((await S.load(st, sid)).packs[0].cards.length, 2);
  assert.equal(await copies(st), 2);
  assert.ok(await sumOk(st));
  const [row] = await L.trashRows(st);
  assert.deepEqual([row.id, row.kind, row.title], [id, "Karte aus Log", "Shock · Test"]);
  assert.equal(await L.restore(st, id), "ok");
  assert.deepEqual((await S.load(st, sid)).packs[0].cards.map(e => e.name), ["Bolt", "Bolt", "Shock"]);
  assert.equal(await copies(st), 3);
  assert.ok(await sumOk(st));
  assert.equal((await L.trashRows(st)).length, 0);
});

test("a pack out and back; merging packs keeps every card", async () => {
  const [st, sid] = await withLog(["a_0", "b_0", "b_0"], { packs: true });
  assert.equal((await S.load(st, sid)).packs.length, 2);
  const id = await L.deletePack(st, sid, 1, { tr: s => s === "Pack" ? "Pack" : s });
  assert.equal(await copies(st), 1);
  assert.ok(await sumOk(st));
  assert.equal(await L.restore(st, id), "ok");
  assert.equal(await copies(st), 3);
  await L.apply(st, sid, s => s.mergeIntoPrevious(1));
  const d = await S.load(st, sid);
  assert.deepEqual([d.packs.length, d.packs[0].cards.length], [1, 3]);
  assert.equal(await copies(st), 3);
  assert.ok(await sumOk(st));
});

test("+ and finish on a saved log: the library follows", async () => {
  const [st, sid] = await withLog(["a_0"]);
  await L.apply(st, sid, s => s.duplicate(0, 0));
  assert.equal(await copies(st), 2);
  await L.apply(st, sid, s => s.toggleFoil(0, 0));
  assert.equal((await items(st)).filter(it => it.foil).length, 1);
  assert.ok(await sumOk(st));
});

test("a card whose log is gone stays in the trash ('nolog')", async () => {
  const [st, sid] = await withLog();
  const id = await L.removeCard(st, sid, 0, 0);
  await L.toTrash(st, sid, "keep");
  await L.dropForGood(st, "log:" + sid);
  assert.equal(await L.restore(st, id), "nolog");
  assert.ok((await L.trashRows(st)).some(r => r.id === id));
});

test("to the trash, keep cards: hidden, the cards stay; restored: shown again", async () => {
  const [st, sid] = await withLog();
  assert.equal(await L.cardsInLibrary(st, sid), 3);
  await L.toTrash(st, sid, "keep");
  assert.equal((await S.loadAll(st)).some(d => d.id === sid), false);
  assert.equal(await copies(st), 3);
  assert.ok(await sumOk(st));
  const [row] = await L.trashRows(st);
  assert.deepEqual([row.id, row.kind, row.title], ["log:" + sid, "Log", "Test"]);
  assert.equal(await L.restore(st, row.id), "ok");
  assert.equal((await S.loadAll(st)).some(d => d.id === sid), true);
  assert.ok(await sumOk(st));
});

test("to the trash incl. cards: they leave the library; for good: nothing comes back", async () => {
  const [st, sid] = await withLog();
  await L.toTrash(st, sid, "drop");
  assert.equal(await copies(st), 0);
  assert.ok(await sumOk(st));
  await L.dropForGood(st, "log:" + sid);
  assert.equal(await S.load(st, sid), null);
  assert.equal(await copies(st), 0);
  assert.ok(await sumOk(st));
});

test("for good with kept cards: they stay – as lines in the day's By-hand log (the sum stays right)", async () => {
  const [st, sid] = await withLog();
  await L.toTrash(st, sid, "keep");
  await L.dropForGood(st, "log:" + sid, { tr: s => s });
  assert.equal(await S.load(st, sid), null);
  assert.equal(await copies(st), 3);
  const day = (await S.loadAll(st)).find(d => d.info.kind === "manual");
  assert.deepEqual(day.packs[0].cards.map(e => [e.delta, e.why]), [1, 1, 1].map(n => [n, "from a log deleted for good"]));
  assert.ok(await sumOk(st));
});

test("empty trash: entries and hidden logs, kept cards stay; 60 days: purge does the same", async () => {
  const [st, sid] = await withLog();
  const it = (await items(st))[0];
  await L.toTrash(st, sid, "keep");
  await addCopy(st, CARDS.get("b_0"));
  const lone = (await items(st)).find(x => !x.src);
  await removeCopy(st, lone.uid);
  assert.equal((await L.trashRows(st)).length, 2);
  await L.emptyTrash(st);
  assert.equal((await L.trashRows(st)).length, 0);
  assert.equal(await copies(st), 3);
  assert.ok((await items(st)).some(x => x.uid === it.uid));
  assert.ok(await sumOk(st));

  const [st2, sid2] = await withLog();
  await S.hide(st2, sid2, true, 1000);   // hidden long ago
  await L.purge(st2);
  assert.equal(await S.load(st2, sid2), null);
  assert.equal(await copies(st2), 3);
  assert.ok(await sumOk(st2));
});

test("restore: a removed library copy (copies.js) and a deck", async () => {
  const store = appStore();
  const it = await addCopy(store, CARDS.get("a_0"));
  const { trashId } = await removeCopy(store, it.uid);
  assert.equal(await L.restore(store, trashId), "ok");
  assert.equal(await copies(store), 1);
  const deck = decks.newDeck("D");
  await trash.put(store, "deck", "D", deck);
  const [row] = await L.trashRows(store);
  assert.equal(await L.restore(store, row.id), "ok");
  assert.equal((await decks.load(store)).length, 1);
});

test("as a deck: every card once, named after the log and its date", async () => {
  const [st, sid] = await withLog();
  const d = await S.load(st, sid);
  const deck = await L.toDeck(st, d);
  assert.equal(deck.name, "Test · " + L.dateText(d.started));
  assert.deepEqual(deck.cards.map(c => [c.sid, c.count]), [["a", 2], ["b", 1]]);
  assert.equal((await decks.load(st)).length, 1);
});

test("as a list: an own list with the exact prints counted", async () => {
  const [st, sid] = await withLog();
  const lid = await L.toList(st, await S.load(st, sid));
  const lists = await st.get("lists", "lists");
  assert.equal(lists.custom.find(x => x.id === lid).name, "Test");
  const wl = await st.get("lists", "wishlist");
  assert.deepEqual(wl.items.filter(w => w.list === lid).map(w => [w.name, w.count, w.set, w.number]),
                   [["Bolt", 2, "lea", "1"], ["Shock", 1, "m10", "2"]]);
});

test("End log …: into the collection / not, kept / into the trash (the desktop's four answers)", async () => {
  for (const [coll, keep, want, shown] of [[true, true, 2, true], [false, true, 0, true], [true, false, 2, false], [false, false, 0, false]]) {
    const st = appStore();
    await Sess.openSession(st, "mtg", api, { defaultLang: () => "en" });
    Sess.count(scanned("a_0")); Sess.count(scanned("b_0"));
    const r = await Sess.endAsk({ toCollection: coll, keep });
    await Sess.saved();
    assert.equal(await copies(st), want, `coll ${coll} keep ${keep}`);
    assert.equal((await S.loadAll(st)).some(d => d.id === r.sid), shown);
    assert.equal((await S.load(st, r.sid)).hidden?.kept ?? null, keep ? null : coll);
    assert.notEqual(Sess.session().id, r.sid, "a new log begins");
    assert.ok(await sumOk(st));
  }
});
