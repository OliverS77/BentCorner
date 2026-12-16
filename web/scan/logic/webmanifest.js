// /dl/web is trusted only through the WEB key (review A14, lead 10.11.): manifest.json.sig = Ed25519 over PREFIX + the
// manifest's bytes, signed only on Oliver's PC (tools/publish_web.py, ~/.bentcorner-web – never on the server, never the
// release key, never the VPS data key). Whoever takes over the server can't change card data or SCAN°'s files for the
// web: a manifest without a valid signature isn't used, a file whose bytes don't match the manifest's sha256 isn't
// either. New card sets may also come signed by the VPS's DATA key (below) – only card data, only when the web-signed
// manifest allows that key. Only PUBLIC keys are here (the web key checked byte for byte against publish_web.py,
// test/webmanifest.test.js; the data keys come from the web-signed manifest itself).
//   verifyManifest(raw, sigText)   -> true | false (raw: the manifest's bytes as fetched)
//   readManifest(fetchFn?)         -> the manifest object or null (missing, unsigned, wrong signature, not JSON)
//   readAll(fetchFn?)              -> readManifest + a valid data manifest's newer card data (what the app uses)
//   sha256Hex(bytes)               -> hex
//   checkBytes(bytes, entry)       -> true when the entry has no sha256 (the page's own files.json) or it matches
export const WEB_PUBLIC_KEY = "55+yNkoKQhX1TxCEEXrJxIctOtOMhgHIVY505yBmNC8=";   // publish_web.WEB_PUBLIC_KEY (2026-10-28)
export const PREFIX = "bentcorner-web-manifest-v1\n";                          // publish_web.SIGN_PREFIX

const unb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
// the browser's own Ed25519 (WebCrypto – no libsodium at every start); an older browser without it: libsodium, loaded
// only then (logic/sodium.js – the same build the sync uses)
async function ed25519(sig, msg, pk) {
  if (!globalThis.crypto?.subtle) return (await (await import("./sodium.js")).lib()).crypto_sign_verify_detached(sig, msg, pk);   // http (LAN test)
  try {
    const key = await crypto.subtle.importKey("raw", pk, { name: "Ed25519" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "Ed25519" }, key, sig, msg);
  } catch (e) {
    if (e?.name !== "NotSupportedError" && !/Ed25519|algorithm/i.test(String(e?.message))) throw e;
    const s = await (await import("./sodium.js")).lib();
    return s.crypto_sign_verify_detached(sig, msg, pk);
  }
}

export async function verifyManifest(raw, sigText) {
  try {
    const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
    const pre = new TextEncoder().encode(PREFIX), msg = new Uint8Array(pre.length + bytes.length);
    msg.set(pre); msg.set(bytes, pre.length);
    const sig = unb64(String(sigText || "").trim());
    return sig.length === 64 && (await ed25519(sig, msg, unb64(WEB_PUBLIC_KEY))) === true;
  } catch (e) { return false; }
}
// tests: both ways give the same answer
export const _sodiumVerify = async (sig, msg, pk) => (await (await import("./sodium.js")).lib()).crypto_sign_verify_detached(sig, msg, pk);

const get = (u, f) => f(u, { cache: "no-cache", credentials: "same-origin" });
export async function readManifest(fetchFn = globalThis.fetch?.bind(globalThis), base = "/dl/web/") {
  try {
    const [m, s] = await Promise.all([get(base + "manifest.json", fetchFn), get(base + "manifest.json.sig", fetchFn)]);
    if (!m.ok || !s.ok) return null;
    const raw = new Uint8Array(await m.arrayBuffer());
    if (!(await verifyManifest(raw, await s.text()))) { console.warn("/dl/web/manifest.json: signature not valid – not used"); return null; }
    return JSON.parse(new TextDecoder().decode(raw));
  } catch (e) { return null; }
}

// ---------- new card sets without Oliver's PC: the VPS data key (Oliver 07.11., lead/Gordon 10.11.; PC = cards/datakeys.py) ----------
// /dl/web/data.json + data.json.sig – the carddata job's own manifest, signed by a DATA key over DATA_PREFIX + its bytes:
//   {"v": 1, "key_id", "seq", "t", "files": {"<game>/<name>": {path, size, raw, sha256, gz}}}
// Which data keys count says only the WEB-signed manifest: "data_keys": [{"id", "pk", "until": "YYYY-MM-DD"}] – no field,
// an unknown id or a passed until: none (revoked = a new web-signed manifest without it). Only key_id, seq, t and files
// are ever read from a data manifest. A data key may deliver only DATA_NAMES of DATA_GAMES – card data and SCAN°'s
// fingerprints, never Lorcana / common / code – each within its size limit, its path in the server's shape.
// seq per key_id only grows (at most MAX_SEQ_JUMP at once), t at most a day ahead; a game's data entries count only
// when t is newer than the web-signed manifest's "built" – a fresh release always wins.
export const DATA_PREFIX = "bc-carddata-web-v1\n";   // its own (lead 10.11.): never valid as the PC's packs-data (bc-carddata-v1)
export const DATA_GAMES = ["mtg", "pokemon", "yugioh"];
const MB = 1 << 20;
export const DATA_NAMES = { cards: 80 * MB, details: 80 * MB, meta: 80 * MB, index: 150 * MB, scale: 64 * 1024, LICENSES: MB,
  "index-add": 16 * MB, "meta-add": 10 * MB,   // FP-ADD (docs/FP-ADD-FORMAT.md, lead-OK 14.11.): only the new rows
  ...Object.fromEntries(["de", "es", "fr", "it", "ja", "pt"].map(l => [`names-${l}`, 10 * MB])) };
const DATA_EXT = { index: "bin", "index-add": "bin", scale: "bin", LICENSES: "txt" };   // the rest: json
export const MAX_SEQ_JUMP = 10000, FUTURE_S = 86400;
const SEQ_KEY = "bc-web-dataseq";

// the data keys the web-signed manifest allows today -> {id: pk}
export function dataKeys(web, now = Date.now() / 1000) {
  const out = {}, today = new Date(now * 1000).toISOString().slice(0, 10);
  for (const k of Array.isArray(web?.data_keys) ? web.data_keys : []) {
    if (!k || typeof k.id !== "string" || typeof k.pk !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(String(k.until))) continue;
    if (today <= k.until) out[k.id] = k.pk;
  }
  return out;
}

const seqSeen = {
  get() { try { return JSON.parse(globalThis.localStorage?.getItem(SEQ_KEY) || "{}") || {}; } catch (e) { return {}; } },
  put(v) { try { globalThis.localStorage?.setItem(SEQ_KEY, JSON.stringify(v)); } catch (e) { /* private mode */ } },
};

function fileOk(k, e) {
  const [game, name, more] = String(k).split("/");
  if (more !== undefined || !DATA_GAMES.includes(game) || !Object.hasOwn(DATA_NAMES, name) || !e || typeof e !== "object") return false;
  const p = e.path, ext = DATA_EXT[name] || "json";
  if (typeof p !== "string" || p.includes("..") || !new RegExp(`^${game}/${name}\\.[0-9a-f]{8}\\.${ext}$`).test(p)) return false;
  if (!/^[0-9a-f]{64}$/.test(String(e.sha256)) || !p.includes(`.${e.sha256.slice(0, 8)}.`)) return false;
  for (const n of [e.size, e.raw ?? e.size]) if (!Number.isInteger(n) || n < 0 || n > DATA_NAMES[name]) return false;
  return true;
}

// data.json's bytes + signature -> {key_id, seq, t, files} or throws {kind: "data", why}; remembers the seq
export async function verifyData(raw, sigText, web, { now = Date.now() / 1000, seen = seqSeen } = {}) {
  const no = why => { throw Object.assign(new Error("data manifest: " + why), { kind: "data", why }); };
  const allowed = dataKeys(web, now);
  if (!Object.keys(allowed).length) no("no data key allowed");
  const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
  let m;
  try { m = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); } catch (e) { no("unreadable"); }
  if (!m || typeof m !== "object" || Array.isArray(m)) no("unreadable");
  const kid = m.key_id, pk = typeof kid === "string" && Object.hasOwn(allowed, kid) ? allowed[kid] : null;
  if (!pk) no("unknown or revoked data key");
  const pre = new TextEncoder().encode(DATA_PREFIX), msg = new Uint8Array(pre.length + bytes.length);
  msg.set(pre); msg.set(bytes, pre.length);
  let sig;
  try { sig = unb64(String(sigText || "").trim()); } catch (e) { no("signature"); }
  if (sig.length !== 64 || !(await ed25519(sig, msg, unb64(pk)).catch(() => false))) no("signature");
  const { seq, t, files } = m;
  if (!Number.isInteger(seq) || seq < 0 || typeof t !== "number" || !Number.isFinite(t)) no("seq/t");
  if (t > now + FUTURE_S) no("t in the future");
  const s = seen.get(), last = Number.isInteger(s[kid]) ? s[kid] : 0;
  if (seq < last) no("older seq");
  if (seq > last + MAX_SEQ_JUMP) no("seq jump");
  if (!files || typeof files !== "object" || Array.isArray(files)) no("files");
  for (const [k, e] of Object.entries(files)) if (!fileOk(k, e)) no("file not allowed: " + String(k).slice(0, 40));
  if (seq !== last || !Object.hasOwn(s, kid)) seen.put({ ...s, [kid]: seq });
  return { key_id: kid, seq, t, files };
}

// the web-signed manifest with a game's data entries replaced by the data manifest's – only when newer than its "built"
export function mergeData(web, data) {
  if (!web || !data) return web;
  const built = Date.parse(web.built || "") / 1000 || Infinity;   // no date: the web-signed one always wins
  if (!(data.t > built)) return web;
  const files = { ...(web.files || {}) };
  for (const game of new Set(Object.keys(data.files).map(k => k.split("/")[0]))) {
    for (const k of Object.keys(files)) if (k.startsWith(game + "/") && Object.hasOwn(DATA_NAMES, k.slice(game.length + 1))) delete files[k];
    for (const [k, e] of Object.entries(data.files)) if (k.startsWith(game + "/")) files[k] = { ...e };
  }
  return { ...web, files };
}

// the manifest the app uses: the web-signed one, plus a valid data manifest's newer card data
export async function readAll(fetchFn = globalThis.fetch?.bind(globalThis), base = "/dl/web/", opts = {}) {
  const web = "web" in opts ? opts.web : await readManifest(fetchFn, base);   // opts.web: tests (already checked)
  if (!web || !Object.keys(dataKeys(web, opts.now)).length) return web;
  try {
    const [m, s] = await Promise.all([get(base + "data.json", fetchFn), get(base + "data.json.sig", fetchFn)]);
    if (!m.ok || !s.ok) return web;
    return mergeData(web, await verifyData(new Uint8Array(await m.arrayBuffer()), await s.text(), web, opts));
  } catch (e) {
    if (e?.kind === "data") console.warn(e.message, "– the web-signed card data stays");
    return web;
  }
}

export async function sha256Hex(bytes) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(d, b => b.toString(16).padStart(2, "0")).join("");
}
// over http in the LAN (no crypto.subtle – web_local --lan) nothing is checked, said once; on https it is always there
let noCheckSaid = false;
export async function checkBytes(bytes, entry) {
  if (!entry?.sha256) return true;
  if (!globalThis.crypto?.subtle) {
    if (!noCheckSaid) { noCheckSaid = true; console.warn("/dl/web: no file check (not a secure context)"); }
    return true;
  }
  return (await sha256Hex(bytes)) === String(entry.sha256).toLowerCase();
}

// a card file's JSON (gamedata.fetchJson): gzip_static gives the plain bytes, a file still gzipped (no Content-Encoding)
// is unpacked here; the bytes must match the entry's sha256 – /dl/web's is over the unpacked bytes, files.json's over
// the file as it lies (so: as they came, else unpacked); a mismatch is an error like a 404, nothing of it is used
export async function readJson(res, entry = null) {
  const buf = new Uint8Array(await res.arrayBuffer());
  let ok = await checkBytes(buf, entry), out = buf;
  if (buf[0] === 0x1f && buf[1] === 0x8b && "DecompressionStream" in globalThis) {
    out = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    ok ||= await checkBytes(out, entry);
  }
  if (!ok) throw new Error(`${entry?.path}: file check failed`);
  return JSON.parse(new TextDecoder().decode(out));
}
