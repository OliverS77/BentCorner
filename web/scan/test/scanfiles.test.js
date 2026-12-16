// The helper mode / lab with Pokémon and Yu-Gi-Oh! (0.26, ports' find): logic/scanfiles.js picks the game's files from
// /dl/web, the shared ones from the page; Scanner.init({quiet}) – a failed start clears nothing and never reloads.
import { test } from "node:test";
import assert from "node:assert/strict";
import { pick } from "../logic/scanfiles.js";
import * as R from "../recog/scanner.js";

const AT = "https://bentcorner.app/testapp/lab.html?helfer";
const PAGE = { files: {   // the dist's files.json: Magic under the plain names
  index: { path: "data/index.bd57.bin", size: 4 }, meta: { path: "data/meta.1.json.gz" }, scale: { path: "data/scale.1.bin" },
  model: { path: "models/model.3afd.onnx", size: 9 }, ort: { path: "vendor/ort.1.mjs" }, "ort-wasm": { path: "vendor/ort.1.wasm" },
  "ort-wasm-mjs": { path: "vendor/ort-wasm.1.mjs" }, ocr: { path: "models/ocr.1.onnx" }, "ocr-chars": { path: "models/ocr-chars.1.json" },
} };
const WEB = { img: { pokemon: "/dl/tcgdex/{img}/low.jpg" }, files: {
  "common/model": { path: "common/model.00003afd.onnx", gz: true }, "common/ort": { path: "common/ort.00000002.mjs" },
  "mtg/index": { path: "mtg/index.0000bd57.bin" }, "mtg/meta": { path: "mtg/meta.00000001.json" },
  "pokemon/index": { path: "pokemon/index.00009af2.bin", size: 7 }, "pokemon/meta": { path: "pokemon/meta.00000002.json" },
  "pokemon/scale": { path: "pokemon/scale.00000002.bin" }, "pokemon/names-de": { path: "pokemon/names-de.00000002.json" },
  "yugioh/meta": { path: "yugioh/meta.00000003.json" },
} };

test("Magic: files.json as before (null) – Pokémon: its files from /dl/web, absolute", () => {
  assert.equal(pick("mtg", WEB, PAGE, AT), null);
  const m = pick("pokemon", WEB, PAGE, AT);
  assert.equal(m.base, "https://bentcorner.app/dl/web/");
  assert.equal(m.files["pokemon/index"].path, "https://bentcorner.app/dl/web/pokemon/index.00009af2.bin");
  assert.equal(m.files["pokemon/index"].size, 7);
  assert.equal(m.files["pokemon/names-de"].path, "https://bentcorner.app/dl/web/pokemon/names-de.00000002.json");
  assert.ok(!Object.keys(m.files).some(k => k.startsWith("mtg/") || k.startsWith("yugioh/")));   // only this game
  assert.deepEqual(m.img, WEB.img);
});

test("Magic (21.11.): /dl/web's data when it has meta + index + scale – the shared files stay the page's", () => {
  const web = { files: { ...WEB.files, "mtg/scale": { path: "mtg/scale.736d3aed.bin", size: 835 },
    "mtg/names-de": { path: "mtg/names-de.285d74f7.json", size: 5 }, "mtg/cards": { path: "mtg/cards.dc7048ea.json" } } };
  const m = pick("mtg", web, PAGE, AT);
  assert.equal(m.files["mtg/index"].path, "https://bentcorner.app/dl/web/mtg/index.0000bd57.bin");
  assert.equal(m.files["mtg/scale"].path, "https://bentcorner.app/dl/web/mtg/scale.736d3aed.bin");
  assert.equal(m.files["mtg/names-de"].path, "https://bentcorner.app/dl/web/mtg/names-de.285d74f7.json");
  assert.equal(m.files["common/model"].path, "https://bentcorner.app/testapp/models/model.3afd.onnx");
  assert.ok(!Object.keys(m.files).some(k => k.startsWith("pokemon/")));
  // one of the three missing or not a data file: the page's own as before
  for (const drop of ["mtg/meta", "mtg/index", "mtg/scale"]) {
    const f = { ...web.files }; delete f[drop];
    assert.equal(pick("mtg", { files: f }, PAGE, AT), null, drop);
  }
  assert.equal(pick("mtg", { files: { ...web.files, "mtg/index": { path: "mtg/index.0000bd57.onnx" } } }, PAGE, AT), null);
  assert.equal(pick("mtg", null, PAGE, AT), null);   // no /dl/web (offline, unsigned): the page's
});

test("the shared files stay the page's own (same build as its code, already cached)", () => {
  const m = pick("pokemon", WEB, PAGE, AT);
  assert.equal(m.files["common/model"].path, "https://bentcorner.app/testapp/models/model.3afd.onnx");
  assert.equal(m.files["common/ort"].path, "https://bentcorner.app/testapp/vendor/ort.1.mjs");
  assert.equal(m.files["common/ocr-chars"].path, "https://bentcorner.app/testapp/models/ocr-chars.1.json");
  // a page without them: never /dl/web's (lead 07.11.: data never replaces code) – SCAN° says "missing"
  const bare = pick("pokemon", WEB, { files: {} }, AT).files;
  assert.ok(!Object.keys(bare).some(k => k.startsWith("common/")), JSON.stringify(Object.keys(bare)));
});

test("the hard line (lead 07.11.): from /dl/web only card data by name and as data files – no code, model, runtime", () => {
  const web = { files: {
    "pokemon/meta": { path: "pokemon/meta.00000002.json" }, "pokemon/index": { path: "pokemon/index.00000002.bin" },
    "pokemon/LICENSES": { path: "pokemon/LICENSES.00000002.txt" }, "pokemon/names-de": { path: "pokemon/names-de.00000002.json.gz" },
    "pokemon/meta-x": { path: "pokemon/meta-x.00000002.json" },                 // not a known name
    "pokemon/cards": { path: "pokemon/cards.00000002.js" },                     // a known name, but code
    "pokemon/details": { path: "pokemon/details.00000002.mjs?x=1.json" },       // the query doesn't count
    "pokemon/scale": { path: "pokemon/scale.00000002.wasm" },
    "pokemon/ort": { path: "pokemon/ort.00000002.mjs" }, "pokemon/model": { path: "pokemon/model.00000002.onnx" },
    "common/ort": { path: "common/ort.00000002.mjs" }, "common/ort-wasm": { path: "common/ort.00000002.wasm" }, "common/ocr": { path: "common/ocr.00000002.onnx" },
  } };
  const m = pick("pokemon", web, PAGE, AT);
  assert.deepEqual(Object.keys(m.files).filter(k => k.startsWith("pokemon/")).sort(),
    ["pokemon/LICENSES", "pokemon/index", "pokemon/meta", "pokemon/names-de"]);
  for (const n of ["ort", "ort-wasm", "ocr", "model"]) assert.match(m.files[`common/${n}`].path, /^https:\/\/bentcorner\.app\/testapp\//, n);
});

test("image patterns only from this site (our mirrors under /dl/…) – an address elsewhere is dropped", () => {
  const web = { ...WEB, img: { pokemon: "/dl/tcgdex/{img}/low.jpg", mtg: "https://evil.example/{id}.jpg", yugioh: "https://bentcorner.app/dl/ygo/{id}.jpg",
                               lorcana: "//evil.example/{id}.jpg", riftbound: "javascript:alert(1)//{id}" } };
  assert.deepEqual(pick("pokemon", web, PAGE, AT).img, { pokemon: "/dl/tcgdex/{img}/low.jpg", yugioh: "https://bentcorner.app/dl/ygo/{id}.jpg" });
});

test("no /dl/web (or the game not in it): null – the scanner's own error, handled quietly", () => {
  assert.equal(pick("pokemon", null, PAGE, AT), null);
  assert.equal(pick("lorcana", WEB, PAGE, AT), null);
  assert.ok(pick("yugioh", WEB, PAGE, AT));
});

// the page's stored things, watched: a reset would unregister the service worker, delete bc-scan-* caches, reload
function watch(stored = {}) {
  const calls = [];
  const def = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  def("location", { href: AT, pathname: "/testapp/lab.html", search: "?helfer",
                    replace: u => calls.push("replace " + u), reload: () => calls.push("reload") });
  def("caches", { keys: async () => { calls.push("caches.keys"); return ["bc-scan-data"]; }, delete: async k => calls.push("delete " + k) });
  const ls = new Map(Object.entries(stored));
  def("localStorage", { getItem: k => ls.get(k) ?? null, setItem: (k, v) => { calls.push("set " + k); ls.set(k, v); },
                        removeItem: k => { if (ls.has(k)) calls.push("remove " + k); ls.delete(k); } });
  Object.defineProperty(globalThis, "navigator", { value: { serviceWorker: { getRegistrations: async () => {
    calls.push("sw"); return [{ unregister: async () => calls.push("unregister") }]; },
    register: async (url, o) => calls.push(`register ${url} ${o.scope}`) } }, configurable: true });
  calls.ls = ls;
  return calls;
}

test("quiet: a failed start only rejects – no cache, no service worker, no reload", async () => {
  const calls = watch();
  await assert.rejects(R.init({ game: "pokemon", quiet: true, manifest: { files: {}, base: AT } }), /no index for pokemon/);
  assert.deepEqual(calls.filter(c => !c.startsWith("set bc-scan-startlog")), []);
});

test("the app (no quiet): a game missing from the files is no defect – a calm error, no reset", async () => {
  const calls = watch();
  const e = await R.init({ game: "yugioh", manifest: { files: {}, base: AT } }).catch(e => e);
  assert.ok(e.missing && /no index for yugioh/.test(e.message));
  assert.deepEqual(calls.filter(c => !c.startsWith("set bc-scan-startlog")), []);
});

// a runtime that is listed but can't be loaded (a real defect)
const RUNTIME = { "common/ort": { path: "vendor/none.mjs" }, "common/ort-wasm": { path: "vendor/none.wasm" },
                  "common/ort-wasm-mjs": { path: "vendor/none-wasm.mjs" }, "common/model": { path: "models/none.onnx" } };

test("the runtime not listed at all: \"missing\" – no reset, nothing fetched (lead 07.11.: data never replaces code)", async () => {
  const calls = watch();
  const files = { "pokemon/index": { path: "i.bin" }, "pokemon/scale": { path: "s.bin" }, "pokemon/meta": { path: "m.json" } };
  const e = await R.init({ game: "pokemon", manifest: { files, base: AT } }).catch(e => e);
  assert.equal(e.missing, true);
  assert.match(e.message, /no ort/);
  await new Promise(r => setTimeout(r, 100));
  assert.ok(!calls.some(c => c.startsWith("replace") || c === "unregister" || c.startsWith("delete")), calls.join());
});

test("(the checks above can see it: a real defect without quiet still resets – the app's self-healing)", async () => {
  const calls = watch();
  const si = globalThis.setInterval;   // init's stall guard: a reset never returns, so it would tick forever
  globalThis.setInterval = () => 0;
  // the runtime listed but it doesn't load: fails at "runtime" (a runtime NOT listed is "missing" since lead 07.11. –
  // never fetched from /dl/web, never a reset)
  const files = { "pokemon/index": { path: "i.bin" }, "pokemon/scale": { path: "s.bin" }, "pokemon/meta": { path: "m.json" }, ...RUNTIME };
  const p = R.init({ game: "pokemon", manifest: { files, base: AT } });
  globalThis.setInterval = si;
  p.catch(() => {});
  for (let i = 0; i < 50 && !calls.some(c => c.startsWith("replace")); i++) await new Promise(r => setTimeout(r, 20));
  assert.ok(calls.includes("unregister") && calls.includes("delete bc-scan-data") && calls.some(c => c.startsWith("replace")), calls.join());
});

// 0.25 switched phones off for Pokémon / Yu-Gi-Oh! (bc-scan-nosw "1", no reason stored): 0.26 heals them once
test("healing: 0.25's mark (no reason) goes on a good start, the service worker is registered again", () => {
  const calls = watch({ "bc-scan-nosw": "1" });
  assert.equal(R.healNosw(), true);
  assert.equal(calls.ls.get("bc-scan-nosw"), undefined);
  assert.match(calls.ls.get("bc-scan-swoff-why"), /^healed /);
  assert.ok(calls.some(c => /^register \S+\/sw\.js \S+\/$/.test(c)), calls.join());
  assert.equal(R.healNosw(), false);   // once: nothing left to do
});

test("healing: a mark with its reason (a real defect, from 0.26 on) stays", () => {
  const calls = watch({ "bc-scan-nosw": "1", "bc-scan-swoff-why": "error at model" });
  assert.equal(R.healNosw(), false);
  assert.equal(calls.ls.get("bc-scan-nosw"), "1");
  assert.ok(!calls.some(c => c.startsWith("register")));
  watch();
  assert.equal(R.healNosw(), false);   // no mark: nothing
});

test("a real defect after the reset: the mark now stores its reason (so it is never healed away)", async () => {
  const calls = watch({ "bc-scan-reset": "1" });   // the reset was done: next comes the mark
  const si = globalThis.setInterval;
  globalThis.setInterval = () => 0;
  R.init({ game: "pokemon", manifest: { files: { "pokemon/index": { path: "i" }, "pokemon/scale": { path: "s" }, "pokemon/meta": { path: "m" }, ...RUNTIME }, base: AT } }).catch(() => {});
  globalThis.setInterval = si;
  for (let i = 0; i < 50 && !calls.includes("reload"); i++) await new Promise(r => setTimeout(r, 20));
  assert.equal(calls.ls.get("bc-scan-nosw"), "1");
  assert.match(calls.ls.get("bc-scan-swoff-why"), /runtime/);
});
