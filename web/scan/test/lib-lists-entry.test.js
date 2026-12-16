// lib-lists.js for other pages (the Orbit area, pages/trade.js): listsOverview, onLists, openList – before the library was
// ever shown, Core Orbit without values, the list's picture (listops.listArt as qtrade_lists._list_value_art).
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";

// the little of the browser lib-lists.js (and i18n.js / ui.js) touch while loading
globalThis.window ??= globalThis;
globalThis.document ??= { documentElement: { lang: "en" }, getElementById: () => null, querySelector: () => null,
                          querySelectorAll: () => [], addEventListener() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location ??= { hash: "" };
globalThis.addEventListener ??= () => {};

const Lists = await import("../lib-lists.js");
const L = await import("../logic/listops.js");
const { MAIN_WISH, MAIN_HAVE } = await import("../logic/trade.js");

// the store as store.js keeps it: items by uid, the rest by id
function store() {
  const colls = new Map();
  const of = c => colls.get(c) || colls.set(c, new Map()).get(c);
  const copy = o => JSON.parse(JSON.stringify(o));
  const key = o => o.uid || o.id;
  return {
    game: "mtg",
    async get(c, id) { const o = of(c).get(id); return o ? copy(o) : null; },
    async all(c) { return [...of(c).values()].map(copy); },
    async put(c, o) { of(c).set(key(o), copy({ ...o, _t: 1 })); },
    async putMany(c, list) { for (const o of list) of(c).set(key(o), copy({ ...o, _t: 1 })); },
    async del(c, id) { of(c).delete(id); },
    on() { return () => {}; },
  };
}

const BOLT = { uid: "u1", id: "b1_0", name: "Lightning Bolt", set: "2xm", number: "137", lang: "en", foil: false, count: 2 };
const RAG = { uid: "u2", id: "r1_0", name: "Ragavan, Nimble Pilferer", set: "mh2", number: "138", lang: "en", foil: false, count: 1 };
const PRICE = { "Lightning Bolt": 1.5, "Counterspell": 0.9, "Ragavan, Nimble Pilferer": 38.5 };

let prices = false, items = [], changed = 0;
Lists.initLists({
  db: () => null, items: () => items, mode: () => "mine", setMode() {}, pack: () => false, pricesOn: () => prices,
  currency: () => "EUR", itemPrice: it => PRICE[it.name] ?? null, wishPrice: w => PRICE[w.name] ?? null,
  printOfName: name => "print-of:" + name, matchingIds: () => [], openSheet() {}, closeSheet() {}, toast() {},
  changed: () => { changed++; },
});

describe("lib-lists.js for other pages", () => {
  test("waits for the lists, Core Orbit without values, the picture, a picked list stays picked", async () => {
    const st = store();
    await st.putMany("items", [BOLT, RAG]);
    await L.wish(st, { id: "c9_0", name: "Counterspell", set: "mh2", number: "267", lang: "en" }, { anyVersion: true });
    await L.wish(st, { id: RAG.id, name: RAG.name, set: RAG.set, number: RAG.number, lang: "en" });
    await L.setTrade(st, "u1", 1);
    await L.setTrade(st, "u2", 1);
    const own = (await L.newList(st, "custom", "Leer")).id;
    items = await st.all("items");

    let told = 0;
    const off = Lists.onLists(() => told++);
    const early = Lists.listsOverview();          // asked before the lists are loaded (app start): waits
    await Lists.loadLists(st);
    assert.ok(told >= 1, "onLists after loading");

    // Core Orbit: no value anywhere; the picture is the first card of the list
    let ov = await early;
    assert.deepEqual(ov.map(s => s.kind), ["wish", "have", "custom"]);
    const by = (o, kind, lid) => o.find(s => s.kind === kind).lists.find(x => x.id === lid);
    for (const s of ov) for (const x of s.lists) assert.equal(x.value, null, `${s.kind} ${x.id}`);
    assert.equal(by(ov, "wish", MAIN_WISH).count, 2);
    assert.equal(by(ov, "wish", MAIN_WISH).art, "print-of:Counterspell");
    const firstHave = Lists.listTrade().listEntries("have", MAIN_HAVE, items)[0];
    assert.equal(by(ov, "have", MAIN_HAVE).art, items.find(it => it.uid === firstHave.uid).id);
    assert.equal(by(ov, "custom", own).art, null);
    assert.equal(by(ov, "custom", own).name, "Leer");
    assert.ok(by(ov, "wish", MAIN_WISH).main && by(ov, "wish", MAIN_WISH).name);

    // with prices: the values and the most valuable card as the picture; an empty list has no value
    prices = true;
    ov = await Lists.listsOverview();
    assert.equal(by(ov, "wish", MAIN_WISH).value, 0.9 + 38.5);
    assert.equal(by(ov, "wish", MAIN_WISH).art, "print-of:" + RAG.name);
    assert.equal(by(ov, "have", MAIN_HAVE).value, 1.5 + 38.5);
    assert.equal(by(ov, "have", MAIN_HAVE).art, RAG.id);
    assert.equal(by(ov, "custom", own).value, null);

    // openList: the library with the list; a second time it stays picked (the sheet's tap would take it off)
    assert.equal(await Lists.openList("wish", MAIN_WISH), true);
    assert.equal(location.hash, "#/lib");
    assert.deepEqual(Lists.listSel(), { kind: "wish", lid: MAIN_WISH });
    assert.equal(await Lists.openList("wish", MAIN_WISH), true);
    assert.deepEqual(Lists.listSel(), { kind: "wish", lid: MAIN_WISH });
    assert.equal(await Lists.openList("have", own), false);      // the wrong kind
    assert.equal(await Lists.openList("wish", "nolist"), false);
    assert.deepEqual(Lists.listSel(), { kind: "wish", lid: MAIN_WISH });

    const before = told;
    Lists.itemsChanged();
    assert.equal(told, before + 1, "onLists after the copies changed");
    off();
    Lists.itemsChanged();
    assert.equal(told, before + 1, "off()");
  });
});

describe("listops.listArt (qtrade_lists._list_value_art)", () => {
  test("most valuable, the first on equal prices, null for an empty list or a copy that is gone", async () => {
    const st = store();
    await st.putMany("items", [BOLT, RAG]);
    await L.wish(st, { id: "x_0", name: "Opt" });
    await L.wish(st, { id: "y_0", name: "Brainstorm" });
    const { Trade } = await import("../logic/trade.js");
    const t = await Trade.load(st);
    const its = await st.all("items");
    const pon = name => "p:" + name;
    assert.equal(L.listArt(t, "wish", MAIN_WISH, its, { printOfName: pon }), "p:Opt");
    assert.equal(L.listArt(t, "wish", MAIN_WISH, its, { wishPrice: w => ({ Opt: 1, Brainstorm: 1 })[w.name], printOfName: pon }), "p:Opt");
    assert.equal(L.listArt(t, "wish", MAIN_WISH, its, { wishPrice: w => ({ Opt: 1, Brainstorm: 2 })[w.name], printOfName: pon }), "p:Brainstorm");
    assert.equal(L.listArt(t, "have", MAIN_HAVE, its, {}), null);
    assert.equal(L.listArt(t, "have", MAIN_HAVE, its.map(it => ({ ...it, trade: 1 })), { itemPrice: it => PRICE[it.name] }), RAG.id);
  });
});
