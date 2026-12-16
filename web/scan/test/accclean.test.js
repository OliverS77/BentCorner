// 0.9.14 way B (Oliver 12.12.2026, legal 12.12.): Settings › Account starts clean; „Create“ / „I have an account“ lead to
// the slim page „Full Orbit“ outside Full Orbit; „Create“ checks Full Orbit + the age answer itself before the box.
// Source checks (the browser tour: tools/web-tests/accclean.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import TEXTS from "../i18n/account.js";
import * as orbit from "../logic/orbit.js";

const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf-8");
const ui = read("pages/account-ui.js"), st = read("pages/settings.js");

test("„Create“ asks Full Orbit + age itself, every time, before anything goes to the box", () => {
  const i = ui.indexOf('if (k === "create") {'), j = ui.indexOf("A.create(", i);
  assert.ok(i > 0 && j > i);
  const guard = ui.slice(i, j);
  assert.match(guard, /if \(!\(await joined\(\)\)\) \{[^}]*if \(toOrbit\) return toOrbit\(\);/);
  assert.equal((ui.match(/A\.create\(/g) || []).length, 1, "one way to the box's create");
  assert.match(ui, /const joined = async \(\) => \(await import\("\.\.\/logic\/orbit\.js"\)\)\.isJoined\(g\);/);
  assert.equal(orbit.joined({ level: "full" }, { v: { ok: true } }), true);
  assert.equal(orbit.joined({ level: "full" }, null), false);
  assert.equal(orbit.joined({ level: "near" }, { v: { ok: true } }), false);
});
test("the clean page: the row instead of the block; the key field only behind it", () => {
  assert.match(ui, /data-ac="have-open"/);
  assert.match(ui, /if \(k === "have-open"\) \{ ui\.err = ""; if \(toOrbit && !\(await joined\(\)\)\) return toOrbit\(\);/);
  assert.match(ui, /if \(ui\.way === "have"\) return h \+ await haveHtml\(ui, c\)/);
});
test("the page „Full Orbit“: no row in the list, back makes nothing, the switches never on beforehand", () => {
  assert.match(st, /class="st-sub st-norow" data-fold="full-orbit"/);
  assert.doesNotMatch(st, /F\("full-orbit"/);
  assert.match(st, /toOrbit: \(\) => ctx\.nav\.go\(FULL_ORBIT_PAGE\)/);
  assert.equal(orbit.FULL_ORBIT_PAGE, "#/settings/full-orbit");
  assert.match(st, /if \(want === "full-orbit" && want !== sub && !accUi\.addOk\) \{ delete accUi\.addUnd; delete accUi\.addAge; \}/);
  const w = ui.slice(ui.indexOf("export function wireOrbit"), ui.indexOf("export function wireOrbit") + 500);
  assert.doesNotMatch(w, /create|signin/);
});
test("legal's texts, word for word", () => {
  assert.deepEqual(TEXTS.ac_orbit_need, ["An account needs Full Orbit.", "Ein Konto gibt es nur im Ganzen Orbit."]);
  assert.deepEqual(TEXTS.ac_orbit_line, ["Full Orbit includes syncing your devices and the online backup.", "Zum Ganzen Orbit gehören der Abgleich deiner Geräte und die Online-Sicherung."]);
  assert.deepEqual(TEXTS.ac_orbit_on, ["Full Orbit is on.", "Ganzer Orbit ist an."]);
  assert.deepEqual(TEXTS.ac_orbit_back, ["Back to the account", "Zurück zum Konto"]);
  assert.deepEqual(TEXTS.ac_orbit_need_id, ["Taking an ID needs Full Orbit.", "Eine ID übernehmen geht nur im Ganzen Orbit."]);
  assert.deepEqual(TEXTS.ac_orbit_back_id, ["Back", "Zurück"]);
  assert.equal(orbit.FULL_ORBIT_PAGE_ID, "#/settings/full-orbit/id");
});
