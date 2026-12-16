// logic/setup.js – first-run steps, who sees them (desktop ui/onboarding.py) · logic/backup.js – the lamp (autobackup)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../logic/setup.js";
import * as B from "../logic/backup.js";

test("setup: a new user sees it, an existing one never, a started one again until done", () => {
  assert.equal(S.due(null, null, null), true);
  assert.equal(S.due(null, { v: { name: "Oliver" } }, null), false);          // has a name: not reset (legal 03.11.)
  assert.equal(S.due(null, { v: { name: "  " } }, { level: "near", asked: true }), false);   // chose a level before
  assert.equal(S.due({ v: "orbit" }, { v: { name: "Oliver" } }, null), true); // left in the middle: back there
  assert.equal(S.due({ v: "done" }, null, null), false);
  assert.equal(S.due({ v: "junk" }, null, null), true);
  // setup 0.9.8 (lead 13.11., library's PC plan): language → home screen → games → name → Orbit → finish (no step);
  // Fassung A (A-5, 04.12.): „have“ after games, only for „I already have Bent°Corner“ (entrySkip leaves out one way)
  assert.deepEqual(S.STEPS, ["lang", "home", "games", "have", "name", "orbit", "finish"]);
  assert.deepEqual(S.entrySkip("new"), ["have"]);
  assert.deepEqual(S.entrySkip("have"), ["name", "orbit"]);
  assert.deepEqual(S.entrySkip(undefined), ["have"]);
  assert.equal(S.current(null), "lang");
  assert.equal(S.current({ v: "done" }), "lang");
  // someone in the middle of the old setup lands on the matching new step – never back at the start
  assert.equal(S.current({ v: "profile" }), "name");
  assert.equal(S.current({ v: "orbit" }), "orbit");
  assert.equal(S.current({ v: "backup" }), "finish");
  assert.equal(S.current({ v: "finish" }), "finish");
  assert.deepEqual(["lang", "home", "games", "name", "orbit", "finish"].map(x => S.next(x, ["have"])), ["home", "games", "name", "orbit", "finish", "done"]);
  // „I already have Bent°Corner“: games → have → finish; back from have: games
  assert.deepEqual(["games", "have"].map(x => S.next(x, ["name", "orbit"])), ["have", "finish"]);
  assert.equal(S.prev("have", ["name", "orbit"]), "games");
  assert.deepEqual(S.counter("have", ["home", "name", "orbit"]), { n: 3, of: 3 });
  // the home screen step left out (installed / nothing to offer): skipped both ways, not counted
  assert.equal(S.next("lang", ["home"]), "games");
  assert.equal(S.prev("games", ["home"]), "lang");
  assert.equal(S.prev("lang"), "lang");
  assert.deepEqual(S.counter("games", ["have"]), { n: 3, of: 5 });
  assert.deepEqual(S.counter("games", ["home", "have"]), { n: 2, of: 4 });
  assert.deepEqual(S.counter("orbit", ["home", "have"]), { n: 4, of: 4 }, "finish is no step");
  assert.deepEqual(S.withStep("finish"), { id: "setup", v: "finish" });
  assert.deepEqual(S.withStep("x"), { id: "setup", v: "done" });
});

test("the home screen page (Oliver 12.12.2026): phones only – iOS Safari, the browser's offer, Chrome's menu; never a PC, never installed", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
  const chromeIos = iphone.replace("Version/18.0", "CriOS/130.0");
  const android = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
  const ipadMac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
  const pcEdge = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0";
  assert.equal(S.homeKind({ ua: iphone }), "ios");
  assert.equal(S.homeKind({ ua: ipadMac, touchMac: true }), "ios", "iPadOS presents itself as a Mac");
  assert.equal(S.homeKind({ ua: ipadMac }), null, "a real Mac: nothing to offer");
  assert.equal(S.homeKind({ ua: chromeIos }), null, "Chrome on iOS: no steps of ours");
  assert.equal(S.homeKind({ ua: android, prompt: true }), "prompt", "the browser offers it: the key");
  assert.equal(S.homeKind({ ua: android }), "android", "no offer: Chrome's three steps");
  assert.equal(S.homeKind({ ua: android.replace("Chrome/130.0.0.0", "Chrome/130.0.0.0 SamsungBrowser/27.0") }), null, "another menu: no steps of ours");
  assert.equal(S.homeKind({ ua: "Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0" }), null);
  assert.equal(S.homeKind({ ua: pcEdge, prompt: true }), null, "a PC offers an install too – no page there");
  assert.equal(S.homeKind({ ua: pcEdge }), null);
  assert.equal(S.homeKind({ ua: iphone, standalone: true }), "installed");
  assert.equal(S.homeKind({ ua: android, prompt: true, standalone: true }), "installed");
  assert.deepEqual(["ios", "prompt", "android", "installed", null].map(S.homeOffered), [true, true, true, false, false]);
  assert.equal(S.HOME_IOS_NOTE, true, "the iPhone's note is on until Oliver's test says the storage is shared");
  assert.equal(S.hintShown, undefined, "the start page's strip went with this page");
});

test("setup 0.9.8: games – several, none preselected, at least one, in the order tapped; MB for the tiles", () => {
  assert.equal(S.gamesOk([]), false);
  assert.equal(S.gamesOk(null), false);
  let p = S.togglePick([], "pokemon");
  p = S.togglePick(p, "mtg");
  assert.deepEqual(p, ["pokemon", "mtg"], "the first tapped is the active one");
  assert.deepEqual(S.togglePick(p, "pokemon"), ["mtg"]);
  assert.equal(S.gamesOk(p), true);
  assert.equal(S.mb(4_350_000), "4.3");
  assert.equal(S.mb(52_600_000), "53");
  assert.equal(S.mb(0), "0.0");
});

test("backup lamp: never saved with data, stale after 14 days with changes, off with the risk", () => {
  const D = 86400000, now = 100 * D;
  assert.equal(B.attention({ newest: 0, now }), "");                                  // nothing personal yet
  assert.equal(B.attention({ newest: now - 5, now }), "never");
  const last = B.withSaved(now - 20 * D);
  assert.deepEqual(last, { id: "backup_last", v: { t: now - 20 * D } });
  assert.equal(B.attention({ last, newest: now - D, now }), "stale");
  assert.equal(B.attention({ last, newest: now - 21 * D, now }), "");                 // nothing changed since
  assert.equal(B.attention({ last: B.withSaved(now - 3 * D), newest: now, now }), ""); // saved recently
  assert.equal(B.attention({ last, risk: B.withRisk(true), newest: now, now }), "");
  assert.equal(B.lamp({ newest: 1, now }), true);
  assert.equal(B.daysSince(last, now), 20);
  assert.equal(B.daysSince(null, now), null);
});
