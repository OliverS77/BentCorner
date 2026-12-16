// bib-teilen (Oliver 16.12.2026 via Gordon, legal 16.12. Nachtrag): a NEW user shares the library with the friends they
// accept – a stored value (also "off", or none: off) is never changed; joining an account with data or loading a backup
// file gives the untouched default way. As the desktop (tests/test_share_library_default.py).
//     node --test "web/scan/test/libdefault.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

globalThis.window ??= globalThis;
globalThis.document ??= { documentElement: { lang: "de", classList: { contains: () => false } }, getElementById: () => null,
                          querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
globalThis.localStorage ??= { getItem: () => "de", setItem() {}, removeItem() {} };
globalThis.location ??= { hash: "", search: "" };
globalThis.addEventListener ??= () => {};
globalThis.matchMedia ??= () => ({ matches: false });

const orbit = await import("../logic/orbit.js");
const SH = await import("../logic/sharing.js");
const S = await import("../logic/sync.js");
const { libraryFromFile } = await import("../logic/backupplan.js");
const { joinHtml, ageLaterHtml, wayUpHtml } = await import("../pages/orbitslider.js");
const I = await import("../i18n.js");
const { memStore } = await import("./fakes.js");
const v = async (G, id) => (await G.get("settings", id))?.v;
const src = f => readFileSync(new URL(f, import.meta.url), "utf8").replace(/\r\n/g, "\n");

test("a first install: on, confirmed (no card), marked auto – the parcel's own source says library", async () => {
  const G = memStore();
  assert.equal(await orbit.newUserLibrary(G), true);
  assert.equal(await v(G, "share_library"), true);
  assert.equal(await v(G, "share_library_confirmed"), true);
  assert.equal(await v(G, "share_library_auto"), true);
  assert.equal(await orbit.libSharedNow(G), true);
  const ctx = { G, storeOf: () => memStore(), game: "mtg", games: ["mtg"] };
  assert.equal((await SH.contents(ctx)).library, true);
});

test("a stored value is never changed – off stays off, on stays on", async () => {
  for (const was of [false, true]) {
    const G = memStore();
    await G.put("settings", { id: "share_library", v: was });
    assert.equal(await orbit.newUserLibrary(G), false);
    assert.equal(await v(G, "share_library"), was);
    assert.equal(await v(G, "share_library_auto"), undefined);
    assert.equal(await orbit.libraryJoin(G, true), false, "no mark: a join changes nothing");
    assert.equal(await v(G, "share_library"), was);
  }
});

test("only the setup's real first install stores it (setup.firstInstall)", () => {
  const s = src("../pages/setup.js");
  const at = s.indexOf("if (S.firstInstall(");
  assert.ok(at > 0);
  const block = s.slice(at, s.indexOf("\n    }\n", at));
  assert.match(block, /orbit\.newUserLibrary\(g\)/);
  assert.equal(s.match(/newUserLibrary\(/g).length, 1, "nowhere else");
});

test("joining: the account's first device keeps it, a device joining an account with data: off – never on", async () => {
  const A = memStore(), B = memStore();
  await orbit.newUserLibrary(A); await orbit.newUserLibrary(B);
  assert.equal(await orbit.libraryOnSeed(A, 0), true);
  assert.equal(await v(A, "share_library"), true);
  assert.equal(await v(A, "share_library_auto"), undefined);
  assert.equal(await orbit.libraryOnSeed(B, 3), true);
  assert.equal(await v(B, "share_library"), false);
  assert.equal(await v(B, "share_library_auto"), undefined);
  const C = memStore();   // seeded already (a later takeover): nothing
  await orbit.newUserLibrary(C);
  await C.put("settings", { id: "sync_seeded", v: true });
  assert.equal(await orbit.libraryOnSeed(C, 5), false);
  assert.equal(await v(C, "share_library"), true);
});

test("the exchange tells the first seed the vault's version: 0 for the first device, > 0 when the account has data", async () => {
  const { newSeed } = await import("../logic/identity.js");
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
  const seed = await newSeed(), net = vault();
  const dev = () => { const G = memStore(); return { G, storeOf: g => (g === "*" ? G : memStore()) }; };
  const A = dev(), B = dev();
  await orbit.newUserLibrary(A.G); await orbit.newUserLibrary(B.G);
  await A.G.put("settings", { id: "profile", v: { id: "p", name: "A" } });
  const hook = d => async (st, { ver = 0 } = {}) => {   // as logic/syncrunner.js: libraryOnSeed, then the seed
    await orbit.libraryOnSeed(d.G, ver);
    await d.G.put("settings", { id: "sync_seeded", v: true });
    await d.G.put("sync_ops", { id: "o1", op: null });
  };
  await S.exchange({ G: A.G, net, seed, dev: "aaaa", seedNow: hook(A), storeOf: A.storeOf }).catch(() => {});
  await net.put(seed, "add", (await net.get(seed, 0)).version, new Uint8Array([1]));   // the account has data now
  await S.exchange({ G: B.G, net, seed, dev: "bbbb", seedNow: hook(B), storeOf: B.storeOf }).catch(() => {});
  assert.equal(await v(A.G, "share_library"), true, "first device");
  assert.equal(await v(B.G, "share_library"), false, "joined an account with data");
});

test("the runner uses the hook on the seed and on taking an account's state", () => {
  const r = src("../logic/syncrunner.js");
  assert.match(r, /libraryOnSeed\(G, ver\)/);
  assert.match(r, /takeAll: async \(st, why\) => \{\n[^\n]*\n\s+await \(await import\("\.\/orbit\.js"\)\)\.libraryOnSeed\(G, 1\)/);
  const s = src("../logic/sync.js");
  assert.equal(s.match(/seedNow\((st|mine), \{ ver \}\)/g).length, 2);
});

test("touching the switch drops the mark (Shared by you, the card)", async () => {
  const s = src("../logic/sharing.js");
  assert.equal(s.match(/G\.del\?\.\("settings", "share_library_auto"\)/g).length, 2);
  const G = memStore();
  await orbit.newUserLibrary(G);
  await SH.answer({ G, storeOf: () => memStore(), game: "mtg", games: ["mtg"] }, true);
  assert.equal(await v(G, "share_library_auto"), undefined);
  assert.equal(await orbit.libraryJoin(G, true), false);
  assert.equal(await v(G, "share_library"), true);
});

test("a backup file: its own choice over the untouched default – an older file without the record = off", () => {
  const doc = (k, val) => ({ g: "*", c: "settings", _k: k, id: k, v: val, _t: 1 });
  assert.equal(libraryFromFile({ docs: [doc("profile", { id: "p" })] }), false);
  assert.equal(libraryFromFile({ docs: [doc("share_library", false)] }), false);
  assert.equal(libraryFromFile({ docs: [doc("share_library", true)] }), true);
  assert.equal(libraryFromFile({ docs: [{ g: "mtg", c: "settings", _k: "share_library", v: true }] }), false);
  const st = src("../store.js");
  const at = st.indexOf("export async function restore(");
  const body = st.slice(at, st.indexOf("\n}\n", at));
  assert.match(body, /share_library_auto"\)\.catch\(\(\) => null\)\)\?\.v === true\) \{/);
  assert.match(body, /\{ id: "share_library", v: libraryFromFile\(file\) \}/);
});

test("legal's sentence at the Full Orbit choice – only while the library is shared, word for word", () => {
  const de = "Freunde, die du annimmst, sehen deine Bibliothek. Das kannst du je Freund abschalten.";
  const en = "Friends you accept see your library. You can turn that off per friend.";
  I.setLang("de");
  assert.ok(joinHtml({ askAge: true, lib: true }).includes(de));
  assert.ok(!joinHtml({ askAge: true }).includes(de));
  assert.ok(wayUpHtml({ page: "setup", cur: "near", pick: "full", lib: true }).html.includes(de));
  assert.ok(wayUpHtml({ page: "profile", cur: "full", ageOk: true, lib: true }).html.includes(de));
  assert.ok(!wayUpHtml({ page: "profile", cur: "full", ageOk: true }).html.includes(de));
  assert.ok(ageLaterHtml({ lib: true }).includes(de));
  I.setLang("en");
  assert.ok(joinHtml({ askAge: false, lib: true }).includes(en));
  I.setLang("de");
  assert.equal(orbit.libShared(true, false), true);
  assert.equal(orbit.libShared(true, true), false);
  assert.equal(orbit.libShared(undefined, false), false);
  // the pages pass it; linking / the account page don't (a join switches an untouched default off)
  assert.match(src("../pages/setup.js"), /wayUpHtml\(\{ page: "setup"[^\n]*lib: libOn/);
  assert.match(src("../pages/profile.js"), /wayUpHtml\(\{ page: "profile"[^\n]*lib: libOn/);
  assert.doesNotMatch(src("../pages/account-ui.js"), /lib:/);
});

test("the pairing line names the library with the new default (built from the parcel's source)", async () => {
  I.setLang("en");
  const G = memStore();
  await orbit.newUserLibrary(G);
  const ctx = { G, storeOf: () => memStore(), game: "mtg", games: ["mtg"] };
  assert.equal(await SH.pairLine(ctx, "Sam", true), "You share with Sam: your name, your card back and your library (cards, counts).");
  await G.put("settings", { id: "share_library", v: false });
  assert.equal(await SH.pairLine(ctx, "Sam", true), "You share with Sam: your name and your card back.");
  I.setLang("de");
});
