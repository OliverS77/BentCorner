// logic/bookings.js – the same cases as the Bookings class in the desktop's tests/test_trade_binders.py.
//     node --test web/scan/test/
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import * as bookings from "../logic/bookings.js";
import * as sessions from "../logic/sessions.js";
import { memStore, FakeCollection } from "./fakes.js";

const coll = (...items) => new FakeCollection(items.map(([uid, set, number, count, extra]) =>
  ({ uid, set, number, lang: "en", foil: false, count, ...extra })));

describe("Bookings", () => {
  test("plan prefers trade copies and reports short", () => {
    const c = coll(["old", "abc", "1", 1, { added: 1 }], ["tr", "abc", "1", 1, { added: 5, trade: 1 }],
                   ["ses", "abc", "1", 2, { added: 2, src: "s/1" }]);
    let [take, short] = bookings.plan(c, [["ABC", "1", "en", 0, 3], ["zzz", "9", "en", 1, 2]]);
    assert.deepEqual(take, [[0, "tr", 1], [0, "old", 1], [0, "ses", 1]]);   // trade copy, manual, then session
    assert.deepEqual(short, [["zzz", "9", "en", 1, 2]]);
    [take] = bookings.plan(c, [["abc", "1", "en", 0, 1]], { 0: "ses" });
    assert.deepEqual(take, [[0, "ses", 1]]);
  });

  test("book and cancel round trip", async () => {
    const st = memStore(), archived = [];
    const c = coll(["a", "abc", "1", 2, { src: "s1/0.5" }], ["b", "abc", "2", 1, {}]);
    const t = { id: "t1" };
    const b = await bookings.bookTrade(st, c, t, [["abc", "1", "en", 0, 2], ["abc", "2", "en", 0, 1], ["abc", "3", "en", 0, 1]],
                                       [], ["ben", "Ben"], { archive: (tk, ev) => archived.push([tk.id, ev]) });
    assert.deepEqual(c.items, []);
    assert.deepEqual([...c.hidden], ["s1/0.5"]);       // session copy will not come back with the session
    assert.equal(b.short.length, 1);
    assert.equal(b.session, null);
    assert.equal((await bookings.byTicket(st, "t1")).id, b.id);
    assert.deepEqual(archived, [["t1", "booked"]]);
    assert.ok(c.saves >= 1);
    assert.equal(await bookings.cancel(st, c, b.id), true);
    assert.deepEqual(c.items.map(it => [it.uid, it.count]).sort(), [["a", 2], ["b", 1]]);
    assert.deepEqual([...c.hidden], []);
    assert.deepEqual(await bookings.load(st), []);
    assert.equal(await bookings.cancel(st, c, b.id), false);   // only once
  });

  test("the booking keeps its own t (booking time), the store's change time is _t", async () => {
    const st = memStore(), c = coll(["a", "abc", "1", 1, {}]);
    const b = await bookings.bookTrade(st, c, { id: "t9" }, [["abc", "1", "en", 0, 1]], [], ["ben", "Ben"]);
    const saved = await st.get(bookings.COLL, b.id);
    assert.equal(saved.t, b.t);
    assert.ok("_t" in saved);
  });

  test("cancel adds back to remaining copy", async () => {
    const st = memStore(), c = coll(["a", "abc", "1", 3, {}]);
    const b = await bookings.bookTrade(st, c, { id: "t2" }, [["abc", "1", "en", 0, 2]], [], ["ben", "Ben"]);
    assert.equal(c.get("a").count, 1);
    await bookings.cancel(st, c, b.id);
    assert.equal(c.get("a").count, 3);
  });

  test("received cards become a singles session, cancel removes it", async () => {
    const st = memStore(), c = coll();
    const rows = { "abc|7": { id: "x7", name: "Seven", set: "ABC", number: "7", eur: 1.5, eur_foil: 4.0, img: "i/7.jpg" } };
    const b = await bookings.bookTrade(st, c, { id: "t3" }, [], [["ABC", "7", "de", 1, 2]], ["ben", "Ben"],
                                       { cardsDb: (s, n) => rows[`${s}|${n}`] || null });
    const s = await sessions.load(st, b.session);
    assert.match(b.session, /^trade_\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d$/);
    assert.deepEqual([s.info.title, s.info.kind, s.info.pack_type, s.info.ticket], ["Tausch mit Ben", "singles", "trade", "t3"]);
    assert.deepEqual(s.packs[0].cards.map(e => [e.lang, e.foil, e.price]), [["de", true, 4.0], ["de", true, 4.0]]);
    assert.deepEqual([s.stats.cards, s.stats.total, s.stats.packs], [2, 8.0, 0]);
    assert.equal(c.items.length, 2);
    await bookings.cancel(st, c, b.id);
    assert.deepEqual([c.items, await sessions.exists(st, b.session)], [[], false]);
  });

  test("prices of", () => {
    const db = { "abc|1": { eur: 1.0, eur_foil: 3.0 }, "abc|2": { eur: 2.0, eur_foil: null }, "abc|3": { eur: null } };
    const cards = [["ABC", "1", "en", 1, 2], ["abc", "1", "en", 0, 1], ["abc", "2", "en", 1, 1], ["abc", "3", "en", 0, 1],
                   ["zzz", "1", "en", 0, 1]];
    assert.deepEqual(bookings.pricesOf(cards, (s, n) => db[`${s}|${n}`] || null), [9.0, 2]);   // foil w/o foil price: normal
  });

  test("pending queue", async () => {
    const g = memStore(), t = { id: "mix1" };
    await bookings.addPending(g, "mtg", t, [["a", "1", "en", 0, 1]], [], ["ben", "Ben"], []);
    await bookings.addPending(g, "mtg", t, [["a", "1", "en", 0, 1]], [], ["ben", "Ben"], []);   // same ticket once
    await bookings.addPending(g, "pokemon", { id: "mix2" }, [], [], ["ben", "Ben"], []);
    const got = await bookings.takePending(g, "mtg");
    assert.deepEqual(got.map(x => x.ticket.id), ["mix1"]);
    assert.deepEqual(await bookings.takePending(g, "mtg"), []);              // emptied
    assert.deepEqual((await bookings.takePending(g, "pokemon")).map(x => x.ticket.id), ["mix2"]);
  });
});
