// Your devices after this device was emptied (library 12.12.2026, legal 12.12.): the account deleted on another device
// shows the account page's two lines (legal 10.12., PC = web: accountui GONE / GONE_ANY) – with the deleting device's
// name or „another device“; A6 („signed out by …“) never with an empty name. Before: „wurde von  abgemeldet“.
//     node --test "web/scan/test/*.test.js"
globalThis.document ??= { documentElement: {}, querySelectorAll: () => [], addEventListener: () => {} };
import { test } from "node:test";
import assert from "node:assert/strict";

const { setLang } = await import("../i18n.js");
const { goneHtml } = await import("../pages/devices.js");
const text = h => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

test("account deleted elsewhere, no name (e.g. PC 0.9.13): „another device“ + the copy line, [OK], no empty name", () => {
  const gone = { at: 1, by: null, deleted: true, wiped: true };
  setLang("de");
  let h = text(goneHtml(gone, true, null));
  assert.ok(h.startsWith("Dein Konto wurde auf einem anderen Gerät gelöscht."), h);
  assert.ok(h.includes("Deine Daten hier sind gelöscht. Eine Kopie bleibt 30 Tage hier – unter Einstellungen › Daten."), h);
  assert.ok(!h.includes("abgemeldet") && !/\s{2}/.test(h) && !h.includes("von  "), h);
  assert.match(goneHtml(gone, true, null), /data-act="gone-ok"/);
  assert.doesNotMatch(goneHtml(gone, true, null), /data-act="recouple"/);
  setLang("en");
  h = text(goneHtml(gone, true, null));
  assert.ok(h.startsWith("Your account was deleted on another device."), h);
  assert.ok(h.includes("Your data here was deleted. A copy stays here for 30 days – in Settings › Data."), h);
});

test("account deleted elsewhere, with the deleting device's name", () => {
  const gone = { at: 1, by: null, deleted: true, wiped: true };
  setLang("de");
  assert.ok(text(goneHtml(gone, true, "Olivers PC")).startsWith("Dein Konto wurde auf Olivers PC gelöscht."));
  setLang("en");
  assert.ok(text(goneHtml(gone, true, "Olivers PC")).startsWith("Your account was deleted on Olivers PC."));
});

test("A6 (signed out, data gone): with a name as before, without one „by another device“ – never empty", () => {
  setLang("de");
  assert.ok(text(goneHtml({ by: "Handy", wipe: true, wiped: true }, true)).startsWith("Dieses Gerät wurde von Handy abgemeldet."));
  const h = text(goneHtml({ by: null, wipe: true, wiped: true }, true));
  assert.ok(h.startsWith("Dieses Gerät wurde von einem anderen Gerät abgemeldet."), h);
  setLang("en");
  assert.ok(text(goneHtml({ by: null, wiped: true }, true)).startsWith("This device was signed out by another device."));
  assert.ok(text(goneHtml({ by: "Phone", wiped: true }, true)).startsWith("This device was signed out by Phone."));
});

test("unchanged: removed (B5) and the not-wiped cases", () => {
  setLang("de");
  assert.ok(text(goneHtml({ by: null, removed: true, wipe: true, wiped: true }, true)).startsWith("Dieses Gerät wurde entfernt."));
  assert.ok(text(goneHtml({ by: null, group: true }, true)).startsWith("Die Online-Sicherung wurde auf einem anderen Gerät gelöscht."));
  assert.ok(text(goneHtml({ by: null }, true)).startsWith("Diese Sicherung stammt von einer entfernten Kennung."));
  assert.match(goneHtml({ by: "Handy" }, true), /data-act="recouple"/);
});

test("emptied after the account was deleted: the page drops „your data on this device stays“ (dv_deleted)", async () => {
  const { readFileSync } = await import("node:fs");
  const s = readFileSync(new URL("../pages/devices.js", import.meta.url), "utf-8");
  assert.ok(s.includes('if (deleted && !on && !deleted.emptied) html += `<p class="dv-err">${esc(t("dv_deleted"))}</p>`;'));
});
