// Paket 2 / Weg (a) in the web (performance desk-units ab499707): what one identity has on two devices – the friends
// with their board keys (from the mailbox state), trades in progress (store.global "offers", by game) and waiting parts
// of mixed trades ("pending_trades", by the game they wait for) – recorded by synclog.js, written back by syncapply.js.
// A friend's list board withdrawn on device A: on B their stored (shared) list goes too; an imported file stays.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../logic/sync.js";
import * as L from "../logic/synclog.js";
import { newSeed } from "../logic/identity.js";
import { memStore } from "./fakes.js";

function vault() {
  let version = 0, items = [];
  return {
    async get(seed, since) { return { version, items: since < version ? items.filter(i => i.seq > since) : [] }; },
    async put(seed, kind, base, data) {
      if (base !== version) throw Object.assign(new Error("409"), { status: 409, kind: "conflict" });
      version += 1;
      if (kind === "snap") items = [];
      items.push({ seq: version, kind, data, t: 0 });
      return { ok: true, version };
    },
  };
}
let NOW = 1_793_600_000_000;
function device(dev) {
  const stores = new Map();
  const storeOf = g => stores.get(g) || stores.set(g, memStore()).get(g);
  const G = storeOf("*");
  // a write like store.js does it: the document, and with the switch on its ops
  const write = async (game, coll, doc, del = false) => {
    const st = storeOf(game), old = await st.get(coll, doc.id);
    if (del) await st.del(coll, doc.id); else await st.put(coll, doc);
    const r = L.recordWrite(dev, await G.get("settings", "sync_clock"), game, coll, [[doc.id, old, del ? null : doc]], () => (NOW += 1000));
    if (!r) return;
    for (const d of r.put) await G.put(L.OPS, d);
    await G.put("settings", r.clock);
  };
  return { dev, G, storeOf, write, exchange: (net, seed) => S.exchange({ G, net, seed, dev, storeOf }) };
}
const ANNA = "AAAAAAAAAAAAAAAA";

test("friends with board keys, a trade in progress and a waiting part reach the other device; a withdrawn list goes there too", async () => {
  const seed = await newSeed(), net = vault(), A = device("aaaa"), B = device("bbbb");
  await B.storeOf("mtg").put("friends", { id: "p-anna", source: "relay", name: "Anna", cards: [] });   // B had Anna's list
  await B.storeOf("pokemon").put("friends", { id: "p-anna", source: "bentcorner", name: "Anna (Datei)", cards: [] });
  await A.write("*", "settings", { id: "relay", v: { registered: "x", posted: {},
    friends: { [ANNA]: { status: "ok", name: "Anna", pid: "p-anna", sign_pk: "pk", boards: { "mtg/lists": { key: "k1", t: 5, title: "", until: 99 }, "pokemon/lists": { key: "k2", t: 6, title: "", until: 99 } } } } } });
  await A.write("*", "offers", { id: "tr1", game: "mtg", partner: ["p-anna", "Anna"], status: "sent", versions: [{ n: 1 }], created: 1793600000, updated: 1793600001 });
  await A.write("*", "pending_trades", { id: "tk9", game: "pokemon", ticket: { id: "tk9" }, give: [], get: [["sv1", "1", "en", false, 1]], partner: ["p-anna", "Anna"], foreign: [], t: 1793600002 });
  await A.exchange(net, seed);
  await B.exchange(net, seed);
  const rel = (await B.G.get("settings", "relay")).v;
  assert.deepEqual([rel.friends[ANNA].name, rel.friends[ANNA].boards["mtg/lists"].key], ["Anna", "k1"]);
  assert.equal(rel.registered, undefined, "only the friends travel – the mailbox bookkeeping stays on each device");
  const o = await B.G.get("offers", "tr1");
  assert.deepEqual([o.game, o.status, o.versions], ["mtg", "sent", [{ n: 1 }]]);
  const p = await B.G.get("pending_trades", "tk9");
  assert.deepEqual([p.game, p.ticket.id, p.get[0][0]], ["pokemon", "tk9", "sv1"]);
  // Anna withdraws her MTG list – the board key goes on A
  const relA = (await A.G.get("settings", "relay")).v;
  const boards = { ...relA.friends[ANNA].boards };
  delete boards["mtg/lists"];
  await A.write("*", "settings", { id: "relay", v: { ...relA, friends: { [ANNA]: { ...relA.friends[ANNA], boards } } } });
  await A.exchange(net, seed);
  await B.exchange(net, seed);
  assert.equal((await B.G.get("settings", "relay")).v.friends[ANNA].boards["mtg/lists"], undefined);
  assert.equal(await B.storeOf("mtg").get("friends", "p-anna"), null, "her shared list is gone on B too");
  assert.ok(await B.storeOf("pokemon").get("friends", "p-anna"), "a file I imported myself stays");
  // the trade is closed on A (deleted): gone on B (purge kind)
  await A.write("*", "offers", { id: "tr1" }, true);
  await A.exchange(net, seed);
  await B.exchange(net, seed);
  assert.equal(await B.G.get("offers", "tr1"), null);
});
