// Reporting a friend (logic/relay.js report / reportContent – the desktop's net/relay.py, PC = web; Oliver 30.11.2026).
// The server (box.py _report) hashes ITS json.dumps(content, ensure_ascii=False, separators=(",", ":")) of what arrived:
// the vectors in report.fixture.json come from exactly that (umlauts, emoji, quotes, a backslash, line breaks, numbers,
// null, empty fields) – the web's digest must be the same, or every real report with such a name fails at the server.
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as R from "../logic/relay.js";
import * as Id from "../logic/identity.js";
import { memStore } from "./fakes.js";

const VEC = JSON.parse(readFileSync(new URL("./report.fixture.json", import.meta.url), "utf-8"));

test("the content's JSON and the digest are the server's (Python json.dumps) – byte for byte", async () => {
  assert.ok(VEC.length >= 4);
  for (const v of VEC) {
    assert.equal(R.reportRaw(v.content), v.raw, v.reason);
    assert.equal(await R.reportDigest(v.reason, v.note, v.content), v.digest, v.reason);
  }
});

const CODE = "AAAAAAAAAAAAAAAA";
const withFriend = async (f = {}) => {
  const G = memStore();
  await G.put("settings", { id: "relay", v: { friends: { [CODE]: { status: "ok", name: "Kim 🐉", back: "v3:x", pid: "a".repeat(32), sign_pk: "x",
    boards: { "mtg/lists": { title: "Wünsche" }, "mtg/binder-1": { title: "Drachen" }, "pokemon/lists": {} }, ...f } } } });
  return G;
};
const fakeNet = () => {
  const calls = [];
  return { calls, base: "https://test", t: () => 1764500000, post: async (path, body) => { calls.push([path, body]); return path === "/v1/report" ? { ok: true, id: "r1" } : { ok: true }; } };
};

test("reportContent: name, back, the shared titles (sorted, a slot without a title by its key), the picture only as plain base64", async () => {
  const G = await withFriend();
  const c = await R.reportContent({ G }, CODE);
  assert.deepEqual(c, { name: "Kim 🐉", back: "v3:x", shared: ["Drachen", "Wünsche", "pokemon/lists"] });
  assert.equal((await R.reportContent({ G }, CODE, { png: async () => "iVBORw0KGgo=" })).back_png, "iVBORw0KGgo=");
  assert.ok(!("back_png" in await R.reportContent({ G }, CODE, { png: async () => "data:image/png;base64,iVBOR" })), "never a data: URL");
  assert.ok(!("back_png" in await R.reportContent({ G }, CODE, { png: async () => "A".repeat(R.MAX_REPORT) })), "too big: without the picture");
  assert.ok(!("back_png" in await R.reportContent({ G }, CODE, { png: async () => { throw new Error("no canvas"); } })), "fails: without it");
  const none = await R.reportContent({ G: await withFriend({ back: "" }) }, CODE, { png: async () => "QUJD" });
  assert.ok(!("back_png" in none), "no back: no picture");
});

test("report: the request as the server checks it – reason ≤ 40, note ≤ 2000, signed over report|me|about|digest|t", async () => {
  const G = await withFriend(), net = fakeNet();
  const content = await R.reportContent({ G }, CODE);
  const id = await R.report({ G, net }, CODE.toLowerCase(), "x".repeat(60), "n".repeat(2100), content);
  assert.equal(id, "r1");
  const [path, body] = net.calls.find(([p]) => p === "/v1/report");
  assert.equal(path, "/v1/report");
  assert.equal(body.about, CODE);
  assert.equal(body.reason.length, 40);
  assert.equal(body.note.length, 2000);
  assert.deepEqual(body.content, content);
  assert.equal(body.t, 1764500000);
  assert.ok(!("sig_dev" in body), "like the PC: no device signature");
  const seed = (await G.get("settings", "sync_seed"))?.v ?? null;
  const me = body.code;
  const pk = net.calls.find(([p]) => p === "/v1/register")?.[1]?.sign_pk;
  assert.ok(pk, "registered first");
  const msg = Id.line("report", me, CODE, await R.reportDigest(body.reason, body.note, body.content), body.t);
  assert.equal(await Id.verify(pk, msg, body.sig), true);
  void seed;
});

// „Block right away“ (legal 30.11.2026, Auflage 3): blocked on this device first, then the report – the switch holds even
// when sending fails; the titles still go along although the block drops the friend's boards
const friendOf = async G => (await G.get("settings", "relay")).v.friends[CODE];
test("reportAndBlock: content first, then the block here, then the report – titles still in the report", async () => {
  const G = await withFriend(), net = fakeNet();
  const r = await R.reportAndBlock({ G, net }, CODE, "hate", "", { block: true });
  assert.deepEqual(r, { id: "r1", blocked: true });
  assert.equal((await friendOf(G)).status, "blocked");
  assert.ok(!("boards" in await friendOf(G)), "the block dropped their boards");
  const paths = net.calls.map(([p]) => p);
  assert.ok(paths.indexOf("/v1/block") < paths.indexOf("/v1/report"), "block before report: " + paths.join(" "));
  const body = net.calls.find(([p]) => p === "/v1/report")[1];
  assert.deepEqual(body.content.shared, ["Drachen", "Wünsche", "pokemon/lists"], "taken before the block");
});
test("reportAndBlock: sending fails -> still blocked here, the error says so; the server's block failing changes nothing", async () => {
  const G = await withFriend(), calls = [];
  const net = { calls, base: "https://test", t: () => 1764500000, post: async (path, body) => {
    calls.push([path, body]);
    if (path === "/v1/report" || path === "/v1/block") throw new R.RelayError("net", "server unreachable", 0);
    return { ok: true };
  } };
  const e = await R.reportAndBlock({ G, net }, CODE, "hate", "", { block: true }).catch(x => x);
  assert.ok(e instanceof R.RelayError);
  assert.equal(e.kind, "net");
  assert.equal(e.blocked, true);
  assert.equal((await friendOf(G)).status, "blocked");
});
test("reportAndBlock: switch off -> not blocked, an error carries no „blocked“; no ID -> nothing at all", async () => {
  const G = await withFriend(), net = fakeNet();
  assert.deepEqual(await R.reportAndBlock({ G, net }, CODE, "other"), { id: "r1", blocked: false });
  assert.equal((await friendOf(G)).status, "ok");
  assert.ok(!net.calls.some(([p]) => p === "/v1/block"));
  const bad = { ...fakeNet(), post: async () => { throw new R.RelayError("net", "x", 0); } };
  const e = await R.reportAndBlock({ G, net: bad }, CODE, "other").catch(x => x);
  assert.ok(!e.blocked);
  assert.equal((await friendOf(G)).status, "ok");
  const none = fakeNet();
  await assert.rejects(R.reportAndBlock({ G: memStore(), net: none }, "", "other", "", { block: true }));
  assert.equal(none.calls.length, 0);
});

test("report: no ID, no request; the reasons are the desktop's", async () => {
  const net = fakeNet();
  await assert.rejects(R.report({ G: memStore(), net }, "kurz", "other"));
  assert.equal(net.calls.length, 0);
  assert.deepEqual(R.REPORT_REASONS, ["illegal", "sexual", "hate", "harass", "other"]);
});
