// logic/guard.js + the key change's parcels against performance's docs/web/guard-vectors.json (desk-duties a6a18c4b,
// net/guard.py + net/rekey.py): the protect code -> main_pk and sig_main exactly (Ed25519 is deterministic); the
// desktop's move note opens and passes every check on the web, the tampered one is refused; "by" sealed like the desktop.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as Gd from "../logic/guard.js";
import * as R from "../logic/relay.js";
import * as Id from "../logic/identity.js";
import { vaultSeal, vaultOpen } from "../logic/pairing.js";
import { normRescue } from "../logic/rescue.js";
import { memStore } from "./fakes.js";

const V = JSON.parse(readFileSync(new URL("./guard.fixture.json", import.meta.url), "utf-8"));

// S5 = b (08.11.): the v1 key vectors (one Argon2id run, global salt) are gone with v1 – test/codev2.test.js
// checks the v2 derivation against the shared docs/web/code-vectors-v2.json

test("the desktop's move note: opens with the friend's seed, every check passes -> moved; tampered -> refused", async () => {
  const r = V.rekey;
  const G = memStore();
  await G.put("settings", { id: "sync_seed", v: r.seeds.friend });
  assert.equal(await Id.address(r.seeds.friend), r.codes.friend);
  const oldPk = await Id.signPk(r.seeds.old);
  await G.put("settings", { id: "relay", v: { friends: { [r.codes.old]: { status: "ok", name: "Oliver", sign_pk: oldPk } } } });
  const net = { async get(path) { if (path === `/v1/key/${r.codes.new}`) return { sign_pk: r.new_sign_pk }; throw new Error(path); } };
  assert.equal(Id.line("rekey_friend", r.codes.old, r.codes.new, r.codes.friend, r.body.t), r.sig_old_message);
  const env = await R.openParcel({ G, net }, r.data);
  assert.deepEqual(env.body, r.body);
  // M8: the parcel note counts with the server's confirmation (board/get on the old address -> 410 {moved: the note})
  const confirm = { ...net, t: () => 1, async post(path, b) {
    if (path === "/v1/board/get" && b.owner === r.codes.old) throw Object.assign(new Error("410"), { status: 410, body: { moved: r.data } });
    throw new Error(path); } };
  assert.deepEqual(await R.apply({ G, net: confirm }, env), { kind: "moved", code: r.codes.old, name: "Oliver" });
  const G2 = memStore();
  await G2.put("settings", { id: "sync_seed", v: r.seeds.friend });
  await G2.put("settings", { id: "relay", v: { friends: { [r.codes.old]: { status: "ok", name: "Oliver", sign_pk: oldPk } } } });
  const bad = await R.openParcel({ G: G2, net: { async get() { return { sign_pk: r.new_sign_pk }; } } }, r.tampered);
  assert.equal(bad ? await R.apply({ G: G2 }, bad) : null, null);
});

test("by: sealed with the old vault key like the desktop (nonce 0), its sha256; the web reads the name back", async () => {
  const r = V.rekey;
  const sealed = await vaultSeal(r.seeds.old, { v: 1, name: r.by.name }, Buffer.alloc(24).toString("base64"));
  assert.equal(sealed, r.by.sealed);
  assert.equal(await Id.digest(sealed), r.by.sha256);
  assert.equal((await vaultOpen(r.seeds.old, r.by.sealed)).name, r.by.name);
});
