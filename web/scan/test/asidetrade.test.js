// Trades set aside (legal 07.11., lead): price alerts per list and trade offers go aside and come back like decks; open
// tickets go aside only as the own record (the friend's name + the cards – no keys, no addresses, no mailbox ids) and
// never come back; an offer brought back is not sent to anybody by itself. logic/aside.js (store.js uses it).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as Ax from "../logic/aside.js";
import { differs, NOT_ASIDE } from "../logic/sync.js";
import { State, op, Clock } from "../logic/syncops.js";

const ADDR = "56475AA75463474C", KEY = "fake-board-key-" + "x".repeat(24);   // a made-up stand-in, built at run time
const ME = "ME00ME00ME00ME00", FRIEND = "FR11FR11FR11FR11";   // profile ids (made up)
// a ticket I issued (f = me) to Mara (o), 12.50 € from me: partner = [profile id, name] as the web keeps it
const ticket = { g: "*", c: "pending_trades", _k: "T1", _t: 5, id: "T1", game: "lorcana", t: 1_794_000_000,
  ticket: { v: 1, id: "T1", f: [ME, "Ich"], o: [FRIEND, "Mara"], m: 1250, from: ADDR, key: KEY },
  give: [["TFC", "12", "en", false, 1, "Elsa", "lorcana", { x: 1 }]], get: [["TFC", "40", "en", true, 2, "Stitch"]],
  partner: [FRIEND, "Mara"], foreign: true };
const offer = { g: "*", c: "offers", _k: "O1", id: "O1", status: "sent", partner: [FRIEND, "Mara"], versions: [{ give: [], get: [] }] };
const alarms = { g: "*", c: "settings", _k: "list_alarms", v: [{ lid: "L1", drop: 50 }] };

test("a ticket goes aside only as the own record: the friend's name and the cards – no keys, addresses, mailbox ids", () => {
  const [t] = Ax.ownOnly([ticket]);
  assert.deepEqual(t, { g: "*", c: "pending_trades", _k: "T1", _t: 5, id: "T1", game: "lorcana", partner: "Mara",
    give: [["TFC", "12", "en", false, 1, "Elsa"]], get: [["TFC", "40", "en", true, 2, "Stitch"]], money: 1250, t: 1_794_000_000 });
  const s = JSON.stringify(t);
  for (const secret of [ADDR, KEY, FRIEND, ME, "foreign"]) assert.ok(!s.includes(secret), "no " + secret.slice(0, 7));
  // the friend issued it: I get the money
  const theirs = Ax.ticketOnly({ ...ticket, ticket: { ...ticket.ticket, f: [FRIEND, "Mara"], o: [ME, "Ich"] } });
  assert.equal(theirs.money, -1250);
});

test("offers and list alarms go aside unchanged (they come back like decks)", () => {
  assert.deepEqual(Ax.ownOnly([offer, alarms]), [offer, alarms]);
});

test("bringing back: never a ticket; offers yes; list alarms – the web doesn't keep them (aside-kinds web_keeps_not)", () => {
  const r = Ax.restorable(() => true);
  assert.equal(r("*", "pending_trades", "T1"), false);
  assert.equal(r("*", "offers", "O1"), true);
  assert.equal(r("*", "settings", "list_alarms"), false, "no such document on the web");
  assert.equal(r("*", "settings", "relay"), false, "the mailbox state stays as before");
});

test("the set-aside tickets to look at, and deleting one (only that one)", () => {
  const second = { ...Ax.ownOnly([ticket])[0], _k: "T2", id: "T2", t: 1_794_000_100, partner: "Jo" };
  const file = { docs: [...Ax.ownOnly([ticket, offer]), second], count: 3 };
  assert.deepEqual(Ax.ticketsOf(file).map(x => [x.id, x.partner, x.game, x.money]), [["T1", "Mara", "lorcana", 1250], ["T2", "Jo", "lorcana", 1250]]);
  const left = Ax.withoutTicket(file, "T1");
  assert.deepEqual(Ax.ticketsOf(left).map(x => x.id), ["T2"]);
  assert.equal(left.docs.length, 2, "the offer stays");
  assert.equal(Ax.withoutTicket(file, "nope").docs.length, 3);
});

test("the comparison after „back it up again“ counts offers, tickets and list alarms now (they go aside too)", () => {
  for (const k of ["offers", "pending", "listalarms"]) assert.ok(!NOT_ASIDE.has(k), k);
  const clock = new Clock("zzzz", 0, 0, (() => { let t = 1_793_900_000_000; return () => t++; })());
  const a = new State(), b = new State();
  a.apply(op(clock, "*/offers", "O1", { s: { status: "sent" }, create: true }));
  b.apply(op(clock, "*/offers", "O1", { s: { status: "done" }, create: true }));
  assert.equal(differs(a, b), true);
});

test("an offer brought back is sent to nobody by itself: offers.js has no way to the mailbox", () => {
  const src = readFileSync(new URL("../logic/offers.js", import.meta.url), "utf-8");
  assert.ok(!/from\s+["']\.\/(relay|sharing|trade)\.js["']|import\(["']\.\/(relay|sharing)\.js/.test(src));
});
