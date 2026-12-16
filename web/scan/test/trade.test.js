// logic/trade.js – the cases of the desktop's tests/test_trade_binders.py (WishesListsFriends) and a replay of what
// collection/trade.py ran (trade.fixture.json from tools/web_trade_fixture.py: 100 random operations + fixed cases):
// same result and same documents after each step.
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as trade from "../logic/trade.js";
import { Trade } from "../logic/trade.js";
import { memStore, FakeCollection } from "./fakes.js";

const ref = JSON.parse(readFileSync(new URL("./trade.fixture.json", import.meta.url), "utf-8"));
const plain = o => JSON.parse(JSON.stringify(o));
const without = (o, ...keys) => { if (!o) return null; const c = { ...o }; for (const k of keys) delete c[k]; return c; };

describe("WishesListsFriends (test_trade_binders.py)", () => {
  test("wishes merge, count, remove", async () => {
    const t = await Trade.load(memStore());
    t.addWish("Sol Ring");
    t.addWish("Sol Ring", 2);
    t.addWish("Sol Ring", 1, "c21", "263");
    assert.deepEqual(t.wishes().map(w => [w.set, w.count]), [[null, 3], ["c21", 1]]);
    t.setWishCount("Sol Ring||", trade.MAIN_WISH, 5);
    assert.equal(t.wishes()[0].count, 5);
    t.setPinned("Sol Ring|c21|263", trade.MAIN_WISH, false);   // unpinned: merged into "any version"
    assert.deepEqual(t.wishes().map(w => [w.set, w.count]), [[null, 6]]);
    t.setWishCount("Sol Ring||", trade.MAIN_WISH, 0);
    assert.deepEqual(t.wishes(), []);
  });

  test("lists and their wishes", async () => {
    const t = await Trade.load(memStore());
    assert.deepEqual(t.lists("wish").map(x => x.id), [trade.MAIN_WISH]);
    const lid = t.addList("wish", "  Commander  ", false, null, true);
    const own = t.addList("custom", "Mine", false, null, true);
    assert.equal(!!t.lists("wish").find(x => x.id === lid).shared, true);
    assert.equal(!!t.lists("custom")[0].shared, false);   // own lists always private
    t.addWish("A", 1, null, null, "", lid);
    t.addWish("B", 1, null, null, "", own);
    t.addWish("C");
    assert.deepEqual(t.wishes().map(w => w.name).sort(), ["A", "C"]);   // own lists are not wishes
    assert.deepEqual(t.wishes([own]).map(w => w.name), ["B"]);
    t.renameList("wish", lid, "EDH");
    assert.equal(t.lists("wish")[1].name, "EDH");
    assert.equal(t.kindOf(own), "custom");
    t.removeList("wish", trade.MAIN_WISH);   // default list stays
    t.removeList("wish", lid);
    assert.deepEqual(t.lists("wish").map(x => x.id), [trade.MAIN_WISH]);
    assert.deepEqual(t.wishes(null, true).map(w => w.name).sort(), ["B", "C"]);
  });

  test("friend round trip (saved in the store)", async () => {
    const st = memStore();
    let t = await Trade.load(st);
    t.saveFriend({ id: "f1", name: "<PySide6.QtQml.QJSValue object>", imported: 1,
                   cards: [["a", "1", "en", 0, 2, "X"], ["b", "2", "en", 0, 1, "X"], ["c", "3", "en", 0, 1]], file: "ignored" });
    t.saveFriend({ id: "f2", name: "Ben", imported: 2, cards: [] });
    await t.save();
    t = await Trade.load(st);
    const fr = t.friends();
    assert.deepEqual(fr.map(d => d.id), ["f2", "f1"]);   // newest first
    assert.equal(fr[1].name, "");                        // old bug repaired
    assert.equal("file" in fr[1], false);
    assert.deepEqual(trade.friendCardsByName(fr[1]), { X: 3 });
    t.renameFriend("f1", "  Anna  ");
    assert.equal(t.friend("f1").name, "Anna");
    t.removeFriend("f1");
    await t.save();
    assert.equal((await Trade.load(st)).friend("f1"), null);
    assert.throws(() => t.saveFriend({ id: "../settings" }));   // ids from outside: harmless characters only
  });

  test("friend from a .bentcorner file keeps its ID and your own name for it", async () => {
    const t = await Trade.load(memStore(), null, { now: () => 5 });
    const data = trade.buildExport({ id: "abc_1", name: "Ben" }, [{ set: "C21", number: 1, name: "Sol Ring", count: 2 }], "all", [], null, null, false, 4);
    const parsed = await trade.readFile(await trade.bentcornerBytes(data));
    assert.equal(parsed.kind, "bentcorner");
    let d = t.friendFromImport(parsed);
    assert.deepEqual([d.id, d.name, d.cards, d.library], ["abc_1", "Ben", [["c21", "1", "en", 0, 2, "Sol Ring"]], [["c21", "1", "en", 0, 2, "Sol Ring"]]]);
    t.renameFriend("abc_1", "Benni");
    d = t.friendFromImport(parsed);
    assert.deepEqual([d.name, d.previous], ["Benni", 1]);
  });
});

// replays a run of tools/web_trade_fixture.py: the same operations on trade.js, the same result and documents after each
async function replay(run) {
    const st = memStore();
    const coll = new FakeCollection(plain(run.start));
    const uuids = [...run.uuids];
    const t = await Trade.load(st, coll, { now: () => 1761600000.5, newId: n => uuids.shift().slice(0, n) });
    const call = {
      add_wish: a => t.addWish(...a), add_list: a => t.addList(...a), set_wish_count: a => t.setWishCount(...a),
      set_pinned: a => t.setPinned(...a), remove_wish: a => t.removeWish(...a), put_entries: a => t.putEntries(...a, coll),
      change_entry: a => t.changeEntry(...a, coll), entry_rows: a => t.entryRows(...a, coll),
      list_entries: a => t.listEntries(...a, coll.items), rename_list: a => t.renameList(...a), set_shared: a => t.setShared(...a),
      reorder_list: a => t.reorderList(...a), copy_list: a => t.copyList(a[0], a[1], coll, a[2]),
      move_list: a => t.moveList(a[0], a[1], a[2], coll), merge_lists: a => t.mergeLists(...a, coll),
      remove_list: a => t.removeList(a[0], a[1], a[2] ? coll : null), clear_list: a => t.clearList(...a, coll),
      after_trade: a => t.afterTrade(coll, ...a), have_items: a => t.haveItems(coll.items, a[0]).map(([it, n]) => [it.uid, n]),
      lists: a => t.lists(...a), mark_trade: a => { coll.update(a[0], { trade: a[1] }); },
    };
    let replayed = 0, want = null;
    for (const [i, s] of run.steps.entries()) {
      const [name, ...args] = plain(s.op);
      const out = call[name](args);
      await t.save();
      const at = `step ${i}: ${name} ${JSON.stringify(args).slice(0, 120)}`;
      if (s.out !== "wishlist") assert.deepEqual(plain(out ?? null), s.out, at);
      if (s.docs !== "same") want = s.docs;
      const lists = without(await st.get(trade.COLL_LISTS, "lists"), "id", "_t");
      const wl = without(await st.get(trade.COLL_LISTS, "wishlist"), "id", "_t");
      assert.deepEqual(lists, want.lists, at + " (lists)");
      assert.deepEqual(wl, want.wishlist, at + " (wishlist)");
      assert.deepEqual(Object.fromEntries(coll.items.map(it => [it.uid, Math.trunc(it.trade || 0)])), want.trade, at + " (trade)");
      replayed++;
    }
    assert.deepEqual(plain(coll.items), run.final_items);
    return replayed;
}

describe("Parity with Python", () => {
  test("100 random list operations: same results, same documents after every step", async () => {
    assert.equal(await replay(ref), 100);
  });

  test("deleted default lists, a list on top, prints with language/finish (fixed cases)", async () => {
    assert.ok(await replay(ref.cases) >= 20);
  });

  test("scryfallId as collection.scryfall_id", () => {
    for (const [id, want] of ref.scryfall_ids) assert.equal(trade.scryfallId(id), want, JSON.stringify(id));
  });

  test("proposal, export, CSV/text import and deck needs", () => {
    const items = plain(ref.final_items);
    const p = ref.proposal;
    assert.deepEqual(plain(trade.proposal(items, p.wants, p.friend, {}, p.prices)), p.out);
    const e = ref.export;
    const last = ref.steps.findLast(x => x.docs !== "same").docs;
    const wishes = last.wishlist ? last.wishlist.items : [];
    const mine = trade.buildExport({ id: "me", name: "Me", back: null }, items, e.what,
      wishes.filter(w => !(last.lists?.custom || []).some(x => x.id === (w.list || "main"))),
      { Island: { missing: 2 }, Ragavan: { missing: 0 } }, null, true, e.date);
    assert.deepEqual(plain(mine), e);
    for (const [text, want] of ref.csv) assert.deepEqual(trade.parseCsv(text), want, JSON.stringify(text));
    for (const [text, want] of ref.text) assert.deepEqual(trade.parseText(text), want, JSON.stringify(text));
    assert.deepEqual(trade.deckNeeds([{ name: "D1", commanders: ["a"], cards: [{ sid: "b", count: 3 }, { sid: "a", count: 1, board: "side" }] },
                                      { name: "", cards: [{ sid: "b", count: 5 }] }], { a: { name: "A" }, b: { name: "B" } }, { B: 2 }), ref.needs);
  });

  test("exports: text, Deckbox, own columns (quoting as Python's csv)", () => {
    const groups = [{ count: 4, name: "Fire // Ice", set: "mh2", number: "290", lang: "de", foil: true, eur_foil: 2.675, rarity: "rare", sid: "s" },
                    { count: 1, name: 'Say "hi"; ok', set: "c21", number: "1", eur: 0.125 }];
    assert.equal(trade.exportText(groups), "4 Fire // Ice (MH2) 290 *F*\n1 Say \"hi\"; ok (C21) 1\n");
    assert.equal(trade.exportDeckbox(groups), "Count,Tradelist Count,Name,Edition,Card Number,Condition,Language,Foil\r\n" +
      "4,0,Fire // Ice,MH2,290,Near Mint,German,foil\r\n1,0,\"Say \"\"hi\"\"; ok\",C21,1,Near Mint,English,\r\n");
    assert.equal(trade.exportCustom(groups, ["count", "name", "price", "mv"], { s: { cmc: 2 } }),
      "﻿Anzahl;Name;Preis;Manawert\r\n4;Fire // Ice;2,67;2.0\r\n1;\"Say \"\"hi\"\"; ok\";0,12;\r\n");
  });
});
