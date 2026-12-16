// Deck sharing (Oliver 04.12.2026; PC = web, format: labs\_library\deckteilen\FORMAT.md – library's PC model):
// the owner switches ONE deck on with the chip by its name (deck.shared, off by default); all shared decks of a game go as ONE post
// „decks“ through the mailbox (box.py: at most 20 posts per address). The friend keeps the post per game in the
// collection "friend_decks" (key = the owner's address) – only on this device: never into a backup file, never synced
// (legal 04.12.), gone when the sharing ends.
//   packOf(decks, rows)        -> the post {v: 1, kind: "decks", decks: [...]} of the shared decks (the format, nothing more)
//   readPost(body)             -> the decks of a post (unknown fields left out) | null (v > 1 or not a decks post)
//   cardCount(entry)           -> main + commanders (what the friend's tile says: „{n} cards“)
//   toDeck(entry, cards, ...)  -> a deck in the app's model to look at ({id, name, format, commanders, cards, …})
//   friendDecks(storeOf, game, code) · keepFriendDecks(...) · dropFriendDecks(...)   the copy here
import { resolve } from "./importresolve.js";

export const SLOT = "decks";
export const COLL = "friend_decks";
export const NAME_MAX = 60;
const BOARDS = new Set(["main", "side", "maybe"]);

const setOf = r => String(r?.set_code ?? r?.set ?? "").toLowerCase();
const numOf = r => String(r?.number ?? r?.collector_number ?? "");

// the owner's side: rows = {sid: card row}; a card without its row (pack not ready) can't be named – left out
export function packOf(decks, rows) {
  const out = [];
  for (const d of decks || []) {
    if (!d || !d.shared) continue;
    const cmd = (d.commanders || []).map(s => rows[s]).filter(Boolean).map(r => [setOf(r), numOf(r)]);
    const cards = [];
    for (const c of d.cards || []) {
      const r = rows[c.sid], board = c.board || "main";
      if (!r || !BOARDS.has(board)) continue;
      cards.push([setOf(r), numOf(r), Math.max(1, Math.trunc(Number(c.count) || 1)), board]);
    }
    out.push({ id: String(d.id), name: String(d.name || "").slice(0, NAME_MAX), format: d.format ?? null, commanders: cmd, cards });
  }
  return { v: 1, kind: "decks", decks: out };
}

const str = v => (typeof v === "string" ? v : v == null ? "" : String(v));
// the friend's side: only what the format names, cleaned; a newer format (v > 1) isn't shown (an older app)
export function readPost(body) {
  if (!body || typeof body !== "object" || body.kind !== "decks" || body.v !== 1 || !Array.isArray(body.decks)) return null;
  const out = [];
  for (const d of body.decks.slice(0, 500)) {
    if (!d || typeof d !== "object" || !d.id) continue;
    const pair = x => Array.isArray(x) && x.length >= 2 ? [str(x[0]).toLowerCase(), str(x[1])] : null;
    const commanders = (Array.isArray(d.commanders) ? d.commanders : []).map(pair).filter(Boolean).slice(0, 4);
    const cards = (Array.isArray(d.cards) ? d.cards : []).filter(x => Array.isArray(x) && x.length >= 4 && BOARDS.has(x[3]))
      .slice(0, 2000).map(x => [str(x[0]).toLowerCase(), str(x[1]), Math.max(1, Math.min(999, Math.trunc(Number(x[2]) || 1))), x[3]]);
    out.push({ id: str(d.id).slice(0, 64), name: str(d.name).slice(0, NAME_MAX), format: typeof d.format === "string" ? d.format : null,
               commanders, cards });
  }
  return out;
}

export const cardCount = e => (e.commanders || []).length +
  (e.cards || []).filter(c => c[3] === "main").reduce((n, c) => n + c[2], 0);

// a shared deck in the app's model, its cards found in this device's card pack by set + number (like an import);
// what isn't found stays out (and is counted in .unknown)
export function toDeck(e, cards, { by = "", code = "", game = "mtg" } = {}) {
  const sidOf = new Map();
  const want = [...(e.commanders || []), ...(e.cards || [])];
  const hits = resolve(want.map(([s, n]) => [s, n, "en", 0, 1, ""]), cards, { game, fits: true }).ok;
  // resolve keeps the order of what it found; look each up again by set + number
  for (const h of hits) if (h.card) sidOf.set(`${setOf(h.card)}|${numOf(h.card)}`, h.card.id);
  const sid = (s, n) => sidOf.get(`${s}|${n}`) || null;
  let unknown = 0;
  const commanders = [];
  for (const [s, n] of e.commanders || []) { const x = sid(s, n); if (x) commanders.push(x); else unknown++; }
  const list = [];
  for (const [s, n, count, board] of e.cards || []) {
    const x = sid(s, n);
    if (!x) { unknown += count; continue; }
    const have = list.find(c => c.sid === x && c.board === board);
    if (have) have.count += count; else list.push({ sid: x, count, board });
  }
  return { id: e.id, name: e.name, format: e.format, commanders, cards: list, tokens: {}, notes: "",
           shared_by: by, shared_code: code, view_only: true, unknown };
}

// ---------- the copy on this device ----------
export async function friendDecks(storeOf, game, code) {
  const doc = await storeOf(game).get(COLL, code).catch(() => null);
  return doc && Array.isArray(doc.decks) ? doc.decks : [];
}
// every friend's decks of all games: [{game, code, decks}]
export async function allFriendDecks(storeOf, games) {
  const out = [];
  for (const g of games) for (const d of await storeOf(g).all(COLL).catch(() => [])) if (d?.decks?.length) out.push({ game: g, code: d.id, decks: d.decks, t: d.t || 0 });
  return out;
}
export async function keepFriendDecks(storeOf, game, code, decks, t = 0) {
  if (!decks.length) return dropFriendDecks(storeOf, game, code);
  await storeOf(game).put(COLL, { id: code, t, decks });
}
// the sharing ended (board_gone, friend removed or blocked, Full Orbit left): the copy goes – nothing stays to see
export async function dropFriendDecks(storeOf, game, code) {
  try { await storeOf(game).del(COLL, code); } catch (e) { /* not there */ }
}
