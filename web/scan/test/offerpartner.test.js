// Review H2-3 (08.11.): a trade ID isn't secret (the receipt prints it) – a ticket from another friend with my trade's
// ID never takes the trade over (no new partner, no „received“, no closing it).
import { test } from "node:test";
import assert from "node:assert/strict";
import { memStore } from "./fakes.js";

test("Anna knows my trade with Ben's ID: her ticket changes nothing", async () => {
  const O = await import("../logic/offers.js"), T = await import("../logic/ticket.js");
  const st = memStore(), ME = ["m".repeat(32), "Me"], BEN = ["b".repeat(32), "Ben"], ANNA = ["a".repeat(32), "Anna"];
  const card = [["mh2", "50", "en", 0, 1, "Counterspell"]];
  await O.recordSent(st, T.create(ME, BEN, card, [], { tradeId: "abcd1234", version: 1 }));
  const evil = T.create(ANNA, ME, card, card, { tradeId: "abcd1234", version: 2 });
  assert.equal(await O.fromMailbox(st, evil, ME[0], T.side), null);
  const o = await O.get(st, "abcd1234");
  assert.deepEqual(o.partner[0], BEN[0]);
  assert.equal(o.status, "sent");
  assert.equal(await O.goneFromMailbox(st, "abcd1234", ANNA[0]), false);
  // Ben's own counter-offer still goes through
  assert.equal(await O.fromMailbox(st, T.create(BEN, ME, card, card, { tradeId: "abcd1234", version: 2 }), ME[0], T.side), "received");
});
