// D „account key goes along“ (Oliver/legal 09.12.2026; PC = web: performance desk-key-logic, labs/_performance/ein-code
// PLAN.md „Abgleich-Format“). The account key travels in the sync only sealed for each enrolled device: sync kind
// "*/codeshared", one entry {t, by, for: {dev_id: sealed}} written whole. sealed = crypto_box_seal for that device's
// box key (devkeys – its own small database, never in a backup file, never in the vault) of {"k": key, "t": t}. A backup
// file or the vault alone therefore opens nothing. The server keeps only the check value (legal c).
//
//   beforeSend({io, state, G, net, seed})   in each exchange (syncrunner, after the device list): take a newer entry
//                                           meant for this device, then write ours when it is missing, older, or misses
//                                           a device of the vault's device list -> "took" | "wrote" | null
//   renewedNote({G}) / renewedSeen({G})     legal f: „New account key from {name} – the old one no longer works.“ until OK
//
// Taken only when: an entry for this device's dev_id · it opens · the inner t = the entry's t · t = the box's guard.t
// (learnt last, sync_guard.gt) · t newer than this device's own (sync_code_t). Without an entry but a newer guard.t the
// old way stays (account.staleCheck: „Your new key is on …“, V3 – a 0.9.13 set a key of the old kind).
import { op } from "./syncops.js";
import { isGenerated, normRescue } from "./rescue.js";

export const KIND = "*/codeshared";
export const SENT = "sync_code_shared_sent";   // {t, devs, at}: when this device last asked the box's list for this key and set
export const RENEWED = "sync_key_renewed_by";  // {by, t}: legal f – another device made a new key; until „OK“

const val = async (G, id) => (await G.get("settings", id).catch(() => null))?.v;
export const entry = state => (state.present(KIND, "me") ? state.value(KIND, "me") : null);

// the vault's own device list (*/devices): the registry ids (rid) of the devices that synced here – legal 09.12. (4):
// sealed only for these, never for a device the box lists but the vault doesn't know
export const vaultDevices = state => [...new Set(Object.values(state.view("*/devices") || {}).map(e => e?.rid).filter(Boolean).map(String))].sort();

export const RETRY_MS = 30 * 60_000;
export async function beforeSend({ io, state, G, net, seed, now = () => Date.now() }) {
  const A = await import("./account.js"), DK = await import("./devkeys.js");
  let me;
  try { me = (await DK.mine())?.dev_id; } catch (e) { return null; }
  if (!me || !(await DK.registered({ net, seed }).catch(() => false))) return null;
  const g = (await val(G, "sync_guard")) || {}, gt = Number(g.gt) || 0;
  const e = entry(state);
  // 1. take: a newer key for this device
  if (e && e.for && e.for[me] && Number(e.t) === gt && gt > 0 && Number(e.t) > (Number(await val(G, A.CODE_T)) || 0)) {
    const got = await DK.openFor(e.for[me]);
    let k = null;
    try { k = got && Number(got.t) === Number(e.t) && typeof got.k === "string" && isGenerated(got.k) ? normRescue(got.k) : null; } catch (x) { k = null; }
    if (k) {
      const had = !!(await val(G, A.CODE)) || !!(await val(G, A.STALE));   // V2 only when an older key was here before
      await A.keepShared(G, k, Number(e.t));
      if (e.by && e.by !== me && had) await G.put("settings", { id: RENEWED, v: { by: e.by, t: Number(e.t) } });
      if (typeof dispatchEvent === "function") dispatchEvent(new Event("bc-backup"));
      return "took";
    }
  }
  // 2. write: our key is the box's current one, nothing pending or stale here
  const key = await val(G, A.CODE), myT = Number(await val(G, A.CODE_T)) || 0;
  if (!key || !(gt > 0) || myT < gt || (await val(G, A.STALE)) || (await val(G, "sync_rescue_pending"))) return null;
  const devs = vaultDevices(state);
  if (!devs.includes(me)) devs.push(me);
  if (e && Number(e.t) === gt && devs.every(d => e.for && e.for[d])) return null;   // up to date for every device
  // the box's list is asked once per key and device set – again after RETRY_MS while a device of the vault's list is
  // still missing in the entry (after a key change a device is in the vault's list before it is in the box's, or the
  // other way round; a removed one stays in the vault's list for good)
  const sent = await val(G, SENT), set = devs.sort().join(",");
  if (sent && Number(sent.t) === gt && sent.devs === set && now() - (Number(sent.at) || 0) < RETRY_MS) return null;
  let rows, rv = null;
  try { const l = await DK.listing({ net, seed }); rows = l?.list || []; rv = l?.reg_version ?? null; } catch (x) { return null; }   // offline: the next run
  const sealed = {};
  for (const r of rows) {
    if (r?.dev_id && r.box_pk && devs.includes(String(r.dev_id))) sealed[String(r.dev_id)] = await DK.sealFor(r.box_pk, { k: normRescue(key), t: gt });
  }
  await G.put("settings", { id: SENT, v: { t: gt, devs: set, at: now(), rv } });
  if (!sealed[me]) return null;   // this device isn't in the box's list (yet): next time
  if (e && Number(e.t) === gt && Object.keys(sealed).every(d => e.for && e.for[d])) return null;   // nobody new to seal for
  let made = [];
  await io.ops(clock => (made = [op(clock, KIND, "me", { s: { t: gt, by: me, for: sealed }, create: true })]));
  for (const o of made) state.apply(o);
  return "wrote";
}

// the poll's reg_version (box /v1/poll): the box's device list changed since this device last asked it – the marker goes,
// the next exchange seals at once for a device that is new there (PC = web: performance desk-aside-cs b67d578b)
export async function regSeen(G, rv) {
  const s = await val(G, SENT);
  if (s && s.rv != null && rv != null && Number(rv) !== Number(s.rv)) { await G.del("settings", SENT).catch(() => {}); return true; }
  return false;
}

export async function renewedNote({ G }) { return (await val(G, RENEWED)) || null; }
export async function renewedSeen({ G }) {
  await G.del("settings", RENEWED).catch(() => {});
  if (typeof dispatchEvent === "function") dispatchEvent(new Event("bc-backup"));
}
