// Decks – 1:1 port of the desktop app's collection/decks.py: saving, text import/export and the analysis (curve,
// colors, types, roles, tokens, bracket, warnings; other games by their deck rules, logic/deckgames.js).
//
// A deck (store collection "decks", one object per deck, as in the desktop's decks.json list):
// {id, name, format, commanders: [scryfall id …], cards: [{sid, count, board}], tokens: {token: counter}, created,
//  updated, notes}. board = "main" | "side" | "maybe".
// rows = {sid: card database row} (ctx.cards rows with the desktop's column names: name, set_code, number,
// type_line, oracle_text, mana_cost, cmc, colors, color_identity, legalities, keywords, eur, eur_foil, …).
// Python names in camelCase; data keys and texts as on the desktop (the page translates).
import { hexId, now as timeNow, pyRound } from "./py.js";
import { deckGame } from "./deckgames.js";

export const COLL = "decks";

export const BASIC_NAMES = new Set(["Plains", "Island", "Swamp", "Mountain", "Forest", "Wastes", "Snow-Covered Plains",
  "Snow-Covered Island", "Snow-Covered Swamp", "Snow-Covered Mountain", "Snow-Covered Forest", "Snow-Covered Wastes"]);
// role keys stay German: identifiers in deck analyses and deck sharing
export const ROLE_HELP = {
  Ramp: "more mana: mana rocks and dorks, cards that fetch lands from the library or put extra lands into play",
  Kartenziehen: "cards that let you draw (extra) cards",
  Removal: "removes one thing: destroy, exile, damage to a creature/planeswalker, bounce to hand",
  "Board Wipes": "clears many at once: “destroy all …”, “exile all …”, damage to each creature",
  Tutoren: "searches your library for a specific card (land search counts as ramp)",
  Kartenauswahl: "sets up the right cards on top: scry, surveil, look at and reorder the top cards (e.g. " +
                 "Brainstorm, Ponder) – the little brother of tutors",
};
export const BRACKETS = { 1: "Exhibition", 2: "Core", 3: "Upgraded", 4: "Optimized", 5: "cEDH" };

const has = (rows, sid) => Object.prototype.hasOwnProperty.call(rows, sid);
const board = c => c.board || "main";
const uniq = list => [...new Set(list)];   // list(dict.fromkeys(…))

// ---------- Saving (store) ----------
// All decks in the order they were made (the desktop file's list order).
export async function load(store) {
  return (await store.all(COLL)).filter(Boolean).sort((a, b) => (a.created || 0) - (b.created || 0));
}
export const save = (store, deck) => store.put(COLL, deck);
export const remove = (store, id) => store.del(COLL, id);

export function newDeck(name, fmt = null, game = "mtg") {
  fmt = fmt || deckGame(game).defaultFormat || "casual";
  const now = timeNow();
  return { id: hexId(12), name, format: fmt, commanders: [], cards: [], tokens: {}, created: now, updated: now, notes: "" };
}

export function addCard(deck, sid, count = 1, brd = "main") {
  const c = deck.cards.find(x => x.sid === sid && board(x) === brd);
  if (c) c.count = Math.max(0, c.count + count);
  else if (count > 0) deck.cards.push({ sid, count, board: brd });
  deck.cards = deck.cards.filter(x => x.count > 0);
  deck.updated = timeNow();
}

export const allIds = deck => new Set([...(deck.commanders || []), ...deck.cards.map(c => c.sid)]);

// ---------- Text ----------
// Pokémon TCG Live: "4 Pikachu ex OBF 63" – set abbreviation + number after the name (no brackets)
export const TRAILING_PRINT = /^(.+?)\s+([A-Z][A-Za-z0-9-]{1,6})\s+([A-Za-z0-9-]+)$/;   // name, abbreviation, number
const SECTION = /^(?:pok[eé]mon|trainers?|energy|total cards)\s*:\s*\d+$/i;
// card ID lists: "4xAB01-016" – count, "x", card ID, no spaces (the desktop's parse_text)
const ID_LINE = /^(\d+)x([A-Za-z]{1,5}\d{0,2}-\d{2,4}(?:_[a-z]\d+)?)$/;
// {1,6}: Lorcana sets are "1" … "14" – "Hades - King of Olympus (1) 5"
const LINE = /^\s*(\d+)\s*[xX]?\s+(.+?)\s*(?:\(([A-Za-z0-9]{1,6})\)\s*([\w\-★]+)?)?\s*(?:\*[FE]\*)?\s*$/u;
const TAGS = /\s*\[([^\]]*)\]/g;      // Archidekt: categories "[Ramp]", "[Sideboard]", "[Maybeboard{noDeck}]"
const COLOR = /\s*\^[^^]*\^/g;        // Archidekt: color tags "^Have,#37d67a^"

// Python's str.strip(chars)
const stripChars = (s, chars) => {
  let a = 0, b = s.length;
  while (a < b && chars.includes(s[a])) a++;
  while (b > a && chars.includes(s[b - 1])) b--;
  return s.slice(a, b);
};
// Python's str.splitlines() (the line breaks it knows)
const BREAKS = String.fromCharCode(10, 11, 12, 13, 0x1c, 0x1d, 0x1e, 0x85, 0x2028, 0x2029);
const CRLF = String.fromCharCode(13, 10);
const splitLines = text => text.split(new RegExp(CRLF + "|[" + BREAKS + "]"));
// Python's str.strip() (whitespace)
const pyStrip = s => s.replace(/^[\s\x1c-\x1f\x85]+|[\s\x1c-\x1f\x85]+$/gu, "");

// Deck list (Moxfield/Arena/MTGO …) -> [[count, name, set, number, board]]. Board from headings:
// Commander, Sideboard, Maybeboard.
export function parseText(text) {
  const out = [];
  let brd = "main";
  for (const raw of splitLines(text)) {
    let line = pyStrip(raw);
    if (!line) continue;
    const low = stripChars(line.toLowerCase(), "/#: ");
    if (["commander", "commanders", "kommandeur"].includes(low)) { brd = "commander"; continue; }
    if (["sideboard", "side", "side deck"].includes(low)) { brd = "side"; continue; }
    if (["main deck", "extra deck"].includes(low)) { brd = "main"; continue; }   // Yu-Gi-Oh!: Extra follows the kind
    if (["maybeboard", "maybe", "considering"].includes(low)) { brd = "maybe"; continue; }
    if (["deck", "mainboard", "main", "companion"].includes(low)) { brd = "main"; continue; }
    if (SECTION.test(line)) continue;   // Pokémon TCG Live headings ("Pokémon: 12", "Total Cards: 60") – no cards
    const tags = [...line.matchAll(TAGS)].map(m => m[1].toLowerCase());
    line = pyStrip(line.replace(TAGS, "").replace(COLOR, ""));
    let where = brd;
    if (tags.some(t => t.startsWith("commander"))) where = "commander";
    else if (tags.some(t => t.startsWith("sideboard"))) where = "side";
    else if (tags.some(t => t.startsWith("maybeboard"))) where = "maybe";
    let m = ID_LINE.exec(line);
    if (m) {   // the card ID stands in for the name – the import looks it up by ID
      const at = m[2].indexOf("_");
      const base = at < 0 ? m[2] : m[2].slice(0, at), variant = at < 0 ? "" : m[2].slice(at + 1);
      out.push([Number(m[1]), base.toUpperCase() + (variant ? "_" + variant.toLowerCase() : ""), "", "", where]);
      continue;
    }
    m = LINE.exec(line);
    if (m) out.push([Number(m[1]), pyStrip(m[2]), (m[3] || "").toLowerCase(), m[4] || "", where]);
    else out.push([1, line, "", "", where]);   // no count = 1
  }
  return out;
}

export function toText(deck, rows) {
  const lines = [];
  const line = (n, r) => `${n} ${r.name} (${String(r.set_code).toUpperCase()}) ${r.number}`;
  if ((deck.commanders || []).length) {
    lines.push("Commander");
    for (const sid of deck.commanders) if (has(rows, sid)) lines.push(line(1, rows[sid]));
    lines.push("", "Deck");
  }
  for (const [brd, title] of [["main", null], ["side", "Sideboard"], ["maybe", "Maybeboard"]]) {
    const cards = deck.cards.filter(c => board(c) === brd && has(rows, c.sid));
    if (!cards.length) continue;
    if (title) lines.push("", title);
    for (const c of pySorted(cards, c => rows[c.sid].name)) lines.push(line(c.count, rows[c.sid]));
  }
  return lines.join("\n");
}

// the deck's cards in the order of toText(): [[section, count, sid]] – Commander, Deck, Sideboard, Maybeboard
// (logic/deckcsv.js writes them as our own CSV, = decks.to_csv)
export function csvOrder(deck, rows) {
  const out = (deck.commanders || []).filter(sid => has(rows, sid)).map(sid => ["Commander", 1, sid]);
  for (const [brd, title] of [["main", "Deck"], ["side", "Sideboard"], ["maybe", "Maybeboard"]]) {
    const cards = deck.cards.filter(c => board(c) === brd && has(rows, c.sid));
    for (const c of pySorted(cards, c => rows[c.sid].name)) out.push([title, c.count, c.sid]);
  }
  return out;
}

// sorted() by a string key as Python compares strings (code points; stable)
function pySorted(list, key) {
  return list.map((x, i) => [key(x), i, x]).sort((a, b) => cmpStr(a[0], b[0]) || a[1] - b[1]).map(x => x[2]);
}
export function cmpStr(a, b) {
  const x = [...a], y = [...b];
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const d = x[i].codePointAt(0) - y[i].codePointAt(0);
    if (d) return d;
  }
  return x.length - y.length;
}

// ---------- Analysis ----------
const TOKEN = /create[s]? (?:a|an|one|two|three|four|five|six|x|that many|\w+ number of) ((?:tapped |legendary |snow |[0-9x*]+\/[0-9x*]+ )*[^.,;]*?) tokens?/gi;
const RAMP = /(add \{|add one mana|add two mana|search your library for (?:a|up to \w+) (?:basic )?(?:land|forest|plains|island|swamp|mountain)|put (?:a|up to \w+) land card)/i;
const DRAW = /draws? (?:a|an|one|two|three|x|that many|\w+) cards?|draw cards/i;
const REMOVAL = /(destroy|exile) (?:target|up to one target|another target)|deals? \d+ damage to (?:any|target) (?:target|creature|planeswalker)|return target (?:nonland )?permanent to its owner/i;
const WIPE = /(destroy|exile) all|each creature gets -|deals? \d+ damage to each creature/i;
// card selection: look at and order the top cards (Scry, Surveil, Brainstorm, Ponder …) – the tutor's little brother
const SELECT = /\bscry \d|\bsurveil \d|look at the top \w+ cards?|put (?:\w+ )?cards? from your hand on top of your library|on top of your library in any order|rearrange/i;
const TUTOR = /search your library for (?:a|an|up to \w+) (?!basic land|land|forest|plains|island|swamp|mountain)[^.]*card/i;
const EXTRA_TURN = /takes? an extra turn/i;
const MLD = /destroy all lands|destroy all nonbasic lands|each player sacrifices (?:all|x|\w+) lands/i;

const ROLE_KEYS = ["Ramp", "Kartenziehen", "Kartenauswahl", "Removal", "Board Wipes", "Tutoren"];
const perRole = make => Object.fromEntries(ROLE_KEYS.map(k => [k, make()]));
const perColor = (letters, make) => Object.fromEntries([...letters].map(c => [c, make()]));

// Roles of a card, estimated from the rules text (Magic): Ramp, Kartenziehen, Removal, Board Wipes, Tutoren …
export function cardRoles(r, t = null, game = "mtg") {
  t = t || deckGame(game).cardType(r);
  const text = r.oracle_text || "";
  const roles = [];
  if (t !== "Land" && RAMP.test(text)) roles.push("Ramp");
  if (DRAW.test(text)) roles.push("Kartenziehen");
  if (WIPE.test(text)) roles.push("Board Wipes");
  else if (REMOVAL.test(text)) roles.push("Removal");
  if (TUTOR.test(text)) roles.push("Tutoren");
  if (SELECT.test(text)) roles.push("Kartenauswahl");
  return roles;
}

// Analysis of a deck. owned = {sid: count} from the collection; ownedNames = {name: count} (other printings).
// opts: game (key), online ({csb, cedh}, see the desktop's combos.py), db (logic/deckgames.js)
export function analyze(deck, rows, owned = null, ownedNames = null, { game = "mtg", online = null, db = null } = {}) {
  owned = owned || {}; ownedNames = ownedNames || {};
  const g = deckGame(game);
  if (g.deckRules !== null) return analyzeGeneric(deck, rows, owned, ownedNames, g, db);
  const main = deck.cards.filter(c => board(c) === "main" && has(rows, c.sid)).map(c => [c, rows[c.sid]]);
  const cmdrs = (deck.commanders || []).filter(s => has(rows, s)).map(s => rows[s]);
  const everything = [...cmdrs.map(r => [1, r]), ...main.map(([c, r]) => [c.count, r])];
  const total = everything.reduce((s, [n]) => s + n, 0);
  const sizeOf = g.deckSize[deck.format];
  const out = {
    count: total, size: sizeOf === undefined ? null : sizeOf, curve: Array(8).fill(0), curve_creatures: Array(8).fill(0),
    types: {}, colors: perColor("WUBRGC", () => 0), producers: perColor("WUBRGC", () => 0),
    roles: perRole(() => 0), role_cards: perRole(() => []),
    tokens: {}, price: 0.0, missing_price: 0.0, owned: 0, missing: [], warnings: [],
    identity: "", game_changers: [], avg_mv: 0.0, lands: 0,
    // cards per group (database rows) – a tap in the deck info shows them
    type_rows: {}, curve_rows: Array.from({ length: 8 }, () => []), color_rows: perColor("WUBRGC", () => []),
    role_rows: perRole(() => []),
  };
  const ident = new Set();
  for (const r of cmdrs) for (const c of r.color_identity || "") ident.add(c);
  out.identity = [..."WUBRG"].filter(c => ident.has(c)).join("");
  let mvSum = 0, mvN = 0;
  for (const [n, r] of everything) {
    const t = g.cardType(r);
    out.types[t] = (out.types[t] || 0) + n;
    (out.type_rows[t] = out.type_rows[t] || []).push(r);
    const text = r.oracle_text || "";
    if (t === "Land") {
      out.lands += n;
      for (const c of "WUBRGC") if (text.includes("{" + c + "}")) out.producers[c] += n;
    } else {
      const mv = Math.trunc(r.cmc || 0);
      out.curve[Math.min(mv, 7)] += n;
      out.curve_rows[Math.min(mv, 7)].push(r);
      if (t === "Creature") out.curve_creatures[Math.min(mv, 7)] += n;
      mvSum += (r.cmc || 0) * n;
      mvN += n;
      for (const m of (r.mana_cost || "").matchAll(/\{([^}]+)\}/g)) {
        const parts = m[1].split("/");
        for (const c of "WUBRGC") if (parts.includes(c)) {
          out.colors[c] += n;
          if (!out.color_rows[c].includes(r)) out.color_rows[c].push(r);
        }
      }
    }
    for (const role of cardRoles(r, t, game)) {
      out.roles[role] += n;
      out.role_cards[role].push(r.name);
      out.role_rows[role].push(r);
    }
    for (const m of text.matchAll(TOKEN)) {
      let name = m[1].replace(/\s+/g, " ").trim();
      name = name.replace(/^(tapped|legendary|snow) /i, "").trim();
      if (/^(or more|of (those|that)|that|those|such|copies|a copy|the)\b/i.test(name)) continue;   // not a type
      if (name && [...name].length < 60) {
        const key = name[0].toUpperCase() + name.slice(1);
        out.tokens[key] = out.tokens[key] || [];
        if (!out.tokens[key].includes(r.name)) out.tokens[key].push(r.name);
      }
    }
    if (r.game_changer) out.game_changers.push(r.name);
    priceAndOwnership(out, r, n, owned, ownedNames);
    if (EXTRA_TURN.test(text)) (out.extra_turns = out.extra_turns || []).push(r.name);
    if (MLD.test(text)) (out.mld = out.mld || []).push(r.name);
  }
  out.avg_mv = mvN ? mvSum / mvN : 0.0;
  const names = new Set([...allIds(deck)].filter(s => has(rows, s)).map(s => rows[s].name.split(" // ")[0]));
  out.combos = COMBOS.filter(([x, y]) => names.has(x) && names.has(y)).map(([x, y]) => [x, y]);
  out.online = online || {};   // {csb: Commander Spellbook, cedh: EDHTop16}
  [out.bracket, out.bracket_reasons] = bracket(deck, out);
  out.warnings = warnings(deck, rows, out, cmdrs, g);
  return out;
}

function priceAndOwnership(out, r, n, owned, ownedNames) {
  const price = r.eur != null ? r.eur : r.eur_foil;
  const have = owned[r.id] || ownedNames[r.name] || 0;
  out.price += (price || 0) * n;
  const got = Math.min(n, have);
  out.owned += got;
  if (got < n) {
    out.missing.push([r.name, n - got]);
    out.missing_price += (price || 0) * (n - got);
  }
}

// Known two-card combos (infinite or instant win) – a small, hand-picked selection.
export const COMBOS = [
  ["Thassa's Oracle", "Demonic Consultation"], ["Thassa's Oracle", "Tainted Pact"],
  ["Isochron Scepter", "Dramatic Reversal"], ["Exquisite Blood", "Sanguine Bond"],
  ["Exquisite Blood", "Vito, Thorn of the Dusk Rose"], ["Kiki-Jiki, Mirror Breaker", "Zealous Conscripts"],
  ["Kiki-Jiki, Mirror Breaker", "Pestermite"], ["Kiki-Jiki, Mirror Breaker", "Deceiver Exarch"],
  ["Kiki-Jiki, Mirror Breaker", "Felidar Guardian"], ["Splinter Twin", "Pestermite"],
  ["Splinter Twin", "Deceiver Exarch"], ["Saheeli Rai", "Felidar Guardian"],
  ["Heliod, Sun-Crowned", "Walking Ballista"], ["Mikaeus, the Unhallowed", "Triskelion"],
  ["Devoted Druid", "Vizier of Remedies"], ["Dualcaster Mage", "Twinflame"], ["Dualcaster Mage", "Heat Shimmer"],
  ["Basalt Monolith", "Rings of Brighthearth"], ["Basalt Monolith", "Kinnan, Bonder Prodigy"],
  ["Food Chain", "Eternal Scourge"], ["Food Chain", "Misthollow Griffin"], ["Niv-Mizzet, Parun", "Curiosity"],
  ["Niv-Mizzet, the Firemind", "Curiosity"], ["Peregrine Drake", "Deadeye Navigator"],
  ["Painter's Servant", "Grindstone"], ["Worldgorger Dragon", "Animate Dead"],
  ["Bloodchief Ascension", "Mindcrank"], ["Sword of the Meek", "Thopter Foundry"],
  ["Dockside Extortionist", "Temur Sabertooth"], ["Auriok Salvagers", "Lion's Eye Diamond"],
  ["Godo, Bandit Warlord", "Helm of the Host"], ["Walking Ballista", "Mikaeus, the Unhallowed"],
  ["Underworld Breach", "Brain Freeze"], ["Chatterfang, Squirrel General", "Pitiless Plunderer"],
  ["Sanguine Bond", "Vito, Thorn of the Dusk Rose"], ["Marwyn, the Nurturer", "Umbral Mantle"],
  ["Grim Monolith", "Power Artifact"], ["Basalt Monolith", "Power Artifact"],
  ["Witherbloom Apprentice", "Chain of Smog"], ["Ghave, Guru of Spores", "Ashnod's Altar"],
];

// f"{x:.0f}" as in Python (ties to even)
const fmt0 = x => String(pyRound(x, 0));

// Commander bracket (1–5), roughly estimated from the official criteria: game changers, mass land destruction,
// extra turns, tutors. Combos cannot be detected reliably.
export function bracket(deck, a) {
  const reasons = [];
  const gc = a.game_changers.length;
  let level = 2;
  reasons.push(gc ? `${gc} Game Changers: ` + a.game_changers.slice(0, 6).join(", ") : "no Game Changers");
  if (gc >= 1 && gc <= 3) level = 3;
  if (gc > 3) {
    level = 4;
    reasons.push("more than 3 Game Changers → at least bracket 4");
  }
  if (a.mld && a.mld.length) {
    level = Math.max(level, 4);
    reasons.push("Mass land denial: " + a.mld.slice(0, 4).join(", "));
  }
  const turns = a.extra_turns || [];
  if (turns.length >= 2) {
    level = Math.max(level, 4);
    reasons.push("several extra turns: " + turns.slice(0, 4).join(", "));
  } else if (turns.length) {
    level = Math.max(level, 3);
    reasons.push("Extra turn: " + turns[0]);
  }
  const tut = a.roles.Tutoren;
  if (tut >= 3 && level < 3) {
    level = 3;
    reasons.push(`${tut} tutors → rather bracket 3`);
  } else if (tut) reasons.push(`${tut} tutors`);
  const online = a.online || {};
  const csb = online.csb;
  if (csb != null) {   // Commander Spellbook: real combo database instead of the small list
    const inc = csb.included || [];
    if (inc.length) {
      level = Math.max(level, 3);
      reasons.push(`Commander Spellbook: ${inc.length} combo${inc.length > 1 ? "s" : ""} in the deck (` +
                   inc.slice(0, 3).map(c => c.cards.join(" + ")).join("; ") + ") → at least bracket 3");
    } else reasons.push("Commander Spellbook: no complete combo in the deck");
    if (csb.tag === "R") {
      level = Math.max(level, 4);
      reasons.push("Commander Spellbook rates the deck “Ruthless” (cEDH-level combos) → at least bracket 4");
    }
  } else {
    const combos = a.combos || [];
    if (combos.length) {
      level = Math.max(level, 3);
      reasons.push("known two-card combo: " + combos.slice(0, 3).map(([x, y]) => `${x} + ${y}`).join("; ") +
                   " → at least bracket 3 (rather 4 if played early)");
    }
  }
  const cedh = online.cedh || {};
  if ((cedh.count || 0) >= 50) {
    const wr = (cedh.winRate || 0) * 100;
    const stats = `EDHTop16, 12 months: ${cedh.count} decks, win rate ${fmt0(wr)} %`;
    if (wr >= 22) reasons.push(`Commander is strong in cEDH (${stats}) – bracket 5 is possible with an optimized list`);
    else reasons.push(`Commander is played in cEDH but performs below average (${stats}; average in a ` +
                      "four-player pod: 25 %)");
  }
  if (level === 2) reasons.push("Bracket 1 (Exhibition) is agreed at the table – technically the deck looks like a 2");
  if (csb == null) reasons.push("Offline, combos come only from a small list of known pairs – online, Commander " +
                                "Spellbook checks them all");
  return [level, reasons];
}

const title = s => s.replace(/[A-Za-z]+/g, w => w[0].toUpperCase() + w.slice(1).toLowerCase());   // str.title()

export function warnings(deck, rows, a, cmdrs, g = deckGame("mtg")) {
  const out = [];
  const fmt = deck.format;
  if (fmt === "commander") {
    if (!cmdrs.length) out.push("No commander chosen yet (right-click a card → As commander)");
    for (const r of cmdrs) {
      const tl = r.type_line || "";
      if (!(tl.includes("Legendary") && tl.includes("Creature")) && !(r.oracle_text || "").includes("can be your commander"))
        out.push(`${r.name} is not a legendary creature`);
    }
    if (a.count !== 100) out.push(`${a.count} of 100 cards`);
    const ident = new Set(a.identity);
    const seen = new Map();
    for (const c of deck.cards) {
      if (board(c) !== "main" || !has(rows, c.sid)) continue;
      const r = rows[c.sid];
      if (cmdrs.length && ![...(r.color_identity || "")].every(x => ident.has(x)))
        out.push(`${r.name} doesn't match the color identity`);
      seen.set(r.name, (seen.get(r.name) || 0) + c.count);
    }
    for (const [name, n] of seen) {
      const first = deck.cards.find(c => has(rows, c.sid) && rows[c.sid].name === name);
      const text = first ? rows[first.sid].oracle_text || "" : "";
      if (n > 1 && !BASIC_NAMES.has(name) && !text.includes("any number of cards named"))
        out.push(`${name} appears ${n}× (Commander: each card only once)`);
    }
    for (const r of cmdrs) if (!(r.legalities || "").includes('"commander"')) out.push(`${r.name} is not legal in Commander`);
  } else if (["standard", "pioneer", "modern", "legacy", "vintage", "pauper", "constructed", "limited"].includes(fmt)) {
    const least = fmt === "limited" ? 40 : 60;
    if (a.count < least) out.push(`${a.count} of at least ${least} cards`);
    const seen = new Map();
    for (const c of deck.cards) {
      if (board(c) === "main" && has(rows, c.sid)) {
        const r = rows[c.sid];
        seen.set(r.name, (seen.get(r.name) || 0) + c.count);
        if (!g.openFormats.includes(fmt) && !(r.legalities || "").includes(`"${fmt}"`))
          out.push(`${r.name} is not legal in ${title(fmt)}`);
      }
    }
    for (const [name, n] of seen) if (n > 4 && !BASIC_NAMES.has(name)) out.push(`${name} appears ${n}× (at most 4)`);
  }
  return uniq(out);
}

// ---------- other games: analysis based on the game description ----------
// Like analyze, but without Magic knowledge: card types, colors = the game's palette, "curve" = the game's deckCurve,
// roles = deckRoles, key figures = deckKpis, notes = deckRules.
export function analyzeGeneric(deck, rows, owned, ownedNames, g, db = null) {
  const main = deck.cards.filter(c => board(c) === "main" && has(rows, c.sid)).map(c => [c, rows[c.sid]]);
  const everything = main.map(([c, r]) => [c.count, r]);
  const total = everything.reduce((s, [n]) => s + n, 0);
  const rules = g.deckRules[deck.format] || {};
  const curveMeta = g.deckCurve();
  const nb = curveMeta.labels.length;
  const roles = g.deckRoles();
  const pal = g.palette;
  const roleKeys = Object.keys(roles);
  const out = {
    count: total, size: rules.size ?? null, curve: Array(nb).fill(0), curve_creatures: Array(nb).fill(0),
    curve_rows: Array.from({ length: nb }, () => []), curve_meta: curveMeta,
    types: {}, type_rows: {}, colors: perColor(pal, () => 0), color_rows: perColor(pal, () => []),
    producers: {}, roles: Object.fromEntries(roleKeys.map(k => [k, 0])),
    role_cards: Object.fromEntries(roleKeys.map(k => [k, []])), role_rows: Object.fromEntries(roleKeys.map(k => [k, []])),
    role_help: Object.fromEntries(roleKeys.map(k => [k, roles[k][1]])),
    tokens: {}, price: 0.0, missing_price: 0.0, owned: 0, missing: [], warnings: [],
    identity: "", game_changers: [], avg_mv: 0.0, lands: 0, combos: [], online: {}, bracket: null, bracket_reasons: [],
  };
  if (rules.size_main) {   // Yu-Gi-Oh!: Main Deck / Extra Deck / Side Deck counted separately
    const [lo, hi] = rules.size_main;
    const z = { main: 0, extra: 0, side: 0 };
    for (const [n, r] of everything) { const k = g.deckZone(r); z[k] = (z[k] || 0) + n; }
    z.side = deck.cards.filter(c => c.board === "side" && has(rows, c.sid)).reduce((s, c) => s + c.count, 0);
    out.zones = z;
    out.total = z.main + z.extra;   // all cards of the deck (owned share, missing)
    out.count = z.main; out.size = `${lo}–${hi}`;
    out.size_ok = lo <= z.main && z.main <= hi;
  }
  for (const [n, r] of everything) {
    const t = g.cardType(r);
    out.types[t] = (out.types[t] || 0) + n;
    (out.type_rows[t] = out.type_rows[t] || []).push(r);
    for (const c of uniq([...(r.colors || "")])) if (c in out.colors) { out.colors[c] += n; out.color_rows[c].push(r); }
    const [b, inner] = curveMeta.bin(r);
    if (b !== null && b !== undefined) {
      out.curve[b] += n;
      out.curve_rows[b].push(r);
      if (inner) out.curve_creatures[b] += n;
    }
    const text = r.oracle_text || "";
    for (const role of roleKeys) if (roles[role][0].test(text)) {
      out.roles[role] += n;
      out.role_cards[role].push(r.name);
      out.role_rows[role].push(r);
    }
    priceAndOwnership(out, r, n, owned, ownedNames);
  }
  out.kpis = g.deckKpis(out);
  out.identity = [...pal].filter(c => out.colors[c]).join("");   // header line: types in the deck
  out.warnings = ruleWarnings(deck, rows, rules, g, db);
  return out;
}

// Notes based on the game's deck rules: size (exact/minimum), copies per name (exceptions: unlimited), maximums per
// keyword (e.g. ACE SPEC 1), required cards (e.g. a Basic Pokémon), legality.
export function ruleWarnings(deck, rows, rules, g, db = null) {
  const out = [];
  const main = deck.cards.filter(c => board(c) === "main" && has(rows, c.sid)).map(c => [c.count, rows[c.sid]]);
  const side = deck.cards.filter(c => c.board === "side" && has(rows, c.sid)).map(c => [c.count, rows[c.sid]]);
  const sumN = list => list.reduce((s, [n]) => s + n, 0);
  const total = sumN(main);
  if (rules.size_main) {   // zones (Yu-Gi-Oh!): Main Deck range, Extra Deck and Side Deck maximum
    const [lo, hi] = rules.size_main;
    const nMain = sumN(main.filter(([, r]) => g.deckZone(r) === "main"));
    const nExtra = total - nMain, nSide = sumN(side);
    if (!(lo <= nMain && nMain <= hi)) out.push(`Main Deck: ${nMain} cards (allowed: ${lo}–${hi})`);
    if (rules.max_extra != null && nExtra > rules.max_extra) out.push(`Extra Deck: ${nExtra} cards (at most ${rules.max_extra})`);
    if (rules.max_side != null && nSide > rules.max_side) out.push(`Side Deck: ${nSide} cards (at most ${rules.max_side})`);
  }
  const size = rules.size;
  if (size) {
    if (rules.exact && total !== size) out.push(`${total} of ${size} cards`);
    else if (!rules.exact && total < size) out.push(`${total} of at least ${size} cards`);
  }
  const seen = new Map(), sample = new Map();
  for (const [n, r] of [...main, ...(rules.copies_all ? side : [])]) {   // Yu-Gi-Oh!: 3 copies across all decks
    if (g.deckUnlimited(r, db)) continue;
    const key = g.deckNameKey(r);
    seen.set(key, (seen.get(key) || 0) + n);
    if (!sample.has(key)) sample.set(key, r);
  }
  const copies = rules.copies;
  const banned = [];
  const label = k => { const r = sample.get(k); return k !== r.name ? `${r.name} (${k})` : k; };
  for (const [key, n] of seen) {
    const name = label(key);
    const ban = rules.banlist ? g.deckBanLimit(sample.get(key)) : null;
    const own = g.deckCopyLimit(sample.get(key), db);   // the card's own limit (Lorcana: Dalmatian Puppy 99)
    if (ban === 0) banned.push(name);
    else if (ban != null && n > ban) out.push(`${name} appears ${n}× (banlist: at most ${ban})`);
    else if (own != null) { if (n > own) out.push(`${name} appears ${n}× (at most ${own})`); }
    else if (copies && n > copies) out.push(`${name} appears ${n}× (at most ${copies})`);
  }
  for (const name of [...banned].sort(cmpStr)) out.push(`${name} is forbidden`);
  if (rules.max_colors) {   // Lorcana: at most 2 inks (dual-ink cards count both)
    const used = new Set(main.flatMap(([, r]) => [...(r.colors || "")].filter(c => g.palette.includes(c))));
    if (used.size > rules.max_colors)
      out.push(`${used.size} ${rules.colors_word || "colors"} in the deck (at most ${rules.max_colors})`);
  }
  for (const [kw, limit, lbl] of rules.limits || []) {
    const n = main.filter(([, r]) => (r.keywords || "").split(",").map(x => x.trim()).includes(kw)).reduce((s, [k]) => s + k, 0);
    if (n > limit) out.push(`${n} ${lbl} cards (at most ${limit} in the deck)`);
  }
  for (const [test, text] of rules.require || []) if (main.length && !main.some(([, r]) => test(r))) out.push(text);
  const legal = rules.legal;
  const byName = legal ? g.deckLegalNames(new Set(main.map(([, r]) => r.name)), legal, db) : null;   // Pokémon: by name
  if (legal && byName !== undefined) {   // undefined: the web app has no card data for it yet – no check
    const bad = uniq(main.filter(([, r]) => !g.deckUnlimited(r, db) &&   // basic energy is always allowed
      (byName !== null ? !byName.has(r.name) : !(r.legalities || "").includes(`"${legal}"`))).map(([, r]) => r.name)).sort(cmpStr);
    for (const name of bad.slice(0, 12)) out.push(`${name} is not legal in ${g.formatName(deck.format)}`);
    if (bad.length > 12) out.push(`… and ${bad.length - 12} more not legal`);
  }
  return uniq(out);
}
