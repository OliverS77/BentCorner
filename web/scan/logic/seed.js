// The one identity of this browser (mailbox AND vault, like the desktop): store("*") settings "sync_seed". Made exactly
// once – library found (07.11.2026) that the Orbit card (myCode) and the first poll (register) both found no seed, both
// made one and the shown ID wasn't the registered one; the vault's opt-in could split the same way. So every caller goes
// through ensureSeed(): one creation per store in this tab (a shared promise), and across tabs the Web Locks API
// (navigator.locks, same origin) around "read again – only write if still empty".
import { newSeed } from "./identity.js";

export const SEED = "sync_seed";
const making = new Map();   // store name (or the store itself) -> the running creation

const read = async G => (await G.get("settings", SEED).catch(() => null))?.v || null;

async function create(G, fresh) {
  const again = await read(G);   // another caller (or tab) was first
  if (again) return again;
  const s = fresh || await newSeed();
  await G.put("settings", { id: SEED, v: s });
  return s;
}

// -> the stored seed; none yet: `fresh` (or a new one) is stored – only if still empty
export async function ensureSeed(G, fresh = null) {
  const have = await read(G);
  if (have) return have;
  const k = G.game ?? G.name ?? G;   // the real store by name (store("*") is a new object each time); a test fake by itself
  if (!making.has(k)) {
    const locks = globalThis.navigator?.locks;
    const run = locks ? locks.request(`bc-${SEED}-${typeof k === "string" ? k : "*"}`, () => create(G, fresh)) : create(G, fresh);
    making.set(k, run.finally(() => making.delete(k)));
  }
  return making.get(k);
}

export const seedOf = read;   // null if none yet (never makes one)
