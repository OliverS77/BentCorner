// The online backup's expiry warning (legal/lead 07.11.2026, logic/expiry.js): the rule is docs/web/vault-expiry.json
// (one file for the desktop and the web – the fixture is its copy), stages like the desktop's ui/expiryui.py.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { memStore } from "./fakes.js";
import * as E from "../logic/expiry.js";

const R = JSON.parse(readFileSync(new URL("./vault-expiry.fixture.json", import.meta.url), "utf-8"));
const DAY = 86400 * 1000, SEEN = Date.UTC(2026, 5, 1, 10);

async function coupled() {
  const G = memStore();
  for (const [id, v] of [["sync_on", true], ["sync_seeded", true], ["sync_seed", "s"], ["sync_fetched_at", SEEN]]) await G.put("settings", { id, v });
  return G;
}

test("the web's numbers are the shared file's", () => {
  assert.equal(E.WARN_DAYS, R.warn_days);
  assert.equal(E.TTL_DAYS, R.ttl_days);
  assert.equal(E.SOON_DAYS, R.ttl_days - 7, "the second notice a week before");
});

test("stages: nothing before day 150, 1 from day 150, 2 from day 176, 3 from the date", async () => {
  const G = await coupled();
  assert.equal(await E.expiry(G, SEEN + 149 * DAY), null);
  const e = await E.expiry(G, SEEN + 150 * DAY);
  assert.deepEqual(e, { seen: SEEN, until: SEEN + 183 * DAY, stage: 1 });
  assert.equal((await E.expiry(G, SEEN + 176 * DAY)).stage, 2);
  assert.equal((await E.expiry(G, SEEN + 183 * DAY - 1)).stage, 2);
  assert.equal((await E.expiry(G, SEEN + 183 * DAY)).stage, 3);
  assert.equal((await E.expiry(G, SEEN + 400 * DAY)).stage, 3);
});

test("only a coupled device: not without a vault access, sync off, not seeded, deleted elsewhere, removed", async () => {
  const late = SEEN + 160 * DAY;
  for (const [id, v] of [["sync_fetched_at", null], ["sync_on", false], ["sync_seeded", false], ["sync_seed", null],
                         ["sync_deleted", { at: 1 }], ["identity_gone", { at: 1, by: "PC" }]]) {
    const G = await coupled();
    if (v === null) await G.del("settings", id); else await G.put("settings", { id, v });
    assert.equal(await E.expiry(G, late), null, id);
  }
  const G = await coupled();   // A6 acknowledged and coupled again: it counts again
  await G.put("settings", { id: "identity_gone", v: { at: 1, seen: 2 } });
  assert.ok(await E.expiry(G, late));
});

test("also outside Full Orbit (no network: reckoned here)", async () => {
  const G = await coupled();
  await G.put("settings", { id: "orbit", level: "core" });
  assert.equal((await E.expiry(G, SEEN + 151 * DAY)).stage, 1);
});

test("the start notice: once per stage, kept per date; a new date starts over", async () => {
  const G = await coupled();
  assert.equal(await E.noticeDue(G, SEEN + 100 * DAY), null);
  assert.equal((await E.noticeDue(G, SEEN + 151 * DAY)).stage, 1);
  await E.noticeClosed(G, SEEN + 151 * DAY);
  assert.equal(await E.noticeDue(G, SEEN + 160 * DAY), null, "closed for stage 1");
  assert.equal((await E.noticeDue(G, SEEN + 177 * DAY)).stage, 2);
  await E.noticeClosed(G, SEEN + 177 * DAY);
  assert.equal(await E.noticeDue(G, SEEN + 180 * DAY), null);
  assert.equal((await E.noticeDue(G, SEEN + 184 * DAY)).stage, 3);
  await E.noticeClosed(G, SEEN + 184 * DAY);
  assert.equal(await E.noticeDue(G, SEEN + 300 * DAY), null, "once after the date");
  assert.deepEqual((await G.get("settings", "expiry_notice")).v, { [String(SEEN + 183 * DAY)]: 3 }, "only the current date");
  // a later vault access, then quiet again: a new date – all three again
  await G.put("settings", { id: "sync_fetched_at", v: SEEN + 200 * DAY });
  assert.equal((await E.noticeDue(G, SEEN + 351 * DAY)).stage, 1);
});

test("dates DD.MM.YYYY", () => {
  assert.equal(E.day(new Date(2026, 0, 5, 12).getTime()), "05.01.2026");
  assert.equal(E.day(new Date(2026, 10, 30, 12).getTime()), "30.11.2026");
});
