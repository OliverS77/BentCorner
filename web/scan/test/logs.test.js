// logic/logsum.js and manual.js against the desktop's collection/logsum.py and manual.py ("the logs are the library's
// source"): random libraries/logs/bookings and random changes by hand (fixture from tools/web_logs_fixture.py) – the
// same sums, gaps, migration, repair, and after every change by hand the same logs, entries and hidden set.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as logsum from "../logic/logsum.js";
import * as manual from "../logic/manual.js";
import { Collection } from "../logic/collection.js";
import { save, loadAll } from "../logic/sessions.js";
import * as conditions from "../logic/conditions.js";
import { memStore } from "./fakes.js";
import { noEstimates } from "./estimates.js";   // z18: the desktop's est/day fields, while off

const FIX = noEstimates(JSON.parse(fs.readFileSync(new URL("./logs.fixture.json", import.meta.url), "utf8")));
conditions.bind({});
const clone = x => JSON.parse(JSON.stringify(x));
const strip = list => list.map(d => { const { _t, _k, ...rest } = d; return rest; });
const sortedEntries = m => [...m.entries()].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);

for (const c of FIX.logsum) {
  test(`logsum parity, seed ${c.seed}`, () => {
    assert.deepEqual(sortedEntries(logsum.expected(c.items, c.logs, c.bookings)), c.expected, "expected");
    assert.deepEqual(sortedEntries(logsum.actual(c.items)), c.actual, "actual");
    assert.deepEqual(sortedEntries(logsum.diff(c.items, c.logs, c.bookings)), c.diff, "diff");
    assert.deepEqual(logsum.migration(c.items, c.logs, c.bookings, FIX.day + 5), c.migration, "migration");
    assert.deepEqual(logsum.handItems(c.logs, c.bookings, new Set()), c.hand_items, "hand items");
    const coll = new Collection(clone(c.items));
    assert.equal(logsum.repair(coll, c.logs, c.bookings), c.repair.n, "repair n");
    assert.deepEqual(coll.items, c.repair.items, "repair items");
    assert.deepEqual([...coll.hidden].sort(), c.repair.hidden, "repair hidden");
  });
}

for (const c of FIX.manual) {
  test(`manual parity, seed ${c.seed} (${c.steps.length} steps)`, async () => {
    for (const [i, s] of c.steps.entries()) {
      const at = `step ${i} (${s.op})`;
      const store = memStore();
      for (const d of s.before.logs) await save(store, clone(d));
      const coll = new Collection(clone(s.before.items), s.before.hidden);
      const a = s.args;
      let ret = null;
      if (s.op === "add") ret = await manual.record(store, a[0], a[1], { when: a[2] });
      else if (s.op === "remove") {
        coll.set_count(a[0].uid, Math.trunc(a[0].count ?? 1) + a[1]);
        ret = await manual.record(store, a[0], a[1], { when: a[2], why: a[3] });
      } else if (s.op === "edit") ret = await manual.recordEdit(store, a[0], a[1], { when: a[2] });
      else if (s.op === "undo") ret = await manual.undo(store, coll, a[0], a[1], { force: a[2] });
      else if (s.op === "gap") ret = await manual.closeGap(store, coll, await loadAll(store, true), [], a[0], { when: a[1] });
      assert.deepEqual(ret, s.ret, at + ": return");
      assert.deepEqual(strip(await loadAll(store, true)), s.after.logs, at + ": logs");
      if (s.op !== "add" && s.op !== "edit") {
        assert.deepEqual(coll.items, s.after.items, at + ": items");
        assert.deepEqual([...coll.hidden].sort(), s.after.hidden, at + ": hidden");
      }
    }
  });
}

test("manual: the day's log is a 'manual' session that never goes into the collection", async () => {
  const store = memStore();
  const when = FIX.day;
  await manual.record(store, { uid: "u1", id: "x_0", name: "X", set: "dom", number: "1", eur: 1, eur_foil: 2 }, 2, { when });
  const [d] = await loadAll(store);
  assert.equal(d.id, manual.dayId(when));
  assert.equal(d.info.kind, "manual");
  assert.equal(d.collection, false);
  assert.equal(new Collection().sync_session(d), false);
  assert.equal(d.stats.cards, 2);
});

test("manual: two changes in the same instant get their own µs (the row key in the sync – synclogs.freeAdded)", async () => {
  const store = memStore();
  const when = FIX.day + 0.0000004;   // 0.4 µs: a step of 1e-6 alone could land in the same µs
  const item = { uid: "u1", id: "x_0", name: "X", set: "dom", number: "1", eur: 1, eur_foil: 2 };
  for (let i = 0; i < 3; i++) await manual.record(store, item, 1, { when });
  const [d] = await loadAll(store);
  const us = d.packs[0].cards.map(c => Math.floor(c.added * 1e6 + 0.5));
  assert.equal(new Set(us).size, 3);
  assert.deepEqual(us.map(u => u - us[0]), [0, 1, 2]);
});
