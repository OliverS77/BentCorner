// Geräte verbinden, Fassung A (Oliver 30.11./01.12.2026 über Gordon, lead 04.12.: Web nach dem PC-Muster desk-geraete-a,
// docs/entscheidungen/geraete-verbinden.md) – the states and texts the desktop's tests/test_geraete_a.py checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

globalThis.document ??= { documentElement: {}, querySelectorAll: () => [] };   // setLang touches the page (as devname.test.js)
const DL = await import("../pages/devlist-ui.js");
const { setLang } = await import("../i18n.js");

const src = f => readFileSync(new URL(f, import.meta.url), "utf8");
const acts = h => [...h.matchAll(/data-act="([^"]+)"/g)].map(m => m[1]);
const here = { decks: 3, lists: 2, cards: 412 }, there = { decks: 1, lists: 4, friends: 2, cards: 1270 };

test("A-4 both have data: one sentence naming the other device, the counts in one line, [Merge] the only key", () => {
  const h = DL.mergeHtml({ other: "Kleine Schlaue Eule", here, there });
  assert.match(h, /This device and “Kleine Schlaue Eule” both have data – they are merged\. Bent°Corner sets this device&#39;s state aside first\./);
  assert.match(h, /This device: 3 decks, 2 lists and 412 cards · Kleine Schlaue Eule: 1 deck, 4 lists, 2 friends and 1270 cards/);
  const outside = h.slice(0, h.indexOf("<details"));
  assert.deepEqual(acts(outside), ["jm-go"], "nothing else to pick");
  assert.doesNotMatch(h, /<table|data-pick|dl-yes|Keep /, "no table, no keep-one, no „Do it this way?“");
  assert.doesNotMatch(h, /Name and card back/, "only when they differ");
});

test("A-4 unknown name: the sentence without it; the profile line when name or card back differ", () => {
  const h = DL.mergeHtml({ here, there, profile: true });
  assert.match(h, /<b>Both devices have data – they are merged\./);
  assert.match(h, /Other device: 1 deck/);
  assert.match(h, /Name and card back come from this device\./);
});

test("A-4 „Don't merge ›“ folded: its line and [Cancel] only inside; the fold's state comes from the page", () => {
  const h = DL.mergeHtml({ other: "X", here, there });
  const fold = h.slice(h.indexOf("<details"));
  assert.match(fold, /^<details class="rs-fold dl-jm-no"><summary>Don&#39;t merge<\/summary>/);
  assert.match(fold, /Then nothing is merged, and this device doesn&#39;t sync\./);
  assert.deepEqual(acts(fold), ["jm-cancel"]);
  assert.match(DL.mergeHtml({ other: "X", here, there, no: true }), /<details class="rs-fold dl-jm-no" open>/);
});

test("A-4 busy: [Merge] dimmed, the coupling line, no fold; the copy failed: the error under the key", () => {
  const b = DL.mergeHtml({ other: "X", here, there, busy: true });
  assert.match(b, /data-act="jm-go" disabled/);
  assert.doesNotMatch(b, /<details/);
  assert.match(DL.mergeHtml({ other: "X", here, there, err: "Didn't work" }), /<p class="dv-err">Didn&#39;t work<\/p><details/);
});

test("A-4 afterwards: „Merged. [Undo] …“ (legal 30.11. word for word) + [Close]", () => {
  const h = DL.mergedHtml();
  assert.match(h, /<b>Merged\.<\/b> <button[^>]*data-act="jm-undo"[^>]*>Undo<\/button> brings back this device&#39;s earlier state – sync then stays off here, and your other devices keep what was merged\./);
  assert.deepEqual(acts(h), ["jm-undo", "jm-close"]);
});

test("A-4 German: legal's wording 30.11.", () => {
  setLang("de");
  try {
    assert.match(DL.mergeHtml({ other: "Eule", here, there }), /Dieses Gerät und „Eule“ haben beide Daten – sie werden zusammengeführt\. Den Stand dieses Geräts legt Bent°Corner vorher beiseite\./);
    assert.match(DL.mergedHtml(), /Zusammengeführt\..*Rückgängig.*holt den Stand dieses Geräts von vorher zurück – der Abgleich bleibt dann hier aus, auf deinen anderen Geräten bleibt das Zusammengeführte\./);
    assert.match(DL.mergeHtml({ here, there }), /Nicht zusammenführen<\/summary>.*Dann wird nichts zusammengeführt, und dieses Gerät gleicht nicht ab\./);
  } finally { setLang("en"); }
});

test("Koppeln neu (Oliver 08.12.: no way without a code): Full Orbit + the switch -> „Create account“ and the code page in the setup", () => {
  const s = src("../pages/setup.js");
  assert.doesNotMatch(s, /startNoCode/, "the backup never goes on without a code");
  assert.match(s, /bkPick && !st\?\.active\) \{ acc\.open = true; draw\(\); return; \}/);
  assert.match(s, /ACC\.wireSettings\(el, acc, drawAcc, \{ onDone: /, "Done on the code page goes on in the setup");
  assert.match(s, /su_tick_first: \["First switch on the switches above\.", "Schalte zuerst die Schalter oben ein\."\]/);
  const r = src("../pages/rescue-ui.js");
  assert.doesNotMatch(r, /p class="rs-note rs-nocode">/, "no „without a protection code“ line at the switch");
});
