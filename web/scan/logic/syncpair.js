// D (09.12.2026): the pairing code is gone – a new device signs in with the account key (account.js). What stays:
// summary / couple / bringBack / the join question / leaving. Before: Sync W4 (lead 06.11.2026): this phone joins the PC – the PC shows the sphere (its
// code below it), the phone reads it or the code is typed. No DOM; the page (pages/devices.js) asks first.
//
//   summary(docs)           what this device has that coupling replaces (backup() docs) -> {decks, lists, wishes,
//                           binders, friends, profile} – the page names the ones that aren't 0 (lead 06.11.)
//   couple({...})           replace: the whole database set aside (store.setAside), the synced documents dropped,
//                           the PC's identity as the sync seed, the switch on – the first exchange (sync.js) then
//                           fetches the PC's state. Merging both instead comes later (SYNC-PLAN §8).
//   bringBack({..., id})    the switch off (the online backup stays – it is the PC's), the set-aside synced documents
//                           back, the PC's identity gone from this device
import { watches } from "./synclog.js";

const SEED = "sync_seed";
function fail(code, message) { const e = new Error(message); e.code = code; return e; }
// coupling only in Full Orbit (Oliver/lead 07.11.: the sync and the online backup belong to it) – the page offers the
// switch first; this is the second check: outside it neither a code is shown nor joined (fail "orbit")
const fullOrbit = async G => (await import("./orbit.js")).level(await G.get("settings", "orbit").catch(() => null)) === "full";

export function summary(docs) {
  const out = { decks: 0, lists: 0, wishes: 0, binders: 0, friends: 0, cards: 0, profile: false };
  const friends = new Set();
  for (const d of docs || []) {
    // the collection (lead 07.11., like the desktop's „… und 412 Karten“): every copy counts
    if (d && d.g !== "*" && d.c === "items") out.cards += Math.trunc(Number(d.count ?? 1)) || 0;
    if (!d || !watches(d.g, d.c, d._k)) continue;
    if (d.c === "decks") out.decks++;
    else if (d.c === "lists" && d._k === "lists") out.lists += ["wish", "have", "custom"].reduce((n, k) => n + (d[k]?.length || 0), 0);
    else if (d.c === "lists" && d._k === "wishlist") out.wishes += d.items?.length || 0;
    else if (d.c === "lists" && d._k === "binders") out.binders += d.binders?.length || 0;
    else if (d.c === "friends") friends.add(d._k);
    else if (d.g === "*" && d._k === "profile") out.profile = !!d.v?.name;
  }
  out.friends = friends.size;
  return out;
}
export const isEmpty = s => !s.decks && !s.lists && !s.wishes && !s.binders && !s.friends;

// G = store("*"); S = {setAside, dropSynced, setSync} from store.js (tests: stand-ins)
// mode (lead/Oliver 06.11., three buttons only when BOTH have data – else automatic):
//   "theirs" keep the other device's state: this one's synced documents set aside, then dropped, the vault taken
//   "merge"  both: nothing dropped – the first exchange seeds this device's documents against the vault (a union)
//   "mine"   keep this device's state: nothing dropped – the first exchange sends it whole as a snap with takeover
//            (the others set theirs aside and take it 1:1; kinds the web doesn't keep pass through: sync.takeoverState)
// guard: what the server said about the protection code of the identity joined ({set, request} – vault/get, read while
// joining; library 07.11.): written with the identity, so the pages never offer „Set up code“ for a moment
// where the other device has one already. The old identity's own request mark goes.
export async function couple({ G, S, seed, summary: sum = null, mode = "theirs", guard = null }) {
  if (!(await fullOrbit(G))) throw fail("orbit", "coupling only in Full Orbit");   // nothing changed
  await (await import("./rekey.js")).goneSeen({ G });   // coupling again is the user's own act after „removed“
  await G.put("settings", { id: "sync_paired", v: true });   // another device has this identity (the delete page asks)
  if ((await G.get("settings", "sync_on"))?.v === true) throw fail("on", "this device syncs already");
  if (mode === "theirs") {
    await S.setAside(sum);
    await S.dropSynced(watches);   // friend data too: it comes from the vault (lead 07.11., like the desktop)
  }
  for (const d of await G.all("sync_ops")) await G.del("sync_ops", d.id);   // nothing of the old state travels
  await G.del("sync_state", "state");
  await G.del("settings", "sync_ver");
  for (const id of ["sync_deleted", "sync_restore", "sync_empty_later"]) await G.del("settings", id);   // a new start
  // F2 b (lead 11.11., PC = web: net/sync_ctl.py pops my_n on joining): the number/date of an earlier sync of this device
  // (alone it was „Device 1“) don't count in the ID joined – it takes join_n (next_n), else the largest + 1
  for (const id of ["sync_my_n", "sync_my_added", "sync_my_nick"]) await G.del("settings", id);   // + the nick (it takes join_nick)
  await G.put("settings", { id: SEED, v: seed });
  if (guard) await G.put("settings", { id: "sync_guard", v: { set: guard.set === true, request: guard.request || null, salt: guard.salt || null } });
  else await G.del("settings", "sync_guard");   // unknown: the first exchange says it (never invented here)
  await G.del("settings", "sync_guard_mine");
  // the online backup is on here now (performance's T2 finding, desk-joinfix): the switch and „asked“ as after setting
  // it up – else Settings showed it off (the card to turn it on, no delete, no „Lost your code?“) while syncing
  await G.put("settings", { id: "sync_backup", v: true });
  await G.put("settings", { id: "sync_asked", v: true });
  if (mode === "mine") await G.put("settings", { id: "sync_takeover_out", v: { at: Date.now(), device: "phone" } });
  else await G.del("settings", "sync_takeover_out");
  return S.setSync(true);
}

// „Web = Desktop“ (lead 07.11.): the sync goes off, the identity STAYS (sync_seed, no silent uncoupling) and so does
// this device's clock (it never goes back); the sync bookkeeping is reset so that turning it on again seeds the
// restored state against the backup – the collection's logs included (their shadow/seeded marks go, like rekey)
export async function bringBack({ G, S, id = null }) {
  await S.setSync(false);
  for (const d of await G.all("sync_ops")) await G.del("sync_ops", d.id);
  await G.del("sync_state", "state");
  await G.del("settings", "sync_ver");
  await G.put("settings", { id: "sync_seeded", v: false });
  for (const d of await G.all("sync_meta").catch(() => [])) {
    if (/^logs_(seeded|backup):/.test(d.id) || d.id.startsWith("logs_shadow:")) await G.del("sync_meta", d.id);
  }
  return S.takeBack(watches, id);   // that state (none: the newest); the current one is set aside first
}

// ---------- coupling when both devices have data (Oliver 06.11.; the desktop's syncrun._join_question) ----------
// counts {decks, lists, wishes, binders, friends, cards}: here from this device's documents (backup() docs), there from
// the vault's state (only read). Only one side with data: no question (empty here -> "theirs", empty there -> "mine").
export function hereCounts(docs) {
  const s = summary(docs);
  let cards = 0;
  for (const d of docs || []) if (d && d.c === "items" && d.g !== "*") cards += Math.trunc(Number(d.count ?? 1)) || 0;
  // friends: the accepted ones in the mailbox state (as the desktop counts them), else the friend files here
  const relay = (docs || []).find(d => d && d.g === "*" && d.c === "settings" && d._k === "relay");
  const ok = relay ? Object.values(relay.v?.friends || {}).filter(f => f?.status === "ok").length : null;
  return { decks: s.decks, lists: s.lists, wishes: s.wishes, binders: s.binders, friends: ok ?? s.friends, cards };
}
export const hasProfile = state => !!state?.present?.("*/profile", "me");
export async function thereCounts(state) {
  const L = await import("./synclogs.js");
  const out = { decks: 0, lists: 0, wishes: 0, binders: 0, friends: Object.values(state.view("*/friends")).filter(f => f.status === "ok").length, cards: 0 };
  const games = new Set(Object.keys(state.kinds).filter(c => !c.startsWith("*/")).map(c => c.slice(0, c.indexOf("/"))));
  for (const g of games) {
    out.decks += Object.keys(state.view(`${g}/decks`)).length;
    out.binders += Object.keys(state.view(`${g}/binders`)).length;
    out.lists += Object.keys(state.view(`${g}/lists`)).length;
    out.wishes += Object.keys(state.view(`${g}/wishcards`)).length;
    const lib = L.library(Object.fromEntries(L.KINDS.map(k => [k, state.view(`${g}/${k}`)])));
    out.cards += Object.values(lib).reduce((n, e) => n + (e.count || 0), 0);
  }
  return out;
}
const hasAny = c => Object.values(c).some(v => v > 0);
// -> {ask: true, here, there} when both have data (the page shows the three buttons), else {ask: false, mode}
// profile: the vault has a profile ("*/profile" me – it isn't counted). Then nothing goes up silently as "mine" (that is
// no choice of the user's): merged instead, so a back nobody chose here or an empty name never goes over the account's
// (lead 04.12.2026, PC = web: syncrun._join_question seeds against the server then; store.syncSeedFrom/joinedProfile)
export function joinQuestion(here, there, { profile = false } = {}) {
  if (!hasAny(there)) return { ask: false, mode: profile ? "merge" : "mine" };   // nothing in the vault yet: this device's state goes up
  // nothing here (a new device): merged without a question (Oliver 11.11., decision 4 extended) – the vault's state
  // comes all the same, and nothing is set aside (no empty „Beiseitegelegt“ line)
  if (!hasAny(here)) return { ask: false, mode: "merge" };
  // U6 (lead/Oliver 11.11., PC = web): the same counts on both sides – no question, merged (a union: nothing is lost
  // even if the contents differ after all)
  const keys = new Set([...Object.keys(here), ...Object.keys(there)]);
  if ([...keys].every(k => Number(here[k] || 0) === Number(there[k] || 0))) return { ask: false, mode: "merge" };
  return { ask: true, here, there };
}

// U5 (lead 11.11., PC = web; library's T5 pattern like forget.finish_pending): the joining device cancelled at the
// comparison after its protection code put it into the ID's list – it takes itself out (dev/leave). Before that a
// mark {seed, at} (the joined ID's seed: the leave is signed with it; the device key stays until then); offline the
// mark stays and the next start tries again. 200, „not in the list“ (403/404/410) or this device no longer registered
// there -> the mark and the device key go. Nothing else here changed: the old state and identity stay.
export const LEAVE_MARK = "sync_leave_pending";
export async function leaveJoined({ G, net, seed, DK }) {
  await G.put("settings", { id: LEAVE_MARK, v: { seed, at: Date.now() } });
  return retryLeave({ G, net, DK });
}
export async function retryLeave({ G, net, DK }) {
  const m = (await G.get("settings", LEAVE_MARK).catch(() => null))?.v;
  if (!m?.seed) return "none";
  let left = false;
  try { left = await DK.leave({ net, seed: m.seed }); }
  catch (e) { if (![403, 404, 410].includes(e?.status)) return "later"; }
  if (left) await DK.forget();   // its keys belonged to that ID now (legal: leaving, the keys go)
  await G.del("settings", LEAVE_MARK);
  return "done";
}
