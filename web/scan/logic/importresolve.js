// A read file's rows -> cards of the open game – port of ui/importview.py resolve/guard_items/_name_ok. No DOM.
//   rows (logic/tradefile.js): [[set, nr, lang, foil, n, name(, print id(, cond))]]
//   -> { ok: [{card, lang, foil, count, cond, named}], missing: [{name, set, number, count, why}] }
// Order per row, each row on its own: exact print by its ID (the name must fit, any face) -> set + number (the name must
// fit) -> the same name in the set (booster prints first) -> the name alone, but only where importguard allows it (a set
// this game knows or none, or the whole file is this game's) – never across games.
// why: "nodb" | "other" (set of another game) | "set" (set the card data doesn't know yet) | "name" (unknown name)
import { nameOnlyOk, dbOf, verdict } from "./importguard.js";

const low = s => String(s ?? "").trim().toLowerCase();
const faces = n => { const f = n.split(" // ").map(x => x.trim()).filter(Boolean); return f.length > 1 ? [n, ...f] : [n]; };

// importview._name_ok: the file's name is the card's name or one of its faces
export function nameOk(cardName, wanted) {
  const w = low(wanted);
  return !w || faces(low(cardName)).includes(w);
}

// importview.guard_items: rows -> importguard items [[name, set, number, id]]
export const guardItems = rows => rows.map(r => [r[5] || "", r[0] || "", r[1] || "", r.length > 6 && typeof r[6] === "string" ? r[6] : ""]);

const NOT_A_CARD = new Set(["art_series", "token", "double_faced_token", "emblem"]);
const index = new WeakMap();
function indexOf(cards) {
  if (index.has(cards)) return index.get(cards);
  const P = cards.pack.prints, O = cards.pack.oracle;
  const byId = new Map(), bySetNum = new Map(), bySetName = new Map(), byName = new Map();
  // better = booster first, then the newest (desktop: ORDER BY booster DESC, released DESC), English on the same day,
  // then the lower collector number, the number as text, the id – a fixed choice on a tie (carddb._NAME_ORDER, lead 03.11.)
  // The pack stores a print's date only where it differs from its set's (tools/web_cards.py) – otherwise the set's.
  const S = cards.pack.sets || {}, rel = i => String(P.released[i] || S[P.set_code[i]]?.[1] || "");
  const num = i => parseInt(P.number[i], 10) || 0, txt = (a, b) => (a < b ? -1 : a > b ? 1 : 0);   // SQLite CAST / BINARY
  const better = (i, j) => (P.booster[i] ? 1 : 0) - (P.booster[j] ? 1 : 0) || rel(i).localeCompare(rel(j)) ||
    (P.lang[i] === "en") - (P.lang[j] === "en") || num(j) - num(i) || txt(String(P.number[j]), String(P.number[i])) ||
    txt(String(P.id[j]), String(P.id[i]));
  for (let i = 0; i < P.id.length; i++) {
    const set = low(P.set_code[i]), name = low(O.name[P.o[i]]);
    byId.set(P.id[i], i);
    const sn = set + "\u0000" + String(P.number[i]);
    if (!bySetNum.has(sn) || (P.lang[i] === "en" && P.lang[bySetNum.get(sn)] !== "en")) bySetNum.set(sn, i);
    for (const f of faces(name)) {
      const k = set + "\u0000" + f, a = bySetName.get(k);
      if (a === undefined || better(i, a) > 0) bySetName.set(k, i);
      // the name alone (carddb.by_names): booster prints first, then the newest – never tokens, art cards, emblems
      if (NOT_A_CARD.has(O.layout?.[P.o[i]])) continue;
      const b = byName.get(f);
      if (b === undefined || better(i, b) > 0) byName.set(f, i);
    }
  }
  const ix = { byId, bySetNum, bySetName, byName, sets: new Set([...bySetNum.keys()].map(k => k.split("\u0000")[0])) };
  index.set(cards, ix);
  return ix;
}

const miss = (r, why) => ({ name: r[5] || (r.length > 6 && r[6] ? r[6] : "?"), set: String(r[0] || "").toUpperCase(),
                            number: r[1] || "", count: r[4] || 1, why });

export function resolve(rows, cards, { game = "mtg", fits = null } = {}) {
  if (!cards?.pack) return { ok: [], missing: rows.map(r => miss(r, "nodb")) };
  const ix = indexOf(cards), P = cards.pack.prints, O = cards.pack.oracle, db = dbOf(cards);
  if (fits === null) fits = verdict(guardItems(rows), { [game]: db }, game).fits;
  const ok = [], missing = [];
  for (const r of rows) {
    const name = low(r[5]), sid = r.length > 6 && typeof r[6] === "string" ? low(r[6]) : "";
    const nm = i => i !== undefined && nameOk(O.name[P.o[i]], name);
    let hit;
    if (sid && ix.byId.has(sid) && nm(ix.byId.get(sid))) hit = ix.byId.get(sid);
    if (hit === undefined && r[0]) {
      const s = low(r[0]);
      if (r[1]) { const i = ix.bySetNum.get(s + "\u0000" + String(r[1])); if (nm(i)) hit = i; }
      if (hit === undefined && name) hit = ix.bySetName.get(s + "\u0000" + name);
    }
    const named = hit === undefined;
    if (named) {
      if (!nameOnlyOk(r[0], fits, db, sid)) { missing.push(miss(r, "other")); continue; }
      hit = name ? ix.byName.get(name) : undefined;
      if (hit === undefined) {
        const code = low(r[0]);
        missing.push(miss(r, code && ix.sets.size && !ix.sets.has(code) ? "set" : "name"));
        continue;
      }
    }
    ok.push({ card: cards.get(P.id[hit] + "_0"), lang: r[2] || "en", foil: !!r[3], count: Math.max(1, Number(r[4]) || 1),
              cond: r.length > 7 && typeof r[7] === "string" ? r[7] : null, named });
  }
  return { ok, missing };
}
