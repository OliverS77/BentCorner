// Deck sharing (Oliver 04.12.2026, PC = web: library's desk-deckteilen, labs\_library\deckteilen\TEXTE.md – legal 04.12.
// frei, lead's changes 04.12.): the share chip by the deck's name (05.12.), „Shared with friends“, the friend's DECKS, the deck to look at.
// [English, German]
export default {
  // the chip right behind the deck's name (Oliver/legal 05.12.2026, = PC): what a tap does / what it is now; also title + aria-label.
  // The line „Only your friends see it …“ and legal's 5d sentence behind „More about it“ are gone (legal 05.12.: may go entirely).
  ds_share: ["Share with friends", "Mit Freunden teilen"],
  ds_shared: ["Shared with friends", "Mit Freunden geteilt"],
  ds_decks_head: ["DECKS", "DECKS"],
  ds_binders_head: ["BINDERS", "BINDER"],
  ds_none: ["Isn't sharing a deck with you right now.", "Teilt gerade kein Deck mit dir."],
  ds_cards: ["{n} cards", "{n} Karten"],
  ds_switch_game: ["Switch to {game} to open it", "Wechsle zu {game}, um es zu öffnen"],
  ds_by: ["Shared by {name} · view only", "Geteilt von {name} · nur ansehen"],
  ds_with_you: ["Shared with you", "Mit dir geteilt"],
  ds_with_you_line: ["From {name} · view only – values with your prices (≈).", "Von {name} · nur ansehen – Werte mit deinen Preisen (≈)."],
  ds_back: ["Back", "Zurück"],
  ds_all_cards: ["All cards of this deck", "Alle Karten dieses Decks"],
  ds_from_all: ["Shared with you – from all games", "Mit dir geteilt – aus allen Spielen"],
  // ds_deck, ds_n_decks1, ds_n_decks: in i18n.js (logic/sharing.js composes them)
};
