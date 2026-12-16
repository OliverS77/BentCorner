// logic/tradeswap.js (the friend's "Trade" tab, tradeview.fill_trade / update_trade_sum) and booking a trade with the
// REAL collection (logic/collection.js): the library stays the sum of the logs – after booking and after undoing (lead 02.11.)
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import * as S from "../logic/tradeswap.js";
import * as bookings from "../logic/bookings.js";
import * as sessions from "../logic/sessions.js";
import * as ticket from "../logic/ticket.js";
import { Collection } from "../logic/collection.js";
import { importIntoCollection } from "../logic/importlog.js";
import { memStore } from "./fakes.js";

const it = (uid, name, n, trade = 0, price = null) => ({ uid, name, set: "abc", number: uid, lang: "en", foil: false, count: n, trade, eur: price });

describe("swap", () => {
  const friend = { id: "f", name: "Max", cards: [["abc", "1", "en", 0, 3, "Bolt"], ["abc", "2", "en", 1, 1, "Ring"], ["abc", "3", "en", 0, 2, "Elf"]],
                   wants: [["Goyf", 1, "", ""], ["Spell", 3, "", ""]] };
  const items = [it("a", "Goyf", 1, 1, 30), it("b", "Spell", 2, 2, 1), it("c", "Bolt", 1, 0, 2)];
  const wishes = [{ name: "Bolt", count: 3 }, { name: "Ring", count: 1 }, { name: "Elf", count: 1, set: "abc" }];

  test("wanted: any-version wishes minus what you own", () => {
    assert.deepEqual(S.wanted(wishes, items), { Bolt: 2, Ring: 1 });
  });

  test("get/give like fill_trade, all checked, by price", () => {
    const myHave = [[items[0], 1], [items[1], 2]];
    const prices = { Bolt: 2, Ring: 5 };
    const r = S.swap({ items, wishes, friend, myHave, priceOf: c => prices[c[5]] ?? null, itemPrice: x => x.eur });
    assert.deepEqual(r.get.map(x => [x.name, x.count, x.price, x.checked]), [["Ring", 1, 5, true], ["Bolt", 2, 2, true], ["Elf", 1, null, true]]);   // Elf: a wish with a set = pinned
    assert.deepEqual(r.give.map(x => [x.key, x.name, x.count, x.price]), [["a", "Goyf", 1, 30], ["b", "Spell", 2, 1]]);
    const core = S.swap({ items, wishes, friend, myHave, priceOf: c => prices[c[5]] ?? null, itemPrice: x => x.eur, prices: false });
    assert.deepEqual(core.get.map(x => [x.name, x.price]), [["Bolt", null], ["Elf", null], ["Ring", null]]);   // Core: by name, no prices
  });

  test("wish_decks and pinned wants (pinned_wants, fill_trade)", () => {
    assert.deepEqual(S.wanted(wishes, items, { Bolt: 4, Goyf: 1, Tusk: 2 }), { Bolt: 3, Ring: 1, Tusk: 2 });   // max(wish, need) - owned
    assert.deepEqual(S.pinned([{ name: "Elf", count: 2, set: "ABC", number: "3" }, { name: "Elf", count: 1, set: "abc", number: "4" }],
                              [{ name: "Elf", set: "abc", number: "3", count: 1 }]), { "Elf|abc|3": 1, "Elf|abc|4": 1 });
    const f = { id: "f", cards: [["abc", "3", "en", 0, 2, "Elf"], ["abc", "5", "en", 0, 1, "Elf"], ["abc", "1", "en", 0, 1, "Bolt"]], wants: [] };
    const r = S.swap({ items: [], wishes: [{ name: "Elf", count: 1, set: "abc", number: "3" }, { name: "Bolt", count: 1 }], friend: f, myHave: [] });
    assert.deepEqual(r.get.map(x => [x.name, x.number, x.count, !!x.pinned, !!x.pinnedMatch]),
                     [["Bolt", "1", 1, false, false], ["Elf", "3", 1, true, true]]);   // the exact print covers the wish (pinned_rows 0.9.7.21)
    const r2 = S.swap({ items: [], wishes: [{ name: "Elf", count: 2, set: "abc", number: "9" }], friend: f, myHave: [] });
    assert.deepEqual(r2.get.map(x => [x.number, x.count, x.pinnedMatch]), [["3", 2, false]]);   // other prints share the count: 2 in all
  });

  test("balance: even within 1 €, money counts, only checked; Core counts cards", () => {
    const g = [{ price: 5, count: 1, checked: true }, { price: 2, count: 2, checked: true }];
    const v = [{ price: 30, count: 1, checked: false }, { price: 1, count: 2, checked: true }];
    assert.deepEqual(S.balance(g, v, 0), { kind: "eur", gs: 9, vs: 2, money: 0, diff: 7, bal: "get" });
    assert.equal(S.balance(g, v, 6.5).bal, "even");
    assert.equal(S.balance(g, v, 10).bal, "give");
    assert.deepEqual(S.balance(g, v, 0, false), { kind: "count", ng: 3, nv: 2 });
    assert.deepEqual(S.balance([], [], 0), { kind: "none" });
    assert.deepEqual(S.cardsOf([{ set: "ABC", number: "1", lang: "en", foil: true, count: 2, name: "Bolt", checked: true },
                                { set: "ABC", number: "2", lang: "de", foil: false, count: 1, name: "X", checked: false }]),
                     [["abc", "1", "en", 1, 2, "Bolt"]]);
  });
});

// memStore keyed like store.js (keyOf = uid || id) and with putMany – what the real Collection.save needs
function realStore() {
  const st = memStore(), m = st.raw, copy = o => JSON.parse(JSON.stringify(o));
  const of = c => m.get(c) || m.set(c, new Map()).get(c);
  st.put = async (c, o) => { const k = o.uid || o.id; if (!k) throw new Error("uid/id missing"); of(c).set(k, copy(o)); };
  st.putMany = async (c, list) => { for (const o of list) await st.put(c, o); };
  st.get = async (c, k) => { const o = of(c).get(k); return o ? copy(o) : null; };
  st.all = async c => [...of(c).values()].map(copy);
  st.del = async (c, k) => { of(c).delete(k); };
  return st;
}

describe("booking with the real collection", () => {
  const card = (id, name, number, eur = 1) => ({ id, name, set: "abc", number, lang: "en", rarity: "common", eur, eur_foil: null });
  const DB = { "abc|1": card("i1", "Bolt", "1"), "abc|2": card("i2", "Ring", "2"), "abc|9": card("i9", "Spell", "9") };
  const cardsDb = (s, n) => DB[`${s}|${n}`] || null;

  // the library rebuilt from the logs alone (+ the hidden copies): what the real collection must equal
  async function fromLogs(st, hidden) {
    const c = new Collection([], [...hidden]);
    for (const d of await sessions.loadAll(st)) c.sync_session(d);
    return c;
  }
  const counts = c => Object.fromEntries(Object.entries(c.items.reduce((m, x) => ({ ...m, [x.name]: (m[x.name] || 0) + x.count }), {})).sort());

  test("book a trade, then undo: library = sum of the logs, both times", async () => {
    const st = realStore();
    await importIntoCollection(st, [{ card: DB["abc|1"], lang: "en", foil: false, count: 4 }, { card: DB["abc|2"], lang: "en", foil: false, count: 1 }], "Import");
    let coll = await Collection.load(st);
    assert.deepEqual(counts(coll), { Bolt: 4, Ring: 1 });
    const t = ticket.create(["me", "Me"], ["f", "Max"], [["abc", "1", "en", 0, 2, "Bolt"]], [["abc", "9", "en", 0, 1, "Spell"]], { kind: "f" });
    const b = await bookings.bookTrade(st, coll, t, ticket.side(t, "me")[0], ticket.side(t, "me")[1], ["f", "Max"], { cardsDb });
    coll = await Collection.load(st);   // what was saved
    assert.deepEqual(counts(coll), { Bolt: 2, Ring: 1, Spell: 1 });
    assert.deepEqual(counts(await fromLogs(st, coll.hidden)), counts(coll));
    assert.ok((await sessions.loadAll(st)).some(d => d.id === b.session && d.info.pack_type === "trade"));
    assert.equal(await bookings.cancel(st, coll, b.id), true);
    coll = await Collection.load(st);
    assert.deepEqual(counts(coll), { Bolt: 4, Ring: 1 });
    assert.deepEqual(counts(await fromLogs(st, coll.hidden)), counts(coll));
  });
});

// tests/test_trade_pinned.py (desktop 0.9.7.21), case by case
describe("pinnedRows like tradeview.pinned_rows", () => {
  const row = (name, set, number, count) => ({ name, set, number, count, price: 1.0 });
  test("exact version first, then the rest", () => {
    const out = S.pinnedRows([row("Bolt", "M10", "146", 3), row("Bolt", "LEA", "161", 1)], { "Bolt|lea|161": 2 });
    assert.deepEqual(out.map(r => [r.set, r.count, r.pinnedMatch]), [["LEA", 1, true], ["M10", 1, false]]);
  });
  test("other versions share the count", () => {
    const out = S.pinnedRows([row("Bolt", "M10", "146", 3), row("Bolt", "2X2", "117", 3)], { "Bolt|lea|161": 2 });
    assert.equal(out.reduce((s, r) => s + r.count, 0), 2);
  });
  test("exact covers everything", () => {
    const out = S.pinnedRows([row("Bolt", "M10", "146", 3), row("Bolt", "LEA", "161", 4)], { "Bolt|lea|161": 1 });
    assert.deepEqual(out.map(r => [r.set, r.count]), [["LEA", 1]]);
  });
  test("any version already in trade", () => {
    assert.deepEqual(S.pinnedRows([row("Bolt", "LEA", "161", 1)], { "Bolt|lea|161": 1 }, new Set(["Bolt"])), []);
  });
});

test("withExtra: a friend's card into You get by hand – counts up to what they have, checked", () => {
  const get = [{ key: "m19|1|en|0", name: "A", count: 1, checked: false }, { key: "m19|2|en|0", name: "B", count: 1, pinned: true, checked: true }];
  S.withExtra(get, ["m19", "1", "en", 0, 2, "A"], 2);
  assert.deepEqual([get[0].count, get[0].checked], [2, true]);
  S.withExtra(get, ["m19", "1", "en", 0, 2, "A"], 2);
  assert.equal(get[0].count, 2);                                  // no more than they have
  const x = S.withExtra(get, ["m19", "2", "en", 0, 3, "B"], 3, 1.5);   // a pinned row stays as it is: a row of its own
  assert.deepEqual([get.length, x.count, x.price, x.set, x.extra], [3, 1, 1.5, "M19", true]);
});

test("withExtra with another game: the row keeps its game (key apart), cardsOf hands it on to the ticket", () => {
  const get = [{ key: "sv1|25|en|1", name: "Pikachu", count: 1, checked: true }];
  const x = S.withExtra(get, ["sv1", "25", "en", 1, 2, "Pikachu", "pokemon"], 2);
  assert.deepEqual([get.length, x.game, x.key, x.price], [2, "pokemon", "pokemon|sv1|25|en|1", null]);
  assert.deepEqual(S.cardsOf([x]), [["sv1", "25", "en", 1, 1, "Pikachu", "pokemon"]]);
  assert.deepEqual(S.cardsOf([get[0]].map(r => ({ ...r, set: "SV1", number: "25", lang: "en", foil: true }))), [["sv1", "25", "en", 1, 1, "Pikachu"]]);
});
