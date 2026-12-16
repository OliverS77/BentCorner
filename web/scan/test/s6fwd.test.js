// S6 + H1-6 (performance's desk-s6-fwdsig, 08.11., PC = web): after „remove one device“ every remaining device gets the
// new seed in a letter signed by the OLD identity; the removing device seals only for devices its own list knows.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as DK from "../logic/devkeys.js";
import * as Id from "../logic/identity.js";
import * as K from "../logic/rekey.js";

const V = JSON.parse(readFileSync(new URL("./fwd-vectors.fixture.json", import.meta.url), "utf-8"));
const kvMem = () => { const m = new Map(); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); } }; };

test("the PC's vectors: same addresses, same line, same signature", async () => {
  assert.equal(await Id.address(V.old_seed), V.old);
  assert.equal(await Id.address(V.new_seed), V.new);
  const l = await K.fwdLetter(V.old_seed, { seed: V.new_seed, code: V.new, old: V.old, dev: V.dev, t: V.t });
  assert.equal(Id.line("fwd3", V.old, V.new, V.dev, V.t, await Id.digest(V.new_seed)), V.line);
  assert.equal(l.sig, V.sig);
  assert.equal(l.v, 3);
});

test("the receiver drops everything but a right v3 letter for itself", async () => {
  const good = { v: 3, seed: V.new_seed, code: V.new, old: V.old, dev: V.dev, t: V.t, sig: V.sig };
  const ok = o => DK.checkFwd({ ...good, ...o }, { oldSeed: V.old_seed, dev: V.dev });
  assert.equal(await ok({}), true);
  assert.equal(await ok({ v: 2 }), false, "v2");
  assert.equal(await ok({ dev: "d0000000000000000" }), false, "another device's letter");
  assert.equal(await ok({ old: "0000000000000000" }), false, "another old address");
  assert.equal(await ok({ t: V.t + 1 }), false, "signature over another time");
  assert.equal(await ok({ code: "0000000000000000" }), false, "code not the seed's");
  const other = await Id.newSeed();
  assert.equal(await ok({ seed: other, code: await Id.address(other) }), false, "a swapped seed breaks the signature");
  assert.equal(await DK.checkFwd(good, { oldSeed: await Id.newSeed(), dev: V.dev }), false, "signed by another identity");
});

test("H1-6: a device on the server the own list doesn't know -> nothing sealed, nothing sent", async () => {
  const kv = kvMem(); DK._setDefault(kv);
  const seed = await Id.newSeed(), me = await DK.mine(kv), other = await DK.mine(kvMem()), stranger = await DK.mine(kvMem());
  const rows = [{ dev_id: me.dev_id, added_by: me.dev_id, ...me }, { dev_id: other.dev_id, added_by: me.dev_id, ...other },
                { dev_id: stranger.dev_id, added_by: me.dev_id, ...stranger }, { dev_id: "dgone", added_by: me.dev_id, box_pk: me.box_pk }];
  const sent = [];
  const net = { t: () => 1_800_000_000, post: async (p, b) => { sent.push(p); return p === "/v1/dev/list" ? { list: rows, reg_version: 1 } : { ok: true }; },
                register: async () => ({ ok: true }) };
  const G = { get: async (c, id) => (id === "sync_seed" ? { v: seed } : null), put: async () => {}, del: async () => {} };
  await assert.rejects(K.removeOne({ G, net, dev: "dgone", known: new Set([other.dev_id]) }), e => e.kind === "unknown_device");
  await assert.rejects(K.removeOne({ G, net, dev: "dgone" }), e => e.kind === "unknown_device", "no own list: never");
  assert.deepEqual(sent, ["/v1/dev/list", "/v1/dev/list"]);
  DK._setDefault(null);
});

test("the page names it (performance's line)", () => {
  const src = readFileSync(new URL("../pages/reqnote.js", import.meta.url), "utf-8");
  assert.match(src, /e\?\.kind === "unknown_device" \? "dv_rm_unknown"/);
  const T = readFileSync(new URL("../i18n/devices.js", import.meta.url), "utf-8");
  assert.ok(T.includes("Ein Gerät auf dem Server steht nicht in deiner eigenen Geräteliste – nichts wurde geändert. Versuch es in einer Minute noch einmal."));
});
