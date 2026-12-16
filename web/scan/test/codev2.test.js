// S5 = b + A2 (Oliver 08.11.): the protection/rescue code with a salt per ID – the web's functions against the vectors
// both sides agreed on BEFORE building (docs/web/code-vectors-v2.json faef2620, performance; ports checked them).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as Rs from "../logic/rescue.js";
import * as Gd from "../logic/guard.js";
import * as Id from "../logic/identity.js";
import * as DK from "../logic/devkeys.js";
import { lib } from "../logic/sodium.js";

const V = JSON.parse(readFileSync(new URL("./code-vectors-v2.fixture.json", import.meta.url), "utf-8"));
const nonceB64 = Buffer.from(V.nonce_hex, "hex").toString("base64");

for (const c of V.cases) {
  test(`[${c.name}] rid, envelope, main key and the server lines – byte for byte`, async () => {
    assert.equal(Rs.normRescue(c.code_typed), c.code_norm);
    assert.equal(await Rs.rescueId(c.code_typed), c.rid);
    const k = await Rs.codeKeys(c.code_typed, V.salt_b64);
    assert.equal(Buffer.from(k.rk).toString("hex"), c.rk_hex);
    assert.equal(Buffer.from(k.main).toString("hex"), c.main_seed_hex);
    const main = await Gd.mainOf(c.code_typed, V.salt_b64);
    assert.equal(main.pk, c.main_pk_b64);
    assert.equal(await Rs.rescueSeal(c.code_typed, V.seed_b64, V.salt_b64, nonceB64), c.envelope);
    assert.deepEqual(await Rs.rescueOpenFull(c.code_typed, c.envelope), { seed: V.seed_b64, salt: V.salt_b64 });
    // the guard lines through guard.js (the box gets these bodies)
    const G = { get: async (s, id) => (id === "sync_seed" ? { v: V.seed_b64 } : null) };
    const sent = [];
    const net = { t: () => V.t, post: async (p, b) => { sent.push([p, b]); return { ok: true }; } };
    await Gd.guardSet({ G, net, main, salt: V.salt_b64, old: main });
    await Gd.guardRequest({ G, net, main, rid: c.rid, data: c.envelope, salt: V.salt_b64 });
    const [set, req] = sent.map(x => x[1]);
    assert.equal(set.salt, V.salt_b64);
    assert.equal(set.sig, c.guard_set_sig);
    assert.equal(set.sig_main, c.guard_set_sig_main);
    assert.equal(req.sig, c.guard_req_sig);
    assert.equal(await Id.verify(await Id.signPk(V.seed_b64), c.guard_set_line, set.sig), true);
    assert.equal(await Id.verify(await Id.signPk(V.seed_b64), c.guard_req_line, req.sig), true);
  });

  test(`[${c.name}] A2: the joining device's dev_add – sig_id, sig_dev, sig_main`, async () => {
    const s = await lib(), D = c.dev_add;
    const kv = { m: new Map(), get: async function (k) { return this.m.get(k); }, put: async function (k, v) { this.m.set(k, v); }, del: async function (k) { this.m.delete(k); } };
    kv.m.set("devkey", { dev_id: D.dev_id, sign_sk: s.to_base64(Buffer.from(D.dev_sign_seed_hex, "hex"), s.base64_variants.ORIGINAL),
                       box_sk: s.to_base64(Buffer.from(D.dev_box_sk_hex, "hex"), s.base64_variants.ORIGINAL), code: "", pending: "" });
    const sent = [];
    const net = { t: () => V.t, post: async (p, b) => { sent.push(b); return { ok: true }; } };
    const main = await Gd.mainOf(c.code_typed, V.salt_b64);
    await DK.register({ net, seed: V.seed_b64, kv, main });
    const b = sent[0];
    assert.deepEqual([b.by, b.sig_id, b.sig_dev, b.sig_main], ["", D.sig_id, D.sig_dev, D.sig_main]);
  });
}

test("no salt, a v1 envelope, a swapped head salt: refused, never computed the old way", async () => {
  const c = V.cases[0];
  await assert.rejects(Gd.mainOf(c.code_typed, null), e => e.code === "nosalt");
  await assert.rejects(Rs.rescueSeal(c.code_typed, V.seed_b64, "nope"), e => e.code === "nosalt");
  const v1 = Buffer.from("x".repeat(80)).toString("base64");
  await assert.rejects(Rs.rescueOpen(c.code_typed, v1), e => e.code === "decrypt");
  const head = JSON.parse(Buffer.from(c.envelope, "base64").toString());
  head.salt = Buffer.alloc(16, 7).toString("base64");
  const swapped = Buffer.from(JSON.stringify(Object.fromEntries(Object.keys(head).sort().map(k => [k, head[k]])))).toString("base64");
  await assert.rejects(Rs.rescueOpen(c.code_typed, swapped), e => e.code === "decrypt" || e.code === "address");
  assert.ok(Rs.isSalt(await Rs.newSalt()));
});
