// Two devices with a vault between them, in memory (the tests of the trade repair, logic/tradefix.js).
import * as Run from "../logic/synclogsrun.js";
import * as BK from "../logic/bookings.js";
import { Collection } from "../logic/collection.js";
import { Clock } from "../logic/syncops.js";
import { memStore } from "./fakes.js";

export const row = n => ({ id: `x${n}-id_0`, name: `Card ${n}`, set: "tst", number: String(n), eur: 1, eur_foil: 2, img: "i", rarity: "rare" });
export const want = (n, count = 1, foil = 0, lang = "en") => ["tst", String(n), lang, foil, count, `Card ${n}`];
export const knows = (...ns) => (s, n) => (s === "tst" && ns.includes(Number(n)) ? row(n) : null);

export function store() {
  const st = memStore();
  // the library's entries go by their uid, like store.js keyOf (an entry's id is the card's)
  const put = st.put, all = st.all;
  st.put = (c, d) => (c === "items" ? put(c, { ...d, id: d.uid, _card: d.id }) : put(c, d));
  st.all = async c => (c === "items" ? (await all(c)).map(({ _card, ...d }) => ({ ...d, id: _card })) : all(c));
  st.putMany = async (c, docs) => { for (const d of docs) await st.put(c, d); };
  return st;
}

export function device(name, now) {
  const st = store(), meta = new Map(), ops = [], clock = new Clock(name, 0, 0, now);
  let ver = 0;
  const strip = d => { const { _t, ...o } = d; return o; };
  const io = {
    async read() {
      return { logs: (await st.all("sessions")).map(strip), bookings: (await st.all("bookings")).map(strip), items: (await st.all("items")).map(strip),
               hidden: new Set((await st.all("hidden")).map(h => h.id)), stamp: ver };
    },
    async commit(game, puts, dels) { for (const [c, d] of puts) await st.put(c, d); for (const [c, k] of dels) await st.del(c, k); ver++; return true; },
    async ops(fn) { const o = fn(clock); ops.push(...o); return o.length; },
    async meta(k) { return meta.has(k) ? structuredClone(meta.get(k)) : null; },
    async setMeta(k, v) { meta.set(k, structuredClone(v)); },
    async backup() {},
  };
  return {
    name, st,
    coll: () => Collection.load(st),
    booking: async () => (await BK.load(st))[0] || null,
    async send(vault) {
      const n = ops.length;
      if (!(await io.meta("logs_seeded:mtg"))) await Run.seed(io, "mtg", vault, { dev: name });
      else await Run.record(io, "mtg");
      for (const o of ops.slice(n)) vault.apply(o);
    },
    receive: vault => Run.writeBack(io, "mtg", k => vault.view(k), { cardOf: id => row(id.slice(1).split("-")[0]) }),
    // what the person sees: the library as {name: copies}, the logs, the bookings
    async library() {
      const out = {};
      for (const it of await st.all("items")) out[it.name] = (out[it.name] || 0) + it.count;
      return Object.fromEntries(Object.entries(out).sort());
    },
    logs: async () => (await st.all("sessions")).map(s => s.id).sort(),
  };
}

// a scanned card 9, then the trade as an older version booked it: 9 given, `get` received, only `known` arrived
export async function oldTrade(d, get, known, partner = "Mika") {
  const T = Date.now() / 1000;
  const log = { id: "scan1", started: T - 50, ended: T - 40, collection: true, info: { kind: "cards", title: "scan" },
    packs: [{ opened: T - 50, type: "booster", cards: [{ ...row(9), lang: "en", foil: false, cond: "near_mint", added: T - 45, price: 1 }] }] };
  await d.st.put("sessions", log);
  const coll = await d.coll();
  coll.sync_session(log);
  await coll.save(d.st);
  return BK.bookTrade(d.st, coll, { id: "t1", x: "t1" }, [want(9)], get, ["p1", partner], { cardsDb: knows(...known) });
}
