// Review H2-1 (08.11.): a friend's profile ID is fixed when the friendship is made – a later friend / friend_ok parcel
// can't change it, an empty one doesn't switch the list check off, and nobody gets another friend's ID.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../logic/relay.js";
import { memStore } from "./fakes.js";

const A = "A".repeat(16), M = "B".repeat(16);   // Ben (A) and Mallory (M), both friends
async function setup() {
  const G = memStore();
  await G.put("settings", { id: "relay", v: { friends: {
    [A]: { name: "Ben", pid: "pid-ben", status: "ok", sign_pk: "a" },
    [M]: { name: "Mallory", pid: "pid-mal", status: "ok", sign_pk: "m" } } } });
  return G;
}
const env = (from, kind, body) => ({ from, kind, body, _sign_pk: "m" });

test("a friend can't take another friend's ID (friend_ok and friend parcels)", async () => {
  const G = await setup();
  await R.apply({ G }, env(M, "friend_ok", { name: "Mallory", pid: "pid-ben" }));
  await R.apply({ G }, env(M, "friend", { name: "Mallory", pid: "pid-ben" }));
  const fs = Object.fromEntries((await R.friends({ G })).map(f => [f.code, f]));
  assert.equal(fs[M].pid, "pid-mal", "Mallory keeps her own ID");
  assert.equal(await R.friendOfProfile({ G }, "pid-ben"), A, "tickets for Ben still go to Ben");
});

test("an empty ID never replaces one, and a list without the friend's ID is refused", async () => {
  const G = await setup();
  await R.apply({ G }, env(M, "friend_ok", { name: "Mallory", pid: "" }));
  const m = (await R.friends({ G })).find(f => f.code === M);
  assert.equal(m.pid, "pid-mal");
  assert.equal(R.cleanList({ app: "BentCorner", id: "pid-ben", c: [] }, { ...m, pid: "" }), null, "no ID: no list");
});

test("a NEW request with an ID another friend has is taken without that ID", async () => {
  const G = await setup();
  const X = "C".repeat(16);
  await R.apply({ G }, { from: X, kind: "friend", body: { name: "X", pid: "pid-ben" }, _sign_pk: "x" });
  const x = (await R.friends({ G })).find(f => f.code === X);
  assert.equal(x.pid, "", "a taken ID is not given to a second friend");
  assert.equal(await R.friendOfProfile({ G }, "pid-ben"), A);
});
