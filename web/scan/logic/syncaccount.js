// Sync: the account steps behind "Back up data online, encrypted" (Oliver/lead 06.11.2026: a switch of its own in Full
// Orbit, on by default in the setup, off and greyed in Core/Near; the same switch under Settings → Backup) – no DOM.
// library builds the pages on these functions (pages/setup.js, orbitslider.js, settings.js, rescue page); legal's
// conditions: nothing goes up before the rescue code is confirmed (its last 5 characters typed), switching off deletes
// the vault AND the rescue envelope on the server, a new code makes the old one invalid at once.
//
// Kept in store("*") "settings" (all local, never recorded – not in synclog's GLOBAL):
//   sync_backup {v}      the switch (true/false) – the sync runs only in Full Orbit with it on and the code confirmed
//   sync_asked {v}       an existing user in Full Orbit has answered the card (until then nothing goes up)
//   sync_rescue_ok {v}   the rescue code was confirmed (last 5 characters)
//   sync_seed {v}        the identity (made on confirm, or brought by coupling / restoring)
//   sync_nocode {v}      the backup was started without a protection code (Oliver 07.11.: the code is an offer, not a
//                        condition) – counts like a confirmed code for "active"; a code set later clears it
//
//   backupState({G})              -> {full, on, asked, seed, confirmed, active}
//   prepare({G})                  -> {code}: ONLY local – identity (the one there or a new one) and a new rescue code
//                                    in this module's memory; nothing on the server, nothing stored. "Back" = call
//                                    nothing; the code is gone on reload or with the next prepare()
//   confirm({G, S, net, last5})   -> true | false: the last 5 characters typed match → register, the envelope up, the
//                                    identity stored, switch on, sync on. Only from here anything is on the server.
//                                    Network errors throw (kind "net"/"busy"); then nothing changed, try again.
//                                    The code is the protection code too (guardSet, lead 07.11. „one code“): one slow
//                                    run for both (rescue.codeKeys keeps it a minute in memory)
//   confirmOwn({G, S, net, code})  -> true: the same with a code the user chose – below the minimum strength it throws
//                                    {kind: "weak"} before anything is sent (the page checks first; this is the second
//                                    check, like the desktop's guard_set(own=True))
//   startWithout({G, S, net})      -> true: the backup on WITHOUT a code (no envelope, no protection code – the
//                                    desktop's sync_backup_set(True)); network errors throw, nothing changed
//   renewCode({G, net, old?, own?}) -> {code}: a new code (generated, or own = the user's, strength-checked) – the
//                                    protection code first, then the new envelope (one per address, the old code is
//                                    invalid at once)
// A protection code set already (vault/get guard.set – e.g. by the PC): a new one only with the previous code (old,
// performance's desk-needold 13015b45) – otherwise nothing is sent and it throws {kind: "need_old"}; the previous code
// wrong: {kind: "old_wrong"} (the server says only 403 main_required). Same for confirm / confirmOwn ({old}). Never
// the envelope alone – the protection code and the envelope must never part.
//   turnOff({G, S, net})          -> {deleted: true}: vault + envelope deleted (the server keeps the deletion mark,
//                                    other devices turn off with legal's sentence), switch off; Full Orbit stays
//   restore({G, S, net, code})    -> {ok, reason}: a new device takes the identity in the envelope – reason "nomatch"
//                                    for anything that doesn't fit (legal: never say whether a backup exists), "net" /
//                                    "busy"; ok: own state set aside (like coupling), sync on
//   declineAsk({G})               -> the existing user said no: asked, switch off
// "Code lost" (lead 07.11., the desktop's guard_request / guard_decline): any own device asks for a new code; it counts
// after 14 days unless declined with the current code – meanwhile every device shows the request (sync_guard.request,
// noteGuard on every vault/get; set here at once after asking).
//   prepareRequest({G})           -> {code}: the new code, memory only (like prepare)
//   confirmRequest({G, net, last5}) -> {until} | false: the last 5 typed match -> /v1/guard/request with the new code's
//                                    key AND its rescue envelope {rid, data} (lead 07.11.: the server keeps it pending –
//                                    not fetchable – until the code switches after 14 days, deleted on decline).
//                                    No code set: {kind: "no_code"}; network errors throw, nothing changed
//   declineRequest({G, net, code}) -> true: the current code declines it; wrong -> code_wrong, too many -> code_wait
import { newSeed } from "./identity.js";
import { ensureSeed } from "./seed.js";
import { newRescueCode, normRescue, rescueId, rescueSeal, rescueOpenFull, newSalt, isGenerated } from "./rescue.js";
import { mainOf, guardSet, guardRequest, guardDecline, strength } from "./guard.js";
import { level } from "./orbit.js";

const SEED = "sync_seed", BACKUP = "sync_backup", ASKED = "sync_asked", RESCUE_OK = "sync_rescue_ok", NOCODE = "sync_nocode";
const MINE = "sync_guard_mine";   // {until} of the "code lost" request THIS device made (pages/devices.js shows its own line)
const val = async (G, id) => (await G.get("settings", id).catch(() => null))?.v;
export const KEPT = "sync_kept";   // the online backup stays after turning off (deleted after 183 days without access)
const put = (G, id, v) => G.put("settings", { id, v });
export const seed = async G => (await val(G, SEED)) || null;

let pending = null;   // {seed, code} between prepare() and confirm() – memory only

export async function backupState({ G }) {
  const full = level(await G.get("settings", "orbit").catch(() => null)) === "full";
  const [on, asked, s, confirmed, nocode, guard, paired] = await Promise.all([val(G, BACKUP), val(G, ASKED), seed(G), val(G, RESCUE_OK),
    val(G, NOCODE), val(G, "sync_guard"), val(G, "sync_paired")]);
  return { full, on: on === true, asked: asked === true, seed: !!s, confirmed: confirmed === true, nocode: nocode === true,
           guard: guard?.set === true,   // a protection code is set (the last vault/get or this device set it)
           // joined by a code (sync_paired): the backup was set up on the other device – active like a confirmed code
           active: full && on === true && (confirmed === true || nocode === true || paired === true) && !!s };
}

export async function prepare({ G }) {
  pending = { seed: (await seed(G)) || await newSeed(), code: newRescueCode() };   // stored only on confirm
  return { code: pending.code };
}

const tail5 = s => String(s ?? "").toUpperCase().replace(/[\s-]+/g, "").slice(-5);

// free (web .143, Oliver 10.12.): the account made anew after „Delete online“ – the box keeps the old key's guard row
// (Gordon: guard_free, the next key once free), the device is still enrolled: no sig_main, no previous key (PC = web)
export async function confirm({ G, S, net, last5, old = null, free = false }) {
  if (!pending || String(last5 ?? "").replace(/[\s-]+/g, "").length !== 5 || tail5(last5) !== tail5(normRescue(pending.code))) {
    return false;
  }
  await withCode({ G, S, net, code: pending.code, fresh: pending.seed, old, free });
  pending = null;
  return true;
}

export async function confirmOwn({ G, S, net, code, old = null }) {
  if (!(await strength(code)).ok) throw Object.assign(new Error("the code is too weak"), { kind: "weak" });
  await withCode({ G, S, net, code, fresh: null, old });
  return true;
}

// one code (lead 07.11., the desktop's sync_rescue_confirm): the protection code first, then the envelope it opens;
// only then the switches – a network error leaves everything here as it was
async function withCode({ G, S, net, code, fresh, old, free = false }) {
  const s = await identity(G, net, fresh);
  await setCode({ G, net, s, code, old: free ? null : old, free });
  await put(G, RESCUE_OK, true);
  await G.del("settings", NOCODE);
  await switchOn(G, S);
}

export async function startWithout({ G, S, net }) {
  await identity(G, net, null);
  await put(G, NOCODE, true);
  await switchOn(G, S);
  return true;
}

// the identity for the backup: the one there (the mailbox may have made it – never a second) or a new one, registered
// and stored (guardSet signs with the stored seed)
async function identity(G, net, fresh) {
  await (await import("./rekey.js")).goneSeen({ G });   // turning the backup on is the user's own act after „removed“
  const s = await ensureSeed(G, fresh || (await seed(G)) || await newSeed());
  await net.register(s);
  await put(G, SEED, s);
  return s;
}

async function switchOn(G, S) {
  await put(G, BACKUP, true);
  await put(G, ASKED, true);
  await S.setSync(true);
}

// free (Koppeln neu, Gordon S1–S3/S7 08.12.2026): the new apps send no sig_main on these ways – a registered device's
// signature is enough (logic/account.js); old = null then and no need_old
export async function renewCode({ G, net, old = null, own = null, free = false, ifT = undefined }) {
  const s = await seed(G);
  if (!s) throw new Error("sync is not set up");
  if (own != null && !isGenerated(own) && !(await strength(own)).ok) throw Object.assign(new Error("the code is too weak"), { kind: "weak" });
  const code = own ?? newRescueCode();
  await setCode({ G, net, s, code, old: free ? null : old, free, ifT });
  await put(G, RESCUE_OK, true);
  await G.del("settings", NOCODE);
  return { code };
}

const fail = (kind, msg) => Object.assign(new Error(msg), { kind });
// S5 = b (Oliver 08.11.): the ID's salt – the box's guard.salt (vault/get, poll; kept in sync_guard by sync.noteGuard)
export const saltOf = async G => (await val(G, "sync_guard"))?.salt || null;
// a code-signed step needs it; a code without the ID's salt is never computed the old way
async function needSalt(G) {
  const salt = await saltOf(G);
  if (!salt) throw fail("nosalt", "the ID's salt isn't known yet – sync once, then try again");
  return salt;
}
// the address's code as the box has it now (vault/get without items: since far ahead) -> guard | null
async function guardNow(G, net, s) {
  const r = await net.get(s, 2 ** 31 - 1);
  await (await import("./sync.js")).noteGuard(G, r);
  return r?.guard?.set === true ? r.guard : null;
}
// box fcb433d: 409 guard_changed – another device set a code in between; nothing was written. This device's copy goes,
// the page says „Your new code is on {name}“ (account.guardChanged) -> the error „guard_changed“
const isChanged = e => e?.status === 409 && e.body?.guard_changed === true;
async function changed(G, e) {
  await (await import("./account.js")).guardChanged({ G, guard: e.body.guard || null }).catch(x => console.info("guard changed:", x));
  return fail("guard_changed", "the code was changed on another device");
}
// set before the envelope went up (guard/set done, rescue/put not yet): {t, code} – the code is the one on the box now;
// the next start puts its envelope and keeps it (healRescue, account.js). Device only (backupplan DEVICE_ONLY; the
// removal copy drops it: /rescue/), never synced
export const PENDING = "sync_rescue_pending";

// the code on the server: protection code (with the previous one if set) first, then the envelope it opens.
// The envelope failed after the protection code went up (Gordon's PC finding 07.11.: guard set, no envelope): one more
// try after a second, else the mark MISSING (no secret – only „the last code's envelope isn't up“) and the error as it came.
// With the mark the next try may come without the previous code: the code typed now signs as the previous one too – the
// box checks sig_main as always, so another code than the one set gets 403 (-> need_old); nothing is skipped here.
export const MISSING = "sync_rescue_missing";
// library's PC finding (fbbfd131, 12.11.): a fresh device sets its code right after switching the backup on – the box has
// a device list already, this device isn't in it yet (it registers with its first good exchange): 403 dev_required. Then
// it registers itself now and tries once more; anything else, or not registered by that: the error as it came
async function devRetry(net, s, fn) {
  try { return await fn(); }
  catch (e) {
    if (!(e?.status === 403 && e.body?.dev_required)) throw e;
    const DK = await import("./devkeys.js");
    if (await DK.registered({ net, seed: s }).catch(() => true)) throw e;
    const r = await DK.register({ net, seed: s }).catch(() => null);
    if (r !== "ok") throw e;
    return fn();
  }
}
async function setCode({ G, net, s, code, old, free = false, ifT = undefined }) {
  const g0 = await guardNow(G, net, s), on = !!g0;
  // if_t (box fcb433d): what was read now – a code set without t (old box) sends none; the caller may name its own
  const t0 = ifT !== undefined ? ifT : on ? (Number(g0.t) || null) : 0;
  const missing = (await val(G, MISSING)) === true;
  if (on && !old && !missing && !free) throw fail("need_old", "a protection code is set – the previous code is needed");
  // the salt: the ID keeps its own once its first code is set (the box serves it); the first code makes it here
  const salt = on ? await needSalt(G) : ((await saltOf(G)) || await newSalt());
  const main = await mainOf(code, salt);
  const prev = on && !free ? (old ? await mainOf(old, salt) : main) : null;   // two slow runs (previous, new) – each once
  // bug 1 (library/Gordon/lead 12.11.): the envelope's rid comes from the code alone – another account with the same code
  // has one already: the box answers 409 („never replaced“). The FIRST code: the envelope first (no sig_main needed while
  // none is set) – a 409 sets NOTHING („code_taken“, never why). A change keeps the order (sig_main of the previous one).
  const [rid, data] = [await rescueId(code), await rescueSeal(code, s, salt)];
  if (!on) {
    const first = async () => {
      try { await devRetry(net, s, () => net.rescuePut(s, rid, data, null, t0)); }
      catch (e) { if (isChanged(e)) throw await changed(G, e); if (e?.status === 409) throw fail("code_taken", "this code can't be used"); throw e; }
    };
    try { await first(); }
    catch (e) {   // one more try after a second (as below); no connection, busy …: nothing set either
      if (e?.kind === "code_taken" || e?.kind === "guard_changed") throw e;
      await new Promise(r => setTimeout(r, RETRY_MS));
      await first();
    }
  }
  let tNew = null;
  // D 1a (legal 09.12.2026: a must for the hourly lock): remembered before sending, with the box's t before it. An
  // answer lost on the way leaves it: healRescue asks the box later – its t newer and set by this device -> this key
  // counts; else it goes. Any answer of the box (also an error) settles it at once
  await put(G, PENDING, { pre: true, t0: Number(t0) || 0, code: normRescue(code) });
  try {
    tNew = Number((await devRetry(net, s, () => guardSet({ G, net, main, old: prev, salt, ifT: t0 })))?.t) || null;
  } catch (e) {
    if (e?.status != null) await G.del("settings", PENDING);   // the box answered: nothing was set
    if (isChanged(e)) throw await changed(G, e);
    // D (box c1219d8, legal b): a key made by hand at most once an hour – until: when it works again (the page: „again from hh:mm“)
    if (e?.status === 429 && e.body?.code_wait) {
      throw Object.assign(fail("key_wait", "a new key only once an hour"), { until: Number(e.body.until) || 0, retryAfter: Number(e.body.retry_after) || 1 });
    }
    // A2 (box 8597915): the FIRST code only while at most one device is listed
    if (e?.status === 409 && e.body?.guard_first_only_alone) throw fail("first_alone", "the first code only with one device");
    if (e?.status === 403 && e.body?.main_required) throw fail(old ? "old_wrong" : "need_old", "the previous code doesn't fit");
    if (e?.status === 429 && e.body?.main_required) {   // too many wrong previous codes: wait (like turnOff)
      throw Object.assign(fail("code_wait", "too many wrong codes – wait"), { retryAfter: Number(e.body.retry_after) || 1 });
    }
    throw e;
  }
  // replaces the old envelope – signed with the code just set (Gordon 07.11.: rescue/put needs sig_main with a code)
  const g = (await val(G, "sync_guard")) || {};
  // the protection code is up now – with the box's new t (fcb433d), so the stale and update checks see this code as the newest
  await put(G, "sync_guard", { set: true, request: g.request ?? null, salt, ...(tNew ? { gt: tNew } : {}) });
  if (!on) { await G.del("settings", MISSING); await G.del("settings", PENDING); return; }   // the first code: its envelope went up before
  if (tNew) await put(G, PENDING, { t: tNew, code: normRescue(code) });   // the tab may close right now: the next start goes on
  try { await devRetry(net, s, () => net.rescuePut(s, rid, data, main, tNew)); }
  catch (e) {
    if (isChanged(e)) { await G.del("settings", PENDING); throw await changed(G, e); }
    // a change: the new code is set, but another account holds an envelope under its rid – „half“: the page asks for
    // another code (the one just set is the previous one now – in the page's memory only)
    if (e?.status === 409) { await put(G, MISSING, true); await G.del("settings", RESCUE_OK); throw fail("code_taken_half", "this code can't be used"); }
    await new Promise(r => setTimeout(r, RETRY_MS));
    try { await net.rescuePut(s, rid, data, main, tNew); }
    catch (e2) {
      if (isChanged(e2)) { await G.del("settings", PENDING); throw await changed(G, e2); }
      await put(G, MISSING, true);
      await G.del("settings", RESCUE_OK);
      throw e2;   // as it came (no connection, busy …): the page's line; trying again with the same code works
    }
  }
  await G.del("settings", MISSING);
  await G.del("settings", PENDING);
}

// the envelope of the code this device set, when the tab closed between guard/set and rescue/put (lead 08.12.: put it at
// the next start) -> the code (account.js keeps it) | null. Another device's code came in between: nothing put, the mark goes
export const pendingCode = async G => (await val(G, PENDING))?.code || null;
export async function healRescue({ G, net }) {
  let p = await val(G, PENDING);
  if (!p) return null;
  const s = await seed(G), salt = await saltOf(G), code = p.code;
  if (!s || !code || !salt) { await G.del("settings", PENDING); return null; }
  if (p.pre) {   // D 1a: the answer to guard/set never came – the box says whether this key went up
    const g = await guardNow(G, net, s);   // no connection: throws, the next round again
    let me = null;
    try { me = (await (await import("./devkeys.js")).mine())?.dev_id ?? null; } catch (e) { /* no device keys */ }
    if (!g || !(Number(g.t) > (Number(p.t0) || 0)) || !me || g.by !== me) { await G.del("settings", PENDING); return null; }
    p = { t: Number(g.t), code };
    await put(G, PENDING, p);
  }
  try { await devRetry(net, s, async () => net.rescuePut(s, await rescueId(code), await rescueSeal(code, s, salt), null, Number(p.t) || null)); }
  catch (e) {
    if (!isChanged(e)) throw e;   // no connection …: the next round again
    await G.del("settings", PENDING);
    await changed(G, e);
    return null;
  }
  for (const id of [PENDING, MISSING]) await G.del("settings", id);
  await put(G, RESCUE_OK, true);
  return code;
}
export let RETRY_MS = 1000;
export const _retry = ms => { RETRY_MS = ms; };   // tests

// S: store.js (setSync) – older callers pass {setSync, del}; del: false keeps the vault (6 months, SYNC-PLAN)
// The server first (ports 07.11.): no connection -> it throws and nothing here changed (sync and switch still on)
// With a protection code set (backupState.guard) deleting needs it (code; box.py faf6385, like performance's
// desk-delguard 05fe32ac) – in every case below nothing changed here, sync and switch stay on:
//   code set here, none given    -> {kind: "need_code"} before anything is sent
//   403 main_required            -> "code_wrong" when a code was given, else "need_code" (set on another device)
//   429 after wrong codes        -> {kind: "code_wait", retryAfter: seconds}
// Without a protection code: exactly as before.
export async function turnOff({ G, S = null, net, setSync = null, del = true, code = null, free = false }) {
  const s = del ? await seed(G) : null;
  if (s) {
    if (!free && !code && (await val(G, "sync_guard"))?.set === true) throw fail("need_code", "the protection code is needed");
    const main = code && !free ? await mainOf(code, await needSalt(G)) : null;
    try {
      await net.del(s, main);
      await net.rescueDel(s, main);   // box.py 5f0cca1 deletes the envelope with the vault too
    } catch (e) {
      if (e?.status === 403 && e.body?.main_required) throw fail(code ? "code_wrong" : "need_code", "the protection code is needed");
      if (e?.status === 429 && e.body?.main_required) {
        throw Object.assign(fail("code_wait", "too many wrong codes – wait"), { retryAfter: Number(e.body.retry_after) || 1 });
      }
      throw e;
    }
  }
  await (S ? S.setSync(false) : setSync(false));
  await put(G, BACKUP, false);
  // turned off, the backup kept on the server (leaving Full Orbit, lead/legal 08.12.2026): marked, so Settings → Account
  // still offers „Delete online“ in Core and Near Orbit (logic/account.js state „kept“)
  if (!del) { if (await seed(G)) await put(G, KEPT, true); return { deleted: false }; }
  await G.del("settings", KEPT).catch(() => {});
  for (const d of await G.all("sync_ops")) await G.del("sync_ops", d.id);
  await G.del("sync_state", "state");
  for (const id of ["sync_ver", "sync_clock", RESCUE_OK, NOCODE, PENDING]) await G.del("settings", id);   // the identity stays: the mailbox uses it too
  return { deleted: true };
}

export async function seedOf({ net, code }) {
  return (await seedSaltOf({ net, code }))?.seed || null;
}
// -> {seed, salt} (the envelope's head carries the ID's salt – a rescue without any device has it from there) | null
export async function seedSaltOf({ net, code }) {
  try {
    const norm = normRescue(code);
    const { data } = await net.rescueGet(await rescueId(norm));
    return await rescueOpenFull(norm, data);
  } catch (e) {
    if (e?.kind === "net" || e?.kind === "busy") throw e;   // no answer / too many tries: say that, not "doesn't match"
    return null;
  }
}

// restoring with the protection code, step 1 (lead 08.11., PC = web): open the envelope and compare – data on both sides
// asks like adding a device (merge / keep the backup's / keep this device's / cancel); nothing changed yet.
// -> {ok, seed, ask, mode, here, there} | {ok: false, reason}
// .144 (lead 10.12., Oliver's finding 4): why a box call failed – only a real network failure is "net" (no answer,
// a timeout, 5xx); 429 -> "busy" / "key_wait" with the time; 410 -> "gone"; 403 -> "denied" ("gate": the test
// instance's access code); anything else (another status, a local error) -> "error". Never „No connection“ for those
export function failOf(e) {
  if (e?.kind === "orbit") return { reason: "orbit" };   // held back by logic/boxgate.js: the tap line speaks (app.js)
  const st = Number(e?.status);
  const at = e?.kind === "key_wait" && Number(e.until) > 0 ? { until: Number(e.until) } : Number(e?.retryAfter) > 0 ? { retryAfter: Number(e.retryAfter) } : {};
  if (e?.kind === "net" || (e?.status != null && st === 0) || st >= 500) return { reason: "net" };
  if (st === 429) return { reason: e?.kind === "key_wait" ? "key_wait" : "busy", ...at };
  if (st === 410) return { reason: "gone" };
  if (st === 403) return { reason: e?.kind === "gate" ? "gate" : "denied" };
  return { reason: "error" };
}
export async function restoreCheck({ S, net, code }) {
  let o;
  try { o = await seedSaltOf({ net, code }); } catch (e) { return { ok: false, ...failOf(e) }; }
  if (!o) return { ok: false, reason: "nomatch" };
  const s = o.seed;
  const [SP, Y] = await Promise.all([import("./syncpair.js"), import("./sync.js")]);
  const here = SP.hereCounts((await S.backup()).docs);
  let there = {}, profile = false, thereProfile = {};
  try {
    const vst = await Y.readVault({ net, seed: s });
    there = await SP.thereCounts(vst); profile = SP.hasProfile(vst); thereProfile = vst.view("*/profile")?.me || {};
  }
  catch (e) { console.info("restoreCheck vault:", e?.status ?? e?.kind ?? e?.message); return { ok: false, ...failOf(e) }; }
  const q = SP.joinQuestion(here, there, { profile });
  // the protection code's key for the registry (B5: moving with the code) – made now, so the code itself is not kept
  const main = await mainOf(code, o.salt);
  return { ok: true, seed: s, salt: o.salt, main, ask: !!q.ask, mode: q.mode || null, here, there, thereProfile };
}

// step 2 (or the whole thing without a question): mode "merge" | "theirs" (the backup's state) | "mine" (this device's);
// seed from restoreCheck (else opened again)
export async function restore({ G, S, net, code = null, seed = null, salt = null, mode = "theirs", main = null }) {
  let s = seed;
  if (!s) {
    let o;
    try { o = await seedSaltOf({ net, code }); } catch (e) { return { ok: false, ...failOf(e) }; }
    s = o?.seed || null; salt = o?.salt || salt;
  }
  if (!s) return { ok: false, reason: "nomatch" };
  // B5: moving with the protection code – into the registry at once (by "", sig_main) – FIRST, before anything here
  // changes (box a76c5ec, lead 08.11.): a wrong code -> 403 guard_wrong, then the growing pause (429 retry_after);
  // both: nothing changed, the page says „This protection code isn't right.“ / the wait line
  let w = null;
  try {
    const DK = await import("./devkeys.js");
    w = DK.joinWait(await DK.register({ net, seed: s, main: main || await mainOf(code, salt) }));
  } catch (e) {
    if (e?.status === 403 && e.body?.main_required) return { ok: false, reason: "code_wrong" };
    if (e?.status === 429 && e.body?.main_required) return { ok: false, reason: "code_wait", retryAfter: Number(e.body.retry_after) || 1 };
    console.info("device keys:", e?.status || e?.kind || e);   // offline: the sync registers with its first exchange
  }
  const SP = await import("./syncpair.js");
  const sum = SP.summary((await S.backup()).docs);
  if ((await val(G, "sync_on")) === true) await S.setSync(false);
  // „theirs“: own state set aside first, then the identity – with the ID's protection code state (set, its salt)
  await SP.couple({ G, S, seed: s, summary: sum, mode, guard: salt ? { set: true, request: null, salt } : null });
  if (w) await put(G, "sync_join_wait", w);
  await put(G, RESCUE_OK, true);
  await put(G, BACKUP, true);
  await put(G, ASKED, true);
  return { ok: true };
}

let asking = null;   // {seed, code} between prepareRequest() and confirmRequest() – memory only

export async function prepareRequest({ G }) {
  const s = await seed(G);
  if (!s) throw new Error("sync is not set up");
  asking = { seed: s, code: newRescueCode() };
  return { code: asking.code };
}

// the server's 403/429 for the code -> the kinds the pages know (like turnOff)
function codeFail(e) {
  if (e?.status === 403 && e.body?.main_required) return fail("code_wrong", "the protection code doesn't fit");
  if (e?.status === 429 && e.body?.main_required) {
    return Object.assign(fail("code_wait", "too many wrong codes – wait"), { retryAfter: Number(e.body.retry_after) || 1 });
  }
  return e;
}

async function noteRequest(G, request) {
  const g = (await val(G, "sync_guard")) || {};
  await put(G, "sync_guard", { set: g.set === true || request != null, request, salt: g.salt || null });
}

export async function confirmRequest({ G, net, last5 }) {
  if (!asking || String(last5 ?? "").replace(/[\s-]+/g, "").length !== 5 || tail5(last5) !== tail5(normRescue(asking.code))) {
    return false;
  }
  const { seed: s, code } = asking;
  let r;
  try {
    // the replacement keeps the ID's salt (box 8597915: it moves with the request); no salt = no code set: nothing to replace
    const salt = await saltOf(G);
    if (!salt) throw fail("no_code", "no protection code is set – nothing to replace");
    r = await guardRequest({ G, net, main: await mainOf(code, salt), rid: await rescueId(code), data: await rescueSeal(code, s, salt), salt });
  } catch (e) {
    if (e?.status === 409) throw fail("no_code", "no protection code is set – nothing to replace");
    throw e;
  }
  asking = null;
  // the dates only from the server (lead 07.11.: the wait is 10 minutes on the test instance, 14 days live – never
  // reckoned here): its vault/get says {since, until, n}; without an answer the until of the request itself
  try { await guardIsSet(G, net, s); } catch (e) { /* no answer now: the next exchange brings it */ }
  let until = Number((await val(G, "sync_guard"))?.request?.until) || null;
  if (!until) {
    until = Number(r?.until) || null;
    await noteRequest(G, { since: Math.floor(Date.now() / 1000), until, n: 1 });
  }
  await put(G, MINE, { until });   // this device asked: its own line instead of the request notice (legal A5)
  return { until };
}

export async function declineRequest({ G, net, code }) {
  try {
    await guardDecline({ G, net, main: await mainOf(code, await needSalt(G)) });
  } catch (e) { throw codeFail(e); }
  await noteRequest(G, null);
  return true;
}

// B5 (PC = web: performance's sync_remove_plan / sync_remove): what removing a device takes along, and the removal itself.
//   removePlan({G, net, dev}) -> {with: [dev_id …] (the devices it added, recursively – „Also removed: …“), guard}
//   removeOne({G, S, net, dev, code}) -> {ok, gone} – with a protection code set it is needed (need_code / code_wrong …);
//   afterwards the envelope for the new address; 409 -> fail("conflict") (list again, ask again)
export async function removePlan({ G, net, dev }) {
  const DK = await import("./devkeys.js");
  const rows = (await DK.listing({ net, seed: await seed(G) }))?.list || [];
  return { with: DK.chain(rows, dev).filter(d => d !== dev), guard: (await val(G, "sync_guard"))?.set === true, rows };
}
export async function removeOne({ G, net, dev, code = null, known: given = null, free = false }) {
  if (free) code = null;   // Koppeln neu (box 4e999ba): a registered device removes without the code
  if (!free && !code && (await val(G, "sync_guard"))?.set === true) throw fail("need_code", "the protection code is needed");
  const K = await import("./rekey.js");
  const salt = code ? await needSalt(G) : null;   // the guard (with its salt) moves along with the rekey (box 8597915)
  const main = code ? await mainOf(code, salt) : null;
  const { loadState } = await import("./sync.js");
  const before = (await loadState(G)).view("*/devices");   // the list as it was – the remaining entries move along
  let r;
  try {
    const known = given || new Set(Object.values(before).map(e => e?.rid).filter(Boolean));   // H1-6: only devices this ID lists itself
    r = await K.removeOne({ G, net, dev, main, known });
  } catch (e) {
    if (e?.status === 409) throw fail("conflict", "the device list changed meanwhile");
    const f = codeFail(e);
    if (f !== e && f.kind === "code_wrong" && !code) throw fail("need_code", "the protection code is needed");
    throw f;
  }
  await K.finish({ G, net }).catch(() => {});
  try {   // n / name / added of the remaining devices into the new vault (performance: never numbered anew)
    const kept = Object.fromEntries(Object.entries(before).filter(([, e]) => !(e?.rid && r.gone.includes(e.rid))));
    await (await import("./syncdevices.js")).carry({ io: (await import("../store.js")).logsIo(), kept });
  } catch (e) { console.info("removeOne: device list", e?.message || e); }
  if (code) {
    const s = await seed(G);
    try { await net.rescuePut(s, await rescueId(code), await rescueSeal(code, s, salt), main); await put(G, RESCUE_OK, true); }
    catch (e) { console.warn("removeOne: envelope not up on the new address", e?.status ?? e?.kind); }
  }
  return { ok: true, gone: r.gone };
}

// „A foreign device signed in“ (performance's desk-thief 210aeb23, lead 08.11., PC = web): this device's join request
// went pending – another device holds the ID already, maybe one this person doesn't know.
//   joinWithCode({G, net, code}) -> {ok}: added with the protection code (sig_main) – nobody removed (lead 09.11.)
//   startNewId({G, S, storeOf}) -> true: a new ID with only this device's own data – friends, their data, what was
//                                shared, the device keys, the join marks and the old ID's sync state go; sync off
// lead 09.11. (PC = web): with the ID's protection code this device is simply ADDED – dev/add with sig_main, nobody is
// removed (a restored device has no list yet; its own other devices must never go). A foreign device the user removes
// afterwards with ✕ in the list (H1-6). The bulk „take over“ is gone. Wrong code -> code_wrong, the pause -> code_wait
export async function joinWithCode({ G, net, code }) {
  // legal 12.12.2026: never outside Full Orbit / without the age answer (the page leads to „Full Orbit“ – devices.js fxTake)
  if (!(await (await import("./orbit.js")).isJoined(G))) throw fail("orbit", "Full Orbit and the age answer first");
  const s = await seed(G);
  if (!s) throw new Error("sync is not set up");
  const DK = await import("./devkeys.js");
  const main = await mainOf(code, await needSalt(G));   // the salt: from the minute question (this device waits, pollrun)
  let r;
  try { r = await DK.register({ net, seed: s, main }); }
  catch (e) {
    if (e?.status === 403 && e.body?.main_required) throw fail("code_wrong", "the protection code isn't right");
    if (e?.status === 429 && e.body?.main_required) throw Object.assign(fail("code_wait", "too many wrong codes – wait"), { retryAfter: Number(e.body.retry_after) || 1 });
    throw e;
  }
  if (r?.pending || r?.cooldown) throw fail("code_wrong", "the protection code isn't right");
  await G.del("settings", "sync_join_wait");
  return { ok: true };
}

export async function startNewId({ G, S, storeOf = null }) {
  const [R, K, DK] = await Promise.all([import("./relay.js"), import("./rekey.js"), import("./devkeys.js")]);
  await S.setSync(false);
  await R.dropAllFriends({ G, storeOf });   // friends, their data, shared things, board keys, audience, pending moves
  await DK.forget();
  for (const id of ["sync_join_wait", "sync_dev_request", "sync_dev_request_seen", "identity_gone", "sync_guard",
    "sync_guard_mine", "sync_paired", "sync_takeover_out", "sync_takeover_seen", "forget_pending", RESCUE_OK, NOCODE, PENDING]) await G.del("settings", id);
  await K.newSeed(G);
  await put(G, BACKUP, false);   // the new ID has no online backup yet – the card offers it again
  return true;
}

export async function declineAsk({ G }) {
  await put(G, ASKED, true);
  await put(G, BACKUP, false);
}
