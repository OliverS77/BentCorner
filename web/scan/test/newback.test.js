// Sternennacht for new users (lead 04.12.2026 via Gordon, docs/entscheidungen/kartenruecken-standard.md): a profile
// without a back still shows Magic (DEFAULT_BACK); only a real first install stores Sternennacht once (pages/setup.js);
// joining another device, a backup or an existing profile never get it; the Magic copy never goes out, a stored
// Sternennacht does.
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import P from "../logic/backpresets.js";
import * as B from "../logic/backs.js";
import * as F from "../logic/friends.js";
import * as S from "../logic/setup.js";
import * as so from "../logic/syncops.js";
import { restorable } from "../logic/aside.js";
import { watches } from "../logic/synclog.js";
import * as SP from "../logic/syncpair.js";

const ID = "a".repeat(32), KIM = "k".repeat(32);
const preset = k => B.PRESETS.find(p => p.key === k).data;

test("the keys as the PC exports them: default Magic, new users Sternennacht", () => {
  assert.equal(P.default, "mtg");
  assert.equal(P.new_default, "nacht");
  assert.equal(B.DEFAULT_BACK, preset("mtg"));
  assert.equal(B.NEW_USER_BACK, preset("nacht"));
  assert.notEqual(B.NEW_USER_BACK, B.DEFAULT_BACK);
});

test("new: a real first install – setup never started, no profile, no data – makes the profile with Sternennacht", () => {
  assert.equal(S.firstInstall(null, null, false), true);
  const r = F.newUser(() => ID);
  assert.deepEqual(r, { id: "profile", v: { id: ID, name: "", back: B.NEW_USER_BACK, new_back: true } });
  assert.equal(F.profile(r).back, B.NEW_USER_BACK);
  // the name step only adds the name: the back and its mark stay
  const n = F.withName(r, "Mia");
  assert.deepEqual(n.v, { id: ID, name: "Mia", back: B.NEW_USER_BACK, new_back: true });
  // a back chosen on #/profile/back is the user's own – no mark any more (also when Sternennacht is chosen again)
  assert.equal(F.withBack(n, preset("ozean")).v.new_back, undefined);
  assert.equal(F.withBack(n, B.NEW_USER_BACK).v.new_back, undefined);
  // the setup did not start again / the visit is not the first: nothing
  assert.equal(S.firstInstall({ v: "name" }, null, false), false);   // left in the middle, back again
  assert.equal(S.firstInstall({ v: "done" }, null, false), false);
});

test("existing: a profile without a back stays without – shown as Magic, nothing written", () => {
  const old = { id: "profile", v: { id: ID, name: "Kim" } };
  assert.equal(S.firstInstall(null, old, false), false);              // an existing profile
  assert.equal(S.firstInstall(null, { id: "profile", v: { id: ID, name: "" } }, false), false);
  assert.equal(S.firstInstall(null, null, true), false);              // data here already (an old visit)
  assert.equal(F.profile(old).back, null);
  assert.equal(B.normalize(F.profile(old).back), B.normalize(B.DEFAULT_BACK));   // the default as before
  const n = F.withName(old, "Kim B.");
  assert.equal(n.v.back, null);
  assert.equal(n.v.new_back, undefined);
});

test("joining: a Sternennacht nobody chose takes the vault's back and name – never goes over the others' profile", () => {
  const mine = F.newUser(() => ID).v;
  // the PC stores Magic explicitly (userprofile.ensure), a web profile may have none
  assert.deepEqual(F.joinedProfile(mine, { id: KIM, name: "Kim", back: B.DEFAULT_BACK }), { id: ID, name: "Kim", back: B.DEFAULT_BACK });
  assert.deepEqual(F.joinedProfile(mine, { id: KIM, name: "Kim" }), { id: ID, name: "Kim", back: null });
  assert.deepEqual(F.joinedProfile(mine, { id: KIM, name: "Kim", back: preset("pilz") }).back, preset("pilz"));
  // a name typed in the setup stays this device's (as before), only the back is not taken over
  assert.deepEqual(F.joinedProfile({ ...mine, name: "Mia" }, { id: KIM, name: "Kim", back: preset("pilz") }),
    { id: ID, name: "Mia", back: preset("pilz") });
  // nothing in the vault yet: this device is the start – its Sternennacht goes up (the mark goes)
  assert.deepEqual(F.joinedProfile(mine, null), { id: ID, name: "", back: B.NEW_USER_BACK });
  // a chosen back is never touched
  const chosen = F.withBack(F.newUser(() => ID), B.NEW_USER_BACK).v;
  assert.deepEqual(F.joinedProfile(chosen, { id: KIM, name: "Kim", back: B.DEFAULT_BACK }), { ...chosen, name: "Kim" });   // only the empty name
});

test("joining: the first exchange's seed sends no op for the profile (vault Magic + name), the mark never travels", () => {
  const vault = new so.State();
  const pc = so.seedOps(new so.Clock("pcpc", 0, 0, () => 1764400000000), "*", "profile", { id: KIM, name: "Kim", back: B.DEFAULT_BACK }, null);
  for (const o of pc.ops) vault.apply(o);
  const me = vault.value("*/profile", "me");
  assert.equal(me.back, B.DEFAULT_BACK);
  const clock = () => new so.Clock("webb", 0, 0, () => 1764500000000);
  // without the guard the new phone would have sent Sternennacht and an empty name over Kim's profile
  const raw = so.seedOps(clock(), "*", "profile", F.newUser(() => ID).v, vault);
  assert.ok(raw.ops.length > 0);
  const seeded = so.seedOps(clock(), "*", "profile", F.joinedProfile(F.newUser(() => ID).v, me), vault);
  assert.deepEqual(seeded.ops, []);
  // the mark is no synced field: the PC never sees it
  assert.ok(!JSON.stringify(so.seedOps(clock(), "*", "profile", F.newUser(() => ID).v, null).ops).includes("new_back"));
});

test("joining with an existing profile that never chose a back (null): the account's chosen back stays (lead 04.12., case d)", () => {
  const vault = new so.State();
  const pilz = preset("pilz");
  for (const o of so.seedOps(new so.Clock("pcpc", 0, 0, () => 1764400000000), "*", "profile", { id: KIM, name: "Kim", back: pilz }, null).ops) vault.apply(o);
  const me = vault.value("*/profile", "me");
  const clock = () => new so.Clock("webb", 0, 0, () => 1764500000000);
  const old = { id: ID, name: "Kim" };
  // without the guard null would have deleted Kim's chosen back
  assert.deepEqual(so.seedOps(clock(), "*", "profile", old, vault).ops.map(o => o.s), [{ back: null }]);
  const v = F.joinedProfile(old, me);
  assert.deepEqual(v, { id: ID, name: "Kim", back: pilz });
  assert.deepEqual(so.seedOps(clock(), "*", "profile", v, vault).ops, []);
  // a back chosen here and a typed name stay this device's (as before)
  const mine = { id: ID, name: "Mia", back: preset("ozean") };
  assert.equal(F.joinedProfile(mine, me), mine);
  // nothing to take (no back there either, or no vault): the same object, nothing written
  assert.equal(F.joinedProfile(old, { id: KIM, name: "Kim" }), old);
  assert.equal(F.joinedProfile(old, null), old);
});

test("an account with only a profile: never silently \"mine\" – merged, so its profile isn't overwritten (lead 04.12., case f)", () => {
  const none = { decks: 0, lists: 0, wishes: 0, binders: 0, friends: 0, cards: 0 }, some = { ...none, decks: 2, cards: 40 };
  const vault = new so.State();
  assert.equal(SP.hasProfile(vault), false);
  for (const o of so.seedOps(new so.Clock("pcpc", 0, 0, () => 1764400000000), "*", "profile", { id: KIM, name: "Kim", back: preset("pilz") }, null).ops) vault.apply(o);
  assert.equal(SP.hasProfile(vault), true);
  assert.deepEqual(SP.joinQuestion(none, none, { profile: true }), { ask: false, mode: "merge" });
  assert.deepEqual(SP.joinQuestion(some, none, { profile: true }), { ask: false, mode: "merge" });
  // an empty vault: as before – this device's state goes up (a new user's start)
  assert.deepEqual(SP.joinQuestion(some, none, { profile: false }), { ask: false, mode: "mine" });
  assert.deepEqual(SP.joinQuestion(none, none), { ask: false, mode: "mine" });
  // data there: the profile changes nothing
  assert.deepEqual(SP.joinQuestion(none, some, { profile: true }), { ask: false, mode: "merge" });
  assert.equal(SP.joinQuestion(some, { ...some, cards: 1 }, { profile: true }).ask, true);
});

test("backup: bringing one back replaces the profile record whole – its back (or none) as it was saved", () => {
  assert.equal(restorable()("*", "settings", "profile"), true);
  assert.equal(watches("*", "settings", "profile"), true);   // joining "keep the other's": dropped, the vault's comes
});

test("sharing: the Magic copy never goes out, a stored Sternennacht does; a friend without a back shows Magic", () => {
  assert.equal(B.sharedBack(B.DEFAULT_BACK), null);
  assert.equal(B.sharedBack(null), null);
  assert.equal(B.sharedBack(B.NEW_USER_BACK), B.NEW_USER_BACK);
  const friend = F.profile({ v: { id: KIM, name: "Kim" } });
  assert.equal(B.normalize(friend.back), B.normalize(B.DEFAULT_BACK));
});
