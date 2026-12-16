// Texts of the Play page (pages/play.js) – [English, German]. Whole desktop texts come through tr() (i18n/shared.txt);
// these are the composed ones, with "tap" where the desktop says "click" (German as locales/de.py, "anklicken" → "antippen").
export default {
  // the desktop's "Test your decks – soon against friends too" without the promise (lead 03.11.: nothing "soon")
  pl_tagline: ["Test your decks.", "Teste deine Decks."],
  pl_turn: ["Turn {n}", "Zug {n}"],
  pl_in_library: ["{n} cards in the library", "{n} Karten in der Bibliothek"],
  pl_in_library1: ["1 card in the library", "1 Karte in der Bibliothek"],
  pl_to_bottom: ["Tap {n} card(s) in your hand to put them on the bottom", "{n} Karte(n) auf der Hand antippen, um sie unter die Bibliothek zu legen"],
  pl_choose_bottom: ["Tap the cards to put on the bottom ({n} chosen) – then “Done”", "Karten antippen, die unter das Deck sollen ({n} gewählt) – dann „Fertig“"],
  pl_swapped: ["Mulligan: {n} card(s) swapped", "Mulligan: {n} Karte(n) getauscht"],
  pl_no_basic: ["{n}× no Basic Pokémon – your opponent may draw {n} extra", "{n}× kein Basis-Pokémon – dein Gegner darf {n} zusätzlich ziehen"],
  pl_mulligans: ["Mulligan {n}×", "Mulligan {n}×"],
  pl_mulligan: ["Mulligan", "Mulligan"],
  pl_take_prize: ["Take this card onto your hand", "Diese Karte auf die Hand nehmen"],
};
