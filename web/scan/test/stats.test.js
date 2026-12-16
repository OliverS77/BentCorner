// logic/stats.js against the desktop's ui/charts.py (fixture from tools/web_stats_fixture.py: random logs of several
// pack types, tags, spend, prices): the same filter, the same sums and series, the same histogram.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { filterSessions, summarize, histogram, PACK_EDGES, collectionTab, detail } from "../logic/stats.js";
import { noEstimates } from "./estimates.js";   // z18: the desktop's est/day fields, while off

const CASES = noEstimates(JSON.parse(fs.readFileSync(new URL("./stats.fixture.json", import.meta.url), "utf8")));
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} vs ${b}`);

test("filter_sessions: same logs, spend only when whole, same stats", () => {
  for (const c of CASES) {
    const got = filterSessions(c.logs, c.types, c.tags);
    assert.deepEqual(got.map(s => s.id), c.filtered.map(s => s.id));
    got.forEach((s, i) => {
      const w = c.filtered[i];
      assert.equal(s.packs.length, w.packs);
      assert.equal(s.info.paid || 0, w.paid || 0);
      for (const k of ["packs", "cards", "total", "avg_pack", "paid", "profit"]) assert.deepEqual(s.stats[k], w.stats[k], `${s.id} ${k}`);
    });
  }
});

test("summarize: sums, rarities, foils, sets, pack values, pulls in the same order", () => {
  for (const c of CASES) {
    const d = summarize(filterSessions(c.logs, c.types, c.tags)), w = c.summary;
    for (const k of ["packs", "cards", "foil"]) assert.equal(d[k], w[k], k);
    for (const k of ["total", "paid", "paid_total"]) near(d[k], w[k], k);
    assert.deepEqual(d.rarity, w.rarity);
    assert.deepEqual(d.sets, w.sets);
    assert.deepEqual(d.sessions.map(s => s.id), w.sessions);
    d.pack_values.forEach((v, i) => near(v, w.pack_values[i], "pack value"));
    assert.deepEqual(d.pulls.map(p => [p.price, p.name, p.code, p.ts]), w.pulls);
  }
});

test("histogram: the same edges (empty top ones folded) and bins", () => {
  for (const c of CASES) {
    const h = histogram(summarize(filterSessions(c.logs, c.types, c.tags)).pack_values, PACK_EDGES);
    assert.deepEqual(h.edges.map(e => e === Infinity ? "inf" : e), c.hist.edges);
    assert.deepEqual(h.bins, c.hist.bins);
  }
});

test("collection: value, shares, rarities, languages, sets", () => {
  const items = [
    { name: "A", set: "mh2", count: 2, eur: 10, foil: false, lang: "en", rarity: "mythic" },
    { name: "A", set: "mh2", count: 1, eur: 9, eur_foil: 30, foil: true, lang: "de", rarity: "mythic" },
    { name: "B", set: "dmu", count: 3, eur: 0.1, lang: "en" },
  ];
  const c = collectionTab(items);
  assert.deepEqual([c.cards, c.unique, c.sets, c.foils, c.langs], [6, 2, 2, 1, 2]);
  near(c.total, 50.3, "total");
  assert.deepEqual(c.best, { price: 30, name: "A", code: "MH2", foil: true });
  assert.deepEqual(c.rarity, [["mythic", 3], ["common", 3]]);
  assert.deepEqual(c.bySet, [["MH2", 3], ["DMU", 3]]);
  near(c.notEnglish, 100 / 6, "not english");
});

test("one log in detail: pack by pack, hits, vs. your average", () => {
  const s = { info: { kind: "packs" }, packs: [{ cards: [{ name: "x", price: 3 }, { name: "y", price: 1 }] }, { cards: [{ name: "z", price: 0.2 }] }],
              stats: { avg_pack: 2.1, total: 4.2, packs: 2, cards: 3 } };
  const d = detail(s, 4.2, 2);
  assert.deepEqual(d.packs.map(p => [p.value, p.best]), [[4, "x"], [0.2, "z"]]);
  assert.equal(d.hits, 1);
  near(d.vs, -50, "vs");
});

test("share.grouped: copies of the same card once with n – same print, finish and language (lead 03.11.)", async () => {
  const { grouped } = await import("../logic/stats.js");
  const { hits } = await import("../pages/sharelog.js");
  const bolt = { id: "b", name: "Bolt", price: 1.4 };
  const cards = [{ id: "x", name: "X", price: 9 }, bolt, bolt, { ...bolt, foil: true, price: 3 }, bolt, { ...bolt, lang: "de" }, bolt];
  const g = grouped(cards);
  assert.deepEqual(g.map(c => [c.name, c.n, !!c.foil, c.lang || "en"]),
    [["X", 1, false, "en"], ["Bolt", 4, false, "en"], ["Bolt", 1, true, "en"], ["Bolt", 1, false, "de"]]);
  assert.deepEqual(hits({ packs: [{ cards }] }, 2).map(c => [c.name, c.n]), [["X", 1], ["Bolt", 1]]);   // the foil Bolt (3 €) second
});
