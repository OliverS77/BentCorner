// logic/syncops.js against the desktop's collection/syncops.py (syncops.fixture.json = docs/web/sync-vectors.json, made
// by tools/make_sync_vectors.py): merging in every order (each op twice), view and checksum byte for byte, the clock
// step by step, op(), diffOps(), compact() and snapshots.
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as so from "../logic/syncops.js";

const ref = JSON.parse(readFileSync(new URL("./syncops.fixture.json", import.meta.url), "utf-8"));

function* orders(xs) {
  if (xs.length <= 1) yield xs;
  else for (let i = 0; i < xs.length; i++) for (const rest of orders([...xs.slice(0, i), ...xs.slice(i + 1)])) yield [xs[i], ...rest];
}

// a fake wall clock like the vector maker's: shared "now" for all devices
function fake() {
  const w = { now: ref.t0 };
  w.clock = dev => new so.Clock(dev, 0, 0, () => w.now);
  return w;
}

const args = a => ({ s: a.s ?? null, d: a.d ?? null, create: !!a.create, del: a.delete ?? null });

describe("Sync: constants", () => {
  test("groups, counted, tomb days, skew as in Python", () => {
    assert.deepEqual(so.GROUPS, ref.groups);
    assert.deepEqual(so.COUNTED, ref.counted);
    assert.equal(so.TOMB_DAYS, ref.tomb_days);
    assert.equal(so.SKEW_MS, ref.skew_ms);
  });
});

describe("Sync: merging", () => {
  for (const c of ref.cases) {
    test(`${c.name}: every order, every op twice -> the same view and sum`, async () => {
      for (const ops of orders(c.ops)) {
        const st = new so.State();
        for (const o of [...ops, ...ops]) st.apply(o);
        for (const kind of Object.keys(c.view)) {
          assert.deepEqual(st.view(kind), c.view[kind], `${c.name} ${kind}`);
          assert.equal(await st.sum(kind), c.sum[kind], `${c.name} ${kind} sum`);
        }
      }
    });
  }

  test("a doubled op is not new", () => {
    const st = new so.State(), o = ref.cases[0].ops[0];
    assert.equal(st.apply(o), true);
    assert.equal(st.apply(o), false);
  });
});

describe("Sync: canonical and checksum", () => {
  test("keys by code point, no spaces, UTF-8 raw; floats refused", async () => {
    assert.equal(so.canonical({ b: 1, a: [true, null, "ä"], "￿": 0, "🃏": 2 }),
                 '{"a":[true,null,"ä"],"b":1,"￿":0,"🃏":2}');
    assert.throws(() => so.canonical({ p: 1.5 }), /float/);
    assert.equal(await so.checksum({}), "44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a");
  });

  test("device ids: 4 chars of the alphabet", () => {
    for (let i = 0; i < 50; i++) assert.match(so.newDevice(), /^[abcdefghijkmnpqrstuvwxyz23456789]{4}$/);
  });
});

describe("Sync: clock, op, diff", () => {
  test("the clock step by step", () => {
    const w = fake(), c = w.clock("aaaa");
    for (const s of ref.clock) {
      w.now = s.now;
      if (s.do === "tick") assert.deepEqual(c.tick(), s.h);
      else if (s.do === "server") c.setServerTime(s.server);
      else c.seen(s.seen);
      assert.deepEqual([c.ms, c.n, c.offset], s.after, JSON.stringify(s));
    }
  });

  test("op() for every kind of argument", () => {
    for (const c of ref.ops) {
      const w = fake();
      assert.deepEqual(so.op(w.clock("aaaa"), c.args.kind, c.args.key, args(c.args)), c.op, JSON.stringify(c.args));
    }
  });

  test("diffOps(): the same ops in the same order", () => {
    for (const c of ref.diffs) {
      const w = fake();
      assert.deepEqual(so.diffOps(w.clock("aaaa"), c.kind, c.old, c.new, c.fields), c.ops, c.about);
    }
  });

  test("diffOps() then apply = the new state", () => {
    for (const c of ref.diffs.filter(x => !x.fields)) {
      const w = fake(), clock = w.clock("aaaa"), st = new so.State();
      for (const o of so.diffOps(clock, c.kind, {}, c.old)) st.apply(o);
      for (const o of so.diffOps(clock, c.kind, c.old, c.new)) st.apply(o);
      assert.deepEqual(st.view(c.kind), Object.fromEntries(Object.entries(c.new).filter(([, v]) => {
        const cf = so.COUNTED[c.kind.split("/").pop()];
        return !cf || (v[cf] ?? 0) > 0;
      })), c.about);
    }
  });
});

describe("Sync: compact and snapshot", () => {
  test("compact drops what is gone for more than 90 days", () => {
    const c = ref.compact, st = new so.State();
    for (const o of c.ops) st.apply(o);
    assert.equal(st.compact(c.now), c.dropped);
    assert.deepEqual(Object.keys(st.kinds["mtg/binders"]).sort(), c.kept);
    assert.deepEqual(st.view("mtg/binders"), c.view);
  });

  test("snapshot: the same snapshot as Python, ops up to its top are covered", () => {
    const c = ref.snap, st = new so.State();
    for (const o of c.before) st.apply(o);
    assert.deepEqual(JSON.parse(JSON.stringify(st.toSnap())), c.snap);
    const st2 = so.State.fromSnap(c.snap);
    assert.deepEqual([...c.before, ...c.after].map(o => st2.apply(o)), c.applied);
    assert.deepEqual(st2.view("mtg/decks"), c.view);
    assert.deepEqual(st2.top, c.top);
  });
});

// the schema (performance, lead 03.11.): the same dict, document -> entries, whole-document diffs as in Python
describe("Schema, explode, diffDoc (collection/syncops.py)", () => {
  test("schema, local settings and SNAP_OPS are the Python ones", () => {
    assert.deepEqual(so.SCHEMA, ref.schema);
    assert.deepEqual(so.LOCAL_SETTINGS, ref.local_settings);
    assert.equal(so.SNAP_OPS, ref.snap_ops);
  });
  test("explode: every kind splits its document into the same entries", () => {
    // offers.versions / pending.doc are JSON texts carried as they are: compared by content (Python writes 1.0, JS 1)
    const parsed = x => JSON.parse(JSON.stringify(x), (k, v) => ((k === "versions" || k === "doc") && typeof v === "string" ? JSON.parse(v) : v));
    for (const c of ref.explode) assert.deepEqual(parsed(so.explode(c.kind, c.doc)), parsed(c.entries), c.kind);
  });
  test("diffDoc: the ops (and the snap flag) of a whole saved document", () => {
    for (const c of ref.diff_doc) {
      const clock = new so.Clock("aaaa", 0, 0, () => ref.t0);
      const r = so.diffDoc(clock, c.game, c.kind, c.old, c.new);
      assert.deepEqual(r.ops, c.ops, c.kind);
      assert.equal(r.snap, c.snap, c.kind);
    }
  });
});

test("implode: the vectors (one entry deleted, one changed, one added per kind); implode(doc, explode(doc)) == doc; doc untouched", () => {
  for (const c of ref.implode) {
    const before = JSON.stringify(c.doc);
    assert.deepEqual(so.implode(c.kind, c.doc, c.view), c.out, c.kind);
    assert.equal(JSON.stringify(c.doc), before, `${c.kind}: the input stays as it was`);
    assert.deepEqual(so.implode(c.kind, c.doc, so.explode(c.kind, c.doc)), c.doc, `${c.kind}: nothing differs, nothing changes`);
  }
});

test("seedOps: the vectors – against A's vault: d7 created, d1 only its difference (name as a change, count +1), never 3 + 4", () => {
  const st = new so.State();
  for (const o of ref.seed.vault) st.apply(o);
  const pick = o => [o.c, o.k, o.s ?? null, o.d ?? null, o.a ?? null, o.x ?? null];
  for (const c of ref.seed.cases) {
    const r = so.seedOps(new so.Clock("bbbb", 0, 0, () => ref.t0 + 1000), c.game, c.kind, c.doc, st);
    assert.deepEqual(r.ops.map(pick), c.ops.map(pick), c.kind);
    assert.equal(r.snap, c.snap);
  }
  const first = so.seedOps(new so.Clock("bbbb", 0, 0, () => ref.t0), "mtg", "decks", ref.seed.cases[0].doc, null);
  assert.deepEqual(first.ops.map(o => [o.k, o.a]).sort(), [["d1", 1], ["d7", 1]], "an empty vault: everything created");
  const same = so.seedOps(new so.Clock("bbbb", 0, 0, () => ref.t0), "mtg", "decks",
    so.implode("decks", ref.seed.cases[0].doc, st.view("mtg/decks")), st);
  assert.ok(!same.ops.some(o => o.k === "d1"), "the same as in the vault: nothing");
});

test("seedOps counters (lead/performance e200bbad): seeded is exactly the vector's delta; base + late + seeded in ANY order give n", () => {
  const perms = a => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(r => [x, ...r])));
  const pick = o => [o.c, o.k, o.s ?? null, o.d ?? null, o.a ?? null, o.x ?? null];
  for (const c of ref.seed.counters) {
    const st = new so.State();
    for (const o of c.base) st.apply(o);
    const r = so.seedOps(new so.Clock("bbbb", 0, 0, () => c.seeded[0]?.h[0] ?? ref.t0 + 1000), "mtg", "deckcards", c.doc, st);
    assert.deepEqual(r.ops.map(pick), c.seeded.map(pick), c.name);
    const groups = [c.base, c.late, c.seeded];
    for (const order of perms([0, 1, 2])) {
      const s2 = new so.State();
      for (const g of order) for (const o of groups[g]) s2.apply(o);
      assert.equal(s2.view("mtg/deckcards")["d1|s1|main"]?.n ?? 0, c.n, `${c.name} ${order}`);
    }
  }
});


// Weg (a) (performance desk-vectors f898578b): MAX fields (friendboards.fetched, inbox.read) and purge kinds (a delete
// takes every older value at once, an older change afterwards stays out) – in every order the same view, sums and
// what remains in the State ("fields_kept")
describe("Weg (a): max and purge", () => {
  test("MAXF / PURGE are Python's", () => {
    assert.deepEqual(Object.fromEntries(Object.entries(so.MAXF).map(([k, v]) => [k, [...v]])), ref.max);
    assert.deepEqual([...so.PURGE].sort(), [...ref.purge].sort());
  });
  const perms = a => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(r => [x, ...r])));
  for (const c of ref.weg_a) {
    test(`${c.name}: every order the same`, async () => {
      for (const order of perms(c.ops)) {
        const st = new so.State();
        for (const o of order) st.apply(o);
        for (const [kind, v] of Object.entries(c.view)) assert.deepEqual(st.view(kind), v, `${c.name} view`);
        for (const [kind, h] of Object.entries(c.sum)) assert.equal(await st.sum(kind), h, `${c.name} sum`);
        for (const [kind, ents] of Object.entries(c.fields_kept || {}))
          for (const [k, f] of Object.entries(ents)) assert.deepEqual(st.kinds[kind][k].f, f, `${c.name} kept ${k}`);
      }
    });
  }
});
