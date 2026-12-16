// A friend whose address is gone at the server („Alles löschen, auch online“, lead/legal/Gordon 05.12.2026,
// docs/entscheidungen/loeschen-gone.md): everything of theirs goes here, like removing them – but ONLY on an unambiguous
// "gone" for exactly that address: the read says 410 {gone} and nothing else, and /v1/key/<their address> says 410 {gone}
// too. Never on a network error, 5xx, 404 (unknown – e.g. a server restored from an old or empty backup), 403 (blocked),
// a move (moved note / fwd / per_device / by) or a removed device. Finished trades (offers, bookings) stay.
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../logic/relay.js";
import * as DF from "../logic/deckfriends.js";
import * as Id from "../logic/identity.js";
import { memStore } from "./fakes.js";

const fail = (status, body = {}) => Object.assign(new R.RelayError("x", "x", status), { body });
const GONE = fail(410, { error: "Adresse gewechselt", gone: true });

async function world() {
  const [kimSeed, annaSeed] = await Promise.all([Id.newSeed(), Id.newSeed()]);
  const KIM = await Id.address(kimSeed);
  const G = memStore(), games = new Map([["mtg", memStore()], ["pokemon", memStore()]]);
  const storeOf = g => games.get(g); storeOf.games = () => ["mtg", "pokemon"];
  await G.put("settings", { id: "sync_seed", v: annaSeed });
  await G.put("settings", { id: "relay", v: { friends: { [KIM]: { status: "ok", name: "Kim", back: "starry", pid: "k".repeat(32),
    sign_pk: await Id.signPk(kimSeed), boards: { "mtg/decks": { key: "K" }, "mtg/lists": { key: "L" } } } }, audience: { mode: "only", codes: [KIM] } } });
  await storeOf("mtg").put("friends", { id: "k".repeat(32), name: "Kim", source: "relay", c: [] });
  await DF.keepFriendDecks(storeOf, "mtg", KIM, [{ id: "d1", name: "Atraxa", format: "commander", commanders: [], cards: [] }], 1);
  await G.put("offers", { id: "o1", friend: KIM, done: true });
  await G.put("bookings", { id: "b1", friend: KIM });
  const keyAnswer = { v: GONE };   // what /v1/key/<Kim> answers
  const net = { t: () => 1_794_000_000, async get(path) { assert.equal(path, `/v1/key/${KIM}`); if (keyAnswer.v) throw keyAnswer.v; return { sign_pk: "x" }; } };
  const has = async () => ({ entry: !!(await G.get("settings", "relay")).v.friends[KIM], decks: (await DF.friendDecks(storeOf, "mtg", KIM)).length,
    lists: !!(await storeOf("mtg").get("friends", "k".repeat(32)).catch(() => null)) });
  return { G, net, storeOf, KIM, keyAnswer, has, ctx: { G, net, storeOf } };
}
const ALL = { entry: true, decks: 1, lists: true };

test("gone for exactly this address (the read and /v1/key): everything of theirs goes, quietly; finished trades stay", async () => {
  const w = await world();
  assert.equal(await R.healGone(w.ctx, w.KIM, GONE), true);
  assert.deepEqual(await w.has(), { entry: false, decks: 0, lists: false });
  assert.equal((await w.G.get("settings", "relay")).v.audience.codes.includes(w.KIM), false);
  assert.ok(await w.G.get("offers", "o1"), "a trade stays");
  assert.ok(await w.G.get("bookings", "b1"), "a booking stays");
});

test("the read is not a plain gone: network error, 5xx, 404, 403, moved note, fwd, per_device, by, removed – nothing goes", async () => {
  const cases = [fail(0), fail(500), fail(502), fail(503), fail(404, { unknown: true }), fail(403, {}), fail(429, {}),
    fail(410, { moved: "note" }), fail(410, { fwd: "sealed" }), fail(410, { moved: true, per_device: true }),
    fail(410, { gone: true, by: "x" }), fail(410, { gone: true, removed: true }), fail(410, {}), fail(410, { gone: "yes" }),
    new Error("time-out"), null];
  for (const e of cases) {
    const w = await world();
    assert.equal(await R.healGone(w.ctx, w.KIM, e), false, JSON.stringify(e?.body ?? String(e)));
    assert.deepEqual(await w.has(), ALL);
  }
});

test("/v1/key/<them> doesn't confirm (my own address is the gone one, a server restored from an empty/old backup, no answer): nothing goes", async () => {
  for (const ans of [null /* 200: they exist – the 410 was about me */, fail(404, { unknown: true }) /* empty/old database */,
                     fail(0), fail(500), fail(410, { fwd: "x" }), fail(410, { gone: true, removed: true })]) {
    const w = await world();
    w.keyAnswer.v = ans;
    assert.equal(await R.healGone(w.ctx, w.KIM, GONE), false, JSON.stringify(ans?.body ?? ans));
    assert.deepEqual(await w.has(), ALL);
  }
});

test("a blocked friend or one not known here: nothing happens (their own ways)", async () => {
  const w = await world();
  const st = (await w.G.get("settings", "relay")).v;
  st.friends[w.KIM].status = "blocked";
  await w.G.put("settings", { id: "relay", v: st });
  assert.equal(await R.healGone(w.ctx, w.KIM, GONE), false);
  assert.equal(await R.healGone(w.ctx, "0".repeat(16), GONE), false);
});

test("goneCheck: one read per friend; gone -> healed, any other answer -> kept", async () => {
  const w = await world();
  const posts = [];
  const net = { ...w.net, async post(path, b) { posts.push(path); if (path === "/v1/register") return { ok: true }; throw GONE; } };
  assert.equal(await R.goneCheck({ G: w.G, net, storeOf: w.storeOf }), 1);
  assert.deepEqual(await w.has(), { entry: false, decks: 0, lists: false });
  const w2 = await world();
  const net2 = { ...w2.net, async post(path) { if (path === "/v1/register") return { ok: true }; throw fail(0); } };
  assert.equal(await R.goneCheck({ G: w2.G, net: net2, storeOf: w2.storeOf }), 0);
  assert.deepEqual(await w2.has(), ALL);
});
