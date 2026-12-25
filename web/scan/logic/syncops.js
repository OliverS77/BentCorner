// Change protocol of the sync (docs/SYNC-PLAN.md §3) – 1:1 port of the desktop's collection/syncops.py, the pure core:
// no files, no network. Both are checked against docs/web/sync-vectors.json (test/syncops.fixture.json, made by
// tools/make_sync_vectors.py).
//
// For the documents that are not logs (lists, binders, decks, deck cards, friends, profile – the library itself is
// the sum of the logs, §3b). A change is one small op:
//
//     {"o": "<dev>.<ms>.<n>",      unique: device (4 chars, random per installation) + its clock
//      "h": [ms, n, "<dev>"],      Hybrid Logical Clock: wall ms, never backwards; n breaks ties; then the device
//      "c": "decks",               the document kind (with the game: "mtg/decks")
//      "k": "<key>",               the entry
//      "a": 1,                     optional: creates the entry (carries every field in "s")
//      "s": {"name": "…"},         set fields – last writer wins PER FIELD (by "h"); a MAX field: the larger value
//      "d": {"n": 1},              add to counters – added up, never overwritten
//      "x": 3}                     optional: delete (tombstone); for counted entries the count it saw when deleting
//
// Merging (order of arrival never matters – every rule is commutative):
//   - a field: the op with the highest h wins; a group of fields that only make sense together (GROUPS, e.g. a deck
//     card's print + foil + language) is ONE field;
//   - a counter: the sum of all deltas minus the counts the tombstones saw; the counted entry is there while > 0;
//   - an entry without a counter: there once its create was seen, unless its newest op is a delete;
//   - an op on a key whose create never came stays invisible (never a half entry).
// The checksum (sum) covers what the user sees: canonical JSON (keys sorted by code point, no spaces, integers and
// strings only) of every present entry – async, it uses crypto.subtle.

import { pyRound } from "./py.js";

// ---------- The schema (performance, lead 03.11.2026 – collection/syncops.py SCHEMA, docs/web/sync-vectors.json "schema"):
// per kind how a stored document splits into entries (explode), the entry key, the synced fields (last writer wins each),
// groups (several fields as ONE), the counter, fields only sent with the create, derived ones (every device computes
// them – never sent, not in the checksum), local ones (stay on the device). The library is not here: it is the sum of
// the logs (SYNC-PLAN §3b). "global": not per game – the op's "c" is "*/<kind>". 1:1 the Python dict (test: the vectors).
export const SCHEMA = {
  lists: { file: "lists.json", explode: "wish[] / have[] / custom[] -> one entry per list", key: "id",
           fields: ["kind", "name", "shared", "pos", "rule", "scan_keep"], derived: ["example"] },
  havecards: { file: "lists.json", explode: "have[].items {uid: n} and have[].prints {printkey: n}",
               key: "<list>|u|<uid>  /  <list>|p|<set|number|lang|foil>", counted: "n", derived: ["print_names"] },
  wishcards: { file: "wishlist.json", explode: "items[] -> one entry per wish", key: "<list>|<wish_key>", fields: ["note"],
               counted: "n", create_only: ["added", "name", "set", "number", "lang", "foil"] },
  decks: { file: "decks.json", explode: "decks[] (web: one deck per document) -> one entry per deck", key: "id",
           fields: ["name", "format", "notes", "folder", "built", "cover", "version_of", "commanders", "pinned", "tokens"],
           create_only: ["created"], local: ["updated"] },
  deckcards: { file: "decks.json", explode: "decks[].cards[] (web: the deck document's cards[]) -> one per row",
               key: "<deck>|<sid>|<board>", counted: "n" },
  binders: { file: "binders.json", explode: "binders[] -> one entry per binder", key: "id", fields: ["name", "cols", "rows", "pos"],
             create_only: ["created"], local: ["updated"] },
  binderslots: { file: "binders.json", explode: "binders[].slots[i] (only filled ones)", key: "<binder>|<i>",
                 groups: [["card", ["sid", "lang", "foil"]]], derived: ["set", "number", "name"] },
  friends: { file: "settings.json relay.friends", explode: "{address: friend}", key: "address", fields: ["status", "hide_back"],
             groups: [["peer", ["name", "back", "pid", "sign_pk"]]], local: ["t", "last_list", "last_change", "boards"],
             after_pairing: true },
  friendlibs: { file: "my-data/friends/<pid>.json", explode: "{pid: file} -> one entry per friend", key: "pid",
                fields: ["name", "folder"], local: ["cards", "wants", "library", "imported", "previous", "date", "what", "source"],
                after_pairing: true },
  friendnotes: { file: "settings.json friend_notes", explode: "{pid: note}", key: "pid", fields: ["note"], global: true,
                 after_pairing: true },
  friendfolders: { file: "settings.json friend_folders", explode: "the folder list as one entry", key: "me", fields: ["folders"],
                   global: true, after_pairing: true },
  profile: { file: "settings.json profile", explode: "the one profile", key: "me", fields: ["name", "back"],
             create_only: ["id"], global: true },
  // Weg (a) (legal/ports 06.11.): trades in progress and what friends shared travel too – "purge": a delete takes every
  // older value with it at once and an older change arriving later stays out (Datenschutz 5a)
  offers: { file: "offers.json", explode: "offers[] -> one entry per trade", key: "id",
            fields: ["status", "partner", "versions", "updated"], create_only: ["created"], purge: true, after_pairing: true },
  pending: { file: "pending-trades.json", explode: "pending[] -> one entry per ticket", key: "ticket id",
             fields: ["doc"], purge: true, after_pairing: true },
  friendboards: { file: "settings.json relay.friends[].boards", explode: "{address: {boards: {game/slot: …}}}",
                  key: "<address>|<game>/<slot>", groups: [["board", ["key", "t", "title", "until"]]],
                  max: ["fetched"], global: true, purge: true, after_pairing: true },
  inbox: { file: "settings.json inbox", explode: "inbox[] -> one entry per message", key: "id",
           create_only: ["t", "title", "text", "via"], max: ["read"], global: true },
  // the own devices (lead 07.11.): each writes its own entry; "seen" (day, ms) only grows – „Deine Geräte“ lists them,
  // the delete page asks only if there are others; after „Gerät entfernen“ only the removing device is left
  devices: { file: "sync meta (each device its own entry)", explode: "{dev: {name, kind, seen}}", key: "dev",
             fields: ["name", "kind"], max: ["seen"], global: true },
  // price alarms (Paket 2, legal's list 06.11. – they were missing): the limits in whole cents; whether one was reported
  // ("hit") and a list alarm's starting prices ("base", they grow with the list) stay on the device
  alarms: { file: "settings.json price_alarms", explode: "price_alarms[] -> one entry per alarm",
            key: "<game>|<kind>|<name>|<set>|<sid>|<foil>|<psid>", fields: ["below", "above", "src", "basis", "finish"],
            local: ["hit"], global: true },
  listalarms: { file: "settings.json list_alarms", explode: "list_alarms[] -> one entry per list alarm",
                key: "<game>|<lkind>|<lid>", fields: ["drop", "rise", "src", "basis", "finish"], local: ["base", "hit"], global: true },
  // D „account key goes along“ (Oliver/legal 09.12.2026, PC = web, performance desk-key-logic): the account key for every
  // enrolled device, each copy sealed for that device's box key – never in plain, never in a backup (sync state only,
  // not a document). t = the box's guard.t, by = the writing device's registry id; written whole in one op
  codeshared: { file: "sync state (not a document)", explode: "the one entry", key: "me", fields: ["t", "by", "for"], global: true },
};
// settings that always stay on the device (desktop and web): view state, this device's sync bookkeeping, backups
export const LOCAL_SETTINGS = ["friend_folders_closed", "friend_sort", "friend_sort_rev", "setup", "backup_last", "backup_risk_ok",
  "sync_dev", "sync_clock", "sync_ops", "pending_trades", "orbit_age", "orbit_age_asked"];   // orbit_age_asked: the PC's once-only 13+ question (library desk-age13, qtquick 9898b6f1) – never synced
export const SNAP_OPS = 500;   // one save producing more ops than this for a kind (a big import): a snap of that kind instead
export const GROUPS = Object.fromEntries(Object.entries(SCHEMA).filter(([, v]) => v.groups).map(([k, v]) => [k, v.groups]));
export const COUNTED = Object.fromEntries(Object.entries(SCHEMA).filter(([, v]) => v.counted).map(([k, v]) => [k, v.counted]));
export const MAXF = Object.fromEntries(Object.entries(SCHEMA).filter(([, v]) => v.max).map(([k, v]) => [k, new Set(v.max)]));   // the larger value wins, any order
export const PURGE = new Set(Object.entries(SCHEMA).filter(([, v]) => v.purge).map(([k]) => k));
export const TOMB_DAYS = 90;
export const SKEW_MS = 5 * 60 * 1000;                         // the server's time corrects at most ±5 min

const DEVICE_CHARS = "abcdefghijkmnpqrstuvwxyz23456789";

export function newDevice() {
  const r = crypto.getRandomValues(new Uint8Array(4));
  return Array.from(r, b => DEVICE_CHARS[b % DEVICE_CHARS.length]).join("");   // 256 % 32 = 0: no bias
}

const base = kind => kind.slice(kind.lastIndexOf("/") + 1);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const get = (o, k, dflt = null) => (has(o, k) ? o[k] : dflt);

// Python's string order (by code point – JS's < compares UTF-16 units, which differs above U+FFFF)
export function cmpStr(a, b) {
  if (a === b) return 0;
  const x = Array.from(a), y = Array.from(b);
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const d = x[i].codePointAt(0) - y[i].codePointAt(0);
    if (d) return d < 0 ? -1 : 1;
  }
  return x.length < y.length ? -1 : x.length > y.length ? 1 : 0;
}
const sortedKeys = o => Object.keys(o).sort(cmpStr);

// h as Python's tuple (int ms, int n, str device)
export function cmpH(a, b) {
  return Math.trunc(a[0]) - Math.trunc(b[0]) || Math.trunc(a[1]) - Math.trunc(b[1]) || cmpStr(String(a[2]), String(b[2]));
}
const hl = h => [Math.trunc(h[0]), Math.trunc(h[1]), String(h[2])];

// a MAX field's order (syncops._max_key): None lowest, then numbers / booleans (False < True), ties by the clock
const maxKey = v => (v === null || v === undefined ? [0, 0] : [1, typeof v === "number" || typeof v === "boolean" ? Number(v) : 0]);
function cmpMax(va, ha, vb, hb) {
  const [a0, a1] = maxKey(va), [b0, b1] = maxKey(vb);
  return a0 - b0 || (a1 < b1 ? -1 : a1 > b1 ? 1 : 0) || cmpH(ha, hb);
}

// Python's == on JSON values (dicts by keys, not by order)
function same(a, b) {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every((v, i) => same(v, b[i]));
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every(k => has(b, k) && same(a[k], b[k]));
}

const clone = v => JSON.parse(JSON.stringify(v));

// Hybrid Logical Clock of one device: wall ms (+ the server offset, at most ±5 min), never backwards
export class Clock {
  constructor(device, ms = 0, n = 0, now = null) {
    this.device = device;
    this.ms = ms;
    this.n = n;
    this.offset = 0;
    this.now = now || (() => Date.now());
  }

  // vault/get and put give the server's time: correct a wrong clock, but never by more than 5 min
  setServerTime(serverMs) {
    this.offset = Math.max(-SKEW_MS, Math.min(SKEW_MS, Math.trunc(serverMs) - this.now()));
  }

  tick() {
    const wall = this.now() + this.offset;
    if (wall > this.ms) {
      this.ms = wall;
      this.n = 0;
    } else {
      this.n += 1;
    }
    return [this.ms, this.n, this.device];
  }

  // an op of another device arrived: our clock never goes behind it
  seen(h) {
    if (h[0] > this.ms || (h[0] === this.ms && h[1] > this.n)) {
      this.ms = h[0];
      this.n = h[1];
    }
  }
}

// a new op of this device. del: true for an entry without a counter, the count seen for a counted one
export function op(clock, kind, key, { s = null, d = null, create = false, del = null } = {}) {
  const h = clock.tick();
  const o = { o: `${h[2]}.${h[0]}.${h[1]}`, h, c: kind, k: key };
  if (create) o.a = 1;
  if (s && Object.keys(s).length) o.s = { ...s };
  if (d && Object.keys(d).length) {
    o.d = {};
    for (const [k, v] of Object.entries(d)) if (Math.trunc(v)) o.d[k] = Math.trunc(v);
  }
  if (del !== null && del !== undefined && del !== false) o.x = del === true ? 1 : Math.trunc(del);
  return o;
}

// fields of an op -> [[field name, {field: value}]]: a group counts as ONE field
function groups(kind, s) {
  const left = { ...s }, out = [];
  for (const [name, members] of GROUPS[base(kind)] || []) {
    if (members.some(m => has(left, m))) {
      const f = {};
      for (const m of members) {
        f[m] = get(left, m);
        delete left[m];
      }
      out.push([name, f]);
    }
  }
  for (const [k, v] of Object.entries(left)) out.push([k, { [k]: v }]);
  return out;
}

// The merged state of all ops seen: kind -> key -> entry. apply() in any order gives the same result.
export class State {
  constructor() {
    this.kinds = {};
    this.ids = new Set();   // op ids applied (a doubled op is harmless)
    this.top = {};          // device -> highest h seen
    this.base = {};         // device -> top of the snapshot this state started from (ops up to it are in it)
    this.takeover = null;   // {dev, at ms[, device "pc"|"phone"]}: the last „keep this device's data“ (SYNC-LOGS §4), carried on
  }

  entry(kind, key, make) {
    const ents = (this.kinds[kind] ??= {});
    if (!has(ents, key) && make) ents[key] = { f: {}, cnt: {}, made: false, alive: null, dead: null, gone: 0 };
    return has(ents, key) ? ents[key] : null;
  }

  // -> true if new
  apply(o) {
    if (this.ids.has(o.o) || this.covered(o)) return false;
    this.ids.add(o.o);
    const h = hl(o.h), dev = h[2];
    if (!has(this.top, dev) || cmpH(h, this.top[dev]) > 0) this.top[dev] = [...h];
    const kind = o.c, ent = this.entry(kind, o.k, true), b = base(kind);
    if (o.a) ent.made = true;
    if (has(o, "x")) {
      if (ent.dead === null || cmpH(h, ent.dead) > 0) {
        ent.dead = [...h];
        // purge (Weg a): the delete takes every older value with it (whatever came first)
        if (PURGE.has(b)) ent.f = Object.fromEntries(Object.entries(ent.f).filter(([, v]) => cmpH(hl(v[0]), h) > 0));
      }
      if (has(COUNTED, b)) ent.gone += Math.trunc(o.x);
    } else if (ent.alive === null || cmpH(h, ent.alive) > 0) {
      ent.alive = [...h];   // a create or a change: the entry lives (from its create on)
    }
    for (const [k, v] of Object.entries(o.d || {})) ent.cnt[k] = get(ent.cnt, k, 0) + Math.trunc(v);
    if (o.s && Object.keys(o.s).length && !(PURGE.has(b) && ent.dead !== null && cmpH(h, ent.dead) <= 0)) {
      const mx = MAXF[b] || new Set();
      for (const [name, fields] of groups(kind, o.s)) {
        const cur = get(ent.f, name);
        if (mx.has(name)) {   // the larger value wins (ties: the later clock) – never goes back
          if (cur === null || cmpMax(fields[name], h, cur[1][name], hl(cur[0])) > 0) ent.f[name] = [[...h], fields];
        } else if (cur === null || cmpH(h, cur[0]) > 0) ent.f[name] = [[...h], fields];
      }
    }
    return true;
  }

  // older than (or as old as) what a snapshot already holds of its device
  covered(o) {
    const b = get(this.base, String(o.h[2]));
    return !!(b && b.length) && cmpH(hl(o.h), b) <= 0;
  }

  present(kind, key) {
    const ent = this.entry(kind, key, false);
    if (!ent || !ent.made) return false;
    const cf = get(COUNTED, base(kind));
    if (cf) return get(ent.cnt, cf, 0) - ent.gone > 0;
    return ent.alive !== null && (ent.dead === null || cmpH(ent.alive, ent.dead) > 0);
  }

  // known as deleted: a delete was seen and nothing newer – not merely „isn't here“ (never arrived, sorted out …)
  deleted(kind, key) {
    const ent = this.entry(kind, key, false);
    return !!ent && ent.dead !== null && (ent.alive === null || cmpH(ent.dead, ent.alive) >= 0);
  }

  // -> the entry as the user sees it ({field: value}, counters included) or null
  value(kind, key) {
    if (!this.present(kind, key)) return null;
    const ent = this.kinds[kind][key], out = {};
    for (const name of sortedKeys(ent.f)) Object.assign(out, ent.f[name][1]);
    const cf = get(COUNTED, base(kind));
    for (const [k, v] of Object.entries(ent.cnt)) out[k] = v - (k === cf ? ent.gone : 0);
    return out;
  }

  view(kind) {
    const out = {};
    for (const k of sortedKeys(this.kinds[kind] || {})) if (this.present(kind, k)) out[k] = this.value(kind, k);
    return out;
  }

  sum(kind) {
    return checksum(this.view(kind));
  }

  // for a snapshot: drop entries gone for more than TOMB_DAYS -> entries dropped
  compact(nowMs) {
    const cut = nowMs - TOMB_DAYS * 86400 * 1000;
    let n = 0;
    for (const [kind, ents] of Object.entries(this.kinds)) {
      for (const key of Object.keys(ents)) {
        const e = ents[key];
        const last = Math.max(0, ...[e.alive, e.dead].filter(Boolean).map(x => x[0]));
        if (!this.present(kind, key) && last < cut) {
          delete ents[key];
          n += 1;
        }
      }
    }
    return n;
  }

  // before a snap goes up (legal, Datenschutz 5a): an entry that is not there keeps no values – fields gone, a counter
  // only its net number (what later deltas add to; no content). Its clocks stay, so a late older op still loses
  // against the delete. -> entries purged
  purge() {
    let n = 0;
    for (const [kind, ents] of Object.entries(this.kinds)) {
      const cf = get(COUNTED, base(kind));
      for (const [key, e] of Object.entries(ents)) {
        if (this.present(kind, key) || (!Object.keys(e.f).length && !e.gone && Object.keys(e.cnt).every(k => k === cf))) continue;
        const net = cf ? get(e.cnt, cf, 0) - e.gone : 0;
        e.f = {};
        e.cnt = cf && net ? { [cf]: net } : {};
        e.gone = 0;
        n += 1;
      }
    }
    return n;
  }

  toSnap() {
    const out = { v: 1, kinds: this.kinds, top: this.top };
    if (this.takeover) out.takeover = { ...this.takeover };
    return out;
  }

  static fromSnap(snap) {
    const st = new State();
    st.kinds = clone(snap.kinds);
    st.top = {};
    for (const [d, h] of Object.entries(snap.top || {})) st.top[d] = [...h];
    for (const [d, h] of Object.entries(st.top)) st.base[d] = [...h];
    st.takeover = snap.takeover ? { ...snap.takeover } : null;
    return st;
  }
}

// sorted keys (code point), no spaces, no floats (a float in synced data is an error: prices etc. are never synced)
export function canonical(obj) {
  const walk = x => {
    if (typeof x === "number") {
      if (!Number.isInteger(x)) throw new Error("float in synced data");
      return JSON.stringify(x);
    }
    if (Array.isArray(x)) return "[" + x.map(walk).join(",") + "]";
    if (x !== null && typeof x === "object")
      return "{" + sortedKeys(x).map(k => JSON.stringify(k) + ":" + walk(x[k])).join(",") + "}";
    return JSON.stringify(x);
  };
  return walk(obj);
}

export async function checksum(view) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical(view)));
  return Array.from(new Uint8Array(d), b => b.toString(16).padStart(2, "0")).join("");
}

// The save() hook: two states of one document ({key: {field: value}}) -> the ops that lead from old to new.
// New entries -> a create with all fields; gone ones -> a delete (counted: with the count seen); changed fields ->
// one op per entry with the changed fields (a group whole); counters -> a delta (new − old), never an overwrite.
// fields: the synced fields (null = all) – derived ones (names, images, prices) stay out. createFields: what a create
// carries (default: fields) – e.g. "created", sent once and never changed.
export function diffOps(clock, kind, old, now, fields = null, createFields = null) {
  const cf = get(COUNTED, base(kind));
  const out = [];
  const pick = (e, keep = fields) => {
    const r = {};
    for (const [k, v] of Object.entries(e)) if ((keep === null || keep.includes(k)) && k !== cf) r[k] = v;
    return r;
  };
  const keys = [...new Set([...Object.keys(old), ...Object.keys(now)])].sort(cmpStr);
  for (const key of keys) {
    const a = get(old, key), b = get(now, key);
    if (same(a, b)) continue;
    if (a === null) {
      out.push(op(clock, kind, key, { s: pick(b, createFields ?? fields), d: cf ? { [cf]: Math.trunc(get(b, cf, 0)) } : null, create: true }));
      continue;
    }
    if (b === null) {
      out.push(op(clock, kind, key, { del: cf ? Math.trunc(get(a, cf, 0)) : true }));
      continue;
    }
    const pa = pick(a), pb = pick(b), changed = {};
    for (const k of new Set([...Object.keys(pa), ...Object.keys(pb)]))
      if (!same(get(pa, k), get(pb, k))) changed[k] = get(pb, k);
    for (const [, members] of GROUPS[base(kind)] || [])
      if (members.some(m => has(changed, m))) for (const m of members) changed[m] = get(pb, m);
    const d = cf && !same(get(b, cf, 0), get(a, cf, 0)) ? { [cf]: Math.trunc(get(b, cf, 0)) - Math.trunc(get(a, cf, 0)) } : null;
    if (Object.keys(changed).length || d) out.push(op(clock, kind, key, { s: Object.keys(changed).length ? changed : null, d }));
  }
  return out;
}

// ---------- explode / diffDoc (collection/syncops.py explode, wish_key, diff_doc) ----------
// timestamps as whole milliseconds – the checksum allows no floats (Python round(): half to even)
const ms = t => (t === null || t === undefined || t === "" ? null : pyRound(Number(t) * 1000));
const clean = e => Object.fromEntries(Object.entries(e).filter(([, v]) => v !== null && v !== undefined));
const int = v => Math.trunc(Number(v));
// a price limit / percentage as whole hundredths (no floats in the checksum); none stays null
const cents = x => (x === null || x === undefined || x === "" ? null : Math.floor(Number(x) * 100 + 0.5));
const alarmKey = a => [a.game || "mtg", a.kind || "", a.name || "", String(a.set || "").toLowerCase(), String(a.sid || ""),
  a.foil ? "1" : "0", String(a.psid || "")].join("|");
const listAlarmKey = a => [a.game || "mtg", a.lkind || "", String(a.lid)].join("|");

// = collection.trade.wish_key: name|set|number, + |lang|foil for a pinned print
export function wishKey(w) {
  let key = `${w.name}|${String(w.set || "").toLowerCase()}|${w.number || ""}`;
  if (w.set && (w.lang || w.foil)) key += `|${w.lang || "en"}|${w.foil ? 1 : 0}`;
  return key;
}

// a stored document (as the app holds it after reading) -> {key: entry} with only schema fields
export function explode(kind, doc) {
  doc = doc || {};
  const out = {};
  if (kind === "lists") {
    for (const part of ["wish", "have", "custom"]) (doc[part] || []).forEach((l, i) => {
      out[l.id] = clean({ kind: part, name: l.name ?? "", shared: !!l.shared, pos: i, rule: l.rule,
                         scan_keep: l.scan_keep ? true : undefined });   // wish hits (14.11.): only when "off"
    });
  } else if (kind === "havecards") {
    for (const l of doc.have || []) {
      for (const [uid, n] of Object.entries(l.items || {})) out[`${l.id}|u|${uid}`] = { n: int(n) };
      for (const [pk, n] of Object.entries(l.prints || {})) out[`${l.id}|p|${pk}`] = { n: int(n) };
    }
  } else if (kind === "wishcards") {
    for (const w of doc.items || []) {
      out[`${w.list || "main"}|${wishKey(w)}`] = clean({ n: int(w.count ?? 1), note: w.note || "", added: ms(w.added), name: w.name,
        set: w.set, number: w.number, lang: w.lang, foil: has(w, "foil") ? !!w.foil : null });
    }
  } else if (kind === "decks") {
    for (const d of doc.decks || []) {
      out[d.id] = clean({ name: d.name ?? "", format: d.format, notes: d.notes ?? "", folder: d.folder, built: d.built, cover: d.cover,
        version_of: d.version_of, commanders: [...(d.commanders || [])], pinned: [...(d.pinned || [])].sort(cmpStr),
        tokens: { ...(d.tokens || {}) }, created: ms(d.created) });
    }
  } else if (kind === "deckcards") {
    for (const d of doc.decks || []) for (const c of d.cards || []) {
      if (int(c.count ?? 0) > 0) out[`${d.id}|${c.sid}|${c.board || "main"}`] = { n: int(c.count) };
    }
  } else if (kind === "binders") {
    (doc.binders || []).forEach((b, i) => {
      out[b.id] = clean({ name: b.name ?? "", cols: b.cols, rows: b.rows, pos: i, created: ms(b.created) });
    });
  } else if (kind === "binderslots") {
    for (const b of doc.binders || []) (b.slots || []).forEach((sl, i) => {
      if (sl) out[`${b.id}|${i}`] = { sid: sl.sid, lang: sl.lang || "en", foil: !!sl.foil };
    });
  } else if (kind === "friends") {
    for (const [code, f] of Object.entries(doc)) {
      out[code] = clean({ status: f.status, hide_back: !!f.hide_back, name: f.name, back: f.back, pid: f.pid, sign_pk: f.sign_pk });
    }
  } else if (kind === "friendlibs") {
    for (const [pid, f] of Object.entries(doc)) out[pid] = clean({ name: f.name, folder: f.folder });
  } else if (kind === "friendnotes") {
    for (const [pid, note] of Object.entries(doc)) if (note) out[pid] = { note };
  } else if (kind === "friendfolders") {
    if (Array.isArray(doc) ? doc.length : Object.keys(doc).length) out.me = { folders: [...doc] };
  } else if (kind === "profile") {
    if (Object.keys(doc).length) out.me = clean({ name: doc.name ?? "", back: doc.back, id: doc.id });
  } else if (kind === "offers") {
    for (const o of doc.offers || []) {
      out[o.id] = clean({ status: o.status, partner: [...(o.partner || [])], versions: jtext(o.versions || []),
                          updated: ms(o.updated), created: ms(o.created) });
    }
  } else if (kind === "pending") {
    for (const x of doc.pending || []) {
      const tid = (x.ticket || {}).id;
      if (tid) out[String(tid)] = { doc: jtext(x) };
    }
  } else if (kind === "friendboards") {
    for (const [code, f] of Object.entries(doc)) {
      for (const [gs, b] of Object.entries((f || {}).boards || {})) {
        if (b && b.key) {
          out[`${code}|${gs}`] = clean({ key: b.key, t: int(b.t || 0), title: b.title || "",
                                        until: b.until !== null && b.until !== undefined ? int(b.until) : null, fetched: int(b.fetched || 0) });
        }
      }
    }
  } else if (kind === "alarms") {
    for (const a of Array.isArray(doc) ? doc : []) {
      out[alarmKey(a)] = clean({ below: cents(a.below), above: cents(a.above), src: a.src, basis: a.basis, finish: a.finish });
    }
  } else if (kind === "listalarms") {
    for (const a of Array.isArray(doc) ? doc : []) {
      if (a.lid) out[listAlarmKey(a)] = clean({ drop: cents(a.drop), rise: cents(a.rise), src: a.src, basis: a.basis, finish: a.finish });
    }
  } else if (kind === "devices") {
    for (const [dev, e] of Object.entries(doc || {})) {
      out[String(dev)] = clean({ name: String(e?.name || "").slice(0, 60), kind: e?.kind || "pc", seen: int(e?.seen || 0) });
    }
  } else if (kind === "codeshared") {   // {me: {t, by, for}} – one entry, written whole
    const e = doc?.me;
    if (e && typeof e === "object" && e.t) {
      out.me = clean({ t: int(e.t), by: String(e.by || ""), for: Object.fromEntries(Object.entries(e.for || {}).map(([k, v]) => [String(k), String(v)])) });
    }
  } else if (kind === "inbox") {
    for (const m of Array.isArray(doc) ? doc : []) {
      if (m.id) out[String(m.id)] = clean({ t: ms(m.t), title: m.title || "", text: m.text || "", via: m.via, read: !!m.read });
    }
  } else {
    throw new Error(`unknown kind ${kind}`);
  }
  return out;
}
// a JSON text of a whole object (sorted keys, no spaces) – carried as it is, compared by content (synclogs.same)
function jtext(obj) {
  const walk = x => {
    if (Array.isArray(x)) return "[" + x.map(v => (v === undefined ? "null" : walk(v))).join(",") + "]";
    if (x !== null && typeof x === "object")
      return "{" + Object.keys(x).filter(k => x[k] !== undefined).sort(cmpStr).map(k => JSON.stringify(k) + ":" + walk(x[k])).join(",") + "}";
    return JSON.stringify(x ?? null);
  };
  return walk(obj);
}

// the save() hook for a whole document: explode old and new, diff by the schema -> {ops, snap}. create_only fields go
// with the create only; derived/local never. snap true: more than SNAP_OPS ops – send a snap of this kind instead
export function diffDoc(clock, game, kind, oldDoc, newDoc) {
  const spec = SCHEMA[kind];
  const sync = [...new Set([...(spec.fields || []), ...(spec.groups || []).flatMap(([, ms]) => ms), ...(spec.max || [])])];
  const once = spec.create_only || [];
  const where = spec.global ? "*" : game;
  const ops = diffOps(clock, `${where}/${kind}`, explode(kind, oldDoc), explode(kind, newDoc), sync, [...new Set([...sync, ...once])]);
  return { ops, snap: ops.length > SNAP_OPS };
}

// ---------- seed (collection/syncops.py seed_ops, qtquick 96b50cf3) ----------
// Switching the sync on: this device's documents recorded once against what the vault holds (state: this device's
// State AFTER fetching the vault; null: an empty vault, the first device). Per entry of the document:
//   - the vault does not have it (unknown, or deleted there) -> a create: nothing local vanishes unasked
//   - the vault has it -> only the difference: changed fields as a change with this device's clock (the later one
//     wins, as always), a counter as a delta (here 4, vault 3 -> +1 = 4, never 3 + 4)
//   - the same as in the vault -> nothing
// Entries only in the vault stay untouched (seeding never deletes). -> {ops, snap}
export function seedOps(clock, game, kind, doc, state = null) {
  const spec = SCHEMA[kind];
  const sync = [...new Set([...(spec.fields || []), ...(spec.groups || []).flatMap(([, ms]) => ms), ...(spec.max || [])])];
  const c = `${spec.global ? "*" : game}/${kind}`;
  const local = explode(kind, doc);
  const old = {};
  if (state) {
    for (const k of Object.keys(local)) {
      if (!state.present(c, k)) continue;
      const v = state.value(c, k);
      old[k] = Object.fromEntries(Object.entries(v || {}).filter(([, x]) => x !== null && x !== undefined));
    }
  }
  const neu = Object.fromEntries(Object.entries(local).map(([k, e]) => [k, { ...e }]));
  const ops = diffOps(clock, c, old, neu, sync, [...new Set([...sync, ...(spec.create_only || [])])]);
  return { ops, snap: ops.length > SNAP_OPS };
}

// ---------- implode (collection/syncops.py synced_fields / implode, desk-syncpack 4c6d997a) ----------
// The counterpart of explode: the merged entries of one kind (State.view, or explode of another device) written back
// into this device's document (desktop shape – the web's adapter is logic/syncapply.js). Only what differs changes:
// derived and local fields, unknown keys and the order of untouched entries stay; implode(kind, doc, explode(kind, doc))
// deep-equals doc. A file with two kinds goes through both, the outer one first (lists -> havecards, decks ->
// deckcards, binders -> binderslots): entries whose outer one is gone stay invisible. -> a new document.
export function syncedFields(kind) {
  const spec = SCHEMA[base(kind)];
  const out = new Set([...(spec.fields || []), ...(spec.groups || []).flatMap(([, ms]) => ms), ...(spec.create_only || []), ...(spec.max || [])]);
  if (spec.counted) out.add(spec.counted);
  return out;
}
const wanted = (kind, entries) => {
  const keep = syncedFields(kind);
  const out = {};
  for (const [k, e] of Object.entries(entries)) {
    out[k] = Object.fromEntries(Object.entries(e).filter(([f, v]) => keep.has(f) && v !== null && v !== undefined));
  }
  return out;
};
const secs = ms => (ms === null || ms === undefined ? null : ms / 1000);
// set a document field – null removes it (explode reads a missing field as null)
const putF = (obj, field, value) => { if (value === null || value === undefined) delete obj[field]; else obj[field] = value; };
const byTuple = (...fs) => (x, y) => {
  for (const f of fs) {
    const a = f(x), b = f(y);
    if (a === b) continue;
    if (typeof a === "string" || typeof b === "string") return cmpStr(String(a), String(b));
    return a < b ? -1 : 1;
  }
  return 0;
};

export function implode(kind, doc, view) {
  doc = doc !== null && doc !== undefined ? JSON.parse(JSON.stringify(doc)) : null;
  const want = wanted(kind, view), have = wanted(kind, explode(kind, doc));
  const changed = (key, fields) => fields.filter(f => !same(get(have[key] || {}, f), get(want[key], f)));
  const sortedKeys = o => Object.keys(o).sort(cmpStr);

  if (kind === "lists") {
    doc = doc ?? {};
    const parts = ["wish", "have", "custom"];
    const byId = {};
    for (const p of parts) for (const l of doc[p] || []) byId[l.id] = l;
    const neu = { wish: [], have: [], custom: [] };
    const keys = Object.keys(want).sort(byTuple(k => get(want[k], "pos", 0), k => k));
    for (const key of keys) {
      const e = want[key];
      const l = byId[key] || (e.kind === "have" ? { id: key, items: {}, prints: {} } : { id: key });
      for (const f of changed(key, ["name", "shared", "rule", "scan_keep"])) putF(l, f, f !== "shared" ? get(e, f) : !!get(e, f));
      neu[parts.includes(e.kind) ? e.kind : "custom"].push(l);
    }
    for (const p of parts) if (neu[p].length || has(doc, p)) doc[p] = neu[p];
  } else if (kind === "havecards") {
    for (const l of (doc || {}).have || []) {
      for (const [sect, tag] of [["items", "u"], ["prints", "p"]]) {
        const pre = `${l.id}|${tag}|`;
        const cur = l[sect] || {};
        const out = {};
        for (const k of Object.keys(cur)) if (has(want, pre + k)) out[k] = want[pre + k].n;
        for (const key of sortedKeys(want)) {
          if (key.startsWith(pre) && !has(out, key.slice(pre.length))) out[key.slice(pre.length)] = want[key].n;
        }
        if (Object.keys(out).length || has(l, sect)) l[sect] = out;
      }
    }
  } else if (kind === "wishcards") {
    doc = doc ?? {};
    const items = [], seen = new Set();
    for (const w of doc.items || []) {
      const key = `${w.list || "main"}|${wishKey(w)}`;
      if (!has(want, key) || seen.has(key)) continue;
      seen.add(key);
      const e = want[key];
      for (const f of changed(key, ["n", "note", "added"])) putF(w, f === "n" ? "count" : f, f === "added" ? secs(get(e, f)) : get(e, f));
      items.push(w);
    }
    const keys = Object.keys(want).sort(byTuple(k => get(want[k], "added") || 0, k => k));
    for (const key of keys) {
      if (seen.has(key)) continue;
      const e = want[key];
      const w = { name: e.name, count: get(e, "n", 1), set: get(e, "set"), number: get(e, "number"), note: get(e, "note", ""),
                  added: secs(get(e, "added")), list: key.split("|")[0] };
      for (const f of ["lang", "foil"]) if (has(e, f)) w[f] = e[f];
      items.push(clean(w));
    }
    doc.items = items;
  } else if (kind === "decks" || kind === "binders") {
    doc = doc ?? {};
    const listed = doc[kind] || [];
    const byId = Object.fromEntries(listed.map(x => [x.id, x]));
    const fields = SCHEMA[kind].fields.filter(f => f !== "pos");
    const out = [];
    for (const [key, e] of Object.entries(want)) {
      let x = byId[key];
      if (!x) {
        const t = secs(get(e, "created"));
        x = kind === "decks" ? { id: key, cards: [], created: t, updated: t }
          : { id: key, slots: Array(Math.trunc(Number(e.cols) || 3) * Math.trunc(Number(e.rows) || 3) * 2).fill(null), created: t, updated: t };
      }
      for (const f of changed(key, [...fields, "created"])) putF(x, f, f === "created" ? secs(get(e, f)) : get(e, f));
      out.push(x);
    }
    const order = Object.fromEntries(listed.map((x, i) => [x.id, i]));
    if (kind === "binders") out.sort(byTuple(x => get(want[x.id], "pos", 0), x => x.id));
    else out.sort(byTuple(x => (has(order, x.id) ? 0 : 1), x => get(order, x.id, 0), x => get(want[x.id], "created") || 0, x => x.id));
    doc[kind] = out;
  } else if (kind === "deckcards") {
    for (const d of (doc || {}).decks || []) {
      const pre = `${d.id}|`;
      const rows = [], seen = new Set();
      for (const c of d.cards || []) {
        const key = `${pre}${c.sid}|${c.board || "main"}`;
        if (Math.trunc(Number(c.count ?? 0)) <= 0) rows.push(c);   // explode skips it (not synced) – it stays
        else if (has(want, key) && !seen.has(key)) {
          seen.add(key);
          if (Math.trunc(Number(c.count ?? 0)) !== want[key].n) c.count = want[key].n;
          rows.push(c);
        }
      }
      for (const key of sortedKeys(want)) {
        if (key.startsWith(pre) && !seen.has(key)) {
          const [, sid, board] = key.split("|");
          rows.push({ sid, board, count: want[key].n });
        }
      }
      if (rows.length || has(d, "cards")) d.cards = rows;
    }
  } else if (kind === "binderslots") {
    for (const b of (doc || {}).binders || []) {
      const pre = `${b.id}|`;
      const slots = [...(b.slots || [])];
      const mine = new Map();
      for (const [key, e] of Object.entries(want)) if (key.startsWith(pre)) mine.set(Math.trunc(Number(key.slice(pre.length))), e);
      const top = mine.size ? Math.max(...mine.keys()) : -1;
      const grow = mine.size > 0 && top >= slots.length;
      if (grow) while (slots.length < top + 1) slots.push(null);
      for (let i = 0; i < slots.length; i++) {
        const e = mine.get(i), s = slots[i];
        if (e === undefined) slots[i] = null;
        else if (!s || (typeof s === "object" && !Object.keys(s).length) || !same(have[`${pre}${i}`] ?? null, e)) {
          slots[i] = { sid: e.sid, lang: get(e, "lang", "en"), foil: !!get(e, "foil") };
        }
      }
      if (grow) {   // whole spreads, like binders._grow
        const n = Math.max(1, Math.trunc(Number(b.cols) || 3) * Math.trunc(Number(b.rows) || 3) * 2);
        while (slots.length % n) slots.push(null);
      }
      if (slots.length || has(b, "slots")) b.slots = slots;
    }
  } else if (kind === "friends" || kind === "friendlibs") {
    doc = doc ?? {};
    const fields = [...(SCHEMA[kind].fields || []), ...(SCHEMA[kind].groups || []).flatMap(([, ms]) => ms)];
    const out = {};
    for (const key of [...Object.keys(doc), ...sortedKeys(want).filter(k => !has(doc, k))]) {
      if (!has(want, key)) continue;
      const x = doc[key] || {};
      for (const f of changed(key, fields)) putF(x, f, get(want[key], f));
      out[key] = x;
    }
    doc = out;
  } else if (kind === "friendnotes") {
    const old = doc || {};   // an empty note is not synced (explode skips it) – it stays
    const out = {};
    for (const k of [...Object.keys(old), ...sortedKeys(want)]) {
      if (has(want, k)) out[k] = want[k].note;
      else if (!old[k]) out[k] = old[k];
    }
    doc = out;
  } else if (kind === "friendfolders") {
    doc = has(want, "me") ? [...want.me.folders] : [];
  } else if (kind === "profile") {
    if (has(want, "me")) {
      doc = doc ?? {};
      for (const f of changed("me", ["name", "back", "id"])) putF(doc, f, get(want.me, f));
    }
  } else if (kind === "offers") {
    doc = doc ?? {};
    const out = [], seen = new Set();
    for (const o of doc.offers || []) {
      if (!has(want, o.id)) continue;
      const e = want[o.id];
      for (const f of changed(o.id, ["status", "partner", "versions", "updated", "created"])) {
        const v = get(e, f);
        putF(o, f, f === "versions" && v !== null ? JSON.parse(v) : f === "updated" || f === "created" ? secs(v) : v);
      }
      out.push(o);
      seen.add(o.id);
    }
    for (const key of Object.keys(want).sort(byTuple(k => get(want[k], "created") || 0, k => k))) {
      if (seen.has(key)) continue;
      const e = want[key];
      out.push(clean({ id: key, partner: get(e, "partner") || ["", ""], status: get(e, "status"),
                       versions: get(e, "versions") ? JSON.parse(e.versions) : [], created: secs(get(e, "created")), updated: secs(get(e, "updated")) }));
    }
    doc.offers = out;
  } else if (kind === "pending") {
    doc = doc ?? {};
    const out = [], seen = new Set();
    for (const x of doc.pending || []) {
      const tid = String((x.ticket || {}).id || "");
      if (!has(want, tid)) continue;
      out.push(!changed(tid, ["doc"]).length ? x : JSON.parse(want[tid].doc));
      seen.add(tid);
    }
    for (const k of sortedKeys(want)) if (!seen.has(k)) out.push(JSON.parse(want[k].doc));
    doc.pending = out;
  } else if (kind === "friendboards") {
    doc = doc ?? {};
    for (const [code, f] of Object.entries(doc)) {
      const pre = `${code}|`, haveB = (f || {}).boards || {};
      const mine = Object.fromEntries(Object.entries(want).filter(([k]) => k.startsWith(pre)).map(([k, e]) => [k.slice(pre.length), e]));
      const boards = {};
      for (const gs of [...Object.keys(haveB), ...Object.keys(mine).filter(g => !has(haveB, g)).sort(cmpStr)]) {
        if (has(mine, gs)) {
          const b = { ...(haveB[gs] || {}) };
          for (const fld of changed(pre + gs, ["key", "t", "title", "until", "fetched"])) putF(b, fld, get(mine[gs], fld));
          boards[gs] = b;
        } else if (!(haveB[gs] || {}).key) {
          boards[gs] = haveB[gs];   // explode skipped it (no key yet): stays
        }
      }
      if (Object.keys(boards).length || has(f || {}, "boards")) f.boards = boards;
    }
  } else if (kind === "alarms" || kind === "listalarms") {
    const keyf = kind === "alarms" ? alarmKey : listAlarmKey, fields = SCHEMA[kind].fields;
    const lim = (f, v) => (Number.isInteger(v) && ["below", "above", "drop", "rise"].includes(f) ? v / 100 : v);
    const out = [], seen = new Set();
    for (let a of Array.isArray(doc) ? doc : []) {
      const k = keyf(a);
      if (!has(want, k) || seen.has(k)) continue;
      seen.add(k);
      a = { ...a };
      for (const f of changed(k, fields)) putF(a, f, lim(f, get(want[k], f)));
      out.push(a);
    }
    for (const k of sortedKeys(want)) {
      if (seen.has(k)) continue;
      const parts = k.split("|"), e = want[k];
      const a = kind === "alarms"
        ? { game: parts[0], kind: parts[1], name: parts[2], set: parts[3] || null, sid: parts[4] || null, foil: parts[5] === "1", psid: parts[6] || null }
        : { game: parts[0], lkind: parts[1], lid: parts[2] };
      for (const f of fields) putF(a, f, lim(f, get(e, f)));
      out.push(clean(a));
    }
    doc = out;
  } else if (kind === "devices" || kind === "codeshared") {
    doc = Object.fromEntries(sortedKeys(want).map(k => [k, { ...want[k] }]));
  } else if (kind === "inbox") {
    const out = [], seen = new Set();
    for (let m of Array.isArray(doc) ? doc : []) {
      const mid = String(m.id || "");
      if (!mid) out.push(m);
      else if (has(want, mid)) {
        if (changed(mid, ["read"]).length) m = { ...m, read: !!get(want[mid], "read") };
        out.push(m);
        seen.add(mid);
      }
    }
    for (const [k, e] of Object.entries(want)) {
      if (!seen.has(k)) out.push(clean({ id: k, t: secs(get(e, "t")), title: get(e, "title", ""), text: get(e, "text", ""), via: get(e, "via"), read: !!get(e, "read") }));
    }
    out.sort((a, b) => -(a.t || 0) - -(b.t || 0));   // newest first (Python's sort is stable, so is JS's)
    doc = out;
  } else {
    throw new Error(`unknown kind ${kind}`);
  }
  return doc;
}
