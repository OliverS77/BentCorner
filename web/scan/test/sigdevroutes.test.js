// Box 4110f5a (Prüfkette 08.11.): with a device registry vault/put, rescue/put, board/put, board/del, block
// and board/get (the READER's registry, Gordon 08.11.) need this device's sig_dev over the same line as sig.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as DK from "../logic/devkeys.js";
import * as Id from "../logic/identity.js";
import { vaultClient } from "../logic/vaultnet.js";
import { _setJoined } from "../logic/boxgate.js";
_setJoined(async () => true);   // Full Orbit with the age answered – the gate itself: test/boxgate.test.js

const kvMem = () => { const m = new Map(); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); } }; };

test("vault/put, rescue/put: dev_id + sig_dev over the line once this device is registered", async () => {
  const kv = kvMem(); DK._setDefault(kv);
  const seed = await Id.newSeed(), sent = [];
  const fetch = async (url, o) => { sent.push([url.replace("http://box", ""), JSON.parse(o.body)]); return new Response("{\"ok\":true}", { status: 200 }); };
  const c = vaultClient({ base: "http://box", fetch, test: false });
  // not registered: nothing added (a box without a registry doesn't ask)
  await c.put(seed, "add", 0, btoa("x"));
  assert.equal(sent[0][1].sig_dev, undefined);
  await DK.register({ net: { t: () => 1, post: async () => ({ ok: true }) }, seed, kv });
  const me = await DK.mine(kv);
  sent.length = 0;
  await c.put(seed, "add", 0, btoa("x"));
  await c.rescuePut(seed, "rid1", btoa("env"));
  assert.deepEqual(sent.map(([p]) => p), ["/v1/vault/put", "/v1/rescue/put"]);
  const pk = await Id.signPk(seed);
  for (const [p, b] of sent) {
    assert.equal(b.dev_id, me.dev_id, p);
    // the device signs exactly what the identity signed: find the line by the identity's signature
    const lines = {
      "/v1/vault/put": `vault_put|${b.code}|add|0||0|1|${await Id.digest(b.data)}|${b.t}`,
      "/v1/rescue/put": `rescue_put|${b.code}|rid1|${await Id.digest(b.data)}|${b.t}`,
    };
    assert.equal(await Id.verify(pk, lines[p], b.sig), true, p + " sig");
    assert.equal(await Id.verify(me.sign_pk, lines[p], b.sig_dev), true, p + " sig_dev");
  }
  DK._setDefault(null);
});

test("the mailbox: board/put, board/del (both), block and board/get go through devSigned with the same line", () => {
  const s = readFileSync(new URL("../logic/relay.js", import.meta.url), "utf-8");
  for (const route of ["board/put", "board/get", "block"]) {
    assert.ok(s.includes(`net.post("/v1/${route}", await devSigned(seed, `), route);
  }
  assert.equal(s.split('net.post("/v1/board/del", await devSigned(seed, ').length - 1, 2, "withdraw + retire");
  assert.doesNotMatch(s, /net\.post\("\/v1\/(board\/(put|del|get)|block)", \{/);
});
