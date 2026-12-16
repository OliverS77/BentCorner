// logic/offers.js against the desktop's collection/offers.py (test/offers.fixture.json, tools/web_offers_fixture.py):
// the same calls with the same clock -> the same results and the same list afterwards.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as O from "../logic/offers.js";
import { memStore } from "./fakes.js";

const FX = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "offers.fixture.json"), "utf-8"));

test("parity with offers.py, step by step", async () => {
  const st = memStore();
  let clock = 1761600000.0;
  const tick = () => (clock += 7.5);
  for (const [i, s] of FX.steps.entries()) {
    let res;
    if (s.call === "record_sent") res = await O.recordSent(st, s.args[0], { now: tick() });
    else if (s.call === "record_received") res = await O.recordReceived(st, s.args[0], s.args[1], { now: tick() });
    else if (s.call === "set_status") res = await O.setStatus(st, s.args[0], s.args[1], tick()) ?? null;
    else if (s.call === "get") res = await O.get(st, s.args[0]);
    else if (s.call === "latest") res = O.latest(await O.get(st, s.args[0]));
    assert.deepEqual(res, s.result, `step ${i} ${s.call}: result`);
    assert.deepEqual(await O.load(st), s.after, `step ${i} ${s.call}: list afterwards`);
  }
  assert.deepEqual((await O.sortedOffers(st)).map(o => o.id), FX.sorted);
  assert.deepEqual(O.OPEN, FX.open);
});

test("status texts: the desktop's (German in offers.py -> English keys here)", () => {
  assert.deepEqual(Object.keys(O.STATUS_TEXT).sort(), Object.keys(FX.status_text).sort());
});
