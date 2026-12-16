// Two decks side by side – 1:1 from the desktop's collection/deckcore.py CompareView/CompareSide: the lists by card
// type (only in this deck · other count · same), properties and a rough strength comparison. There are no real win
// rates for private decks – the comparison is an estimate from tempo, interaction, card advantage and power.
// Combos: the desktop counts Commander Spellbook's (only from its cache); the web never asks Spellbook (lead 03.11.,
// legal: never a Spellbook name on the local pair list) – so combos count 0 here and the row is left out.
import * as D from "./decks.js";
import { deckGame } from "./deckgames.js";

// the default partner: another version of the same deck, otherwise the last edited one (CompareView.open)
export function defaultPartner(a, decks) {
  const fam = a.version_of || a.id;
  const others = decks.filter(d => d.id !== a.id)
    .sort((x, y) => ((x.version_of || x.id) === fam ? 0 : 1) - ((y.version_of || y.id) === fam ? 0 : 1) || (y.updated || 0) - (x.updated || 0));
  return others[0] || a;
}
// the picker's order: by folder, then name
export const pickerOrder = decks => [...decks].sort((x, y) => D.cmpStr(x.folder || "", y.folder || "") ||
                                                             D.cmpStr(x.name.toLowerCase(), y.name.toLowerCase()));

// {name: count} of the main deck + commanders
export function counts(d, rows) {
  const out = {};
  for (const s of d.commanders || []) if (rows[s]) out[rows[s].name] = (out[rows[s].name] || 0) + 1;
  for (const c of d.cards) if ((c.board || "main") === "main" && rows[c.sid]) out[rows[c.sid].name] = (out[rows[c.sid].name] || 0) + c.count;
  return out;
}

// rough scores 0..10 (estimated from the list only): [tempo, interaction, card advantage, power]
export function scores(a, nCombos = 0) {
  const r = a.roles || {}, k = key => r[key] || 0;
  const tempo = Math.max(0.0, Math.min(10.0, 10 - (a.avg_mv - 2.0) * 3 + k("Ramp") * 0.25));
  const inter = Math.min(10.0, (k("Removal") + 2 * k("Board Wipes")) * 0.35);
  const adv = Math.min(10.0, k("Kartenziehen") * 0.4);
  const power = Math.min(10.0, (a.bracket ?? 2) * 1.6 + (a.game_changers || []).length * 0.6 + nCombos * 1.2 + k("Tutoren") * 0.4);
  return [tempo, inter, adv, power];
}

// a side's list: groups by card type in the game's order -> [{head, label, n} | {name, n, other, kind, price}]
function side(cnt, other, rows, game) {
  const g = deckGame(game);
  const byName = {};
  for (const r of Object.values(rows)) byName[r.name] = r;   // {r["name"]: r for r in rows.values()}: the last one wins
  const groups = {};
  for (const [name, n] of Object.entries(cnt)) {
    const r = byName[name], t = r ? g.cardType(r) : "Other";
    (groups[t] = groups[t] || []).push([name, n, r]);
  }
  const out = [];
  for (const [key, label] of [...g.typeOrder, ["Other", "Sonstige"]]) {
    const items = groups[key];
    if (!items) continue;
    out.push({ head: true, label, n: items.reduce((s, x) => s + x[1], 0) });
    for (const [name, n, r] of items.sort((x, y) => D.cmpStr(x[0], y[0]))) {
      const o = other[name] || 0;
      const price = r ? (r.eur != null ? r.eur : r.eur_foil) : null;
      out.push({ head: false, name, n, other: o, kind: !o ? "only" : o !== n ? "diff" : "same", price: price ?? null });
    }
  }
  return out;
}

// -> {a: {analysis, list}, b: {…}, power: [[label, A, B]], chance, same, onlyA, onlyB, stats: [[label, A, B, better, kind]]}
// labels are the desktop's English texts (tr them); kind: "money" | "mv" | "count"
export function compare(da, db, rows, own, { game = "mtg", db: deckDb = null } = {}) {
  const aa = D.analyze(da, rows, own.id, own.name, { game, db: deckDb?.(da.format) });
  const ab = D.analyze(db, rows, own.id, own.name, { game, db: deckDb?.(db.format) });
  const ca = counts(da, rows), cb = counts(db, rows);
  const sa = scores(aa, 0), sb = scores(ab, 0);
  const names = ["Tempo", "Interaction", "Card advantage", "Power"];
  const power = names.map((n, i) => [n, sa[i], sb[i]]);
  const weights = [0.3, 0.25, 0.2, 0.25];
  const diff = weights.reduce((s, w, i) => s + w * (sa[i] - sb[i]), 0);
  const chance = 1 / (1 + Math.exp(-diff * 0.9));
  let same = 0;
  for (const n of new Set([...Object.keys(ca), ...Object.keys(cb)])) same += Math.min(ca[n] || 0, cb[n] || 0);
  const role = (a, k) => (a.roles || {})[k] || 0;
  const stats = [
    ["Bracket", aa.bracket, ab.bracket, null, "count"],
    ["Value", aa.price, ab.price, null, "money"],
    ["Ø mana value", aa.avg_mv, ab.avg_mv, "low", "mv"],
    ["Lands", aa.lands, ab.lands, null, "count"],
    ["Ramp", role(aa, "Ramp"), role(ab, "Ramp"), "high", "count"],
    ["Card draw", role(aa, "Kartenziehen"), role(ab, "Kartenziehen"), "high", "count"],
    ["Removal", role(aa, "Removal"), role(ab, "Removal"), "high", "count"],
    ["Board wipes", role(aa, "Board Wipes"), role(ab, "Board Wipes"), "high", "count"],
    ["Tutors", role(aa, "Tutoren"), role(ab, "Tutoren"), "high", "count"],
    ["Game Changers", (aa.game_changers || []).length, (ab.game_changers || []).length, null, "count"],
    ["Creatures", aa.types?.Creature || 0, ab.types?.Creature || 0, null, "count"],
    ["Im Besitz", aa.owned, ab.owned, "high", "count"],
  ];
  return { a: { analysis: aa, list: side(ca, cb, rows, game) }, b: { analysis: ab, list: side(cb, ca, rows, game) },
           power, chance, same, onlyA: aa.count - same, onlyB: ab.count - same, stats };
}
