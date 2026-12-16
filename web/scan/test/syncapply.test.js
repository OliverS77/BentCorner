// logic/syncapply.js + sync.js storeOf: two web devices of one identity. Device A changes documents the way store.js
// records them (synclog.recordWrite), one exchange each – device B ends with the same documents, written quietly (no
// own ops, no undo step); what B had before the sync stays; a change B makes during the exchange is not overwritten.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../logic/sync.js";
import * as L from "../logic/synclog.js";
import { applyView } from "../logic/syncapply.js";
import { newSeed } from "../logic/identity.js";

function vault() {
  let version = 0, items = [];
  return {
    async get(seed, since) { return { version, items: since < version ? items.filter(i => i.seq > since) : [] }; },
    async put(seed, kind, base, data) {
      if (base !== version) throw Object.assign(new Error("409"), { kind: "conflict", body: { version } });
      version += 1; if (kind === "snap") items = [];
      items.push({ seq: version, kind, data }); return { ok: true, version };
    },
  };
}
// a web device: store(game) stand-ins that remember quiet writes, and write() recording ops like store.js
function webDevice(dev, t0) {
  const games = new Map(), quiet = [];
  let t = t0;
  const storeOf = g => {
    if (!games.has(g)) {
      const colls = new Map(), of = c => colls.get(c) || colls.set(c, new Map()).get(c), copy = o => JSON.parse(JSON.stringify(o));
      games.set(g, {
        colls,
        async get(c, id) { const o = of(c).get(String(id)); return o ? copy(o) : null; },
        async all(c) { return [...of(c).values()].map(copy); },
        async put(c, o, opts = {}) { if (opts.fromSync) quiet.push(`${g}/${c}/${o.id}`); of(c).set(String(o.id), copy(o)); },
        async del(c, id, opts = {}) { if (opts.fromSync) quiet.push(`${g}/${c}/${id} -`); of(c).delete(String(id)); },
      });
    }
    return games.get(g);
  };
  const G = storeOf("*");
  const write = async (g, c, doc, del = false) => {
    const st = storeOf(g), id = doc.id;
    const old = await st.get(c, id);
    if (del) await st.del(c, id); else await st.put(c, doc);
    const clock = await G.get("settings", "sync_clock");
    const r = L.recordWrite(dev, clock, g, c, [[id, old, del ? null : doc]], () => t++);
    if (!r) return;
    for (const d of r.put) await G.put("sync_ops", d);
    await G.put("settings", r.clock);
  };
  return { dev, G, storeOf, write, quiet };
}
const docs = async (d, g, c) => (await d.storeOf(g).all(c)).sort((a, b) => (a.id < b.id ? -1 : 1));

test("A's decks, lists, wishlist, binder, friend and profile arrive at B as the same documents – quietly", async () => {
  const seed = await newSeed(), net = vault();
  const A = webDevice("aaaa", 1_793_600_000_000), B = webDevice("bbbb", 1_793_600_100_000);
  await A.write("mtg", "decks", { id: "d1", name: "Elfen – grün", format: "commander", created: 1_793_600_000, cards: [{ sid: "x1", board: "main", count: 2 }] });
  await A.write("mtg", "decks", { id: "d2", name: "Goblins", created: 1_793_600_001, cards: [] });
  await A.write("mtg", "lists", { id: "lists", wish: [{ id: "w1", name: "Wünsche" }], have: [{ id: "h1", name: "Tausch", items: { u1: 1 }, prints: {} }], custom: [] });
  await A.write("mtg", "lists", { id: "wishlist", items: [{ name: "Lightning Bolt", count: 2, note: "", added: 1_793_600_002, list: "w1" }] });
  await A.write("mtg", "lists", { id: "binders", binders: [{ id: "b1", name: "Ordner", cols: 3, rows: 3, created: 1_793_600_003, slots: [{ sid: "x1", lang: "en", foil: false }, ...Array(17).fill(null)] }] });
  await A.write("mtg", "friends", { id: "p1", name: "Max", folder: "Club" });
  await A.write("*", "settings", { id: "profile", v: { name: "Oliver", back: "b1", id: "me1" } });
  const ra = await S.exchange({ G: A.G, net, seed, dev: "aaaa" });
  assert.ok(ra.sent > 0);
  const rb = await S.exchange({ G: B.G, net, seed, dev: "bbbb", storeOf: B.storeOf });
  assert.ok(rb.written.length > 0);
  const strip = l => l.map(({ _t, ...o }) => o);
  assert.deepEqual(strip(await docs(B, "mtg", "decks")).map(d => [d.id, d.name, d.cards]), strip(await docs(A, "mtg", "decks")).map(d => [d.id, d.name, d.cards]));
  assert.deepEqual((await B.storeOf("mtg").get("lists", "lists")).have[0].items, { u1: 1 });
  assert.equal((await B.storeOf("mtg").get("lists", "wishlist")).items[0].name, "Lightning Bolt");
  assert.deepEqual((await B.storeOf("mtg").get("lists", "binders")).binders[0].slots[0], { sid: "x1", lang: "en", foil: false });
  assert.equal((await B.storeOf("mtg").get("friends", "p1")).folder, "Club");
  assert.equal((await B.G.get("settings", "profile")).v.name, "Oliver");
  assert.deepEqual(await B.G.all("sync_ops"), [], "written back quietly: no own ops on B");
  assert.ok(B.quiet.length >= 6);
});

test("a deck deleted on A goes on B; renamed on A changes only the name on B (B's local fields stay)", async () => {
  const seed = await newSeed(), net = vault();
  const A = webDevice("aaaa", 1_000_000), B = webDevice("bbbb", 2_000_000);
  await A.write("mtg", "decks", { id: "d1", name: "Eins", created: 1000, cards: [] });
  await A.write("mtg", "decks", { id: "d2", name: "Zwei", created: 1001, cards: [] });
  await S.exchange({ G: A.G, net, seed, dev: "aaaa" });
  await S.exchange({ G: B.G, net, seed, dev: "bbbb", storeOf: B.storeOf });
  const b1 = await B.storeOf("mtg").get("decks", "d1");
  await B.storeOf("mtg").put("decks", { ...b1, updated: 4242, lastOpened: "local" });   // local only, not synced
  await A.write("mtg", "decks", { id: "d1", name: "Eins neu", created: 1000, cards: [] });
  await A.write("mtg", "decks", { id: "d2" }, true);
  await S.exchange({ G: A.G, net, seed, dev: "aaaa" });
  await S.exchange({ G: B.G, net, seed, dev: "bbbb", storeOf: B.storeOf });
  const now = await docs(B, "mtg", "decks");
  assert.deepEqual(now.map(d => d.id), ["d1"]);
  assert.equal(now[0].name, "Eins neu");
  assert.equal(now[0].lastOpened, "local"); assert.equal(now[0].updated, 4242);
});

test("a change B makes while the exchange runs is not overwritten (it is on the State before writing back)", async () => {
  const seed = await newSeed(), net = vault();
  const A = webDevice("aaaa", 1_000_000), B = webDevice("bbbb", 9_000_000);
  await A.write("mtg", "decks", { id: "d1", name: "A", created: 1000, cards: [] });
  await S.exchange({ G: A.G, net, seed, dev: "aaaa" });
  await S.exchange({ G: B.G, net, seed, dev: "bbbb", storeOf: B.storeOf });
  await A.write("mtg", "decks", { id: "d1", name: "A2", created: 1000, cards: [] });
  await S.exchange({ G: A.G, net, seed, dev: "aaaa" });
  // B renames d1 in the middle of its exchange (after its get, before writing back)
  const slow = { ...net, get: async (s, since) => { const r = await net.get(s, since); await B.write("mtg", "decks", { id: "d1", name: "B-mitten", created: 1000, cards: [] }); return r; }, put: net.put };
  await S.exchange({ G: B.G, net: slow, seed, dev: "bbbb", storeOf: B.storeOf });
  assert.equal((await B.storeOf("mtg").get("decks", "d1")).name, "B-mitten");
});

test("applyView alone: nothing differs -> nothing written", async () => {
  const B = webDevice("bbbb", 1);
  await B.storeOf("mtg").put("decks", { id: "d1", name: "X", created: 1, cards: [] });
  const view = k => (k === "mtg/decks" ? { d1: { name: "X", created: 1000, notes: "", commanders: [], pinned: [], tokens: {} } } : {});
  assert.deepEqual(await applyView({ storeOf: B.storeOf, view, kinds: ["mtg/decks"] }), []);
});

// store.syncSeedFrom for the stand-in: every watched document, seeded against the state just fetched
const seedHook = d => async state => {
  if ((await d.G.get("settings", "sync_seeded"))?.v === true) return;
  let clock = await d.G.get("settings", "sync_clock");
  for (const [g, st] of [["mtg", d.storeOf("mtg")], ["*", d.G]]) {
    for (const c of ["decks", "lists", "friends", "settings"]) {
      const docs = (await st.all(c)).map(x => [x.id, x]);
      const r = L.seedWrite(d.dev, clock, g, c, docs, state);
      if (!r) continue;
      for (const x of r.put) await d.G.put("sync_ops", x);
      clock = r.clock;
    }
  }
  if (clock) await d.G.put("settings", clock);
  await d.G.put("settings", { id: "sync_seeded", v: true });
};

test("seed after fetching (performance's chain): B has a copy of A's deck – after B's first exchange 4 cards, not 8; B's own deck reaches A", async () => {
  const seed = await newSeed(), net = vault();
  const A = webDevice("aaaa", 1_793_600_000_000), B = webDevice("bbbb", 1_793_600_100_000);
  const d1 = { id: "d1", name: "Burn", created: 1_793_600_000, cards: [{ sid: "s1", board: "main", count: 4 }] };
  await A.storeOf("mtg").put("decks", d1);                                                   // there before switching on
  await B.storeOf("mtg").put("decks", { ...d1, lastOpened: "B" });                           // the same deck (a copied file)
  await B.storeOf("mtg").put("decks", { id: "d9", name: "Nur B", created: 1_793_600_050, cards: [{ sid: "s9", board: "main", count: 1 }] });
  await S.exchange({ G: A.G, net, seed, dev: "aaaa", seedNow: seedHook(A), storeOf: A.storeOf });   // empty vault: A seeds all
  const rb = await S.exchange({ G: B.G, net, seed, dev: "bbbb", seedNow: seedHook(B), storeOf: B.storeOf });
  const sent = await S.loadState(B.G);
  assert.equal(sent.view("mtg/deckcards")["d1|s1|main"].n, 4, "4, not 8");
  assert.ok(rb.sent > 0);
  const bd1 = await B.storeOf("mtg").get("decks", "d1");
  assert.equal(bd1.cards[0].count, 4); assert.equal(bd1.lastOpened, "B", "the local field stays");
  assert.ok(await B.storeOf("mtg").get("decks", "d9"), "B's own deck is not imploded away");
  await S.exchange({ G: A.G, net, seed, dev: "aaaa", seedNow: seedHook(A), storeOf: A.storeOf });
  assert.equal((await A.storeOf("mtg").get("decks", "d9"))?.name, "Nur B");
  assert.equal((await A.storeOf("mtg").get("decks", "d1")).cards[0].count, 4);
});

test("copied deck, changed on B before switching on (lead): B's difference survives – name (later clock) and 5 cards, on both", async () => {
  const seed = await newSeed(), net = vault();
  const A = webDevice("aaaa", 1_793_600_000_000), B = webDevice("bbbb", 1_793_600_100_000);
  const d1 = { id: "d1", name: "Burn", created: 1_793_600_000, cards: [{ sid: "s1", board: "main", count: 4 }] };
  await A.storeOf("mtg").put("decks", d1);
  await B.storeOf("mtg").put("decks", { ...d1, name: "Burn (B)", cards: [{ sid: "s1", board: "main", count: 5 }] });
  await S.exchange({ G: A.G, net, seed, dev: "aaaa", seedNow: seedHook(A), storeOf: A.storeOf });
  await S.exchange({ G: B.G, net, seed, dev: "bbbb", seedNow: seedHook(B), storeOf: B.storeOf });
  await S.exchange({ G: A.G, net, seed, dev: "aaaa", seedNow: seedHook(A), storeOf: A.storeOf });
  for (const [who, d] of [["A", A], ["B", B]]) {
    const x = await d.storeOf("mtg").get("decks", "d1");
    assert.equal(x.name, "Burn (B)", who); assert.equal(x.cards[0].count, 5, `${who}: 5, not 4 and not 9`);
  }
});

