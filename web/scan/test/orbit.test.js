// logic/orbit.js (port of system/orbit.py) and the shared texts (i18n/shared.js from locales/de.py, Plan B):
// levels, defaults, leaving Full Orbit; every Orbit text has its German, and no visible text says "KI"/"AI".
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import * as orbit from "../logic/orbit.js";
import shared from "../i18n/shared.js";

describe("Web-B: what is shown per level (desktop v0.9.7.56)", () => {
  test("prices shown from Near Orbit on, friends and tickets only in Full Orbit", () => {
    for (const [lv, prices, friends] of [["core", false, false], ["near", true, false], ["full", true, true]]) {
      assert.equal(orbit.pricesShown({ level: lv }), prices, lv);
      assert.equal(orbit.friendsShown({ level: lv }), friends, lv);
    }
    assert.equal(orbit.pricesShown(null), true);     // without a choice: Near Orbit
    assert.equal(orbit.friendsShown(null), false);
  });
  test("exports in Core: price columns stay, empty", async () => {
    const { exportCsv } = await import("../logic/tradefile.js");
    const g = [{ id: "a_0", sid: "a", name: "Bolt", set: "2X2", number: "117", lang: "en", foil: false, count: 2, eur: 1.5, eur_foil: null }];
    const row = (rec) => exportCsv(orbit.withoutPrices(g, rec), "excel", {}).split(/\r?\n/)[1].split(";");
    assert.equal(row({ level: "near" })[9], "1,50");
    assert.equal(row({ level: "core" })[9], "");
    assert.equal(row({ level: "core" })[10], "");
    assert.equal(g[0].eur, 1.5);   // the stored copy is not touched
  });
  test("friends by file are switched off (kept in the code)", () => {
    assert.equal(orbit.FILE_FRIENDS, false);
  });
});

describe("orbit levels", () => {
  test("without a choice: Near Orbit (the web app has always fetched prices)", () => {
    assert.equal(orbit.level(null), "near");
    assert.equal(orbit.level({ level: "nonsense" }), "near");
    assert.equal(orbit.pricesOn(null), true);
    assert.equal(orbit.shareOn(null), false);
  });
  test("Core fetches no prices, only Full shares", () => {
    assert.equal(orbit.pricesOn({ level: "core" }), false);
    assert.equal(orbit.shareOn({ level: "near" }), false);
    assert.equal(orbit.shareOn({ level: "full" }), true);
  });
  test("choose: only known levels, marks asked, keeps the record's id", () => {
    assert.equal(orbit.choose(null, "outer"), null);
    assert.deepEqual(orbit.choose(null, "full"), { id: "orbit", level: "full", asked: true });
  });
  test("leaving Full Orbit needs its own step", () => {
    assert.equal(orbit.leaving({ level: "full" }, "near"), true);
    assert.equal(orbit.leaving({ level: "near" }, "core"), false);
    assert.equal(orbit.leaving({ level: "full" }, "full"), false);
  });
});

describe("shared texts (Plan B)", () => {
  const list = readFileSync(new URL("../i18n/shared.txt", import.meta.url), "utf-8")
    .split(/\r?\n/).filter(l => l.trim() && !l.trimStart().startsWith("#"));
  test("every line of shared.txt is in shared.js with a German text", () => {
    for (const en of list) {
      assert.ok(shared[en], `missing in shared.js (run tools/export_web_i18n.py): ${en}`);
      assert.ok(shared[en][1]?.trim(), `no German: ${en}`);
    }
  });
  test("every Orbit text of logic/orbit.js comes from the desktop", () => {
    const all = [...Object.values(orbit.NAMES), ...Object.values(orbit.LINES), ...Object.values(orbit.SHORT),
                 ...Object.values(orbit.POINTS).flat(), ...Object.values(orbit.OUT), ...Object.values(orbit.FOOTS), orbit.LEAVE];
    for (const en of all) assert.ok(shared[en], `not in i18n/shared.txt: ${en}`);
  });
  test("no visible web text calls the recognition KI/AI (it is SCAN°)", () => {
    const bad = /\b(KI|AI)\b/;
    const vals = [...Object.values(shared).flat()];
    const dir = new URL("../i18n/", import.meta.url);
    for (const f of readdirSync(dir).filter(f => f.endsWith(".js") && f !== "shared.js")) {
      const src = readFileSync(new URL(f, dir), "utf-8");
      for (const m of src.matchAll(/"((?:[^"\\]|\\.)*)"/g)) vals.push(m[1]);
    }
    const src = readFileSync(new URL("../i18n.js", import.meta.url), "utf-8");
    for (const m of src.matchAll(/^\s+\w+: \[("(?:[^"\\]|\\.)*"), ("(?:[^"\\]|\\.)*")/gm)) vals.push(m[1], m[2]);
    for (const v of vals) assert.ok(!bad.test(v), `"KI"/"AI" in a visible text: ${v.slice(0, 80)}`);
  });
});

test("age (legal 03.11.): Full Orbit needs the one-time confirmation – nothing else does, nothing goes to a server", () => {
  const age = orbit.withAge(1762000000.7);
  assert.deepEqual(age, { id: "orbit_age", v: { ok: true, t: 1762000000 } });
  assert.equal(orbit.ageOk(age), true);
  for (const bad of [null, {}, { v: null }, { v: { ok: "yes" } }, { v: { ok: false } }]) assert.equal(orbit.ageOk(bad), false);
  const near = orbit.choose(null, "near"), full = orbit.choose(null, "full");
  assert.equal(orbit.needsAge(near, null), false);          // Near: nothing to confirm
  assert.equal(orbit.needsAge(near, null, "full"), true);   // Full tapped: the row shows, the level stays Near
  assert.equal(orbit.needsAge(full, null), true);           // already on Full: confirm once, everything keeps running
  assert.equal(orbit.needsAge(full, age), false);
  assert.equal(orbit.needsAge(near, age, "full"), false);
  assert.equal(orbit.shareOn(full), true);                  // not confirmed yet does not switch anything off
});
