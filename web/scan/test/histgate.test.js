// z14 + price history (16.12.2026): the history asks nothing while the game's prices or the source it is written from
// are switched off (logic/pricehist.js gate on logic/off.js); the chart box then shows legal's sentence (opts.offText).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const Off = await import("../logic/off.js");
const PH = await import("../logic/pricehist.js");
const W = { de: "x", en: "x" };
const src = rel => readFileSync(fileURLToPath(new URL("../" + rel, import.meta.url)), "utf-8").replace(/\r\n/g, "\n");

test("the gate: prices off or the history's source off – not allowed; on – allowed as before", () => {
  Off.set({ games_off: {} });
  assert.equal(PH.histAllowed({ priced: true, game: "mtg" }), true);
  Off.set({ games_off: {}, prices_off: { mtg: W } });
  assert.equal(PH.histAllowed({ priced: true, game: "mtg" }), false);
  assert.equal(PH.histAllowed({ priced: true, game: "pokemon" }), true, "another game untouched");
  for (const [game, source] of Object.entries(PH.HIST_SOURCE)) {
    Off.set({ games_off: {}, sources_off: { [source]: W } });
    assert.equal(PH.histAllowed({ priced: true, game }), false, `${game}: ${source} off`);
  }
  Off.set({ games_off: {}, sources_off: { mtgjson: W } });
  assert.equal(PH.histAllowed({ priced: true, game: "mtg" }), true, "the web history is not from MTGJSON");
  Off.set({ games_off: {} });
});

test("wired: the chart shows the sentence, the card page passes it only for prices switched off", () => {
  assert.match(src("pages/pricechart.js"), /if \(!opts\.allowed\) \{ box\.innerHTML = opts\.offText \? `<p class="cd-fine ph-none">\$\{esc\(opts\.offText\)\}<\/p>` : ""; return; \}/);
  assert.match(src("pages/card.js"), /offText: priced && !gameOff\(g\) && histOff\(g\) \? tr\("Prices for \{game\} are off for now\."/);
});
