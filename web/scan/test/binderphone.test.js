// W2 (lead 14.11.2026): the binder on the phone – my collection first when filling, "Post for friends", a friend's
// binder to look at (qbinder.open_friend), the page strip inside the side margins (iOS Safari's back swipe).
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as B from "../logic/binders.js";

const src = f => readFileSync(new URL(f, import.meta.url), "utf-8");

describe("binder on the phone (W2)", () => {
  test("my collection first: one row per print with my count, by name", () => {
    const items = [
      { id: "s1_0", name: "Sol Ring", set: "C21", number: "263", count: 2 },
      { id: "s1_0", name: "Sol Ring", set: "c21", number: "263", count: 1, foil: true },   // same print, another copy
      { id: "s2_0", name: "Sol Ring", set: "cmm", number: "410" },
      { id: "b1_0", name: "Lightning Bolt", set: "2xm", number: "137" },
    ];
    const rows = B.ownPrints(items, "sol");
    assert.deepEqual(rows.map(r => [r.set, r.number, r.mine]), [["c21", "263", 3], ["cmm", "410", 1]]);
    assert.deepEqual(B.ownPrints(items, "  "), []);
    assert.deepEqual(B.ownPrints([], "sol"), []);
  });

  test("a friend's binder: pockets from [set, number, lang, foil, have], gaps stay, have as the friend states it", () => {
    const body = { id: "b7", name: "Commander staples", cols: 3, rows: 3,
                   slots: [["c21", "263", "en", false, 1], null, ["2xm", "137", "de", true], ["xyz", "1", "en", false, 0]] };
    const find = (set, number) => (set === "c21" ? { id: "s1_0", name: "Sol Ring" } : set === "2xm" ? { id: "b1_0", name: "Lightning Bolt" } : null);
    const { b, owned } = B.fromFriend(body, find);
    assert.equal(b.name, "Commander staples");
    assert.equal(b.slots[1], null);
    assert.deepEqual(b.slots[0], { sid: "s1", set: "c21", number: "263", lang: "en", foil: false, name: "Sol Ring" });
    assert.equal(b.slots[2].lang, "de");
    assert.equal(b.slots[3].sid, "");                                  // another game / not in the pack: set + number only
    assert.equal(owned.get(B.ownKey(b.slots[0])), 1);
    assert.equal(owned.has(B.ownKey(b.slots[2])), false);
    assert.equal(owned.has(B.ownKey(b.slots[3])), false);               // have 0
  });

  test("the page: friend route view only, Post for friends in ⋯, my collection before all cards, never written", () => {
    const p = src("../pages/binder.js");
    assert.match(p, /path\[0\] === "friend" && path\.length >= 4/);
    assert.match(p, /data-act="share"/);
    assert.match(p, /SH\.setItem\(c, "binder", b\.id, ctx\.game\.key, true\)/);
    assert.match(p, /if \(fr\) return;   \/\/ a friend's binder is never written/);
    assert.match(p, /B\.ownPrints\(bc\.items, q\)/);
    assert.match(p, /tr\("My collection"\)[\s\S]*tr\("All cards"\)/);
    assert.doesNotMatch(p, /confirm\(|alert\(/);                       // no pop-ups
  });

  test("the friend's profile lists their binders of all games (qtrade_friends.friendProfile)", () => {
    const f = src("../pages/trade-friend.js");
    assert.match(f, /#\/binder\/friend\//);
    assert.match(f, /slot\?\.startsWith\("binder-"\)/);
    const shared = src("../i18n/shared.js");
    assert.match(shared, /"Their shared binders – from all games": \[\s*"Their shared binders – from all games",\s*"[^"]+"/);
    assert.match(shared, /"Post for friends": \[/);
  });

  test("iOS: the page strip stays inside the side margins (Safari's back swipe lives at the screen's edge)", () => {
    const css = src("../css/binder.css");
    assert.match(css, /\.bnd-pages \{[^}]*margin: 14px 0 0;/);
    assert.doesNotMatch(css, /\.bnd-pages \{[^}]*margin: 14px -16px 0;/);
    assert.match(css, /overscroll-behavior-x: contain/);
  });
});

// 22.12.2026: a link with a broken percent sign opens the app (the unknown page leads to the start) instead of stopping it
test("router: a broken percent sign in the address is kept as text", async () => {
  const src = readFileSync(new URL("../router.js", import.meta.url), "utf-8").replace(/^import .*$/m, "");
  const { parse } = await import("data:text/javascript;base64," + Buffer.from(src).toString("base64"));
  assert.deepEqual(parse("#/%E0"), { key: "%E0", path: [], query: {}, hash: "#/%E0" });
  assert.deepEqual(parse("#/decks/a%20b/%zz?tab=main"), { key: "decks", path: ["a b", "%zz"], query: { tab: "main" }, hash: "#/decks/a%20b/%zz?tab=main" });
  for (const p of ["binder", "card", "decks"]) assert.doesNotMatch(readFileSync(new URL(`../pages/${p}.js`, import.meta.url), "utf-8"), /decodeURIComponent/, p);
});
