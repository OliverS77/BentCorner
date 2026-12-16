// "All cards" of the Library – the desktop's ui/librarycore.py mode "all" (db_query, db_rows, row_from_db) on the web's
// card pack (cards.js) instead of the card database. Pure functions, no DOM, no ctx.
//
// How the page uses it (cards = ui.cards.raw(): the Cards object with .pack, .hasEn, .get):
//   const idx = printIndices(cards);                       // the prints "All cards" lists: English, other languages only
//                                                           // where a card has no English print (like Cards.find)
//   const rows = printRows(cards, idx, { price });         // one light row per print – the fields of Cards.get(), read
//                                                           // from the pack's columns only when asked (no 100 000 objects
//                                                           // with 40 fields); price(id) -> {eur, eur_foil} | null
//   const f2 = dbQuery(f, text, { missing, ownedIds });    // librarycore.db_query: "missing only" (exclude_ids), no tokens
//                                                           // while nothing is searched (no_tokens)
//   then libquery.matcher(f2, text, opts) / sortRows(rows, sort, opts) as for "My collection".
//
// A row answers like Cards.get(id) for the front face ("<print id>_0"): the same field names and values (checked by
// test/allcards.test.js), plus eur / eur_foil from price(). Not ported: the database's paging (the web filters in memory
// and the grid draws only the rows on screen), list filters (_list_filter: lists come with step 7).

const LEGAL = { l: "legal", b: "banned", r: "restricted", "-": "not_legal" };   // cards.js
const TEXT_SLOT = Symbol.for("bentcorner.libquery.text");   // = libquery.js TEXT_SLOT / cards.js (no import)
const FIELDS_PRINT = ["set_code", "number", "lang", "rarity", "promo_types", "frame_effects", "border_color"];
const FIELDS_ORACLE = ["name", "type_line", "oracle_text", "mana_cost", "cmc", "colors", "color_identity", "keywords", "power",
                       "toughness", "loyalty", "layout", "edhrec_rank"];

// print indices of "All cards": English prints, and the other languages only where the card has no English print
export function printIndices(cards) {
  const P = cards?.pack?.prints;
  if (!P) return new Int32Array(0);
  const en = cards.hasEn, out = new Int32Array(P.id.length);
  let n = 0;
  for (let i = 0; i < P.id.length; i++) if (P.lang[i] === "en" || !en?.[P.o[i]]) out[n++] = i;
  return out.slice(0, n);
}

// one row class per pack: getters read the columns (prototype getters – a row itself holds only id and index)
function rowClass(cards, price) {
  const pk = cards.pack, P = pk.prints, O = pk.oracle, sets = pk.sets || {}, formats = pk.formats || [];
  const legalMemo = new Map();   // oracle index -> the JSON text (all prints of a card share it)
  class Row {
    constructor(i) { this.id = P.id[i] + "_0"; this._i = i; }
    get _o() { return P.o[this._i]; }
    get set() { return P.set_code[this._i]; }
    get face_name() { return null; }
    get released() { return P.released[this._i] || sets[P.set_code[this._i]]?.[1] || null; }
    get set_name() { return sets[P.set_code[this._i]]?.[0] || ""; }
    get finishes() { return (P.finishes[this._i] || "").split(",").filter(Boolean); }
    get booster() { return !!P.booster[this._i]; }
    get full_art() { return !!P.full_art[this._i]; }
    get reserved() { return !!O.reserved[this._o]; }
    get game_changer() { return !!O.game_changer[this._o]; }
    get oracle_id() { return "o" + this._o; }
    get legalities() {
      const o = this._o;
      if (legalMemo.has(o)) return legalMemo.get(o);
      const legal = O.legalities[o];
      const s = legal ? JSON.stringify(Object.fromEntries(formats.map((f, k) => [f, LEGAL[legal[k]] || "not_legal"]))) : null;
      legalMemo.set(o, s);
      return s;
    }
    get img() { return cards.imageAt(this._i, 0, "small"); }
    get img_normal() { return cards.imageAt(this._i, 0, "normal"); }
    // the card face's slot for libquery's folded search words – the same one Cards.get() rows of this face carry
    get [TEXT_SLOT]() { return cards.textSlot?.(this._o, 0); }
    // artist / flavor text: from the details file once it is loaded (cards.details – only when a search asks, lib.js)
    get artist() { return cards.details?.artist?.[this._i] ?? null; }
    get flavor_text() { return cards.details?.flavor_text?.[this._i] ?? null; }
    get flavor_name() { return cards.details?.flavor_name?.[this._i] ?? null; }
    get eur() { return price?.(this.id)?.eur ?? null; }
    get eur_foil() { return price?.(this.id)?.eur_foil ?? null; }
  }
  for (const k of FIELDS_PRINT) Object.defineProperty(Row.prototype, k, { get() { return P[k][this._i]; } });
  for (const k of FIELDS_ORACLE) Object.defineProperty(Row.prototype, k, { get() { return O[k][P.o[this._i]]; } });
  return Row;
}

// the light rows of the given print indices (all of them: printIndices(cards))
export function printRows(cards, idx = printIndices(cards), { price = null } = {}) {
  if (!cards?.pack) return [];
  const Row = rowClass(cards, price), out = new Array(idx.length);
  for (let k = 0; k < idx.length; k++) out[k] = new Row(idx[k]);
  return out;
}

// librarycore.db_query: the filters of "All cards" – f from libquery.filters(); missing = "missing only" (the prints owned
// are left out), ownedIds = the ids of the prints in the collection. Nothing searched, no set, no type: no tokens.
// ("owned" stays in f: libquery's matcher counts it with opts.count, the same as the desktop's only_ids.)
export function dbQuery(f, text, { missing = false, ownedIds = null } = {}) {
  const out = { ...f };
  if (missing && ownedIds) out.exclude_ids = ownedIds;
  if (!String(text || "").trim() && !out.set_codes?.length && !out.types?.length) out.no_tokens = true;
  return out;
}
