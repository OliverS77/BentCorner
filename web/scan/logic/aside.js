// What may be set aside (coupling, 90 days without sync) – legal 07.11.2026: what friends shared through the mailbox
// never goes aside and never comes back with "bring back"; when a friend takes something back it must be gone
// everywhere. That is their lists/libraries (friends documents with source "relay") and their board keys (the relay
// state's friends[*].boards). Friend files I imported myself stay: they are mine. Pure – store.js uses it.
//
// Trades (legal 07.11., lead): price alerts per list and trade offers go aside and come back like decks – an offer
// brought back is only this device's record again, nothing is sent to a friend by itself (offers.js never sends on its
// own). Open tickets (store.global "pending_trades") go aside only to be looked at and deleted, never brought back, and
// only as the own record of the trade – exactly the desktop's copy (performance desk-asidetrades): {id, partner: the
// friend's NAME as text, give, get: the first 6 fields of each row [set, nr, lang, foil, count, name], money: cents
// (+ I pay, - I get), t} (+ game: the web keeps one store for all games). No keys, no addresses, no mailbox ids: the
// whole ticket object, the partner's profile id (partner = [id, name]) and „foreign“ are dropped.
export const isTicket = d => !!d && d.g === "*" && d.c === "pending_trades";
const scalar = x => (x === null || ["string", "number", "boolean"].includes(typeof x) ? x : null);
const rows6 = rows => (Array.isArray(rows) ? rows : []).filter(Array.isArray).map(r => r.slice(0, 6).map(scalar));
export function ticketOnly(d) {
  const partner = Array.isArray(d.partner) ? d.partner : ["", ""];
  const m = Math.trunc(Number(d.ticket?.m || 0)) || 0;
  // the direction from the issuer (ticket.f) – the partner's id is only used here, never kept
  const money = m && String((d.ticket?.f || [])[0] || "") === String(partner[0] || "") ? -m : m;
  const out = { g: d.g, c: d.c, _k: d._k, id: String(d.ticket?.id ?? d.id), game: d.game, partner: String(partner[1] || ""),
                give: rows6(d.give), get: rows6(d.get), money, t: d.t || 0 };
  if (d._t !== undefined) out._t = d._t;
  return out;
}
//
// „Web = Desktop“ (lead 07.11., docs/web/aside-kinds.json – one list for both, tested on both sides): what comes back
// (RESTORE: decks, lists, wishlist, binders, the collection with its logs, bookings, trade offers, profile, price and
// list alerts – on the web since web-preisalarme 16.12.2026), what is only looked at (VIEW_ONLY: open tickets), what never goes aside nor comes
// back (NEVER: friend data of every kind – shared, imported, notes, folders –, the mailbox state, devices, inbox).
// kindOf maps the web's documents onto those names; anything not named goes aside as before and stays as it is.
export const RESTORE = new Set(["decks", "lists", "wishlist", "binders", "collection", "logs", "bookings", "offers", "profile",
  "price_alarms", "list_alarms"]);
export const VIEW_ONLY = new Set(["pending"]);
export const NEVER = new Set(["friends_shared", "friendboards", "friendlibs", "friendnotes", "friendfolders", "relay", "devices", "inbox"]);
const LISTS = { lists: "lists", wishlist: "wishlist", binders: "binders" };
const GAME_COLL = { decks: "decks", items: "collection", hidden: "collection", sessions: "logs", bookings: "bookings" };
const GLOBAL_SETTINGS = { profile: "profile", relay: "relay", friend_notes: "friendnotes", friend_folders: "friendfolders",
  price_alarms: "price_alarms", list_alarms: "list_alarms" };
export function kindOf(g, c, k, d = null) {
  if (g === "*") {
    if (c === "offers") return "offers";
    if (c === "pending_trades") return "pending";
    if (c === "settings") return GLOBAL_SETTINGS[k] || null;
    return null;
  }
  if (c === "lists") return LISTS[k] || null;
  if (c === "friends") return d?.source === "relay" ? "friends_shared" : "friendlibs";
  if (c === "friend_decks") return "friends_shared";   // decks friends share with me: like their lists, never set aside or copied
  return GAME_COLL[c] || null;
}
export function ownOnly(docs) {
  return (docs || []).filter(d => d && !NEVER.has(kindOf(d.g, d.c, d._k, d))).map(d => (isTicket(d) ? ticketOnly(d) : d));
}

// bring back: exactly the RESTORE kinds are replaced (the current ones of those kinds go, the set-aside ones come) –
// open tickets, friend data and the mailbox state stay as they are now. (The parameter is kept for the callers.)
export const restorable = () => (g, c, k) => RESTORE.has(kindOf(g, c, k));
// taking another device's state (coupling „keep the other's“, a takeover – lead 07.11., like the desktop): friend data
// comes from the vault's state like everything synced; this device's is neither set aside (legal) nor kept – it hangs on
// the OLD identity, and nothing of it may wander into the shared one (syncpair.couple / syncrunner takeAll drop it)

// the open tickets of a set-aside state (only to look at) / that state's file without one of them (deleted)
export const ticketsOf = file => ((file && file.docs) || []).filter(isTicket).map(d => ({ id: String(d._k ?? d.id), game: d.game,
  t: d.t || 0, partner: typeof d.partner === "string" ? d.partner : "", give: d.give || [], get: d.get || [], money: d.money || 0 }))
  .sort((a, b) => a.t - b.t);
export function withoutTicket(file, ticketId) {
  const docs = (file.docs || []).filter(d => !(isTicket(d) && String(d._k ?? d.id) === String(ticketId)));
  return { ...file, docs, count: docs.length };
}
