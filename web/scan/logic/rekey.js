// „Gerät entfernen“ / „Neuer Code“ = key change (docs/web/PAIRING.md §3, lead/legal 07.11.2026) – the web's counterpart
// of the desktop's net/rekey.py (performance, desk-duties), against Gordon's box (/v1/rekey, box-sync-server export).
//
// It gives this identity a NEW seed – a new address, a new vault key, a new mailbox:
//   "remove"  nobody of the old key follows: the old address answers only 410 {"gone"}; a removed (lost, foreign) device
//             keeps nothing it can read with – the own devices couple again with a new code
// (the old mode "new" – the own devices following through a „fwd“ sealed with the OLD vault key – is gone: everyone with
// the old seed would have followed, a seed thief too; Gordon's A9, performance 08.11., PC = web. Following after „remove
// one device“ is the signed v3 letter per device – devkeys.openFwd)
// Friends: each friend with status ok gets a note – a parcel from the NEW address with sig_old = the OLD key over
// "rekey_friend|old|new|<friend>|t" (relay.js movedNote checks it) – at once, and at the server for those away longer.
// Their app asks before moving (Accept / Decline), never silently.
// With a protect code set (guard), the change needs it: main = {pk, sign(msg) -> sig} from the code (made by the caller,
// never stored); without one the server answers 403 {main_required} and nothing has changed.
//
//   removeOne({G, net, dev, main?, known}) -> {old, new, gone}: the only way an ID moves (B5; the old whole-ID change()
//                                   went as ballast, lead 10.11. – the labs move through labs/web-synctest/move-id.mjs)
//   finish({G, net})               -> friends told now (what fails stays in rekey_pending for the next start)
//   movedAway({G}, data)           -> this device's OWN address moved (410 from the server): "fwd" = follow the new
//                                   seed; "gone" = this identity is dead – a new one, the data stays, identity_gone set
import * as Id from "./identity.js";
import { vaultOpen } from "./pairing.js";
import { RelayError } from "./relay.js";

const SEED = "sync_seed", STATE = "relay";
const getS = async (G, id) => (await G.get("settings", id).catch(() => null))?.v ?? null;
const putS = (G, id, v) => G.put("settings", { id, v });
const sortedJson = obj => "{" + Object.keys(obj).sort().map(k => JSON.stringify(k) + ":" + JSON.stringify(obj[k])).join(",") + "}";

async function registerSeed(net, seed) {
  const code = await Id.address(seed), t = net.t();
  await net.post("/v1/register", { code, sign_pk: await Id.signPk(seed), t, sig: await Id.sign(seed, Id.line("register", code, t)) });
  return code;
}

// B5 signing out (legal 07.11.): this device forgets the identity – the seed and every bit of the old identity's sync
// bookkeeping (like a key change, without a new seed: one is made when it is needed again); the data stays
// „Start a new ID“ (syncaccount.startNewId): a fresh seed, the old ID's bookkeeping gone
export async function newSeed(G) { await takeIdentity(G, await Id.newSeed()); }
export async function dropIdentity(G) {
  await takeIdentity(G, null);
}

// after the change (or following a "fwd"): this device's bookkeeping for the OLD identity goes; the data stays
async function takeIdentity(G, seed, { posted = true } = {}) {
  if (seed) await putS(G, SEED, seed); else await G.del("settings", SEED).catch(() => {});
  const st = (await getS(G, STATE)) || { friends: {} };
  delete st.registered;
  if (posted) delete st.posted;   // the server dropped the old posts – they go up again under the new address
  await putS(G, STATE, st);
  // the vault starts empty under the new key: everything here is seeded again at the next exchange (sync.js)
  for (const d of await G.all("sync_ops").catch(() => [])) await G.del("sync_ops", d.id);
  await G.del("sync_state", "state").catch(() => {});
  // sync_deleted: the old identity's deletion mark – the new identity has its own backup (else a stale line under A6)
  for (const id of ["sync_ver", "sync_rescue_ok", "sync_tombs", "sync_last_snap", "sync_deleted"]) await G.del("settings", id).catch(() => {});
  if ((await getS(G, "sync_on")) === true) await putS(G, "sync_seeded", false);
  for (const d of await G.all("sync_meta").catch(() => [])) if (/^logs_(seeded|backup):/.test(d.id) || d.id.startsWith("logs_shadow:")) await G.del("sync_meta", d.id);
}

// S7 (08.11., PC = web): the ID switch runs under idlock.idSwitch – never while a job of any tab runs
export async function removeOne(a) { return (await import("./idlock.js")).idSwitch(() => removeOneNow(a)); }

// B5 „remove ONE device“ (DEVICE-KEYS §2, box 84c2b58, performance's net/rekey.remove_one): a new seed; each remaining
// device (except this one) gets it sealed for its own box key – the removed device and every device it added (the
// added_by chain) get nothing. gone / fwd / notes go as compact JSON text (the box hashes the strings as they come):
//   line rekey1|old|new|reg_version|sha256(gone)|sha256(fwd)|sha256(notes)|t – signed by the old identity AND this
//   device's key (sig_dev); sig_new over rekey_new|old|new|t; main (the protection code) if one is set.
// 409: the registry changed meanwhile (reg_version) – the caller lists again. -> {old, new, gone}
// review H1-6/A6 + S6 (performance's desk-s6-fwdsig, 08.11.): known = the rids of this ID's own sealed */devices list -
// a device on the server's list that it doesn't know -> nothing sealed, nothing sent (kind "unknown_device"); the letter
// is v3, signed with the OLD identity: fwd3|old|new|dev|t|sha256(new seed as text)
export async function fwdLetter(oldSeed, { seed, code, old, dev, t }) {
  const sig = await Id.sign(oldSeed, Id.line("fwd3", old, code, dev, t, await Id.digest(seed)));
  return { v: 3, seed, code, old, dev, t, sig };
}
async function removeOneNow({ G, net, dev, main = null, known = null }) {
  const DK = await import("./devkeys.js");
  const oldSeed = await getS(G, SEED);
  if (!oldSeed) throw new RelayError("other", "no ID yet – nothing to change");
  const old = await Id.address(oldSeed);
  const reg = await DK.listing({ net, seed: oldSeed });
  const rows = reg?.list || [], me = await DK.mine();
  // dev: one device or several (performance's take_over: the foreign ones at once) – gone = the union of their chains
  const devs = [].concat(dev);
  const gone = [...new Set(devs.flatMap(d => DK.chain(rows, d)))];
  if (!devs.length || !devs.every(d => rows.some(r => r.dev_id === d)) || gone.includes(me.dev_id)) {
    throw new RelayError("other", "not a device to remove here");
  }
  const keep = rows.filter(r => !gone.includes(r.dev_id) && r.dev_id !== me.dev_id);
  if (keep.some(r => !(known instanceof Set) || !known.has(r.dev_id))) {
    throw new RelayError("unknown_device", "a device on the server is not in this ID's own device list");
  }
  const newSeed = await Id.newSeed();
  const neu = await registerSeed(net, newSeed);
  const newPk = await Id.signPk(newSeed), t = net.t();
  const notes = {};
  for (const [code, f] of Object.entries(((await getS(G, STATE)) || {}).friends || {}).sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (f?.status !== "ok" || !f.sign_pk) continue;
    const body = { old, new: neu, new_sign_pk: newPk, t, sig_old: await Id.sign(oldSeed, Id.line("rekey_friend", old, neu, code, t)) };
    notes[code] = await Id.parcelSeal(newSeed, f.sign_pk, { v: 1, kind: "rekey", game: "*", from: neu, to: code, t, body });
  }
  const fwd = {};
  for (const r of keep) fwd[r.dev_id] = await DK.sealFor(r.box_pk, await fwdLetter(oldSeed, { seed: newSeed, code: neu, old, dev: r.dev_id, t }));
  const goneRaw = DK.canon(gone), fwdRaw = DK.canon(fwd), notesRaw = DK.canon(notes), ver = reg?.reg_version ?? 0;
  const msg = Id.line("rekey1", old, neu, ver, await Id.digest(goneRaw), await Id.digest(fwdRaw), await Id.digest(notesRaw), t);
  const req = { mode: "remove_one", code: old, new_code: neu, new_sign_pk: newPk, t, reg_version: ver, gone: goneRaw, fwd: fwdRaw,
                notes: notesRaw, sig_old: await Id.sign(oldSeed, msg), sig_new: await Id.sign(newSeed, Id.line("rekey_new", old, neu, t)),
                dev_id: me.dev_id, sig_dev: await DK.signDev(msg) };
  if (main) req.sig_main = await main.sign(msg);
  await net.post("/v1/rekey", req);   // 409 reg_version · 403 main_required · 429: nothing changed here
  await takeIdentity(G, newSeed);
  await DK.moved(neu);   // the registry moved along (without the removed ones)
  const st = (await getS(G, STATE)) || { friends: {} };
  st.rekey_pending = { old, new: neu, t, mode: "remove_one", friends: notes };
  await putS(G, STATE, st);
  return { old, new: neu, gone };
}

// the notes as parcels to every friend (from the new address); what fails stays for the next start – the server's
// note reaches them anyway when they next send to the old address. -> friends told now
export async function finish({ G, net }) {
  const st = (await getS(G, STATE)) || {};
  const pend = st.rekey_pending;
  if (!pend?.friends) return 0;
  const seed = await getS(G, SEED), from = await Id.address(seed);
  let told = 0;
  const DK = await import("./devkeys.js");
  for (const code of Object.keys(pend.friends).sort()) {
    const data = pend.friends[code], t = net.t();
    try {
      const line = Id.line("send", from, code, await Id.digest(data), t);   // Weg A: + dev_id, sig_dev (the registry moved along)
      await net.post("/v1/send", await DK.attach({ net, seed }, { from, to: code, t, data, sig: await Id.sign(seed, line) }, line));
    } catch (e) {
      if (![403, 404, 410].includes(e?.status)) continue;   // not reachable now: next time
      if (e?.body?.dev_required) continue;   // Weg A strict: this device isn't let in (yet) – keep the note, next start (PC = web)
    }
    told++;
    delete pend.friends[code];
  }
  const st2 = (await getS(G, STATE)) || {};
  if (Object.keys(pend.friends).length) st2.rekey_pending = pend; else delete st2.rekey_pending;
  await putS(G, STATE, st2);
  return told;
}

// the user has seen „removed“ and acts (couples again, turns the backup on, adds friends anew): the new identity may
// speak from now on (relay.register refuses until then)
export async function goneSeen({ G }) {
  const g = (await G.get("settings", "identity_gone").catch(() => null))?.v;
  if (g && !g.seen) await putS(G, "identity_gone", { ...g, seen: Date.now() });
}

// the server says this device's OWN address moved (410): with "fwd" („Neuer Code“) the new seed sealed for the
// identity's own devices – take it and go on; without („Gerät entfernen“, or a backup of an identity that was
// removed/deleted – legal 07.11.) this identity is dead for good – a NEW one, the data stays, the page says so
// (settings identity_gone {at}). -> "followed" | "gone" | null (nothing to do)
// .144 (Oliver via Gordon 10.12. ~19:40): a plain 410 {gone} – „Delete everything, online too“ on another device (or the
// PC uninstaller's tick) – is the account deleted elsewhere: no silent new ID with the data kept any more, but the same
// as „Delete online“ – emptied without a question, a copy 30 days, the window without a name + OK (account-ui lockState
// reads sync_deleted). „Remove a device“ (410 removed / per_device / by) stays as it is
async function accountGone(G) {
  const old = await getS(G, "sync_deleted");
  if (!old || old.answered) await putS(G, "sync_deleted", { at: Date.now(), by: null, forgot: true });
}
export async function movedAway({ G, net = null, used = null }, data) {
  // review H1-1 (08.11.): judged with the seed the failed request was signed with (used); this device holds another
  // identity already (a second tab followed first, a late request after a move) -> only boot again, nothing dropped
  if ((await import("./idlock.js")).switching()) return null;   // S7: a 410 during this tab's own switch changes nothing
  const now = await getS(G, SEED);
  if (used && now && used !== now) return "followed";
  const old = used || now;
  // B5 „remove one“ (box 84c2b58: 410 {moved, per_device}): this device's OWN envelope from /v1/dev/fwd, opened with its
  // device key – none = this device was removed (A6 without a name: the server knows none). Offline: try again later
  // a plain {gone} (e.g. /v1/register of the old address answers so) while this device was in that address's registry:
  // the same B5 way – its own envelope, or removed (performance 08.11.: not the backup line)
  const DKm = old && net ? await import("./devkeys.js") : null;
  const wasRegistered = !!(DKm && data?.gone && !data?.by && !data?.per_device && await DKm.registered({ net, seed: old }).catch(() => false));
  if ((data?.per_device || wasRegistered) && old && net) {
    const DK = DKm;
    let got;
    try { got = await DK.fetchFwd({ net, oldCode: await Id.address(old), oldSeed: old }); } catch (e) { return null; }
    if (got) {
      await takeIdentity(G, got.seed, { posted: false });
      await DK.moved(got.code);
      return "followed";
    }
    await DK.forget();
    await takeIdentity(G, await Id.newSeed());
    // D (lead 12.11.): only 410 {per_device} means „this device was removed“ (box remove_one keeps the others' envelopes)
    // – the data goes. A plain {gone} at a registered address is the group deleted on another device („Alles löschen,
    // auch online“, /v1/forget): the data here STAYS (lead's rule a), the page says the online backup was deleted
    // Gordon 12.11. (box): {gone, removed} – removed by rekey/remove_one with no envelope for this device (also when the
    // remover is the only one left); a forgotten ID stays a plain {gone}
    if (data?.per_device || data?.removed === true) await putS(G, "identity_gone", { at: Date.now(), by: null, removed: true, wipe: true });   // signed out while syncing (A6)
    else { await putS(G, "identity_gone", { at: Date.now(), by: null, group: true }); if (data?.forgot === true) await accountGone(G); }
    return "gone";
  }
  if (data?.gone || data?.fwd !== undefined) {
    let by = null;   // who removed this device (sealed with the old vault key – only the identity's devices can read it)
    if (data?.by && old) { try { by = String((await vaultOpen(old, data.by))?.name || "") || null; } catch (e) { by = null; } }
    await takeIdentity(G, await Id.newSeed());
    // D (lead 12.11.): signed out by a named device -> the data goes; plain gone (the group deleted elsewhere) -> it stays
    const rm = data?.removed === true;   // Gordon 12.11.: removed (rekey/remove_one) – never the group deleted
    await putS(G, "identity_gone", { at: Date.now(), by, ...(by || rm ? { wipe: true } : {}), ...(rm && !by ? { removed: true } : {}) });
    // only the box's explicit {gone, forgot} (after /v1/forget, lead 10.12.) is „the account deleted“; a bare {gone}
    // (/v1/register at a moved address, an old removal without by, dev/fwd without removed) takes the old way
    if (data?.gone && data?.forgot === true && !by && !rm && data?.fwd === undefined) await accountGone(G);
    return "gone";
  }
  return null;
}
