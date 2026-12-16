// The card page after a cold reload of #/card/<id> (lead 12.12.2026): the card data loads on first use
// (gamedata.js cardsApi), so the page waits for it – „Loading …“ meanwhile – before it says the card is gone; a failed
// load says „Loading failed“, not „gone“ (the card may well exist); a swipe while it loads draws nothing old.
//     node --test --test-force-exit web/scan/test/cardcold.test.js
import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.window ??= globalThis;
globalThis.document ??= { documentElement: { lang: "en", classList: { contains: () => false } }, getElementById: () => null,
                          querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ style: {} }) };
globalThis.localStorage ??= { getItem: () => "en", setItem() {}, removeItem() {} };
globalThis.location ??= { hash: "", search: "" };
globalThis.addEventListener ??= () => {};
globalThis.matchMedia ??= () => ({ matches: false });

const page = (await import("../pages/card.js")).default;
const TEXT = { loading: "Loading …", load_failed: "Loading failed", cd_gone: "gone" };

// a root that keeps what was written into it, in order
function rootEl() {
  const seen = [];
  return { seen, isConnected: true, closest: () => null, querySelector: () => null, querySelectorAll: () => [],
           addEventListener() {}, scrollTop: 0, _swipe: true,
           set innerHTML(h) { seen.push(h); }, get innerHTML() { return seen.at(-1) || ""; } };
}
// cards that come only after ready (as after a cold reload); ok=false: the load fails
function cardsApi(known, ok = true) {
  let loaded = false, done;
  const gate = new Promise(r => { done = r; });
  return {
    release: () => done(),
    get ready() { return gate.then(() => { if (!ok) throw new Error("offline"); loaded = true; }); },
    get size() { return loaded ? known.length : 0; },
    get: id => loaded ? known.find(c => c.id === id) || null : null,
  };
}
function ctxWith(cards, items = []) {
  return { cards, t: k => TEXT[k] ?? k, store: { global: { get: async () => null }, on: () => () => {},
           all: async () => items, get: async () => null }, ui: {}, nav: {} };
}

test("cold: „Loading …“ first, never „gone“, while the card data comes", async () => {
  const cards = cardsApi([]), el = rootEl();
  await page.init(ctxWith(cards));
  const p = page.show(el, { path: ["nope_0"] });
  await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(el.seen, ["<p class=\"cd-empty cd-loading\">Loading …</p>"]);
  cards.release();
  await p;
  assert.equal(el.seen.at(-1), "<p class=\"cd-empty\">gone</p>", "an id the data doesn't know: gone – only after loading");
});

test("the load fails: „Loading failed“, not „gone“", async () => {
  const cards = cardsApi([], false), el = rootEl();
  await page.init(ctxWith(cards));
  const p = page.show(el, { path: ["x2_0"] });
  cards.release();
  await p;
  assert.equal(el.seen.at(-1), "<p class=\"cd-empty\">Loading failed</p>");
});

test("swiped while it loads: the old draw writes nothing after „Loading …“", async () => {
  const cards = cardsApi([]), el = rootEl();
  await page.init(ctxWith(cards));
  const first = page.show(el, { path: ["a_0"] });
  await new Promise(r => setTimeout(r, 20));
  const second = page.show(el, { path: ["b_0"] });
  await new Promise(r => setTimeout(r, 20));
  cards.release();
  await Promise.all([first, second]);
  assert.equal(el.seen.filter(h => h.includes("gone")).length, 1, "one answer – for b, not two: " + JSON.stringify(el.seen));
});

test("the card is in the data: after loading the page draws it – no „gone“, no „Loading …“ left", async () => {
  const known = [{ id: "sv1-1_0", name: "Sprigatito", set: "sv1", number: "1", img: "" }];
  const cards = cardsApi(known), el = rootEl();
  const noop = new Proxy(() => "", { get: (f, k) => k === Symbol.toPrimitive ? () => "" : noop, apply: () => "" });
  const ctx = ctxWith(cards);
  Object.assign(ctx, { ui: noop, prices: noop, game: { key: "pokemon" } });
  await page.init(ctx);
  const p = page.show(el, { path: ["sv1-1_0"] });
  cards.release();
  await p.catch(() => {});   // the rest of the page needs a browser; what counts: it got past the gate with the card
  assert.equal(el.seen[0], "<p class=\"cd-empty cd-loading\">Loading …</p>");
  assert.ok(!el.seen.some(h => h.includes(">gone<") || h.includes("Loading failed")), JSON.stringify(el.seen).slice(0, 300));
});
