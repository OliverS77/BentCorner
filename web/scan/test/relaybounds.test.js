// review H2-6 (ports 10.11.): what strangers and friends can make this device keep is bounded – at most MAX_IN open
// requests (the oldest go), a declined person comes back only after NO_WAIT, a friend's boards at most MAX_SLOTS.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../logic/relay.js";
import { memStore } from "./fakes.js";

const code = i => ("A" + String(i).padStart(15, "0")).slice(0, 16);
const env = (kind, body, from = "AAAAAAAAAAAAAAAA") => ({ kind, from, to: "", body, game: "mtg", _sign_pk: "x" });
const friends = async G => (await G.get("settings", "relay")).v.friends;

test("more than MAX_IN strangers: the oldest open requests go, the newest stay", async () => {
  const G = memStore();
  for (let i = 0; i < R.MAX_IN + 5; i++) {
    assert.equal((await R.apply({ G }, env("friend", { name: "P" + i }, code(i))))?.kind, "friend");
    const f = await friends(G); f[code(i)].t = 1000 + i; await G.put("settings", { id: "relay", v: { ...(await G.get("settings", "relay")).v, friends: f } });
  }
  const open = Object.entries(await friends(G)).filter(([, f]) => f.status === "in").map(([c]) => c);
  assert.equal(open.length, R.MAX_IN);
  assert.ok(!open.includes(code(0)) && open.includes(code(R.MAX_IN + 4)));
});

test("a declined person asking again: ignored for NO_WAIT, then an open request again", async () => {
  const G = memStore();
  await G.put("settings", { id: "relay", v: { friends: { AAAAAAAAAAAAAAAA: { status: "no", name: "Max", t: Date.now() / 1000 - 3600 } } } });
  assert.equal(await R.apply({ G }, env("friend", { name: "Max" })), null);
  assert.equal((await friends(G)).AAAAAAAAAAAAAAAA.status, "no");
  await G.put("settings", { id: "relay", v: { friends: { AAAAAAAAAAAAAAAA: { status: "no", name: "Max", t: Date.now() / 1000 - R.NO_WAIT - 60 } } } });
  assert.equal((await R.apply({ G }, env("friend", { name: "Max" })))?.kind, "friend");
  assert.equal((await friends(G)).AAAAAAAAAAAAAAAA.status, "in");
});

test("a friend's boards: at most MAX_SLOTS; an existing one may still change", async () => {
  const G = memStore();
  await G.put("settings", { id: "relay", v: { friends: { AAAAAAAAAAAAAAAA: { status: "ok", name: "Anna", pid: "a".repeat(32), sign_pk: "x" } } } });
  for (let i = 0; i < R.MAX_SLOTS; i++) assert.equal((await R.apply({ G }, env("board_key", { game: "mtg", slot: "s" + i, key: "k" })))?.kind, "board_key");
  assert.equal(await R.apply({ G }, env("board_key", { game: "mtg", slot: "one-more", key: "k" })), null);
  assert.equal((await R.apply({ G }, env("board_key", { game: "mtg", slot: "s3", key: "k2" })))?.kind, "board_key");
  const b = (await friends(G)).AAAAAAAAAAAAAAAA.boards;
  assert.equal(Object.keys(b).length, R.MAX_SLOTS);
  assert.equal(b["mtg/s3"].key, "k2");
});
