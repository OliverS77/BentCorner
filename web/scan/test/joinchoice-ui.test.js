// Coupling with data on both devices (pages/joinchoice-ui.js, lead 07.11.2026): legal's wording, three keys that look
// the same, none chosen beforehand, none on Enter (type="button", no form, no autofocus), a Cancel of its own.
import { test } from "node:test";
import assert from "node:assert/strict";
import { addTexts } from "../i18n.js";
import DV from "../i18n/devices.js";
import { choiceHtml, whatText } from "../pages/joinchoice-ui.js";

addTexts(DV);   // the page loads them (pages/devices.js)

const html = choiceHtml({ other: "pc", here: { decks: 3, cards: 412 }, there: { lists: 1 } });

test("three equal keys and a Cancel, nothing chosen, nothing on Enter", () => {
  const keys = [...html.matchAll(/<button ([^>]*)>([^<]*)<\/button>/g)];
  assert.deepEqual(keys.map(k => k[2].replaceAll("&#39;", "'")), ["Merge", "Keep the PC's state", "Keep this device's state", "Cancel"]);
  for (const [, attrs] of keys) {
    assert.match(attrs, /type="button"/);
    assert.doesNotMatch(attrs, /autofocus|primary|aria-pressed|checked/);
  }
  const three = keys.slice(0, 3).map(k => k[1].replace(/data-jc="\w+"/, ""));
  assert.equal(new Set(three).size, 1);   // the same look
  assert.doesNotMatch(html, /<form/);
});

test("legal's lines and the counts", () => {
  assert.match(html, /Both devices already have data\./);
  assert.match(html, /are merged\. Afterwards both have the same state\./);
  assert.match(html, /This device takes over the state of the PC\./);
  assert.match(html, /The PC takes over the state of this device\./);
  assert.match(html, /stays on that device only and doesn&#39;t go to our server\./);
  assert.match(html, /On this device: 3 decks and 412 cards/);
  assert.equal(whatText({}), "nothing that syncs");
});
