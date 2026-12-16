// logic/listops.js – the lists in the library and on the card page. 1) The actions against the desktop: the same steps
// the desktop's collection/trade.py ran (tools/web_listops_fixture.py -> listops.fixture.json), after every step the same
// lists.json, wishlist.json and "trade" fields in the store. 2) What scanner's card page gets (listsFor) and the library's
// pure helpers (list_match, list_counts, _list_filter, cheapest print, _list_owned).
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as L from "../logic/listops.js";
import { Trade, MAIN_WISH, MAIN_HAVE } from "../logic/trade.js";

const ref = JSON.parse(readFileSync(new URL("./listops.fixture.json", import.meta.url), "utf-8"));

// the store as store.js keeps it: items by uid, the rest by id; putMany; events per collection
function store() {
  const colls = new Map(), seen = [];
  const of = c => colls.get(c) || colls.set(c, new Map()).get(c);
  const copy = o => JSON.parse(JSON.stringify(o));
  const key = o => o.uid || o.id;
  return {
    async get(c, id) { const o = of(c).get(id); return o ? copy(o) : null; },
    async all(c) { return [...of(c).values()].map(copy); },
    async put(c, o) { of(c).set(key(o), copy({ ...o, _t: 1 })); seen.push(c); },
    async putMany(c, list) { for (const o of list) of(c).set(key(o), copy({ ...o, _t: 1 })); seen.push(c); },
    async del(c, id) { of(c).delete(id); seen.push(c); },
    on() { return () => {}; },
    seen,
  };
}
const strip = d => { if (!d) return null; const { id, _t, ...rest } = d; return rest; };
async function docs(st) {
  const items = await st.all("items");
  return { lists: strip(await st.get("lists", "lists")), wishlist: strip(await st.get("lists", "wishlist")),
           trade: Object.fromEntries(ref.items.map(it => [it.uid, Math.trunc(items.find(x => x.uid === it.uid)?.trade || 0)])) };
}

const RAG = { id: "r138_0", name: "Ragavan, Nimble Pilferer", set: "mh2", number: "138", lang: "en" };
const CS = { id: "c1_0", name: "Counterspell", set: "mh2", number: "267", lang: "en" };
const BOLT = { id: "c3_0", name: "Lightning Bolt", set: "2xm", number: "137", lang: "en" };

describe("the desktop's documents after the same steps (listops.fixture.json)", () => {
  test("every step", async () => {
    const st = store();
    await st.putMany("items", ref.items);
    let clock = ref.clock, n = 0;
    L.configure({ now: () => (clock += 1.5), newId: k => ((++n).toString(16).padStart(2, "0") + "0".repeat(30)).slice(0, k) });
    const ids = {};
    const T = async fn => { const t = await Trade.load(st); fn(t); await t.save(); };
    const ops = {
      "wish this": () => L.wish(st, RAG),
      "wish any": () => L.wish(st, RAG, { anyVersion: true }),
      "new wish list": async () => (ids.cmd = (await L.newList(st, "wish", "Commander")).id),
      "new wish list: card on it": () => L.addToList(st, CS, ids.cmd, 1),
      "library + on the tile": () => L.addToList(st, CS, ids.cmd, 1),
      "set wish count": () => L.setWish(st, MAIN_WISH, `${RAG.name}|mh2|138`, 3),
      "pin any version": () => L.setPinned(st, MAIN_WISH, `${RAG.name}||`, true, { ...RAG, number: "384" }),
      "unpin": () => L.setPinned(st, MAIN_WISH, `${RAG.name}|mh2|384`, false, RAG),
      "set trade": () => L.setTrade(st, "u1", 2),
      "new trade list": async () => (ids.mx = (await L.newList(st, "have", "Für Max")).id),
      "trade list + this one": () => L.addToList(st, BOLT, ids.mx, 1),
      "trade list + not owned": () => L.addToList(st, RAG, ids.mx, 1),
      "trade list + all": () => L.haveAll(st, BOLT, ids.mx),
      "trade list −1": () => L.addToList(st, BOLT, ids.mx, -1),
      "Tauschkarten −1": () => L.addToList(st, CS, MAIN_HAVE, -1),
      "wish −1": () => L.addToList(st, CS, ids.cmd, -1),
      "wish off the list": () => L.addToList(st, CS, ids.cmd, 0),
      "rename": () => T(t => t.renameList("wish", ids.cmd, "  EDH  ")),
      "new own list": async () => (ids.own = (await L.newList(st, "custom", "Binder", null, { top: true })).id),
      "wish list up": () => T(t => t.reorderList("wish", ids.cmd, MAIN_WISH)),
      "Tauschkarten down": () => T(t => t.reorderList("have", MAIN_HAVE, ids.mx, true)),
      "missing: new list": async () => (ids.miss = (await L.newList(st, "custom", "Fehlt: Modern Horizons 2")).id),
      "missing → list": () => L.putMissing(st, ids.miss, [{ name: "Esper Sentinel", set_code: "mh2", number: "12" },
                                                          { name: "Urza's Saga", set_code: "mh2", number: "259" }]),
      "missing → list again (nothing twice)": () => L.putMissing(st, ids.miss, [{ name: "Esper Sentinel", _set: "mh2", number: "12" }]),
      "binder missing → wishlist": () => L.missingToWish(st, [{ name: "Ragavan, Nimble Pilferer", set: "mh2", number: "138" },
                                                               { name: "Mox Opal", set: "2xm", number: "262" }]),
      "choice → own list": () => L.putEntries(st, "custom", ids.miss, [
        { name: "Lightning Bolt", set: "2xm", number: "137", count: 1, lang: "en", foil: false, uid: null },
        { name: "Counterspell", set: "mh2", number: "267", count: 1, lang: "en", foil: false, uid: null }]),
      "choice → for trade": () => L.putEntries(st, "have", MAIN_HAVE, [
        { name: "Lightning Bolt", set: "2xm", number: "137", count: 3, lang: "en", foil: false, uid: null }]),
      "own list wish": () => L.wish(st, { name: "Brainstorm" }, { listId: ids.own, anyVersion: true, count: 2 }),
      "delete own list": () => T(t => t.removeList("custom", ids.own)),
    };
    let last = null;
    for (const [i, s] of ref.steps.entries()) {
      const op = ops[s.op];
      assert.ok(op, "no step " + s.op);
      await op();
      const want = s.docs === "same" ? last : s.docs;
      assert.deepEqual(await docs(st), JSON.parse(JSON.stringify(want)), `step ${i}: ${s.op}`);
      last = want;
    }
    L.configure({});
  });
});

describe("the card page (listsFor)", () => {
  test("sections, entries, buttons, the star", async () => {
    const st = store();
    await st.putMany("items", ref.items);
    let r = await L.listsFor(st, CS);
    assert.deepEqual(r.sections.map(s => s.kind), ["wish", "custom", "have"]);
    assert.equal(r.onList, false);
    const main = r.sections[0].lists[0];
    assert.deepEqual([main.id, main.canThis, main.canAny, main.entries.length], [MAIN_WISH, true, true, 0]);
    const tk = r.sections[2].lists.find(x => x.id === MAIN_HAVE);
    assert.deepEqual([tk.canThis, tk.canAll], [true, true]);
    r = await L.wish(st, CS, { anyVersion: true });
    assert.equal(r.onList, true);
    assert.deepEqual(r.sections[0].lists[0].entries.map(e => [e.text, e.n, e.any]), [["any version", 1, true]]);
    assert.equal(r.sections[0].lists[0].canAny, false);
    r = await L.wish(st, CS);
    assert.deepEqual(r.sections[0].lists[0].entries.map(e => [e.text, e.here]), [["any version", false], ["MH2 #267", true]]);
    assert.equal(r.sections[0].lists[0].canThis, false);
    r = await L.setTrade(st, "u1", 9, CS);   // never more than the copy has
    const e = r.sections[2].lists.find(x => x.id === MAIN_HAVE).entries;
    assert.deepEqual(e.map(x => [x.uid, x.n, x.max, x.here]), [["u1", 4, 4, true]]);
    assert.equal((await st.get("items", "u1")).trade, 4);
    r = await L.addToList(st, CS, MAIN_HAVE, 0);
    assert.equal(r.sections[2].lists.find(x => x.id === MAIN_HAVE).entries.length, 0);
    // a trade list without the card: dim when you don't own it at all
    r = await L.listsFor(st, RAG);
    assert.equal(r.sections[2].lists.find(x => x.id === MAIN_HAVE).dim, true);
    assert.ok(st.seen.includes("lists") && st.seen.includes("items"));   // the library hears both
  });

  test("new list with the card, automatic trade lists are left alone", async () => {
    const st = store();
    await st.putMany("items", ref.items);
    const { id, section } = await L.newList(st, "have", "Doubles", BOLT);
    assert.deepEqual(section.sections[2].lists.find(x => x.id === id).entries.map(e => [e.uid, e.n]), [["u3", 1]]);
    const t = await Trade.load(st);
    const auto = t.addList("have", "Auto", false, { filters: {}, text: "", keep: 0, no_decks: false });
    await t.save();
    await L.addToList(st, BOLT, auto, 1);
    assert.deepEqual((await st.get("lists", "lists")).have.find(x => x.id === auto).items, {});
  });
});

describe("the library (pure helpers)", () => {
  const items = ref.items.map(x => ({ ...x }));
  const rows = [   // pack rows
    { id: "a_0", name: "Counterspell", set: "mh2", number: "267", eur: 2.4, layout: "normal", released: "2021-06-18", set_name: "Modern Horizons 2" },
    { id: "b_0", name: "Counterspell", set: "dmr", number: "46", eur: 0.9, layout: "normal", released: "2023-02-17", set_name: "Dominaria Remastered" },
    { id: "c_0", name: "Counterspell", set: "wc97", number: "1", eur: 0.1, layout: "normal", border_color: "gold", set_name: "World Championship Decks 1997" },
    { id: "d_0", name: "Counterspell", set: "2xm", number: "5", eur: null, eur_foil: 0.5, layout: "normal", released: "2020-08-07", set_name: "Double Masters" },
    { id: "e_0", name: "Lightning Bolt", set: "2xm", number: "137", eur: 1.6, layout: "normal", set_name: "Double Masters" },
    { id: "f_0", name: "Lightning Bolt", set: "tlea", number: "1", eur: 0.01, layout: "token", set_name: "Alpha Tokens" },
  ];
  test("cheapest playable print (carddb.cheapest_ids_for_names)", () => {
    assert.deepEqual([...L.cheapestIds(rows, ["Counterspell", "Lightning Bolt", "Nope"])], [["counterspell", "d_0"], ["lightning bolt", "e_0"]]);
    assert.deepEqual([...L.cheapestIds([rows[2]], ["Counterspell"])], [["counterspell", "c_0"]]);   // nothing else: that one
  });
  test("list_match", () => {
    const w = { name: "counterspell", set: "MH2", number: "267" };
    assert.equal(L.listMatch(w, rows[0], "all"), 2);
    assert.equal(L.listMatch({ name: "Counterspell" }, rows[1], "all"), 1);
    assert.equal(L.listMatch(w, rows[1], "all"), 0);
    assert.equal(L.listMatch({ ...w, lang: "de" }, { ...rows[0], lang: "de" }, "mine"), 3);
    assert.equal(L.listMatch({ ...w, lang: "de" }, rows[0], "mine"), 0);
    assert.equal(L.listMatch({ ...w, lang: "de" }, rows[0], "all"), 2);
  });
  test("a wishlist under All cards: the cheapest print stands for 'any version', counts on the best row", async () => {
    const st = store();
    const t = await Trade.load(st, { items });
    t.addWish("Counterspell", 2);
    t.addWish("Counterspell", 1, "mh2", "267");
    t.addWish("Lightning Bolt", 1, "2xm", "137");
    const f = L.listFilter(t, "wish", MAIN_WISH, "all", { rows });
    assert.deepEqual(rows.filter(f.keep).map(r => r.id), ["a_0", "d_0", "e_0"]);
    assert.deepEqual([...f.any], ["d_0"]);
    assert.deepEqual([...L.allCounts(t, "wish", MAIN_WISH, rows.filter(f.keep), items, f.anyByName)], [["d_0", 2], ["a_0", 1], ["e_0", 1]]);
    assert.equal(L.entryFor(t, MAIN_WISH, rows[3], "all"), "Counterspell||");
    assert.equal(L.entryFor(t, MAIN_WISH, rows[0], "all"), "Counterspell|mh2|267");
    assert.equal(L.wantMode(t, "wish", MAIN_WISH, items), "all");
    // My collection: every own copy of a loose wish's name, the wish counted on the first best copy
    const m = L.listFilter(t, "wish", MAIN_WISH, "mine");
    const copies = L.mineCopies(t, "wish", MAIN_WISH, items, m.keep);
    assert.deepEqual(copies.map(c => [c.uid, c.count]), [["u1", 3], ["u2", 0], ["u3", 1], ["u4", 0]]);
    assert.equal(items[0].count, 4);   // the real copies stay as they are
  });
  test("trade lists and own lists you own: My collection", async () => {
    const st = store();
    const t = await Trade.load(st, { items });
    const lid = t.addList("have", "X");
    t.setHave(lid, "u3", 2);
    assert.equal(L.wantMode(t, "have", lid, items), "mine");
    const f = L.listFilter(t, "have", lid, "mine");
    assert.deepEqual(L.mineCopies(t, "have", lid, items, f.keep).map(c => [c.uid, c.count]), [["u3", 2]]);
    const own = t.addList("custom", "Mine");
    putAll(t, own, [["Counterspell", "dmr", "46"]]);
    assert.equal(L.listOwned(t, own, items), true);
    assert.equal(L.wantMode(t, "custom", own, items), "mine");
    putAll(t, own, [["Counterspell", null, null]]);
    assert.equal(L.listOwned(t, own, items), false);
  });
  test("overview: counts per list, value only with prices", async () => {
    const st = store();
    const its = items.map(x => ({ ...x, trade: x.uid === "u1" ? 2 : 0, eur: 1 }));
    const t = await Trade.load(st, { items: its });
    t.addWish("Counterspell", 3);
    const o = L.overview(t, its);
    assert.deepEqual(o.map(s => s.kind), ["wish", "have", "custom"]);
    assert.deepEqual(o[0].lists.map(x => [x.id, x.count, x.value, x.main]), [[MAIN_WISH, 3, null, true]]);
    assert.deepEqual(o[1].lists.map(x => [x.id, x.count, x.value]), [[MAIN_HAVE, 2, null]]);
    const p = L.overview(t, its, { wishPrice: () => 0.5, itemPrice: it => it.eur });
    assert.deepEqual([p[0].lists[0].value, p[1].lists[0].value], [1.5, 2]);
    assert.equal(L.shownName(o[0].lists[0], s => ({ Wishlist: "Wunschliste" })[s] || s), "Wunschliste");
    assert.equal(L.shownName({ id: MAIN_WISH, name: "Wunschliste" }), "Wishlist");
    assert.equal(L.shownName({ id: "x", name: "Wunschliste" }), "Wunschliste");
  });
});

function putAll(t, lid, list) {
  for (const [name, set, number] of list) t.addWish(name, 1, set, number, "", lid);
}
