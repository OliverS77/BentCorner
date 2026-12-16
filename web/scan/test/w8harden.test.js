// review W8 (ports 10.11.): hardening that isn't exploitable today – a deck row's count is a number, a legality class
// only a plain word, a card's own shop links only https://.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as S from "../logic/shoplinks.js";

const src = f => readFileSync(new URL("../" + f, import.meta.url), "utf-8");

test("shop links: a javascript:/data: link from the card data -> the search instead; https stays", () => {
  const fn = S.marketLinks || S.links || S.market_links;
  assert.equal(typeof fn, "function", Object.keys(S).join(","));
  const card = u => ({ name: "Lightning Bolt", set_name: "M10", purchase_uris: { cardmarket: u, tcgplayer: u } });
  const urls = l => Object.fromEntries(l.map(x => [x.key, x.url]));
  const bad = urls(fn(card("javascript:alert(1)"), {}, "en", "mtg", false));
  assert.match(bad.cardmarket, /^https:\/\/www\.cardmarket\.com\//);
  assert.match(bad.tcgplayer, /^https:\/\/www\.tcgplayer\.com\//);
  const good = urls(fn(card("https://www.cardmarket.com/en/Magic/Products/Singles/M10/Lightning-Bolt"), {}, "en", "mtg", false));
  assert.equal(good.cardmarket, "https://www.cardmarket.com/en/Magic/Products/Singles/M10/Lightning-Bolt");
});

test("deck row count and legality class wired as plain values", () => {
  assert.match(src("pages/decks.js"), /<span class="dk-n">\$\{Math\.trunc\(Number\(x\.count\)\) \|\| 0\}×/);
  assert.match(src("cardmore.js"), /class="lg \$\{\/\^\[a-z_\]\+\$\/\.test\(v\) \? v : ""\}"/);
});
