// The account – „Koppeln neu“ (Oliver via Gordon 07./08.12.2026, docs/entscheidungen/koppeln-neu.md; PC = web,
// performance's docs/web/KOPPELN-NEU.md 46312a05). One generated code is the way back to the data without a device; a
// registered device may do everything (remove a device, a new code, delete online) without typing it – the new apps
// send no sig_main on these ways (Gordon S1–S3/S7 08.12.: the box no longer checks it there; a registered device's
// signature is always needed). No DOM. Built on logic/syncaccount.js (envelope + protection code), rekey.js (remove
// one), removal.js (copy + wipe).
//
// The code on this device (Oliver 08.12.: „Code am Gerät ansehbar“; legal 08.12.: it never leaves the device):
//   store("*") settings "sync_code" {v: normalised code} – next to the seed; never in a backup file or a restore
//   (backupplan DEVICE_ONLY), never in the removal copy (removal.keepInCopy drops /code/), never in the sync (not in
//   synclog GLOBAL), never in a log or report. Gone at once when this device is removed, emptied or deleted online.
//
//   state({G})                    -> {account: "none" | "on" | "kept" | "removed" | "deleted_elsewhere", by, code: bool,
//                                     ownDropped, removedNo, nocode, askLast5, askBeforeEmpty}
//   code({G})                     -> the stored code (5 groups of 5) or "" – the page shows it blurred until tapped
//   create({G, S, net})           -> {code}: generated only; a taken envelope (409) -> silently a new one, at most 3
//                                    tries. code_confirm_last5 on (default off – legal 08.12.): createStart() -> {code},
//                                    then create({…, last5}) -> {code} | false
//   signin({G, S, net, code, mode?}) -> {result: "ok" | "wrong" | "error", retryAfter?}: the envelope fetched, the
//                                    identity taken, the code stored. An own code of before: works once, then a new
//                                    generated code at once and ownDropped (the page's line)
//   keepCode({G, net, code})      -> "ok" | "wrong": an existing user stores the code once (KOPPELN-NEU §4); own format
//                                    -> a new generated code, ownDropped
//   newCode({G, net})             -> {code}: at any time, no wait, no previous code
//   removeDevice({G, net, id})    -> rekey.removeOne's result (the removed device's data goes when it is online again)
//   deleteOnline({G, S, net})     -> {deleted: true}: vault + envelope gone; this device keeps everything, account off
//   removedAnswer({G, S, yes})    „Ja, stimmt“: everything here goes -> first start · „Nein“: the code field (signin)
//   emptiedAnswer({G, S, empty})  after „deleted online“ on another device (legal: always asked): empty, or keep here
//                                 apart from the account
//   ownCodeSeen({G})              the „own codes no longer work“ line was shown
import * as SA from "./syncaccount.js";
import { normRescue, isGenerated } from "./rescue.js";
import { mainOf } from "./guard.js";

export const CODE = "sync_code";
export const OWN_DROPPED = "sync_own_code_dropped";
export const REMOVED_NO = "sync_removed_no";   // „Nein, stimmt nicht“ answered: the code field shows
export const LAST5 = "code_confirm_last5";     // one place to switch the typing of the last 5 back on (legal 08.12.: off)
export const ASK_EMPTY = "ask_before_empty";   // legal 08.12.: asking on each device is a must – off only for tests
export const STALE = "sync_code_stale";     // {by, t}: another device made a new code – this one's copy went (type it in once)
export const CODE_T = "sync_code_t";        // when this device's copy was set (seconds) – the stale check compares guard.t
// D (Oliver/legal 09.12.2026, box c1219d8): a new key by hand at most once an hour – {until} (seconds): „again from hh:mm“
export const KEY_WAIT = "sync_key_wait";
// legal c1/c2: after removing a device the new key comes by itself – {at} (ms): when the app tries again; the page
// says „New account key comes at hh:mm. Until then the old one is valid.“
export const KEY_DUE = "sync_key_due";
export const KEY_NEW = "sync_key_new";       // {at}: „Your account key is new now. The old one no longer works.“ (after removing)
export const SEEN_DEVS = "sync_devs_seen";  // legal e: the registry ids „OK“ was tapped for – a new one: „New device: {name} …“
export const UNNOTED = "sync_code_unnoted";   // {at}: the code page after „Create“ / „New code“ stays until „I've noted it“
                                              // (legal 09.12.2026) – also after a reload, then the code behind „Show“
export const NEW_NOTE = "sync_code_new_note";   // {at}: the note after the update („New code – only on this device“), until „Got it“
// a new code after the update (Oliver 08.12.2026): every code set before this day is replaced. The PC has the same day
// (performance: guard.KOPPEL_SINCE, 0 < guard.t < day) – never in the future, else a code the new app makes today counts as
// old on another device; both move to the ship day 00:00 UTC at the ship
// Fixed for 0.9.14 (lead + performance 12.12.2026): a day in the PAST on purpose – with a day in the future the devices
// without a kept key would renew a key the new app made today, one after the other. PC = web (guard.KOPPEL_SINCE)
export const CODE_CUTOFF = 1797033600;   // 2026-12-12 00:00 UTC
export const TRIES = 3;

const val = async (G, id) => (await G.get("settings", id).catch(() => null))?.v;
const put = (G, id, v) => G.put("settings", { id, v });
const groups = c => c.match(/.{1,5}/g).join(" ");

export async function code({ G }) {
  const c = await val(G, CODE);
  try { return typeof c === "string" && isGenerated(c) ? groups(normRescue(c)) : ""; } catch (e) { return ""; }
}
async function keep(G, c) {
  const g = await val(G, "sync_guard");
  await put(G, CODE, normRescue(c));
  await put(G, CODE_T, Math.max(Math.trunc(Date.now() / 1000), Number(g?.t) || 0));
  await G.del("settings", STALE).catch(() => {});
}
// D: a key taken from the sync entry (keyshare.js) – t is the box's guard.t of it
export async function keepShared(G, c, t) {
  await put(G, CODE, normRescue(c));
  await put(G, CODE_T, Number(t) || 0);
  for (const id of [STALE, NEW_NOTE, KEY_DUE, KEY_WAIT]) await G.del("settings", id).catch(() => {});
}
const forgetCode = async G => { await G.del("settings", CODE).catch(() => {}); await G.del("settings", CODE_T).catch(() => {}); };
// the switch to another account (logic/accswitch.js): its key kept here like after signing in (a generated one only)
export async function keepSwitched({ G, code: c }) { if (isGenerated(c)) await keep(G, c); }

// sync.noteGuard (every exchange and poll): the box says who set the code and when (guard.by / guard.t). Another device
// and later than this copy -> the copy is stale: it goes, and the page asks to type the new one in once (PC = web,
// performance 08.12.). me: this device's dev_id (devkeys.mine) – passed by the caller
export async function staleCheck({ G, guard, me }) {
  if (!guard?.set || !guard.by || !me || guard.by === me) return false;
  const [c, t] = [await val(G, CODE), Number(await val(G, CODE_T)) || 0];
  if (!c || !(Number(guard.t) > t)) return false;
  if (Number(guard.t) < CODE_CUTOFF) return false;   // a code from before the day is old: the update makes a new one (PC = web)
  await forgetCode(G);
  await put(G, STALE, { by: guard.by, t: Number(guard.t) });
  return true;
}

// box fcb433d: a code set on another device in between (409 guard_changed) – this device's copy goes and the page asks
// to type it in once or make a new one; this device's own t (a retry of its own write) changes nothing
export async function guardChanged({ G, guard }) {
  const old = (await val(G, "sync_guard")) || {};
  if (guard?.set) await put(G, "sync_guard", { ...old, set: true, ...(Number(guard.t) > 0 ? { gt: Number(guard.t) } : {}),
    ...(guard.by && Number(guard.t) > 0 ? { by: guard.by, t: Number(guard.t) } : {}) });
  let me = null;
  try { me = (await (await import("./devkeys.js")).mine())?.dev_id ?? null; } catch (e) { /* tests: no device keys */ }
  if (guard?.by && me && guard.by === me) return false;
  await forgetCode(G);
  await put(G, STALE, { by: guard?.by ?? null, t: Number(guard?.t) || 0 });
  return true;
}

// after each exchange (syncrunner): the envelope a closed tab left (healRescue), then the new code after the update.
// The first device that sees a code older than CODE_CUTOFF makes a new one silently – if_t = that t, so of two devices at
// once only one wins; the other gets 409 and the line „Your new code is on {name}“. The note stays until „Got it“ (this
// device only, also over restarts). Without a code nothing happens. At most every 10 minutes (offline, old box)
let afterBusy = false, upgradeTried = 0;
export async function afterExchange({ G, net, now = () => Date.now() }) {
  if (afterBusy) return false;
  afterBusy = true;
  try {
    const healed = await SA.healRescue({ G, net }).catch(e => { console.info("rescue heal:", e?.status ?? e?.kind ?? e); return null; });
    if (healed) await keep(G, healed);
    const due = await val(G, KEY_DUE);   // legal c1: the new key after removing a device – by itself, as soon as it goes
    if (due && now() >= (Number(due.at) || 0)) return await freshKey({ G, net, now });
    if (now() - upgradeTried < 10 * 60_000) return false;
    const g = await val(G, "sync_guard");
    if (g?.set !== true || !(Number(g.gt) > 0) || Number(g.gt) >= CODE_CUTOFF) return false;
    // PC = web (performance): only without a code kept here and without „your new code is on …“
    const st = await state({ G });
    if (st.account !== "on" || st.code || st.stale) return false;
    upgradeTried = now();
    return await upgradeCode({ G, net, t: Number(g.gt) });
  } finally { afterBusy = false; }
}
// a new code failed after guard/set (no connection for the envelope): the box has it now – kept here all the same
async function keepPending(G) { const c = await SA.pendingCode(G); if (c) await keep(G, c); }

export async function upgradeCode({ G, net, t }) {
  try {
    const { code: fresh } = await SA.renewCode({ G, net, free: true, ifT: t }).catch(async e => { await keepPending(G); throw e; });
    await keep(G, fresh);
    await put(G, NEW_NOTE, { at: Date.now() });
    await G.del("settings", OWN_DROPPED).catch(() => {});
    if (typeof dispatchEvent === "function") dispatchEvent(new Event("bc-backup"));   // the lamp on „More“ / „Settings“
    return true;
  } catch (e) {
    if (e?.kind === "guard_changed") return false;   // another device was first: its line here (guardChanged)
    console.info("new code after the update:", e?.status ?? e?.kind ?? e);
    return false;
  }
}
export const noted = async G => { await G.del("settings", UNNOTED).catch(() => {}); if (typeof dispatchEvent === "function") dispatchEvent(new Event("bc-backup")); };
export const noteSeen = async G => { await G.del("settings", NEW_NOTE).catch(() => {}); if (typeof dispatchEvent === "function") dispatchEvent(new Event("bc-backup")); };

export async function state({ G }) {
  const [b, gone, deleted, c, own, l5, ask, no, stale, kept, note, un] = await Promise.all([SA.backupState({ G }), val(G, "identity_gone"),
    val(G, "sync_deleted"), code({ G }), val(G, OWN_DROPPED), val(G, LAST5), val(G, ASK_EMPTY), val(G, REMOVED_NO), val(G, STALE),
    val(G, SA.KEPT), val(G, NEW_NOTE), val(G, UNNOTED)]);
  let account = "none", by = null;
  if (gone && (gone.removed || gone.wipe) && !gone.answered && !gone.wiped) { account = "removed"; by = gone.by ?? null; }
  else if (deleted && !deleted.answered) { account = "deleted_elsewhere"; by = deleted.by ?? null; }
  else if (deleted?.note) { account = "deleted_note"; by = deleted.by ?? null; }   // .143: emptied by itself – the window says so until OK
  else if (b.on && b.seed) account = "on";
  else if (kept === true && b.seed) account = "kept";   // off here, the backup still online (legal 08.12.: delete reachable in every Orbit)
  return { account, by, code: !!c, ownDropped: own === true, removedNo: no === true, staleBy: stale?.by ?? null, stale: !!stale,
           newNote: account === "on" && !!note && !!c,
           unnoted: account === "on" && !!un && !!c, unnotedNew: !!un?.renew,
           nocode: account === "on" && b.nocode,   // legal 08.12.: backed up without a code – never lost silently (hint + code)
           askLast5: l5 === true, askBeforeEmpty: ask !== false, ...(await dState(G)) };
}

// ---------- the first code ----------
let shown = null;   // the code createStart showed (memory only, like syncaccount's pending)
export async function createStart({ G }) { shown = (await SA.prepare({ G })).code; return { code: groups(normRescue(shown)) }; }

export async function create({ G, S, net, last5 = null }) {
  const ask = (await state({ G })).askLast5;
  if (ask && (last5 == null || !shown)) throw Object.assign(new Error("createStart first, then create with last5"), { kind: "need_last5" });
  for (let i = 0; i < TRIES; i++) {
    if (!(ask && i === 0)) shown = (await SA.prepare({ G })).code;   // a taken one: silently a new code (no typing again)
    const typed = ask && i === 0 ? last5 : normRescue(shown).slice(-5);
    try {
      // free (.143): after „Delete online“ the box still has the old key's guard row – this enrolled device sets the new
      // one without the old (it went with the delete); the first account ever: no guard, free changes nothing
      if (!(await SA.confirm({ G, S, net, last5: typed, free: true }))) return false;
      const c = shown;
      shown = null;
      await keep(G, c);
      // .144: set up again right after „Delete online“ – the box still has the deletion mark (by = this device) until
      // the next vault/put: back this device's state up again, never read the own mark as „deleted elsewhere“
      await put(G, "sync_restore", true);
      await enrol(G, net, c);
      await G.del("settings", OWN_DROPPED).catch(() => {});
      await put(G, UNNOTED, { at: Date.now() });
      return { code: groups(normRescue(c)) };
    } catch (e) {
      // the box's hourly lock (429 code_wait, e.g. a box without guard_free): kept, so „Possible again from hh:mm“ stays over a reload
      if (e?.kind === "key_wait") await put(G, KEY_WAIT, { until: Number(e.until) || Math.trunc(Date.now() / 1000) + (Number(e.retryAfter) || 3600) });
      if (e?.kind !== "code_taken") throw e;   // anything else as it came (net, busy …): nothing set
    }
  }
  throw Object.assign(new Error(`no free code after ${TRIES} tries`), { kind: "error" });
}

// box 4e999ba (08.12.): the FIRST device of an address with a code set enrols with it (sig_main) – right after the code
// is up, with the code just made (never kept beyond this call); offline: the sync enrols later (syncrunner)
async function enrol(G, net, c) {
  try {
    const DK = await import("./devkeys.js"), s = await SA.seed(G);
    if (await DK.registered({ net, seed: s }).catch(() => false)) return;
    await DK.register({ net, seed: s, main: await mainOf(c, await SA.saltOf(G)), self: true });
  } catch (e) { console.info("device keys:", e?.status || e?.kind || e?.message || e); }
}

// ---------- signing in ----------
// D, PC = web (lead 09.12., PC d337c8f7 syncrun join_hold / sync_ctl.sync_join_answer, Fassung A of 30.11.): signing in
// with the key compares both sides first (SA.restoreCheck = syncpair.joinQuestion). One side empty or the same counts:
// in at once, merged, nothing set aside. Data on both sides with other
// counts: {result: "join"} and nothing has changed here or at the box yet – the hold JOIN_HOLD {code, here, there,
// profile, other, at} keeps the question over a reload until joinAnswer: "merge" (this device's state set aside first,
// why "merge" – „Merged. [Undo]“ brings it back via sync_merged) or "" (cancel: the hold goes, nothing was sent, this
// device stays as it was). The hold holds the key like CODE does once signed in (the same G store, never sent).
export const JOIN_HOLD = "sync_join_hold";

export async function signin({ G, S, net, code: typed }) {
  // legal 12.12.: never to the box before Full Orbit is on and the age answered – the page's dimmed button is not the
  // only guard (the Enter key in the field went past it, scanner 12.12.)
  if (!(await (await import("./orbit.js")).isJoined(G))) return { result: "error", reason: "orbit" };
  let c;
  try { c = normRescue(typed); } catch (e) { return { result: "wrong" }; }
  const q = await SA.restoreCheck({ S, net, code: c });
  if (!q.ok) return q.reason === "nomatch" ? { result: "wrong" } : { result: "error", ...fail(q) };
  if (q.ask) {
    const meP = (await val(G, "profile")) || {}, thP = q.thereProfile || {};
    await put(G, JOIN_HOLD, { code: c, here: q.here, there: q.there, other: null, at: Date.now(),
      // PC sync_ctl.profile_differs: name or card back set on BOTH and different – this device's wins when merged
      profile: ["name", "back"].some(k => meP[k] && thP[k] && meP[k] !== thP[k]) });
    return { result: "join" };
  }
  // always merged without the question – never the rule's „mine“ for an empty vault: that is a takeover snap, and the
  // account's vault is never empty of what matters (*/devices, the shared key: kontobox 3b, 09.12.) – PC _seed_now
  return signedIn({ G, S, net, c, mode: "merge", q });
}

// -> the hold's question for the page ({here, there, profile, other}) | null
export async function joinHold({ G }) {
  const h = await val(G, JOIN_HOLD);
  return h?.code ? { here: h.here || {}, there: h.there || {}, profile: !!h.profile, other: h.other || null } : null;
}

// kind "merge" | "" (cancel). -> {result: "ok" | "cancelled" | "none" | "aside" (the copy failed: nothing joined, the
// question stays) | "wrong" | "error" (+retryAfter)}
export async function joinAnswer({ G, S, net, kind }) {
  const h = await val(G, JOIN_HOLD);
  if (!h?.code) return { result: "none" };
  if (kind !== "merge") { await G.del("settings", JOIN_HOLD).catch(() => {}); return { result: "cancelled" }; }
  const SP = await import("./syncpair.js");
  let mergedId;
  try { mergedId = (await S.setAside(SP.summary((await S.backup()).docs), "merge")).id; }
  catch (e) { console.warn("merge aside:", e); return { result: "aside" }; }
  const r = await signedIn({ G, S, net, c: h.code, mode: "merge" });
  if (r.result !== "ok") return r;   // the hold stays: the page asks again (the copy set aside stays in the list)
  await G.del("settings", JOIN_HOLD).catch(() => {});
  await put(G, "sync_merged", { id: mergedId, at: Date.now() });   // „Merged. [Undo]“ (devices.js jm-undo: bringBack)
  return r;
}

// the reason of a failed sign-in for the page (.144: never „No connection“ for a box answer)
const fail = r => ({ reason: r.reason || "error", ...(r.retryAfter ? { retryAfter: r.retryAfter } : {}), ...(r.until ? { until: r.until } : {}) });
async function signedIn({ G, S, net, c, mode, q = null }) {
  const r = await SA.restore({ G, S, net, code: c, mode, ...(q ? { seed: q.seed, salt: q.salt, main: q.main } : {}) });
  if (!r.ok) {
    if (r.reason === "nomatch" || r.reason === "code_wrong") return { result: "wrong" };
    return { result: "error", ...fail(r) };
  }
  await G.del("settings", REMOVED_NO).catch(() => {});
  // signed in again: the removal is over – its mark goes (kept, it stopped the sync at every start: shots run 08.12.)
  await G.del("settings", "identity_gone").catch(() => {});
  if (isGenerated(c)) await keep(G, c);
  else await dropOwn(G, net);   // an own code of before (KOPPELN-NEU §4): it opened the envelope once – now a generated one
  return { result: "ok" };
}

async function dropOwn(G, net) {
  const { code: fresh } = await SA.renewCode({ G, net, free: true });
  await keep(G, fresh);
  await put(G, OWN_DROPPED, true);
  await put(G, NEW_NOTE, { at: Date.now() });   // lead 08.12.: the same note as after the update (TEXTE.md), until „Got it“
}
export const ownCodeSeen = ({ G }) => G.del("settings", OWN_DROPPED).catch(() => {});

export async function keepCode({ G, net, code: typed }) {
  let c;
  try { c = normRescue(typed); } catch (e) { return "wrong"; }
  const o = await SA.seedSaltOf({ net, code: c });
  if (!o || o.seed !== (await SA.seed(G))) return "wrong";
  if (isGenerated(c)) await keep(G, c); else await dropOwn(G, net);
  return "ok";
}

// ---------- a new code, removing, deleting ----------
export async function newCode({ G, net }) {
  const { code: fresh } = await SA.renewCode({ G, net, free: true })   // if_t: the t read just now (box fcb433d)
    .catch(async e => {
      if (e?.kind === "key_wait") await put(G, KEY_WAIT, { until: Number(e.until) || Math.trunc(Date.now() / 1000) + (Number(e.retryAfter) || 60) });
      else await keepPending(G);
      throw e;
    });
  await keep(G, fresh);
  await G.del("settings", OWN_DROPPED).catch(() => {});
  for (const id of [KEY_WAIT, KEY_DUE, KEY_NEW]) await G.del("settings", id).catch(() => {});
  await put(G, UNNOTED, { at: Date.now(), renew: true });
  return { code: groups(normRescue(fresh)) };
}

// removing moves this ID to a new address (rekey): the kept code goes along – set anew there, so it still opens the
// account (box run 08.12.: without this the code „didn't fit“ any more after a removal). No code kept: nothing to move
export async function removeDevice({ G, net, id, known = null }) {
  // D (Oliver/legal a 09.12.2026): removing makes a NEW account key by itself – the box moves the old one along to the
  // new address and lets the next change through once (guard_free, 10 min). Not at once (no connection, the box
  // says wait): it comes by itself later (legal c1), the page says when (c2); until then the old one is valid
  const r = await SA.removeOne({ G, net, dev: id, known, free: true });
  if ((await SA.backupState({ G })).on) await freshKey({ G, net });
  return r;
}

// the new key after removing a device: made silently, the line „Your account key is new now …“ – or due later
async function freshKey({ G, net, now = () => Date.now() }) {
  try {
    const { code: fresh } = await SA.renewCode({ G, net, free: true });
    await keep(G, fresh);
    for (const id of [KEY_DUE, KEY_WAIT, NEW_NOTE, OWN_DROPPED]) await G.del("settings", id).catch(() => {});
    await put(G, KEY_NEW, { at: now() });
    await put(G, UNNOTED, { at: now(), renew: true });   // PC = web (legal r3): the note page with the new key until it is noted
    return true;
  } catch (e) {
    if (e?.kind !== "key_wait") await keepPending(G).catch(() => {});
    const at = e?.kind === "key_wait" ? (Number(e.until) || 0) * 1000 : now() + 5 * 60_000;   // offline: the next tries
    await put(G, KEY_DUE, { at: Math.max(at, now() + 60_000) });
    console.info("new key after removing:", e?.status ?? e?.kind ?? e);
    return false;
  } finally { if (typeof dispatchEvent === "function") dispatchEvent(new Event("bc-backup")); }
}
export const keyNewSeen = G => G.del("settings", KEY_NEW).catch(() => {});
// D state for the page: the hourly lock, the due key, the line after removing, the V2 note (keyshare)
async function dState(G) {
  const [w, due, kn, ren] = await Promise.all([val(G, KEY_WAIT), val(G, KEY_DUE), val(G, KEY_NEW), val(G, "sync_key_renewed_by")]);
  const waitUntil = Number(w?.until) > Date.now() / 1000 ? Number(w.until) : 0;
  return { waitUntil, keyDue: Number(due?.at) || 0, keyNew: !!kn, renewedBy: ren?.by ?? null, renewed: !!ren };
}
// legal e: a device in the list that wasn't there at the last „OK“ (the first look takes the list as seen)
export async function newDevices({ G, devices }) {
  const ids = devices.filter(d => !d.me && d.rid).map(d => String(d.rid));
  const seen = await val(G, SEEN_DEVS);
  if (!Array.isArray(seen)) { await put(G, SEEN_DEVS, ids); return []; }
  return devices.filter(d => !d.me && d.rid && !seen.includes(String(d.rid)));
}
export async function newDevicesSeen({ G, devices }) {
  await put(G, SEEN_DEVS, devices.filter(d => !d.me && d.rid).map(d => String(d.rid)));
  if (typeof dispatchEvent === "function") dispatchEvent(new Event("bc-backup"));
}

export async function deleteOnline({ G, S, net }) {
  const r = await SA.turnOff({ G, S, net, del: true, free: true });
  await forgetCode(G);
  // .143 (lead 10.12.): the old account's waits and notes go with it – a new account starts clean (no „again from hh:mm“
  // of the deleted one)
  // KEY_WAIT stays: the box allows delete + set up once an hour, its 429 decides (Oliver 10.12.)
  for (const id of [KEY_DUE, KEY_NEW, UNNOTED, NEW_NOTE, STALE, OWN_DROPPED, SEEN_DEVS, "sync_key_renewed_by"]) await G.del("settings", id).catch(() => {});
  return r;
}

// ---------- removed here / deleted elsewhere ----------
export async function removedAnswer({ G, S, yes }) {
  await forgetCode(G);   // Oliver 08.12.: on a removed device the code is not to be seen any more
  if (!yes) { await put(G, REMOVED_NO, true); return { next: "signin" }; }
  const gone = (await val(G, "identity_gone")) || {};
  // the answer, the note and „back to the first start“ go with the copy, before anything is deleted (L4b part 2)
  await (await import("./removal.js")).wipeHere({ S, G, kind: "removed", gone,
    // 0.9.15 k (legal 10.12., PC = web): removed by another device – the age answer goes too, the next start asks again;
    // „deleted elsewhere“ (emptyAfterDelete) and signing out here keep it
    then: { put: [{ id: "identity_gone", v: { ...gone, answered: true, wiped: true } }], del: ["setup", "orbit_age"] } });
  return { next: "setup" };
}

// .143 (Oliver 10.12. via lead, legal's wording; PC = web, performance .143): the account deleted on another device –
// no question any more. This device is emptied as soon as it learns it (it is online then); a copy stays 30 days under
// Settings › Data ([Bring back] there). The window then only says so, with [OK] (deletedNoteSeen). byName: the deleting
// device's name, read by the caller BEFORE the wipe (the device list goes with it)
export async function emptyAfterDelete({ G, S, byName = null }) {
  const d = (await val(G, "sync_deleted")) || {};
  await forgetCode(G);
  // the window's note and „the next start is a first start“ go with the copy, before anything is deleted (L4b part 2):
  // a reload in the middle finishes it at the next start, the window comes
  await (await import("./removal.js")).wipeHere({ S, G, kind: "removed", gone: { at: Date.now(), by: d.by ?? null, deleted: true },
    then: { put: [{ id: "sync_deleted", v: { ...(typeof d === "object" ? d : {}), answered: true, emptied: true, note: true, byName: byName || null } }], del: ["setup"] } });
}
export async function deletedNoteSeen(G) {
  const d = await val(G, "sync_deleted");
  if (d && typeof d === "object") await put(G, "sync_deleted", { ...d, note: false });
}
export const deletedByName = async G => (await val(G, "sync_deleted"))?.byName || null;

export async function emptiedAnswer({ G, S, empty }) {
  const d = (await val(G, "sync_deleted")) || {};
  await forgetCode(G);
  const answered = { id: "sync_deleted", v: { ...(typeof d === "object" ? d : {}), answered: true, emptied: !!empty } };
  // legal: always asked first – only the answer „empty“ makes a record; the record never answers for anyone (L4b part 2)
  if (empty) await (await import("./removal.js")).wipeHere({ S, G, kind: "removed", gone: { at: Date.now(), by: d.by ?? null, deleted: true },
    then: { put: [answered], del: ["setup"] } });
  else await G.put("settings", answered);
  return { emptied: !!empty };
}
