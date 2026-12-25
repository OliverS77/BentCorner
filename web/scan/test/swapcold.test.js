// The friend's "Trade" tab after a reload right on #/orbit (25.12.2026): the card data and the day's prices come after
// the page. Until then no sum is made up („–“ like any missing price, no balance, a ticket without prices); once they are
// there the same trade is counted again – what is checked, the money and the open side stay.
//     node --test --test-force-exit web/scan/test/swapcold.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { memStore } from "./fakes.js";
import { Cards } from "../cards.js";
import * as S from "../logic/tradeswap.js";
import { Trade } from "../logic/trade.js";
import * as F from "../logic/friends.js";
import * as ticket from "../logic/ticket.js";

const inks = [];   // what was written on the ticket's canvas
const g2d = new Proxy({}, { get: (o, k) => k in o ? o[k] : k === "measureText" ? () => ({ width: 10 }) : k === "fillText" ? s => { inks.push(String(s)); } : () => {},
                            set: (o, k, v) => { o[k] = v; return true; } });
globalThis.window ??= globalThis;
globalThis.document ??= { documentElement: { lang: "en", classList: { contains: () => false } }, body: { append() {} }, getElementById: () => null,
  querySelector: () => null, querySelectorAll: () => [], addEventListener() {},
  createElement: () => ({ style: {}, getContext: () => g2d, toBlob: f => f(new Blob([PNG])), click() {}, remove() {} }) };
globalThis.localStorage ??= { getItem: () => "en", setItem() {}, removeItem() {} };
globalThis.location ??= { hash: "", search: "" };
globalThis.addEventListener ??= () => {};
globalThis.matchMedia ??= () => ({ matches: false });
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

const SW = await import("../pages/trade-swap.js"), BK = await import("../pages/trade-book.js"), TK = await import("../pages/trade-ticket.js");
const I = await import("../i18n.js");
I.addTexts((await import("../i18n/trade.js")).default); I.setLang("en");

const NAMES = ["Bolt", "Ring", "Elf"], col = f => NAMES.map(f), P3 = v => [v, v, v];
const pack = { format: 1, game: "mtg", formats: [], sets: { abc: ["Abc", "2020-01-01"] }, img: {},
  prints: { id: ["p1", "p2", "p3"], o: [0, 1, 2], set_code: P3("abc"), number: ["1", "2", "3"], lang: P3("en"), booster: P3(1), released: P3("2020-01-01"),
            rarity: P3("common"), finishes: P3("nonfoil,foil"), promo_types: P3(""), frame_effects: P3(""), border_color: P3("black"), full_art: P3(0), img: P3("") },
  oracle: { name: NAMES, faces: col(() => null), type_line: col(() => ""), oracle_text: col(() => ""), mana_cost: col(() => ""), cmc: col(() => 0), colors: col(() => ""),
            color_identity: col(() => ""), keywords: col(() => ""), power: col(() => null), toughness: col(() => null), loyalty: col(() => null), layout: col(() => "normal"),
            legalities: col(() => null), edhrec_rank: col(() => null), reserved: col(() => 0), game_changer: col(() => 0) } };
const EUR = { p1_0: 2, p2_0: 5, p3_0: 1 };   // the day's prices

// the page with everything still missing; pack() / prices() let them come, fail() lets the card data fail
async function cold() {
  const st = memStore(), g = memStore(), n = { asked: 0 };
  let data = null, day = null, done, bad;
  const gate = new Promise((ok, no) => { done = ok; bad = no; });
  gate.catch(() => {});
  st.global = g;
  const del = st.del;   // the real store keys "items" by uid
  st.del = async (c, k) => { for (const o of await st.all(c)) if (o.uid === k) await del(c, o.id); await del(c, k); };
  for (const x of [st, g]) x.putMany = async (c, list) => { for (const o of list) await x.put(c, o); };
  await g.put("settings", { id: "orbit", level: "full" });
  await g.put(F.COLL, { id: "profile", v: { id: "k".repeat(32), name: "Kim", back: null } });
  await st.put("lists", { id: "lists", wish: [{ id: "main", name: "W" }], have: [{ id: "trade", name: "T" }], custom: [] });
  await st.put("lists", { id: "wishlist", items: [{ name: "Bolt", count: 1, list: "main" }, { name: "Ring", count: 1, list: "main" }] });
  await st.put("items", { id: "p3_0", uid: "u3", name: "Elf", set: "abc", number: "3", lang: "en", foil: false, count: 1, trade: 1 });
  const ctx = { store: st, game: { key: "mtg", name: "Magic" }, ui: { thumb() {}, toast: s => { n.toast = s; } },
    cards: { get ready() { n.asked++; return gate; }, raw: () => data, image: c => "img-" + c.id,
             get: id => { const c = data?.get(id); if (c && day) { c.eur = EUR[id]; c.eur_foil = null; } return c || null; } },
    prices: { get day() { return day; }, est: () => false } };
  SW.initSwap(ctx); BK.initBook(ctx); TK.initTicket(ctx); SW.resetSwap();
  const d = { id: "m".repeat(32), name: "Mika", cards: [["abc", "1", "en", 0, 1, "Bolt"], ["abc", "2", "en", 0, 1, "Ring"]], wants: [["Elf", 1, "", ""]] };
  const html = async () => { const items = await st.all("items"); return SW.swapHtml(d, await Trade.load(st, { items }), items); };
  let redraws = 0;
  // a tap on the elements the page looks for ([data-sw="0"], .tr-money …) without a DOM
  const wire = () => {
    const on = new Map(), el = (key, dataset = {}) => ({ dataset, addEventListener: (ev, f) => on.set(key + ":" + ev, f) });
    SW.wireSwap({ querySelectorAll: q => q === "[data-sw]" ? [0, 1].map(i => el("sw" + i, { sw: i })) : q === "[data-side]" ? ["get", "give"].map(k => el(k, { side: k })) : [],
                  querySelector: q => el(q) }, () => { redraws++; }, async () => d);
    return (key, e) => on.get(key)(e);
  };
  return { ctx, st, n, d, html, wire, get redraws() { return redraws; }, tick: () => new Promise(r => setTimeout(r, 5)),
           pack() { data = new Cards("mtg", pack); done(); }, fail() { bad(new Error("offline")); }, prices() { day = "2026-12-25"; data.cache.clear(); } };
}
const bar = h => h.slice(h.indexOf('class="tr-sum"')).replace(/<[^>]+>/g, "");
const card = (h, name) => h.split("<button").find(x => x.includes(`<b>${name}</b>`));

test("balance: without the day's prices no sum and no balance; an empty side is really 0", () => {
  const r = (price, checked = true) => ({ name: "A", count: 1, price, checked });
  assert.deepEqual(S.balance([r(null)], [], 0, true, false), { kind: "eur", gs: null, vs: 0, money: 0, diff: null, bal: null });
  assert.deepEqual(S.balance([r(null, false)], [], 0, true, false), { kind: "eur", gs: 0, vs: 0, money: 0, diff: 0, bal: "even" });
  assert.equal(S.balance([r(null), r(3)], [], 0, true, true).gs, 3, "prices there: a card without one counts 0, as before");
});
// z51: the day's prices are there, but no card of a side has one
test("balance: a side where no card has a price has no sum („–“), never 0,00 €", () => {
  const r = (price, checked = true) => ({ name: "A", count: 2, price, checked });
  assert.deepEqual(S.balance([r(null), r(null)], [r(3)], 0), { kind: "eur", gs: null, vs: 6, money: 0, diff: null, bal: null });
  assert.equal(S.balance([r(null), r(3, false)], [r(3)], 0).gs, null, "an unticked card's price doesn't count");
  assert.equal(S.balance([r(0)], [], 0).gs, 0, "a real price of 0 stays 0");
});

test("cold: „–“ instead of €0.00, the card data is asked for once; then counted again, ticks and side stay", async () => {
  const c = await cold();
  let h = await c.html(), tap = c.wire();
  assert.doesNotMatch(bar(h), /0[.,]00/, bar(h));
  assert.match(bar(h), /You get – · You give – · only checked cards/);
  assert.match(bar(h), /Estimated value: – \(/);
  assert.equal(c.n.asked, 1, "the page asks for the card data itself");
  tap("sw0:click");   // Bolt out
  h = await c.html(); c.wire();
  assert.match(card(h, "Bolt"), /aria-pressed="false"/);
  assert.equal(c.n.asked, 1, "not again with every drawing");
  const before = c.redraws;
  c.pack(); await c.tick();
  assert.equal(c.redraws, before + 1, "the card data is there: drawn again");
  assert.doesNotMatch(bar(await c.html()), /0[.,]00/, "the cards alone are no prices");
  c.prices();
  h = await c.html();
  assert.match(card(h, "Bolt"), /aria-pressed="false".*€2\.00/s);
  assert.match(card(h, "Ring"), /aria-pressed="true".*img-p2_0.*€5\.00/s);
  assert.ok(h.indexOf("<b>Ring</b>") < h.indexOf("<b>Bolt</b>"), "by price, as always");
  assert.match(bar(h), /You get €5\.00 · You give €1\.00 · you get €4\.00 more/);
  assert.match(bar(h), /Estimated value: €5\.00 \(guide value from Cardmarket/);
});

test("a tap between counting again and drawing hits the card that was drawn there", async () => {
  const c = await cold();
  await c.html();
  const tap = c.wire();          // drawn: Bolt, Ring
  c.pack(); c.prices();
  await c.html();                // sorted: Ring, Bolt – not on the screen yet
  tap("sw0:click");
  assert.match(card(await c.html(), "Bolt"), /aria-pressed="false"/);
});

test("an amount being typed stays in the field when the prices come", async () => {
  const c = await cold();
  await c.html();
  let tap = c.wire();
  tap('[data-sw-act="cash"]:click');
  await c.html(); tap = c.wire();
  tap(".tr-money:input", { target: { value: "2.5" } });
  c.pack(); c.prices();
  assert.match(await c.html(), /tr-money"[^>]*value="2\.5"/);
});

test("the card data can't be loaded: „–“ stays, no loop", async () => {
  const c = await cold();
  await c.html(); c.wire();
  c.fail(); await c.tick();
  assert.equal(c.redraws, 0);
  assert.match(bar(await c.html()), /You get –/); c.wire();
  assert.equal(c.n.asked, 1);
});

test("the ticket: no totals without the day's prices, with them as always", async () => {
  const c = await cold();
  const tk = ticket.create(["k".repeat(32), "Kim"], ["m".repeat(32), "Mika"], [], [["abc", "2", "en", 0, 1, "Ring"]], { game: "mtg" });
  const share = async price => { inks.length = 0;
    await TK.shareTicket(await tk, ["Kim", null], ["Mika", null], [{ name: "Ring", set: "ABC", number: "2", count: 1, price, lang: "en", foil: false }], []); return inks.join("|"); };
  const cut = await share(null);
  assert.match(cut, /Ring/);
  assert.doesNotMatch(cut, /€|TOTAL|BALANCE|Prices:/i);
  c.pack(); c.prices();
  assert.match(await share(5), /5,00 €.*TOTAL|TOTAL.*5,00 €/i);
});

test("„Book directly“: the dialog's sums are „–“ until the prices are there", async () => {
  const c = await cold();
  const t = await ticket.create(["k".repeat(32), "Kim"], ["m".repeat(32), "Mika"], [["abc", "3", "en", 0, 1, "Elf"]], [["abc", "2", "en", 0, 1, "Ring"]], { kind: "f", game: "mtg" });
  const ask = { t, prefer: null, have: true, wish: true };
  const cut = await BK.bookingHtml(ask);
  assert.match(cut, /You get \(–\)/); assert.doesNotMatch(cut, /0[.,]00/);
  c.pack(); c.prices();
  const h = await BK.bookingHtml(ask);
  assert.match(h, /€5\.00/); assert.match(h, /€1\.00/);
});

// „Book trade“ in the dialog, tapped `taps` times at once -> what done() got
async function bookIt(c, taps = 1) {
  const t = await ticket.create(["k".repeat(32), "Kim"], ["m".repeat(32), "Mika"], [["abc", "3", "en", 0, 1, "Elf"]], [["abc", "2", "en", 0, 1, "Ring"]], { kind: "f", game: "mtg" });
  const out = [], on = {};
  BK.wireBooking({ querySelectorAll: () => [], querySelector: q => ({ addEventListener: (ev, f) => { on[q] = f; } }) },
                 { t, prefer: null, have: true, wish: true }, () => {}, b => out.push(b));
  const all = Array.from({ length: taps }, () => on['[data-bk-act="ok"]']());
  return { out, done: Promise.all(all) };
}
const names = async c => (await c.st.all("items")).map(x => x.name).sort();

test("booking before the card data is there waits for it: the received card arrives, two taps book once", async () => {
  const c = await cold();
  const b = await bookIt(c, 2);
  await c.tick();
  assert.deepEqual(await names(c), ["Elf"], "nothing booked yet");
  c.pack(); await b.done;
  assert.equal(b.out.length, 1);
  assert.deepEqual(b.out[0].missing, []);
  assert.deepEqual(await names(c), ["Ring"]);
});

test("booking when the card data can't be loaded: nothing leaves the library, the dialog stays", async () => {
  const c = await cold();
  const b = await bookIt(c);
  c.fail(); await b.done;
  assert.deepEqual(b.out, []);
  assert.deepEqual(await names(c), ["Elf"]);
  assert.match(c.n.toast, /Loading failed/);
});
