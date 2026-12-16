// logic/forget.js – „Alles löschen, auch online“ (library 07.11.): a wrong or missing protection code never takes the
// offline way (that empties the phone at once) – nothing is deleted then; only no answer / a busy server (a 429 that
// isn't about the code) wipes now and leaves the online part for later.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as F from "../logic/forget.js";
import * as Id from "../logic/identity.js";
import { memStore } from "./fakes.js";

const err = (status, body = {}) => Object.assign(new Error(String(status)), { status, body });
async function phone() {
  const G = memStore();
  await G.put("settings", { id: "sync_seed", v: await Id.newSeed() });
  let wiped = 0;
  return { G, wipe: async () => { wiped++; }, wiped: () => wiped };
}
const net = fail => ({ t: () => 1_794_000_000, async post() { if (fail) throw fail; return { ok: true }; } });
const main = { pk: "x", sign: async () => "sig" };

test("403 main_required: none given -> mainRequired, a wrong one -> wrong; nothing wiped, no mark", async () => {
  const p = await phone();
  assert.deepEqual(await F.everything({ G: p.G, net: net(err(403, { main_required: true })), wipe: p.wipe }), { mainRequired: true, wrong: false });
  assert.deepEqual(await F.everything({ G: p.G, net: net(err(403, { main_required: true })), main, wipe: p.wipe }), { mainRequired: true, wrong: true });
  assert.equal(p.wiped(), 0);
  assert.equal(await F.pending(p.G), null);
});

test("429 main_required (too many wrong codes): codeWait, nothing wiped – never the offline way", async () => {
  const p = await phone();
  assert.deepEqual(await F.everything({ G: p.G, net: net(err(429, { main_required: true, retry_after: 16 })), main, wipe: p.wipe }), { codeWait: 16 });
  assert.equal(p.wiped(), 0);
  assert.equal(await F.pending(p.G), null);
});

test("a server that answers with a problem (5xx, 429 not about the code): failed, nothing wiped, no mark (like the PC)", async () => {
  for (const e of [err(500), err(503), err(429, {})]) {
    const p = await phone();
    assert.deepEqual(await F.everything({ G: p.G, net: net(e), wipe: p.wipe }), { failed: e.status }, String(e.status));
    assert.equal(p.wiped(), 0);
    assert.equal(await F.pending(p.G), null);
  }
});

test("no answer, but a protection code is set (legal A7 (3)): needNet – nothing wiped, no mark", async () => {
  for (const e of [err(0), Object.assign(new Error("offline"), { kind: "net" })]) {
    const p = await phone();
    await p.G.put("settings", { id: "sync_guard", v: { set: true, request: null } });
    assert.deepEqual(await F.everything({ G: p.G, net: net(e), main, wipe: p.wipe }), { needNet: true });
    assert.equal(p.wiped(), 0);
    assert.equal(await F.pending(p.G), null);
  }
});

test("no answer at all (offline / timeout / DNS): wiped now, the mark for later; the right code: wiped, ok", async () => {
  for (const e of [err(0), Object.assign(new Error("offline"), { kind: "net" })]) {
    const p = await phone();
    assert.deepEqual(await F.everything({ G: p.G, net: net(e), wipe: p.wipe }), { offline: true }, String(e.status));
    assert.equal(p.wiped(), 1);
    assert.ok(await F.pending(p.G));
  }
  const p = await phone();
  assert.deepEqual(await F.everything({ G: p.G, net: net(null), main, wipe: p.wipe }), { ok: true });
  assert.equal(p.wiped(), 1);
});

// lead 05.12.2026 (PC: forget.delete_shared(notify=True)): what I share comes off and every friend who had it gets „gone“
// BEFORE /v1/forget – afterwards nothing can be signed and the server drops my parcels. Not all done: no /v1/forget.
async function sharer({ down = false, noSend = false } = {}) {
  const p = await phone();
  const annaSeed = await Id.newSeed(), anna = await Id.address(annaSeed);
  await p.G.put("settings", { id: "relay", v: {
    friends: { [anna]: { status: "ok", name: "Anna", sign_pk: await Id.signPk(annaSeed) } },
    posted: { "mtg/lists": { t: 1, until: 2, to: [anna] }, "mtg/decks": { t: 1, until: 2, to: [anna] } } } });
  const calls = [];
  const relayNet = { t: () => 1_794_000_000, async post(path, b) {
    if (down) throw Object.assign(new Error("offline"), { kind: "net" });
    if (path === "/v1/send" && noSend) throw Object.assign(new Error("offline"), { kind: "net" });
    calls.push(path === "/v1/board/del" ? `del ${b.game}/${b.slot}` : path);
    return { ok: true };
  } };
  const vault = { t: () => 1_794_000_000, async post(path) { calls.push("vault " + path); return { ok: true }; } };
  return { ...p, anna, relayNet, vault, calls, st: async () => (await p.G.get("settings", "relay")).v };
}

test("delete everything with shared posts: each comes off and Anna is told – then /v1/forget, then the wipe", async () => {
  const s = await sharer();
  assert.deepEqual(await F.everything({ G: s.G, net: s.vault, relayNet: s.relayNet, wipe: s.wipe }), { ok: true });
  const dels = s.calls.filter(c => c.startsWith("del ")).sort();
  assert.deepEqual(dels, ["del mtg/decks", "del mtg/lists"]);
  assert.equal(s.calls.filter(c => c === "/v1/send").length, 2, "board_gone for both posts");
  assert.equal(s.calls.at(-1), "vault /v1/forget", "the deletion comes last");
  assert.equal(s.wiped(), 1);
});

test("no connection while taking back: needNet – no /v1/forget, nothing wiped, no mark (lead: no catching up after)", async () => {
  const s = await sharer({ down: true });
  assert.deepEqual(await F.everything({ G: s.G, net: s.vault, relayNet: s.relayNet, wipe: s.wipe }), { needNet: true });
  assert.ok(!s.calls.includes("vault /v1/forget"));
  assert.equal(s.wiped(), 0);
  assert.equal(await F.pending(s.G), null);
});

test("posts off but a friend can't be told: skipped – /v1/forget follows (the right to deletion first, lead/legal 05.12.)", async () => {
  const s = await sharer({ noSend: true });
  assert.deepEqual(await F.everything({ G: s.G, net: s.vault, relayNet: s.relayNet, wipe: s.wipe }), { ok: true });
  assert.deepEqual(s.calls.filter(c => c.startsWith("del ")).sort(), ["del mtg/decks", "del mtg/lists"]);
  assert.equal(s.calls.at(-1), "vault /v1/forget");
  assert.equal(s.wiped(), 1);
});

test("the server answers a problem while taking back: failed – no /v1/forget, nothing wiped", async () => {
  const s = await sharer();
  s.relayNet.post = async path => { if (path === "/v1/board/del") throw Object.assign(new Error("500"), { status: 500 }); return { ok: true }; };
  assert.deepEqual(await F.everything({ G: s.G, net: s.vault, relayNet: s.relayNet, wipe: s.wipe }), { failed: 500 });
  assert.ok(!s.calls.includes("vault /v1/forget"));
  assert.equal(s.wiped(), 0);
});
