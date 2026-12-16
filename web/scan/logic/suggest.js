// Suggestions from your own collection – 1:1 from the desktop's collection/suggest.py, without a language model.
// Here: upgrades() – better cards from the collection for an existing deck (gaps in ramp/card draw/removal …, general
// popularity) with a "take this out instead" suggestion – and its helpers. Brew (commander_ideas, sixty_ideas, drafts)
// below (step 4c).
// EDHREC: the desktop reads it only from its cache; the web has no EDHREC data – upgrades() runs as the desktop does
// without it (popularity = the card pack's edhrec_rank from Scryfall). Texts (why) stay the desktop's: tr them.
import { cardRoles } from "./decks.js";
import { deckGame } from "./deckgames.js";
import { scryfallId } from "./collection.js";
import { pySum, pyRound } from "./py.js";

export const ROLE_TARGETS = { commander: { Ramp: 10, Kartenziehen: 10, Removal: 8, "Board Wipes": 3, Kartenauswahl: 2 },
                              sixty: { Removal: 6, Kartenziehen: 4 } };

// general playing strength 0..1 from EDHREC popularity (no rank: rather weak)
export const quality = r => (r.edhrec_rank ? 1.0 / (1.0 + r.edhrec_rank / 3000.0) : 0.15);

// legal in the format: the desktop's legalities JSON keeps only the formats a card is legal in; the web pack has every
// format with its status – "legal" counts (as logic/libquery.js legalKeys)
export function legal(r, fmt, game = "mtg") {
  if (fmt == null || deckGame(game).openFormats.includes(fmt)) return true;
  try {
    const l = typeof r.legalities === "string" ? JSON.parse(r.legalities) : r.legalities;
    return !!l && l[fmt] === "legal";
  } catch { return false; }
}
export const inIdentity = (r, ident) => [...String(r.color_identity || "")].every(c => String(ident).includes(c));
export const isBasic = r => String(r.type_line || "").includes("Basic") && String(r.type_line || "").includes("Land");

// your own cards as card rows – one per name (the printing you own); owned: {sid: count}, rowOf(sid) -> row | null
export function ownedRows(owned, rowOf) {
  const out = new Map();
  for (const [sid, n] of Object.entries(owned || {})) {
    const r = rowOf(scryfallId(sid));
    if (!r) continue;
    const x = out.get(r.name);
    if (!x) out.set(r.name, { ...r, _owned: n || 1 });
    else x._owned = (x._owned || 1) + (n || 1);
  }
  return [...out.values()];
}

// Better cards from your collection for this deck. -> [{row, score, why: [[text, vars]], out: row | null, options: [row]}]
// why: desktop texts with their values ("fills a gap:" + role + have/target, "played a lot") for the page to tr.
export function upgrades(deck, rows, analysis, pool, { game = "mtg", limit = 60 } = {}) {
  const g = deckGame(game);
  const fmt = deck.format;
  const commanderFmt = fmt === "commander";
  const ident = analysis.identity || "WUBRG";
  const inDeck = new Set([...deck.cards.filter(c => rows[c.sid]).map(c => rows[c.sid].name),
                          ...(deck.commanders || []).filter(s => rows[s]).map(s => rows[s].name)]);
  const targets = ROLE_TARGETS[commanderFmt ? "commander" : "sixty"];
  const have = analysis.roles || {};
  const gaps = {};
  for (const [role, t] of Object.entries(targets)) if (t - (have[role] || 0) > 0) gaps[role] = t - (have[role] || 0);

  const score = (r, why = null) => {
    let s = quality(r);
    for (const role of cardRoles(r, null, game)) {
      if (role in gaps) {
        s += 0.4 + 0.1 * gaps[role];
        if (why) why.push(["gap", { role, have: have[role] || 0, target: targets[role] }]);
      }
    }
    return s;
  };

  let out = [];
  for (const r of pool) {
    if (inDeck.has(r.name) || isBasic(r) || !legal(r, fmt, game)) continue;
    if (commanderFmt && !inIdentity(r, ident)) continue;
    if (!commanderFmt && ![...String(r.colors || "")].every(c => String(ident || "WUBRG").includes(c))) continue;
    const why = [];
    const s = score(r, why);
    if (!why.length) {
      if (quality(r) < 0.35) continue;   // nothing speaks for the card
      why.push(["played", {}]);
    }
    out.push({ row: r, score: s, why });
  }
  out.sort((a, b) => b.score - a.score);
  out = out.slice(0, limit);
  // take out instead: the weakest card in the deck with the same role or the same type
  const deckRows = deck.cards.filter(c => (c.board || "main") === "main" && rows[c.sid] && g.cardType(rows[c.sid]) !== "Land")
    .map(c => rows[c.sid]);
  const weak = deckRows.map(r => [score(r), r]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const used = new Set();
  for (const x of out) {
    const roles = new Set(cardRoles(x.row, null, game)), t = g.cardType(x.row);
    const fits = weak.filter(w => score(w) < x.score && (cardRoles(w, null, game).some(k => roles.has(k)) || g.cardType(w) === t));
    const cand = fits.find(w => !used.has(w.name));
    if (cand) { used.add(cand.name); x.out = cand; } else x.out = null;
    // to choose from ("take out another card …"): the weakest matching ones, then the weakest overall
    const seen = new Set(), opts = [];
    for (const w of fits.concat(weak)) {
      if (!seen.has(w.name)) { seen.add(w.name); opts.push(w); }
      if (opts.length >= 6) break;
    }
    x.options = opts;
  }
  return out;
}

// ---------- Brew (step 4c): commanders, 60-card ideas, rough drafts – the desktop's suggest.py ----------
// The card database lookups of the desktop (popular commanders, the newest basic land) come in as functions from the
// page; EDHREC stays off (online=False on the desktop): drafts rank by quality (edhrec_rank) + roles + the style bonus.
export const COLORS = "WUBRG";
export const COLOR_NAMES = { W: "Weiß", U: "Blau", B: "Schwarz", R: "Rot", G: "Grün" };   // desktop keys – tr them
export const BASICS = { W: "Plains", U: "Island", B: "Swamp", R: "Mountain", G: "Forest" };
export const COMMANDER_LANDS = 37;   // lands in the rough draft (with commander + 62 spells = 100)
export const CHECK_MAX = 5;
export const FORMATS_60 = [["standard", "Standard"], ["pioneer", "Pioneer"], ["modern", "Modern"], ["casual", "Casual (alles)"]];
const txt = r => r.oracle_text || "";
const kw = r => Array.isArray(r.keywords) ? r.keywords.join(",") : (r.keywords || "");
export const colorsOf = v => Array.isArray(v) ? v.join("") : String(v || "");
const subset = (a, b) => [...colorsOf(a)].every(c => colorsOf(b).includes(c));
const mtgType = r => deckGame("mtg").cardType(r);
// THEMES – mechanic themes for 60-card decks (names: the desktop's keys, tr them)
export const THEMES = [
  ["+1/+1-Marken", r => txt(r).includes("+1/+1 counter")],
  ["Spielsteine", r => txt(r).toLowerCase().includes("token")],
  ["Friedhof", r => txt(r).toLowerCase().includes("graveyard")],
  ["Spontanzauber & Hexereien", r => txt(r).toLowerCase().includes("instant or sorcery")],
  ["Fliegende Kreaturen", r => kw(r).includes("Flying") && mtgType(r) === "Creature"],
  ["Lebenspunkte", r => txt(r).toLowerCase().includes("gain") && txt(r).toLowerCase().includes("life")],
  ["Artefakte", r => String(r.type_line || "").includes("Artifact")],
  ["Verzauberungen", r => String(r.type_line || "").includes("Enchantment")],
];

// Python's Counter.most_common: by count, ties in the order first seen
export function mostCommon(counter, n = Infinity) {
  return [...counter.entries()].map((e, i) => [e, i]).sort((a, b) => b[0][1] - a[0][1] || a[1] - b[1]).slice(0, n).map(x => x[0]);
}

export function legendaryCreature(r) {
  const tl = String(r.type_line || "").split(" // ")[0];
  return (tl.includes("Legendary") && tl.includes("Creature")) || txt(r).includes("can be your commander");
}

// Python dict by name: the last row wins, the first position stays
const byName = pool => { const m = new Map(); for (const r of pool) m.set(r.name, r); return [...m.values()]; };

// all commanders in your collection, pre-sorted offline (popularity + good cards in its colours)
export function commanderCandidates(pool) {
  const vals = byName(pool), out = [];
  for (const c of vals) {
    if (!(legendaryCreature(c) && legal(c, "commander"))) continue;
    const ident = c.color_identity || "";
    const fit = pySum(vals.filter(r => r !== c && inIdentity(r, ident) && !isBasic(r) && legal(r, "commander")).map(quality));
    out.push({ row: c, offline: Math.min(1.0, fit / 40.0) * 0.6 + quality(c) * 0.4, fit });
  }
  out.sort((a, b) => b.offline - a.offline);
  return out;
}

// "Surprise me" for Commander: the chosen commanders (else the CHECK_MAX most promising) – offline as the desktop
// without EDHREC: how many good cards in its colours you have. -> [{row, coverage, owned, missing: [], online: false}]
export function commanderIdeas(pool, chosen = null) {
  const vals = byName(pool);
  const cands = chosen == null ? commanderCandidates(pool).slice(0, CHECK_MAX).map(x => x.row) : [...chosen].slice(0, CHECK_MAX);
  const out = [];
  for (const c of cands) {
    const ident = c.color_identity || "";
    const fit = vals.filter(r => r !== c && inIdentity(r, ident) && !isBasic(r) && legal(r, "commander"));
    out.push({ row: c, coverage: Math.min(1.0, pySum(fit.map(quality)) / 40.0), owned: fit.length, missing: [], online: false });
  }
  out.sort((a, b) => b.coverage - a.coverage);
  for (const x of out) x.missing_eur = 0;
  return out;
}

// n basic lands by the colour share of the mana costs; basicRow(name) -> the newest normal printing (or null)
export function basics(ident, n, spells, basicRow) {
  if (n <= 0) return [];
  const pips = new Map();
  for (const r of spells) for (const c of COLORS) pips.set(c, (pips.get(c) || 0) + (String(r.mana_cost || "").split(`{${c}}`).length - 1));
  let cols = [...COLORS].filter(c => colorsOf(ident).includes(c));
  if (!cols.length) cols = ["W"];
  for (const c of cols) {   // base share: even with few cards every colour gets enough lands
    const sum = [...pips.values()].reduce((a, b) => a + b, 0);
    pips.set(c, (pips.get(c) || 0) + Math.max(2, Math.floor(sum / (2 * cols.length))));
  }
  const total = cols.reduce((s, c) => s + (pips.get(c) || 0), 0) || cols.length;
  const out = [];
  let left = n;
  cols.forEach((c, i) => {
    let k = i === cols.length - 1 ? left : Math.max(1, pyRound(n * (pips.get(c) || 1) / total));
    k = Math.min(k, left);
    left -= k;
    const r = basicRow ? basicRow(BASICS[c]) : null;
    if (r && k > 0) out.push([r, k]);
  });
  return out;
}

const byValDesc = (rows, val) => rows.map(r => [val(r), r]).sort((a, b) => b[0] - a[0]).map(x => x[1]);

// rough draft: commander + 99 from your collection (roles first, then the best cards, then lands) -> [commander, [[row, n]]]
export function draftCommander(commander, pool, { bonus = null, basicRow = null } = {}) {
  const ident = commander.color_identity || "";
  const fit = pool.filter(r => r.name !== commander.name && inIdentity(r, ident) && legal(r, "commander"));
  const lands = fit.filter(r => mtgType(r) === "Land" && !isBasic(r));
  const spells = fit.filter(r => mtgType(r) !== "Land");
  const val = r => quality(r) + 0.0 + (bonus ? bonus(r) : 0.0);   // + EDHREC inclusion/synergy on the desktop when online
  const chosen = [], names = new Set();
  const byVal = byValDesc(spells, val);
  for (let [role, n] of Object.entries(ROLE_TARGETS.commander)) {   // first the basic setup
    for (const r of byVal) {
      if (n <= 0) break;
      if (!names.has(r.name) && cardRoles(r).includes(role)) { chosen.push(r); names.add(r.name); n -= 1; }
    }
  }
  for (const r of byVal) {   // then the best cards
    if (chosen.length >= 63) break;
    if (!names.has(r.name)) { chosen.push(r); names.add(r.name); }
  }
  // lands: as many as a commander deck needs (≈ 37) – never fill the gap with basic lands; too few = a shorter draft
  const landN = Math.max(0, Math.min(99 - chosen.length, COMMANDER_LANDS));
  const picked = byValDesc(lands, val).slice(0, Math.max(0, Math.min(lands.length, landN - 12)));
  const cards = chosen.concat(picked).map(r => [r, 1]).concat(basics(ident, landN - picked.length, chosen, basicRow));
  return [commander, cards];
}

// "Surprise me" for 60 cards: colours + theme with the most good cards. -> [{colors, theme, cards, score, count, theme_n}]
export function sixtyIdeas(pool, fmt = "casual", top = 5) {
  const usable = pool.filter(r => legal(r, fmt) && mtgType(r) !== "Land" && !isBasic(r));
  const combos = [...COLORS].concat([...COLORS].flatMap((a, i) => [...COLORS.slice(i + 1)].map(b => a + b)));
  const out = [];
  for (const combo of combos) {
    const fit = usable.filter(r => subset(r.colors, combo));
    const colored = fit.filter(r => colorsOf(r.colors));
    if (colored.length < 18 || (combo.length === 2 && [...combo].some(c => !colored.some(r => colorsOf(r.colors).includes(c))))) continue;
    const types = new Map();   // theme: most common creature type or mechanic (only from coloured cards)
    for (const r of colored) {
      if (mtgType(r) === "Creature") {
        const tl = String(r.type_line || "");
        const sub = tl.includes("—") ? tl.split("—").pop() : "";
        for (const t of sub.split(/\s+/).filter(Boolean)) types.set(t, (types.get(t) || 0) + 1);
      }
    }
    const themes = mostCommon(types, 3).map(([t, n]) => [t, r => String(r.type_line || "").includes(t), n])
      .concat(THEMES.map(([name, test]) => [name, test, colored.filter(test).length]));
    let [name, test, n] = ["", () => false, 0];
    if (themes.length) [name, test, n] = themes.reduce((best, x) => x[2] > best[2] ? x : best);
    const ranked = byValDesc(fit, r => quality(r) + (test(r) ? 0.6 : 0) + (colorsOf(r.colors) ? 0.25 : 0));
    const deck = [];
    let colorless = 0;
    for (const r of ranked) {   // colourless cards only as a supplement (else all ideas would look alike)
      if (!colorsOf(r.colors)) { if (colorless >= 6) continue; colorless += 1; }
      deck.push(r);
      if (deck.length >= 36) break;
    }
    const curve = new Map();
    for (const r of deck) { const k = Math.min(6, Math.trunc(r.cmc || 0)); curve.set(k, (curve.get(k) || 0) + 1); }
    const curvePen = Math.max(0, (curve.get(6) || 0) - 4) * 0.3 + Math.max(0, 6 - (curve.get(1) || 0) - (curve.get(2) || 0)) * 0.2;
    const score = pySum(deck.map(quality)) + 0.15 * Math.min(n, 20) - curvePen;
    out.push({ colors: combo, theme: n >= 6 ? name : "", cards: deck, score, count: fit.length, theme_n: n });
  }
  out.sort((a, b) => b.score - a.score);
  const picked = [];
  for (const x of out) {   // varied ideas: hardly any overlap with those already chosen
    const names = new Set(x.cards.map(r => r.name));
    if (picked.every(y => new Set(y.cards.map(r => r.name).filter(nm => names.has(nm))).size < 0.5 * names.size)) picked.push(x);
    if (picked.length >= top) break;
  }
  return picked;
}

// rough draft of 60: 36 spells (4 copies only if you have that many), 24 lands -> [[row, n]]
export function draftSixty(idea, pool, { basicRow = null } = {}) {
  const cards = [];
  let n = 0;
  for (const r of idea.cards) {
    let k = Math.max(1, Math.min(4, Math.trunc(r._owned || 1)));
    k = Math.min(k, 36 - n);
    if (k <= 0) break;
    cards.push([r, k]);
    n += k;
  }
  const combo = idea.colors;
  const lands = pool.filter(r => mtgType(r) === "Land" && !isBasic(r) && inIdentity(r, combo) && colorsOf(r.color_identity)).slice(0, 6);
  return cards.concat(lands.map(r => [r, 1]), basics(combo, 24 - lands.length, cards.map(x => x[0]), basicRow));
}

// title of an idea: colour names (desktop keys) + theme – tr gives the words
// (a Brew theme "Tribal: Elf" comes as [template, vars])
export const ideaTitle = (idea, tr = (s, v = {}) => Object.entries(v).reduce((x, [k, y]) => x.replaceAll(`{${k}}`, y), s)) =>
  [...idea.colors].map(c => tr(COLOR_NAMES[c])).join(" ")
  + (idea.theme ? ` · ${Array.isArray(idea.theme) ? tr(...idea.theme) : tr(idea.theme)}` : "");
