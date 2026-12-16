// logic/sharing.js – "Shared with friends" without a server (the round against a local box.py:
// labs/web-relay/sharetest.mjs): the page's data like the desktop's qshared.overview, the waits, nothing sent while off.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Sh from "../logic/sharing.js";
import { memStore } from "./fakes.js";

const NET = { t: () => Math.trunc(Date.now() / 1000), post: () => { throw new Error("no request"); }, get: () => { throw new Error("no request"); } };

function world({ full = true, on = true } = {}) {
  const G = memStore(), games = new Map();
  const storeOf = g => games.get(g) || games.set(g, memStore()).get(g);
  const ctx = { G, net: NET, storeOf, game: "mtg", games: ["mtg", "pokemon"], on };
  return { G, storeOf, ctx, full };
}
async function fill(w) {
  const { G, storeOf } = w;
  if (w.full) await G.put("settings", { id: "orbit", level: "full" });
  await G.put("settings", { id: "relay", v: { friends: {
    AAAAAAAAAAAAAAAA: { status: "ok", name: "Anna", pid: "a".repeat(32) },
    BBBBBBBBBBBBBBBB: { status: "ok", name: "ben", pid: "b".repeat(32) },
    CCCCCCCCCCCCCCCC: { status: "in", name: "Cleo" } }, audience: { mode: "only", codes: ["BBBBBBBBBBBBBBBB"] } } });
  const m = storeOf("mtg");
  await m.put("items", { id: "u1", uid: "u1", name: "Bolt", set: "m10", number: "1", count: 3, trade: 2 });
  await m.put("items", { id: "u2", uid: "u2", name: "Counterspell", set: "mh2", number: "2", count: 1 });
  await m.put("lists", { id: "lists", wish: [{ id: "main", name: "Wunschliste", shared: true }], have: [{ id: "trade", name: "Tauschkarten" }],
                         custom: [] });
  await m.put("lists", { id: "wishlist", items: [{ name: "Ragavan", count: 2, list: "main" }] });
  await storeOf("pokemon").put("lists", { id: "binders", version: 1, binders: [
    { id: "b1", name: "Glurak", cols: 3, rows: 3, shared: true, slots: [{ sid: "x", set: "base", number: "4" }, null, null] }] });
}

test("off (no RELAY / not Full Orbit): full false, the Full Orbit line, never a request", async () => {
  for (const opts of [{ on: false }, { full: false }]) {
    const w = world(opts);
    await fill(w);
    const o = await Sh.overview(w.ctx);
    assert.equal(o.full, false);
    assert.deepEqual(o.friends, []);
    assert.equal(o.empty, "Friends only exist in Full Orbit – until then you share nothing.");   // legal 15.11. (R4)
    assert.equal(await Sh.sendLists(w.ctx), false);
    assert.deepEqual(await Sh.shareNow(w.ctx), { ok: false, wait: 0, off: true });
  }
});

test("overview: accepted friends by name, switched on or off, chips = what goes out; items with counts", async () => {
  const w = world();
  await fill(w);
  const o = await Sh.overview(w.ctx);
  assert.equal(o.full, true);
  assert.deepEqual(o.friends.map(f => [f.name, f.on]), [["Anna", false], ["ben", true]]);   // Cleo (a request) not
  assert.deepEqual(o.friends[1].chips, [{ text: "Name + card back", on: true }, { text: "Wunschliste", on: true },
                                        { text: "Binder „Glurak“", on: true }]);
  assert.ok(o.friends[0].chips.slice(1).every(c => !c.on));
  const by = Object.fromEntries(o.items.map(i => [`${i.kind}:${i.key}`, i]));
  assert.deepEqual([by["library:library"].on, by["library:library"].count], [false, 4]);
  assert.deepEqual([by["wish:main"].on, by["wish:main"].count, by["wish:main"].sub], [true, 2, "Magic · Wishlist"]);
  assert.deepEqual([by["have:trade"].on, by["have:trade"].count], [false, 2]);
  assert.deepEqual([by["binder:b1"].game, by["binder:b1"].on, by["binder:b1"].count, by["binder:b1"].sub], ["pokemon", true, 1, "Pokémon"]);
  assert.deepEqual(o.card, {});
  assert.equal(o.slots, "");
  assert.equal(o.empty, "");
});

test("the library card: shared with friends switched on and not answered yet; 'also' names lists and binders", async () => {
  const w = world();
  await fill(w);
  await w.G.put("settings", { id: "share_library", v: true });
  const o = await Sh.overview(w.ctx);
  assert.equal(o.card.text, "You share your whole library with 1 friend (all cards and counts). Do you want to keep doing that?");
  assert.equal(o.also, "In addition you share 1 list and 1 binder with this friend – change them one by one below.");
  await w.G.put("settings", { id: "share_library_confirmed", v: true });
  assert.deepEqual((await Sh.overview(w.ctx)).card, {});
  await w.G.put("settings", { id: "share_library_paused", v: true });
  await w.G.put("settings", { id: "share_library_confirmed", v: false });
  assert.equal((await Sh.overview(w.ctx)).card.keep, "Share again");
});

test("contents = what goes out: the export holds only shared lists (+ the library when shared)", async () => {
  const w = world();
  await fill(w);
  let d = await Sh.exportData(w.ctx);
  assert.deepEqual(d.w.map(x => x[0]), ["Ragavan"]);
  assert.deepEqual(d.c, []);
  assert.equal(d.lib, undefined);
  await w.G.put("settings", { id: "share_library", v: true });
  d = await Sh.exportData(w.ctx);
  assert.equal(d.lib.reduce((s, c) => s + c[4], 0), 4);
});

test("the buttons rest 5 minutes; switching a friend off says legal's sentence and leaves the audience at once", async () => {
  const w = world({ on: false });
  await fill(w);
  let t = 1_000_000_000_000;
  w.ctx.now = () => t;
  assert.equal(await Sh.shareWait(w.ctx), 0);
  await w.G.put("settings", { id: "share_last", v: t / 1000 - 100 });
  assert.equal(await Sh.shareWait(w.ctx), 200);
  t += 200_000;
  assert.equal(await Sh.shareWait(w.ctx), 0);
  const note = await Sh.setFriend(w.ctx, "BBBB-BBBB-BBBB-BBBB", false);
  assert.equal(note, "We ask your friend's app to delete your shared data; they get no new data.");
  assert.deepEqual((await w.G.get("settings", "relay")).v.audience.codes, []);
  assert.equal(await Sh.setFriend(w.ctx, "AAAAAAAAAAAAAAAA", true), "");
});

test("onChange tells the page; unsubscribing stops it", async () => {
  const w = world({ on: false });
  await fill(w);
  const seen = [];
  const off = Sh.onChange(x => seen.push(x));
  await Sh.setFriend(w.ctx, "AAAAAAAAAAAAAAAA", true);
  off();
  await Sh.setFriend(w.ctx, "AAAAAAAAAAAAAAAA", false);
  assert.deepEqual(seen, ["friend"]);
});

test("the composed sentences: sharing.js's English = i18n.js's keys (German from the desktop's RULES)", async () => {
  const I = await import("../i18n.js");
  for (const [k, en] of Object.entries(Sh.DEFAULT_T)) assert.equal(I.t(k), en, k);
});
