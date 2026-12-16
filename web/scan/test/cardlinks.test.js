// logic/cardlinks.js – the card page's "Links" for Magic (lead 03.11.): only addresses that follow cleanly from the print
import test from "node:test";
import assert from "node:assert/strict";
import { cardLinks, edhrecSlug } from "../logic/cardlinks.js";

test("EDHREC slug from the name – or none", () => {
  assert.equal(edhrecSlug("Urza's Saga"), "urzas-saga");
  assert.equal(edhrecSlug("Ragavan, Nimble Pilferer"), "ragavan-nimble-pilferer");
  assert.equal(edhrecSlug("Death-Priest of Myrkul"), "death-priest-of-myrkul");
  assert.equal(edhrecSlug("Delver of Secrets // Insectile Aberration"), null);
  assert.equal(edhrecSlug("Lim-Dûl's Vault"), null);
  assert.equal(edhrecSlug("Ach! Hans, Run!"), null);
});

test("Scryfall, Gatherer, EDHREC – Magic only", () => {
  assert.deepEqual(cardLinks({ set: "MH2", number: "138", name: "Ragavan, Nimble Pilferer" }, "mtg"), [
    ["Scryfall", "https://scryfall.com/card/mh2/138"],
    ["Gatherer", "https://gatherer.wizards.com/search?searchTerm=Ragavan%2C%20Nimble%20Pilferer"],
    ["EDHREC", "https://edhrec.com/cards/ragavan-nimble-pilferer"]]);
  assert.deepEqual(cardLinks({ set: "isd", number: "51a", name: "Delver of Secrets // Insectile Aberration" }, "mtg"),
    [["Scryfall", "https://scryfall.com/card/isd/51a"]]);
  assert.deepEqual(cardLinks({ set: "sv1", number: "1", name: "Pikachu" }, "pokemon"), []);
  assert.deepEqual(cardLinks(null, "mtg"), []);
});

test("z14 N2: a pure link source in sources_off loses its link – the others stay", () => {
  const card = { set: "MH2", number: "138", name: "Ragavan, Nimble Pilferer" };
  assert.deepEqual(cardLinks(card, "mtg", k => k === "edhrec").map(l => l[0]), ["Scryfall", "Gatherer"]);
  // spellbook / edhtop16 off: no link of theirs on the card page, EDHREC stays
  assert.deepEqual(cardLinks(card, "mtg", k => k === "spellbook" || k === "edhtop16").map(l => l[0]), ["Scryfall", "Gatherer", "EDHREC"]);
  // only pure link sources count: Scryfall off is a data source (its own rules), the plain link stays
  assert.deepEqual(cardLinks(card, "mtg", k => k === "scryfall").map(l => l[0]), ["Scryfall", "Gatherer", "EDHREC"]);
});

test("z14 N2: the link sources are real keys of games/sources.json, with the real off-state", async () => {
  const { LINK_SOURCES } = await import("../logic/cardlinks.js");
  const SOURCES = (await import("../logic/sources.js")).default;
  for (const k of LINK_SOURCES) assert.ok(SOURCES[k], k);
  const Off = await import("../logic/off.js");
  Off.set({ games_off: {}, sources_off: { edhrec: { de: "aus", en: "off" } } });
  try {
    assert.ok(!cardLinks({ set: "mh2", number: "1", name: "Urza's Saga" }, "mtg", Off.sourceOff).some(l => l[0] === "EDHREC"));
  } finally { Off.set({}); }
});
