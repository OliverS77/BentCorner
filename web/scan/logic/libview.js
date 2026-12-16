// How the Library shows its cards – 1:1 from the desktop's ui/librarycore.py: display (Settings → Appearance:
// DISPLAY_DEFAULTS), group_rows (one tile per print, or per card name across its prints), chip_texts (the chips on a
// tile: "2× EN", "1× DE Foil", "+n"), cond_chip ("NM–PL") and sets_text (the line under the name). Pure functions; the
// rows are the desktop's library rows (row_from_group) – rowOf(item) makes one from a copy of the web's collection.
//
//   display(prefs) -> disp            rowOf(item, {fullLabel, price, rank, short, isPlain, game}) -> row
//   tilesOf(items, h, disp) -> tiles  copyKey(item) -> the desktop's row key
//   groupRows(rows, disp) -> tiles    chipTexts(tile, disp, mode, {counterFoil, tr, langShort}) -> ["2× EN", …]
//   condChip(tile) -> "" | "EX" | "NM–PL"      setsText(tile, disp) -> "MH2 · DMR"
// Not ported: game_tag (the desktop's mixed library of all games – the web shows one game at a time).

import { groupsOf, scryfallId } from "./collection.js";
import * as conditions from "./conditions.js";

export const DISPLAY_DEFAULTS = { group_prints: true, group_sets: false, chips: "lang", chip_max: 3, set_line: "set",
                                  show_lang: "en" };   // show_lang: tile language when there are several ("most" = most common)

// Settings → Appearance (prefs.display, like the desktop's settings["display"]): only known keys, the rest default
export function display(prefs) {
  const d = { ...DISPLAY_DEFAULTS };
  for (const [k, v] of Object.entries(prefs?.display || {})) if (k in DISPLAY_DEFAULTS) d[k] = v;
  return d;
}

// a copy of the collection (logic/collection.js item) as the desktop's library row (row_from_group); h = the helpers
// the page has: finishes' fullLabel, the price, conditions' rank/short/isPlain
export function rowOf(it, h = {}) {
  return {
    sid: it.id, name: it.name, set: it.set, number: it.number, rarity: it.rarity ?? null, lang: it.lang || "en",
    foil: !!it.foil, fin: h.fullLabel ? h.fullLabel(it) : "", count: it.count ?? 1, price: h.price ? h.price(it) : null,
    conds: [[h.rank ? h.rank(it) : 1, h.short ? h.short(it) : "NM", h.isPlain ? h.isPlain(it) : true]],
    img: it.img || "", added: it.added || 0, game: h.game || "",
  };
}

// a card's image from the card data (cards = ui.cards: get(id), image(card)); "" while the card data is not there.
// A copy synced in from another device may come without its own image (Oliver 13.12.2026: the grid stayed empty).
export function cardImage(cards, id) {
  const c = id ? cards?.get?.(id) : null;
  return (c && (c.img_en || c.img || cards?.image?.(c))) || "";
}
// a tile made without an image ({ _img: "", _pid }) looks again: the url when the card data has it now (kept on the
// tile), else ""; a tile that has an image is left alone
export function lookAgain(tile, cards) {
  if (tile._img) return "";
  const url = cardImage(cards, tile._pid);
  if (url) tile._img = url;
  return url;
}

// the key of a kind of copy as the desktop's row_from_group: card|language|foil|finish|edition|condition
export const copyKey = it => `${scryfallId(it.id)}|${it.lang || "en"}|${it.foil ? 1 : 0}|${it.finish || ""}|${it.edition || ""}|${conditions.ident(it)}`;

// the tiles of copies as the desktop's mine_rows makes them: coll.groups() first (the same card, language, foil, finish,
// edition and condition = ONE row with the summed count), each as row_from_group, then group_rows
export function tilesOf(items, h, disp) {
  return groupRows(groupsOf(items).map(g => ({ ...rowOf(g, h), key: copyKey(g) })), disp);
}

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const cmpTuple = (a, b) => { for (let i = 0; i < a.length; i++) { const c = cmp(a[i], b[i]); if (c) return c; } return 0; };
const variant = r => [r.count, r.lang || "en", r.fin || (r.foil ? "Foil" : "")];
const SHOWN = ["sid", "set", "number", "lang", "foil", "img", "thumb", "normal", "card", "db", "rarity", "price"];

// Same print (set + number) in another language/foil -> one tile; optionally all prints of a name. The tile carries
// variants [[quantity, language, finish]] for the chips, sets [[set, number, quantity]] for the line below it and value
// (sum of price × quantity).
export function groupRows(rows, disp) {
  if (!disp.group_prints && !disp.group_sets) {
    for (const r of rows) {
      r.variants = r.count ? [variant(r)] : [];
      r.sets = [[r.set, r.number, r.count || 0]];
    }
    return rows;
  }
  const out = [], by = new Map();
  const pref = disp.show_lang || "en";
  // which variant the tile shows: the desired language first, otherwise the one you own most of
  const rank = r => [(r.lang || "en") === pref && pref !== "most" ? 1 : 0, r.count || 0];
  for (const r of rows) {
    const key = `${r.game || ""}\u0000${disp.group_sets ? r.name : r.sid}`;   // never merge games
    let g = by.get(key);
    const val = (r.price || 0) * (r.count || 0);
    if (!g) {
      g = { ...r, variants: r.count ? [variant(r)] : [], sets: new Map(), value: val, _best: rank(r) };
      g.sets.set(`${r.set}\u0000${r.number}`, [r.set, r.number, r.count || 0]);
      const k1 = disp.group_sets ? r.name : r.sid;
      g.key = r.game ? `${r.game}|${k1}|*` : `${k1}|*`;
      by.set(key, g);
      out.push(g);
      continue;
    }
    if (r.count) {
      g.variants.push(variant(r));
      g.conds = (g.conds || []).concat(r.conds || []);
    }
    g.count = (g.count || 0) + (r.count || 0);
    g.value += val;
    const sk = `${r.set}\u0000${r.number}`, s = g.sets.get(sk);
    if (s) s[2] += r.count || 0; else g.sets.set(sk, [r.set, r.number, r.count || 0]);
    const rk = rank(r);
    if (cmpTuple(rk, g._best) > 0) {   // image, language, detail: the desired language, otherwise the most common one
      for (const k of SHOWN) g[k] = r[k] ?? null;
      g._best = rk;
    }
  }
  for (const g of out) {
    g.variants.sort((a, b) => cmpTuple([-a[0], a[1], a[2]], [-b[0], b[1], b[2]]));
    g.sets = [...g.sets.values()].sort((a, b) => cmpTuple([-a[2], a[0], a[1]], [-b[2], b[0], b[1]]));
  }
  return out;
}

// Chips of a tile: "1× EN Foil", "2× FR" … (depending on the setting), at most chip_max (otherwise "+n").
// o: counterFoil (the game's word: "Foil", "Holo"), tr (finish labels into the page's language), langShort
export function chipTexts(row, disp, mode, o = {}) {
  const tr = o.tr || (s => s), short = o.langShort || (c => String(c || "en").toUpperCase());
  if (mode === "all") return row.count ? [`${row.count}×`] : [];
  let v = row.variants || (row.count ? [variant(row)] : []);
  if (v.length > 1) {   // same language + finish (e.g. differing only in condition): one chip
    const merged = new Map();
    for (const [n, lang, f] of v) { const k = `${lang}\u0000${f}`; merged.set(k, (merged.get(k) || 0) + n); }
    v = [...merged.entries()].map(([k, n]) => [n, ...k.split("\u0000")])
      .sort((a, b) => cmpTuple([-a[0], a[1], a[2]], [-b[0], b[1], b[2]]));
  }
  let texts;
  if (disp.chips === "count") texts = v.length ? [`${v.reduce((s, x) => s + x[0], 0)}×`] : [];
  else if (disp.chips === "foil") {
    const plain = v.filter(x => !x[2]).reduce((s, x) => s + x[0], 0), foil = v.filter(x => x[2]).reduce((s, x) => s + x[0], 0);
    texts = (plain ? [`${plain}×`] : []).concat(foil ? [`${foil}× ${tr(o.counterFoil || "Foil")}`] : []);
  } else texts = v.map(([n, lang, f]) => `${n}× ${short(lang)}` + (f ? ` ${tr(f)}` : ""));
  const k = Math.max(1, Math.trunc(Number(disp.chip_max)));
  if (texts.length > k) texts = texts.slice(0, k - 1).concat([`${texts[k - 1]}  +${texts.length - k}`]);   // the rest hangs on the last chip
  return texts;
}

// Condition on the tile: "" if everything is Near Mint, otherwise the grade or the range "NM–PL" across the copies
export function condChip(row) {
  const cs = (row.conds || []).filter(Boolean);
  if (!cs.length || cs.every(c => c[2])) return "";
  const s = [...cs].sort((a, b) => cmp(a[0], b[0]));
  const best = s[0][1], worst = s[s.length - 1][1];
  return best === worst ? best : `${best}–${worst}`;
}

export function setsText(row, disp) {
  const sets = row.sets || [[row.set, row.number, row.count || 0]];
  if (disp.set_line === "setnum") return sets.map(([s, n]) => `${s} #${n}`).join(" · ");
  return [...new Set(sets.map(([s]) => s))].join(" · ");
}
