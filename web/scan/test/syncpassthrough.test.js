// lead 07.11.: the web doesn't know team messages (inbox) yet – the PC's data must never get lost through the phone.
// Price alarms (alarms, listalarms) live on the web since web-preisalarme (16.12.2026): a takeover keeps this device's. (2) A snap made by the phone carries those kinds on (it is built from the whole
// State, which holds every kind the vault had). (1) „Stand von diesem Gerät behalten“ on the phone: the snap of this
// device's state takes the vault's entries of the kinds the web doesn't keep along (sync.takeoverState).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../logic/sync.js";
import { Clock, op, State } from "../logic/syncops.js";
import { unpack, loadSnap } from "../logic/syncpack.js";
import { vaultOpenBytes } from "../logic/pairing.js";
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
    get items() { return items; },
  };
}
const pcOps = () => {
  let t = 1_793_600_000_000;
  const c = new Clock("pcpc", 0, 0, () => (t += 1000));
  return [op(c, "*/alarms", "mtg|card|Bolt|m10|s1|0|", { s: { below: 150, above: null, src: "cm", basis: "trend", finish: null }, create: true }),
          op(c, "*/listalarms", "mtg|have|trade", { s: { drop: 1000, rise: null, src: "cm", basis: "trend", finish: null }, create: true }),
          op(c, "*/inbox", "n1", { s: { t: 1793600000000, title: "Hallo", text: "Team", via: "news", read: false }, create: true }),
          op(c, "*/profile", "me", { s: { name: "Oliver", back: null, id: "p1" }, create: true })];
};

test("(2) a snap from the phone keeps the PC's alarms, list alarms and team messages (passed on, not emptied)", async () => {
  const seed = await newSeed(), net = vault();
  const PC = memStore();
  for (const o of pcOps()) await PC.put("sync_ops", { id: o.o, op: o });
  await S.exchange({ G: PC, net, seed, dev: "pcpc" });
  const PH = memStore();
  await S.exchange({ G: PH, net, seed, dev: "phph" });   // the phone has them in its State (not in its pages)
  await PH.put("sync_ops", { id: "snap|*/profile", snap: "*/profile" });   // a snap from the phone (e.g. a big change)
  const r = await S.exchange({ G: PH, net, seed, dev: "phph" });
  assert.equal(r.snap, true);
  const snap = await unpack(await vaultOpenBytes(seed, net.items[0].data));
  const st = await loadSnap(snap);
  assert.equal(st.value("*/alarms", "mtg|card|Bolt|m10|s1|0|").below, 150);
  assert.equal(st.value("*/listalarms", "mtg|have|trade").drop, 1000);
  assert.equal(st.value("*/inbox", "n1").title, "Hallo");
});

test("(1) „keep this device's data“ on the phone: the kinds the web doesn't keep come from the vault, never emptied; its alarms are its own", async () => {
  const vaultSt = new State();
  for (const o of pcOps()) vaultSt.apply(o);
  const mine = new State();   // the phone's own state: only what the phone keeps (here its profile)
  let t = 1_793_700_000_000;
  mine.apply(op(new Clock("phph", 0, 0, () => (t += 1000)), "*/profile", "me", { s: { name: "Olli", back: null, id: "p1" }, create: true }));
  const take = S.takeoverState(mine, vaultSt);
  assert.equal(take.value("*/profile", "me").name, "Olli", "the phone's state wins where it keeps the kind");
  assert.equal(take.value("*/alarms", "mtg|card|Bolt|m10|s1|0|"), null, "the web keeps alarms now: this device's state counts");
  assert.equal(take.value("*/listalarms", "mtg|have|trade"), null);
  assert.equal(take.value("*/inbox", "n1").text, "Team");
  assert.deepEqual(S.WEB_KEEPS_NOT, ["inbox"]);
});
