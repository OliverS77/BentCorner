// Bent°Corner Brew – the deck helper: what can I build from my cards? 1:1 from the desktop's collection/brew.py.
// Choose a format, optionally colours, then a play style (archetype): each style shows how many of your cards fit it
// and which colours they are in. This yields suggestions – commanders (your own first, otherwise popular ones you
// don't have yet) or 60-card drafts. Everything offline from the card data (the web has no EDHREC, legal).
// Texts stay the desktop's English: the page trs them (names, explanations, the diagnosis).
import { deckGame } from "./deckgames.js";
import { pySum } from "./py.js";
import { quality, legal, isBasic, inIdentity, legendaryCreature, mostCommon, colorsOf, COLORS } from "./suggest.js";

const tx = r => String(r.oracle_text || "").toLowerCase();
const tl = r => r.type_line || "";
const kw = r => Array.isArray(r.keywords) ? r.keywords.join(",") : (r.keywords || "");
const type = r => deckGame("mtg").cardType(r);
const creature = r => type(r) === "Creature";
const num = v => /^\s*[+-]?\d+\s*$/.test(String(v ?? "")) ? parseInt(v, 10) : 0;   // Python int(): "2" -> 2, "*" -> 0

// [key, name, explanation for beginners, test]
export const ARCHETYPES = [
  ["aggro", "Aggro", "Attack fast and cheap before your opponent can set up.",
    r => creature(r) && (r.cmc || 0) <= 3 && (kw(r).includes("Haste") || num(r.power) >= 2)],
  ["voltron", "Voltron", "Suit up one creature with equipment and auras and win with it.",
    r => tl(r).includes("Equipment") || (tl(r).includes("Aura") && tx(r).includes("enchant creature"))
      || tx(r).includes("equipped creature") || tx(r).includes("enchanted creature gets")],
  ["tokens", "Tokens (go wide)", "Make lots of small creatures and attack together.",
    r => tx(r).includes("create") && tx(r).includes("token")],
  ["counters", "+1/+1 counters", "Grow creatures with counters – and multiply them.",
    r => tx(r).includes("+1/+1 counter") || tx(r).includes("proliferate")],
  ["aristocrats", "Aristocrats", "Sacrifice your own creatures and profit from every death.",
    r => tx(r).includes("sacrifice") || (tx(r).includes("dies") && tx(r).includes("whenever"))],
  ["graveyard", "Graveyard (reanimator)", "Fill your graveyard and bring cards back from it.",
    r => tx(r).includes("from your graveyard") || tx(r).includes("mill") || kw(r).includes("Flashback")],
  ["spells", "Spellslinger", "Lots of instants and sorceries – every spell triggers something.",
    r => ["Instant", "Sorcery"].includes(type(r)) || tx(r).includes("instant or sorcery")],
  ["artifacts", "Artifacts", "Collect artifacts that make each other stronger.",
    r => tl(r).includes("Artifact") || tx(r).includes("artifact you control") || tx(r).includes("artifacts you control")],
  ["enchant", "Enchantments (enchantress)", "Play enchantments and draw cards for them.",
    r => tl(r).includes("Enchantment") || tx(r).includes("enchantment spell")],
  ["lifegain", "Lifegain", "Gain life and turn it into an advantage.",
    r => tx(r).includes("gain") && tx(r).includes("life")],
  ["discard", "Discard", "Make your opponent discard until nothing is left.",
    r => tx(r).includes("discards") || (tx(r).includes("discard") && (tx(r).includes("opponent") || tx(r).includes("target player")))],
  ["mill", "Mill", "Empty your opponent's library – whoever can't draw loses.",
    r => tx(r).includes("mill") || tx(r).includes("into their graveyard")],
  ["control", "Control", "Answer everything (counter, destroy) and win late.",
    r => tx(r).includes("counter target") || tx(r).includes("destroy all") || tx(r).includes("destroy target")
      || tx(r).includes("exile target")],
  ["ramp", "Ramp & big creatures", "Get lots of mana fast and play huge creatures.",
    r => tx(r).includes("search your library for a basic land") || (tx(r).includes("add {") && type(r) !== "Land")
      || (creature(r) && (r.cmc || 0) >= 6)],
  ["landfall", "Landfall", "Every land you play triggers something.",
    r => tx(r).includes("landfall") || tx(r).includes("whenever a land") || tx(r).includes("play an additional land")],
  ["flyers", "Flyers", "Attack over your opponent's defenses.",
    r => creature(r) && kw(r).includes("Flying")],
  ["blink", "Blink", "Exile creatures briefly and return them – their effects happen again.",
    r => (tx(r).includes("exile") && tx(r).includes("return") && tx(r).includes("battlefield"))
      || (tx(r).includes("enters the battlefield") && creature(r) && tx(r).includes("when"))],
  ["burn", "Burn", "Direct damage to creatures and opponents.",
    r => tx(r).includes("damage to any target") || tx(r).includes("damage to each opponent")
      || (tx(r).includes("deals") && tx(r).includes("damage to target"))],
  ["walkers", "Planeswalkers (superfriends)", "Protect several planeswalkers and use their abilities.",
    r => tl(r).includes("Planeswalker") || tx(r).includes("proliferate")],
];
const BY_KEY = Object.fromEntries(ARCHETYPES.map(a => [a[0], a]));
export const SAME_WORD = new Set(["Discard"]);   // the same word in German – tr("Discard") is the button "Verwerfen"

const usableOf = (pool, fmt) => pool.filter(r => legal(r, fmt === "commander" ? "commander" : fmt) && !isBasic(r));
// does the card fit the chosen colours? (colourless always does)
const fits = (r, colors) => !colors || [...colorsOf(r.color_identity)].every(c => colors.includes(c));

// most common creature types in the collection -> additional archetypes "Tribal: …"
export function tribes(pool, n = 4, atLeast = 8) {
  const c = new Map();
  for (const r of pool) {
    if (creature(r) && tl(r).includes("—")) {
      for (const t of tl(r).split(" // ")[0].split("—").pop().split(/\s+/).filter(Boolean)) c.set(t, (c.get(t) || 0) + 1);
    }
  }
  return mostCommon(c, n).filter(([, k]) => k >= atLeast);
}

// [key, name, explanation, test] – also "tribe:Elf" (name/explanation: [English template, {t}] for the page's tr)
export function archetype(key) {
  if (key.startsWith("tribe:")) {
    const t = key.slice(6);
    return [key, ["Tribal: {t}", { t }], ["Lots of {t} creatures that make each other stronger.", { t }],
      r => tl(r).includes(t) || tx(r).includes(t.toLowerCase())];
  }
  return BY_KEY[key];
}

// for each archetype: how many of your cards fit (in the chosen colours) and which colours they are in
// -> {total, per_color: {W: n …, C: n}, archetypes: [{key, name, desc, count, colors, examples}]}
export function overview(pool, fmt, colors = "") {
  const all = usableOf(pool, fmt);
  const usable = all.filter(r => fits(r, colors));
  const perColor = {};
  for (const c of COLORS) perColor[c] = all.filter(r => colorsOf(r.colors).includes(c)).length;
  perColor.C = all.filter(r => !colorsOf(r.colors)).length;
  const keys = ARCHETYPES.map(a => a[0]).concat(tribes(usable).map(([t]) => `tribe:${t}`));
  const out = [];
  for (const key of keys) {
    const [, name, desc, test] = archetype(key);
    // with a colour choice only cards of those colours count (colourless ones fit everywhere and would drown out all)
    const hits = usable.filter(r => test(r) && (!colors || colorsOf(r.colors)));
    if (!hits.length) continue;
    const col = new Map();
    for (const r of hits) for (const c of colorsOf(r.colors)) col.set(c, (col.get(c) || 0) + 1);
    const top = hits.map(r => [quality(r), r]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => x[1]);
    out.push({ key, name, desc, count: hits.length, colors: mostCommon(col, 3).map(([c]) => c).join(""),
      examples: top.map(r => r.name) });
  }
  out.sort((a, b) => b.count - a.count);
  return { total: usable.length, per_color: perColor, archetypes: out };
}

// ---------- suggestions ----------
// commander matching the colour choice: exactly these colours (e.g. mono-green = only green commanders)
const identityOk = (ident, colors) => !colors || (new Set(colorsOf(ident)).size === new Set(colors).size
  && [...colors].every(c => colorsOf(ident).includes(c)));

// commanders for colour/style: your own first, then popular ones you don't have yet. popular: the card database's
// commanders sorted by EDHREC rank (the desktop's carddb.search("", limit=400, sort="edhrec", no_tokens, one_per_name,
// formats=["commander"])) – or null without the card data. -> [{row, owned_cmdr, fit, score, examples}]
export function commanderIdeas(pool, colors = "", key = null, { top = 5, popular = null } = {}) {
  const test = key ? archetype(key)[3] : null;
  const usable = usableOf(pool, "commander");
  const names = new Set(pool.map(r => r.name));
  const score = c => {
    const ident = c.color_identity || "";
    const fit = usable.filter(r => r.name !== c.name && inIdentity(r, ident) && (test == null || test(r)));
    const self = test != null && test(c) ? 4.0 : 0.0;
    return [pySumQ(fit) + self + quality(c) * 3, fit];
  };
  const cands = usable.filter(c => legendaryCreature(c) && identityOk(c.color_identity || "", colors));
  if (cands.length < top && popular) {   // too few of your own: add popular ones (offline from the card data)
    const seen = new Set(cands.map(c => c.name));
    for (const r of popular()) {
      if (seen.has(r.name) || !legendaryCreature(r)) continue;
      if (identityOk(r.color_identity || "", colors)) { cands.push(r); seen.add(r.name); }
      if (cands.length >= top * 4) break;
    }
  }
  const out = [];
  for (const c of cands) {
    const [s, fit] = score(c);
    const owned = names.has(c.name);
    out.push({ row: c, owned_cmdr: owned, fit: fit.length, score: s + (owned ? 2.0 : 0.0),
      examples: fit.map(r => [quality(r), r]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => x[1].name) });
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, top);
}
const pySumQ = rows => pySum(rows.map(quality));

// 60-card drafts for colour/style. Without a colour choice: the best one- and two-colour combinations.
export function sixtyIdeas(pool, fmt, colors = "", key = null, top = 5) {
  const test = key ? archetype(key)[3] : null;
  const name = key ? archetype(key)[1] : "";
  const usable = usableOf(pool, fmt).filter(r => type(r) !== "Land");
  const combos = colors ? [colors] : [...COLORS].concat([...COLORS].flatMap((a, i) => [...COLORS.slice(i + 1)].map(b => a + b)));
  const out = [];
  for (const combo of combos) {
    const fit = usable.filter(r => [...colorsOf(r.colors)].every(c => combo.includes(c)));
    const colored = fit.filter(r => colorsOf(r.colors));
    if (colored.length < 12) continue;
    const n = test ? colored.filter(test).length : 0;
    if (test != null && n < 6) continue;
    const ranked = fit.map(r => [quality(r) + (test && test(r) ? 0.8 : 0) + (colorsOf(r.colors) ? 0.25 : 0), r])
      .sort((a, b) => b[0] - a[0]).map(x => x[1]);
    const deck = [];
    let colorless = 0;
    for (const r of ranked) {
      if (!colorsOf(r.colors)) { if (colorless >= 6) continue; colorless += 1; }
      deck.push(r);
      if (deck.length >= 36) break;
    }
    out.push({ colors: combo, theme: name, cards: deck, score: pySumQ(deck) + 0.2 * Math.min(n, 24), count: fit.length, theme_n: n });
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, top);
}

// extra value for the rough draft: prefer cards of the chosen style
export function bonus(key) {
  if (!key) return null;
  const test = archetype(key)[3];
  return r => test(r) ? 1.5 : 0.0;
}

// ---------- why does nothing come out? ----------
export const FORMAT_NAMES = { commander: "Commander", standard: "Standard", pioneer: "Pioneer", modern: "Modern", casual: "Casual" };

// Explains why the collection yields no suggestion (for format/colours) – and whether anything about the collection
// looks suspicious. owned: {sid: count}; known(sids) -> Set of the sids the card data knows (null: no card data);
// pool: your own cards as rows (one per name). -> [[level "warn"|"info", [English text, vars]]] for the page's tr
export function diagnose(owned, pool, fmt, colors = "", known = null) {
  const out = [];
  const ids = Object.keys(owned || {});
  const copies = ids.reduce((s, k) => s + owned[k], 0);
  if (ids.length && known) {
    const have = known(ids);
    const unknown = ids.filter(s => !have.has(s));
    if (unknown.length >= Math.max(5, ids.length * 0.05)) {
      const n = unknown.reduce((s, k) => s + owned[k], 0);
      out.push(["warn", ["{n} cards of your collection ({p} prints) are missing from the card database – it is probably outdated or the cards came in with wrong IDs (import). Update it under Settings → Card data.", { n, p: unknown.length }]]);
    }
  }
  const sel = [...COLORS].filter(c => (colors || "").includes(c));
  const inColors = r => !sel.length || [...colorsOf(r.colors)].every(c => sel.includes(c));
  const fmtName = FORMAT_NAMES[fmt] || fmt;
  const colored = pool.filter(r => inColors(r) && colorsOf(r.colors) && !isBasic(r));
  const names = colored.length;
  const legalRows = colored.filter(r => legal(r, fmt === "commander" ? "commander" : fmt));
  const copiesIn = colored.reduce((s, r) => s + (r._owned ?? 1), 0);
  // what: [English key, vars] – "white cards", "Cards in WU", "colored cards"; the dative ("weißen Karten") is the page's
  const adj = { W: "white", U: "blue", B: "black", R: "red", G: "green" };
  const what = sel.length === 1 ? `${adj[sel[0]]} cards` : sel.length ? "Cards in " + sel.join("") : "colored cards";
  if (copiesIn && names <= copiesIn / 3) {
    out.push(["info", ["You have {c} {what}, but only {n} different ones – a deck counts each card only once (or at most 4×).", { c: copiesIn, what, n: names }]]);
  }
  if (!deckGame("mtg").openFormats.includes(fmt) && names) {
    if (legalRows.length < names / 3) {
      out.push(["warn", ["Of {n} different {what_dat} only {l} are legal in {f} – most come from older sets. Try “Casual” or an older format (Pioneer, Modern).", { n: names, what_dat: what, l: legalRows.length, f: fmtName }]]);
    } else {
      out.push(["info", ["{l} of {n} different {what_dat} are legal in {f}.", { l: legalRows.length, n: names, what_dat: what, f: fmtName }]]);
    }
  }
  const usable = legalRows.filter(r => type(r) !== "Land");
  const need = fmt !== "commander" ? 12 : 40;
  if (names && usable.length < need) {
    out.push(["info", ["A suggestion needs at least {need} different matching cards (without lands) – you have {u}.", { need, u: usable.length }]]);
  }
  if (!copies) out.push(["info", ["Your collection is still empty.", {}]]);
  return out;
}
