// logic/pricehist.js + pages/pricechart.js – the price history per set (Oliver 16.12.2026: loaded only when the chart
// is opened, one set file): file names like the server, one request per set and day, Near Orbit only, quiet sentence
// without data, the chart like the desktop's PriceChart.qml.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as PH from "../logic/pricehist.js";
import { plotSvg, dayText, money } from "../pages/pricechart.js";

// the loader resolves the set file against the page's address (location.href, z23) – node has no page: give it one
globalThis.location ??= { href: "https://bentcorner.app/webapp/" };

const D = 20788;   // 2026-12-01
const FILE = { format: 1, game: "mtg", set: "neo", day: "2026-12-05", e: D + 4, cols: ["usd", "usd_foil"],
  p: { abc: { usd: [[D, 1.5], [D + 3, 2.0]], usd_foil: [[D + 2, 9.0]] }, one: { usd: [[D + 4, 3.0]] } } };

// ---------- names ----------
test("set file names: the same rule as the server (prices/webhist.py set_file)", () => {
  assert.equal(PH.setFile("NEO"), "neo");
  assert.equal(PH.setFile("sv3pt5"), "sv3pt5");
  assert.equal(PH.setFile("LOB-EN"), "lob-en");
  assert.equal(PH.setFile("a.b"), "x612e62");
  assert.equal(PH.setFile("ü"), "xc3bc");
  assert.equal(PH.setFile("-x"), "x2d78");
  assert.equal(PH.setFile("x".repeat(40)), "x" + "78".repeat(30));
  for (const c of ["neo", "a.b", "ü", "../etc", "", "x".repeat(40)]) assert.match(PH.setFile(c), /^[a-z0-9][a-z0-9_-]{0,60}$/);
  assert.equal(PH.urlOf("mtg", "NEO"), "/dl/web/mtg/hist/neo.json");
});

// ---------- the gate (Orbit, off switch, the hook for the sources switch) ----------
test("only from Near Orbit on, never for a switched-off game, the sources switch can say no", () => {
  assert.equal(PH.histAllowed({ priced: false, game: "mtg" }), false);
  assert.equal(PH.histAllowed({ priced: true, game: "mtg" }), true);
  assert.equal(PH.histAllowed({ priced: true, game: "mtg", gameOff: true }), false);
  assert.equal(PH.histAllowed({ priced: true, game: "lorcana" }), false);
  const drop = PH.addGate(g => g !== "pokemon");
  assert.equal(PH.histAllowed({ priced: true, game: "pokemon" }), false);
  assert.equal(PH.histAllowed({ priced: true, game: "mtg" }), true);
  drop();
  assert.equal(PH.histAllowed({ priced: true, game: "pokemon" }), true);
  const boom = PH.addGate(() => { throw new Error("x"); });
  assert.equal(PH.histAllowed({ priced: true, game: "mtg" }), false);   // a broken gate: rather nothing
  boom();
});

// ---------- reading ----------
test("changes -> one point a day up to the end, at most 90 days", () => {
  const pts = PH.expand([[D, 1.5], [D + 3, 2.0]], D + 4);
  assert.deepEqual(pts.map(p => p[1]), [1.5, 1.5, 1.5, 2.0, 2.0]);
  assert.equal(pts[0][0], D * 86400000 + 43200000);
  assert.equal(PH.expand([[D - 200, 1]], D).length, 90);
  assert.deepEqual(PH.expand(null, D), []);
});

test("a print's series; the face suffix of the card id is ignored", () => {
  const s = PH.seriesOf(FILE, "abc_0", "mtg");
  assert.equal(s.n.length, 5);
  assert.equal(s.f.length, 3);
  assert.equal(PH.seriesOf(FILE, "zzz_0", "mtg"), null);
  assert.equal(PH.drawable(s), true);
  assert.equal(PH.drawable(PH.seriesOf(FILE, "one_0", "mtg")), false);   // one day is no history
  // Yu-Gi-Oh!: the second line is the 1st Edition
  const y = PH.seriesOf({ ...FILE, game: "yugioh", p: { y: { usd: [[D, 1]], usd_1st: [[D, 4]] } } }, "y_0", "yugioh");
  assert.equal(y.f[0][1], 4);
});

test("lines: chosen finish bold, the other dimmed, cut to the range; the finish the card shows first", () => {
  const s = PH.seriesOf(FILE, "abc_0", "mtg");
  const L = PH.lines(s, { finish: "f", days: 1, names: { n: "TCGplayer", f: "TCGplayer Foil" } });
  assert.deepEqual(L.map(l => [l.key, l.dim, l.pts.length]), [["n", true, 2], ["f", false, 2]]);
  assert.equal(PH.pickFinish(s, true), "f");
  assert.equal(PH.pickFinish({ n: [], f: [[1, 1]] }, false), "f");
  assert.equal(PH.pickFinish({ n: [[1, 1]], f: [] }, true), "n");
});

// ---------- loading: one request per set and day ----------
function fakeCaches() {
  const stores = new Map();
  return {
    stores,
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const m = stores.get(name);
      return {
        async match(k) { const v = m.get(String(k.url || k)); return v ? v.clone() : undefined; },
        async put(k, r) { m.set(String(k.url || k), r); },
        async keys() { return [...m.keys()].map(url => ({ url })); },
        async delete(k) { return m.delete(String(k.url || k)); },
      };
    },
  };
}
function fakeFetch(answer) {
  const calls = [];
  const f = async (url, opts) => { calls.push([url, opts]); return answer(url); };
  f.calls = calls;
  return f;
}
const ok = body => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

test("first opening: one request; second: none (memory); next start same day: none (device)", async () => {
  const caches = fakeCaches(), fetch = fakeFetch(() => ok(FILE));
  const now = () => new Date(2026, 11, 16, 10);
  const L = PH.makeLoader({ fetch, caches, now });
  const a = await L.get("mtg", "NEO");
  assert.equal(a.state, "ok");
  assert.equal(fetch.calls.length, 1);
  assert.match(fetch.calls[0][0], /\/dl\/web\/mtg\/hist\/neo\.json$/);
  assert.equal(fetch.calls[0][1].cache, "no-cache");
  await L.get("mtg", "neo");
  assert.equal(fetch.calls.length, 1);
  const L2 = PH.makeLoader({ fetch, caches, now });   // the app started again
  assert.equal((await L2.get("mtg", "neo")).state, "ok");
  assert.equal(fetch.calls.length, 1);
  const L3 = PH.makeLoader({ fetch, caches, now: () => new Date(2026, 11, 17, 9) });   // the next day: once again
  await L3.get("mtg", "neo");
  assert.equal(fetch.calls.length, 2);
});

test("no file (404): quiet, not asked again this session; 410: gone; broken: error, may try again", async () => {
  const f404 = fakeFetch(() => new Response("", { status: 404 }));
  const L = PH.makeLoader({ fetch: f404, caches: null });
  assert.equal((await L.get("pokemon", "sv1")).state, "none");
  await L.get("pokemon", "sv1");
  assert.equal(f404.calls.length, 1);
  assert.equal((await PH.makeLoader({ fetch: fakeFetch(() => new Response("", { status: 410 })), caches: null }).get("mtg", "a")).state, "gone");
  const bad = fakeFetch(() => new Response("{not json", { status: 200 }));
  const L2 = PH.makeLoader({ fetch: bad, caches: null });
  assert.equal((await L2.get("mtg", "a")).state, "error");
  await new Promise(r => setTimeout(r, 0));
  await L2.get("mtg", "a");
  assert.equal(bad.calls.length, 2);
  const wrong = PH.makeLoader({ fetch: fakeFetch(() => ok({ ...FILE, game: "pokemon" })), caches: null });
  assert.equal((await wrong.get("mtg", "neo")).state, "error");   // a file of another game is not used
});

test("offline: yesterday's file from the device rather than nothing; old entries are cleaned up", async () => {
  const caches = fakeCaches();
  await PH.makeLoader({ fetch: fakeFetch(() => ok(FILE)), caches, now: () => new Date(2026, 11, 10) }).get("mtg", "old");
  await PH.makeLoader({ fetch: fakeFetch(() => ok(FILE)), caches, now: () => new Date(2026, 11, 15) }).get("mtg", "neo");
  const off = fakeFetch(() => { throw new TypeError("Failed to fetch"); });
  const r = await PH.makeLoader({ fetch: off, caches, now: () => new Date(2026, 11, 16) }).get("mtg", "neo");
  assert.equal(r.state, "ok");
  assert.equal(r.stale, true);
  const keys = [...caches.stores.get(PH.CACHE).keys()];
  assert.equal(keys.some(k => k.endsWith("/old.json")), false);   // 10.12. is older than two days on the 15th
  assert.equal((await PH.makeLoader({ fetch: off, caches: null }).get("mtg", "x")).state, "error");
});

// ---------- the chart ----------
test("the chart: dates like the desktop, US$ on the axis, lines dashed, foil gold class, touch label", () => {
  assert.equal(dayText(Date.UTC(2026, 11, 15, 12), true), "15.12.26");
  assert.equal(dayText(Date.UTC(2026, 11, 15, 12), false), "15 Dec 26");
  assert.equal(dayText(Date.UTC(2026, 11, 15, 12), false, true), "15 Dec 2026");
  assert.equal(money(1.5, true), "1,50 $");
  assert.equal(money(1.5, false), "$1.50");
  const s = PH.seriesOf(FILE, "abc_0", "mtg");
  const L = PH.lines(s, { finish: "n", days: 90, names: { n: "TCGplayer", f: "TCGplayer Foil" } });
  const svg = plotSvg(L, 320, { de: true });
  assert.equal((svg.match(/class="ph-line/g) || []).length, 2);
  assert.match(svg, /ph-line foil dim/);
  assert.match(svg, /1\.12\.26|01\.12\.26/);
  assert.match(svg, /\d,\d\d \$/);
  assert.doesNotMatch(svg, /€/);
  const touched = plotSvg(L, 320, { de: false, hx: 200 });
  assert.match(touched, /class="ph-label">[^<]*TCGplayer \$\d/);
  assert.match(plotSvg([], 320, { empty: "No history for this finish" }), /No history for this finish/);
});

test("the card page fetches only inside the Prices fold, behind the gate", () => {
  const src = fs.readFileSync(new URL("../pages/card.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const at = src.indexOf("Chart.fill(");
  assert.ok(at > 0);
  const before = src.slice(src.lastIndexOf("wireFolds(root", at), at);
  assert.match(before, /if \(key === "prices"\)/);
  assert.match(src.slice(at, at + 600), /allowed: histAllowed\(\{ priced, game: g, gameOff: gameOff\(g\) \}\)/);
  const sw = fs.readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(sw, /if \(HIST\.test\(url\.pathname\)\) return null;/, "left to the page's own cache (z14: route() returns null)");
});
