// „A foreign device with your ID“ (library desk-foreign, legal 08.11., PC = web): the frame „Your ID“ with and without a
// protection code, its steps, and the page showing only it while the join request is pending.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// setLang touches the page: a bare stand-in (no DOM in node)
globalThis.document ??= { documentElement: {}, querySelectorAll: () => [] };
const { setLang } = await import("../i18n.js");
const FX = await import("../pages/foreign-ui.js");

test("detected from the join wait: pending yes, declined or none no", () => {
  assert.equal(FX.isForeign({ until: 5 }), true);
  assert.equal(FX.isForeign({ declined: true, cooldown_until: 5 }), false);
  assert.equal(FX.isForeign(null), false);
});

test("legal's texts: without a code only a new ID; with a code take over + „or a new ID“", () => {
  setLang("de");
  const no = FX.frameHtml({ step: "" }, { hasCode: false });
  assert.ok(no.includes("Deine ID") && no.includes("Für deine ID ist schon ein anderes Gerät angemeldet"));
  assert.ok(no.includes("Dann leg eine neue ID an") && no.includes('data-fx="new"') && !no.includes('data-fx="take"'));
  const yes = FX.frameHtml({ step: "" }, { hasCode: true });
  assert.ok(yes.includes("Deine ID wird schon auf anderen Geräten genutzt. Sind es deine, melde dieses Gerät mit deinem Konto-Schlüssel an."), "the code case's own head line");
  assert.ok(!yes.includes("lass dieses Gerät dort zu"));
  assert.ok(yes.includes("Mit deinem Konto-Schlüssel meldest du dieses Gerät an; deine anderen Geräte bleiben.") && yes.includes('data-fx="take"') && yes.includes('data-fx="new"'));
  assert.ok(!yes.includes("entfernst du das andere Gerät"), "lead 09.11.: nothing is removed with the code");
  assert.ok(yes.includes("Oder leg eine neue ID an; dann müssen dich deine Freunde neu hinzufügen."));
  setLang("en");
});

test("the steps: the new-ID question, the code field (A4, password, no value), busy, error with Back", () => {
  setLang("de");
  assert.ok(FX.frameHtml({ step: "ask-new" }, {}).includes("Wirklich eine neue ID anlegen?"));
  const code = FX.frameHtml({ step: "code", guard: { need: "wrong" } }, { hasCode: true });
  assert.match(code, /class="search gf-code" type="password"/);
  assert.doesNotMatch(code, /gf-code[^>]*value=/);
  assert.ok(code.includes("Mit Konto-Schlüssel anmelden"));
  assert.ok(FX.frameHtml({ step: "busy" }, { hasCode: true }).includes("Dieses Gerät wird angemeldet …"));
  const err = FX.frameHtml({ step: "err" }, { hasCode: true });
  assert.ok(err.includes("Das hat nicht geklappt – versuch es später noch einmal.") && err.includes('data-fx="back"'));
  setLang("en");
});

test("the page: only the frame while it applies (returns before the list), the done line after a take-over", () => {
  const s = readFileSync(new URL("../pages/devices.js", import.meta.url), "utf-8");
  const i = s.indexOf("if (FX.isForeign(");
  const block = s.slice(i, s.indexOf("return;", i) + 7);
  assert.match(block, /html \+= FX\.frameHtml\(fx, \{ hasCode \}\);/);
  assert.ok(block.length < 1200, "the frame and nothing else, then return");
  assert.ok(i > 0 && i < s.indexOf("DL.listHtml("), "before the device list");
  assert.match(s, /if \(fxDone\) html \+= `<div class="dv-done"><p class="why">\$\{esc\(t\("fx_done"\)\)\}<\/p>\$\{key\(t\("fx_ok"\), "fx-ok"\)\}<\/div>`;/);
});

test("text keys have padding: „key wide“ in the frame, .key.small padded on Your devices (lead 08.11.: x2)", () => {
  const h = FX.frameHtml({ step: "" }, { hasCode: true });
  assert.match(h, /class="key wide" data-fx="take"/);
  assert.match(h, /class="key small" data-fx="new"/);
  const css = readFileSync(new URL("../css/devices.css", import.meta.url), "utf-8");
  assert.match(css, /:is\(#page-devices, #page-setup \.dv-setup\) \.key\.small \{[^}]*padding: 0 12px/);   // A-5: the setup's field too
});
