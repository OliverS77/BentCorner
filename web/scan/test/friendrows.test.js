// Review H2-5 (08.11.): a friend's lists and deltas are checked – game key (never "*" or a hidden namespace), the rows'
// shape (a lang 5 crashed the friend's view), and one cap per friend document.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../logic/relay.js";
import { memStore } from "./fakes.js";

const f = { pid: "p1", name: "Anna", status: "ok" };
const row = ["mh2", "50", "en", 0, 1, "Counterspell"];

test("rows in shape: a number for lang, a huge string, a count 0 – the list isn't taken", () => {
  assert.ok(R.cleanList({ app: "BentCorner", id: "p1", c: [row], w: [["Bolt", 2]] }, f));
  for (const bad of [["mh2", "50", 5, 0, 1], ["mh2", "50", "en", 0, 0], ["x".repeat(40), "50", "en", 0, 1], ["mh2", "50", "en", 0, 1, "n".repeat(500)], { set: "mh2" }]) {
    assert.equal(R.cleanList({ app: "BentCorner", id: "p1", c: [bad] }, f), null, JSON.stringify(bad).slice(0, 40));
  }
  assert.equal(R.cleanList({ app: "BentCorner", id: "p1", c: [], w: [[5]] }, f), null);
  assert.equal(R.cleanList({ app: "BentCorner", id: "p1", c: Array(R.MAX_ROWS + 1).fill(row) }, f), null, "too many rows");
});

test("a parcel naming „*“ or an unknown game is dropped (list, delta, board key/gone)", async () => {
  const G = memStore();
  await G.put("settings", { id: "sync_seed", v: "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=" });
  await G.put("settings", { id: "relay", v: { friends: { ABCDEF0123456789: { ...f } } } });
  const env = (kind, game, body) => ({ kind, game, from: "ABCDEF0123456789", body });
  assert.equal(await R.apply({ G }, env("list", "*", { app: "BentCorner", id: "p1", c: [row] })), null);
  assert.equal(await R.apply({ G }, env("list", "hidden-ns", { app: "BentCorner", id: "p1", c: [row] })), null);
  assert.equal(await R.apply({ G }, env("list_delta", "*", { id: "p1", d: { "a|1|en|0": 1 } })), null);
  assert.equal(await R.apply({ G }, env("board_key", "*", { game: "*", slot: "lists", key: "k" })), null);
  assert.equal(await R.apply({ G }, env("board_gone", "*", { game: "x".repeat(300), slot: "lists" })), null);
  assert.ok(await R.apply({ G }, env("list", "mtg", { app: "BentCorner", id: "p1", c: [row] })));
});

test("a delta that would grow the list past the cap: refetched instead, nothing written", async () => {
  const S = memStore(), storeOf = () => S;
  await S.put("friends", { id: "p1", cards: Array.from({ length: R.MAX_ROWS }, (_, i) => ["s", String(i), "en", 0, 1]), wants: [] });
  assert.equal(await R.applyDelta(storeOf, "mtg", "p1", { "s|new|en|0": 1 }), false);
  assert.equal((await S.get("friends", "p1")).cards.length, R.MAX_ROWS);
});
