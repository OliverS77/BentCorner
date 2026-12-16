// collection/collection.py 1:1 – your own collection. Each copy (or stack of identical copies) is one entry:
//   {uid, id (card, "<scryfall-id>_0"), name, set, number, rarity, finishes, booster, eur, eur_foil, img, url, lang,
//    foil, count, added (seconds), src ("<session-id>/<repr(added)>" or null = by hand), optional finish/edition,
//    cond (+ grade_by/grade/cond_note), pack}
// The same synchronous API as the desktop (get, add, update, set_count, remove, restore_items, sync_session,
// detach_session, remove_session, groups, owned, summary); everything in memory, `await coll.save()` writes what
// changed into the store ("items" keyed by uid, "hidden" = the session copies taken out by hand).
import * as conditions from "./conditions.js";
import { pyReprFloat, pySum, pyRound, hexId } from "./py.js";

export const CARD_KEYS = ["id", "name", "set", "number", "rarity", "finishes", "booster", "eur", "eur_foil", "img", "url"];
export const ALL_LANGS = [["en", "EN", "English"], ["de", "DE", "Deutsch"], ["fr", "FR", "Français"], ["it", "IT", "Italiano"],
  ["es", "ES", "Español"], ["pt", "PT", "Português"], ["ja", "JP", "日本語"], ["ko", "KR", "한국어"], ["ru", "RU", "Русский"],
  ["zhs", "CS", "简体中文"], ["zht", "CT", "繁體中文"], ["th", "TH", "ไทย"], ["id", "ID", "Bahasa Indonesia"]];
const LANG_SHORT = Object.fromEntries(ALL_LANGS.map(([c, s]) => [c, s]));
// the languages of a game (games/<game>.py languages; Magic's when a game has none), in ALL_LANGS order
const GAME_LANGS = { mtg: ["en", "de", "fr", "it", "es", "pt", "ja", "ko", "ru", "zhs", "zht"],
                     pokemon: ["en", "de", "fr", "it", "es", "pt", "ja", "ko", "zhs", "zht", "th", "id"],
                     yugioh: ["en", "de", "fr", "it", "pt", "es", "ja", "ko", "zhs"], lorcana: ["en", "de", "fr", "it", "ja"] };
export const gameLangs = game => ALL_LANGS.map(x => x[0]).filter(c => (GAME_LANGS[game] || GAME_LANGS.mtg).includes(c));
export const langShort = code => LANG_SHORT[code || "en"] || (code || "en").toUpperCase();

// "<scryfall-id>_<face>" -> "<scryfall-id>"
export function scryfallId(cardId) {
  const i = cardId.lastIndexOf("_");
  const sid = i < 0 ? "" : cardId.slice(0, i), face = i < 0 ? cardId : cardId.slice(i + 1);
  return /^\d+$/.test(face) && sid ? sid : cardId;
}

export const price = item => item.foil ? item.eur_foil : item.eur;

// what distinguishes a copy of the same printing: foil price, finish, edition, condition
export function variantKey(it) {
  const c = it.cond;
  return [!!it.foil, it.finish || "", it.edition || "", !c || c === "near_mint" ? "near_mint" : conditions.ident(it)];
}
const vk = it => JSON.stringify(variantKey(it));

// entries -> groups (same card + language + finish/edition)
export function groupsOf(items) {
  const out = new Map();
  for (const it of items) {
    const key = JSON.stringify([scryfallId(it.id), it.lang || "en", ...variantKey(it)]);
    let g = out.get(key);
    if (!g) out.set(key, g = { ...it, sid: scryfallId(it.id), count: 0, items: [], last: 0 });
    g.count += it.count ?? 1;
    g.items.push(it);
    g.last = Math.max(g.last, it.added || 0);
  }
  return [...out.values()];
}

const now = () => Date.now() / 1000;
const pick = (o, keys) => Object.fromEntries(keys.map(k => [k, o[k] ?? null]));
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export class Collection {
  constructor(items = [], hidden = []) {
    this.items = items;
    this.hidden = new Set(hidden);
    this.rev = 0;
    this._saved = new Map(items.map(it => [it.uid, JSON.stringify(it)]));   // what the store has
    this._hiddenSaved = new Set(this.hidden);
    this.clock = now;                 // tests set a fixed clock
    this.newUid = () => hexId(12);    // like uuid.uuid4().hex[:12]
  }

  static async load(store) {
    const items = (await store.all("items")).map(({ _t, ...it }) => it);
    const hidden = (await store.all("hidden")).map(h => h.id);
    return new Collection(items, hidden);
  }

  // writes what changed since load / the last save: changed items, gone items, the hidden set
  async save(store) {
    const seen = new Set();
    const put = [];
    for (const it of this.items) {
      seen.add(it.uid);
      const j = JSON.stringify(it);
      if (this._saved.get(it.uid) !== j) put.push(it);
    }
    if (put.length) await store.putMany("items", put);
    for (const uid of [...this._saved.keys()]) if (!seen.has(uid)) await store.del("items", uid);
    const addH = [...this.hidden].filter(h => !this._hiddenSaved.has(h));
    if (addH.length) await store.putMany("hidden", addH.map(id => ({ id })));
    for (const h of this._hiddenSaved) if (!this.hidden.has(h)) await store.del("hidden", h);
    this._saved = new Map(this.items.map(it => [it.uid, JSON.stringify(it)]));
    this._hiddenSaved = new Set(this.hidden);
  }

  _fromCard(card, lang, foil, count, src = null, added = null, finish = null, edition = null, cond = null) {
    const item = pick(card, CARD_KEYS);
    Object.assign(item, { uid: this.newUid(), lang: lang || "en", foil: !!foil, count: Math.trunc(count),
                          added: added || this.clock(), src });
    if (finish) item.finish = finish;
    if (edition) item.edition = edition;
    Object.assign(item, cond || { cond: conditions.deflt() });
    if (card.img_en) item.img = card.img_en;
    return item;
  }

  // --- sessions ---
  // take over the cards of a session (dict as in sessions.py) -> changed? Changes by hand (kind "manual") never.
  sync_session(sess) {
    if ((sess.info || {}).kind === "manual") return false;
    const prefix = sess.id + "/";
    const want = new Map();
    (sess.packs || []).forEach((pack, pi) => {
      for (const e of pack.cards || []) {
        if (e.out) continue;   // trade scan: given away – booked, not collected
        want.set(prefix + pyReprFloat(e.added ?? 0), [e, pi]);
      }
    });
    let changed = false;
    const keep = [], have = new Set();
    for (const it of this.items) {
      const src = it.src;
      if (!src || !src.startsWith(prefix)) { keep.push(it); continue; }
      if (!want.has(src)) { changed = true; continue; }   // removed in the session
      const [e, pi] = want.get(src);
      const nw = pick(e, CARD_KEYS);
      if (e.img_en) nw.img = e.img_en;
      Object.assign(nw, { lang: e.lang || "en", foil: !!e.foil, pack: pi + 1 });
      for (const k of ["finish", "edition", "cond", "grade_by", "grade", "cond_note", "from_print"]) {   // only if set
        if (e[k] || it[k]) nw[k] = e[k] ?? null;
      }
      if (Object.entries(nw).some(([k, v]) => !same(it[k], v))) { Object.assign(it, nw); changed = true; }
      have.add(src);
      keep.push(it);
    }
    for (const [src, [e, pi]] of want) {
      if (have.has(src) || this.hidden.has(src)) continue;
      const f = conditions.fields(e);
      const item = this._fromCard(e, e.lang, e.foil, 1, src, e.added, e.finish, e.edition,
                                  Object.keys(f).length ? f : { cond: conditions.DEFAULT });
      item.pack = pi + 1;
      if (e.from_print) item.from_print = e.from_print;   // the print it sat on before a move (printmove) – the way back
      keep.push(item);
      changed = true;
    }
    if (changed) { this.items = keep; this.rev++; }
    return changed;
  }

  // the session is deleted; its cards stay as standalone entries
  detach_session(sid) {
    for (const it of this.items) if ((it.src || "").startsWith(sid + "/")) { it.src = null; it.from_session = sid; }
    this.rev++;
  }

  // from the trash: entries back (same uid not twice)
  restore_items(items) {
    const have = new Set(this.items.map(it => it.uid));
    for (const it of items) if (!have.has(it.uid)) this.items.push({ ...it });
    this.rev++;
  }

  // the session's cards out; "hidden" stays (taken-out copies don't come back when it's added again)
  remove_session(sid) {
    this.items = this.items.filter(it => !(it.src || "").startsWith(sid + "/"));
    this.rev++;
  }

  // --- by hand ---
  add(card, lang = "en", foil = false, count = 1, finish = null, edition = null, cond = null) {
    cond = cond || { cond: conditions.deflt() };
    const want = JSON.stringify([!!foil, finish || "", edition || "", conditions.ident(cond)]);
    for (const it of this.items) {
      if (!it.src && it.id === card.id && it.lang === lang && vk(it) === want) {
        it.count += Math.trunc(count);
        this.rev++;
        return it;
      }
    }
    const item = this._fromCard(card, lang, foil, count, null, null, finish, edition, cond);
    this.items.push(item);
    this.rev++;
    return item;
  }

  get(uid) { return this.items.find(it => it.uid === uid) || null; }

  update(uid, fields) {
    const it = this.get(uid);
    if (it) { Object.assign(it, fields); this.rev++; }
    return it;
  }

  set_count(uid, n) {
    const it = this.get(uid);
    if (!it) return;
    if (n > 0) it.count = Math.trunc(n);
    else {
      this.items.splice(this.items.indexOf(it), 1);
      if (it.src) this.hidden.add(it.src);
    }
    this.rev++;
  }

  remove(uid) { this.set_count(uid, 0); }

  // prices: Map(scryfall-id -> [eur, eur_foil])
  reprice(prices) {
    let n = 0;
    for (const it of this.items) {
      const p = prices.get(scryfallId(it.id));
      if (p && (it.eur !== p[0] || it.eur_foil !== p[1])) { [it.eur, it.eur_foil] = p; n++; }
    }
    if (n) this.rev++;
    return n;
  }

  // --- evaluation ---
  groups() { return groupsOf(this.items); }

  owned() {
    const out = new Map();
    for (const it of this.items) { const sid = scryfallId(it.id); out.set(sid, (out.get(sid) || 0) + (it.count ?? 1)); }
    return out;
  }

  summary() {
    const n = this.items.reduce((s, it) => s + (it.count ?? 1), 0);
    const value = pySum(this.items.map(it => (price(it) || 0) * (it.count ?? 1)));
    const langs = {};
    for (const it of this.items) langs[it.lang || "en"] = (langs[it.lang || "en"] || 0) + (it.count ?? 1);
    const unique = new Set(this.items.map(it => scryfallId(it.id))).size;
    return { cards: n, unique, value: pyRound(value, 2), langs };
  }
}
