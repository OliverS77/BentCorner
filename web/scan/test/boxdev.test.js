// Weg A for the mailbox (Oliver via Gordon 04.12.2026, lead 04.12.): a registered device adds dev_id + sig_dev to
// /v1/send, /v1/fetch and /v1/ack – over exactly the line sig already signs (as board/vault/pair). Not registered:
// the body stays as it was. PC = web (performance's net/devkeys.py, same lines).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as DK from "../logic/devkeys.js";
import * as Id from "../logic/identity.js";
import * as R from "../logic/relay.js";
import * as K from "../logic/rekey.js";
import { ensureSeed } from "../logic/seed.js";
import { memStore } from "./fakes.js";

const kvMem = () => { const m = new Map(); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); } }; };

// a box stand-in: records what goes out; fetch hands back nothing, the rest says ok
function fakeNet(fail = null) {
  const sent = [];
  return { sent, base: "http://box", t: () => 1700000000,
    post: async (path, body) => {
      sent.push([path, structuredClone(body)]);
      if (fail && fail(path, body)) { const e = new Error("403"); e.status = 403; e.body = fail(path, body); throw e; }
      return path === "/v1/fetch" ? { items: [] } : { ok: true, id: "m1" };
    } };
}

async function setup({ registered }) {
  const kv = kvMem(); DK._setDefault(kv);
  const G = memStore(), seed = await ensureSeed(G);
  if (registered) await DK.register({ net: { t: () => 1, post: async () => ({ ok: true }) }, seed, kv });
  const friendSeed = await Id.newSeed();
  return { G, seed, code: await Id.address(seed), to: await Id.address(friendSeed), toPk: await Id.signPk(friendSeed), kv };
}

const lineOf = async (path, b) => path === "/v1/send"
  ? Id.line("send", b.from, b.to, await Id.digest(b.data), b.t) + (b.slot ? `|${b.slot}` : "")
  : path === "/v1/fetch" ? Id.line("fetch", b.code, b.t) : Id.line("ack", b.code, b.ids.join(","), b.t);

test("not registered: send, fetch and ack go out as before – no dev_id, no sig_dev", async () => {
  const { G, to, toPk } = await setup({ registered: false });
  const net = fakeNet();
  await R.send({ G, net }, to, "friend", { name: "Me" }, { signPk: toPk });
  await R.fetchParcels({ G, net });
  await R.ack({ G, net }, ["a", "b"]);
  const mail = net.sent.filter(([p]) => p !== "/v1/register");
  assert.deepEqual(mail.map(([p]) => p), ["/v1/send", "/v1/fetch", "/v1/ack"]);
  for (const [p, b] of mail) { assert.equal(b.dev_id, undefined, p); assert.equal(b.sig_dev, undefined, p); }
  DK._setDefault(null);
});

test("registered: send (with and without slot), fetch and ack carry dev_id + sig_dev over the same line as sig", async () => {
  const { G, seed, to, toPk, kv } = await setup({ registered: true });
  const me = await DK.mine(kv), pk = await Id.signPk(seed), net = fakeNet();
  await R.send({ G, net }, to, "friend", { name: "Me" }, { signPk: toPk });
  await R.send({ G, net }, to, "list_delta", { d: {} }, { signPk: toPk, slot: "mtg:d" });
  await R.fetchParcels({ G, net });
  await R.ack({ G, net }, ["a", "b"]);
  const mail = net.sent.filter(([p]) => p !== "/v1/register");
  assert.deepEqual(mail.map(([p]) => p), ["/v1/send", "/v1/send", "/v1/fetch", "/v1/ack"]);
  assert.equal(mail[1][1].slot, "mtg:d");
  for (const [p, b] of mail) {
    const line = await lineOf(p, b);
    assert.equal(b.dev_id, me.dev_id, p);
    assert.equal(await Id.verify(pk, line, b.sig), true, p + " sig");
    assert.equal(await Id.verify(me.sign_pk, line, b.sig_dev), true, p + " sig_dev");
  }
  DK._setDefault(null);
});

test("rekey finish: the notes carry sig_dev; 403 dev_required keeps the note for the next start, a plain 403 drops it", async () => {
  const { G, seed, kv } = await setup({ registered: true });
  const me = await DK.mine(kv), from = await Id.address(seed);
  const A = "A".repeat(16), B = "B".repeat(16);
  await G.put("settings", { id: "relay", v: { friends: {}, rekey_pending: { old: "X", new: from, t: 1, mode: "remove_one", friends: { [A]: btoa("a"), [B]: btoa("b") } } } });
  const net = fakeNet((p, b) => b.to === A ? { dev_required: true } : b.to === B ? { error: "nicht erlaubt" } : null);
  assert.equal(await K.finish({ G, net }), 1);   // B counts as told (blocked there), A stays
  for (const [, b] of net.sent) {
    assert.equal(b.dev_id, me.dev_id);
    assert.equal(await Id.verify(me.sign_pk, await lineOf("/v1/send", b), b.sig_dev), true);
  }
  const left = (await G.get("settings", "relay")).v.rekey_pending;
  assert.deepEqual(Object.keys(left.friends), [A]);
  DK._setDefault(null);
});
