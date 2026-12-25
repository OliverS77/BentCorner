// Mehrspiel f (lead 03.11.: tests before the code): a trade with cards of several games – the desktop's
// tradeview.book_offer / book_ticket (parts per game, foreign_of) and bookings.add_pending / apply_pending. The web never
// opens a second card pack: the open game's part is booked at once, every other game's part waits in store.global
// "pending_trades" and is booked the next time that game opens (the desktop's fallback when book_in_game can't run).
// Undo over two stores: booking a mixed trade is ONE step – Undo brings the open game's copies back, removes its
// booking and log AND takes the waiting part of the other game out of the queue (nothing is booked there later).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as bookings from "../logic/bookings.js";
import * as Undo from "../logic/undo.js";
import { memStore, FakeCollection } from "./fakes.js";

const known = (set, number) => ({ id: `${set}-${number}`, set, number, name: "x" });   // card data that knows every card

// a ticket: me = "me", friend = "fr"; a = cards from a to b (a = me here), b = from b to a; c[6] = the card's game
const T = (a, b, g = "mtg") => ({ id: "x1", k: "f", g, n: 1, p: [["me", "Me"], ["fr", "Fr"]], a, b });
const give = [["lea", "1", "en", 0, 1, "Bolt"], ["base1", "4", "en", 0, 1, "Charizard", "pokemon"]];
const get = [["lea", "2", "en", 0, 2, "Island"], ["sv1", "25", "en", 1, 1, "Pikachu", "pokemon"]];

test("parts: the cards per game – the open game's part, the others separately (cards without their game tag)", () => {
  const p = bookings.parts(give, get, T(give, get), "mtg");
  assert.deepEqual(p.here, { give: [["lea", "1", "en", 0, 1, "Bolt"]], get: [["lea", "2", "en", 0, 2, "Island"]] });
  assert.deepEqual(Object.keys(p.other), ["pokemon"]);
  assert.deepEqual(p.other.pokemon, { give: [["base1", "4", "en", 0, 1, "Charizard"]], get: [["sv1", "25", "en", 1, 1, "Pikachu"]] });
  // the open game not in the ticket at all: everything is "other"
  const q = bookings.parts(give, get, T(give, get), "yugioh");
  assert.deepEqual(q.here, { give: [], get: [] });
  assert.deepEqual(Object.keys(q.other).sort(), ["mtg", "pokemon"]);
});

test("foreignOf: the cards of the other games, greyed out in each game's trade log (tradeview.foreign_of)", () => {
  const p = bookings.parts(give, get, T(give, get), "mtg");
  assert.deepEqual(bookings.foreignOf(p, "mtg", "mtg"), [
    { g: "pokemon", dir: "get", name: "Pikachu", set: "SV1", number: "25", count: 1, foil: true },
    { g: "pokemon", dir: "give", name: "Charizard", set: "BASE1", number: "4", count: 1, foil: false }]);
  assert.deepEqual(bookings.foreignOf(p, "pokemon", "mtg").map(x => [x.g, x.dir, x.name]),
                   [["mtg", "get", "Island"], ["mtg", "give", "Bolt"]]);
});

test("applyPending: the waiting part is booked when its game opens, once (a ticket booked before is skipped)", async () => {
  const glob = memStore(), poke = memStore();
  const t = T(give, get);
  const p = bookings.parts(give, get, t, "mtg");
  await bookings.addPending(glob, "pokemon", t, p.other.pokemon.give, p.other.pokemon.get, ["fr", "Fr"], bookings.foreignOf(p, "pokemon", "mtg"));
  await bookings.addPending(glob, "pokemon", t, p.other.pokemon.give, p.other.pokemon.get, ["fr", "Fr"], []);   // twice: kept once
  assert.equal((await glob.all(bookings.PENDING)).length, 1);
  const c = new FakeCollection([{ uid: "c1", set: "base1", number: "4", lang: "en", foil: false, count: 1 }]);
  assert.equal(await bookings.applyPending(glob, poke, c, "mtg", {}), 0);   // another game opened: nothing for it
  assert.equal((await glob.all(bookings.PENDING)).length, 1);
  assert.equal(await bookings.applyPending(glob, poke, c, "pokemon", { game: "pokemon", cardsDb: known }), 1);
  assert.deepEqual(c.items.map(i => `${i.set}/${i.number}`), ["sv1/25"]);                                           // Charizard went to Fr, Pikachu came
  const b = await bookings.byTicket(poke, "x1");
  assert.ok(b && b.get.length === 1 && b.get[0][5] === "Pikachu");
  assert.equal((await glob.all(bookings.PENDING)).length, 0);
  // the same ticket waiting again (an old queue): not booked twice
  await bookings.addPending(glob, "pokemon", t, p.other.pokemon.give, p.other.pokemon.get, ["fr", "Fr"], []);
  assert.equal(await bookings.applyPending(glob, poke, c, "pokemon", { game: "pokemon", cardsDb: known }), 0);
});

// two stores that report to undo like store.js: the open game ("mtg") and the global one ("*")
function undoStores() {
  const out = {};
  for (const g of ["mtg", "*"]) {
    const st = memStore(), put0 = st.put.bind(st), del0 = st.del.bind(st);
    const keyOf = (c, o) => (c === "items" ? o.uid : o.id);
    st.put = async (c, o) => { const k = keyOf(c, o); if (Undo.watches(c)) Undo.note(`${g}|${c}|${k}`, await st.get(c, k), Undo.labelOf(c, k)); await put0(c, { ...o, id: k }); };
    st.del = async (c, k) => { if (Undo.watches(c)) Undo.note(`${g}|${c}|${k}`, await st.get(c, k), Undo.labelOf(c, k)); await del0(c, k); };
    st.put0 = put0; st.del0 = del0;
    out[g] = st;
  }
  Undo.configure({ now: () => 1000, write: async (key, doc) => {
    const [g, c, ...rest] = key.split("|"), k = rest.join("|"), st = out[g];
    const cur = await st.get(c, k);
    if (doc === null) await st.del0(c, k); else await st.put0(c, { ...doc, id: k });
    return cur;
  } });
  return out;
}

test("undo over two stores: one step – the open game's booking back AND the other game's waiting part out of the queue", async () => {
  Undo._reset();
  const { mtg, "*": glob } = undoStores();
  const t = T(give, get);
  const coll = { items: [{ uid: "m1", set: "lea", number: "1", lang: "en", foil: false, count: 1 }], hidden: new Set(),
    get(uid) { return this.items.find(it => it.uid === uid) || null; },
    set_count(uid, n) { const it = this.get(uid); if (n > 0) it.count = n; else this.items = this.items.filter(x => x !== it); },
    sync_session() { return true; },
    async save(st) { for (const it of this.items) await st.put("items", it); for (const k of ["m1"]) if (!this.get(k)) await st.del("items", k); } };
  await mtg.put0("items", { ...coll.items[0], id: "m1" });
  const b = await bookings.bookMixed({ store: mtg, global: glob, coll, t, give, get, partner: ["fr", "Fr"], game: "mtg", opts: { cardsDb: known } });
  assert.ok(b && b.booking && b.waiting.includes("pokemon"));
  assert.equal(await mtg.get("items", "m1"), null);
  assert.equal((await glob.all(bookings.PENDING)).length, 1);
  assert.equal(Undo._state().steps.length, 1, "one step for both stores");
  await Undo.undo();
  assert.ok(await mtg.get("items", "m1"), "Bolt is back");
  assert.deepEqual(await bookings.load(mtg), [], "the booking is gone");
  assert.equal((await glob.all(bookings.PENDING)).length, 0, "Pokémon's part waits no more");
});

// lead 03.11.: the waiting part already booked (the other game was opened, applyPending ran) – then Undo in the first game
// must not take back only half. It can't: the waiting part is only booked when its game opens, and opening a game clears
// the history first (gamedata.setActive → Undo.clear("game"), the desktop's app.py undo.clear()). The step is gone; the
// More menu's Undo row says why in grey (Undo.clearedWhy) until the next step.
test("the waiting part booked after a game switch: no half undo – the step is gone, the reason stays until the next step", async () => {
  Undo._reset();
  const { mtg, "*": glob } = undoStores();
  const t = T(give, get);
  const coll = { items: [{ uid: "m1", set: "lea", number: "1", lang: "en", foil: false, count: 1 }], hidden: new Set(),
    get(uid) { return this.items.find(it => it.uid === uid) || null; },
    set_count(uid, n) { const it = this.get(uid); if (n > 0) it.count = n; else this.items = this.items.filter(x => x !== it); },
    sync_session() { return true; },
    async save(st) { if (!this.get("m1")) await st.del("items", "m1"); } };
  await bookings.bookMixed({ store: mtg, global: glob, coll, t, give, get, partner: ["fr", "Fr"], game: "mtg", opts: { cardsDb: known } });
  assert.equal(Undo.canUndo(), true);
  Undo.clear("game");   // opening Pokémon (gamedata.setActive)
  const poke = memStore(), pc = new FakeCollection([{ uid: "c1", set: "base1", number: "4", lang: "en", foil: false, count: 1 }]);
  assert.equal(await bookings.applyPending(glob, poke, pc, "pokemon", { game: "pokemon", cardsDb: known }), 1);
  Undo.clear("game");   // back to Magic
  assert.equal(Undo.canUndo(), false, "nothing to take back by halves");
  assert.equal(Undo.clearedWhy(), "game");
  Undo.note("mtg|items|x", null, "collection");   // the next step: the reason goes
  assert.equal(Undo.clearedWhy(), "");
});

// 25.12.2026: a booking is all or nothing – cards must never leave the library while the received ones don't arrive
const db = (...keys) => (set, number) => (keys.includes(`${set}/${number}`) ? known(set, number) : null);
const stateOf = async (...stores) => JSON.stringify(await Promise.all(stores.flatMap(s => ["bookings", "sessions", "items", bookings.PENDING].map(c => s.all(c)))));

test("a received card the card data doesn't know: nothing is booked, nothing is written – for one card and without any data", async () => {
  const t = T(give, get);
  for (const cardsDb of [null, () => null, undefined]) {
    const mtg = memStore(), glob = memStore();
    const coll = new FakeCollection([{ uid: "m1", set: "lea", number: "1", lang: "en", foil: false, count: 1 }]);
    const before = [await stateOf(mtg, glob), JSON.stringify(coll.items)];
    const r = await bookings.bookMixed({ store: mtg, global: glob, coll, t, give, get, partner: ["fr", "Fr"], game: "mtg", opts: { cardsDb } });
    assert.equal(r.booking, null);
    assert.ok(r.unknown.length > 0);
    assert.deepEqual(r.waiting, []);
    assert.deepEqual([await stateOf(mtg, glob), JSON.stringify(coll.items)], before);
  }
});

test("one of two received cards unknown: still nothing; known later: the whole trade", async () => {
  const two = [["abc", "1", "en", 0, 1, "A"], ["new", "7", "en", 0, 1, "B"]], g1 = [["lea", "1", "en", 0, 1, "Bolt"]];
  const t = { ...T(g1, two), g: "mtg" }, st = memStore(), glob = memStore();
  const coll = new FakeCollection([{ uid: "m1", set: "lea", number: "1", lang: "en", foil: false, count: 1 }]);
  const o = { store: st, global: glob, coll, t, give: g1, get: two, partner: ["fr", "Fr"], game: "mtg" };
  const r = await bookings.bookMixed({ ...o, opts: { cardsDb: db("abc/1") } });
  assert.deepEqual(r.unknown.map(c => c[5]), ["B"]);
  assert.equal(coll.items.length, 1);
  const ok = await bookings.bookMixed({ ...o, opts: { cardsDb: db("abc/1", "new/7") } });
  assert.deepEqual(ok.booking.missing, []);
  assert.deepEqual(coll.items.map(i => `${i.set}/${i.number}`).sort(), ["abc/1", "new/7"]);
});

test("the waiting part stays in the queue while its card data is missing, and is booked once it is there", async () => {
  const glob = memStore(), poke = memStore();
  const gv = [["base1", "4", "en", 0, 1, "Glurak"]], gt = [["base1", "2", "en", 0, 1, "Turtok"]];
  await bookings.addPending(glob, "pokemon", T(gv, gt), gv, gt, ["fr", "Fr"], []);
  const c = new FakeCollection([{ uid: "c1", set: "base1", number: "4", lang: "en", foil: false, count: 1 }]);
  for (const cardsDb of [null, () => null]) {
    assert.equal(await bookings.applyPending(glob, poke, c, "pokemon", { cardsDb }), 0);
    assert.equal((await glob.all(bookings.PENDING)).length, 1);
    assert.equal(c.items.length, 1);
  }
  assert.equal(await bookings.applyPending(glob, poke, c, "pokemon", { cardsDb: known }), 1);
  assert.equal((await glob.all(bookings.PENDING)).length, 0);
  assert.deepEqual(c.items.map(i => `${i.set}/${i.number}`), ["base1/2"]);
});

test("two runs over the waiting parts at once (the game opened twice in a row): booked once", async () => {
  const { runPending } = await import("../pages/pending.js");
  const glob = memStore(), poke = memStore();
  poke.global = glob;
  for (const x of [glob, poke]) x.putMany = async (c, list) => { for (const o of list) await x.put(c, o); };
  const del = poke.del; poke.del = async (c, k) => { for (const o of await poke.all(c)) if (o.uid === k) await del(c, o.id); await del(c, k); };
  await poke.put("items", { id: "p4", uid: "c1", name: "Glurak", set: "base1", number: "4", lang: "en", foil: false, count: 2 });
  const gv = [["base1", "4", "en", 0, 1, "Glurak"]];
  await bookings.addPending(glob, "pokemon", T(gv, []), gv, [], ["fr", "Fr"], []);
  const ctx = { store: poke, game: { key: "pokemon", name: "Pokémon" }, ui: { toast() {} }, cards: { ready: Promise.resolve(), raw: () => null, get: () => null } };
  const n = await Promise.all([runPending(ctx), runPending(ctx), runPending(ctx)]);
  assert.deepEqual(n.sort(), [0, 0, 1]);
  assert.equal((await bookings.load(poke)).length, 1);
  assert.equal((await poke.all("items")).find(it => it.uid === "c1").count, 1);
});
