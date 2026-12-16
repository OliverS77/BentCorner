// The profile on the shared log and deck images (collection/share.py, deckshare._profile; lead 03.11.): the name and
// the card back the user chose – never the default back (a pixel copy of a game's back: no logo, no brand on a shared
// image). Without a chosen back only the name; neither: nothing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { profileOf } from "../pages/sharelog.js";
import { PRESETS, DEFAULT_BACK, normalize } from "../logic/backs.js";

const store = v => ({ global: { get: async (coll, id) => (coll === "settings" && id === "profile" && v ? { id: "profile", v } : null) } });
const ID = "0123456789abcdef0123456789abcdef";

test("no profile, or neither name nor chosen back: nothing on the image", async () => {
  assert.equal(await profileOf(store(null)), null);
  assert.equal(await profileOf(store({ id: ID, name: "", back: null })), null);
  assert.equal(await profileOf(store({ id: ID, name: "  ", back: "not a back" })), null);
});

test("a name without a chosen back: the name only – the default back is never drawn", async () => {
  assert.deepEqual(await profileOf(store({ id: ID, name: "Oli", back: null })), { name: "Oli", back: null });
  assert.deepEqual(await profileOf(store({ id: ID, name: "Oli", back: "v3;broken" })), { name: "Oli", back: null });
  // the default stored as a back (picked as "Magic", or the desktop's ensure()) is never drawn either
  assert.deepEqual(await profileOf(store({ id: ID, name: "Oli", back: DEFAULT_BACK })), { name: "Oli", back: null });
  assert.deepEqual(await profileOf(store({ id: ID, name: "Oli", back: normalize(DEFAULT_BACK) })), { name: "Oli", back: null });
  assert.equal(await profileOf(store({ id: ID, name: "", back: DEFAULT_BACK })), null);
});

test("the back the user chose comes along", async () => {
  const mine = PRESETS.find(p => p.key === "nacht").data;   // an own back, not a game's
  assert.deepEqual(await profileOf(store({ id: ID, name: "", back: mine })), { name: "", back: mine });
  assert.deepEqual(await profileOf(store({ id: ID, name: "Oli", back: mine })), { name: "Oli", back: mine });
});
