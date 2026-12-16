// "Remove automatically when scanning" per wishlist (lead 14.11., like the desktop's trade.scan_removes /
// set_scan_remove, qtquick ebfa9e5e): default on, stored as scan_keep: true only when off, kept through a save.
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as trade from "../logic/trade.js";
import { Trade, scanRemoves } from "../logic/trade.js";
import { memStore } from "./fakes.js";

describe("scan_keep (wishhit, per list)", () => {
  test("default on, stored only when off", async () => {
    const st = memStore();
    let t = await Trade.load(st);
    const lid = t.addList("wish", "Commander");
    assert.equal(scanRemoves(t.lists("wish").find(x => x.id === lid)), true);
    assert.equal(scanRemoves(t.lists("wish").find(x => x.id === trade.MAIN_WISH)), true);
    assert.equal(scanRemoves(undefined), true);
    t.setScanRemove(lid, false);
    assert.equal(t.lists("wish").find(x => x.id === lid).scan_keep, true);
    await t.save();
    t = await Trade.load(st);                                                  // kept in the store
    assert.equal(scanRemoves(t.lists("wish").find(x => x.id === lid)), false);
    assert.equal(scanRemoves(t.lists("wish").find(x => x.id === trade.MAIN_WISH)), true);   // the other list untouched
    t.setScanRemove(lid, true);
    assert.equal("scan_keep" in t.lists("wish").find(x => x.id === lid), false);   // no field = on
  });

  test("only wishlists", async () => {
    const t = await Trade.load(memStore());
    const have = t.addList("have", "Trade");
    t.setScanRemove(have, false);
    assert.equal("scan_keep" in t.lists("have").find(x => x.id === have), false);
  });

  test("the menu: key only on wishlists, dimmed when off, text in German", () => {
    const src = readFileSync(new URL("../lib-lists.js", import.meta.url), "utf-8");
    assert.match(src, /if \(x\.kind === "wish"\) \{[\s\S]*?data-act="scan"/);
    const css = readFileSync(new URL("../css/lib-adv.css", import.meta.url), "utf-8");
    assert.match(css, /#lib-lists \.lkeys \.key\.scan:not\(\.on\) \{ color: var\(--dim\); \}/);
    const shared = readFileSync(new URL("../i18n/shared.js", import.meta.url), "utf-8");
    assert.match(shared, /"Remove automatically when scanning": \[\s*"Remove automatically when scanning",\s*"Beim Scannen automatisch entfernen"/);
  });
});
