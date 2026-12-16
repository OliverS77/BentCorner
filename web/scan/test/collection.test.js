// logic/collection.js against the desktop's collection/collection.py: the same random operations (fixture from
// tools/web_collection_fixture.py), after every step the same entries, hidden set, revision and return value.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Collection, scryfallId, groupsOf } from "../logic/collection.js";
import * as conditions from "../logic/conditions.js";
import { memStore } from "./fakes.js";
import { noEstimates } from "./estimates.js";   // z18: the desktop's est/day fields, while off

const RUNS = noEstimates(JSON.parse(fs.readFileSync(new URL("./collection.fixture.json", import.meta.url), "utf8")));
conditions.bind({});

for (const run of RUNS) {
  test(`collection parity, seed ${run.seed} (${run.steps.length} steps)`, () => {
    const coll = new Collection();
    let n = 0, clock = 1700000000.25;
    coll.newUid = () => (++n).toString(16).padStart(12, "0");
    coll.clock = () => (clock += 1.125);
    run.steps.forEach((s, i) => {
      let ret = null;
      const a = s.args;
      if (s.op === "add") ret = coll.add(...a).uid;
      else if (s.op === "sess") ret = coll.sync_session(a[0]);
      else if (s.op === "count") coll.set_count(...a);
      else if (s.op === "update") ret = coll.update(a[0], a[1]) !== null;
      else if (s.op === "rmsess") coll.remove_session(a[0]);
      else if (s.op === "detach") coll.detach_session(a[0]);
      else if (s.op === "restore") coll.restore_items(a[0]);
      else if (s.op === "reprice") ret = coll.reprice(new Map(a[0]));
      const at = `step ${i} (${s.op})`;
      assert.deepEqual(ret, s.ret, at + ": return");
      assert.deepEqual(coll.items, s.items, at + ": items");
      assert.deepEqual([...coll.hidden].sort(), s.hidden, at + ": hidden");
      assert.equal(coll.rev, s.rev, at + ": rev");
    });
    assert.deepEqual(coll.summary(), run.end.summary, "summary");
    assert.deepEqual(groupsOf(coll.items).map(g => ({ sid: g.sid, lang: g.lang, foil: g.foil, count: g.count, last: g.last })),
                     run.end.groups, "groups");
    assert.deepEqual(Object.fromEntries(coll.owned()), run.end.owned, "owned");
  });
}

test("save writes only what changed, load reads it back", async () => {
  const store = memStore();
  store.putMany = async (c, list) => { for (const o of list) await store.put(c, { ...o, id: o.id, _k: o.uid }); };
  const wrap = {   // memStore keys by id; items are keyed by uid in the real store
    all: async c => (await store.all(c)).map(o => c === "items" ? { ...o, id: o.id } : o),
    putMany: async (c, list) => { for (const o of list) await store.put(c, c === "items" ? { ...o, id: o.uid, _card: o.id } : o); },
    del: (c, k) => store.del(c, k),
  };
  const c1 = new Collection();
  const card = { id: "abc_0", name: "X", set: "dom", number: "1" };
  c1.add(card, "en", false, 2);
  c1.add(card, "de", true, 1);
  const s = { id: "s1", info: { kind: "cards" }, packs: [{ cards: [{ ...card, lang: "en", foil: false, added: 1700000001.5 }] }] };
  c1.sync_session(s);
  await c1.save(wrap);
  assert.equal((await store.all("items")).length, 3);
  c1.set_count(c1.items.find(i => i.src).uid, 0);
  await c1.save(wrap);
  assert.equal((await store.all("items")).length, 2);
  assert.deepEqual((await store.all("hidden")).map(h => h.id), ["s1/1700000001.5"]);
  assert.equal(scryfallId("abc_1"), "abc");
});
