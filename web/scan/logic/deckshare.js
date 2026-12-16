// Deck sharing – the pure part of the desktop's collection/deckshare.py: which card is a deck's cover and the euro
// format. (The share image itself is drawn by the page.)

import { pyRound } from "./py.js";

// 1234.5 -> "1.234,50 €"
export function eur(v) {
  const [i, d] = Math.abs(pyRound(v, 2)).toFixed(2).split(".");
  return (v < 0 ? "-" : "") + i.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + d + " €";
}

const price = r => r.eur != null ? r.eur : (r.eur_foil || 0);

// Suggestion without a commander: the most frequent non-land card, on a tie the most expensive.
export function suggestedCover(deck, rows) {
  let best = null;
  for (const c of deck.cards || []) {
    const r = rows[c.sid];
    if (r == null || (c.board || "main") !== "main" || (r.type_line || "").includes("Land")) continue;
    const key = [c.count, price(r) || 0];
    if (best === null || key[0] > best[0][0] || (key[0] === best[0][0] && key[1] > best[0][1])) best = [key, r];
  }
  return best ? best[1] : null;
}

// Cover card(s) of a deck: own choice > commander > suggestion.
export function coverRows(deck, rows) {
  if (deck.cover != null && rows[deck.cover]) return [rows[deck.cover]];
  const cm = (deck.commanders || []).filter(s => rows[s]).map(s => rows[s]);
  if (cm.length) return cm.slice(0, 2);
  const r = suggestedCover(deck, rows);
  return r ? [r] : [];
}
