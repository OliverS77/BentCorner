// „Auf {Gerät} wurde ein Schutz-Code eingerichtet.“ (Oliver 13.11.2026, Gordon confirmed; lead: the box's guard.by/t,
// performance' box-guard-by.patch – the same cases as his PC tests): once on every OTHER device, never again, nothing on
// an old box, nothing for a device that joined a group with a code, nothing for the device that set it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as CS from "../logic/codeset.js";
import { noteGuard } from "../logic/sync.js";
import { memStore } from "./fakes.js";

const src = f => readFileSync(new URL("../" + f, import.meta.url), "utf-8");

test("a device that saw its group without a code: the code another device sets is shown once, then never again", async () => {
  const G = memStore();
  await noteGuard(G, { guard: null });                                    // no code yet
  assert.equal(await CS.seenOf(G), 0);
  await noteGuard(G, { guard: { set: true, salt: "s", t: 1800000000, by: "dA" } });
  assert.deepEqual((await G.get("settings", "sync_guard")).v, { set: true, request: null, salt: "s", t: 1800000000, by: "dA", gt: 1800000000 });
  assert.deepEqual(await CS.pending(G, "dB"), { by: "dA", t: 1800000000 });
  await CS.markSeen(G, 1800000000);                                       // the page drew it
  assert.equal(await CS.pending(G, "dB"), null, "once");
  await noteGuard(G, { guard: { set: true, salt: "s", t: 1800000000, by: "dA" } });
  assert.equal(await CS.pending(G, "dB"), null, "also after the next exchange / a restart");
});

test("the device that set the code: nothing (taken over silently)", async () => {
  const G = memStore();
  await noteGuard(G, { guard: null });
  await noteGuard(G, { guard: { set: true, t: 1800000100, by: "dA" } });
  assert.equal(await CS.pending(G, "dA"), null);
  assert.equal(await CS.seenOf(G), 1800000100);
});

test("joined or restored into a group with a code: the code is no news", async () => {
  const G = memStore();
  await noteGuard(G, { guard: { set: true, t: 1800000000, by: "dA" } });  // the first thing it ever saw: a code
  assert.equal(await CS.pending(G, "dC"), null);
  assert.equal(await CS.seenOf(G), 1800000000);
  // D: signing in with the account key – the first guard it sees is taken over the same way (noteGuard above)
  assert.ok(src("logic/backupplan.js").includes('"guard_seen_t"'), "a new ID never inherits the mark");
});

test("an old box (no by / t): never a line, and the later upgrade doesn't announce an old code", async () => {
  const G = memStore();
  await noteGuard(G, { guard: { set: true, salt: "s" } });                // a code, the box names nobody
  assert.equal(await CS.pending(G, "dB"), null);
  assert.equal(await CS.seenOf(G), null, "stays unset");
  await noteGuard(G, { guard: { set: true, salt: "s", t: 1700000000, by: "dA" } });   // the box upgraded: the same old code
  assert.equal(await CS.pending(G, "dB"), null, "taken over silently");
});

test("D (lead 09.12., PC = web): no „… wurde ein Konto-Schlüssel eingerichtet“ line on Your devices, no pulse for it", () => {
  const s = src("pages/devices.js");
  assert.doesNotMatch(s, /dl_code_set|dl-codeset|csShown|codeset\.js/);
  assert.doesNotMatch(src("profilemenu.js"), /codeSetNews|codeset\.js/);
});

test("the setter gone (not in the list a day after the code): seen without a word, the button stops pulsing (lead 14.11.)", async () => {
  const G = memStore();
  await noteGuard(G, { guard: null });
  await noteGuard(G, { guard: { set: true, salt: "s", t: 1800000000, by: "dA" } });
  const at = s => (1800000000 + s) * 1000;
  // the setter's row not here yet, right after: still waiting (its record comes with the next exchange)
  assert.deepEqual(await CS.pending(G, "dB", { rids: ["dB"], now: at(600) }), { by: "dA", t: 1800000000 });
  // in the list: shown as before, whatever the time
  assert.deepEqual(await CS.pending(G, "dB", { rids: ["dB", "dA"], now: at(3 * 86400) }), { by: "dA", t: 1800000000 });
  // without a list (an error reading it): nothing decided
  assert.deepEqual(await CS.pending(G, "dB", { rids: null, now: at(3 * 86400) }), { by: "dA", t: 1800000000 });
  // a day later and still not in the list: gone – taken as seen, never shown
  assert.equal(await CS.pending(G, "dB", { rids: ["dB"], now: at(CS.GONE_AFTER_S + 1) }), null);
  assert.equal(await CS.seenOf(G), 1800000000);
  assert.equal(await CS.pending(G, "dB", { rids: ["dB", "dA"], now: at(CS.GONE_AFTER_S + 2) }), null, "never again");
});
