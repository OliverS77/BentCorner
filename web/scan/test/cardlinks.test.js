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
