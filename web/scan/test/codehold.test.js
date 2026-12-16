// U2 (lead/Oliver 11.11.): a typed protection code stays in its field across redraws, while checked and after a wrong
// one – only in memory; gone on success (no field drawn again), cancel, leaving the page, 2 minutes without typing.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as C from "../pages/codehold.js";

// the smallest field a page draws: value, type, [Show] after it, connected or not
function field() {
  const on = {};
  const f = {
    value: "", type: "password", disabled: false, isConnected: true, offsetParent: {}, next: null, focused: false,
    get nextElementSibling() { return f.next; },
    insertAdjacentHTML(_, html) {
      const eon = {};
      f.next = { html, textContent: "", attrs: {}, matches: s => s === ".cf-eye", addEventListener: (k, fn) => { eon[k] = fn; },
                 setAttribute(k, v) { this.attrs[k] = v; }, click: () => eon.click?.() };
    },
    addEventListener: (k, fn) => { (on[k] ||= []).push(fn); },
    type_: v => { f.value = v; for (const fn of on.input || []) fn(); },
    focus() { f.focused = true; }, setSelectionRange() {},
  };
  return f;
}
const gone = f => { f.isConnected = false; };

test("kept across a redraw (the new field gets it back, focused) – never as an attribute", () => {
  C.clearHeld();
  const a = field();
  C.hold(a, "k");
  a.type_("ABCDE-FGHIJ");
  gone(a);
  const b = field();
  C.hold(b, "k");
  assert.equal(b.value, "ABCDE-FGHIJ");
  assert.equal(b.focused, true);
  assert.doesNotMatch(b.next.html, /ABCDE/, "the [Show] key carries no code");
  C.clearHeld();
});

test("[Show]/[Hide]: the type flips and stays so after a redraw", () => {
  C.clearHeld();
  const a = field();
  C.hold(a, "k");
  a.type_("geheim");
  a.next.click();
  assert.equal(a.type, "text");
  assert.equal(a.next.attrs["aria-pressed"], "true");
  gone(a);
  const b = field();
  C.hold(b, "k");
  assert.equal(b.type, "text");
  C.clearHeld();
});

test("sent: kept while checked even with the field away; a wrong one draws it again -> still there; done -> gone", async () => {
  C.clearHeld();
  const a = field();
  C.hold(a, "k");
  a.type_("vertippt");
  let answer;
  C.sent("k", new Promise(r => { answer = r; }));
  gone(a);                                   // the page shows „busy“ meanwhile
  C.sweep(Date.now() + 10_000);
  const b = field();
  C.hold(b, "k");                            // the wrong-code answer: the field again
  assert.equal(b.value, "vertippt");
  answer(); await new Promise(r => setTimeout(r, 500));
  assert.equal(field().value, "", "a fresh field is empty anyway");
  const c = field(); C.hold(c, "k");
  assert.equal(c.value, "vertippt", "after a wrong one it stays");
  // success: no field drawn again after the answer -> forgotten
  C.sent("k", Promise.resolve());
  gone(c);
  await new Promise(r => setTimeout(r, 500));
  const d = field(); C.hold(d, "k");
  assert.equal(d.value, "");
  C.clearHeld();
});

test("2 minutes without typing, or the field away > 1.5 s without a check: gone (the field emptied too)", () => {
  C.clearHeld();
  const a = field();
  C.hold(a, "k");
  a.type_("x1");
  C.sweep(Date.now() + C.IDLE_MS + 1000);
  assert.equal(a.value, "");
  const b = field(); C.hold(b, "k");
  assert.equal(b.value, "");
  b.type_("x2");
  gone(b);
  const t = Date.now();
  C.sweep(t); C.sweep(t + C.GONE_MS + 100);
  const c = field(); C.hold(c, "k");
  assert.equal(c.value, "");
  C.clearHeld();
});

test("put: the old code back into its field drawn next (it turned out wrong one step later)", () => {
  C.clearHeld();
  C.put("rs-old", "alter Code");
  const f = field(); C.hold(f, "rs-old");
  assert.equal(f.value, "alter Code");
  C.clearHeld();
});

test("A (lead 12.11.): Enter = the step's main key as it is now – not when disabled; two rows: the first goes on to the empty second", () => {
  const ev = { key: "Enter", isComposing: false, preventDefault() {} };
  const on = {}, f = { value: "x", addEventListener: (k, fn) => { on[k] = fn; } };
  let clicks = 0;
  const key = { disabled: true, click: () => clicks++ };
  C.enterGo(f, () => key);
  on.keydown(ev);
  assert.equal(clicks, 0, "disabled: nothing");
  key.disabled = false;
  on.keydown({ ...ev, key: "a" });
  assert.equal(clicks, 0, "another key: nothing");
  on.keydown(ev);
  assert.equal(clicks, 1);
  const on2 = {}, a = { value: "x", addEventListener: (k, fn) => { on2[k] = fn; } };
  const b = { value: "", focused: false, focus() { this.focused = true; } };
  C.enterGo(a, () => key, b);
  on2.keydown(ev);
  assert.equal(b.focused, true); assert.equal(clicks, 1, "first row with an empty second: on to it");
  b.value = "x";
  on2.keydown(ev);
  assert.equal(clicks, 2);
});

// 23.11.2026 (lead/Gordon): the look 400 ms after the answer. A wrong code draws the field again; a second redraw of the
// whole page (a settings write) may have it away at exactly that look – it then waits GONE_MS like any absence.
const wait = ms => new Promise(r => setTimeout(r, ms));
async function wrongThenAway(key, code) {   // typed, sent, answered „wrong“ (field again), away at the look
  C.clearHeld();
  const a = field();
  C.hold(a, key);
  a.type_(code);
  let answer;
  C.sent(key, new Promise(r => { answer = r; }));
  answer(); await wait(20);
  gone(a);
  const b = field(); C.hold(b, key);   // the wrong-code answer: the field again
  assert.equal(b.value, code);
  gone(b);                             // the page redraws: away at the look
  await wait(450);
  return b;
}

test("(a) wrong code, the field away at the look, back within 1.5 s: the code stays", async () => {
  await wrongThenAway("k", "vertippt-a");
  C.sweep(Date.now() + 200);
  const c = field(); C.hold(c, "k");
  assert.equal(c.value, "vertippt-a");
  C.sweep(Date.now() + 10_000);
  assert.equal(c.value, "vertippt-a", "back in the page: the wait is over");
  C.clearHeld();
});

test("(b) wrong code, the field stays away: forgotten after GONE_MS – no field gets it back", async () => {
  await wrongThenAway("k", "vertippt-b");
  C.sweep(Date.now() + C.GONE_MS - 600);
  { const c = field(); C.hold(c, "k"); assert.equal(c.value, "vertippt-b", "inside the wait"); gone(c); }
  const t = Date.now();
  C.sweep(t); C.sweep(t + C.GONE_MS + 100);
  const d = field(); C.hold(d, "k");
  assert.equal(d.value, "", "after the wait it is gone from memory");
  C.clearHeld();
});

test("(c) success (no field drawn again after the answer): forgotten at the look, no wait – also after a „busy“ redraw", async () => {
  C.clearHeld();
  const a = field();
  C.hold(a, "k");
  a.type_("richtig");
  let answer;
  C.sent("k", new Promise(r => { answer = r; }));
  gone(a);
  const busy = field(); busy.disabled = true; C.hold(busy, "k");   // the page's „busy“ field while it is checked
  answer(); await wait(20);
  gone(busy);                                                      // done: the step leaves the page
  await wait(450);
  const d = field(); C.hold(d, "k");
  assert.equal(d.value, "", "no 1.5 s after success");
  C.clearHeld();
});

test("the wait never outlives leaving: another page (hashchange), the tab in the background, the page left (pagehide)", async () => {
  // the listeners codehold wires once – collected here (node has no window)
  const win = {}, doc = { visibilityState: "visible", on: {}, addEventListener(k, fn) { this.on[k] = fn; } };
  const had = { a: globalThis.addEventListener, d: globalThis.document };
  globalThis.addEventListener = (k, fn) => { win[k] = fn; };
  globalThis.document = doc;
  try {
    const C2 = await import("../pages/codehold.js?leave");   // a fresh module: its listeners go to the fakes above
    const run = async code => {
      C2.clearHeld();
      const a = field(); C2.hold(a, "k"); a.type_(code);
      let answer; C2.sent("k", new Promise(r => { answer = r; }));
      answer(); await wait(20);
      gone(a);
      const b = field(); C2.hold(b, "k");
      gone(b);
      await wait(450);   // now it waits (wrong code, away at the look)
      const still = field(); C2.hold(still, "k"); assert.equal(still.value, code, "waiting"); gone(still);
    };
    const empty = msg => { const f = field(); C2.hold(f, "k"); assert.equal(f.value, "", msg); C2.clearHeld(); };
    await run("weg-seite"); win.hashchange(); empty("another page");
    await run("weg-hintergrund"); doc.visibilityState = "hidden"; doc.on.visibilitychange(); doc.visibilityState = "visible"; empty("the tab in the background: at once, no timer needed");
    await run("weg-verlassen"); win.pagehide(); empty("the page left / reloaded");
    // in the background a visible field keeps its code (as before); leaving the page empties the field too
    C2.clearHeld();
    const v = field(); C2.hold(v, "k"); v.type_("sichtbar");
    doc.visibilityState = "hidden"; doc.on.visibilitychange(); doc.visibilityState = "visible";
    assert.equal(v.value, "sichtbar");
    win.pagehide();
    assert.equal(v.value, "", "pagehide: out of the field too");
    const w = field(); C2.hold(w, "k"); assert.equal(w.value, "");
    // the look itself in the background: no wait at all
    C2.clearHeld();
    const a = field(); C2.hold(a, "k"); a.type_("hinten");
    let answer; C2.sent("k", new Promise(r => { answer = r; }));
    answer(); await wait(20);
    gone(a); const b = field(); C2.hold(b, "k"); gone(b);
    doc.visibilityState = "hidden";
    await wait(450);
    doc.visibilityState = "visible";
    empty("answered while in the background: forgotten at the look");
  } finally {
    globalThis.addEventListener = had.a; globalThis.document = had.d;
  }
});
