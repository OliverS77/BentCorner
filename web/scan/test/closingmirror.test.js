// review H2-8 (ports 10.11.): a closing ticket from the mailbox is „Accepted – book it“ only when it mirrors the trade's
// latest version (cards, counts, money from my side); without an offer here, or another deal -> an offer to answer.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as O from "../logic/offers.js";
import * as T from "../logic/ticket.js";
import { memStore } from "./fakes.js";

const ME = ["m".repeat(32), "Me"], ANNA = ["a".repeat(32), "Anna"];
const bolt = [["m10", "146", "en", 0, 1, "Lightning Bolt"]], cs = [["mh2", "50", "en", 0, 2, "Counterspell"]];

test("my offer, Anna's closing of exactly it (her side of it) -> closing", async () => {
  const st = memStore();
  await O.recordSent(st, T.create(ME, ANNA, bolt, cs, { tradeId: "t1", version: 1, money: 1.5 }));
  const closing = T.create(ANNA, ME, cs, bolt, { tradeId: "t1", version: 1, kind: "f", money: -1.5 });
  assert.equal(await O.fromMailbox(st, closing, ME[0], T.side), "closing");
});

test("a closing that changes cards, counts or money -> received (to answer), never „book it“", async () => {
  for (const [give, get, money] of [[cs, [["m10", "146", "en", 0, 4, "Lightning Bolt"]], -1.5], [cs, bolt, -9], [[], bolt, -1.5]]) {
    const st = memStore();
    await O.recordSent(st, T.create(ME, ANNA, bolt, cs, { tradeId: "t2", version: 1, money: 1.5 }));
    const odd = T.create(ANNA, ME, give, get, { tradeId: "t2", version: 1, kind: "f", money });
    assert.equal(await O.fromMailbox(st, odd, ME[0], T.side), "received", JSON.stringify([give, get, money]));
    assert.equal((await O.get(st, "t2")).status, "received");
  }
});

test("a closing for a trade I never had -> received", async () => {
  const st = memStore();
  assert.equal(await O.fromMailbox(st, T.create(ANNA, ME, cs, bolt, { tradeId: "t3", version: 1, kind: "f" }), ME[0], T.side), "received");
});

test("sameDeal: order of cards and foil true/1 don't matter", () => {
  const x = T.create(ME, ANNA, [...bolt, ...cs], [], { tradeId: "t4" }), y = T.create(ME, ANNA, [...cs, ...bolt], [], { tradeId: "t4" });
  assert.equal(O.sameDeal(x, y, ME[0], T.side), true);
});
