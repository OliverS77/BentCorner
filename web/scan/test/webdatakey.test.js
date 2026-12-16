// A14 with the data key (Oliver 07.11., lead/Gordon 10.11.; the PC's cards/datakeys.py for the web): new card sets
// signed by the VPS's data key in /dl/web/data.json – allowed only by the web-signed manifest's data_keys, only card
// data and fingerprints of mtg/pokemon/yugioh, seq growing, t not ahead, newer than the web-signed "built".
// A throwaway key made at every run (only its public part ever leaves node's memory) – nothing from the server.
import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign, verify, createHash } from "node:crypto";
import * as M from "../logic/webmanifest.js";
import { missing } from "./skipprivate.js";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const PK = Buffer.from(publicKey.export({ format: "jwk" }).x, "base64url").toString("base64");
const other = generateKeyPairSync("ed25519");
const NOW = Date.parse("2026-11-10T12:00:00Z") / 1000;
const web = (keys = [{ id: "test-1", pk: PK, until: "2026-12-31" }]) => ({
  format: 1, built: "2026-11-07T19:24:39+00:00", data_keys: keys,
  files: { "mtg/cards": { path: "mtg/cards.4ee658af.json", sha256: "4ee658af" + "0".repeat(56) },
           "mtg/index": { path: "mtg/index.3d42bb55.bin" }, "pokemon/cards": { path: "pokemon/cards.23a8c4a6.json" },
           "common/model": { path: "common/model.3afdc8bc.onnx" } },
});
const sha = s => createHash("sha256").update(s).digest("hex");
const entry = (game, name, ext = "json", content = game + name) => {
  const h = sha(content);
  return { path: `${game}/${name}.${h.slice(0, 8)}.${ext}`, size: 10, raw: 20, sha256: h, gz: true };
};
const good = (o = {}) => ({ v: 1, key_id: "test-1", seq: 5, t: NOW - 60,
  files: { "mtg/cards": entry("mtg", "cards"), "mtg/index": entry("mtg", "index", "bin"), "mtg/names-de": entry("mtg", "names-de") }, ...o });
const bytes = m => new TextEncoder().encode(JSON.stringify(m));
const sigOf = (b, prefix = M.DATA_PREFIX, key = privateKey) => sign(null, Buffer.concat([Buffer.from(prefix), Buffer.from(b)]), key).toString("base64");
const mem = (v = {}) => { let s = { ...v }; return { get: () => s, put: x => { s = x; }, now: () => s }; };
const check = (m, o = {}) => { const b = bytes(m); return M.verifyData(b, o.sig ?? sigOf(b), o.web ?? web(), { now: NOW, seen: o.seen ?? mem() }); };
const rejects = (p, why) => assert.rejects(p, e => e.kind === "data" && (why === undefined || e.why.startsWith(why)), why);

test("the web prefix is its own: never the PC's packs-data prefix (lead 10.11.)", () => {
  assert.equal(M.DATA_PREFIX, "bc-carddata-web-v1\n");
  assert.notEqual(M.DATA_PREFIX, "bc-carddata-v1\n");   // cards/datakeys.py PREFIX
});

test("dataKeys: only from the web-signed manifest's field, until today included", () => {
  assert.deepEqual(M.dataKeys({}, NOW), {});
  assert.deepEqual(M.dataKeys(web([{ id: "test-1", pk: PK, until: "2026-11-09" }]), NOW), {}, "passed");
  assert.deepEqual(M.dataKeys(web([{ id: "test-1", pk: PK, until: "2026-11-10" }]), NOW), { "test-1": PK }, "today counts");
  assert.deepEqual(M.dataKeys(web([{ id: 7, pk: PK, until: "2026-12-31" }, { id: "x", until: "2026-12-31" }, null]), NOW), {});
});

test("a valid data manifest: only key_id/seq/t/files come out; the seq is remembered", async () => {
  const seen = mem();
  const r = await check(good({ games_off: { mtg: true }, data_keys: [{ id: "evil" }], note: "x" }), { seen });
  assert.deepEqual(Object.keys(r).sort(), ["files", "key_id", "seq", "t"]);
  assert.deepEqual(seen.now(), { "test-1": 5 });
});

test("signatures: another key, the PC's prefix, the web key's prefix – refused; a web one never passes as PC's", async () => {
  const b = bytes(good());
  await rejects(check(good(), { sig: sigOf(b, M.DATA_PREFIX, other.privateKey) }), "signature");
  await rejects(check(good(), { sig: sigOf(b, "bc-carddata-v1\n") }), "signature");
  await rejects(check(good(), { sig: sigOf(b, M.PREFIX) }), "signature");
  await rejects(check(good(), { sig: "" }), "signature");
  // the other way round: what the web accepts doesn't verify under the PC's prefix (cards/datakeys.verify_data)
  const webSig = Buffer.from(sigOf(b), "base64");
  assert.equal(verify(null, Buffer.concat([Buffer.from("bc-carddata-v1\n"), Buffer.from(b)]), publicKey, webSig), false);
  assert.equal(verify(null, Buffer.concat([Buffer.from(M.DATA_PREFIX), Buffer.from(b)]), publicKey, webSig), true);
});

test("keys: none allowed, unknown id, passed until -> refused", async () => {
  await rejects(check(good(), { web: web([]) }), "no data key");
  await rejects(check(good(), { web: { ...web(), data_keys: undefined } }), "no data key");
  await rejects(check(good({ key_id: "data-9" })), "unknown");
  await rejects(check(good(), { web: web([{ id: "test-1", pk: PK, until: "2026-11-01" }]) }), "no data key");
});

test("seq and t: older, a jump over 10000, t a day ahead, not numbers -> refused", async () => {
  const seen = mem({ "test-1": 7 });
  await rejects(check(good({ seq: 6 }), { seen }), "older seq");
  await rejects(check(good({ seq: 7 + M.MAX_SEQ_JUMP + 1 }), { seen }), "seq jump");
  assert.equal((await check(good({ seq: 7 }), { seen })).seq, 7, "the same seq again is fine");
  await rejects(check(good({ t: NOW + M.FUTURE_S + 60 })), "t in the future");
  await rejects(check(good({ seq: "5" })), "seq/t");
  await rejects(check(good({ seq: -1 })), "seq/t");
  await rejects(check(good({ seq: 1.5 })), "seq/t");
});

test("files: only card data and fingerprints of mtg/pokemon/yugioh, the right extension, the hash in the name, the size limit", async () => {
  const bad = [
    ["lorcana/cards", entry("lorcana", "cards")], ["riftbound/cards", entry("riftbound", "cards")],
    ["common/model", { ...entry("common", "model", "onnx") }], ["mtg/ort", entry("mtg", "ort", "mjs")],
    ["mtg/cards", { ...entry("mtg", "cards"), path: "mtg/cards.4ee658af.js" }],
    ["mtg/index", entry("mtg", "index", "json")],
    ["mtg/cards", { ...entry("mtg", "cards"), path: "https://evil.example/mtg/cards.4ee658af.json" }],
    ["mtg/cards", { ...entry("mtg", "cards"), path: "mtg/../testapp/cards.4ee658af.json" }],
    ["mtg/cards", { ...entry("mtg", "cards"), sha256: "f".repeat(64) }],
    ["mtg/scale", { ...entry("mtg", "scale", "bin"), raw: 64 * 1024 + 1 }],
    ["mtg/index", { ...entry("mtg", "index", "bin"), size: 151 << 20 }],
    ["mtg/cards", { ...entry("mtg", "cards"), size: "10" }],
    ["mtg/cards/x", entry("mtg", "cards")],
    ["mtg/index-add", entry("mtg", "index-add", "json")],                        // FP-ADD: the rows are .bin
    ["mtg/index-add", { ...entry("mtg", "index-add", "bin"), size: (16 << 20) + 1 }],
    ["mtg/meta-add", { ...entry("mtg", "meta-add"), raw: (10 << 20) + 1 }],
  ];
  for (const [k, e] of bad) await rejects(check(good({ files: { [k]: e } })), "file not allowed");
  await rejects(check(good({ files: [] })), "files");
  assert.ok(await check(good({ files: { "pokemon/scale": entry("pokemon", "scale", "bin"), "yugioh/LICENSES": entry("yugioh", "LICENSES", "txt") } })));
  // FP-ADD (docs/FP-ADD-FORMAT.md): the add-on's two files are card data too
  assert.ok(await check(good({ files: { "yugioh/index-add": entry("yugioh", "index-add", "bin"), "yugioh/meta-add": entry("yugioh", "meta-add") } })));
});

test("mergeData: a newer game replaces that game's card data entries only; an older one changes nothing", async () => {
  const d = await check(good());
  const m = M.mergeData(web(), d);
  assert.equal(m.files["mtg/cards"].path, d.files["mtg/cards"].path);
  assert.equal(m.files["mtg/names-de"].path, d.files["mtg/names-de"].path);
  assert.equal(m.files["pokemon/cards"].path, "pokemon/cards.23a8c4a6.json", "another game untouched");
  assert.equal(m.files["common/model"].path, "common/model.3afdc8bc.onnx", "common never");
  const old = M.mergeData(web(), { ...d, t: Date.parse("2026-11-07T19:00:00Z") / 1000 });
  assert.equal(old.files["mtg/cards"].path, "mtg/cards.4ee658af.json", "older than the web-signed built: the release wins");
  assert.equal(M.mergeData({ ...web(), built: undefined }, d).files["mtg/cards"].path, "mtg/cards.4ee658af.json", "no built: the web-signed wins");
});

test("readAll: without data_keys data.json isn't even fetched; a valid one merges; a bad one leaves the web-signed", async () => {
  const asked = [];
  const serve = (m, sig) => async u => {
    const name = u.split("/").pop(); asked.push(name);
    const body = name === "data.json" ? bytes(m) : name === "data.json.sig" ? sig : null;
    return body === null ? { ok: false } : { ok: true, arrayBuffer: async () => Buffer.from(body), text: async () => String(body) };
  };
  const plain = { ...web(), data_keys: undefined };
  assert.equal(await M.readAll(serve(good(), sigOf(bytes(good()))), "/dl/web/", { web: plain, now: NOW, seen: mem() }), plain);
  assert.deepEqual(asked, [], "no data key allowed: nothing fetched");
  const merged = await M.readAll(serve(good(), sigOf(bytes(good()))), "/dl/web/", { web: web(), now: NOW, seen: mem() });
  assert.equal(merged.files["mtg/cards"].sha256, entry("mtg", "cards").sha256);
  const w = web();
  assert.equal(await M.readAll(serve(good(), sigOf(bytes(good()), "bc-carddata-v1\n")), "/dl/web/", { web: w, now: NOW, seen: mem() }), w);
  assert.equal(await M.readAll(async () => ({ ok: false }), "/dl/web/", { web: w, now: NOW, seen: mem() }), w, "no data.json");
  assert.equal(await M.readAll(async () => { throw new Error("offline"); }, "/dl/web/", { web: w, now: NOW, seen: mem() }), w);
});

const SAMPLE = new URL("../../../docs/web/data-sample/", import.meta.url);   // private (the server job's sample)
test("docs/web/data-sample: the sample data.json for Gordon's job passes exactly as the app checks it",
     { skip: missing(...["data.sample.json", "data.sample.json.sig", "data.sample.pk.txt"].map(f => new URL(f, SAMPLE))) }, async () => {
  const { readFileSync } = await import("node:fs");
  const d = SAMPLE;
  const raw = readFileSync(new URL("data.sample.json", d)), sig = readFileSync(new URL("data.sample.json.sig", d), "utf-8");
  const pk = readFileSync(new URL("data.sample.pk.txt", d), "utf-8").trim();
  const w = { built: "2026-11-07T19:24:39+00:00", data_keys: [{ id: "data-1", pk, until: "2099-12-31" }], files: {} };
  const r = await M.verifyData(new Uint8Array(raw), sig, w, { now: JSON.parse(raw).t + 60, seen: mem() });
  assert.equal(r.key_id, "data-1");
  assert.ok(Object.keys(M.mergeData(w, r).files).includes("pokemon/index"));
});
