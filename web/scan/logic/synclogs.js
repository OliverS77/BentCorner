// The collection in the sync: the logs are the source (docs/web/SYNC-LOGS.md, SYNC-PLAN §3b) – 1:1 port of the
// desktop's collection/synclogs.py (performance, desk-logsync 3f2179ae), the pure core: no files, no network. Both are
// checked against docs/web/synclog-vectors.json (test/synclogs.fixture.json, made by tools/make_synclog_vectors.py).
//
// The library itself is never synced. What travels are the logs (scans, imports, „By hand“, trades), the trade
// bookings and the trade marks; every device computes the library from them with the same rules as logic/logsum.js
// (copies) and the shadow (fields per copy). Four kinds of entries (syncops: last writer wins per field, a removed
// entry is a tombstone):
//   logs        <log id>                 the log's head: kind, title, started, ended, collection, hidden, info, packs
//   logrows     <log id>|<added µs>      one card of a log, or one line „By hand“
//               <log id>|gone|<lib key>  a log card that left without a line (the „gone“ list of a „By hand“ log)
//   bookings    <booking id>             a trade booking: when, what it took (lib key + copies), the booking itself
//   trademarks  <lib key>                copies marked for trading (the entry's "trade"), only while > 0
//
// Library keys: a log card is its row key "<log>|<added µs>" (the stored src is "<log>/<repr(added)>"); a copy added
// by hand is "uid:<uid>". Times are whole numbers (no floats in the checksum): µs/ms = floor(t × 10⁶ / 10³ + 0.5) –
// never Math.round (Python's round() differs at .5). Prices are whole cents. What only one side reads back as a whole
// (a log's info, a booking, the entry a removal saved) travels as a JSON text – carried as it is, never re-encoded:
// Python and JS write numbers differently (1.0 / 1), which doesn't matter as long as nobody makes it anew.
import { cmpStr, checksum as sha } from "./syncops.js";
import { pyReprFloat, hexId } from "./py.js";

export const CARD = ["id", "name", "set", "number", "lang", "foil", "finish", "edition", "cond", "grade_by", "grade", "cond_note",
  "from_print"];
export const SYNC_FIELDS = ["id", "lang", "foil", "finish", "edition", "cond", "grade_by", "grade", "cond_note"];   // = shadow
export const LOCAL_INFO = ["active"];   // the running log on this device – never synced
export const KINDS = ["logs", "logrows", "bookings", "trademarks"];

const blank = v => v === null || v === undefined || v === "";
// Python's truthiness for the values here (strings, numbers, bools, lists, dicts)
const truthy = v => !(v === null || v === undefined || v === false || v === 0 || v === "" || Number.isNaN(v)
  || (Array.isArray(v) && !v.length) || (typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length));
const pyStr = v => (v === null || v === undefined ? "None" : v === true ? "True" : v === false ? "False" : String(v));
const int = v => Math.trunc(Number(v) || 0);   // int(x or 0)
const sorted = keys => [...keys].sort(cmpStr);

export const us = t => Math.floor(Number(t) * 1e6 + 0.5);
export const ms = t => (blank(t) ? null : Math.floor(Number(t) * 1e3 + 0.5));
export const cents = x => (blank(x) ? null : Math.floor(Number(x) * 100 + 0.5));

// a JSON text of a whole object (sorted keys, no spaces) – carried, never compared field by field
export function text(obj) {
  const walk = x => {
    if (Array.isArray(x)) return "[" + x.map(v => (v === undefined ? "null" : walk(v))).join(",") + "]";
    if (x !== null && typeof x === "object")
      return "{" + sorted(Object.keys(x).filter(k => x[k] !== undefined)).map(k => JSON.stringify(k) + ":" + walk(x[k])).join(",") + "}";
    return JSON.stringify(x ?? null);
  };
  return walk(obj);
}

export const rowKey = (sid, added) => `${sid}|${us(added)}`;

// a stored src "<log>/<repr(added)>" -> the library key "<log>|<added µs>" (none stays null)
export function keyOfSrc(src) {
  if (!src) return null;
  const s = String(src), i = s.lastIndexOf("/");
  const added = s.slice(i + 1).trim();
  if (!added || !Number.isFinite(Number(added))) return null;
  return rowKey(i < 0 ? "" : s.slice(0, i), Number(added));
}

// a collection entry -> its library key
export const libKey = item => keyOfSrc(item?.src) || "uid:" + pyStr(item?.uid);

export function logKind(d) {
  const info = d.info || {};
  if (info.kind === "manual") return "manual";
  if (truthy(info.import)) return "import";
  return info.kind || "packs";
}

const clean = e => Object.fromEntries(Object.entries(e).filter(([, v]) => v !== null && v !== undefined));

function card(e) {
  const out = {};
  for (const k of CARD) if (!blank(e[k])) out[k] = e[k];
  out.lang = e.lang || "en";
  out.foil = truthy(e.foil);
  return out;
}

// an edit's before/after value without floats (fields are text/bools; a stray number goes as text)
const plain = v => (typeof v === "number" && !Number.isInteger(v) ? String(v) : v);

// the stored documents -> {kind: {key: entry}} with only synced fields.
// logs: all session documents (hidden too); bookings: the bookings; items: the collection now – for the trade marks
// and to resolve the key of an old „By hand“ line that names neither src nor its entry (logsum keyOfUid)
export function explode(logs, bookings, items = []) {
  const byUid = new Map();
  for (const it of items) byUid.set(it.uid, libKey(it));
  const uidKey = uid => byUid.get(uid) ?? (uid === null ? byUid.get(undefined) : uid === undefined ? byUid.get(null) : undefined);
  const out = Object.fromEntries(KINDS.map(k => [k, {}]));
  for (const d of logs) {
    const sid = d.id, kind = logKind(d);
    const info = Object.fromEntries(Object.entries(d.info || {}).filter(([k]) => !LOCAL_INFO.includes(k)));
    const hid = d.hidden;
    out.logs[sid] = clean({
      kind, title: (d.info || {}).title || "", started: ms(d.started), ended: ms(d.ended),
      collection: d.collection !== false,
      hidden: hid && typeof hid === "object" && !Array.isArray(hid) ? { at: ms(hid.at), kept: truthy(hid.kept) } : null,
      info: text(info),
      packs: (d.packs || []).map(p => [ms(p.opened), p.type || ""]),
    });
    (d.packs || []).forEach((p, pi) => {
      for (const e of p.cards || []) {
        const r = card(e);
        if (!blank(e.price)) r.price = cents(e.price);
        if (kind === "manual") {
          if (e.uid !== null && e.uid !== undefined) r.uid = pyStr(e.uid);
          r.delta = int(e.delta);
          const snap = truthy(e.item) ? e.item : null;
          r.key = uidKey(e.uid) || keyOfSrc(e.src) || (snap ? libKey(snap) : null) || "uid:" + pyStr(e.uid);
          if (e.src) r.src = keyOfSrc(e.src);
          if (snap) r.item = text(snap);
          if (truthy(e.edit)) r.edit = Object.fromEntries(Object.entries(e.edit).map(([k, v]) => [k, [plain(v[0]), plain(v[1])]]));
          if (e.why) r.why = e.why;
        } else {
          r.pack = pi;
          if (truthy(e.out)) r.out = true;
        }
        out.logrows[rowKey(sid, e.added ?? 0)] = r;
      }
    });
    if (kind === "manual") {
      for (const src of d.gone || []) out.logrows[`${sid}|gone|${keyOfSrc(src) || pyStr(src)}`] = { gone: true };
    }
  }
  for (const b of bookings) {
    out.bookings[b.id] = {
      t: ms(b.t),
      taken: (b.taken || []).map(tk => [uidKey(tk.uid) || (tk.item ? libKey(tk.item) : "uid:" + pyStr(tk.uid)), int(tk.n)]),
      doc: text(b),
    };
  }
  for (const it of items) {
    const n = int(it.trade);
    if (n > 0) {
      const k = libKey(it);
      out.trademarks[k] = { n: (out.trademarks[k]?.n || 0) + n };
    }
  }
  return out;
}

function norm(k, v) {
  if (k === "lang") return v || "en";
  if (k === "foil") return truthy(v);
  if (k === "cond") return v || "near_mint";
  return truthy(v) ? v : null;
}

export const fieldsOf = e => Object.fromEntries(SYNC_FIELDS.map(k => [k, norm(k, e[k])]));

// -> {lib key: copies} (logsum.expected on the synced form; zero and below included)
export const expected = view => Object.fromEntries(compute(view)[0]);

// -> {lib key: fields + "count" (+ "trade")} for every key with copies (the shadow's rebuild on the synced form).
// view: {kind: {key: entry}} – State.view of each kind, or explode()
export function library(view) {
  const [counts, fields] = compute(view);
  const marks = view.trademarks || {};
  const res = {};
  for (const [k, n] of counts) {
    if (n <= 0) continue;
    res[k] = { ...(fields.get(k) || {}), count: n };
    const t = int(marks[k]?.n);
    if (t > 0) res[k].trade = Math.min(t, n);
  }
  return res;
}

function compute(view) {
  const logs = view.logs || {}, rows = view.logrows || {};
  const part = k => { const i = k.indexOf("|"); return i < 0 ? [k, ""] : [k.slice(0, i), k.slice(i + 1)]; };
  const gone = new Set();
  for (const [k, r] of Object.entries(rows)) {
    const [sid, rest] = part(k);
    if (r.gone && logs[sid]?.kind === "manual" && rest.startsWith("gone|")) gone.add(rest.slice(5));
  }
  const counts = new Map(), fields = new Map(), hand = [];
  for (const k of sorted(Object.keys(rows))) {
    const r = rows[k];
    const [sid, rest] = part(k);
    const lg = logs[sid];
    if (lg === undefined || lg === null || truthy(r.gone) || rest.startsWith("gone|")) continue;
    if (lg.kind === "manual") {
      hand.push([Number(rest), k, r]);
      continue;
    }
    if (lg.collection === false || lg.ended === null || lg.ended === undefined || truthy(r.out) || gone.has(k)) continue;
    counts.set(k, (counts.get(k) || 0) + 1);
    fields.set(k, fieldsOf(r));
  }
  hand.sort((a, b) => (a[0] !== b[0] ? (a[0] < b[0] ? -1 : 1) : cmpStr(a[1], b[1])));
  for (const [, , r] of hand) {
    if (!truthy(r.uid)) continue;
    const key = r.key || "uid:" + r.uid, delta = int(r.delta);
    if (delta) counts.set(key, (counts.get(key) || 0) + delta);
    if (key.startsWith("uid:") && delta > 0) fields.set(key, fieldsOf(r));
    if (truthy(r.edit)) {
      if (!fields.has(key)) fields.set(key, fieldsOf(r));
      const f = fields.get(key);
      for (const [fk, ba] of Object.entries(r.edit)) if (SYNC_FIELDS.includes(fk)) f[fk] = norm(fk, ba[1]);
    }
  }
  for (const b of Object.values(view.bookings || {})) {
    for (const [key, n] of b.taken || []) counts.set(key, (counts.get(key) || 0) - int(n));
  }
  return [counts, fields];
}

// a new line's "added": t, moved on by 1 µs while another line of the log has the same µs (its row key must be
// unique – a float step of 1e-6 alone can land in the same µs)
export function freeAdded(cards, t) {
  const taken = new Set((cards || []).map(c => us(c.added ?? 0)));
  while (taken.has(us(t))) t = (us(t) + 1) / 1e6;
  return t;
}

// switching the sync on (once): lines of one log that share a µs (written before freeAdded) get their own – each later
// one moves to the next free µs. Every reference moves along: collection src, hidden, the "gone" lists, the src of
// lines „By hand“ and of the entries they saved, the entries bookings took. Changes the given objects in place.
// -> the ids of the logs that changed (the caller saves them, the collection and the bookings)
export function spread(logs, items = [], hidden = null, bookings = []) {
  const moved = new Map(), changed = [];
  for (const d of logs) {
    const cards = (d.packs || []).flatMap(p => p.cards || []).map((e, i) => [e, i])
      .sort((a, b) => Number(a[0].added ?? 0) - Number(b[0].added ?? 0) || a[1] - b[1]).map(x => x[0]);
    let last = null;
    for (const e of cards) {
      let u = us(e.added ?? 0);
      if (last !== null && u <= last) {
        const old = e.added ?? 0;
        e.added = (last + 1) / 1e6;
        while (us(e.added) <= last) e.added += 1e-7;
        moved.set(`${d.id}/${pyReprFloat(Number(old))}`, `${d.id}/${pyReprFloat(e.added)}`);
        if (!changed.includes(d.id)) changed.push(d.id);
        u = us(e.added);
      }
      last = u;
    }
  }
  if (!moved.size) return changed;
  const fix = (obj, field = "src") => {
    if (obj && typeof obj === "object" && moved.has(obj[field])) {
      obj[field] = moved.get(obj[field]);
      return true;
    }
    return false;
  };
  for (const it of items) fix(it);
  if (hidden) {
    for (const s of [...hidden].filter(s => moved.has(s))) {
      hidden.delete(s);
      hidden.add(moved.get(s));
    }
  }
  for (const d of logs) {
    let hit = false;
    if (d.gone && d.gone.length) {
      const neu = d.gone.map(s => moved.get(s) ?? s);
      hit = neu.some((s, i) => s !== d.gone[i]);
      d.gone = neu;
    }
    for (const p of d.packs || []) for (const e of p.cards || []) hit = fix(e) | fix(e.item) | hit;
    if (hit && !changed.includes(d.id)) changed.push(d.id);
  }
  for (const b of bookings) for (const tk of b.taken || []) fix(tk.item);
  return changed;
}

// ---------- this device's side: log ids, writing back, the collection recomputed (desk-logsync f7b8195a) ----------
export const SUFFIX = [""];   // "_<dev>" while the sync is on (the runner sets it): new logs get it – ids unique per device

// a new log's id: base ("2026-11-07_10-00-00", "import_…", "manual_2026-11-07" …) + this device's suffix while the
// sync is on (SYNC-LOGS §2) – without the sync exactly as before
export const newId = base => base + SUFFIX[0];

const deep = x => JSON.parse(JSON.stringify(x));
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const partFirst = k => { const i = k.indexOf("|"); return i < 0 ? k : k.slice(0, i); };
const lastPart = k => k.slice(k.lastIndexOf("|") + 1);
const afterSecond = k => { const i = k.indexOf("|"), j = i < 0 ? -1 : k.indexOf("|", i + 1); return j < 0 ? "" : k.slice(j + 1); };
// the same content? The JSON texts (info/doc/item) compared parsed: Python writes 1.0 where JS writes 1 – texts carried
// from the other side must not count as a change (written back once, nothing differs any more)
const TEXTS = new Set(["info", "doc", "item"]);
const safeParse = t => { try { return JSON.parse(t); } catch { return t; } };
const sameContent = (a, b) => {
  const norm = x => JSON.parse(JSON.stringify(x ?? null), (k, v) => (TEXTS.has(k) && typeof v === "string" ? safeParse(v) : v));
  return text(norm(a)) === text(norm(b));
};

// {lib key: src} of every log card here – this device's own spelling of each card's added
function srcMap(logs) {
  const out = {};
  for (const d of logs) for (const p of d.packs || []) for (const e of p.cards || [])
    out[rowKey(d.id, e.added ?? 0)] = `${d.id}/${pyReprFloat(Number(e.added ?? 0))}`;
  return out;
}

// lib key -> src (this device's spelling if the card is here, else from the µs)
export function srcOf(key, srcs) {
  if (!key || key.startsWith("uid:")) return null;
  if (own(srcs, key)) return srcs[key];
  const i = key.lastIndexOf("|");
  return `${i < 0 ? "" : key.slice(0, i)}/${pyReprFloat(Number(key.slice(i + 1)) / 1e6)}`;
}

function fixSrc(obj, srcs) {
  if (obj && typeof obj === "object" && obj.src) obj.src = srcOf(keyOfSrc(obj.src), srcs) || obj.src;
  return obj;
}

const DERIVED = ["rarity", "finishes", "booster", "eur", "eur_foil", "img", "url"];   // from this device's card data

// The merged entries written back into this device's documents. Only what differs changes: a log whose head and rows
// are the same is not touched; a card here keeps its own added, prices, images. skip: log ids not to touch (this
// device's running log – the scanner writes it). cardOf(id) -> the card's data (rarity, images …; null: unknown) for
// cards new here. -> {changed: {log id: document}, deleted: [log id], bookings: list or null if unchanged}
export function implode(logs, bookings, items, view, { cardOf = null, skip = [] } = {}) {
  const local = explode(logs, bookings, items);
  const byId = Object.fromEntries(logs.map(d => [d.id, d]));
  const srcs = srcMap(logs);
  const vlogs = view.logs || {}, vrows = view.logrows || {};
  const rowsByLog = {}, lrows = {};
  for (const [k, r] of Object.entries(vrows)) (rowsByLog[partFirst(k)] ??= {})[k] = r;
  for (const k of Object.keys(vrows)) if (!own(srcs, k)) srcs[k] = srcOf(k, {});   // cards new here: their src from the µs
  for (const [k, r] of Object.entries(local.logrows)) (lrows[partFirst(k)] ??= {})[k] = r;
  const changed = {}, deleted = [];
  for (const sid of sorted(new Set([...Object.keys(byId), ...Object.keys(vlogs)]))) {
    if (skip.includes(sid)) continue;
    const head = vlogs[sid];
    if (head === undefined || head === null) {
      if (own(byId, sid)) deleted.push(sid);
      continue;
    }
    const rows = rowsByLog[sid] || {};
    if (sameContent(local.logs[sid], head) && sameContent(lrows[sid] || {}, rows)) continue;
    const old = byId[sid];
    const d = old ? deep(old) : { id: sid };
    const info = JSON.parse(head.info || "{}");
    for (const k of LOCAL_INFO) {
      if (d.info && k in d.info) info[k] = d.info[k];
      else if (k === "active") info[k] = false;
    }
    Object.assign(d, { started: (head.started || 0) / 1e3, ended: head.ended ? head.ended / 1e3 : null,
                       collection: truthy(head.collection ?? true), info });
    if (truthy(head.hidden)) d.hidden = { at: head.hidden.at / 1e3, kept: truthy(head.hidden.kept) };
    else delete d.hidden;
    const here = {};
    for (const p of (old || {}).packs || []) for (const e of p.cards || []) here[rowKey(sid, e.added ?? 0)] = e;
    let packs = (head.packs || []).map(([o, t]) => ({ opened: o !== null && o !== undefined ? o / 1e3 : null, type: t || null }));
    if (!packs.length) packs = [{ opened: d.started, type: null }];
    for (const p of packs) p.cards = [];
    const gone = [], mine = lrows[sid] || {};
    const order = Object.keys(rows).sort((a, b) => (a.split("|").length - b.split("|").length) || cmpStr(a, b));
    for (const k of order) {
      const r = rows[k];
      if (truthy(r.gone)) {
        const lk = afterSecond(k);
        gone.push(srcOf(lk, srcs) || lk);
        continue;
      }
      let e = own(here, k) ? { ...here[k] } : null;
      if (e === null) {
        e = { added: Number(lastPart(k)) / 1e6 };
        const c = cardOf && r.id ? cardOf(r.id) : null;
        for (const f of DERIVED) if (c && c[f] !== null && c[f] !== undefined) e[f] = c[f];
      }
      if (!sameContent(mine[k], r)) {
        for (const f of [...CARD, "uid", "delta", "why", "out"]) {
          if (own(r, f)) e[f] = r[f];
          else delete e[f];
        }
        e.lang = r.lang || "en";
        e.foil = truthy(r.foil);
        e.price = r.price !== null && r.price !== undefined ? r.price / 100 : null;   // every card has it (the figures)
        if (own(r, "src")) e.src = srcOf(r.src, srcs);
        else delete e.src;
        if (r.item) e.item = fixSrc(JSON.parse(r.item), srcs);
        else delete e.item;
        if (truthy(r.edit)) e.edit = Object.fromEntries(Object.entries(r.edit).map(([f, v]) => [f, [...v]]));
        else delete e.edit;
      }
      const pi = int(r.pack);
      while (pi >= packs.length) packs.push({ opened: e.added, type: null, cards: [] });
      packs[pi].cards.push(e);
    }
    for (const p of packs) p.cards.sort((a, b) => Number(a.added ?? 0) - Number(b.added ?? 0));   // stable, like Python
    d.packs = packs;
    if (gone.length) d.gone = gone;
    else delete d.gone;
    changed[sid] = d;
  }
  let book = null;
  if (!sameContent(local.bookings, view.bookings || {})) {
    book = Object.entries(view.bookings || {})
      .sort((a, b) => ((a[1].t || 0) - (b[1].t || 0)) || cmpStr(a[0], b[0]))
      .map(([, b]) => {
        const doc = JSON.parse(b.doc);
        for (const tk of doc.taken || []) fixSrc(tk.item, srcs);
        return doc;
      });
  }
  return { changed, deleted, bookings: book };
}

// The collection recomputed from the library (after foreign changes came in): counts, the synced fields and the trade
// marks set; copies only the library has are made (from their log card or newest line by hand); copies the library no
// longer has go (a log card's src into hidden, so Collection.sync_session doesn't bring it back).
// items (array) and hidden (Set) are changed in place. -> number of entries changed
export function reconcile(items, hidden, lib, view, logs, { cardOf = null, newUid = () => hexId(12) } = {}) {
  const srcs = srcMap(logs);
  const byKey = new Map();
  for (const it of items) {
    const k = libKey(it);
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k).push(it);
  }
  let n = 0;
  const keep = [];
  for (const [k, its] of byKey) {
    const want = lib[k];
    if (want === undefined) {
      n += its.length;
      for (const it of its) if (it.src) hidden.add(it.src);
      continue;
    }
    const first = its[0];
    n += its.length - 1;
    const now = fieldsOf(first), upd = {};
    for (const f of SYNC_FIELDS) if (own(want, f) && now[f] !== want[f]) upd[f] = want[f];
    if (int(first.count ?? 1) !== want.count) upd.count = want.count;
    if (int(first.trade) !== int(want.trade)) upd.trade = int(want.trade);
    if (Object.keys(upd).length) {
      Object.assign(first, upd);
      n += 1;
    }
    keep.push(first);
  }
  const rows = view.logrows || {};
  const hand = {};
  for (const rk of sorted(Object.keys(rows))) {
    const r = rows[rk];
    if (truthy(r.uid) && (r.key || "").startsWith("uid:") && int(r.delta) > 0) hand[r.key] = [rk, r];
  }
  for (const k of sorted(Object.keys(lib))) {
    if (byKey.has(k)) continue;
    const want = lib[k];
    const src = k.startsWith("uid:") ? null : srcOf(k, srcs);
    const [rk, r] = src ? [k, rows[k]] : (hand[k] || [null, undefined]);
    if (r === undefined || r === null) continue;
    const c = (cardOf && r.id ? cardOf(r.id) : null) || {};
    const it = Object.fromEntries(DERIVED.map(f => [f, c[f] ?? null]));
    for (const f of ["id", "name", "set", "number"]) it[f] = r[f] ?? null;
    for (const [f, v] of Object.entries(want)) if (SYNC_FIELDS.includes(f) && v !== null && v !== undefined) it[f] = v;
    Object.assign(it, { uid: k.startsWith("uid:") ? k.slice(4) : newUid(), count: want.count,
                        added: Number(lastPart(rk)) / 1e6, src });
    if (want.trade) it.trade = want.trade;
    if (src && r.pack !== null && r.pack !== undefined) it.pack = int(r.pack) + 1;
    if (src) hidden.delete(src);
    keep.push(it);
    n += 1;
  }
  items.splice(0, items.length, ...keep);
  return n;
}

// A log gets a new id (manual_… -> manual_…_<dev> once at switching on; a scan log whose id the vault already has
// from another device). Every reference moves along like in spread(). Changes the given objects in place.
export function renameLog(logs, items, hidden, bookings, old, neu) {
  const pre = old + "/";
  const move = s => (typeof s === "string" && s.startsWith(pre) ? neu + "/" + s.slice(pre.length) : s);
  const fix = obj => { if (obj && typeof obj === "object" && obj.src) obj.src = move(obj.src); };
  for (const d of logs) {
    if (d.id === old) d.id = neu;
    if (d.gone && d.gone.length) d.gone = d.gone.map(move);
    for (const p of d.packs || []) for (const e of p.cards || []) { fix(e); fix(e.item); }
  }
  for (const it of items) {
    fix(it);
    if (it.from_session === old) it.from_session = neu;
  }
  if (hidden) {
    for (const s of [...hidden].filter(s => s.startsWith(pre))) {
      hidden.delete(s);
      hidden.add(move(s));
    }
  }
  for (const b of bookings) {
    if (b.session === old) b.session = neu;
    for (const tk of b.taken || []) fix(tk.item);
  }
}

export const checksum = lib => sha(lib);

// the collection now in the same form (the shadow's actual in the synced form) – compared with library()
export function itemsNow(items) {
  const out = {};
  for (const it of items) {
    const k = libKey(it), c = int(it.count ?? 1);
    if (out[k]) out[k].count += c;
    else out[k] = { ...fieldsOf(it), count: c };
    const t = int(it.trade);
    if (t > 0) out[k].trade = Math.min((out[k].trade || 0) + t, out[k].count);
  }
  return out;
}

