// Sessions – 1:1 port of the desktop app's session model (scanner/core.py: kinds, key figures, Session) and the session
// store (collection/sessions.py). Same data format as the desktop files data/sessions/<id>.json, so backups and the
// sync carry them unchanged. Python names in camelCase (session_stats -> sessionStats); data keys stay as they are.
// Times are seconds as floats (time.time()). Pure logic: the page passes the store (ctx.store) and the game in.
import { pyRound, pySum, stamp, now as timeNow } from "./py.js";
import { newId } from "./synclogs.js";   // new log ids carry the device id while the sync is on (SYNC-LOGS §2)

// ---------- Pack / Session (scanner/core.py) ----------
export const INFO_DEFAULTS = { title: "", product: "", sets: [], packs_planned: 0, paid: 0.0, notes: "",
                               pack_type: "booster", tags: [] };  // pack_type = type of new packs, tags = session categories

// what a session is (info.kind): "cards" = scanning cards (the default of new sessions – one list, no packs shown),
// "packs" = opening boosters (pack by pack, Ø per pack, best pack), "singles" = trade/purchase,
// "manual" = the day's changes by hand (lines with "delta" ±n), "import" = one import run.
// Saved sessions without a kind are from before "cards" existed: packs, as they always were.
export const KINDS = ["cards", "packs", "singles", "manual", "import"];
export const SCAN_KINDS = ["cards", "packs", "singles"];   // what a scan session can be switched to

// the counters of a session per game (games/*.py counter_tiers / counter_third): keys "mythic"/"rare" are the game's
// two rarity levels, "foil" the third counter (foil cards)
export const COUNTERS = {
  mtg: { tiers: [["Mythic", ["mythic"]], ["Rare", ["rare"]]], third: "Foil" },
  pokemon: { tiers: [["Ultra+", ["ultra rare", "illustration rare", "special illustration rare", "hyper rare",
                                 "mega hyper rare", "secret rare", "shiny ultra rare", "character super rare"]],
                     ["Rare", ["rare", "rare holo", "holo rare", "double rare", "holo rare v", "holo rare vmax",
                               "holo rare vstar", "radiant rare", "amazing rare", "shiny rare", "character rare",
                               "ace spec rare"]]], third: "Foil" },
  yugioh: { tiers: [["Secret+", ["secret rare", "ultimate rare", "ghost rare", "starlight rare",
                                 "quarter century secret rare", "platinum secret rare", "prismatic secret rare",
                                 "collector's rare", "gold rare", "premium gold rare"]],
                    ["Ultra", ["ultra rare"]]], third: "Foil" },
  lorcana: { tiers: [["Enchanted", ["enchanted", "iconic", "epic"]], ["Legendary", ["legendary"]]], third: "Foil" },
};
const counterOf = game => COUNTERS[game] || COUNTERS.mtg;

// A trade log: "I give this" is possible – however it was made (New log → Scan a trade, or the kind Trade with "What"
// Trade). The desktop allows it only for the first way (info.trade_scan); lead 03.11.: always, the desktop follows.
export const isTrade = info => !!(info && (info.trade_scan || (kindOf(info) === "singles" && info.pack_type === "trade")));

// app.end_trade_scan: the copies marked "giving away" as booking lines [set, number, lang, foil 1/0, count, name] – one
// per print, language and finish, in the order first seen; the name of the first copy of that set and number
export function giveLines(packs) {
  const outs = (packs || []).flatMap(p => (p.cards || []).filter(e => e.out));
  const give = new Map();
  for (const e of outs) {
    const k = JSON.stringify([String(e.set || "").toLowerCase(), String(e.number || ""), e.lang || "en", !!e.foil]);
    give.set(k, (give.get(k) || 0) + 1);
  }
  return [...give].map(([k, n]) => {
    const [set, number, lang, foil] = JSON.parse(k);
    const first = outs.find(e => String(e.set || "").toLowerCase() === set && String(e.number || "") === number);
    return [set, number, lang, foil ? 1 : 0, n, first.name];
  });
}

export function kindOf(info) {
  const k = (info || {}).kind;
  return KINDS.includes(k) ? k : "packs";
}

// Packs are counted and shown only when opening boosters.
export const hasPacks = info => kindOf(info) === "packs";

export const priceOf = entry => entry.foil ? entry.eur_foil : entry.eur;

// copies a line stands for: 1 for a scanned card, ±n for a change by hand (collection/manual.py)
const nOf = e => Math.trunc(Number(e.delta ?? 1));

export const packTotal = pack => pyRound(pySum(pack.cards.map(e => (e.price || 0) * nOf(e))), 2);

// max() as in Python: the FIRST of the largest
function maxBy(list, key) {
  let best = null, bk = -Infinity;
  for (const x of list) { const k = key(x); if (best === null || k > bk) { best = x; bk = k; } }
  return best;
}

// A mixed trade's cards of other games (info.foreign, written by the trade booking), greyed out in the log:
// sorted by game, "+n Name" for what you got, "−n Name" for what you gave – ui/qsessions.py _pack_rows
export const GAME_SHORT = { mtg: "MTG", pokemon: "PKM", yugioh: "YGO", lorcana: "LOR", riftbound: "RB" };
export const GAME_NICK = { mtg: "Magic", pokemon: "Pokémon", yugioh: "Yu-Gi-Oh!", lorcana: "Lorcana", riftbound: "Riftbound" };   // games.NICK
export function foreignRows(info) {
  const list = Array.isArray(info?.foreign) ? info.foreign : [];
  return [...list].sort((a, b) => (String(a?.g) < String(b?.g) ? -1 : String(a?.g) > String(b?.g) ? 1 : 0)).map(f => ({
    g: String(f?.g || ""),
    name: `${f?.dir === "get" ? "+" : "−"}${Math.trunc(Number(f?.count) || 1)}  ${f?.name || "?"}`,
    sub: [GAME_SHORT[f?.g] || String(f?.g || "").toUpperCase(), f?.set ? `${f.set} #${f.number ?? ""}` : "", f?.foil ? "Foil" : ""]
      .filter(Boolean).join(" · "),
  }));
}

// All tags of the logs, the most used first (cards/packtypes.all_tags – the suggestions under "Tags")
export function allTags(sessions) {
  const count = new Map();
  for (const d of sessions || []) for (const t of d?.info?.tags || []) count.set(t, (count.get(t) || 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1] || (a[0].toLowerCase() < b[0].toLowerCase() ? -1 : a[0].toLowerCase() > b[0].toLowerCase() ? 1 : 0))
    .map(([t]) => t);
}

// The log's pack type as the desktop's form shows it (app.show_session_detail): packs of different types = "mixed"
export function packKind(d) {
  const kinds = new Set((d?.packs || []).map(p => p.type || d?.info?.pack_type || "booster"));
  return kinds.size > 1 ? { mixed: true, type: d?.info?.pack_type || "booster" }
                        : { mixed: false, type: kinds.size ? [...kinds][0] : d?.info?.pack_type || "booster" };
}

// A date input's value ("2026-11-03T18:30", local time) <-> seconds; null when it isn't one
export const localInput = secs => {
  const d = new Date((secs || 0) * 1000), p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
export const fromLocalInput = v => { const t = new Date(String(v || "")).getTime(); return Number.isFinite(t) ? t / 1000 : null; };

// The log's tags from the text field (ui/scantiles.py setSessionField "tags"): comma or "·" between them
export const parseTags = value => String(value || "").replace(/·/g, ",").split(",").map(x => x.trim()).filter(Boolean);

// Key figures of a session (also for saved sessions in the statistics). game: "mtg" | "pokemon" | …
export function sessionStats(packs, info, game = "mtg") {
  // scanning cards, singles (trade, purchase): one list – no packs, no average per pack, no best pack
  const opened = hasPacks(info) ? packs.filter(p => p.cards.length) : [];
  const totals = packs.map(packTotal);
  const total = pyRound(pySum(totals), 2);
  const all = packs.flatMap(p => p.cards);
  const gained = all.filter(e => nOf(e) > 0);   // taken out by hand: no hit, no counter
  const priced = gained.filter(e => e.price != null);
  const bestI = opened.length ? maxBy([...packs.keys()], i => totals[i]) : null;
  const paid = Number(info.paid || 0);
  return {
    packs: opened.length,
    cards: all.reduce((s, e) => s + nOf(e), 0),
    total,
    avg_pack: opened.length ? pyRound(total / opened.length, 2) : 0.0,
    best_pack: bestI !== null ? { number: bestI + 1, total: totals[bestI] } : null,
    biggest_hit: priced.length ? { ...maxBy(priced, e => e.price) } : null,
    counts: counts(gained, game),
    paid,
    profit: paid ? pyRound(total - paid, 2) : null,
  };
}

// Counters of a session: the game's two rarity levels and the third counter (foil cards).
export function counts(cards, game = "mtg") {
  const g = counterOf(game);
  const [[, top], [, second]] = g.tiers;
  const rar = cards.map(e => String(e.rarity || "").toLowerCase());
  const third = e => !!e.foil;
  return { mythic: rar.filter(r => top.includes(r)).length, rare: rar.filter(r => second.includes(r)).length,
           foil: cards.filter(e => third(e)).length };
}

// Stand-ins until logic/finishes.js and logic/conditions.js exist (gordon-87): Non-Foil/Foil and Near Mint, like the
// desktop app for a printing without own finishes. Pass the real ones as opts.finishes / opts.conditions.
export const PLAIN_FINISHES = {
  options: () => [{ key: "nonfoil", label: "Non-Foil", short: "N", foil: false },
                  { key: "foil", label: "Foil", short: "F", foil: true }],
  editions: () => [],
  current(e) {
    const opts = this.options(e), keys = opts.map(o => o.key);
    if (keys.includes(e.finish)) return e.finish;
    if (e.foil) { const f = opts.filter(o => o.foil).map(o => o.key); return f.includes("reverse") ? "reverse" : f.includes("foil") ? "foil" : f[0] || keys[0]; }
    return opts.filter(o => !o.foil).map(o => o.key)[0] || keys[0];
  },
  apply(e, key) {
    const o = this.options(e).find(x => x.key === key);
    if (!o) return false;
    e.finish = key; e.foil = !!o.foil;
    return true;
  },
  nextKey(e) { const keys = this.options(e).map(o => o.key); return keys[(keys.indexOf(this.current(e)) + 1) % keys.length]; },
  defaultFor(card, foil = null) {
    return foil == null ? this.options(card)[0].key : this.current({ ...card, foil: !!foil, finish: null });
  },
};
const COND_KEYS = ["mint", "near_mint", "excellent", "good", "light_played", "played", "poor"];
export const PLAIN_CONDITIONS = {
  default: () => "near_mint",
  nextKey(e) {   // Cardmarket scale
    const c = COND_KEYS.includes(e.cond) ? e.cond : null;
    return c ? COND_KEYS[(COND_KEYS.indexOf(c) + 1) % COND_KEYS.length] : "near_mint";
  },
  apply(e, key, gradeBy = null, grade = null, note = null) {
    const before = [e.cond, e.grade_by, e.grade, e.cond_note].join("\u0000");
    delete e.grade_by; delete e.grade; delete e.cond_note;
    if (key === "graded") { e.cond = "graded"; e.grade_by = (gradeBy || "PSA").trim().slice(0, 12); e.grade = String(grade || "").trim().slice(0, 6); }
    else if (key === "other") { e.cond = "other"; e.cond_note = (note || "").trim().slice(0, 40); }
    else e.cond = COND_KEYS.includes(key) ? key : "near_mint";
    return before !== [e.cond, e.grade_by, e.grade, e.cond_note].join("\u0000");
  },
  fields(e) {
    const out = {};
    for (const k of ["cond", "grade_by", "grade", "cond_note"]) if (e[k] != null && e[k] !== "") out[k] = e[k];
    return out;
  },
};

export const RECENT_CARDS = 2;
export const REAPPEAR_SECONDS = 1.5;

// A session: all packs with their cards (price at the time of opening) and the info. packs[packs.length-1] is the
// current pack. Every change increments rev; the page then saves (save(store, s.toDict())).
// opts: game (key), finishes, conditions, defaultLang, langImg(enImg, lang) -> local image of the language version or
// null, priceLater(entry, done(eur, eurFoil)) – fills in a missing price, lacksLanguage(set, number, lang) -> true when
// the card data knows this print doesn't exist in that language (carddb.lacks_language), now() – for tests.
export class Session {
  constructor(cards = [], data = null, opts = {}) {
    this.cards = [...cards];
    this.opts = opts;
    this.game = opts.game || "mtg";
    this.fin = opts.finishes || PLAIN_FINISHES;
    this.cond = opts.conditions || PLAIN_CONDITIONS;
    this.now = opts.now || timeNow;
    data = data || {};
    const now = this.now();
    this.id = data.id || newId(stamp(now));
    this.started = "started" in data ? data.started : now;
    this.ended = data.ended ?? null;
    this.to_collection = data.collection ?? null;   // chosen when ending: add the cards to the collection?
    this.info = { ...INFO_DEFAULTS, ...(data.info || {}) };
    this.info.tags = [...(this.info.tags || [])];   // separate list per session
    if (!data.id && !("kind" in this.info)) this.info.kind = "cards";   // new: scanning cards; saved keep theirs
    this.packs = data.packs && data.packs.length ? data.packs : [{ opened: now, cards: [], type: this.info.pack_type }];
    this.current = null;
    this.last_counted = null;
    this.last_auto = null;     // last AUTOMATICALLY counted card (scan, not by hand) – for the scan sounds
    this.recent = [];          // [{id, seen}] of the recently counted cards (at most RECENT_CARDS)
    this.rev = 0;
    this.autostarted = 0.0;    // time at which the first card started the session by itself
    this.default_lang = opts.defaultLang || "en";   // language of newly scanned cards (settings)
  }

  // The language this log scans in (Scan tile → Settings → Language, info.scan_lang; null = all) – only if this print
  // exists in it (the card data knows its languages); else null and the default applies.
  scanLangFor(card) {
    const want = this.info.scan_lang;
    if (!want) return null;
    try {
      if (this.opts.lacksLanguage && this.opts.lacksLanguage(card.set, card.number, want)) return null;
    } catch { /* like the desktop: unknown = allowed */ }
    return want;
  }

  // --- Save / load ---
  toDict() {
    return { id: this.id, started: this.started, ended: this.ended, collection: this.to_collection,
             info: { ...this.info },
             packs: this.packs.map(p => ({ opened: p.opened, type: p.type || "booster", cards: p.cards.map(e => ({ ...e })) })),
             stats: sessionStats(this.packs, this.info, this.game) };
  }

  get pack() { return this.packs[this.packs.length - 1].cards; }

  // --- Recognition ---
  // Set a card's language; if the image of the language version is already there, show it right away.
  setLang(entry, lang) {
    const enImg = entry.img_en || entry.img;
    entry.lang = lang || "en";
    delete entry.img_en;
    entry.img = enImg;
    if (entry.lang !== "en") {
      entry.img_en = enImg;
      const local = this.opts.langImg ? this.opts.langImg(enImg, entry.lang) : null;
      if (local) entry.img = local;
    }
  }

  // Is the session running? New sessions only begin via "New session" (info.active = false until then).
  get active() { return this.info.active !== false; }

  autostart(now) {
    if (!this.active) { this.info.active = true; this.started = now; this.autostarted = now; }
  }

  add(card, foil = null, lang = null, finish = null, edition = null, cond = null) {
    this.autostart(this.now());
    const entry = { ...card, foil: false, added: this.now() };
    for (const k of ["cond", "grade_by", "grade", "cond_note"]) delete entry[k];   // never from the card
    Object.assign(entry, cond || { cond: this.cond.default() });
    // finish per game: as given, otherwise from foil, otherwise the printing's base finish
    this.fin.apply(entry, finish || this.fin.defaultFor(card, foil));
    if (edition) entry.edition = edition;
    delete entry.thumb;
    // an Asian print (Pokémon: own sets) brings its language – the default language is for western prints
    this.setLang(entry, lang || card.plang || this.scanLangFor(card) || this.default_lang);
    entry.price = priceOf(entry);
    if (!this.pack.length) this.packs[this.packs.length - 1].opened = entry.added;   // pack begins with its first card
    this.pack.push(entry);
    this.current = entry; this.last_counted = card.id;
    this.rev += 1;
    if (entry.eur == null && entry.eur_foil == null) this.priceLater(entry);
  }

  // Card without a price: ask the game for it and fill it in when it comes.
  priceLater(entry) {
    if (!this.opts.priceLater) return;
    this.opts.priceLater(entry, (eur, eurFoil) => {
      entry.eur = eur; entry.eur_foil = eurFoil;
      entry.price = priceOf(entry);
      this.rev += 1;
    });
  }

  pushRecent(id, seen) {
    this.recent.push({ id, seen });
    if (this.recent.length > RECENT_CARDS) this.recent.shift();
  }

  // Recognized card; the same card only counts again after an empty frame. lang: language read by OCR.
  // force: definitely another card (the same printing in another language right after) – counts despite the same ID.
  onCard(card, lang = null, force = false, foil = null) {
    const now = this.now();
    if (force) {
      this.add(card, foil, lang);
      this.last_auto = this.current;
      this.pushRecent(card.id, now);
      return;
    }
    const known = this.recent.find(r => r.id === card.id);
    if (known) {
      const gap = now - known.seen;
      known.seen = now;
      if (card.id === this.last_counted || gap < REAPPEAR_SECONDS) return;   // only gone briefly: no second count
    } else if (card.id === this.last_counted) return;
    this.add(card, foil, lang);
    this.last_auto = this.current;
    this.pushRecent(card.id, now);
  }

  addManual(card, foil = null, lang = null, finish = null, edition = null, cond = null) {
    this.add(card, foil, lang, finish, edition, cond);
  }

  onEmpty() {
    if (this.current !== null || this.last_counted !== null) {
      this.current = null; this.last_counted = null;
      this.rev += 1;
    }
  }

  newPack() {
    if (this.pack.length && hasPacks(this.info))   // scanning cards, singles: everything in one list
      this.packs.push({ opened: this.now(), cards: [], type: this.info.pack_type });
    this.current = null; this.last_counted = null;
    this.rev += 1;
  }

  // All cards, newest first, each with its pack (1-based) and its place in that pack (idx).
  cardsView() {
    const out = [];
    for (let pi = this.packs.length - 1; pi >= 0; pi--) {
      const cards = this.packs[pi].cards;
      for (let ci = cards.length - 1; ci >= 0; ci--) out.push({ ...cards[ci], pack: pi + 1, idx: ci });
    }
    return out;
  }

  // Switch what the session is -> false when not possible (to "cards" with more than one pack: merge first).
  setKind(kind) {
    if (!SCAN_KINDS.includes(kind) || !SCAN_KINDS.includes(kindOf(this.info))) return false;
    if (kind !== "packs" && this.packs.length > 1) return false;
    this.info.kind = kind;
    this.rev += 1;
    return true;
  }

  setInfo(kw) {
    Object.assign(this.info, kw);
    this.rev += 1;
  }

  // Set a pack's type (p = null: current pack – then also the default for the next packs).
  setPackType(key, p = null) {
    this.packs[p === null ? this.packs.length - 1 : p].type = key;
    if (p === null || p === this.packs.length - 1) this.info.pack_type = key;
    this.rev += 1;
  }

  // --- Editing (p = pack index, i = card index; null = current pack / last card) ---
  entryAt(p, i) {
    const cards = this.packs[p === null ? this.packs.length - 1 : p].cards;
    return [cards, i === null ? cards.length - 1 : i];
  }

  forget(id) { this.recent = this.recent.filter(r => r.id !== id); }

  // Removes a card (default: the last one of the current pack).
  undo(i = null, p = null) {
    const [cards, at] = this.entryAt(p, i);
    if (!cards.length) return;
    const [e] = cards.splice(at, 1);
    if (e === this.current) this.current = null;
    this.last_counted = null;
    this.forget(e.id);   // so it can be scanned again right away
    this.rev += 1;
  }

  // Undo of a removal (the scan list's ✕): the very same entry back at its place.
  putBack(e, i, p) {
    if (p >= 0 && p < this.packs.length) {
      const cards = this.packs[p].cards;
      cards.splice(Math.min(Math.max(0, i), cards.length), 0, e);
      this.rev += 1;
    }
  }

  // Count the same card once more (same printing, language, foil) – right after it.
  duplicate(i = null, p = null) {
    const [cards, at] = this.entryAt(p, i);
    if (!cards.length) return;
    cards.splice(at + 1, 0, { ...cards[at], added: this.now() });
    this.rev += 1;
  }

  // To the printing's next finish (Magic non-foil ↔ foil, Pokémon normal → holo → reverse holo → normal …).
  toggleFoil(i = null, p = null) {
    const [cards, at] = this.entryAt(p, i);
    if (!cards.length) return;
    const e = cards[at];
    this.fin.apply(e, this.fin.nextKey(e));
    e.price = priceOf(e);
    this.rev += 1;
  }

  // Next condition grade (NM → EX → … on the user's scale).
  toggleCond(i = null, p = null) {
    const [cards, at] = this.entryAt(p, i);
    if (!cards.length) return;
    const e = cards[at];
    this.cond.apply(e, this.cond.nextKey(e));
    this.rev += 1;
  }

  // Trade scan: mark a card as "giving away" (or unmark it) -> new state or null.
  toggleOut(i = null, p = null) {
    const [cards, at] = this.entryAt(p, i);
    if (!cards.length) return null;
    const e = cards[at];
    e.out = !e.out;
    if (!e.out) delete e.out;
    this.rev += 1;
    return !!e.out;
  }

  // Replace a misrecognized card with another one (without foil/lang given, both are kept).
  replace(card, i = null, p = null, foil = null, lang = null, finish = null, edition = null) {
    const [cards, at] = this.entryAt(p, i);
    if (!cards.length) return;
    const old = cards[at];
    if (foil === null && finish === null) {
      foil = (old.foil && card.eur_foil != null) ? old.foil
        : JSON.stringify(card.finishes) === JSON.stringify(["foil"]);
      finish = old.finish ?? null;   // same finish, if the new printing has it
    }
    const e = { ...card, foil: !!foil, added: "added" in old ? old.added : this.now() };
    delete e.finish; delete e.edition;
    if (!(finish && this.fin.apply(e, finish))) this.fin.apply(e, this.fin.defaultFor(card, foil));
    Object.assign(e, this.cond.fields(old));   // different printing, same copy: condition stays
    const ed = edition !== null ? edition : old.edition;
    if (ed && this.fin.editions(e).some(x => x.key === ed)) e.edition = ed;
    delete e.thumb; delete e.img_en;
    this.setLang(e, lang || old.lang || "en");
    e.price = priceOf(e);
    cards[at] = e;
    if (old === this.current) this.current = e;
    this.last_counted = null;
    this.rev += 1;
  }

  // Correct the printing of an already counted card (answer to the follow-up question).
  replaceAdded(added, card) {
    const pos = this.find(added);
    if (pos) this.replace(card, pos[1], pos[0]);
  }

  // [pack index, card index] of the card with this timestamp, or null.
  find(added) {
    for (let pi = 0; pi < this.packs.length; pi++) {
      const ci = this.packs[pi].cards.findIndex(e => e.added === added);
      if (ci >= 0) return [pi, ci];
    }
    return null;
  }

  // Change a card's language/foil/finish/edition/condition. edition "" = none. cond: {cond, grade_by, grade, cond_note}
  setCard(added, { lang = null, foil = null, finish = null, edition = null, cond = null } = {}) {
    const pos = this.find(added);
    if (!pos) return false;
    const e = this.packs[pos[0]].cards[pos[1]];
    if (lang !== null) this.setLang(e, lang);
    if (finish !== null) {
      this.fin.apply(e, finish);
      e.price = priceOf(e);
    } else if (foil !== null) {
      e.foil = !!foil;
      delete e.finish;
      e.price = priceOf(e);
    }
    if (edition !== null) {
      if (edition && this.fin.editions(e).some(x => x.key === edition)) e.edition = edition;   // only where it exists
      else delete e.edition;
    }
    if (cond !== null) this.cond.apply(e, cond.cond, cond.grade_by, cond.grade, cond.cond_note);
    this.rev += 1;
    return true;
  }

  // Note a change made from the library on the log card: {field: [before, after]} – shown as a grey line under it in
  // the log (logs as the library's source: the change is where the copy came from).
  noteEdit(added, changes) {
    if (!changes || !Object.keys(changes).length) return false;
    const pos = this.find(added);
    if (!pos) return false;
    const e = this.packs[pos[0]].cards[pos[1]];
    const ch = {};
    for (const [k, v] of Object.entries(changes)) ch[k] = [...v];
    (e.edits ||= []).push({ t: this.now(), changes: ch });
    this.rev += 1;
    return true;
  }

  // Fill in the downloaded image of the language version (only if the language still matches).
  setImage(added, lang, img) {
    const pos = this.find(added);
    if (!pos) return;
    const e = this.packs[pos[0]].cards[pos[1]];
    if (e.lang === lang && img && e.img !== img) {
      e.img = img;
      if (this.current && this.current.added === added) this.current = e;
      this.rev += 1;
    }
  }

  // Remove exactly this entry (scanner miscount). -> true if it was still there.
  removeEntry(entry) {
    for (const p of this.packs) {
      const i = p.cards.indexOf(entry);
      if (i < 0) continue;
      p.cards.splice(i, 1);
      if (entry === this.current) this.current = null;
      this.last_counted = null;
      this.forget(entry.id);
      this.rev += 1;
      return true;
    }
    return false;
  }

  // Accidental "New pack": back to the previous pack while the new one is still empty. -> true if so.
  undoNewPack() {
    if (this.packs.length > 1 && !this.packs[this.packs.length - 1].cards.length) {
      this.packs.pop();
      this.current = null; this.last_counted = null;
      this.rev += 1;
      return true;
    }
    return false;
  }

  // Merge pack p into the pack before it (cards ended up in the wrong, new pack). -> true if so.
  mergeIntoPrevious(p) {
    if (p > 0 && p < this.packs.length) {
      this.packs[p - 1].cards.push(...this.packs[p].cards);
      this.packs.splice(p, 1);
      this.current = null; this.last_counted = null;
      this.rev += 1;
      return true;
    }
    return false;
  }

  deletePack(p) {
    if (this.packs.length > 1 || this.packs[0].cards.length) {
      this.packs.splice(p, 1);
      if (!this.packs.length) this.packs = [{ opened: this.now(), cards: [], type: this.info.pack_type }];
      this.current = null; this.last_counted = null;
      this.rev += 1;
    }
  }

  // After a price update: take over the new card list, refresh the prices in the current pack.
  reprice(cards) {
    const byId = new Map(cards.map(c => [c.id, c]));
    for (const e of this.pack) {
      const c = byId.get(e.id);
      if (c) { e.eur = c.eur; e.eur_foil = c.eur_foil; e.price = priceOf(e); }
    }
    this.cards = cards;
    this.rev += 1;
  }

  snapshot() {
    const stats = sessionStats(this.packs, this.info, this.game);
    const last = this.packs[this.packs.length - 1];
    return {
      rev: this.rev,
      current: this.current ? { ...this.current } : null,
      pack: this.pack.map(e => ({ ...e })),
      pack_number: this.packs.length,
      singles: this.info.kind === "singles",
      kind: kindOf(this.info),
      packs_shown: hasPacks(this.info),
      can_cards: this.packs.length <= 1,   // packs -> cards only while there's at most one pack
      pack_type: last.type || this.info.pack_type || "booster",
      pack_total: packTotal(last),
      session_total: stats.total,
      stats,
      info: { ...this.info },
    };
  }
}

// ---------- Saved sessions (collection/sessions.py) – store collection "sessions", one object per session ----------
export const COLL = "sessions";

export const save = (store, data) => store.put(COLL, data);
export const load = (store, sid) => store.get(COLL, sid);
export const exists = async (store, sid) => (await store.get(COLL, sid)) != null;
export const remove = (store, sid) => store.del(COLL, sid);   // sessions.delete

// Own import (Import/Export → Collection): one session per import run (kind "import"; older ones carry info "import").
export function isImport(d) {
  const info = d.info || {};
  return !!info.import || info.kind === "import";
}

// The day's changes by hand (collection/manual.py).
export const isManual = d => (d.info || {}).kind === "manual";

// Singles session (trade, purchase): every card counts individually, no packs – not in the pack statistics.
export const isSingles = d => (d.info || {}).kind === "singles";

// Counts in the value statistics? Not trades and purchases (booked, not gained), not imports (a whole collection at
// once would swamp the session figures).
export const countsInStats = d => !isImport(d) && !isSingles(d);

// Counts in the pack figures (Ø per pack, best pack, …)? Only opening boosters.
export const countsForPacks = d => countsInStats(d) && hasPacks(d.info);

// ---------- the trash (sessions.py, SYNC-PLAN §3b: the logs are the library's source, a log never just disappears) ----
export const HIDE_DAYS = 60;   // a log "in the trash" (hidden) this long, then it goes for good – oldest first

// In the trash: hidden, not deleted. {at: time, kept: the cards stay in the library}
export const isHidden = d => !!d.hidden;

// Put a log into the trash (it stays in the store, hidden). kept: its cards stay in the library (the log keeps counting
// for it) – else it is taken out of the library (collection: false). -> the log dict or null.
export async function hide(store, sid, kept, now = timeNow()) {
  const d = await load(store, sid);
  if (!d) return null;
  d.hidden = { at: now, kept: !!kept };
  if (!kept) d.collection = false;
  await save(store, d);
  return d;
}

// Back out of the trash. -> the log dict or null.
export async function unhide(store, sid) {
  const d = await load(store, sid);
  if (!d) return null;
  delete d.hidden;
  await save(store, d);
  return d;
}

// The logs in the trash, newest hidden first.
export async function hiddenAll(store) {
  const out = (await loadAll(store, true)).filter(isHidden);
  return out.map((d, i) => [d, i]).sort((a, b) => ((b[0].hidden || {}).at || 0) - ((a[0].hidden || {}).at || 0) || a[1] - b[1])
    .map(x => x[0]);
}

// Hidden longer than HIDE_DAYS: [log] – oldest first (the caller turns their cards into lines, then deletes).
export async function dueForGood(store, now = timeNow()) {
  const old = (await hiddenAll(store)).filter(d => now - ((d.hidden || {}).at ?? now) > HIDE_DAYS * 86400);
  return old.map((d, i) => [d, i]).sort((a, b) => a[0].hidden.at - b[0].hidden.at || a[1] - b[1]).map(x => x[0]);
}

// All sessions, newest first – without the ones in the trash (hidden), unless includeHidden (the library's sum counts
// them too: a hidden log with kept cards still holds them).
export async function loadAll(store, includeHidden = false) {
  let out = (await store.all(COLL)).filter(s => s && typeof s === "object");
  if (!includeHidden) out = out.filter(d => !isHidden(d));
  return sortNewest(out);
}

// Python's sort(key=started, reverse=True): stable, equal ones keep their order
export const sortNewest = list => list.map((s, i) => [s, i])
  .sort((a, b) => (b[0].started || 0) - (a[0].started || 0) || a[1] - b[1]).map(x => x[0]);

// The most recently started, unfinished session with cards (to resume after a restart). Open sessions without any
// cards (started, never used) are quietly ended – otherwise an empty one "runs" forever.
export async function latestOpen(store) {
  for (const s of await loadAll(store)) {
    if (s.ended) continue;
    if ((s.packs || []).some(p => p.cards && p.cards.length)) return s;
    s.ended = s.started || timeNow();
    await save(store, s);
  }
  return null;
}
