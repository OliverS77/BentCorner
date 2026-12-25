// z8 (Oliver/legal 16.12.2026, "alle an"): a NEW friend gets what I share – if the switch on the request is on (shown
// with what goes out, right above "Accept" and under the ID field, before anything goes out). Friends of before keep
// their state; a sent request from before the switch existed stays off. As the desktop (tests/test_share_per_friend
// PairingSwitch) – and the fixed price line at the trade (legal's sentence, the source that fits the game).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../logic/relay.js";
import * as Id from "../logic/identity.js";
import * as SH from "../logic/sharing.js";
import { memStore } from "./fakes.js";
import { _setJoined } from "../logic/boxgate.js";
_setJoined(async () => true);

async function world(friend = null) {
  const [mySeed, herSeed] = await Promise.all([Id.newSeed(), Id.newSeed()]);
  const her = await Id.address(herSeed), herPk = await Id.signPk(herSeed);
  const G = memStore();
  await G.put("settings", { id: "sync_seed", v: mySeed });
  await G.put("settings", { id: "relay", v: { registered: true, friends: friend ? { [her]: { name: "Kim", sign_pk: herPk, ...friend } } : {},
                                              audience: { mode: "only", codes: [] } } });
  const sent = [];
  const net = { t: () => 1793600000, async get() { return { sign_pk: herPk }; },
                async post(path, b) { sent.push(path); return {}; } };
  const env = kind => ({ kind, from: her, to: "", body: { name: "Kim" }, game: "*", _sign_pk: herPk });
  return { G, her, net, env, sent };
}
const audience = async G => (await G.get("settings", "relay")).v.audience.codes;

test("a received request is on – accepted, the friend is in the audience at once", async () => {
  const w = await world({ status: "in" });
  assert.equal(R.pendingShare((await R.friends({ G: w.G }))[0]), true);
  const res = await R.answer({ G: w.G, net: w.net, code: w.her, accept: true });
  assert.equal(res.shared, true);
  assert.deepEqual(await R.shareCodes({ G: w.G }), [w.her]);
  assert.equal("share" in (await R.friends({ G: w.G }))[0], false);
});

test("switched off in the row (or with the answer): nothing", async () => {
  const w = await world({ status: "in" });
  await R.setPendingShare({ G: w.G, code: w.her, on: false });
  assert.equal((await R.answer({ G: w.G, net: w.net, code: w.her, accept: true })).shared, false);
  assert.deepEqual(await R.shareCodes({ G: w.G }), []);
  const w2 = await world({ status: "in" });
  await R.answer({ G: w2.G, net: w2.net, code: w2.her, accept: true, share: false });
  assert.deepEqual(await audience(w2.G), []);
});

test("declined: nobody joins", async () => {
  const w = await world({ status: "in" });
  await R.answer({ G: w.G, net: w.net, code: w.her, accept: false });
  assert.deepEqual(await audience(w.G), []);
});

test("a sent request with the switch joins on their ok; an old one (no switch) stays off", async () => {
  const w = await world();
  await R.request({ G: w.G, net: w.net, code: w.her, share: true });
  assert.deepEqual(await R.shareCodes({ G: w.G }), []);   // nothing before the answer
  const ev = await R.apply({ G: w.G, net: w.net }, w.env("friend_ok"));
  assert.equal(ev.share, true);
  assert.deepEqual(await R.shareCodes({ G: w.G }), [w.her]);
  const old = await world({ status: "out" });
  assert.equal(R.pendingShare((await R.friends({ G: old.G }))[0]), false);
  assert.equal((await R.apply({ G: old.G, net: old.net }, old.env("friend_ok"))).share, false);
  assert.deepEqual(await R.shareCodes({ G: old.G }), []);
});

test("crossed requests: the switch of my sent one counts", async () => {
  const w = await world({ status: "out", share: true });
  const ev = await R.apply({ G: w.G, net: w.net }, w.env("friend"));
  assert.deepEqual([ev.kind, ev.share], ["friend_ok", true]);
  assert.deepEqual(await R.shareCodes({ G: w.G }), [w.her]);
});

test("friends of before keep their state (a late friend_ok changes nothing)", async () => {
  const w = await world({ status: "ok" });
  assert.equal((await R.apply({ G: w.G, net: w.net }, w.env("friend_ok"))).share, false);
  assert.deepEqual(await R.shareCodes({ G: w.G }), []);
  assert.equal(await R.setPendingShare({ G: w.G, code: w.her, on: true }), null);   // their switch lives in "Shared by you"
});

test("newFriend: posts anew only in Full Orbit", async () => {
  const w = await world({ status: "ok" });
  assert.equal(await SH.newFriend({ G: w.G, net: w.net, on: false }), false);
});

test("the line names what goes out – name and card back always", async () => {
  const S = memStore();
  const ctx = { G: memStore(), storeOf: () => S, game: "mtg", games: ["mtg"] };
  assert.equal(await SH.pairLine(ctx, "Kim", true), "You share with Kim: your name and your card back.");
  assert.equal(await SH.pairLine(ctx, "Kim", false), "Kim only sees your name and your card back.");
  await ctx.G.put("settings", { id: "share_library", v: true });
  assert.equal(await SH.pairLine(ctx, "", true), "If the person accepts, you share: your name, your card back and your library (cards, counts).");
});

test("the price line at the trade: legal's sentence, the source of the cards in the value", async () => {
  const S = await import("../logic/tradeswap.js"), I = await import("../i18n.js");
  const cm = { price: 2, est: false, checked: true }, est = { ...cm, est: true };
  for (const g of ["mtg", "pokemon"]) {
    assert.equal(S.priceSource([cm], g), "Cardmarket", g);
    assert.equal(S.priceSource([est], g), "TCGplayer", g);
    assert.equal(S.priceSource([est, cm], g), "Cardmarket/TCGplayer", g);
  }
  assert.equal(S.priceSource([cm], "yugioh"), "TCGplayer");
  assert.equal(S.priceSource([{ ...cm, game: "yugioh" }], "mtg"), "TCGplayer", "another game's card: its own rule");
  assert.equal(S.priceSource([{ ...cm, game: "mtg" }], "yugioh"), "Cardmarket");
  assert.equal(S.priceSource([cm, { ...est, checked: false }], "mtg"), "Cardmarket", "unchecked: not in the value");
  assert.equal(S.priceSource([cm, { ...est, price: null }], "mtg"), "Cardmarket", "no price: not in the value");
  assert.deepEqual(["mtg", "yugioh", "pokemon"].map(g => S.priceSource([], g)), ["Cardmarket", "TCGplayer", "TCGplayer"]);
  assert.equal(I.tr(S.VALUE_NOTE, { value: "12,30 €", source: "Cardmarket" }),
               "Estimated value: 12,30 € (guide value from Cardmarket, fetched once a day. No guarantee – the shop shows the current price.)");
});
