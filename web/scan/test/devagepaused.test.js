// „Your devices“ while coupled and the box rests (scanner 13.12., PC = web: ui/accountui.py paused_line 0.9.15):
// outside Full Orbit dv_orbit_paused (legal 07.11.), in Full Orbit without the age answer dv_age_paused (legal 13.12.,
// word for word as the PC's net/boxbase.py AGE_PAUSED_183 and its locales/de.py line).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import T from "../i18n/devices.js";

const src = readFileSync(new URL("../pages/devices.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");

test("dv_age_paused: legal 13.12.'s sentence, EN and DE word for word as the PC", () => {
  assert.deepEqual(T.dv_age_paused, [
    "Sync is paused until you confirm your age. Your online backup stays; if none of your devices accesses it for 6 months (183 days), it is deleted.",
    "Der Abgleich pausiert, bis du dein Alter bestätigt hast. Deine Online-Sicherung bleibt; greift 6 Monate (183 Tage) lang keines deiner Geräte darauf zu, wird sie gelöscht.",
  ]);
  assert.ok(T.dv_orbit_paused[0].startsWith("Sync is paused until you're back in Full Orbit."), "the orbit line stays");
});

test("devices page: the line in both cases – age missing in Full Orbit too, not only outside it", () => {
  assert.ok(src.includes('if (on && (!full || !ageOk)) html += why(t(full ? "dv_age_paused" : "dv_orbit_paused"));'));
  assert.ok(!src.includes('if (on && !full) html += why(t("dv_orbit_paused"));'), "the old orbit-only condition is gone");
  // ageOk read once, before the line and before „Add a device“ uses it
  const draw = src.slice(src.indexOf("async function draw() {"), src.indexOf("addAllowed = (full && ageOk) || addOk;"));
  assert.equal(draw.match(/const ageOk = /g)?.length, 1);
  assert.ok(draw.indexOf("const ageOk = ") < draw.indexOf("dv_age_paused"));
});

// the same choice as the page, as a table (PC boxbase.state: "ok" | "age" | "orbit")
const line = ({ on, full, ageOk }) => (on && (!full || !ageOk)) ? (full ? "dv_age_paused" : "dv_orbit_paused") : null;
test("which line: off -> none; Full + age -> none; Full without age -> age; not Full -> orbit (age or not)", () => {
  assert.equal(line({ on: false, full: true, ageOk: false }), null);
  assert.equal(line({ on: false, full: false, ageOk: false }), null);
  assert.equal(line({ on: true, full: true, ageOk: true }), null);
  assert.equal(line({ on: true, full: true, ageOk: false }), "dv_age_paused");
  assert.equal(line({ on: true, full: false, ageOk: true }), "dv_orbit_paused");
  assert.equal(line({ on: true, full: false, ageOk: false }), "dv_orbit_paused");
});
