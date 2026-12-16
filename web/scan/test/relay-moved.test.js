// logic/relay.js – a friend moved (PAIRING §3, the desktop's relay._moved_note / move_answer, performance 07.11.):
// the note comes from the friend's NEW address, signed with its new key, and carries sig_old = the OLD key over
// "rekey_friend|old|new|<me>|t". Genuine -> marked at the old entry, the user accepts or declines; forged -> nothing.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../logic/relay.js";
import * as Id from "../logic/identity.js";
import { memStore } from "./fakes.js";

async function world() {
  const [oldSeed, newSeed, mySeed, otherSeed] = await Promise.all([Id.newSeed(), Id.newSeed(), Id.newSeed(), Id.newSeed()]);
  const [old, neu, me] = await Promise.all([Id.address(oldSeed), Id.address(newSeed), Id.address(mySeed)]);
  const [oldPk, newPk, myPk] = await Promise.all([Id.signPk(oldSeed), Id.signPk(newSeed), Id.signPk(mySeed)]);
  const G = memStore();
  await G.put("settings", { id: "sync_seed", v: mySeed });
  await G.put("settings", { id: "relay", v: { friends: { [old]: { status: "ok", name: "Anna", pid: "p1", sign_pk: oldPk, boards: { "mtg/lists": { key: "k" } } } },
                                              audience: { mode: "only", codes: [old] }, posted: { "mtg/lists": { t: 1, to: [old] } } } });
  const note = async ({ sigSeed = oldSeed, from = neu, pk = newPk, t = 1793600000, to = me, signer = newSeed, extra = {} } = {}) => {
    const body = { old, new: from, new_sign_pk: pk, t, sig_old: await Id.sign(sigSeed, Id.line("rekey_friend", old, from, to, t)), ...extra };
    const env = { v: 1, kind: "rekey", game: "*", from, to: me, t, body };
    return { env: { ...env, _sign_pk: pk }, data: await Id.parcelSeal(signer, myPk, env) };
  };
  // M8: the server confirms the move – board/get on the old address answers 410 {moved: the genuine note}
  const genuine = (await note()).data;
  const serverNet = (moved = genuine) => ({ t: () => 1793600000,
    async get(path) { if (path === `/v1/key/${neu}`) return { sign_pk: newPk }; throw new Error(path); },
    async post(path, b) {
      if (path === "/v1/board/get" && b.owner === old && b.game === "move-check") throw Object.assign(new Error("410"), { status: 410, body: { moved } });
      throw Object.assign(new Error("404"), { status: 404, body: {} });
    } });
  return { G, old, neu, me, oldPk, newPk, oldSeed, newSeed, otherSeed, note, net: serverNet(), serverNet };
}

test("a genuine note: 'moved' at the old entry, an event; accept moves the friend with name, boards and sharing", async () => {
  const w = await world();
  const ev = await R.apply({ G: w.G, net: w.net }, (await w.note()).env);
  assert.deepEqual(ev, { kind: "moved", code: w.old, name: "Anna" });
  const st = (await w.G.get("settings", "relay")).v;
  assert.equal(st.friends[w.old].moved.new, w.neu);
  assert.equal(await R.answerMove({ G: w.G, code: w.old, accept: true }), w.neu);
  const st2 = (await w.G.get("settings", "relay")).v;
  assert.equal(st2.friends[w.old], undefined);
  assert.deepEqual([st2.friends[w.neu].name, st2.friends[w.neu].sign_pk, st2.friends[w.neu].boards["mtg/lists"].key], ["Anna", w.newPk, "k"]);
  assert.deepEqual(st2.audience.codes, [w.neu]);
  assert.deepEqual(st2.posted["mtg/lists"].to, [w.neu]);
});

test("decline: nothing moves, the decline is remembered", async () => {
  const w = await world();
  await R.apply({ G: w.G, net: w.net }, (await w.note()).env);
  assert.equal(await R.answerMove({ G: w.G, code: w.old, accept: false }), w.old);
  const st = (await w.G.get("settings", "relay")).v;
  assert.equal(st.friends[w.old].move_declined, w.neu);
  assert.equal(st.friends[w.old].moved, undefined);
});

test("forged notes change nothing: wrong old signature, other recipient, key not the new address, sender not the new address", async () => {
  const w = await world();
  const otherPk = await Id.signPk(w.otherSeed), other = await Id.address(w.otherSeed);
  const cases = [
    (await w.note({ sigSeed: w.otherSeed })).env,                       // not signed by the friend's old key
    (await w.note({ to: "0000000000000000" })).env,                      // signed for someone else
    (await w.note({ pk: otherPk })).env,                                 // new_sign_pk isn't the new address's key
    { ...(await w.note()).env, from: other },                            // sent by another address than "new"
  ];
  for (const env of cases) assert.equal(await R.apply({ G: w.G, net: w.net }, env), null);
  assert.equal((await w.G.get("settings", "relay")).v.friends[w.old].moved, undefined);
  assert.equal(await R.answerMove({ G: w.G, code: w.old, accept: true }), w.old, "no move without a note");
});

test("sending to a friend who moved: the server's 410 {moved: note} is checked like a parcel and marked (old_gone)", async () => {
  const w = await world();
  const { data } = await w.note();
  const net = {
    t: () => 1793600000,
    async post(path) {
      if (path === "/v1/register") return { ok: true };
      if (path === "/v1/send") throw Object.assign(new R.RelayError("moved", "gone", 410), { body: { moved: data } });
      throw new Error("unexpected " + path);
    },
    async get(path) { if (path === `/v1/key/${w.neu}`) return { sign_pk: w.newPk }; throw new Error("unexpected " + path); },
  };
  const err = await R.send({ G: w.G, net }, w.old, "board_key", { game: "mtg", slot: "lists", key: "k" }, { signPk: w.oldPk }).catch(e => e);
  assert.equal(err.status, 410);
  assert.deepEqual(err.moved, { kind: "moved", code: w.old, name: "Anna" });
  assert.equal((await w.G.get("settings", "relay")).v.friends[w.old].moved.old_gone, true);
});

// a note made by the DESKTOP's code (desk-duties net/relay.pack + rekey.change's body; fixture made offline with
// tools in labs – the same parcel the desktop sends): the web opens it, accepts it; one changed byte is refused
test("a note made by the desktop opens and is accepted on the web; tampered: refused", async () => {
  const { readFileSync } = await import("node:fs");
  const D = JSON.parse(readFileSync(new URL("./relay-moved.fixture.json", import.meta.url), "utf-8"));
  const G = memStore();
  await G.put("settings", { id: "sync_seed", v: D.my_seed });
  await G.put("settings", { id: "relay", v: { friends: { [D.old]: { status: "ok", name: "PC-Freund", sign_pk: D.old_pk } } } });
  const net = { t: () => 1, async get(path) { if (path === `/v1/key/${D.new}`) return { sign_pk: D.new_pk }; throw new Error(path); },
    async post(path, b) { if (path === "/v1/board/get" && b.owner === D.old) throw Object.assign(new Error("410"), { status: 410, body: { moved: D.data } }); throw new Error(path); } };
  assert.equal(await Id.address(D.my_seed), D.me);
  const env = await R.openParcel({ G, net }, D.data);
  assert.equal(env?.kind, "rekey");
  assert.deepEqual(await R.apply({ G, net }, env), { kind: "moved", code: D.old, name: "PC-Freund" });
  const raw = Buffer.from(D.data, "base64");
  raw[raw.length - 5] ^= 1;
  assert.equal(await R.openParcel({ G, net }, raw.toString("base64")), null);
});

// M8 (performance's desk-m8-movenote, 08.11., PC = web): whoever has a friend's OLD seed (a removed device, an old
// backup) can sign a note „moved to X“ with X = their own address – as a parcel it counts only when the server confirms
test("M8: a parcel note without the server's confirmation shows nothing", async () => {
  const w = await world();
  const env = (await w.note()).env;
  assert.equal(await R.apply({ G: w.G }, env), null, "no connection to ask: nothing");
  const plain = { t: () => 1, get: w.net.get, post: async () => ({ data: "x", t: 1 }) };
  assert.equal(await R.apply({ G: w.G, net: plain }, env), null, "the old address answers normally: no move");
  // the forger: the friend's old seed, a new address of its own – the server's note (the real move) names another new
  const forger = await Id.newSeed(), fx = await Id.address(forger), fpk = await Id.signPk(forger);
  const forged = (await w.note({ from: fx, pk: fpk, signer: forger })).env;
  assert.equal(await R.apply({ G: w.G, net: w.net }, forged), null);
  assert.equal(await R.apply({ G: w.G, net: w.serverNet(null) }, forged), null, "410 without a note");
  assert.equal((await w.G.get("settings", "relay")).v.friends[w.old].moved, undefined);
});

test("M8: a waiting move is never overwritten by a note with another new; the server's own note (send 410) still counts", async () => {
  const w = await world();
  assert.ok(await R.apply({ G: w.G, net: w.net }, (await w.note()).env));
  const forger = await Id.newSeed(), fx = await Id.address(forger), fpk = await Id.signPk(forger);
  const forged = (await w.note({ from: fx, pk: fpk, signer: forger })).env;
  assert.equal(await R.apply({ G: w.G }, forged, { oldGone: true }), null);
  assert.equal((await w.G.get("settings", "relay")).v.friends[w.old].moved.new, w.neu);
  const w2 = await world();
  assert.ok(await R.apply({ G: w2.G }, (await w2.note()).env, { oldGone: true }), "from /v1/send's 410: no second question");
});
