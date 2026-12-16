// logic/stagebar.js – the scan page's status bar: steps in the web's order, the desktop's calming (0.3 s / 0.6 s).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Stager, codeOf, STAGES, STEPS, NAME_PREVIEW, previewOf, previewAt } from "../logic/stagebar.js";
import { readFileSync } from "node:fs";

test("five steps, every stage on one of them or none", () => {
  assert.equal(STEPS.length, 5);
  for (const s of Object.values(STAGES)) assert.ok(s.step >= -1 && s.step <= 4);
});

test("results -> stage codes; not decided yet stays where the card had got to", () => {
  assert.equal(codeOf({ status: "ok", code: "line" }), "counted");
  assert.equal(codeOf({ status: "ask", code: "print" }), "print");
  assert.equal(codeOf({ status: "ask", code: "whatever" }), "unsure");
  assert.equal(codeOf({ status: "empty", code: "empty" }), "empty");
  assert.equal(codeOf({ status: "none", code: "looking" }, "fingerprint"), "fingerprint");
  assert.equal(codeOf({ status: "none", code: "looking" }, "empty"), "found");
  assert.equal(codeOf({ status: "none", code: "hold" }, "found"), "hold");
  assert.equal(codeOf({ status: "none", code: "counted" }), "counted");
});

test("a stage shows only after 0.3 s, a shown one stays 0.6 s – no flicker", () => {
  const s = new Stager();
  assert.ok(s.feed("empty", 0));                  // the first one at once
  assert.ok(!s.feed("hold", 1.0));                 // a hand moving through: not yet …
  assert.ok(!s.feed("found", 1.1));                // … and gone again before 0.3 s
  assert.ok(!s.feed("hold", 1.2));
  assert.ok(s.tick(1.5));                          // "hold" lasted 0.3 s: shown
  assert.equal(s.view().code, "hold");
  assert.ok(!s.feed("reading", 1.6));
  assert.ok(!s.tick(1.95));                        // 0.35 s, but "hold" shown only 0.45 s ago
  assert.ok(s.tick(2.1));
  assert.equal(s.view().code, "reading");
});

test("the step shown is the one running now: the lines again after the fingerprint show the lines (lead 20.11.)", () => {
  const s = new Stager();
  s.feed("found", 0); s.feed("reading", 0.1); s.feed("fingerprint", 0.5); s.tick(1.2);
  assert.equal(s.view().code, "fingerprint");
  s.feed("reading", 1.3); s.tick(2.5);
  assert.equal(s.view().code, "reading");
  assert.deepEqual(s.view().steps.slice(0, 3), ["done", "now", "off"]);
});

test("a card not settled for 12 s (21.11.: 8 before): the hint instead of the step's text, the steps run on", () => {
  const s = new Stager();
  s.feed("empty", 0); s.feed("found", 1); s.feed("reading", 1.1); s.tick(2);
  assert.ok(!s.tick(12.9) || !s.view().stuck);
  assert.ok(s.tick(13.1));                               // 12 s since the card came: changed
  assert.equal(s.view().stuck, true);
  assert.deepEqual(s.view().text, ["t", "scan_stuck"]);
  s.feed("fingerprint", 13.2); s.tick(14);
  assert.equal(s.view().code, "fingerprint");
  assert.deepEqual(s.view().text, ["t", "scan_stuck"]); // still the hint
  s.feed("empty", 15); s.tick(16);
  assert.equal(s.view().stuck, false);                   // card away: gone
  s.feed("found", 17); s.feed("reading", 17.1); s.tick(18);
  assert.equal(s.view().stuck, false);                   // the next card starts its own 12 s
  s.feed("counted", 19); s.tick(34);
  assert.equal(s.view().stuck, false);                   // counted: never the hint
  const q = new Stager();
  q.feed("found", 0); q.feed("reading", 1); q.feed("print", 2); q.tick(20);
  assert.equal(q.view().stuck, false);                   // a question open: never the hint
});

test("'found' at the start of every frame doesn't cut into a stage: hold still calms through", () => {
  const s = new Stager();
  s.feed("empty", 0);
  for (let t = 1; t < 2; t += 0.14) { s.found(t); s.feed("hold", t + 0.07); }
  assert.equal(s.view().code, "hold");
});

test("counted and a question show at once", () => {
  const s = new Stager();
  s.feed("empty", 0);
  assert.ok(s.feed("counted", 0.05));
  const q = new Stager();
  q.feed("found", 0);
  assert.ok(q.feed("print", 0.01));
});

test("the chain: reached steps lit, skipped ones dim, a new card starts afresh", () => {
  const s = new Stager();
  s.feed("found", 0); s.feed("reading", 1); s.tick(2); s.feed("counted", 2.1);
  assert.deepEqual(s.view().steps, ["done", "done", "skip", "skip", "done"]);   // the lines settled it
  s.feed("empty", 3); s.tick(4);
  assert.equal(s.view().step, -1);
  s.feed("found", 5); s.feed("reading", 5.1); s.feed("fingerprint", 5.2); s.feed("comparing", 5.3); s.tick(6);
  assert.deepEqual(s.view().steps, ["done", "done", "done", "now", "off"]);
});

test("the fingerprint still loading: its own words on the Fingerprint step", () => {
  assert.equal(STAGES.fpload.step, 2);
  assert.deepEqual(STAGES.fpload.text, ["tr", "Loading a comparison image …"]);
  assert.equal(codeOf({ status: "none", code: "fpload" }, "reading"), "fpload");
});

// the name preview (Oliver 28.11.2026, to try): a display only – the name the lines read, while the card is still checked
test("the name preview is on, and one constant switches it off", () => {
  assert.equal(NAME_PREVIEW, true);
});

test("the name shows from the reading that knew it, stays through rounds that read nothing, and goes with the card", () => {
  const read = { status: "none", code: "looking", read: { name: "DwarvenShortsword", name_as: "Dwarven Shortsword" } };
  assert.equal(previewOf(read, ""), "Dwarven Shortsword");
  assert.equal(previewOf({ status: "none", code: "hold" }, "Dwarven Shortsword"), "Dwarven Shortsword");   // hold still: nothing read
  assert.equal(previewOf({ status: "none", code: "looking", read: { name: "oasies", name_as: "" } }, "Dwarven Shortsword"), "");   // read, no known name
  assert.equal(previewOf({ status: "ok", code: "line", read: read.read }, "Dwarven Shortsword"), "");       // counted: the count says the card
  assert.equal(previewOf({ status: "ask", code: "print", read: read.read }, "Dwarven Shortsword"), "");     // a question: its own text
  assert.equal(previewOf({ status: "empty", code: "empty" }, "Dwarven Shortsword"), "");
  assert.equal(previewOf({ status: "none", code: "counted", read: read.read }, "x"), "");                   // the lines read once more under „counted“
  assert.equal(previewOf({ status: "none", code: "looking", gaveUp: true }, "Dwarven Shortsword"), "");     // the picture changed
  assert.equal(previewOf(null, "x"), "");
  // two faces: only the front, so the words after the name stay on the phone's one row
  assert.equal(previewOf({ status: "none", code: "looking", read: { name_as: "Smaug, the Great Calamity // Spew Flame" } }, ""), "Smaug, the Great Calamity");
});

test("only stages that work on the card show a name – never hold still, a question, counted or the stuck hint", () => {
  for (const code of ["found", "reading", "fingerprint", "fpload", "comparing"]) assert.ok(previewAt({ code, stuck: false }), code);
  for (const code of ["hold", "print", "twins", "unsure", "counted", "empty", "paused", "loading", "ticket"]) assert.ok(!previewAt({ code, stuck: false }), code);
  assert.ok(!previewAt({ code: "reading", stuck: true }));
  for (const code of Object.keys(STAGES)) assert.equal(typeof previewAt({ code, stuck: false }), "boolean");
});

test("the page shows it through the text scan_checking in both languages and counts nothing by it", () => {
  const rd = f => readFileSync(new URL(f, import.meta.url), "utf8");
  const app = rd("../app.js"), i18n = rd("../i18n.js"), sb = rd("../logic/stagebar.js");
  assert.match(i18n, /scan_checking: \["\{name\} – checking …", "\{name\} – prüfe …"\],/);
  assert.match(app, /setHow\(previewName && previewAt\(v\) \? t\("scan_checking", \{ name: previewName \}\) : /);
  assert.equal((app.match(/previewName = /g) || []).length, 3);   // declared, cleared on pause, set from a result
  // the preview never reaches the scanner: nothing in recog/ knows it, and stagebar's helper only reads a result
  for (const f of ["../recog/scanner.js", "../recog/ocr.js"]) assert.ok(!/NAME_PREVIEW|previewOf|previewName/.test(rd(f)), f);
  assert.ok(!/Scanner\./.test(sb));
});
