// logic/vaultnet.js – the vault client (Sync W2): signed lines as box.py checks them, snap parts, error kinds, the
// server's time. A fake fetch here; against a real local box.py: labs/web-syncnet/boxtest.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as V from "../logic/vaultnet.js";
import * as Id from "../logic/identity.js";
import { _setJoined } from "../logic/boxgate.js";
_setJoined(async () => true);   // Full Orbit with the age answered – the gate itself: test/boxgate.test.js

// a fake server: records the requests, answers with status/body (and "now")
function fake(answer = () => [200, { ok: true }]) {
  const calls = [];
  const f = async (url, o) => {
    const body = JSON.parse(o.body);
    calls.push({ url, body });
    const [status, j, date] = answer(url, body, calls.length);
    return { status, json: async () => j, headers: { get: k => (k === "Date" ? date || null : null) } };
  };
  return { f, calls };
}

test("register and get: the lines box.py verifies, signed with the seed, t from the clock", async () => {
  const seed = await Id.newSeed(), pk = await Id.signPk(seed), code = await Id.address(seed);
  const { f, calls } = fake((u) => [200, u.endsWith("/get") ? { version: 0, items: [], now: 1_700_000_000 } : { ok: true }]);
  const c = V.vaultClient({ base: "/x", fetch: f, now: () => 1_700_000_000_000 });
  await c.register(seed);
  await c.get(seed, 5);
  assert.equal(calls[0].url, "/x/v1/register");
  assert.deepEqual(Object.keys(calls[0].body).sort(), ["code", "sig", "sign_pk", "t"]);
  assert.equal(calls[0].body.code, code);
  assert.ok(await Id.verify(pk, `register|${code}|${calls[0].body.t}`, calls[0].body.sig));
  assert.equal(calls[1].url, "/x/v1/vault/get");
  assert.ok(await Id.verify(pk, `vault_get|${code}|5|1700000000`, calls[1].body.sig));
});

test("put add: one part, no sid/part fields; the line has empty sid, 0, 1 and the digest of the base64 text", async () => {
  const seed = await Id.newSeed(), pk = await Id.signPk(seed), code = await Id.address(seed);
  const { f, calls } = fake(() => [200, { ok: true, version: 4 }]);
  const c = V.vaultClient({ base: "/x", fetch: f, now: () => 1_700_000_000_000 });
  const r = await c.put(seed, "add", 3, "aGVsbG8=");
  assert.equal(r.version, 4);
  const b = calls[0].body;
  assert.equal(calls[0].url, "/x/v1/vault/put");
  assert.ok(!("sid" in b) && !("part" in b));
  assert.ok(await Id.verify(pk, `vault_put|${code}|add|3||0|1|${await Id.digest("aGVsbG8=")}|1700000000`, b.sig));
});

test("put snap: split on 4-character bounds into parts of at most 1 MB raw, one sid, all signed", async () => {
  const seed = await Id.newSeed(), pk = await Id.signPk(seed), code = await Id.address(seed);
  const data = Buffer.alloc(2 * V.PART + 10, 7).toString("base64");
  const parts = V.split(data);
  assert.equal(parts.length, 3);
  assert.ok(parts.every(p => p.length % 4 === 0 || p === parts.at(-1)));
  assert.ok(parts.every(p => V.rawSize(p) <= V.PART));
  assert.equal(parts.join(""), data);
  const { f, calls } = fake((u, b, n) => [200, n < 3 ? { ok: true, version: 1, waiting: 3 - n } : { ok: true, version: 2 }]);
  const r = await V.vaultClient({ base: "/x", fetch: f, now: () => 1_700_000_000_000 }).put(seed, "snap", 1, data);
  assert.equal(r.version, 2);
  const sid = calls[0].body.sid;
  assert.match(sid, /^[A-Za-z0-9_:-]{1,40}$/);
  for (const [i, { body }] of calls.entries()) {
    assert.equal(body.sid, sid); assert.equal(body.part, i); assert.equal(body.parts, 3);
    assert.ok(await Id.verify(pk, `vault_put|${code}|snap|1|${sid}|${i}|3|${await Id.digest(body.data)}|1700000000`, body.sig));
  }
});

test("429 code_wait (box c1219d8: a new account key at most once an hour): its own kind with the box's until, never busy", async () => {
  const seed = await Id.newSeed();
  const c = V.vaultClient({ base: "/x", fetch: fake(() => [429, { error: "later", code_wait: true, retry_after: 3597, until: 1796794065 }]).f });
  await assert.rejects(c.get(seed, 0), e => e.kind === "key_wait" && e.until === 1796794065 && e.retryAfter === 3597 && e.status === 429);
  const plain = V.vaultClient({ base: "/x", fetch: fake(() => [429, {}]).f });
  await assert.rejects(plain.get(seed, 0), e => e.kind === "busy" && e.until === undefined);
});

test("errors: kinds by status, 409 keeps the server's version; an add over 1 MB never leaves", async () => {
  const seed = await Id.newSeed();
  for (const [status, body, kind] of [[409, { version: 9 }, "conflict"], [413, { compact: true }, "compact"], [413, {}, "toobig"],
    [429, {}, "busy"], [503, { closed: true }, "closed"], [507, { full: true }, "full"], [410, { gone: true }, "moved"],
    [403, {}, "denied"], [400, {}, "bad"], [500, {}, "other"]]) {
    const c = V.vaultClient({ base: "/x", fetch: fake(() => [status, body]).f });
    await assert.rejects(c.get(seed, 0), e => e instanceof V.VaultError && e.kind === kind && e.status === status, kind);
  }
  await assert.rejects(V.vaultClient({ base: "/x", fetch: fake(() => [409, { version: 9 }]).f }).put(seed, "add", 1, "eA=="),
    e => e.kind === "conflict" && e.body.version === 9);
  await assert.rejects(V.vaultClient({ base: "/x", fetch: async () => { throw new TypeError("offline"); } }).get(seed, 0), e => e.kind === "net");
  const { f, calls } = fake();
  await assert.rejects(V.vaultClient({ base: "/x", fetch: f }).put(seed, "add", 0, Buffer.alloc(V.PART + 1).toString("base64")), e => e.kind === "toobig");
  assert.equal(calls.length, 0);
});

test("the server's time: \"now\" first, else the Date header – the next t uses it (a phone 10 min fast)", async () => {
  const seed = await Id.newSeed();
  let mine = 1_700_000_600_000;   // our clock: 10 min ahead
  const { f, calls } = fake((u, b, n) => [200, n === 1 ? { version: 0, items: [], now: 1_700_000_000 } : { version: 0, items: [] }]);
  const c = V.vaultClient({ base: "/x", fetch: f, now: () => mine });
  await c.get(seed, 0);
  assert.equal(calls[0].body.t, 1_700_000_600);   // before any answer: our own clock
  mine += 2000;
  await c.get(seed, 0);
  assert.equal(calls[1].body.t, 1_700_000_002);    // corrected by the first answer's now
  const g = fake(() => [200, {}, "Tue, 14 Nov 2023 22:13:20 GMT"]);   // = 1700000000 s
  const d = V.vaultClient({ base: "/x", fetch: g.f, now: () => 1_700_000_600_000 });
  await d.get(seed, 0);
  assert.equal(Math.round(d.serverNow() / 1000), 1_700_000_000);
});

test("unknown address (test instance emptied): register once, then the request again – not more than every 15 min", async () => {
  const seed = await Id.newSeed();
  let known = false, t0 = 1_700_000_000_000;
  const { f, calls } = fake(u => {
    if (u.endsWith("/register")) { known = true; return [200, { ok: true }]; }
    return known ? [200, { version: 0, items: [] }] : [403, { error: "Adresse unbekannt", unknown: true }];
  });
  const c = V.vaultClient({ base: "/x", fetch: f, now: () => t0 });
  assert.equal((await c.get(seed, 0)).version, 0);
  assert.deepEqual(calls.map(x => x.url), ["/x/v1/vault/get", "/x/v1/register", "/x/v1/vault/get"]);
  known = false;   // emptied again at once: no second registration within 15 minutes – the error goes up
  await assert.rejects(c.get(seed, 0), e => e.status === 403 && e.body.unknown);
  t0 += 15 * 60_000;
  assert.equal((await c.get(seed, 0)).version, 0);
});

test("no server in this version (SYNC_BASE empty): no client, never a request", () => {
  assert.throws(() => V.vaultClient({ fetch: () => { throw new Error("no request may happen"); } }), e => e.kind === "net");
});

test("the test instance's access code missing (lead 07.11.): 403 „Zugangscode fehlt“ -> kind gate, other 403 stay denied; gateLogin", async () => {
  const { VaultError, gateLogin } = await import("../logic/vaultnet.js");
  assert.equal(new VaultError(403, { error: "Testbereich: Zugangscode fehlt" }, true).kind, "gate");
  assert.equal(new VaultError(403, { error: "Schutz-Code nötig", main_required: true }, true).kind, "denied");
  const sent = [];
  const answer = status => async (url, init) => { sent.push([url, JSON.parse(init.body), init.credentials]); return new Response("{}", { status }); };
  assert.equal(await gateLogin(" abcd1234 ", { f: answer(200), test: true }), "ok");
  assert.deepEqual(sent[0], ["/v1/gate", { code: "abcd1234" }, "same-origin"]);
  assert.equal(await gateLogin("x", { f: answer(403), test: true }), "wrong");
  assert.equal(await gateLogin("x", { f: answer(429), test: true }), "busy");
  assert.equal(await gateLogin("x", { f: async () => { throw new TypeError("offline"); }, test: true }), "net");
  // the client of the test version: the box's 403 -> gate
  const box = async () => new Response(JSON.stringify({ error: "Testbereich: Zugangscode fehlt" }), { status: 403 });
  await assert.rejects(V.vaultClient({ base: "http://box", fetch: box, test: true }).register(await Id.newSeed()), e => e.kind === "gate");
});

test("the live build (lead 07.11.): never the kind gate, never a request to /v1/gate – a 403 stays a normal error", async () => {
  const { VaultError, gateLogin } = await import("../logic/vaultnet.js");
  const F = await import("../logic/buildflags.js");
  assert.equal(F.SYNC_TEST, false, "the source's flags are the live build's");
  assert.equal(new VaultError(403, { error: "Testbereich: Zugangscode fehlt" }).kind, "denied");
  let called = 0;
  assert.equal(await gateLogin("abcd1234", { f: async () => { called++; return new Response("{}"); } }), "net");
  assert.equal(called, 0, "nothing sent");
  const box = async () => new Response(JSON.stringify({ error: "Testbereich: Zugangscode fehlt" }), { status: 403 });
  await assert.rejects(V.vaultClient({ base: "http://box", fetch: box }).register(await Id.newSeed()), e => e.kind === "denied");
});
