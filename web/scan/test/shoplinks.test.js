// logic/shoplinks.js against the desktop's cards/shoplinks.market_links (fixture from tools/web_shoplinks_fixture.py):
// the same shops, order, hosts and URLs for every game, app language, settings and foil.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { marketLinks } from "../logic/shoplinks.js";

const CASES = JSON.parse(fs.readFileSync(new URL("./shoplinks.fixture.json", import.meta.url), "utf8"));
test(`shop links parity (${CASES.length} cases)`, () => {
  for (const c of CASES) {
    const got = marketLinks(c.card, { settings: c.settings, appLang: c.app, game: c.game, foil: c.foil });
    assert.deepEqual(got, c.links, JSON.stringify([c.game, c.app, c.settings, c.card.name, c.foil]));
  }
});

import { shopNote, SCRYFALL_NOTE, DIRECT_NOTE } from "../logic/shoplinks.js";
test("shop note: exactly one sentence – Scryfall's purchase_uris or our own links – none without a shown link", () => {
  const links = marketLinks({ name: "Bolt" }, { appLang: "de" });
  assert.equal(shopNote({ name: "Bolt", purchase_uris: { cardmarket: "https://x" } }, links), SCRYFALL_NOTE);
  assert.equal(shopNote({ name: "Bolt" }, links), DIRECT_NOTE);
  assert.equal(shopNote({ name: "Bolt", purchase_uris: { cardmarket: "https://x" } }, []), "");
  assert.equal(shopNote({}, marketLinks({}, {})), "", "no name: no links, no sentence");
});
