// logic/copies.js (the desktop's app.collection_add / collection_count / collection_change) and logic/trash.js
// (datastore.trash_*): every change by hand leaves a line, a removed copy goes into the trash, a scanned copy's change
// lands in its log with the grey note – and after all of it the library is still the sum of its logs (logsum).
import { test } from "node:test";
import assert from "node:assert/strict";
import { addCopy, countCopy, removeCopy, changeCopy, restoreCopy } from "../logic/copies.js";
import * as trash from "../logic/trash.js";
import * as S from "../logic/sessions.js";
import * as logsum from "../logic/logsum.js";
import { Collection } from "../logic/collection.js";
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
const CARD = { id: "x_0", name: "Bolt", set: "lea", number: "1", finishes: ["nonfoil", "foil"], eur: 1, eur_foil: 4, img: "" };
const items = async st => (await Collection.load(st)).items;
const sumOk = async st => logsum.diff(await items(st), await S.loadAll(st, true), []).size === 0;

test("addCopy: into the library and a +line in the day's By-hand log", async () => {
  const st = appStore();
  const it = await addCopy(st, CARD, { lang: "de", count: 3 });
  assert.equal((await items(st))[0].count, 3);
  const [d] = await S.loadAll(st);
  assert.equal(d.info.kind, "manual");
  assert.deepEqual([d.packs[0].cards[0].delta, d.packs[0].cards[0].uid], [3, it.uid]);
  assert.ok(await sumOk(st));
});

test("countCopy / removeCopy: ±line, 0 = into the trash, the sum stays right", async () => {
  const st = appStore();
  const it = await addCopy(st, CARD, { count: 3 });
  await countCopy(st, it.uid, 1);
  assert.equal((await items(st))[0].count, 1);
  assert.ok(await sumOk(st));
  await removeCopy(st, it.uid);
  assert.equal((await items(st)).length, 0);
  const t = await trash.list(st);
  assert.equal(t.length, 1);
  assert.deepEqual([t[0][1].kind, t[0][1].title, t[0][1].data.items[0].uid], ["cards", "Bolt", it.uid]);
  assert.ok(await sumOk(st));
  const lines = (await S.loadAll(st))[0].packs[0].cards.map(l => l.delta);
  assert.deepEqual(lines, [3, -2, -1]);
  assert.equal(await countCopy(st, "nope", 1), null);
});

test("changeCopy, a copy added by hand: a line with delta 0 and what changed", async () => {
  const st = appStore();
  const it = await addCopy(st, CARD, { count: 1 });
  const r = await changeCopy(st, it.uid, { lang: "fr", finish: "foil", cond: { cond: "excellent" } });
  assert.deepEqual([r.item.lang, r.item.finish, r.item.foil, r.item.cond], ["fr", "foil", true, "excellent"]);
  assert.deepEqual(r.changes.lang, ["en", "fr"]);
  const last = (await S.loadAll(st))[0].packs[0].cards.at(-1);
  assert.deepEqual([last.delta, last.edit.lang], [0, ["en", "fr"]]);
  assert.ok(await sumOk(st));
});

test("changeCopy, a scanned copy: the change also in its log, with the grey note; the trash flag of the log stays", async () => {
  const st = appStore();
  const sess = new S.Session([], null, { now: () => 1762084800.5 });
  sess.addManual(CARD, null, "en");
  sess.ended = 1762084900;
  sess.to_collection = true;
  await S.save(st, { ...sess.toDict(), gone: [] });
  const c = new Collection();
  c.sync_session(sess.toDict());
  await c.save(st);
  const it = (await items(st))[0];
  const r = await changeCopy(st, it.uid, { lang: "de", cond: { cond: "graded", grade_by: "PSA", grade: "9" } });
  assert.equal(r.item.lang, "de");
  const d = await S.load(st, sess.id);
  const e = d.packs[0].cards[0];
  assert.deepEqual([e.lang, e.cond, e.grade_by, e.grade], ["de", "graded", "PSA", "9"]);
  assert.deepEqual(e.edits[0].changes.lang, ["en", "de"]);
  assert.deepEqual(d.gone, [], "fields the Session doesn't carry stay");
  assert.equal((await S.loadAll(st)).filter(S.isManual).length, 0, "no By-hand line for a scanned copy");
  assert.ok(await sumOk(st));
});

test("trash: take brings an entry out, drop deletes, old ones go after 60 days", async () => {
  const st = appStore();
  const a = await trash.put(st, "cards", "A", { items: [] }, 1000);
  const b = await trash.put(st, "deck", "B", {}, 1000);
  assert.notEqual(a, b);
  assert.equal(a, "1000000-cards");
  assert.deepEqual((await trash.take(st, a)).title, "A");
  assert.equal(await trash.take(st, a), null);
  assert.equal((await trash.list(st, 1000 + trash.TRASH_DAYS * 86400 + 1)).length, 0, "too old: gone");
  await trash.put(st, "cards", "C", {}, 5);
  await trash.drop(st);
  assert.equal((await trash.list(st, 10)).length, 0);
});

test("restoreCopy (Undo of ✕): the same entry back, a +line, the sum stays right", async () => {
  const st = appStore();
  const it = await addCopy(st, CARD, { count: 2 });
  const gone = await removeCopy(st, it.uid);
  assert.ok(gone.trashId);
  const back = await restoreCopy(st, gone.trashId);
  assert.equal(back.uid, it.uid);
  assert.equal((await items(st))[0].count, 2);
  assert.equal((await trash.list(st)).length, 0);
  const lines = (await S.loadAll(st))[0].packs[0].cards;
  assert.deepEqual(lines.map(l => [l.delta, l.why || ""]), [[2, ""], [-2, ""], [2, "restored"]]);
  assert.ok(await sumOk(st));
  assert.equal(await restoreCopy(st, gone.trashId), null);
});
