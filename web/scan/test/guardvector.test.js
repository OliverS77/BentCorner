// Gordon's test vector for /v1/guard/request (box 95fa94e, labs/_ports/box-sync-server/guard_req_vektor.txt – format
// only, no real data): the web builds the same digest and the same signed line as the box checks (the desktop too).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Id from "../logic/identity.js";

const V = { code: "A1B2C3D4E5F60718", new_pk: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=", rid: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
            data: "eyJ2IjoxfQ==", t: 1794000000 };

test("guard/request: sha256hex(data as ASCII) and the signed line match the box's vector", async () => {
  assert.equal(await Id.digest(V.data), "bb47728a9c025305a35bee479a2e1280f20a309913c61ab86a8dfab1a194bbea");
  assert.equal(Id.line("guard_req", V.code, V.new_pk, V.rid, await Id.digest(V.data), V.t),
    "guard_req|A1B2C3D4E5F60718|AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=|bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb|" +
    "bb47728a9c025305a35bee479a2e1280f20a309913c61ab86a8dfab1a194bbea|1794000000");
});

test("guardRequest sends exactly {code, new_pk, rid, data, t, sig} and signs that line", async () => {
  const { guardRequest } = await import("../logic/guard.js");
  const { memStore } = await import("./fakes.js");
  const G = memStore(), seed = await Id.newSeed();
  await G.put("settings", { id: "sync_seed", v: seed });
  let got = null;
  const net = { t: () => V.t, async post(path, body) { got = { path, body }; return { ok: true }; } };
  await guardRequest({ G, net, main: { pk: V.new_pk }, rid: V.rid, data: V.data });
  assert.equal(got.path, "/v1/guard/request");
  assert.deepEqual(Object.keys(got.body).sort(), ["code", "data", "new_pk", "rid", "sig", "t"]);
  const code = await Id.address(seed);
  const line = `guard_req|${code}|${V.new_pk}|${V.rid}|bb47728a9c025305a35bee479a2e1280f20a309913c61ab86a8dfab1a194bbea|${V.t}`;
  assert.equal(got.body.sig, await Id.sign(seed, line), "deterministic Ed25519: the same line, the same signature");
});

// performance's shared case (docs/web/guard-vectors.json „request“, qtquick a68d9aef – a fixed seed, the code made by
// the tool, a nonce of zero bytes): the desktop and the web give byte for byte the same request
// lead 07.11.: the zero nonce exists only in the shared fixture – every real envelope gets a fresh random one (the app's
// callers never pass a nonce; the request sends what rescueSeal made)
test("real envelopes: a fresh random nonce each time – two seals of the same seed differ, both open", async () => {
  const Rs = await import("../logic/rescue.js");
  const V2 = JSON.parse((await import("node:fs")).readFileSync(new URL("./code-vectors-v2.fixture.json", import.meta.url), "utf-8"));
  const code = V2.cases[0].code_typed, seed = V2.seed_b64, salt = V2.salt_b64;   // S5: v2 with the ID's salt
  const a = await Rs.rescueSeal(code, seed, salt), b = await Rs.rescueSeal(code, seed, salt);
  assert.notEqual(a, b);
  assert.notEqual(a, V2.cases[0].envelope, "not the vector's fixed nonce");
  for (const d of [a, b]) assert.equal(await Rs.rescueOpen(Rs.normRescue(code), d), seed);
  const src = (await import("node:fs")).readFileSync(new URL("../logic/syncaccount.js", import.meta.url), "utf-8");
  for (const call of src.match(/rescueSeal\([^)]*\)/g)) assert.equal(call.split(",").length, 3, "code, seed, salt – never a fixed nonce: " + call);
});
