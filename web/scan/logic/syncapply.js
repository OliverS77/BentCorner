// Sync W2a: another device's changes back into this device's documents – the web's adapter around performance's
// implode (logic/syncops.js): the web keeps some files differently (one deck per document, friends one per friend),
// implode works on the desktop's shape, so: web documents -> desktop shape -> implode (outer kind first) -> back,
// and only what differs is written – quietly (store opts.fromSync: no own ops, no undo step of this device).
//
//   storeOf(game) -> store.js store(game) (or a test stand-in with all/get/put/del)
//   view(kind)    -> State.view("<game>/<kind>")
//   kinds         the changed ones, e.g. ["mtg/decks", "*/profile"]
import { implode } from "./syncops.js";

const Q = { fromSync: true };
const plain = d => { if (!d) return d; const { _t, ...o } = d; return o; };   // the store's own time doesn't count
const differs = (a, b) => JSON.stringify(sortDeep(plain(a))) !== JSON.stringify(sortDeep(plain(b)));
function sortDeep(v) {
  if (Array.isArray(v)) return v.map(sortDeep);
  if (v && typeof v === "object") return Object.fromEntries(Object.keys(v).sort().map(k => [k, sortDeep(v[k])]));
  return v;
}

// which web document carries which kinds (outer first) – the counterpart of synclog.STORE
const LISTDOCS = [["lists", ["lists", "havecards"]], ["wishlist", ["wishcards"]], ["binders", ["binders", "binderslots"]]];
const SETTINGS = { profile: "profile", friendnotes: "friend_notes", friendfolders: "friend_folders",
                   alarms: "price_alarms", listalarms: "list_alarms" };   // price alerts (web-preisalarme 16.12.2026)
// Weg (a) / Paket 2 (performance desk-units ab499707): store.global collections per game, and the mailbox state's friends
const GCOLL = { offers: { coll: "offers", list: "offers", idOf: x => x.id },
                pending: { coll: "pending_trades", list: "pending", idOf: x => String(x?.ticket?.id || "") } };
const LISTS_SLOT = "lists";

export async function applyView({ storeOf, view, kinds }) {
  const by = new Map();   // game -> Set(kind)
  for (const k of kinds) {
    const i = k.indexOf("/");
    const g = k.slice(0, i), kind = k.slice(i + 1);
    if (!by.has(g)) by.set(g, new Set());
    by.get(g).add(kind);
  }
  const written = [];
  // trades in progress live in store.global, one document per trade / waiting part with its game
  for (const [g, set] of by) {
    if (g === "*") continue;
    for (const [kind, spec] of Object.entries(GCOLL)) {
      if (!set.has(kind)) continue;
      const G = storeOf("*");
      const docs = (await G.all(spec.coll)).map(plain).filter(d => (d.game || "mtg") === g);
      const desk = { [spec.list]: docs.map(d => { if (kind !== "pending") return d; const { id, game, ...rest } = d; return rest; }) };
      const now = implode(kind, desk, view(`${g}/${kind}`))[spec.list] || [];
      const before = new Map(docs.map(d => [String(kind === "pending" ? d.id : d.id), d]));
      for (const x of now) {
        const id = spec.idOf(x);
        if (!id) continue;
        const doc = { ...x, id, game: g };
        if (!before.has(id) || differs(before.get(id), doc)) { await G.put(spec.coll, doc, Q); written.push(`*/${spec.coll}/${id}`); }
        before.delete(id);
      }
      for (const id of before.keys()) { await G.del(spec.coll, id, Q); written.push(`*/${spec.coll}/${id} -`); }
    }
  }
  for (const [g, set] of by) {
    const st = storeOf(g), v = kind => view(`${g}/${kind}`);
    if (g === "*") {
      // the friends and their board keys (the mailbox state's "friends"; everything else in it stays on the device).
      // A friend's shared-list board gone through the sync (they withdrew on another of my devices): their stored
      // list goes here too – as with a board_gone parcel (legal 06.11., the desktop's _boards_gone)
      if (set.has("friends") || set.has("friendboards")) {
        const rec = await st.get("settings", "relay");
        const state = rec?.v && typeof rec.v === "object" ? rec.v : {};
        const old = state.friends || {};
        let friends = JSON.parse(JSON.stringify(old));
        friends = implode("friends", friends, v("friends"));
        friends = implode("friendboards", friends, v("friendboards"));
        if (differs({ v: old }, { v: friends })) {
          await st.put("settings", { id: "relay", v: { ...state, friends } }, Q);
          written.push("*/settings/relay");
          for (const [code, f] of Object.entries(old)) {
            for (const gs of Object.keys(f?.boards || {})) {
              if (friends[code]?.boards?.[gs]) continue;
              const i = gs.indexOf("/"), game = gs.slice(0, i), slot = gs.slice(i + 1);
              if (slot === LISTS_SLOT && f.pid) {   // only what they shared through the mailbox – never a file I imported
                const doc = await storeOf(game).get("friends", f.pid).catch(() => null);
                if (doc?.source === "relay") { await storeOf(game).del("friends", f.pid, Q); written.push(`${game}/friends/${f.pid} -`); }
              }
            }
          }
        }
      }
      for (const [kind, id] of Object.entries(SETTINGS)) {
        if (!set.has(kind)) continue;
        const rec = await st.get("settings", id);
        const now = implode(kind, rec ? rec.v ?? null : null, v(kind));
        if (now === null || now === undefined) continue;
        if (!rec || differs({ v: rec.v }, { v: now })) { await st.put("settings", { id, v: now }, Q); written.push(`*/settings/${id}`); }
      }
      continue;
    }
    if (set.has("decks") || set.has("deckcards")) {
      const docs = await st.all("decks");
      let desk = { decks: docs.map(plain) };
      if (set.has("decks")) desk = implode("decks", desk, v("decks"));
      if (set.has("decks") || set.has("deckcards")) desk = implode("deckcards", desk, v("deckcards"));
      const before = new Map(docs.map(d => [d.id, d]));
      for (const d of desk.decks || []) {
        if (!before.has(d.id) || differs(before.get(d.id), d)) { await st.put("decks", d, Q); written.push(`${g}/decks/${d.id}`); }
        before.delete(d.id);
      }
      if (set.has("decks")) for (const id of before.keys()) { await st.del("decks", id, Q); written.push(`${g}/decks/${id} -`); }
    }
    for (const [id, ks] of LISTDOCS) {
      if (!ks.some(k => set.has(k))) continue;
      const rec = await st.get("lists", id);
      let doc = rec ? plain(rec) : null;
      for (const k of ks) if (set.has(k) || (k !== ks[0] && set.has(ks[0]))) doc = implode(k, doc, v(k));
      if (!doc) continue;
      doc.id = id;
      if (!rec || differs(rec, doc)) { await st.put("lists", doc, Q); written.push(`${g}/lists/${id}`); }
    }
    if (set.has("friendlibs")) {
      const docs = await st.all("friends");
      const desk = Object.fromEntries(docs.map(d => [d.id, plain(d)]));
      const now = implode("friendlibs", desk, v("friendlibs"));
      for (const [pid, d] of Object.entries(now)) {
        const doc = { ...d, id: pid };
        if (!desk[pid] || differs(desk[pid], doc)) { await st.put("friends", doc, Q); written.push(`${g}/friends/${pid}`); }
      }
      for (const pid of Object.keys(desk)) if (!(pid in now)) { await st.del("friends", pid, Q); written.push(`${g}/friends/${pid} -`); }
    }
  }
  return written;
}
