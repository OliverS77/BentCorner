// logic/syncdevices.js – the own devices in the vault (lead 07.11., the desktop's _record_device / devices /
// sync_has_others): each device writes its own entry through the exchange; "seen" at most once a day and only grows.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../logic/sync.js";
import * as SD from "../logic/syncdevices.js";
import { clockOf, withClock } from "../logic/synclog.js";
import { newSeed } from "../logic/identity.js";
import { memStore } from "./fakes.js";
import { State } from "../logic/syncops.js";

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
function device(dev, name) {
  const G = memStore();
  const io = {
    async ops(fn) {
      const clock = clockOf(dev, await G.get("settings", "sync_clock"), () => (NOW += 1000));
      const ops = fn(clock);
      for (const o of ops) await G.put("sync_ops", { id: o.o, op: o });
      await G.put("settings", withClock(clock));
      return ops.length;
    },
  };
  const ready = SD.setDeviceName(G, name);
  return { dev, G, io, ready, exchange: (net, seed) => S.exchange({ G, net, seed, dev, deviceNow: st => SD.record({ io, state: st, dev, G, now: NOW }) }) };
}

test("both devices in the list, this one first; the same day writes nothing new; a new day only 'seen'", async () => {
  const seed = await newSeed(), net = vault(), A = device("aaaa", "Olivers PC"), B = device("bbbb", "Olivers Handy");
  await A.ready; await B.ready;
  assert.equal((await A.exchange(net, seed)).sent, 1);
  await B.exchange(net, seed);
  await A.exchange(net, seed);
  const stB = await S.loadState(B.G);
  assert.deepEqual(SD.devices(stB, "bbbb").map(d => [d.dev, d.name, d.me]), [["bbbb", "Olivers Handy", true], ["aaaa", "Olivers PC", false]]);
  assert.equal(await SD.hasOthers({ G: B.G, state: stB, me: "bbbb" }), true);
  assert.equal((await A.exchange(net, seed)).sent, 0, "same day, same name: nothing");
  const before = (await S.loadState(A.G)).value("*/devices", "aaaa").seen;
  NOW += SD.DAY_MS;
  assert.equal((await A.exchange(net, seed)).sent, 1, "a new day: seen");
  assert.ok((await S.loadState(A.G)).value("*/devices", "aaaa").seen > before);
  // the name is written only the first time (PC = web, DEVICE-KEYS §5) – afterwards any own device renames any device
  await SD.setDeviceName(A.G, "Später");
  await A.exchange(net, seed);
  assert.equal((await S.loadState(A.G)).value("*/devices", "aaaa").name, "Olivers PC", "the setting alone renames nothing");
  await SD.setDeviceName(A.G, "Olivers PC");
  const stB2 = await S.loadState(B.G);
  assert.ok(await SD.rename({ io: B.io, state: stB2, dev: "aaaa", name: "  Arbeits   PC " }), "B renames A");
  await B.exchange(net, seed);
  await A.exchange(net, seed);
  assert.equal((await S.loadState(A.G)).value("*/devices", "aaaa").name, "Arbeits PC");
  assert.equal((await A.G.get("settings", "device_name"))?.v, "Arbeits PC", "A's own setting follows");
  assert.ok(await SD.rename({ io: A.io, state: await S.loadState(A.G), dev: "aaaa", name: "" , G: A.G, me: "aaaa" }), "empty: back to „Device N“");
  await A.exchange(net, seed);
  await A.exchange(net, seed);   // the mirror follows the vault's view (one exchange later at most)
  assert.equal((await S.loadState(A.G)).value("*/devices", "aaaa").name ?? null, null);
  assert.equal(await A.G.get("settings", "device_name"), null);
});

test("fields (DEVICE-KEYS §5): n, os web, ver, added once; a new device without a name is null = „Device N“", async () => {
  const seed = await newSeed(), net = vault(), A = device("a1", "Erster"), B = device("b2", "");
  await A.ready; await B.ready;
  await A.exchange(net, seed); await B.exchange(net, seed); await A.exchange(net, seed);
  const st = await S.loadState(A.G), a = st.value("*/devices", "a1"), b = st.value("*/devices", "b2");
  assert.equal(a.n, 1); assert.equal(b.n, 2);
  assert.equal(a.os, "web"); assert.equal(b.name ?? null, null);
  assert.equal(a.added, Math.floor(a.added / SD.DAY_MS) * SD.DAY_MS);
  assert.deepEqual(SD.devices(st, "a1").map(d => [d.dev, d.n]), [["a1", 1], ["b2", 2]]);
});

test("the number rule (the desktop's device_number): none -> largest + 1; the same number: the larger (added, dev) moves on", () => {
  assert.equal(SD.deviceNumber("x", {}), 1);
  assert.equal(SD.deviceNumber("x", { a: { n: 1 }, b: { n: 3 } }), 4);
  const view = { a: { n: 2, added: 10 }, b: { n: 2, added: 20 }, c: { n: 1, added: 5 } };
  assert.equal(SD.deviceNumber("a", view), 2, "the earlier keeps it");
  assert.equal(SD.deviceNumber("b", view), 3, "the later moves on");
  const tie = { a: { n: 2, added: 10 }, b: { n: 2, added: 10 } };
  assert.equal(SD.deviceNumber("a", tie), 2); assert.equal(SD.deviceNumber("b", tie), 3, "same day: the larger id moves");
});

test("alone in the list: no others – unless this device joined by a code or one of its codes was fetched", async () => {
  const seed = await newSeed(), net = vault(), A = device("cccc", "PC");
  await A.ready;
  await A.exchange(net, seed);
  const st = await S.loadState(A.G);
  assert.equal(await SD.hasOthers({ G: A.G, state: st, me: "cccc" }), false);
  await A.G.put("settings", { id: "sync_paired", v: true });
  assert.equal(await SD.hasOthers({ G: A.G, state: st, me: "cccc" }), true);
  assert.equal(SD.kindOfThis("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile"), "phone");
  assert.equal(SD.kindOfThis("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/130"), "pc");
});

test("the own number stays (performance desk-devnum, PC = web): remembered as my_n/my_added, back after a takeover / new vault; join_n for a joining device", async () => {
  const seed = await newSeed(), net = vault(), A = device("a1", "Erster"), B = device("b2", "");
  await A.ready; await B.ready;
  await A.exchange(net, seed); await B.exchange(net, seed); await A.exchange(net, seed);
  assert.equal((await A.G.get("settings", "sync_my_n"))?.v, 1);
  assert.equal((await B.G.get("settings", "sync_my_n"))?.v, 2);
  // A's entry gone from the list (a takeover snap / a new vault): it comes back with its remembered number and date
  const added = (await A.G.get("settings", "sync_my_added"))?.v;
  const empty = new State();
  await SD.record({ io: A.io, state: empty, dev: "a1", G: A.G, now: NOW + 5 * SD.DAY_MS });
  assert.equal(empty.value("*/devices", "a1").n, 1, "not „Device 2“ – the remembered number");
  assert.equal(empty.value("*/devices", "a1").added, added);
  // a joining device without a number of its own: join_n (next_n from the pairing)
  const C = device("c3", "");
  await C.ready;
  await C.G.put("settings", { id: "sync_join_n", v: 3 });
  const st = new State();
  await SD.record({ io: C.io, state: st, dev: "c3", G: C.G, now: NOW });
  assert.equal(st.value("*/devices", "c3").n, 3);
});

test("kind from the user agent, the pairing code says the same; the list shows the platform „Web app“ (lead/performance 08.11.)", async () => {
  const phones = ["Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"];
  for (const ua of phones) assert.equal(SD.kindOfThis(ua), "phone", ua);
  assert.equal(SD.kindOfThis("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130"), "pc");
  const old = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { value: { userAgent: phones[0] }, configurable: true });
  try {
    const st = new State(), A = device("p1", "");
    await A.ready;
    await SD.record({ io: A.io, state: st, dev: "p1", G: A.G, now: NOW });
    assert.equal(st.value("*/devices", "p1").kind, "phone");
    assert.equal(st.value("*/devices", "p1").os, "web", "shown as „Web app“ (devlist-ui dl_os_web)");
  } finally {
    if (old) Object.defineProperty(globalThis, "navigator", old); else delete globalThis.navigator;
  }
});
test("„Spitzname + Art“ (30.11., legal): record() writes dos: android-phone in the entry – only allowed fields, no piece of the user agent", async () => {
  const ua = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
  const old = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { value: { userAgent: ua, maxTouchPoints: 5 }, configurable: true });
  try {
    const st = new State(), A = device("p9", "");
    await A.ready;
    await SD.record({ io: A.io, state: st, dev: "p9", G: A.G, now: NOW });
    const e = st.value("*/devices", "p9");
    assert.equal(e.dos, "android-phone");
    const allowed = new Set(["kind", "os", "dos", "ver", "seen", "rid", "name", "added", "n", "nick"]);
    assert.deepEqual(Object.keys(e).filter(k => !allowed.has(k)), [], "no other field");
    const text = JSON.stringify(e);
    for (const bit of ["Mozilla", "Pixel", "Chrome", "AppleWebKit", "Android 14"]) assert.ok(!text.includes(bit), "nothing of the user agent: " + bit);
    // the same device again on the same day: nothing new to write (dos is compared like the other fields)
    assert.equal(await SD.record({ io: A.io, state: st, dev: "p9", G: A.G, now: NOW }), 0);
  } finally {
    if (old) Object.defineProperty(globalThis, "navigator", old); else delete globalThis.navigator;
  }
});
