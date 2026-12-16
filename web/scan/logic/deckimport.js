// Deck import via link – the pure part of the desktop's collection/deckimport.py: is it a link, and the text format
// a fetched list is turned into (the normal import, decks.parseText, reads it). Fetching stays on the desktop
// (Moxfield/Archidekt only with permission, other sites via Commander Spellbook) – the web app never asks third
// parties directly; on the phone a pasted link gets `askText(site)`.
import { parseText, TRAILING_PRINT, newDeck, addCard, save as saveDeck } from "./decks.js";
import { resolve, guardItems } from "./importresolve.js";
import { verdict, dbOf } from "./importguard.js";

export const ALLOWED = { moxfield: false, archidekt: false };
const MOX = /moxfield\.com\/decks\/([\w-]+)/i;
const ARCH = /archidekt\.com\/(?:api\/)?decks\/(\d+)/i;

export const isUrl = text => /^\s*(https?:\/\/)?(www\.)?[\w-]+\.[\w.-]+\/\S+\s*$/.test(text || "");

// Which site a link is from: "Moxfield" | "Archidekt" | "" (others)
export function site(url) {
  if (MOX.test(url || "")) return "Moxfield";
  if (ARCH.test(url || "")) return "Archidekt";
  return "";
}

// The desktop's message when a site doesn't allow fetching ({} = the site; shown through tr())
export const ASK = "{} only allows other programs to fetch decks with permission – until then: copy the deck there " +
                   "as text via “Export” and paste it here.";
export const askText = name => ASK.replace("{}", name);

export function line(n, name, setCode = null, number = null) {
  return `${n} ${name}` + (setCode && number ? ` (${setCode.toUpperCase()}) ${number}` : "");
}

// [[title, lines]] -> text with the section headings ("Commander", "Deck", "Sideboard", "Maybeboard")
export function text(sections) {
  const out = [];
  for (const [title, lines] of sections) if (lines.length) out.push(title, ...lines, "");
  return out.join("\n").trim();
}

// ---------- importing a text list as a deck (the desktop's DeckPage.import_from) ----------
// The lines (decks.parseText) are found like the collection import (logic/importresolve.js = carddb's lookups): the
// exact print for "Name (SET) NR", the set for "Name (SET)", otherwise the name (the newest normal print) – a line whose
// set or ID this game doesn't know only by name when the list as a whole is this game's (importguard). Not found as a
// whole: Pokémon TCG Live's "Name SET NR" by the name in front, a bare card ID ("4xOP01-016") by its ID. Without an exact
// print your own printing goes in when you have one (owned_pref). Commander lines become the commanders.
// The web pack has no set abbreviations (the desktop's set_ext.abbr): "Pikachu ex OBF 63" takes the newest print of
// the name – as the desktop does with a card database without that table.
export function resolveDeckLines(parsed, cards, { game = "mtg", own = null } = {}) {
  const row = ([count, name, set, number]) => [set || "", number || "", "en", false, count, name, ""];
  // the list as a whole: is it this game's? (importguard on every line, once – like import_from's verdict)
  const fits = cards?.pack ? verdict(guardItems(parsed.map(row)), { [game]: dbOf(cards) }, game).fits : false;
  const one = r => resolve([r], cards, { game, fits }).ok[0]?.card || null;
  return parsed.map(([count, name, set, number, board]) => {
    let r = one(row([count, name, set, number]));
    if (!r) {   // not found as a whole
      const m = TRAILING_PRINT.exec(name);
      if (m) r = one(row([count, m[1], "", ""]));
      if (!r) r = cards.get(name + "_0") || cards.get(name) || null;   // "OP01-016": the ID stands in for the name
    }
    if (r && !(set && number) && own && !own.id[String(r.id).replace(/_\d+$/, "")] && own.pref[r.name]) {
      r = cards.get(own.pref[r.name] + "_0") || cards.get(own.pref[r.name]) || r;
    }
    return { count, name, board, row: r };
  });
}

export function buildDeck({ name, format, text, game = "mtg", cards, own = null, folder = null, title = "Imported deck" }) {
  const parsed = parseText(text);
  const lines = resolveDeckLines(parsed, cards, { game, own });
  const deck = newDeck(String(name || "").trim() || title, format, game);
  if (folder) deck.folder = folder;
  const missing = [];
  for (const x of lines) {
    if (!x.row) { missing.push(x.name); continue; }
    const sid = String(x.row.id).replace(/_\d+$/, "");
    if (x.board === "commander") deck.commanders.push(sid);
    else addCard(deck, sid, x.count, x.board);
  }
  deck.updated = Date.now() / 1000;   // filled just now (newest in lists sorted by "last changed")
  return { deck, missing };
}

// The import as the Import page's "Deck list" calls it (ports, Nr. 11) – builds, saves, returns {deck, missing}.
// opts: {name, format, text, game, cards (cards.js Cards: ctx.cards.raw()), own (deckpage.ownedMaps of the collection),
// folder (the Decks page's open folder, settings deck_folder), title (tr("Imported deck"))}
export async function importDeck(store, opts) {
  const out = buildDeck(opts);
  await saveDeck(store, out.deck);
  return out;
}
