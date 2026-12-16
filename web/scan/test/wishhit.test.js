// logic/wishhit.js – wish card hits while scanning (0.9.9, lead 14.11.2026), like the desktop's tests/test_wishhit.py
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { Trade, MAIN_WISH } from "../logic/trade.js";
import * as W from "../logic/wishhit.js";
import { memStore } from "./fakes.js";

const card = (name, set = "abc", number = "1") => ({ name, set, number });
const count = (t, name, list = MAIN_WISH) => t.wishes(null, true).filter(w => w.name === name && (w.list || MAIN_WISH) === list)
  .reduce((n, w) => n + (Number(w.count ?? 1) || 1), 0);

async function setup() {
  const st = memStore();
  const t = await Trade.load(st);
  const cmd = t.addList("wish", "Commander");
  const keep = t.addList("wish", "Behalten");
  t.setScanRemove(keep, false);
  t.addWish("Sol Ring", 2, "abc", "1", "", MAIN_WISH);   // exact print, two
  t.addWish("Sol Ring", 1, null, null, "", cmd);          // any print
  t.addWish("Sol Ring", 1, null, null, "", keep);         // list with auto-remove off
  await t.save();
  return { st, cmd, keep };
}

describe("wishhit", () => {
  test("matches: set + number only that print, name only every print, case/space-insensitive", () => {
    assert.ok(W.matches("Sol Ring", "ABC", " 1 ", card("sol ring")));
    assert.ok(!W.matches("Sol Ring", "abc", "2", card("Sol Ring")));
    assert.ok(W.matches("Sol Ring", "", "", card("Sol Ring", "zzz", "9")));
    assert.ok(!W.matches("Mox", "", "", card("Sol Ring")));
  });

  test("a hit lowers each list once (−1 or gone), only lists with auto-remove on; names of lists, mixed", async () => {
    const { st, cmd, keep } = await setup();
    const t = await Trade.load(st);
    const r = await W.hit({ trade: t, card: card("Sol Ring"), game: "mtg", nameOf: x => x.id === MAIN_WISH ? "Wunschliste" : x.name });
    assert.equal(r.removed, true);
    assert.deepEqual(r.lists.map(l => [l.name, l.removed]).sort(), [["Behalten", false], ["Commander", true], ["Wunschliste", true]]);
    const t2 = await Trade.load(st);                       // written to the store (the sync records it)
    assert.equal(count(t2, "Sol Ring"), 1);
    assert.equal(count(t2, "Sol Ring", cmd), 0);
    assert.equal(count(t2, "Sol Ring", keep), 1);
  });

  test("another print: only the name-only wishes; no name, no hit; own lists never", async () => {
    const { st } = await setup();
    let t = await Trade.load(st);
    const r = await W.hit({ trade: t, card: card("Sol Ring", "zzz", "5"), game: "mtg" });
    assert.deepEqual(r.lists.map(l => l.name).sort(), ["Behalten", "Commander"]);
    t = await Trade.load(st);
    assert.equal(count(t, "Sol Ring"), 2);                 // the exact-print wish stays
    assert.deepEqual((await W.hit({ trade: t, card: {}, game: "mtg" })).lists, []);
    const own = t.addList("custom", "Eigene");
    t.addWish("Mox", 1, null, null, "", own); await t.save();
    assert.deepEqual((await W.hit({ trade: await Trade.load(st), card: card("Mox"), game: "mtg" })).lists, []);
  });

  test("undo puts back exactly the removed amount on top of today's state, each list once, a deleted list never", async () => {
    const { st, cmd } = await setup();
    let t = await Trade.load(st);
    const r = await W.hit({ trade: t, card: card("Sol Ring"), game: "mtg" });
    t = await Trade.load(st);
    t.addWish("Sol Ring", 3, "abc", "1", "", MAIN_WISH); await t.save();   // a change in between (1 + 3)
    t = await Trade.load(st);
    assert.equal(await W.undo({ trade: t, token: r.undo, game: "mtg", listId: MAIN_WISH }), 1);
    t = await Trade.load(st);
    assert.equal(count(t, "Sol Ring"), 5);                 // the change in between stays, +1 back
    assert.equal(await W.undo({ trade: t, token: r.undo, game: "mtg", listId: MAIN_WISH }), 0);   // never twice
    assert.deepEqual(W.openLists(r.undo), [cmd]);
    t.removeList("wish", cmd); await t.save();             // the list deleted in between: it does not come back
    t = await Trade.load(st);
    assert.equal(await W.undo({ trade: t, token: r.undo, game: "mtg" }), 0);
    assert.ok(!t.lists("wish").some(x => x.id === cmd));
    assert.deepEqual(W.openLists(r.undo), []);
    assert.equal(await W.undo({ trade: t, token: r.undo, game: "pokemon" }), 0);   // another game: nothing
  });

  test("friends: names from their documents here, nothing else; no document, no hit", async () => {
    const st = memStore();
    const t = await Trade.load(st);
    t.saveFriend({ id: "f1", name: "Kim", wants: [["Sol Ring", 1, "", ""]], cards: [] });
    t.saveFriend({ id: "f2", name: "Robin", wants: [["Sol Ring", 1, "abc", "1"], ["Sol Ring", 1, "", ""]], cards: [] });
    t.saveFriend({ id: "f3", name: "Sam", wants: [["Sol Ring", 1, "zzz", "9"]], cards: [] });
    await t.save();
    const r = await W.hit({ trade: await Trade.load(st), card: card("Sol Ring"), game: "mtg" });
    assert.deepEqual(r.friends.map(f => f.name).sort(), ["Kim", "Robin"]);
    assert.deepEqual(r.lists, []);
    assert.equal(r.undo, null);
    const t2 = await Trade.load(st);
    t2.removeFriend("f1"); await t2.save();                // share withdrawn / friendship ended
    assert.deepEqual((await W.hit({ trade: await Trade.load(st), card: card("Sol Ring"), game: "mtg" })).friends.map(f => f.name), ["Robin"]);
  });
});

import * as Sound from "../logic/scansound.js";
import { readFileSync } from "node:fs";

describe("wish sound and volume (0.9.9)", () => {
  test("wish goes before all; level 7 = the sound of before, 0 = off; old switch off stays off", () => {
    assert.equal(Sound.kindFor(999, 1, true), "wish");
    assert.equal(Sound.kindFor(999, 1), "rare");
    assert.equal(Sound.gain(7), 1);
    assert.equal(Sound.gain(0), 0);
    assert.ok(Math.abs(Sound.gain(10) - (10 / 7) ** 2) < 1e-9);
    const mem = new Map(), ls = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
    assert.equal(Sound.levelOf({}, ls), 7);
    assert.equal(Sound.levelOf({ scan_sounds: false }, ls), 0);
    assert.equal(Sound.setLevel(12, ls), 10);
    assert.equal(Sound.levelOf({ scan_sounds: false }, ls), 10);   // the key's own level wins
    assert.ok(Sound.NOTES.wish.length === 3);
  });
  test("the scan page: only a really counted card asks; taking it back undoes; Details is a page", () => {
    const app = readFileSync(new URL("../app.js", import.meta.url), "utf-8");
    assert.match(app, /function counted\(entry, how = null, auto = false\) \{\s*const r = Sess\.count\(entry, how\);[\s\S]*?WB\.check\(r\.added, e\)/);
    assert.match(app, /if \(e\) WB\.cardRemoved\(e\.added\);/);
    assert.match(readFileSync(new URL("../scanpanel.js", import.meta.url), "utf-8"), /WB\.cardRemoved\(tok\.e\.added\)/);
    assert.match(readFileSync(new URL("../pages/index.js", import.meta.url), "utf-8"), /"wish"/);
  });
});

describe("the old switch „Scan-Töne“ follows the slider (lead 14.11., like the desktop)", () => {
  test("off = 0, on = the last level that wasn't 0 (else 7); the slider at 0 switches it off", () => {
    const mem = new Map(), ls = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
    assert.equal(Sound.onLevel(ls), 7);
    Sound.setLevel(4, ls);
    assert.equal(Sound.setOn(false, ls), 0);
    assert.equal(Sound.levelOf({}, ls), 0);
    assert.equal(Sound.setOn(true, ls), 4);                      // back to the last level
    Sound.setLevel(0, ls);                                        // the slider at 0 = the switch off
    assert.equal(Sound.levelOf({ scan_sounds: true }, ls), 0);
    assert.equal(Sound.setOn(true, ls), 4);
  });
  test("the settings switch shows and sets the slider's level; the slider says „aus“ at the bottom", () => {
    const st = readFileSync(new URL("../pages/settings.js", import.meta.url), "utf-8");
    assert.match(st, /onOff\("scan_sounds", Sound\.levelOf\(p\) > 0\)/);
    assert.match(st, /if \(what === "scan_sounds"\) \{ Sound\.setOn\(v === "1"\);/);
    assert.match(readFileSync(new URL("../index.html", import.meta.url), "utf-8"), /<small id="sound-off"><\/small>/);
  });
});
