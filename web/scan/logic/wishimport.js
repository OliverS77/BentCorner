// Wishlist from pasted lines or a file – port of ui/importview.py do_wishlist / pick_wishlist. No DOM.
//   parseWishText(text)            -> [{n, name, set}]   "2 Sol Ring", "1x Arcane Signet (CMM) 410"; the headers deck /
//                                     commander / sideboard / maybeboard are skipped, "(SET) nr" only keeps the set
//   wishRows(lines)                -> tradefile rows [set, "", "en", 0, n, name] for importguard / importresolve
//   realNames(lines, one, hasData) -> [{n, name} | null] the card's real name per line (null = not found)
//   addWishes(items, found, now)   -> {items, added} into the main wishlist: a name already on it gets max(count)
//   fileToWishText(parsed)         -> text for the field (pick_wishlist: a Bent°Corner file's cards, else its rows)
import { MAIN_WISH } from "./trade.js";

const NUM = /^\s*(\d+)\s*[xX]?\s+(.+)$/;                                   // importview._NUM
const SET_TAIL = /\s*\(([A-Za-z0-9]{2,6})\)\s*[\p{L}\p{N}_\-★]*\s*$/u;      // "(SET) 123" at the end
const HEADERS = new Set(["deck", "commander", "sideboard", "maybeboard"]);
const stripChars = (s, chars) => { let a = 0, b = s.length; while (a < b && chars.includes(s[a])) a++; while (b > a && chars.includes(s[b - 1])) b--; return s.slice(a, b); };

export function parseWishText(text) {
  const out = [];
  for (const raw of String(text || "").split(/\r\n|\r|\n/)) {
    const st = raw.trim(), m = SET_TAIL.exec(st);
    const line = m ? st.slice(0, m.index) : st;
    if (!line || HEADERS.has(stripChars(line.toLowerCase(), "/#: "))) continue;
    const n = NUM.exec(line);
    out.push({ n: n ? parseInt(n[1], 10) : 1, name: n ? n[2].trim() : line, set: m ? m[1] : "" });
  }
  return out;
}

export const wishRows = lines => lines.map(l => [l.set, "", "en", 0, l.n, l.name]);

// one: row -> resolve's result for that single row ({ok, missing}); each line on its own like carddb.by_names per name
export function realNames(lines, one, hasData = true) {
  if (!hasData) return lines.map(l => ({ n: l.n, name: l.name }));   // no card data: the names as written (desktop)
  return lines.map(l => { const x = one(wishRows([l])[0]).ok[0]; return x ? { n: l.n, name: x.card.name } : null; });
}

export function addWishes(items, found, now = Date.now() / 1000) {
  items = items.map(w => ({ ...w }));
  let added = 0;
  for (const f of found) {
    if (!f) continue;
    const hit = items.find(w => w.name === f.name && (w.list || MAIN_WISH) === MAIN_WISH);
    if (hit) hit.count = Math.max(parseInt(hit.count ?? 1, 10) || 1, f.n);
    else items.push({ name: f.name, count: f.n, set: null, number: null, note: "", added: now });
    added++;
  }
  return { items, added };
}

export function fileToWishText(parsed) {
  const rows = parsed.kind === "bentcorner" ? (parsed.data.c || []) : parsed.data;
  return rows.map(r => `${r[4]} ${r[5]}`).join("\n");
}
