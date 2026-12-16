// logic/relay.js without a server (the full round against a local box.py: labs/web-relay/relaytest.mjs) and
// logic/aside.js – what friends shared never goes aside (legal 07.11.2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../logic/relay.js";
import { ownOnly } from "../logic/aside.js";
import { memStore } from "./fakes.js";
import { _setJoined } from "../logic/boxgate.js";
_setJoined(async () => true);   // Full Orbit with the age answered – the gate itself: test/boxgate.test.js

test("no base (web-all: RELAY_BASE empty): no client, never a request", () => {
  assert.throws(() => R.relayClient({ fetch: () => { throw new Error("no request"); } }), e => e.kind === "off");
});

test("ids: norm and pretty like the desktop", () => {
  assert.equal(R.norm("7f3a-21c9 0b44-e1d2"), "7F3A21C90B44E1D2");
  assert.equal(R.norm("short"), "");
  assert.equal(R.pretty("7F3A21C90B44E1D2"), "7F3A-21C9-0B44-E1D2");
});

const friendState = (pid = "a".repeat(32), status = "ok") => ({ id: "relay", v: { friends: { AAAAAAAAAAAAAAAA: { status, name: "Anna", pid, sign_pk: "x" } } } });
const env = (kind, body, game = "mtg") => ({ kind, from: "AAAAAAAAAAAAAAAA", to: "", body, game, _sign_pk: "x" });

test("apply: a stranger's request arrives as 'in'; lists only from accepted friends; blocked: nothing", async () => {
  const G = memStore();
  const ev = await R.apply({ G }, env("friend", { name: "Anna", pid: "a".repeat(32) }));
  assert.equal(ev.kind, "friend");
  assert.equal((await R.friends({ G }))[0].status, "in");
  assert.equal(await R.apply({ G }, env("board_key", { game: "mtg", slot: "lists", key: "k" })), null);   // not ok yet
  const G2 = memStore();
  await G2.put("settings", friendState("a".repeat(32), "blocked"));
  assert.equal(await R.apply({ G: G2 }, env("friend", { name: "Anna" })), null);
});

test("apply: tickets only issued by that friend and to me; withdrawn/declined", async () => {
  const G = memStore();
  await G.put("settings", friendState());
  await G.put("settings", { id: "profile", v: { id: "m".repeat(32), name: "Me" } });
  const tk = { v: 1, id: "t1", x: "t1", f: ["a".repeat(32), "Anna"], o: ["m".repeat(32), "Me"], a: [], b: [] };   // v: every real ticket has it (H2-4)
  assert.equal((await R.apply({ G }, env("ticket", { tk }))).kind, "ticket");
  assert.equal(await R.apply({ G }, env("ticket", { tk: { ...tk, f: ["b".repeat(32), "Ben"] } })), null);
  assert.equal(await R.apply({ G }, env("ticket", { tk: { ...tk, o: ["b".repeat(32), "Ben"] } })), null);
  const ev = await R.apply({ G }, env("ticket_gone", { x: "t1", n: 2, why: "declined" }));
  assert.deepEqual([ev.x, ev.n, ev.why], ["t1", 2, "declined"]);
  assert.equal(await R.apply({ G }, env("ticket_gone", { x: "../x" })), null);
});

test("applyDelta: counts as absolute values, wants by name, library keys only with a stored library", async () => {
  const S = memStore(), storeOf = () => S;
  await S.put("friends", { id: "p1", cards: [["mh2", "50", "en", 0, 2, "Counterspell"]], wants: [["Bolt", 1]] });
  assert.equal(await R.applyDelta(storeOf, "mtg", "p1", { "mh2|50|en|0": 3, "w:Bolt": 0, "w:Ragavan": 1, "dmr|1|en|1": 1 }), true);
  const d = await S.get("friends", "p1");
  assert.deepEqual(d.cards.map(c => c.slice(0, 5)).sort(), [["dmr", "1", "en", 1, 1], ["mh2", "50", "en", 0, 3]]);
  assert.deepEqual(d.wants, [["Ragavan", 1]]);
  assert.equal(await R.applyDelta(storeOf, "mtg", "p1", { "mh2|50|en|0|l": 1 }), false);   // no library stored: fetch anew
  assert.equal(await R.applyDelta(storeOf, "mtg", "nobody", { "x|1|en|0": 1 }), false);
});

test("cleanList: only the friend's own file, card rows only", () => {
  const f = { pid: "p1", name: "Anna" };
  assert.ok(R.cleanList({ app: "BentCorner", id: "p1", c: [["mh2", "50", "en", 0, 1]], w: [] }, f));
  assert.equal(R.cleanList({ app: "BentCorner", id: "p2", c: [] }, f), null);
  assert.equal(R.cleanList({ app: "Other", id: "p1", c: [] }, f), null);
  assert.equal(R.cleanList({ app: "BentCorner", id: "p1", c: ["x"] }, f), null);
});

test("set aside (legal 07.11., „Web = Desktop“ lead 07.11.): no friend data at all – shared, imported, the mailbox state", () => {
  const docs = [
    { g: "mtg", c: "friends", _k: "p1", source: "relay", cards: [] },        // Anna shared it through the mailbox
    { g: "mtg", c: "friends", _k: "p2", source: "bentcorner", cards: [] },   // a file I imported
    { g: "mtg", c: "decks", _k: "d1" },
    { g: "*", c: "settings", _k: "relay", v: { friends: { A: { status: "ok", name: "Anna", boards: { "mtg/lists": { key: "secret" } } } } } },
  ];
  const out = ownOnly(docs);
  assert.deepEqual(out.map(d => d._k), ["d1"], "like the desktop: imported friend files and the mailbox state stay out too");
  assert.ok(!JSON.stringify(out).includes("secret"));
  assert.ok(docs[3].v.friends.A.boards);   // the original is untouched
});

test("tickets from the mailbox into the offers: received, closing, nothing twice; a withdrawal only by that friend", async () => {
  const O = await import("../logic/offers.js"), T = await import("../logic/ticket.js");
  const st = memStore(), ME = ["m".repeat(32), "Me"], ANNA = ["a".repeat(32), "Anna"];
  const card = [["mh2", "50", "en", 0, 1, "Counterspell"]];
  const t = T.create(ANNA, ME, card, card, { tradeId: "x1", version: 1 });
  assert.equal(await O.fromMailbox(st, t, ME[0], T.side), "received");
  assert.equal(await O.fromMailbox(st, t, ME[0], T.side), null);
  const closing = T.create(ANNA, ME, card, card, { tradeId: "x1", version: 1, kind: "f" });
  assert.equal(await O.fromMailbox(st, closing, ME[0], T.side), "closing");
  assert.ok(O.OPEN.includes("closing"));
  const mine = T.create(ME, ANNA, card, [], { tradeId: "x2", version: 1 });
  await O.recordSent(st, mine);
  assert.equal(await O.goneFromMailbox(st, "x2", "b".repeat(32), "declined"), false);   // not Ben's
  assert.equal(await O.goneFromMailbox(st, "x2", ANNA[0], "declined"), true);
  assert.equal((await O.get(st, "x2")).status, "declined");
  await O.setMail(st, "x1", { ok: false, status: 507, t: 1 });
  assert.equal((await O.get(st, "x1")).mail.status, 507);
});

test("bring back never touches the mailbox state – even if the sync watches it (legal's technical note 07.11.)", async () => {
  const { restorable } = await import("../logic/aside.js");
  const w = restorable();
  assert.equal(w("*", "settings", "relay"), false);   // neither dropped nor restored: the current board keys stay
  assert.equal(w("mtg", "decks", "d1"), true);
  assert.equal(w("*", "settings", "profile"), true);
  for (const [g, c, k] of [["*", "settings", "friend_notes"], ["*", "settings", "friend_folders"], ["mtg", "friends", "p2"]]) {
    assert.equal(w(g, c, k), false, `${c}/${k}: friend data never comes back`);
  }
});
