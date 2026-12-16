// Alternatives to a card – 1:1 from the desktop's cards/alternatives.py. No AI, just from the card data:
// - rules text similarity (shared words and word pairs, the card's own name counts as "~", reminder text in
//   parentheses doesn't count) – finds e.g. "Murder ↔ Hero's Downfall", "Llanowar Elves ↔ Elvish Mystic"
// - same role (ramp, card draw, removal … – the same estimate as in the deck info)
// - same card type, similar mana value
// Categories to toggle on/off (several = all must match): KINDS. Texts stay the desktop's (the page translates).
import { cardRoles } from "./decks.js";
import { deckGame } from "./deckgames.js";

export const KINDS = [["role", "Gleiche Aufgabe"], ["stronger", "Stärker"], ["cheaper", "Günstiger"],
                      ["text", "Ähnlicher Text"], ["type", "Gleicher Kartentyp"], ["mv", "Gleicher Manawert"]];
const STOP = new Set(("a an the of to and or in on at for with your you its it this that is are be as by from each any target " +
                      "may if then until end turn put into onto when whenever").split(" "));
const REMINDER = /\([^)]*\)/g;
const TOKEN = /[a-z~+/0-9{}-]+/g;
const cache = new Map();

function words(r) {
  const key = r.id || r.name;
  const hit = cache.get(key);
  if (hit) return hit;
  let text = String(r.oracle_text || "").toLowerCase();
  const name = String(r.name || "").toLowerCase().split(" // ")[0];
  if (name) text = text.replaceAll(name, "~");
  text = text.replace(REMINDER, " ");
  const toks = (text.match(TOKEN) || []).filter(t => !STOP.has(t));
  const uni = new Set(toks), bi = new Set();
  for (let i = 0; i + 1 < toks.length; i++) bi.add(toks[i] + " " + toks[i + 1]);
  if (cache.size > 60000) cache.clear();
  const out = [uni, bi];
  cache.set(key, out);
  return out;
}
const inter = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n; };
const union = (a, b) => a.size + b.size - inter(a, b);

export function textSim(a, b) {
  const [ua, ba] = words(a), [ub, bb] = words(b);
  if (!ua.size || !ub.size) return 0.0;
  const j1 = inter(ua, ub) / union(ua, ub);
  const j2 = ba.size && bb.size ? inter(ba, bb) / union(ba, bb) : 0.0;
  return 0.4 * j1 + 0.6 * j2;
}

export function price(r) {
  const p = r.eur != null ? r.eur : r.eur_foil;
  return p != null ? Number(p) : null;
}

// -> [score 0..1, Set(categories)] for card r as a replacement for target
export function analyze(target, r, game = "mtg") {
  const g = deckGame(game);
  const tType = g.cardType(target), rType = g.cardType(r);
  const tRoles = new Set(cardRoles(target, tType, game)), rRoles = new Set(cardRoles(r, rType, game));
  const ts = textSim(target, r);
  const roleJ = tRoles.size && rRoles.size ? inter(tRoles, rRoles) / union(tRoles, rRoles) : 0.0;
  const sameType = tType === rType;
  const mvD = Math.abs((target.cmc || 0) - (r.cmc || 0));
  const score = 0.5 * ts + 0.3 * roleJ + 0.1 * (sameType ? 1 : 0) + 0.1 * Math.max(0.0, 1 - mvD / 3);
  const kinds = new Set();
  if (inter(tRoles, rRoles)) kinds.add("role");
  if (ts >= 0.22) kinds.add("text");
  if (sameType) kinds.add("type");
  if (mvD <= 1) kinds.add("mv");
  const pt = price(target), pr = price(r);
  if (pt !== null && pr !== null && pr <= pt * 0.8) kinds.add("cheaper");
  const rt = target.edhrec_rank, rr = r.edhrec_rank;
  if (rr && (!rt || rr < rt * 0.6) && (kinds.has("role") || ts >= 0.15)) kinds.add("stronger");
  return [score, kinds];
}

// Candidates sorted by similarity. wanted: categories that must all match (empty = all alternatives that have anything
// in common with the card at all). -> [[row, score, Set(categories)]]
export function rank(target, rows, wanted = [], excludeNames = [], game = "mtg") {
  const g = deckGame(game);
  const skip = new Set([...excludeNames].map(n => String(n).toLowerCase()).concat(String(target.name || "").toLowerCase()));
  const tLand = g.cardType(target) === "Land";
  const want = [...wanted];
  const out = [];
  for (const r of rows) {
    if (skip.has(String(r.name || "").toLowerCase())) continue;
    if ((g.cardType(r) === "Land") !== tLand) continue;   // lands only against lands
    const [score, kinds] = analyze(target, r, game);
    if (want.length && !want.every(k => kinds.has(k))) continue;
    if (!want.length && score < 0.12 && !kinds.has("role")) continue;   // has nothing to do with the card
    out.push([r, score, kinds]);
  }
  out.sort((a, b) => b[1] - a[1] || (a[0].edhrec_rank || 1e7) - (b[0].edhrec_rank || 1e7));
  return out;
}
