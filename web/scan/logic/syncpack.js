// Sync W2: the vault packages – 1:1 performance's collection/syncops.py pack/unpack/add_packages/check_add/
// snap_package/load_snap (desk-syncpack 80b905e8, docs/web/sync-vectors.json "vault"). Format (SYNC-PLAN §3):
//   bytes = zlib(UTF-8 of canonical(obj)), then pairing.vaultSealBytes
//   add   {"v": 1, "t": "add", "dev", "ops": [own ops, ascending h], "top": {dev: h}, "sum": {kind: sha256}} – top and
//         sum only in the LAST part of a split add (earlier parts have none)
//   snap  {"v": 1, "t": "snap", "dev", "kinds", "top", "sum": {every kind}[, "takeover": {dev, at}]} = State.toSnap()
//         of a compacted and purged copy (an entry not there: no fields, a counter only net)
// zlib: (De)CompressionStream("deflate") – the bytes may differ from Python's, both read each other (the vectors
// check unpack, never pack bytes). No DOM, no network.
import { State, canonical, cmpH } from "./syncops.js";

export const PACK_V = 1;
export const ADD_MAX = 1_000_000;        // bytes of one packed add (before sealing); more ops -> several adds in a row
export const UNPACK_MAX = 64_000_000;    // unpacked bytes at most (a broken or hostile package never fills the memory)

export class PackError extends Error {
  // newer: a newer format – "please update" (SYNC-PLAN "Format-Versionen"), never applied; else: damaged
  constructor(msg, newer = false) { super(msg); this.newer = newer; }
}

async function through(bytes, stream) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

export async function pack(obj) {
  return through(new TextEncoder().encode(canonical(obj)), new CompressionStream("deflate"));
}

export async function unpack(data) {
  let raw;
  try {
    const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
    const chunks = [];
    let n = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.length;
      if (n > UNPACK_MAX) { reader.cancel().catch(() => {}); throw new PackError("package too big or cut off"); }
      chunks.push(value);
    }
    raw = new Uint8Array(n);
    let i = 0;
    for (const c of chunks) { raw.set(c, i); i += c.length; }
  } catch (e) {
    if (e instanceof PackError) throw e;
    throw new PackError(`not a package: ${e?.message || e}`);
  }
  let obj;
  try { obj = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw)); }
  catch (e) { throw new PackError(`not a package: ${e.message}`); }
  if (!obj || typeof obj !== "object" || Array.isArray(obj) || obj.v !== PACK_V)
    throw new PackError(`package version ${obj && typeof obj === "object" ? obj.v : "?"}`, true);
  if (obj.t !== "add" && obj.t !== "snap") throw new PackError(`package type ${obj.t}`, true);
  return obj;
}

const sumsOf = async (state, kinds) => {
  const out = {};
  for (const k of kinds) out[k] = await state.sum(k);
  return out;
};

// this device's new ops -> the add packages (packed bytes, in order; one put each). state: this device's State with
// these ops already applied. Several parts only when one would be bigger than limit (halved, order kept).
export async function addPackages(dev, ops, state, limit = ADD_MAX) {
  ops = [...ops].sort((a, b) => cmpH(a.h, b.h));
  for (const o of ops) {
    if (o.h[2] !== dev) throw new Error(`not an own op: ${o.o}`);
    if (!state.ids.has(o.o)) throw new Error(`op not applied yet: ${o.o}`);
  }
  const top = Object.fromEntries(Object.entries(state.top).map(([d, h]) => [d, [...h]]));
  const last = { top, sum: await sumsOf(state, [...new Set(ops.map(o => o.c))].sort()) };
  const build = (part, isLast) => {
    const obj = { v: PACK_V, t: "add", dev, ops: part };
    return pack(isLast ? { ...obj, ...last } : obj);
  };
  const out = [], todo = [ops];
  while (todo.length) {
    const part = todo.shift();
    const data = await build(part, !todo.length);
    if (data.length > limit && part.length > 1) {
      const m = Math.floor(part.length / 2);
      todo.unshift(part.slice(0, m), part.slice(m));
      continue;
    }
    out.push(data);
  }
  return out;
}

// after applying an add (and everything before it): true – the same as the sender, false – the same ops but another
// result (heal, SYNC-PLAN §3.4), null – not comparable (an earlier part, or this device has seen other ops)
export async function checkAdd(state, pkg) {
  if (!("top" in pkg)) return null;
  const a = state.top, b = pkg.top || {};
  const ka = Object.keys(a).sort(), kb = Object.keys(b).sort();
  if (ka.length !== kb.length || ka.some((d, i) => d !== kb[i] || cmpH(a[d], b[d]) !== 0)) return null;
  for (const [k, s] of Object.entries(pkg.sum || {})) if ((await state.sum(k)) !== s) return false;
  return true;
}

// the whole state as one snap (a copy, compacted: tombstones older than TOMB_DAYS go; purged: no values of entries
// that are not there). takeover: {dev, at} when this snap is „keep this device's data“ – otherwise the state's last
// takeover goes on (SYNC-LOGS §4: every later snap carries it).
export async function snapPackage(dev, state, nowMs, takeover = null) {
  const st = State.fromSnap(JSON.parse(JSON.stringify(state.toSnap())));
  st.compact(nowMs);
  st.purge();
  if (takeover) {
    st.takeover = { dev: String(takeover.dev), at: Math.trunc(Number(takeover.at)) };
    if (takeover.device === "pc" || takeover.device === "phone") st.takeover.device = takeover.device;   // the text names it
  }
  const snap = st.toSnap();
  const obj = { v: PACK_V, t: "snap", dev, kinds: snap.kinds, top: snap.top, sum: await sumsOf(st, Object.keys(st.kinds).sort()) };
  if (st.takeover) obj.takeover = st.takeover;
  return pack(obj);
}

// a snap package -> its State; PackError if a checksum does not match (then it is not taken)
export async function loadSnap(pkg) {
  const st = State.fromSnap(pkg);
  const bad = [];
  for (const [k, s] of Object.entries(pkg.sum || {})) if ((await st.sum(k)) !== s) bad.push(k);
  if (bad.length) throw new PackError(`snap checksum differs: ${JSON.stringify(bad)}`);
  return st;
}
