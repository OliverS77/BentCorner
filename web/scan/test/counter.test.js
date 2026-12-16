// logic/counter.js against the desktop's ui/tradeview.py counter_offer (test/counter.fixture.json, tools/web_counter_fixture.py):
// the same offer history and inputs -> the same next version (counts, cards with 0 out, money, game, version) and the
// same offer list afterwards; the cards keep their game (a trade over two games).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as O from "../logic/offers.js";
import { counterOffer, sides, step } from "../logic/counter.js";
import { memStore } from "./fakes.js";

const FX = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "counter.fixture.json"), "utf-8"));

for (const c of FX.cases) test(`parity with counter_offer: ${c.name}`, async () => {
  const st = memStore(), now = FX.now;
  for (const t of c.offer) {
    if (t.f[0] === FX.me.id) await O.recordSent(st, t, { now });
    else await O.recordReceived(st, t, t.f, { now });
  }
  const o = await O.get(st, c.offer.at(-1).x);
  const nt = counterOffer(o, FX.me, c.give, c.get, c.money, { game: "mtg", now });
  await O.recordSent(st, nt, { now });
  const id = nt.id;
  const res = { ...nt };
  delete res.id;
  assert.deepEqual(res, c.result);
  assert.deepEqual(JSON.parse(JSON.stringify(await O.load(st)).replaceAll(id, "NEW")), c.after);
});

test("the editor's copies: from my side, changing them leaves the offer alone; 0 … 99", () => {
  const t = FX.cases[0].offer[0];
  const s = sides(t, FX.me.id);
  assert.deepEqual(s.get, [["sv1", "25", "en", 0, 3, "Pikachu", "pokemon"]]);
  s.get[0][4] = 1;
  assert.equal(t.a[0][4], 3);
  assert.equal(s.money, -5);
  assert.equal(sides(t, "nobody"), null);
  assert.equal(step(0, -1), 0);
  assert.equal(step(99, 1), 99);
  assert.equal(step(2, 1), 3);
});
