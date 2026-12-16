// D (Oliver 12.11.2026, lead's rules to legal – PC = web, library desk-geraete3): a device taken out of its group loses
// its data. Two ways in:
//   "off"      this device signs itself out while other devices stay in the group (its own ✕, „Dieses Gerät abmelden“)
//   "removed"  another device removed it – the box answers 410 {moved, per_device} and there is no envelope for it
//              (rekey.movedAway: identity_gone.removed), or 410 {gone, by} (signed out by a named device)
// NOT (everything stays): the last device signing out (online backup kept or deleted), the group / online backup deleted
// on another device („Alles löschen, auch online“: plain 410 {gone} without by – identity_gone {by: null}), a declined
// join request, a restored backup of a removed identity.
// Order: anything unsent goes up first (the page: syncrunner.flush, when there is a connection), then ONE copy of
// everything that goes (store.makeRemovedCopy – 30 days, no codes or keys, deletes itself), only then the data goes
// (store.wipeRemoved). The note that says so is written into the emptied database (removed_note / identity_gone).
//
//   keepInCopy(doc)                 -> may this document go into the copy? (no ID, no mailbox keys, no friends' shared data)
//   wipes(gone)                     -> does this identity_gone mean „removed from the group“ (the data goes)?
//   wipeHere({S, G, kind, gone, then})  the copy + the decision (one record), then the data goes, then the note -> {id, until}
//   pendingWipe(G)                  -> identity_gone that should have wiped but didn't get to it (a closed tab) or null
import { isIdentity } from "./backupplan.js";
import { kindOf } from "./aside.js";

// friends' data the mailbox brings (theirs, valid while they share), the mailbox state and board keys, the device list,
// the inbox: never in the copy. Own friend files, notes and folders are this device's content: they go in.
const NO_COPY = new Set(["friends_shared", "friendboards", "relay", "devices", "inbox"]);
export function keepInCopy(d) {
  if (!d || typeof d.g !== "string") return false;
  if (isIdentity(d)) return false;   // the seed, sync bookkeeping, mailbox state, identity marks
  if (d.g === "*" && d.c === "settings" && /seed|key|secret|token|guard|code|rescue/i.test(String(d._k))) return false;
  return !NO_COPY.has(kindOf(d.g, d.c, d._k, d));
}

// only a mark written from 0.9.7 on (rekey.movedAway sets wipe) – an older „removed“ mark never deletes anything later
export const wipes = gone => !!gone && gone.wipe === true && !gone.wiped;

// then: what the caller writes after the data went ({ put: [settings objects], del: [settings ids] }) – it goes into the
// record with the copy BEFORE anything is deleted (L4b part 2): a reload in the middle loses neither the note nor the
// window; the next start finishes it (store.finishWipe)
export async function wipeHere({ S, G, kind = "off", gone = null, now = Date.now(), then = {} }) {
  const until = now + (S.REMOVED_DAYS ?? 30) * 86400 * 1000;
  const note = kind === "removed" ? { id: "identity_gone", v: { ...(gone || {}), at: gone?.at || now, wiped: true } }
    : { id: "removed_note", v: { at: now, until } };
  const job = { put: [note, ...(then.put || [])], del: then.del || [] };
  const copy = await S.makeRemovedCopy({ kind, keep: keepInCopy, now, then: job });   // throws when it couldn't be written: nothing deleted
  await S.wipeRemoved();   // works from the record: the data goes, then the note and the caller's settings, then the record
  return copy;
}

export async function pendingWipe(G) {
  const gone = (await G.get("settings", "identity_gone").catch(() => null))?.v || null;
  return wipes(gone) ? gone : null;
}
