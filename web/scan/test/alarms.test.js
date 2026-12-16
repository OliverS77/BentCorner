// Price alerts on the web (logic/alarms.js = the desktop's collection/alarms.py; web-preisalarme 16.12.2026): setting,
// changing, deleting, the price that counts, checking once (hits reported once), the editor's defaults, and that they
// travel with the sync like on the PC (settings price_alarms / list_alarms -> kinds alarms / listalarms, "hit", "last",
// "base" stay on the device).
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import * as A from "../logic/alarms.js";
import * as S from "../logic/sync.js";
import * as L from "../logic/synclog.js";
import { explode } from "../logic/syncops.js";
import { newSeed } from "../logic/identity.js";
import * as Ax from "../logic/aside.js";

// the card data: Sol Ring in three prints, a foil-only promo, a token
const ROWS = [
  { id: "s1", name: "Sol Ring", set: "c21", number: "263", set_name: "Commander 2021", layout: "normal", finishes: "nonfoil", eur: 1.2, eur_foil: null },
  { id: "s2", name: "Sol Ring", set: "cmm", number: "410", set_name: "Commander Masters", layout: "normal", finishes: "nonfoil,foil", eur: 0.9, eur_foil: 4.5 },
  { id: "s3", name: "Sol Ring", set: "pf", number: "1", set_name: "Promo", layout: "normal", finishes: "foil", eur: null, eur_foil: 3.0 },
  { id: "t1", name: "Sol Ring", set: "tok", number: "9", set_name: "Tokens", layout: "token", finishes: "nonfoil", eur: 0.1, eur_foil: null },
  { id: "b1", name: "Lightning Bolt", set: "m10", number: "146", set_name: "Magic 2010", layout: "normal", finishes: "nonfoil,foil", eur: 2.0, eur_foil: 9.0 },
];
const source = rows => ({
  prints: n => rows.filter(r => r.name.toLowerCase() === String(n).toLowerCase()),
  row: id => rows.find(r => r.id === id) || null,
  print: (s, n) => rows.find(r => r.set === String(s).toLowerCase() && String(r.number) === String(n)) || null,
});
const P = source(ROWS);
const T = { al_below: "below {v}", al_above: "above {v}", al_drop: "drops by {n} %", al_rise: "rises by {n} %", al_avg7: "Ø 7 days", al_avg30: "Ø 30 days" };
const t = (k, vars = {}) => Object.entries(vars).reduce((s, [a, b]) => s.replaceAll(`{${a}}`, b), T[k] ?? k);
const eur = v => `${v.toFixed(2).replace(".", ",")} €`;

test("put / find: one alert per card and game; other games' alerts stay; both limits off = gone", () => {
  let v = [{ kind: "wish", name: "Sol Ring", below: 1, above: null, game: "lorcana" }];
  v = A.put(v, "mtg", { kind: "wish", name: "Sol Ring" }, 0.8, null);
  assert.equal(A.alarmsOf(v, "mtg").length, 1);
  assert.equal(A.find(v, "mtg", "wish", "Sol Ring").below, 0.8);
  assert.equal(A.find(v, "mtg", "wish", "Sol Ring").hit, false);
  v = A.put(v, "mtg", { kind: "wish", name: "Sol Ring", psid: "s1" }, null, 5);   // changed: replaced, not doubled
  assert.equal(A.alarmsOf(v, "mtg").length, 1);
  assert.equal(A.find(v, "mtg", "wish", "Sol Ring").above, 5);
  v = A.put(v, "mtg", { kind: "trade", name: "Sol Ring", sid: "s2", foil: true, set: "CMM" }, null, 6);
  assert.ok(A.find(v, "mtg", "trade", null, "s2", true));
  assert.equal(A.find(v, "mtg", "trade", null, "s2", false), null, "a foil copy is not the normal one");
  v = A.put(v, "mtg", { kind: "wish", name: "Sol Ring" }, null, null);
  assert.equal(A.find(v, "mtg", "wish", "Sol Ring"), null);
  assert.equal(A.alarmsOf(v, "lorcana").length, 1, "the other game's alert stayed");
  assert.deepEqual(A.allAlarms([{ name: "Old" }]).map(a => a.kind), ["wish"], "older alerts without a kind: a wish");
});

test("the price that counts: cheapest print by finish (no tokens), an exact print, your copy; only Cardmarket's day € is checked", () => {
  const p = (a) => A.prices([["x", a]], P).get("x");
  assert.deepEqual(p({ kind: "wish", name: "Sol Ring" }), [0.9, "s2"], "normal, else foil: the cheapest normal one");
  assert.deepEqual(p({ kind: "wish", name: "Sol Ring", finish: "f" }), [3.0, "s3"], "foil only");
  assert.deepEqual(p({ kind: "wish", name: "Sol Ring", finish: "n" }), [0.9, "s2"]);
  assert.deepEqual(p({ kind: "wish", name: "Sol Ring", psid: "s1" }), [1.2, "s1"], "one exact printing");
  assert.deepEqual(p({ kind: "wish", name: "Sol Ring", psid: "s3" }), [3.0, "s3"], "an exact foil-only print: its foil price (any = normal, else foil)");
  assert.deepEqual(p({ kind: "trade", name: "Lightning Bolt", sid: "b1", foil: true }), [9.0, "b1"], "your foil copy");
  assert.deepEqual(p({ kind: "trade", name: "Lightning Bolt", sid: "b1", foil: false }), [2.0, "b1"]);
  assert.deepEqual(p({ kind: "wish", name: "Sol Ring", src: "tcg" }), [null, "s1"], "TCGplayer (set on the PC): not checked here");
  assert.deepEqual(p({ kind: "wish", name: "Sol Ring", basis: "avg7" }), [null, "s1"], "an average: not checked here");
  assert.deepEqual(p({ kind: "wish", name: "Nope" }), [null, null]);
});

test("texts: the rule and the choices (the desktop's words)", () => {
  assert.equal(A.textOf({ below: 2, above: 10 }, t, eur), "below 2,00 € · above 10,00 €");
  assert.equal(A.textOf({ below: null, above: 10 }, t, eur), "above 10,00 €");
  assert.equal(A.listRule({ drop: 20, rise: 25 }, t), "drops by 20 % · rises by 25 %");
  assert.equal(A.optsText(A.optsOf({ kind: "wish" }), t), "", "the defaults: nothing");
  assert.equal(A.optsText(A.optsOf({ kind: "wish", src: "both", basis: "avg7", finish: "f" }), t), "Cardmarket + TCGplayer · Ø 7 days · Foil");
});

test("check: reported once when the limit is crossed, again only after it was back; only the open game", () => {
  let cards = [{ kind: "wish", name: "Sol Ring", below: 1.0, above: null, hit: false, game: "mtg" },
               { kind: "wish", name: "Sol Ring", below: 5, above: null, hit: false, game: "lorcana" }];
  let r = A.check(cards, [], "mtg", P);
  assert.equal(r.hits.length, 1);
  assert.equal(r.changed, true);
  assert.equal(r.cards[0].hit, true); assert.equal(r.cards[0].last, 0.9);
  assert.equal(r.cards[1].hit, false, "another game: its prices are not here");
  r = A.check(r.cards, [], "mtg", P);
  assert.equal(r.hits.length, 0, "not again");
  assert.equal(r.changed, false);
  const dear = source(ROWS.map(x => (x.id === "s2" ? { ...x, eur: 1.5 } : x)));
  r = A.check(r.cards, [], "mtg", dear);
  assert.equal(r.cards[0].hit, false, "back above the limit");
  r = A.check(r.cards, [], "mtg", P);
  assert.equal(r.hits.length, 1, "crossed again: reported again");
  cards = [{ kind: "wish", name: "Sol Ring", below: 1, src: "tcg", hit: false, game: "mtg" }];
  assert.equal(A.check(cards, [], "mtg", P).hits.length, 0, "an alert the web can't check stays as it is");
});

test("list alerts: starting prices when made, new cards from the first check, each card reports once", () => {
  const entries = [{ name: "Sol Ring", set: null, number: null }, { name: "Lightning Bolt", set: "m10", number: "146" }];
  const base = A.listPrices("wish", entries, [], {}, P);
  assert.deepEqual(base, { "Sol Ring": 0.9, "Lightning Bolt (M10 #146)": 2.0 });
  let lists = A.putList([], "mtg", "wish", "main", 20, null, { "Sol Ring": 0.9 });
  assert.deepEqual(lists[0].base, { "Sol Ring": 0.9 }); assert.deepEqual(lists[0].hit, {});
  const listOf = () => ({ entries, items: [] });
  let r = A.check([], lists, "mtg", P, listOf);
  assert.deepEqual(r.lists[0].base, { "Sol Ring": 0.9, "Lightning Bolt (M10 #146)": 2.0 }, "the new card got its price");
  assert.equal(r.hits.length, 0);
  const cheap = source(ROWS.map(x => (x.id === "b1" ? { ...x, eur: 1.5 } : x)));   // -25 %
  r = A.check([], r.lists, "mtg", cheap, listOf);
  assert.deepEqual(r.hits.map(h => h.card), ["Lightning Bolt (M10 #146)"]);
  r = A.check([], r.lists, "mtg", cheap, listOf);
  assert.equal(r.hits.length, 0, "once");
  assert.equal(A.hitsOf([], r.lists, "mtg"), 1);
  assert.equal(A.check([], r.lists, "mtg", cheap, () => null).changed, false, "the list is gone: nothing checked");
  // a trade list: exactly your copy, entries without one of your copies are skipped
  const items = [{ uid: "u1", id: "b1_0", name: "Lightning Bolt", set: "m10", foil: true }];
  assert.deepEqual(A.listPrices("have", [{ name: "Lightning Bolt", set: "m10", foil: true, uid: "u1" }, { name: "X", uid: null }], items, {}, P),
                   { "Lightning Bolt (M10 · Foil)": 9.0 });
});

test("the editor: defaults of a new alert (wish cheaper, trade card dearer, lists 20 % / 25 %) and saving", () => {
  const wk = A.cardKey({ kind: "wish", name: "Sol Ring" });
  let f = A.form([], [], "mtg", wk, P);
  assert.equal(f.exists, false); assert.equal(f.mode, "cheapest"); assert.equal(f.now, 0.9); assert.equal(f.sid, "s2");
  assert.deepEqual([f.a.on, f.a.value, f.b.on, f.b.value], [true, 0.72, false, 1.13]);
  f = A.form([], [], "mtg", wk, P, { psid: "s1" });
  assert.equal(f.mode, "print"); assert.equal(f.now, 1.2);
  const tk = A.cardKey({ kind: "trade", name: "Lightning Bolt", sid: "b1", foil: false, set: "M10" });
  f = A.form([], [], "mtg", tk, P);
  assert.deepEqual([f.a.on, f.b.on, f.b.value], [false, true, 2.5]);
  const lw = A.form([], [], "mtg", "list:wish:main", P), lh = A.form([], [], "mtg", "list:have:trade", P);
  assert.deepEqual([lw.a.on, lw.a.value, lw.b.on], [true, 20, false]);
  assert.deepEqual([lh.a.on, lh.b.on, lh.b.value], [false, true, 25]);
  // save: the wish with an exact print and foil; the trade card never keeps psid / finish
  let { cards } = A.saveForm([], [], "mtg", wk, true, 0.5, false, 0, { psid: "s2", finish: "f" });
  assert.deepEqual(A.find(cards, "mtg", "wish", "Sol Ring"), { kind: "wish", name: "Sol Ring", psid: "s2", finish: "f", below: 0.5, above: null, hit: false, game: "mtg" });
  ({ cards } = A.saveForm(cards, [], "mtg", wk, true, 0.5, false, 0, { psid: null }));
  assert.equal(A.find(cards, "mtg", "wish", "Sol Ring").psid, undefined, "back to the cheapest printing");
  assert.equal(A.find(cards, "mtg", "wish", "Sol Ring").finish, "f", "the finish kept");
  ({ cards } = A.saveForm(cards, [], "mtg", tk, false, 0, true, 3, { psid: "x", finish: "f" }));
  const tr = A.find(cards, "mtg", "trade", null, "b1", false);
  assert.equal(tr.above, 3); assert.equal(tr.psid, undefined); assert.equal(tr.finish, undefined);
  assert.equal(A.form(cards, [], "mtg", tk, P).exists, true);
  ({ cards } = A.remove(cards, [], "mtg", tk));
  assert.equal(A.find(cards, "mtg", "trade", null, "b1", false), null);
  const { lists } = A.saveForm([], [], "mtg", "list:wish:main", true, 30, true, 40, {}, () => ({ "Sol Ring": 0.9, X: null }));
  assert.deepEqual(lists, [{ lkind: "wish", lid: "main", drop: 30, rise: 40, base: { "Sol Ring": 0.9 }, hit: {}, game: "mtg" }]);
  assert.deepEqual(A.saveForm([], lists, "mtg", "list:wish:main", false, 0, false, 0).lists, []);
});

test("card keys: the desktop's card_key (sorted JSON) and back", () => {
  assert.equal(A.cardKey({ kind: "trade", name: "B", sid: "b1", foil: true, set: "M10" }), 'card:{"foil":true,"kind":"trade","name":"B","set":"M10","sid":"b1"}');
  assert.deepEqual(A.targetOf(A.cardKey({ name: "Sol Ring" })), { kind: "wish", name: "Sol Ring" });
  assert.equal(A.targetOf("list:wish:main"), null);
  assert.deepEqual(A.printsByPrice("Sol Ring", P).map(r => r.id), ["s2", "s1", "s3"], "cheapest first, no token");
});

// ---------- the sync: like the PC's settings.json ----------
test("the web's stored alerts explode as the PC's (limits in cents; hit, last, base stay on the device)", () => {
  const cards = [{ kind: "wish", name: "Sol Ring", psid: "s2", finish: "f", below: 0.5, above: null, hit: true, last: 0.4, game: "mtg" }];
  assert.deepEqual(explode("alarms", cards), { "mtg|wish|Sol Ring|||0|s2": { below: 50, finish: "f" } });
  const lists = [{ lkind: "wish", lid: "main", drop: 20, rise: null, base: { a: 1 }, hit: { a: true }, game: "mtg" }];
  assert.deepEqual(explode("listalarms", lists), { "mtg|wish|main": { drop: 2000 } });
  assert.equal(L.watches("*", "settings", "price_alarms"), true);
  assert.equal(L.watches("*", "settings", "list_alarms"), true);
  assert.equal(L.watches("*", "settings", "alarm_checked"), false, "this device's checking day stays here");
  assert.equal(L.watches("*", "settings", "alarm_sort"), false);
  assert.deepEqual(S.WEB_KEEPS_NOT, ["inbox"]);
  assert.equal(Ax.kindOf("*", "settings", "price_alarms"), "price_alarms");
  assert.equal(Ax.restorable()("*", "settings", "list_alarms"), true, "set aside and back like the PC");
});

function vault() {
  let version = 0, items = [];
  return {
    async get(seed, since) { return { version, items: since < version ? items.filter(i => i.seq > since) : [] }; },
    async put(seed, kind, base, data) {
      if (base !== version) throw Object.assign(new Error("409"), { kind: "conflict", body: { version } });
      version += 1; if (kind === "snap") items = [];
      items.push({ seq: version, kind, data }); return { ok: true, version };
    },
  };
}
function webDevice(dev, t0) {
  const games = new Map();
  let t = t0;
  const storeOf = g => {
    if (!games.has(g)) {
      const colls = new Map(), of = c => colls.get(c) || colls.set(c, new Map()).get(c), copy = o => JSON.parse(JSON.stringify(o));
      games.set(g, {
        async get(c, id) { const o = of(c).get(String(id)); return o ? copy(o) : null; },
        async all(c) { return [...of(c).values()].map(copy); },
        async put(c, o) { of(c).set(String(o.id), copy(o)); },
        async del(c, id) { of(c).delete(String(id)); },
      });
    }
    return games.get(g);
  };
  const G = storeOf("*");
  const write = async (id, v) => {
    const old = await G.get("settings", id), doc = { id, v };
    await G.put("settings", doc);
    const r = L.recordWrite(dev, await G.get("settings", "sync_clock"), "*", "settings", [[id, old, doc]], () => t++);
    if (!r) return 0;
    for (const d of r.put) await G.put("sync_ops", d);
    await G.put("settings", r.clock);
    return r.put.length;
  };
  return { G, storeOf, write };
}

test("an alert made on one web device arrives on the other; its own „hit“ and „base“ are not sent and stay", async () => {
  const seed = await newSeed(), net = vault();
  const A1 = webDevice("aaaa", 1_793_600_000_000), B = webDevice("bbbb", 1_793_600_100_000);
  assert.ok(await A1.write("price_alarms", [{ kind: "wish", name: "Sol Ring", below: 0.8, above: null, hit: false, game: "mtg" }]) > 0);
  assert.ok(await A1.write("list_alarms", [{ lkind: "wish", lid: "main", drop: 20, rise: null, base: { "Sol Ring": 0.9 }, hit: {}, game: "mtg" }]) > 0);
  assert.equal(await A1.write("price_alarms", [{ kind: "wish", name: "Sol Ring", below: 0.8, above: null, hit: true, last: 0.7, game: "mtg" }]), 0,
               "only the checked state changed: nothing travels");
  await S.exchange({ G: A1.G, net, seed, dev: "aaaa" });
  await B.G.put("settings", { id: "list_alarms", v: [{ lkind: "wish", lid: "main", drop: 10, rise: null, base: { "Sol Ring": 1.1 }, hit: { "Sol Ring": true }, game: "mtg" }] });
  await S.exchange({ G: B.G, net, seed, dev: "bbbb", storeOf: B.storeOf });
  const c = (await B.G.get("settings", "price_alarms")).v;
  assert.deepEqual(c.map(a => [a.kind, a.name, a.below, a.game]), [["wish", "Sol Ring", 0.8, "mtg"]]);
  const l = (await B.G.get("settings", "list_alarms")).v;
  assert.equal(l[0].drop, 20, "the newer limit came");
  assert.deepEqual(l[0].base, { "Sol Ring": 1.1 }, "B's own starting prices stayed");
  assert.deepEqual(l[0].hit, { "Sol Ring": true });
});

test("the PC's alerts a phone's sync already held before this update: written into its page once, then only on changes", async () => {
  const seed = await newSeed(), net = vault();
  const PC = webDevice("pcpc", 1_793_600_000_000), PH = webDevice("phph", 1_793_600_100_000);
  await PC.write("price_alarms", [{ kind: "trade", name: "Bolt", sid: "b1", set: "M10", foil: false, below: null, above: 3, hit: false, game: "mtg" }]);
  await S.exchange({ G: PC.G, net, seed, dev: "pcpc" });
  await S.exchange({ G: PH.G, net, seed, dev: "phph" });   // before the update: the State holds it, no page written
  assert.equal(await PH.G.get("settings", "price_alarms"), null);
  const r = await S.exchange({ G: PH.G, net, seed, dev: "phph", storeOf: PH.storeOf });   // the first exchange after it
  assert.ok(r.changed.includes("*/alarms"));
  assert.deepEqual((await PH.G.get("settings", "price_alarms")).v.map(a => [a.kind, a.name, a.sid, a.above]), [["trade", "Bolt", "b1", 3]]);
  assert.equal((await PH.G.get("settings", S.ALARMS_IN)).v, true);
  assert.equal(L.watches("*", "settings", S.ALARMS_IN), false, "the mark stays on the device");
  const again = await S.exchange({ G: PH.G, net, seed, dev: "phph", storeOf: PH.storeOf });
  assert.ok(!again.changed.includes("*/alarms"), "only once");
});
