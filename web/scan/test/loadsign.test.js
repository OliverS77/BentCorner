// THE loading sign everywhere is the PC's drawn loading card (Oliver 10.12.2026, 0.9.15 m): ui.js deck() is
// logic/loadcard.js <bc-loadcard> – page opening, game switch, boot, settings, card details and the SCAN° start.
// Only one card draws at a time, the others stand; unseen: paused; Less motion: the still picture; leaving: freed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = f => readFileSync(new URL(`../${f}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");

// ---------- a tiny browser: just what <bc-loadcard> touches ----------
const workers = [];
let reduce = false, ioCb = null;
class FakeWorker {
  constructor(url) { this.url = String(url); this.sent = []; this.ended = false; workers.push(this); }
  postMessage(m) { this.sent.push(m); }
  terminate() { this.ended = true; }
  get last() { return this.sent.filter(m => "run" in m).at(-1)?.run; }
}
class FakeNode {
  constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; this.dataset = {}; this.hidden = false; this.className = "";
    this.classList = { contains: c => this.className.split(" ").includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = v; }
  replaceChildren(...k) { this.children = k; }
  querySelector(s) { return this.children.find(c => c.tag === s) || null; }
}
class FakeElement extends FakeNode { constructor() { super("bc-loadcard"); this.isConnected = false; } }
globalThis.HTMLElement = FakeElement;
globalThis.HTMLCanvasElement = class {};
HTMLCanvasElement.prototype.transferControlToOffscreen = () => ({ offscreen: true });
globalThis.OffscreenCanvas = function () {};
globalThis.Worker = FakeWorker;
globalThis.Image = class extends FakeNode { constructor() { super("img"); } };
globalThis.devicePixelRatio = 2;
globalThis.matchMedia = q => ({ matches: q.includes("reduced-motion") ? reduce : false, addEventListener() {} });
globalThis.MutationObserver = class { observe() {} };
globalThis.IntersectionObserver = class { constructor(cb) { ioCb = cb; } observe() {} unobserve() {} };
globalThis.customElements = { defs: {}, get(n) { return this.defs[n]; }, define(n, c) { this.defs[n] = c; } };
globalThis.document = {
  hidden: false, documentElement: { dataset: {}, classList: { contains: () => false } }, addEventListener() {},
  createElement: tag => (tag === "canvas" ? Object.assign(new FakeNode("canvas"), HTMLCanvasElement.prototype) : new FakeNode(tag)),
  getElementById: () => null,
};

const { LoadCard, cardHtml } = await import("../logic/loadcard.js");
const card = (cls = "deck small") => { const c = new LoadCard(); c.className = cls; return c; };
const on = c => { c.isConnected = true; c.connectedCallback(); return c; };
const off = async c => { c.isConnected = false; c.disconnectedCallback(); await new Promise(r => setTimeout(r, 0)); };
const seen = (c, yes) => ioCb([{ target: c, isIntersecting: yes }]);
const form = c => c.children[0]?.tag;   // "canvas" = drawn, "img" = still

test("deck() is <bc-loadcard> – the drawn card, no still picture of its own any more", () => {
  const ui = src("ui.js");
  assert.match(ui, /import \{ cardHtml \} from "\.\/logic\/loadcard\.js"/);
  assert.match(ui, /export const deck = small => cardHtml\(!!small\)/);
  assert.doesNotMatch(ui, /loading-still-|class="pile"/);
  assert.equal(cardHtml(true), `<bc-loadcard class="deck small" aria-hidden="true"></bc-loadcard>`);
  assert.equal(cardHtml(), `<bc-loadcard class="deck" aria-hidden="true"></bc-loadcard>`);
  assert.equal(customElements.get("bc-loadcard"), LoadCard);
});

test("one card draws, the others stand; leaving frees the worker and its context", async () => {
  const a = on(card()), b = on(card());
  assert.equal(form(a), "canvas");
  assert.equal(a.mode, "webgl");
  assert.match(workers.at(-1).url, /loadcard\.worker\.js$/);
  assert.equal(form(b), "img", "the second one: the still picture");
  assert.equal(b.children[0].className, "", "standing, not floating");
  const w = workers.at(-1);
  await off(a);
  assert.ok(w.sent.some(m => m.free), "context dropped");
  await new Promise(r => setTimeout(r, 300));
  assert.ok(w.ended, "worker ended");
  await off(b);
  const c = on(card());
  assert.equal(form(c), "canvas", "free again: the next one draws");
  await off(c);
});

test("small draws into a smaller canvas (0.42), the big one 238 px at the pixel ratio", async () => {
  const s = on(card()); assert.equal(s.children[0].width, Math.round(238 * 0.42 * 2)); await off(s);
  const b = on(card("deck")); assert.equal(b.children[0].width, 476); await off(b);
});

test("unseen pauses; an unseen card gives its turn to a new one; SCAN° always takes it", async () => {
  const a = on(card());
  const wa = workers.at(-1);
  assert.equal(wa.last, true);
  seen(a, false);
  assert.equal(wa.last, false, "scrolled away / another page: paused");
  const b = on(card());
  assert.equal(form(b), "canvas", "the visible new one draws");
  assert.equal(form(a), "img");
  assert.ok(wa.sent.some(m => m.free));
  const s = on(card("lcard"));
  assert.equal(form(s), "canvas", "the SCAN° start card");
  assert.equal(form(b), "img");
  document.hidden = true; s.run();
  assert.equal(workers.at(-1).last, false, "app in the background: paused");
  document.hidden = false;
  for (const c of [a, b, s]) await off(c);
});

test("a move (disconnect + connect) keeps the drawing; leave() sinks it, then it's gone", async () => {
  const a = on(card("lcard")), w = workers.at(-1);
  a.isConnected = false; a.disconnectedCallback(); a.isConnected = true; a.connectedCallback();
  await new Promise(r => setTimeout(r, 0));
  assert.equal(form(a), "canvas");
  assert.ok(!w.sent.some(m => m.free));
  const done = a.leave();
  assert.ok(w.sent.some(m => m.leave));
  a.worker.onmessage({ data: { gone: true } });
  await done;
  await off(a);
});

test("Less motion / reduced motion: the still picture, standing; no WebGL2: floating", async () => {
  reduce = true;
  const a = on(card());
  assert.equal(form(a), "img"); assert.equal(a.children[0].className, "");
  await off(a);
  reduce = false;
  const b = on(card());
  b.worker.onmessage({ data: { failed: true } });   // the worker found no WebGL2 / software drawing only
  assert.equal(form(b), "img"); assert.equal(b.children[0].className, "float");
  const c = on(card());
  assert.equal(form(c), "img", "from then on the still picture");
  assert.equal(c.children[0].className, "float");
  for (const x of [b, c]) await off(x);
});

test("css: the small one smaller, floating only as .float, calm and reduced motion stand", () => {
  const css = src("ui.css");
  assert.match(css, /\.deck\.small > canvas \{ width: 100px; height: 100px;/);
  assert.match(css, /bc-loadcard > img\.float \{ animation: lcard-float/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{ bc-loadcard > img\.float \{ animation: none; \} \}/);
  assert.match(css, /html\.calm bc-loadcard > img\.float \{ animation: none; \}/);
  assert.doesNotMatch(css, /deck-slide|deck-settle|\.deck \.pile/);
});

test("the worker says when its first frame is drawn (tours wait for it)", () => {
  assert.match(src("logic/loadcard.worker.js"), /postMessage\(\{ first: true \}\)/);
});
