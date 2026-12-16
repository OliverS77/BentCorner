// logic/undo.js against the desktop (undo.fixture.json from system/undo.py via tools/web_undo_fixture.py): the same
// steps, labels, undo / redo results and file (= document) states after every operation; plus quiet, track, clear,
// drop and the size limit.
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as U from "../logic/undo.js";

const ref = JSON.parse(readFileSync(new URL("./undo.fixture.json", import.meta.url), "utf-8"));

function harness() {
  U._reset();
  const files = new Map(Object.entries(ref.start));
  let now = 0;
  U.configure({ now: () => now, write: async (key, doc) => {
    const cur = files.has(key) ? files.get(key) : null;
    if (doc === null) files.delete(key); else files.set(key, doc);
    return cur;
  } });
  const write = (t, key, label, text) => { now = t; U.note(key, files.has(key) ? files.get(key) : null, label); files.set(key, text); };
  const state = () => Object.fromEntries("abcdefg".split("").map(n => [n, files.has(n) ? files.get(n) : null]));
  return { write, state };
}

test("the desktop's steps: grouping, labels, undo/redo, a new write drops redo, at most 5", async () => {
  assert.equal(U.MAX, ref.MAX);
  assert.equal(U.GROUP_S, ref.GROUP_S);
  const h = harness();
  for (const s of ref.steps) {
    const op = s.op;
    let res = null;
    if (op[0] === "write") h.write(op[1], op[2], op[3], op[4]);
    else res = await (op[0] === "undo" ? U.undo() : U.redo());
    assert.deepEqual(res, s.result, JSON.stringify(op));
    assert.deepEqual(h.state(), s.files, JSON.stringify(op));
  }
});

test("quiet writes make no step; track lets a collection count; watches", async () => {
  const h = harness();
  assert.ok(U.watches("items") && U.watches("decks") && !U.watches("sessions") && !U.watches("settings"));
  await U.quiet(async () => { assert.ok(!U.watches("items")); h.write(0, "a", "collection", "x"); });
  assert.equal(U.canUndo(), false);
  await U.track("sessions", async () => {
    assert.ok(U.watches("sessions"));
    assert.equal(U.labelOf("sessions", "s1"), "log");
    await U.track("sessions", async () => assert.ok(U.watches("sessions")));   // nested
    assert.ok(U.watches("sessions"));
  }, "log");
  assert.ok(!U.watches("sessions"));
  assert.equal(U.labelOf("lists", "wishlist"), "wishlist");
  assert.equal(U.labelOf("lists", "binders"), "binders");
  assert.equal(U.labelOf("hidden", "x"), "collection");
});

test("clear, lastId/drop, and a step too big to keep", async () => {
  const h = harness();
  h.write(0, "a", "collection", "a1");
  const id = U.lastId();
  h.write(10, "b", "decks", "b1");
  U.drop(id);
  assert.deepEqual(U._state().steps.map(s => s.label), ["decks"]);
  U.clear();
  assert.equal(U.canUndo(), false);
  h.write(20, "a", "collection", "a2");
  for (let i = 0; i <= U.MAX_DOCS; i++) U.note(`big${i}`, null, "collection");   // one step with more than MAX_DOCS
  assert.equal(U.canUndo(), false);
  assert.equal(await U.undo(), null);
  h.write(40, "b", "decks", "b2");   // later steps work again – undo stops at the wall
  assert.equal(U.canUndo(), true);
  assert.deepEqual(await U.undo(), { keys: ["b"], label: "decks" });
  assert.equal(U.canUndo(), false);
});

// ports' check (03.11.): a trade booked, undone and redone through a store that reports like store.js – the booking,
// its log and the library go back and come again together
import * as bookings from "../logic/bookings.js";
import * as sessions from "../logic/sessions.js";
import * as ticket from "../logic/ticket.js";
import { Collection } from "../logic/collection.js";
import { importIntoCollection } from "../logic/importlog.js";
import { memStore } from "./fakes.js";

function undoStore() {
  const st = memStore(), m = st.raw, copy = o => JSON.parse(JSON.stringify(o));
  const of = c => m.get(c) || m.set(c, new Map()).get(c);
  const report = (c, k) => { if (U.watches(c)) U.note(`g|${c}|${k}`, of(c).has(k) ? copy(of(c).get(k)) : null, U.labelOf(c, k)); };
  st.put = async (c, o) => { const k = o.uid || o.id; report(c, k); of(c).set(k, copy(o)); };
  st.putMany = async (c, list) => { for (const o of list) await st.put(c, o); };
  st.get = async (c, k) => { const o = of(c).get(k); return o ? copy(o) : null; };
  st.all = async c => [...of(c).values()].map(copy);
  st.del = async (c, k) => { report(c, k); of(c).delete(k); };
  U.configure({ now: () => 100, write: async (key, doc) => {   // store.js's writer on this map
    const [, c, k] = key.split("|");
    const cur = of(c).has(k) ? copy(of(c).get(k)) : null;
    if (doc === null) of(c).delete(k); else of(c).set(k, copy(doc));
    return cur;
  } });
  return st;
}

test("a booked trade: undo takes booking, log and library back; redo brings them again", async () => {
  U._reset();
  const card = (id, name, number) => ({ id, name, set: "abc", number, lang: "en", rarity: "common", eur: 1, eur_foil: null });
  const DB = { "abc|1": card("i1", "Bolt", "1"), "abc|9": card("i9", "Spell", "9") };
  const st = undoStore();
  await U.quiet(() => importIntoCollection(st, [{ card: DB["abc|1"], lang: "en", foil: false, count: 4 }], "Import"));
  const counts = c => Object.fromEntries(Object.entries(c.items.reduce((m, x) => ({ ...m, [x.name]: (m[x.name] || 0) + x.count }), {})).sort());
  const state = async () => ({ lib: counts(await Collection.load(st)), books: (await st.all("bookings")).length,
                               logs: (await sessions.loadAll(st)).map(d => d.id).sort() });
  const before = await state();
  const t = ticket.create(["me", "Me"], ["f", "Max"], [["abc", "1", "en", 0, 2, "Bolt"]], [["abc", "9", "en", 0, 1, "Spell"]], { kind: "f" });
  await bookings.bookTrade(st, await Collection.load(st), t, ticket.side(t, "me")[0], ticket.side(t, "me")[1], ["f", "Max"],
                           { cardsDb: (s, n) => DB[`${s}|${n}`] || null });
  const after = await state();
  assert.deepEqual(after.lib, { Bolt: 2, Spell: 1 });
  assert.equal(after.books, 1);
  assert.equal(after.logs.length, before.logs.length + 1);
  assert.equal(U.undoLabel(), "trade");
  assert.deepEqual((await U.undo()).label, "trade");
  assert.deepEqual(await state(), before);
  await U.redo();
  assert.deepEqual(await state(), after);
});
