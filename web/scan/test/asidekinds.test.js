// docs/web/aside-kinds.json (lead 07.11., with performance): one list for the desktop and the web – what comes back,
// what is only looked at, what never goes aside, what the comparison after „back it up again“ leaves out. The web's
// constants must be exactly the file's (the desktop tests its syncaside/syncrun constants against the same file).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as Ax from "../logic/aside.js";
import { NOT_ASIDE } from "../logic/sync.js";

const K = JSON.parse(readFileSync(new URL("./aside-kinds.fixture.json", import.meta.url), "utf-8"));
const sorted = s => [...s].sort();

test("the web's lists are the shared file's", () => {
  assert.deepEqual(sorted(Ax.RESTORE), sorted(K.restore));
  assert.deepEqual(sorted(Ax.VIEW_ONLY), sorted(K.view_only));
  assert.deepEqual(sorted(Ax.NEVER), sorted(K.never));
  assert.deepEqual(sorted(NOT_ASIDE), sorted(K.compare_not));
  assert.deepEqual(K.sync_after_restore, { sync_on: false, keeps_identity: true });
});

test("every web document maps onto the shared names: what comes back, what is only looked at, what never goes aside", () => {
  const back = Ax.restorable();
  const cases = [
    [["mtg", "decks", "d1"], "decks"], [["mtg", "lists", "lists"], "lists"], [["mtg", "lists", "wishlist"], "wishlist"],
    [["mtg", "lists", "binders"], "binders"], [["mtg", "items", "u1"], "collection"], [["mtg", "hidden", "h1"], "collection"],
    [["mtg", "sessions", "s1"], "logs"], [["mtg", "bookings", "b1"], "bookings"], [["*", "offers", "o1"], "offers"],
    [["*", "settings", "profile"], "profile"], [["*", "pending_trades", "t1"], "pending"], [["*", "settings", "relay"], "relay"],
    [["*", "settings", "friend_notes"], "friendnotes"], [["*", "settings", "friend_folders"], "friendfolders"],
    [["mtg", "friends", "p1"], "friendlibs"],
    [["*", "settings", "price_alarms"], "price_alarms"], [["*", "settings", "list_alarms"], "list_alarms"],   // web-preisalarme 16.12.
  ];
  for (const [[g, c, k], name] of cases) {
    assert.equal(Ax.kindOf(g, c, k), name, `${g}/${c}/${k}`);
    assert.equal(back(g, c, k), K.restore.includes(name), `${name} comes back: ${K.restore.includes(name)}`);
  }
  assert.equal(Ax.kindOf("mtg", "friends", "p1", { source: "relay" }), "friends_shared");
  for (const name of K.web_keeps_not) assert.ok(!cases.some(([, n]) => n === name), `${name}: the web keeps no such document`);
  for (const name of K.restore.filter(n => !K.web_keeps_not.includes(n))) assert.ok(cases.some(([, n]) => n === name), `${name} has a web document`);
});

test("set aside: nothing of the „never“ kinds is in the copy; the collection and its logs are", () => {
  const docs = [
    { g: "mtg", c: "items", _k: "u1", count: 4 }, { g: "mtg", c: "sessions", _k: "s1" }, { g: "mtg", c: "decks", _k: "d1" },
    { g: "mtg", c: "friends", _k: "p1", source: "relay" }, { g: "mtg", c: "friends", _k: "p2" },
    { g: "*", c: "settings", _k: "friend_notes", v: {} }, { g: "*", c: "settings", _k: "friend_folders", v: [] },
    { g: "*", c: "settings", _k: "relay", v: { friends: {} } }, { g: "*", c: "settings", _k: "profile", v: { name: "O" } },
  ];
  assert.deepEqual(Ax.ownOnly(docs).map(d => `${d.c}/${d._k}`), ["items/u1", "sessions/s1", "decks/d1", "settings/profile"]);
});

// lead 07.11.: on „keep the other device's state“ / a takeover the „never“ kinds come from the vault – this device's
// are neither in the state set aside nor kept (nothing of the old identity wanders into the shared one)
test("„never“ on taking another state: not in the copy set aside, and dropped with the rest (the vault's come instead)", async () => {
  const { watches } = await import("../logic/synclog.js");
  const docs = { friendlibs: ["mtg", "friends", "p2"], friendnotes: ["*", "settings", "friend_notes"], friendfolders: ["*", "settings", "friend_folders"] };
  for (const [name, [g, c, k]] of Object.entries(docs)) {
    assert.ok(K.never.includes(name), name);
    assert.equal(Ax.ownOnly([{ g, c, _k: k, v: {} }]).length, 0, `${name}: not set aside`);
    assert.equal(watches(g, c, k), true, `${name}: dropped when another state is taken (syncpair.couple / takeAll drop what the sync watches)`);
    assert.equal(Ax.restorable()(g, c, k), false, `${name}: never brought back`);
  }
});
