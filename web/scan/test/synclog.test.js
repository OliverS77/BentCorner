// logic/synclog.js – the recorder (Sync W1): device id, a clock that survives restarts, which web document feeds which
// schema kinds, local settings never recorded; the ops are diffDoc's (checked against the vectors' diff_doc).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as L from "../logic/synclog.js";

const ref = JSON.parse(readFileSync(new URL("./syncops.fixture.json", import.meta.url), "utf-8"));
const clock = () => L.clockOf("aaaa", null, () => ref.t0);

test("device: 4 characters, made once; junk is not a device", () => {
  const r = L.withDevice();
  assert.equal(r.id, "sync_dev");
  assert.equal(L.deviceOf(r), r.v);
  for (const bad of [null, { v: "ab" }, { v: "ABCD" }, { v: "a1b0" }, { v: "lola" }, { v: 7 }]) assert.equal(L.deviceOf(bad), null);
});

test("clock: kept as [ms, n] – after a restart it never goes back, even with a slow wall clock", () => {
  let wall = 1000;
  const c = L.clockOf("aaaa", null, () => wall);
  c.tick(); c.tick();
  const rec = L.withClock(c);
  assert.deepEqual(rec, { id: "sync_clock", v: [1000, 1] });
  wall = 900;
  assert.deepEqual(L.clockOf("aaaa", rec, () => wall).tick(), [1000, 2, "aaaa"]);
});

test("a web deck document = the vectors' decks.json diff (decks + deckcards), one deck per document", () => {
  const dd = ref.diff_doc.filter(c => c.kind === "decks" || c.kind === "deckcards");
  const old = ref.diff_doc[0].old.decks, now = ref.diff_doc[0].new.decks;
  const want = [];
  const c1 = clock();
  for (const id of ["d1", "d2"]) {
    const o = old.find(d => d.id === id) || null, n = now.find(d => d.id === id) || null;
    want.push(...L.record(c1, "mtg", "decks", id, o, n).ops.map(x => [x.c, x.k, x.s || null, x.d || null, x.x || null]));
  }
  const ref2 = dd.flatMap(c => c.ops.map(x => [x.c, x.k, x.s || null, x.d || null, x.x || null]));
  assert.deepEqual(want.sort((a, b) => (a[0] + a[1] < b[0] + b[1] ? -1 : 1)), ref2.sort((a, b) => (a[0] + a[1] < b[0] + b[1] ? -1 : 1)));
});

test("global settings: the profile travels as */profile; local settings and unknown records never", () => {
  const p = ref.diff_doc.find(c => c.kind === "profile");
  const r = L.record(clock(), "*", "settings", "profile", p.old ? { id: "profile", v: p.old } : null, { id: "profile", v: p.new });
  assert.deepEqual(r.ops, p.ops);
  assert.ok(r.ops.every(o => o.c === "*/profile"));
  for (const k of ["orbit_age", "backup_last", "setup", "friend_sort", "sync_clock", "orbit", "game_best"])
    assert.deepEqual(L.record(clock(), "*", "settings", k, null, { id: k, v: { x: 1 } }), { ops: [], snap: [] }, k);
});

test("the library, logs and other documents: no ops (the library is the sum of the logs)", () => {
  for (const c of ["items", "sessions", "hidden", "bookings", "offers"])
    assert.deepEqual(L.record(clock(), "mtg", c, "x", null, { id: "x", count: 1 }), { ops: [], snap: [] }, c);
  assert.deepEqual(L.record(clock(), "mtg", "lists", "somethingelse", null, { id: "x" }), { ops: [], snap: [] });
});

test("watches: only what the sync carries (store.js reads the old document only then)", () => {
  assert.ok(L.watches("mtg", "decks", "d1"));
  for (const k of ["lists", "wishlist", "binders"]) assert.ok(L.watches("mtg", "lists", k), k);
  assert.ok(!L.watches("mtg", "lists", "other"));
  assert.ok(L.watches("pokemon", "friends", "4d61"));
  assert.ok(L.watches("*", "settings", "profile"));
  for (const k of ["sync_on", "sync_dev", "sync_clock", "orbit_age", "setup"]) assert.ok(!L.watches("*", "settings", k), k);
  for (const c of ["items", "sessions", "bookings", "sync_ops"]) assert.ok(!L.watches("mtg", c, "x"), c);
});

test("recordWrite: ops wrapped as {id, op} (the store keeps its own c), the clock record moves on", () => {
  const p = ref.diff_doc.find(c => c.kind === "profile");
  const r = L.recordWrite("aaaa", null, "*", "settings",
    [["profile", p.old ? { id: "profile", v: p.old } : null, { id: "profile", v: p.new }], ["orbit_age", null, { id: "orbit_age", v: 1 }]],
    () => ref.t0);
  assert.deepEqual(r.put.map(d => d.op), L.record(clock(), "*", "settings", "profile", p.old ? { id: "profile", v: p.old } : null, { id: "profile", v: p.new }).ops);
  assert.ok(r.put.every(d => d.id === d.op.o && d.op.c === "*/profile"));
  assert.equal(r.clock.id, "sync_clock");
  const again = L.recordWrite("aaaa", r.clock, "*", "settings", [["profile", { id: "profile", v: p.new }, { id: "profile", v: { ...p.new, name: "Neu" } }]], () => ref.t0 - 5);
  assert.ok(L.clockOf("aaaa", again.clock).ms >= L.clockOf("aaaa", r.clock).ms, "never backwards");
  assert.equal(L.recordWrite("aaaa", null, "*", "settings", [["orbit_age", null, { id: "orbit_age", v: 2 }]]), null);
  assert.equal(L.recordWrite("aaaa", null, "mtg", "items", [["x", null, { id: "x" }]]), null);
});

test("recordWrite: a big import (more than SNAP_OPS) keeps its ops (the State needs them) and adds a snap marker", () => {
  const cards = Array.from({ length: 600 }, (_, i) => ({ sid: `s${i}`, board: "main", count: 1 }));
  const r = L.recordWrite("aaaa", null, "mtg", "decks", [["d9", null, { id: "d9", name: "Big", cards }]], () => ref.t0);
  assert.ok(r.put.some(d => d.id === "snap|mtg/deckcards" && d.snap === "mtg/deckcards"));
  assert.equal(r.put.filter(d => d.op?.c === "mtg/deckcards").length, 600);
  assert.ok(r.put.some(d => d.op?.c === "mtg/decks"), "the deck itself as an op");
});
