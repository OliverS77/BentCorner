// Card images are never cut at the artist/© line and never filtered (legal 15.11.2026, Scryfall's image rules – all
// games alike): no filter (grayscale, blur, saturate, hue-rotate, sepia …) and no zoom (transform/scale) on a rule that
// styles a card picture; the 4:3 tiles (decks, profile binders, lists) show the WHOLE card (object-fit: contain).
// Plain CSS text, comments removed – nothing runs in a browser here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SCAN = fileURLToPath(new URL("../", import.meta.url));   // web/scan/
const sheets = [join(SCAN, "ui.css"), ...readdirSync(join(SCAN, "css")).filter(n => n.endsWith(".css")).map(n => join(SCAN, "css", n))];

// [selector, declarations] of every rule (comments out; @media blocks flattened – good enough for this check)
function rules(text) {
  const css = text.replace(/\/\*[\s\S]*?\*\//g, "");
  const out = [];
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) out.push([m[1].trim(), m[2]]);
  return out;
}
const ALL = sheets.flatMap(f => rules(readFileSync(f, "utf-8")).map(([sel, body]) => ({ f, sel, body })));

// the selectors that hold card pictures (the tile frames and their <img>) – lead 15.11. list
const CARD = /\.(dk-art|pk|pf-bart|tr-art|thumb|tile \.img|ct \.img|lc-img|cmp-img|cd-pinimg|cd-pic|pst-img)\b/;
const decl = (body, prop) => (body.match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, "i")) || [])[1]?.trim() ?? null;

test("no filter and no zoom on card pictures", () => {
  const bad = [];
  for (const { f, sel, body } of ALL) {
    if (!CARD.test(sel)) continue;
    if (/\.secret\b/.test(sel)) continue;                 // the code picture of ui.secret(), no card
    const filter = decl(body, "filter"), tf = decl(body, "transform");
    if (filter && filter !== "none") bad.push(`${sel}: filter ${filter}`);
    // the card frames may lift/press (scale on the whole pocket/tile button), the picture inside never zooms
    if (/\bimg\b/.test(sel) && tf && tf !== "none") bad.push(`${sel}: transform ${tf}`);
  }
  assert.deepEqual(bad, []);
});

test("the 4:3 tiles show the whole card", () => {
  // binder tiles under Lists too, list tiles on the Orbit page too (29.11.2026): one rule for both pages each
  for (const want of ["#page-decks .dk-art img", ":is(#page-profile, #page-trade) .pf-bart img", ":is(#page-trade, #page-orbit) .tr-art img"]) {
    const r = ALL.find(x => x.sel === want);
    assert.ok(r, want);
    assert.equal(decl(r.body, "object-fit"), "contain", want);
    assert.equal(decl(r.body, "max-width"), "100%", want);
    assert.equal(decl(r.body, "max-height"), "100%", want);
    assert.equal(decl(r.body, "object-position"), null, want);   // no "top of the card" crop any more
  }
});

test("a missing card in the binder is only fainter", () => {
  const r = ALL.find(x => x.sel === ".pk.miss .img");
  assert.ok(r);
  assert.equal(decl(r.body, "filter"), null);
  assert.ok(Number(decl(r.body, "opacity")) < 1);
});
