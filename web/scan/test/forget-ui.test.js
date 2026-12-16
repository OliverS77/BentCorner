// „Alles auf diesem Gerät löschen“ in 0.9.7 (lead/legal 07.11., A7): two equal keys, nothing preselected, the unchosen
// one dimmed; legal's sentences under the chosen one; each answer of forget.everything and what the page shows.
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as F from "../pages/forget-ui.js";
import TEXTS from "../i18n/shared.js";

const src = f => readFileSync(new URL(f, import.meta.url), "utf8");

test("two equal keys, nothing preselected, no delete key yet", () => {
  const h = F.forgetHtml({}, { hasId: true });
  assert.match(h, /data-fg="here"/);
  assert.match(h, /data-fg="all"/);
  assert.doesNotMatch(h, /fg-dim|class="key on"/);
  assert.doesNotMatch(h, /data-fg="go"/);
  assert.match(h, /Remove device/);                     // legal A7: always
});

test("chosen: the other dimmed, legal's sentences under it", () => {
  let h = F.forgetHtml({ choice: "here" }, { hasId: true });
  assert.match(h, /data-fg="all"[^>]*>|class="key fg-dim" data-fg="all"/);
  assert.match(h, /class="key fg-dim" data-fg="all"/);
  assert.match(h, /on this device\. Your other devices/);
  assert.match(h, /6 months \(183 days\)/);                           // legal: the last-device line, always
  assert.match(h, /data-fg="go"/);
  h = F.forgetHtml({ choice: "all" }, { hasId: true });
  assert.match(h, /class="key fg-dim" data-fg="here"/);
  assert.match(h, /First deletes your data on our server/);
  assert.match(h, /6 months \(180 days\)/);
  assert.match(h, /no longer see your shared lists/);
});

test("never online: only this device, with the 03.11. line", () => {
  const h = F.forgetHtml({}, { hasId: false });
  assert.doesNotMatch(h, /data-fg="all"/);
  assert.match(h, /nothing of yours on the Bent°Corner server/);
});

test("each answer of forget.everything and its line", () => {
  assert.deepEqual(F.resultState({ ok: true }), { done: true });
  assert.deepEqual(F.resultState({ offline: true }), { done: true, offline: true });
  assert.deepEqual(F.resultState({ needNet: true }), { line: F.TEXTS.needNet, retry: true });   // with a code, offline
  assert.deepEqual(F.resultState({ mainRequired: true, wrong: false }), { guard: { need: "need" } });
  assert.deepEqual(F.resultState({ mainRequired: true, wrong: true }), { guard: { need: "wrong" } });
  assert.deepEqual(F.resultState({ codeWait: 4 }), { guard: { need: "wait", wait: 4 } });
  assert.deepEqual(F.resultState({ failed: 503 }), { line: F.TEXTS.failed, retry: true });
});

// Koppeln neu: an enrolled device deletes without the code (box 1fb3695); an older box still asks (main_required) – the
// field then, but no „Lost your code?“ any more (the 14-day way is gone, guardreq LOST_WAY)
test("an older box wants the code: the A4 field, no „Lost your code?“, not the delete key", () => {
  const h = F.forgetHtml({ choice: "all", guard: { need: "need" } }, { hasId: true });
  assert.match(h, /gf-code/);
  assert.doesNotMatch(h, /data-gr="lost"/);
  assert.doesNotMatch(h, /data-fg="go"/);
});

test("two taps, the settings key opens the choice only where the sync is built in", () => {
  assert.match(F.forgetHtml({ choice: "here", armed: true }, { hasId: true }), /Tap again/);
  const s = src("../pages/settings.js");
  assert.match(s, /if \(SYNC_BUILT\) \{ forgetUi\.open = !forgetUi\.open; return drawForget\(\); \}/);
  assert.match(s, /SYNC_BUILT \? `<div class="st-forget"><\/div>`/);
});

test("German for every line", () => {
  for (const s of F.FORGET_TEXTS) assert.ok(TEXTS[s] || F.OWN[s], s);   // the desktop's export or the web's own (lead 08.11.)
});

test("backup line (legal 07.11.): „only on this device“ is replaced only with the online backup active and synced once", () => {
  const s = readFileSync(new URL("../pages/settings.js", import.meta.url), "utf8");
  assert.match(s, /why === "never" \? t\("bk_never"\)/);   // syncing: the lamp is off, so never "never" (shell.js)
  const sh = readFileSync(new URL("../shell.js", import.meta.url), "utf8");   // the check moved there (lead 08.11.)
  assert.match(sh, /if \(!\(ver > 0\)\) return false;/);
  assert.match(sh, /\.active === true/);
});

test("the three „this device“ delete texts are the web's own – not in the desktop export list, German from forget-ui (lead 08.11.)", () => {
  const list = readFileSync(new URL("../i18n/shared.txt", import.meta.url), "utf-8").split(/\r?\n/);
  for (const k of ["hereWhy", "allWhy", "offline"]) {
    const en = F.TEXTS[k];
    assert.ok(!list.includes(en), "not exported from the desktop (the next export can't turn it back): " + k);
    assert.ok(!TEXTS[en], "not in the generated shared.js: " + k);
    assert.match(en, /this device/);
    assert.match(F.OWN[en]?.[1] || "", /diesem Gerät/, k);
  }
});
