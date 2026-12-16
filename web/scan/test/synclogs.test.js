// logic/synclogs.js + the snap's takeover/purge (logic/syncops.js, logic/syncpack.js) against performance's vectors
// (docs/web/synclog-vectors.json, desk-logsync 3f2179ae): explode -> entries -> expected/library/sum; ops in any order
// -> the same view, library and checksums; snaps with and without takeover, carried on, purged.
// The JSON texts (info/doc/item) are compared as parsed values: Python writes 1.0 where JS writes 1 – they travel as
// they are and are never made anew, so only their content has to agree.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as L from "../logic/synclogs.js";
import { State } from "../logic/syncops.js";
import { snapPackage, loadSnap, unpack } from "../logic/syncpack.js";

const V = JSON.parse(readFileSync(new URL("./synclogs.fixture.json", import.meta.url), "utf-8"));
const TEXTS = ["info", "doc", "item"];
const parsedTexts = view => JSON.parse(JSON.stringify(view), (k, v) => (TEXTS.includes(k) && typeof v === "string" ? JSON.parse(v) : v));

test("the constants are Python's", () => {
  assert.deepEqual(L.KINDS, V.kinds);
  assert.deepEqual(L.CARD, V.card_fields);
  assert.deepEqual(L.SYNC_FIELDS, V.sync_fields);
  assert.deepEqual(L.LOCAL_INFO, V.local_info);
});

test("times: floor(t·10ⁿ + 0.5), never Python's round or Math.round", () => {
  assert.equal(L.us(1793600300.001), 1793600300001000);
  assert.equal(L.ms(2.5e-3), 3);
  assert.equal(L.ms(null), null);
  assert.equal(L.cents(1.25), 125);
  assert.equal(L.cents(0.285), 28);   // 28.499999…: the same IEEE step as Python
  assert.equal(L.keyOfSrc("2026-11-02_10-00-00/1793600000.0"), "2026-11-02_10-00-00|1793600000000000");
  assert.equal(L.keyOfSrc("x/abc"), null);
  assert.equal(L.keyOfSrc(null), null);
});

for (const c of V.explode) {
  test(`explode: ${c.name}`, async () => {
    const view = L.explode(c.logs, c.bookings, c.items);
    assert.deepEqual(parsedTexts(view), parsedTexts(c.view));
    for (const v of [view, c.view]) {
      assert.deepEqual(L.expected(v), c.expected);
      assert.deepEqual(L.library(v), c.library);
      assert.equal(await L.checksum(L.library(v)), c.sum);
    }
    assert.deepEqual(L.itemsNow(c.items), c.library);   // the documents agree with themselves
  });
}

const kindView = st => Object.fromEntries(L.KINDS.map(k => [k, st.view(`${V.game}/${k}`)]));
const run = ops => { const st = new State(); for (const o of ops) st.apply(o); return st; };

for (const c of V.ops) {
  test(`ops: ${c.name} – every order the same`, async () => {
    const byDev = d => c.ops.filter(o => o.h[2] === d);
    for (const order of [c.ops, [...c.ops].reverse(), [...byDev("bbbb"), ...byDev("aaaa")]]) {
      const st = run(order), view = kindView(st);
      assert.deepEqual(view, c.view);
      assert.deepEqual(L.expected(view), c.expected);
      assert.deepEqual(L.library(view), c.library);
      assert.equal(await L.checksum(L.library(view)), c.sum);
      for (const k of L.KINDS) assert.equal(await st.sum(`${V.game}/${k}`), c.kind_sums[k], `${c.name} ${k}`);
    }
  });
}

const S = Object.fromEntries(V.snaps.map(c => [c.name, c]));

test("snap: the removed row keeps only its clocks; library and sum as the vectors", async () => {
  const c = S.snap, st = run(c.ops);
  assert.deepEqual(await unpack(await snapPackage("aaaa", st, c.now)), c.snap);
  assert.deepEqual(L.library(kindView(st)), c.library);
  assert.equal(await L.checksum(c.library), c.sum);
});

test("snap_takeover: „keep this device's data“ – the snap carries takeover {dev, at, device}", async () => {
  const c = S.snap_takeover, st = run(c.ops);
  const got = await unpack(await snapPackage("bbbb", st, c.now, { dev: "bbbb", at: c.now, device: "phone" }));
  assert.deepEqual(got, c.snap);
  const odd = await unpack(await snapPackage("bbbb", st, c.now, { dev: "bbbb", at: c.now, device: "toaster" }));
  assert.deepEqual(odd.takeover, { dev: "bbbb", at: c.now });   // only pc|phone named
  assert.equal("takeover" in (await unpack(await snapPackage("aaaa", st, c.now))), false);
});

test("snap_takeover_carried: a later snap of another device carries the last takeover on unchanged", async () => {
  const c = S.snap_takeover_carried;
  const st = await loadSnap(c.from);
  assert.deepEqual(st.takeover, c.from.takeover);
  const got = await unpack(await snapPackage("aaaa", st, c.now));
  assert.deepEqual(got, c.snap);
  assert.deepEqual(got.takeover, c.from.takeover);
});

test("snap_purged: deleted entries – no fields, counters only net; an older change after the delete stays out", async () => {
  const c = S.snap_purged, st = run(c.ops);
  const got = await unpack(await snapPackage("aaaa", st, c.now));
  assert.deepEqual(got, c.snap);
  assert.deepEqual(got.kinds["mtg/decks"].d1.f, {});
  assert.deepEqual(got.kinds["mtg/deckcards"]["d1|s1|main"].cnt, {});
  assert.ok(st.kinds["mtg/decks"].d1.f.name, "the live state itself is not purged – only the snap copy");
  const back = await loadSnap(got);
  assert.equal(back.present("mtg/decks", "d1"), false);
});

test("freeAdded: a new line never shares a µs; spread moves doubles on and every reference with them", () => {
  const cards = [{ added: 1793600000.0 }, { added: 1793600000.000001 }];
  assert.equal(L.us(L.freeAdded(cards, 1793600000.0)), 1793600000000002);
  const t = 1793600000.0;
  const log = { id: "s1", packs: [{ cards: [{ added: t, name: "A" }, { added: t, name: "B" }, { added: t + 5 }] }] };
  const day = { id: "manual_x", info: { kind: "manual" }, gone: ["s1/1793600000.0"],
                packs: [{ cards: [{ uid: "u", src: "s1/1793600000.0", item: { src: "s1/1793600000.0" } }] }] };
  const it = { uid: "ub", src: "s1/1793600000.0" };
  const hidden = new Set(["s1/1793600000.0"]);
  const bk = { taken: [{ item: { src: "s1/1793600000.0" } }] };
  const changed = L.spread([log, day], [it], hidden, [bk]);
  const [a, b] = log.packs[0].cards;
  assert.equal(L.us(a.added), 1793600000000000);
  assert.equal(L.us(b.added), 1793600000000001);
  assert.deepEqual(changed, ["s1", "manual_x"]);
  const moved = L.keyOfSrc(`s1/${b.added}`);
  assert.equal(moved, "s1|1793600000000001");
  // Python's dict: the LAST of the doubles moved – the src that pointed at the shared µs now names the moved one
  for (const s of [it.src, day.gone[0], day.packs[0].cards[0].src, day.packs[0].cards[0].item.src, bk.taken[0].item.src, [...hidden][0]])
    assert.equal(L.keyOfSrc(s), moved);
  assert.equal(it.src, "s1/1793600000.000001");   // repr() like Python (desk-logsync: the same case)
  assert.deepEqual(L.spread([log], [], null, []), []);   // once is enough
});
