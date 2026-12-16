// ⑧ (lead 14.11.2026): where the card pack is missing („All cards“, Advanced search, Set completion) the note says why
// and has one key „Load card data“ – it loads ONLY on a tap, never by itself in a loop, and shows that it loads. The
// real round (blocked /dl/web, offline, a tap that loads) runs in the picture tour; here the rules in the code.
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = f => readFileSync(new URL(f, import.meta.url), "utf-8");
const gd = src("../gamedata.js"), note = src("../packnote.js"), state = src("../packstate.js"), i18n = src("../i18n.js");

describe("card data note + „Load card data“ (⑧)", () => {
  test("the note needs no stores: it imports packstate.js, not gamedata.js", () => {
    assert.doesNotMatch(note, /from "\.\/gamedata\.js"/);
    assert.match(note, /from "\.\/packstate\.js"/);
  });

  test("the three places use the one note", () => {
    assert.match(src("../lib.js"), /return packNoteHtml\("lib_all_nopack"\);/);
    assert.match(src("../lib-adv.js"), /packNoteHtml\("adv_nopack", " advnote"\)/);
    assert.match(src("../lib-sets.js"), /packNoteHtml\("sets_nopack", " advnote"\)/);
  });

  test("loading again only on a tap: no timer, no retry loop in the note or the loader", () => {
    assert.doesNotMatch(note, /setTimeout|setInterval/);
    assert.match(note, /if \(!b \|\| b\.disabled\) return;\s*dispatchEvent\(new CustomEvent\("bc-packload"\)\);/);
    assert.match(gd, /addEventListener\("bc-packload", \(\) => \{ packLoad\(\); \}\);/);   // the only way in: the tap's event
    assert.doesNotMatch(state, /setTimeout|setInterval/);
    const loader = gd.slice(gd.indexOf("export async function packLoad"), gd.indexOf("// Orbit (legal 02.11.)"));
    assert.doesNotMatch(loader, /setTimeout|setInterval/);
    assert.match(loader, /if \(packStatus\(\)\.state === "loading"\) return packStatus\(\);/);   // a second tap while loading does nothing
  });

  test("why: failed (offline / busy / error) vs. no pack on the server (then no key)", () => {
    assert.match(gd, /setPack\(data \? "ok" : held \? "held" : web \? "none" : "failed", held \? Off\.sourceName\(held\) : data \|\| web \? "" : packWhy\(\)\);/);
    // z14: a data source off / the game off – a note without a key (nothing to load)
    assert.match(note, /if \(s\.state === "held"\) return `<div class="packnote\$\{cls\}"><p>\$\{esc\(tr\("New data from \{source\} is off for now\. You see the last state\."/);
    assert.match(note, /if \(s\.state === "off"\) return/);
    assert.match(gd, /cards\.ready\.catch\(e => \{ cards = null; if \(game === active\) setPack\("failed", packWhy\(e\)\); goneOff\(game, e\); \}\);/);   // + a 410: off (pokemon-410)
    assert.match(note, /if \(s\.state === "none"\) return `<div class="packnote\$\{cls\}"><p>\$\{esc\(t\("pack_none"\)\)\}<\/p><\/div>`;/);
    assert.match(note, /disabled aria-busy/);   // while loading: the key says so and can't be tapped twice
  });

  test("texts EN + DE; the offline text doesn't promise a load by itself", () => {
    for (const k of ["pack_load", "pack_loading", "pack_why_offline", "pack_why_busy", "pack_why_error", "pack_none"]) {
      assert.match(i18n, new RegExp(`${k}: \\["[^"]+", "[^"]+"\\]`), k);
    }
    assert.match(i18n, /pack_why_offline: \["[^"]*tap “Load card data”/);
    assert.match(i18n, /„Kartendaten laden“ tippen\."\]/);
  });
});
