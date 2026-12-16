// Leaving Full Orbit (lead/legal 04.12.2026, the desktop's relay_ctl withdraw_all): what I shared – lists, binders and
// decks of every game – comes off the server, the friends get "gone" and drop their copy (sharing.leftOrbit, run on
// bc-orbit and at every start by pages/relay-ui.js). Without a connection it is done later; a web that left before the
// fix (below Full Orbit, still "posted") is caught up at the next start; back in Full Orbit first: nothing is lost.
// The round against the live box.py: labs/_ports/leave/leavebox.mjs.
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../logic/relay.js";
import * as Sh from "../logic/sharing.js";
import * as Id from "../logic/identity.js";
import { memStore } from "./fakes.js";

const SLOTS = ["mtg/lists", "pokemon/binder-b1", "mtg/decks"];

async function world({ lv = "near", seed = true, posted = SLOTS } = {}) {
  const [mySeed, annaSeed, benSeed] = await Promise.all([Id.newSeed(), Id.newSeed(), Id.newSeed()]);
  const [anna, ben] = await Promise.all([Id.address(annaSeed), Id.address(benSeed)]);
  const G = memStore();
  if (seed) await G.put("settings", { id: "sync_seed", v: mySeed });
  await G.put("settings", { id: "orbit", level: lv });
  await G.put("settings", { id: "relay", v: {
    friends: { [anna]: { status: "ok", name: "Anna", sign_pk: await Id.signPk(annaSeed) },
               [ben]: { status: "ok", name: "Ben", sign_pk: await Id.signPk(benSeed) } },
    posted: Object.fromEntries(posted.map(k => [k, { t: 1, until: 2, to: [anna, ben], n: { c: 1, w: 0 } }])) } });
  // the server: what was deleted, who got a parcel; `down` = no connection, `noSend` = parcels fail
  const box = { del: [], sent: [], down: false, noSend: false, onDel: null };
  const net = {
    t: () => 1793600000,
    async post(path, b) {
      if (box.down) throw new R.RelayError("net", "offline");
      if (path === "/v1/register") return { ok: true };
      if (path === "/v1/board/del") { box.del.push(`${b.game}/${b.slot}`); await box.onDel?.(b); return { ok: true }; }
      if (path === "/v1/send") { if (box.noSend) throw new R.RelayError("net", "offline"); box.sent.push(b.to); return { ok: true }; }
      throw new Error("unexpected " + path);
    },
    async get(path) { throw new Error("unexpected " + path); },
  };
  const st = async () => (await G.get("settings", "relay")).v;
  return { G, net, box, anna, ben, st, ctx: { G, net } };
}

test("an old case: below Full Orbit with everything still posted – lists, binders and decks come off, both friends told", async () => {
  const w = await world();
  const r = await Sh.leftOrbit(w.ctx, { start: true });
  assert.deepEqual(w.box.del.sort(), [...SLOTS].sort());
  assert.equal(w.box.sent.length, 6);                     // 3 slots × 2 friends: "board_gone"
  assert.equal(w.box.sent.filter(c => c === w.anna).length, 3);
  assert.deepEqual(r, { n: 6, left: 0, note: true });     // legal's one-time line on the profile
  assert.deepEqual((await w.st()).posted, {});
  assert.equal((await w.st()).gone_out, undefined);
  assert.equal(await R.leaveNote(w.ctx), true);
  // the next start: nothing left – not a single request, the note stays until ✕
  w.box.down = true;
  assert.deepEqual(await Sh.leftOrbit(w.ctx, { start: true }), { n: 0, left: 0, note: false });
  assert.equal(await R.leaveNote(w.ctx), true);
  await R.leaveNoteSeen(w.ctx);
  assert.equal(await R.leaveNote(w.ctx), false);
  assert.equal((await w.st()).leaving, undefined);
});

test("Core counts as left too; Full Orbit: nothing taken off, no request", async () => {
  const core = await world({ lv: "core" });
  assert.equal((await Sh.leftOrbit(core.ctx)).left, 0);
  const full = await world({ lv: "full" });
  full.box.down = true;                                   // any request would throw – none comes
  assert.deepEqual(await Sh.leftOrbit(full.ctx, { start: true }), { n: 0, left: 3, note: false });
  assert.equal(full.box.del.length, 0);
});

test("no connection while leaving (this web): everything stays posted, the next start does it – no note (not an old case)", async () => {
  const w = await world();
  w.box.down = true;
  assert.deepEqual(await Sh.leftOrbit(w.ctx), { n: 0, left: 3, note: false });      // bc-orbit: leaving here
  assert.deepEqual(Object.keys((await w.st()).posted).sort(), [...SLOTS].sort());
  assert.deepEqual((await w.st()).leaving, { old: false });
  w.box.down = false;
  assert.deepEqual(await Sh.leftOrbit(w.ctx, { start: true }), { n: 6, left: 0, note: false });
  assert.equal(await R.leaveNote(w.ctx), false);
});

test("an old case without a connection at the start: the note only once it went through ('online' later)", async () => {
  const w = await world();
  w.box.down = true;
  assert.deepEqual(await Sh.leftOrbit(w.ctx, { start: true }), { n: 0, left: 3, note: false });
  assert.equal(await R.leaveNote(w.ctx), false);
  w.box.down = false;
  assert.deepEqual(await Sh.leftOrbit(w.ctx), { n: 6, left: 0, note: true });
  // half through (one slot fails): no note yet
  const v = await world();
  v.box.onDel = async b => { if (b.slot === "decks") throw new R.RelayError("net", "offline"); };
  assert.deepEqual(await Sh.leftOrbit(v.ctx, { start: true }), { n: 4, left: 1, note: false });
  v.box.onDel = null;
  assert.equal((await Sh.leftOrbit(v.ctx, { start: true })).note, true);
});

test("the server took it off but the friends couldn't be told: the 'gone' stays owed and goes out later", async () => {
  const w = await world();
  w.box.noSend = true;
  assert.deepEqual(await Sh.leftOrbit(w.ctx), { n: 0, left: 0, note: false });
  assert.equal((await w.st()).gone_out.length, 6);
  w.box.noSend = false;
  assert.deepEqual(await Sh.leftOrbit(w.ctx), { n: 6, left: 0, note: false });
  assert.equal((await w.st()).gone_out, undefined);
  // a friend who is no longer one: the owed parcel is dropped, not sent
  const v = await world();
  v.box.noSend = true;
  await Sh.leftOrbit(v.ctx);
  const st = await v.st();
  st.friends[v.ben].status = "out";
  await v.G.put("settings", { id: "relay", v: st });
  v.box.noSend = false;
  assert.equal((await Sh.leftOrbit(v.ctx)).n, 3);
  assert.deepEqual(v.box.sent, [v.anna, v.anna, v.anna]);
  assert.equal((await v.st()).gone_out, undefined);
});

test("back in Full Orbit before it was done: what is still posted stays (nothing wrong lost)", async () => {
  const w = await world();
  // joining again while the first slot goes: the rest is not taken off
  w.box.onDel = async () => { await w.G.put("settings", { id: "orbit", level: "full" }); };
  const r = await Sh.leftOrbit(w.ctx);
  assert.equal(w.box.del.length, 1);
  assert.equal(r.left, 2);
  assert.equal(Object.keys((await w.st()).posted).length, 2);
  // in Full Orbit the next start takes nothing more off; the mark goes
  w.box.onDel = null;
  assert.equal((await Sh.leftOrbit(w.ctx, { start: true })).left, 2);
  assert.equal(w.box.del.length, 1);
  assert.equal((await w.st()).leaving, undefined);
  assert.equal(await R.leaveNote(w.ctx), false);
});

test("no identity: nothing to withdraw, and none is made", async () => {
  const w = await world({ seed: false });
  w.box.down = true;
  assert.deepEqual(await Sh.leftOrbit(w.ctx, { start: true }), { n: 0, left: 3, note: false });
  assert.equal(await w.G.get("settings", "sync_seed").catch(() => null), null);
});

test("one run at a time: two calls at once share it (bc-orbit and the start together)", async () => {
  const w = await world();
  const [a, b] = await Promise.all([Sh.leftOrbit(w.ctx), Sh.leftOrbit(w.ctx)]);
  assert.equal(a, b);
  assert.equal(w.box.del.length, 3);
});

test("posting a slot again drops a 'gone' still owed for it – it must never follow the new key", async () => {
  const w = await world({ lv: "full", posted: [] });
  const st = await w.st();
  st.gone_out = [{ to: w.anna, game: "mtg", slot: "lists" }, { to: w.anna, game: "mtg", slot: "decks" }];
  st.audience = { mode: "only", codes: [w.anna] };   // Anna gets the new key
  await w.G.put("settings", { id: "relay", v: st });
  const post = w.net.post;
  w.net.post = async (path, b) => path === "/v1/board/put" ? { ok: true, t: 1793600000, until: 1793600000 + 86400 } : post(path, b);
  await R.boardPut(w.ctx, "mtg", "lists", { c: [], w: [] });
  assert.deepEqual((await w.st()).gone_out, [{ to: w.anna, game: "mtg", slot: "decks" }]);
});

test("a friend removed or blocked: asked to delete what they had (with their key – also offline, later), off the posts' lists", async () => {
  for (const how of ["remove", "block"]) {
    const w = await world({ lv: "full" });
    const plan = await R.cutOffPlan(w.ctx, w.ben);
    assert.deepEqual(plan.slice(0, -1).map(g => `${g.game}/${g.slot}`).sort(), [...SLOTS].sort());
    assert.equal(plan.at(-1).kind, R.FRIEND_GONE, "last: friend_gone (07.12.)");
    assert.ok(plan.every(g => g.to === w.ben && g.pk));
    assert.ok(Object.values((await w.st()).posted).every(p => !p.to.includes(w.ben)));   // the new key won't go to them
    if (how === "remove") await R.remove({ G: w.G, code: w.ben }); else await R.block({ G: w.G, net: { ...w.net, post: async () => { throw new R.RelayError("net", "offline"); } }, code: w.ben });
    w.box.down = true;
    assert.equal(await R.cutOff(w.ctx, plan), 0);
    assert.equal((await w.st()).gone_out.length, 4);
    w.box.down = false;
    assert.equal(await R.goneRetry(w.ctx), 4);                // the next start / online
    assert.deepEqual(w.box.sent, [w.ben, w.ben, w.ben, w.ben]);
    assert.equal((await w.st()).gone_out, undefined);
  }
  // posting a slot again keeps a "gone" owed to someone cut off – they don't get the new key
  const v = await world({ lv: "full", posted: [] });
  const st = await v.st();
  st.gone_out = [{ to: v.ben, game: "mtg", slot: "lists", pk: "x" }];
  st.audience = { mode: "only", codes: [v.anna] };
  await v.G.put("settings", { id: "relay", v: st });
  const post = v.net.post;
  v.net.post = async (path, b) => path === "/v1/board/put" ? { ok: true, t: 1793600000, until: 1793600000 + 86400 } : post(path, b);
  await R.boardPut(v.ctx, "mtg", "lists", { c: [], w: [] });
  assert.equal((await v.st()).gone_out.length, 1);
});

// the other ways of taking something back (legal 04.12.2026): a list made private and a deck off are tried again every
// round already (autoLists → sendLists / sendDecks while still posted); a binder off and the library off were not
test("a binder no longer shared (or deleted) whose post is still there: taken back in the next round", async () => {
  const w = await world({ lv: "full", posted: ["pokemon/binder-b1", "pokemon/binder-b2", "mtg/lists"] });
  const games = new Map();
  const storeOf = g => games.get(g) || games.set(g, memStore()).get(g);
  await storeOf("pokemon").put("lists", { id: "binders", version: 1, binders: [
    { id: "b1", name: "Glurak", cols: 3, rows: 3, shared: false, slots: [] },
    { id: "b3", name: "Neu", cols: 3, rows: 3, shared: false, slots: [] }] });   // b2 deleted
  const ctx = { ...w.ctx, storeOf, game: "mtg", games: ["mtg", "pokemon"], on: true };
  await Sh.autoShare(ctx);
  assert.deepEqual(w.box.del.sort(), ["pokemon/binder-b1", "pokemon/binder-b2"]);
  assert.deepEqual(Object.keys((await w.st()).posted), ["mtg/lists"]);
  // a game this app has no data for: its binders are never touched
  const v = await world({ lv: "full", posted: ["riftbound/binder-x"] });
  await Sh.autoShare({ ...v.ctx, storeOf, game: "mtg", games: ["mtg", "pokemon"], on: true });
  assert.deepEqual(v.box.del, []);
});

test("the library off without a connection: another game's post that carries it is taken back later, while it stays off", async () => {
  const w = await world({ lv: "full", posted: ["mtg/lists", "pokemon/lists"] });
  const st = await w.st();
  st.posted["pokemon/lists"].lib = true;
  await w.G.put("settings", { id: "relay", v: st });
  const games = new Map();
  const storeOf = g => games.get(g) || games.set(g, memStore()).get(g);
  const ctx = { ...w.ctx, storeOf, game: "mtg", games: ["mtg", "pokemon"], on: true };
  await w.G.put("settings", { id: "share_library", v: false });
  w.box.down = true;
  await Sh.libraryOff(ctx);
  assert.deepEqual((await w.G.get("settings", "share_library_off_pending")).v, ["pokemon"]);
  assert.ok((await w.st()).posted["pokemon/lists"]);
  w.box.down = false;
  await Sh.libraryOffAgain(ctx);                          // autoLists, every round
  assert.deepEqual(w.box.del, ["pokemon/lists"]);
  assert.equal((await w.st()).posted["pokemon/lists"], undefined);
  assert.equal(await w.G.get("settings", "share_library_off_pending").catch(() => null), null);
  // switched on again meanwhile: nothing taken back, the mark goes
  const v = await world({ lv: "full", posted: ["pokemon/lists"] });
  await v.G.put("settings", { id: "share_library_off_pending", v: ["pokemon"] });
  await v.G.put("settings", { id: "share_library", v: true });
  await Sh.libraryOffAgain({ ...v.ctx, storeOf, game: "mtg", games: ["mtg", "pokemon"] });
  assert.deepEqual(v.box.del, []);
  assert.equal(await v.G.get("settings", "share_library_off_pending").catch(() => null), null);
});

// once after the update (legal 04.12.2026): friends removed or blocked with an older web kept the old key – everything
// posted gets a new key (rekey), what can't be posted anew comes off the server; the mark stays on the device
async function shareWorld({ lv = "full", posted = ["mtg/lists", "pokemon/binder-b1"] } = {}) {
  const w = await world({ lv, posted });
  const games = new Map();
  const storeOf = g => games.get(g) || games.set(g, memStore()).get(g);
  const m = storeOf("mtg");
  await m.put("items", { id: "u1", uid: "u1", name: "Bolt", set: "m10", number: "1", count: 3 });
  await m.put("lists", { id: "lists", wish: [{ id: "main", name: "Wunschliste", shared: true }], have: [], custom: [] });
  await m.put("lists", { id: "wishlist", items: [{ name: "Ragavan", count: 2, list: "main" }] });
  await storeOf("pokemon").put("lists", { id: "binders", version: 1, binders: [
    { id: "b1", name: "Glurak", cols: 3, rows: 3, shared: true, slots: [{ sid: "x", set: "base", number: "4" }, null, null] }] });
  const st = await w.st();
  st.audience = { mode: "only", codes: [w.anna] };          // Ben: no longer switched on (as after an old removal)
  await w.G.put("settings", { id: "relay", v: st });
  w.box.put = [];
  const post = w.net.post;
  w.net.post = async (path, b) => {
    if (path === "/v1/board/put") { if (w.box.down) throw new R.RelayError("net", "offline"); w.box.put.push(`${b.game}/${b.slot}`); return { ok: true, t: 1793600000, until: 1793600000 + 86400 }; }
    return post(path, b);
  };
  return { ...w, ctx: { ...w.ctx, storeOf, game: "mtg", games: ["mtg", "pokemon"], on: true } };
}

test("once after the update: everything posted gets a new key – only the friends switched on get it; then never again", async () => {
  const w = await shareWorld();
  assert.equal(await Sh.rekeyOnce(w.ctx), true);
  assert.deepEqual(w.box.put.sort(), ["mtg/lists", "pokemon/binder-b1"]);
  assert.ok(w.box.sent.length > 0 && w.box.sent.every(c => c === w.anna), "the new key only to Anna");
  assert.equal((await w.G.get("settings", Sh.REKEY_ONCE)).v, true);
  const n = w.box.put.length;
  assert.equal(await Sh.rekeyOnce(w.ctx), false);
  assert.equal(w.box.put.length, n);
});

test("once: without a connection nothing counts as done – the next round does it; a slot it can't post anew comes off", async () => {
  const w = await shareWorld({ posted: ["mtg/lists", "pokemon/binder-b1", "riftbound/binder-x"] });
  w.box.down = true;
  assert.equal(await Sh.rekeyOnce(w.ctx), false);
  assert.equal(await w.G.get("settings", Sh.REKEY_ONCE).catch(() => null), null);
  w.box.down = false;
  assert.equal(await Sh.rekeyOnce(w.ctx), true);
  assert.ok(w.box.del.includes("riftbound/binder-x"), "a game without data here: taken off, not left with the old key");
  assert.equal((await w.st()).posted["riftbound/binder-x"].stale, true);
});

test("once: nothing posted – done at once without a request; below Full Orbit – not done (leftOrbit takes it off)", async () => {
  const none = await shareWorld({ posted: [] });
  none.box.down = true;
  assert.equal(await Sh.rekeyOnce(none.ctx), false);
  assert.equal((await none.G.get("settings", Sh.REKEY_ONCE)).v, true);
  const near = await shareWorld({ lv: "near" });
  near.box.down = true;
  assert.equal(await Sh.rekeyOnce(near.ctx), false);
  assert.equal(await near.G.get("settings", Sh.REKEY_ONCE).catch(() => null), null);
});

// ---------- a friend removed or blocked: nothing stays readable with the old key (the gap, lead 08.12.2026) ----------
const shareDeck = w => w.ctx.storeOf("mtg").put("decks", { id: "d1", name: "Krenko", format: "commander", shared: true, commanders: [],
  cards: [{ sid: "s1", count: 1, board: "main" }], tokens: {}, created: 1, updated: 1, notes: "" });

test("recut: the mark before the removal; posted anew with a new key – the mark goes, only the friends left get the key", async () => {
  const w = await shareWorld();
  await Sh.markCut(w.G);
  assert.deepEqual(Object.keys((await w.G.get("settings", Sh.RECUT)).v).sort(), ["mtg/lists", "pokemon/binder-b1"]);
  assert.equal(await Sh.recut(w.ctx), true);
  assert.deepEqual(w.box.put.sort(), ["mtg/lists", "pokemon/binder-b1"]);
  assert.ok(w.box.sent.every(c => c === w.anna), "the new key only to Anna");
  assert.equal(await w.G.get("settings", Sh.RECUT).catch(() => null), null);
  assert.equal(await Sh.recut(w.ctx), false, "nothing marked: nothing to do");
});

test("recut: any error – the mark stays and the next round does it", async () => {
  const w = await shareWorld();
  await Sh.markCut(w.G);
  w.box.down = true;
  assert.equal(await Sh.recut(w.ctx), false);
  assert.ok((await w.G.get("settings", Sh.RECUT)).v, "kept");
  w.box.down = false;
  assert.equal(await Sh.recut(w.ctx), true);
  assert.equal(await w.G.get("settings", Sh.RECUT).catch(() => null), null);
});

test("recut: decks without the card data and a binder of a game without data here – taken off, not left with the old key", async () => {
  const w = await shareWorld({ posted: ["mtg/lists", "mtg/decks", "riftbound/binder-x"] });
  await shareDeck(w);
  await Sh.markCut(w.G);
  assert.equal(await Sh.recut(w.ctx), true);   // ctx without cardRow: the open game's decks can't be built now
  assert.ok(w.box.del.includes("mtg/decks"), "the decks come off (rekeyOnce would let them wait)");
  assert.ok(w.box.del.includes("riftbound/binder-x"));
  const posted = (await w.st()).posted;
  assert.equal(posted["mtg/decks"].stale, true);
  assert.equal(posted["riftbound/binder-x"].stale, true);
});

test("recut: a slot that can't be taken off either stays marked – only that one", async () => {
  const w = await shareWorld({ posted: ["mtg/lists", "riftbound/binder-x"] });
  await Sh.markCut(w.G);
  w.box.onDel = b => { if (b.slot === "binder-x") throw new R.RelayError("net", "offline"); };
  assert.equal(await Sh.recut(w.ctx), false);
  assert.deepEqual(Object.keys((await w.G.get("settings", Sh.RECUT)).v), ["riftbound/binder-x"]);
  w.box.onDel = null;
  assert.equal(await Sh.recut(w.ctx), true);
});

test("recut: two removals – the oldest key counts; below Full Orbit the mark goes once nothing is left online", async () => {
  const w = await shareWorld();
  await Sh.markCut(w.G);
  const first = (await w.G.get("settings", Sh.RECUT)).v;
  const st = await w.st(); st.posted["mtg/lists"].p = 99; await w.G.put("settings", { id: "relay", v: st });
  await Sh.markCut(w.G);
  assert.deepEqual((await w.G.get("settings", Sh.RECUT)).v, first);
  await w.G.put("settings", { id: "orbit", level: "near" });
  assert.equal(await Sh.recut(w.ctx), false);
  assert.ok((await w.G.get("settings", Sh.RECUT)).v, "still posted: kept (leftOrbit takes it off)");
  await Sh.leftOrbit(w.ctx);
  assert.equal(await Sh.recut(w.ctx), false);
  assert.equal(await w.G.get("settings", Sh.RECUT).catch(() => null), null);
});

test("the recut mark stays on this device: never in a backup file, never in the sync (lead 08.12.)", async () => {
  const BP = await import("../logic/backupplan.js"), SL = await import("../logic/synclog.js");
  assert.equal(BP.deviceOnly({ g: "*", c: "settings", _k: Sh.RECUT }), true);
  assert.equal(SL.watches("*", "settings", Sh.RECUT), false);
});
