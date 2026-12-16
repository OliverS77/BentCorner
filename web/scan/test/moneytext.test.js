// Money in Orbit's Core (lead/legal 06.11.2026, desktop tests/test_trade_core_money.py): an amount a friend entered is
// part of the deal – the proposal shows in Core too ("Anna adds 3,00 €"), no card values; the ticket image prints it.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as ticket from "../logic/ticket.js";
import { moneyText, offerLayout, eur } from "../logic/tradelib.js";
import * as CO from "../logic/counter.js";

const ME = ["m".repeat(32), "Me"], ANNA = ["a".repeat(32), "Anna"];
const CARD = ["mh2", "50", "en", 0, 1, "Counterspell"];
const annaOffer = money => ticket.create(ANNA, ME, [[...CARD]], [[...CARD]], { money, tradeId: "t1", version: 1 });

test("the friend's proposal from my side", () => {
  assert.deepEqual(moneyText(annaOffer(3), ME[0]), ["tw_adds", { v: eur(3), name: "Anna" }]);
  assert.deepEqual(moneyText(annaOffer(-3), ME[0]), ["tw_wants", { v: eur(3), name: "Anna" }]);
  assert.equal(moneyText(annaOffer(0), ME[0]), null);
});

test("my own version", () => {
  const mine = m => ticket.create(ME, ANNA, [[...CARD]], [], { money: m, tradeId: "t2", version: 1 });
  assert.deepEqual(moneyText(mine(2.5), ME[0]), ["tw_you_add", { v: eur(2.5) }]);
  assert.deepEqual(moneyText(mine(-2.5), ME[0]), ["tw_you_want", { v: eur(2.5), name: "Anna" }]);
});

test("closing ticket (accepting): who pays whom", () => {
  const closing = (offerMoney, friend = ANNA) => {
    const offer = ticket.create(friend, ME, [[...CARD]], [[...CARD]], { money: offerMoney, tradeId: "t3", version: 1 });
    return ticket.create(ME, friend, [[...CARD]], [[...CARD]], { kind: "f", money: ticket.moneyFromMe(offer, ME[0]), tradeId: "t3", version: 1 });
  };
  assert.deepEqual(moneyText(closing(3), ME[0]), ["tw_pays_you", { v: eur(3), name: "Anna" }]);
  assert.deepEqual(moneyText(closing(-3), ME[0]), ["tw_you_pay", { v: eur(3), name: "Anna" }]);
  const nobody = ["b".repeat(32), ""];
  assert.deepEqual(moneyText(closing(3, nobody), ME[0]), ["tw_friend_pays_you", { v: eur(3) }]);
  assert.deepEqual(moneyText(closing(-3, nobody), ME[0]), ["tw_you_pay_friend", { v: eur(3) }]);
});

test("the ticket image prints the amount in Core, without prices", () => {
  const tk = annaOffer(3);
  const texts = lay => lay.ops.filter(o => o[0] === "text").map(o => o[7]);
  const core = texts(offerLayout(["Me", null], ["Anna", null], [], [], { tk, prices: false }));
  assert.ok(core.some(s => s.includes(eur(3)) && s.includes("Anna")), core.join(" | "));
});

test("counter-offer in Core: keep (null) or remove (0)", () => {
  const t0 = annaOffer(3), o = { id: "t1", versions: [t0], partner: ANNA };
  const keep = CO.counterOffer(o, { id: ME[0], name: ME[1] }, null, null, null);
  assert.equal(Math.abs(ticket.moneyFromMe(keep, ME[0])), 3);
  const drop = CO.counterOffer(o, { id: ME[0], name: ME[1] }, null, null, 0);
  assert.equal(ticket.moneyFromMe(drop, ME[0]), 0);
});
