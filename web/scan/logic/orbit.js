// Bent°Corner Orbit in the web app – port of system/orbit.py (Oliver, 2026-10-29), no DOM.
//   core   Core        everything stays with you – no prices are fetched
//   near   Near Orbit  you only fetch something: prices – nothing of yours goes out
//   full   Full Orbit  you share: friends, trading and (if you turn it on) the online backup, end-to-end encrypted
// Card data, card images and updates are NOT part of Orbit – they come in every level.
// Kept in the global store as { id: "orbit", level, asked }. Nobody is ever moved up to Full Orbit silently: only
// choose() does that, and only on the user's own choice. Without a choice yet the web app stands in Near Orbit –
// it has always loaded the day's prices, and that is what the privacy policy (7a.) says.

export const LEVELS = ["core", "near", "full"];
export const NAMES = { core: "Core", near: "Near Orbit", full: "Full Orbit" };
// the desktop's sentences word for word (i18n/shared.txt) – the web differs only where it really does less
export const LINES = {
  core: "Your collection stays with you.",
  near: "You only fetch something: prices. Nothing from your collection goes out.",   // web: no marketplaces yet
  full: "You share what you choose: lists, binders or your library go end-to-end encrypted only to your friends.",
};
export const SHORT = { core: "Your collection stays with you.", near: "You only fetch.", full: "You share – encrypted." };
export const POINTS = {
  core: ["No prices", "No friends"],   // web: "stays with you" is the line already (lead 03.11.: not three times)
  near: ["Prices", "No friends"],   // web: marketplaces and price alerts come later (lead 02.11.)
  // with the mailbox in the web (ports, 0.9.7) – E2E only where true; tickets go through the mailbox in the same update
  full: ["+ Friends & trading", "Share lists, binders, decks and trade tickets end-to-end encrypted"],
};
// the shared line under the levels – only Full Orbit shares something; Magic card images come straight from Scryfall
// (it sees the IP address), the others through our own mirror (legal 04.11., privacy policy 7a.)
export const FOOTS = {
  core: "Magic card images come straight from Scryfall, which sees your IP address; other card images come from our server.",
  near: "Magic card images come straight from Scryfall, which sees your IP address; other card images come from our server.",
  full: "What you share through the mailbox is end-to-end encrypted. Magic card images come straight from Scryfall, which sees your IP address; other card images come from our server.",
};
// what leaves the device – the web app's prices come from our server only (not MTGJSON/Cardmarket like the desktop)
export const OUT = {
  core: "Nothing from your collection leaves the device.",
  near: "Prices once a day from our server – it sees your IP address like any website, but nothing from your collection.",
  full: "On top: a random ID at the Bent°Corner mailbox and end-to-end encrypted parcels only to your friends – " +
        "the server can't read them.",
};
// the slider's one shared line (the desktop's FOOT, always the same – nothing changes under the columns): the web's
// honest version, card data and prices come from our server
export const FOOT = FOOTS.full;
export const LEAVE = "Leaving Full Orbit deletes your shared lists, binders and decks from the server, and your friends " +
  "delete their copy. Your friends and your ID stay – switch back any time.";
export const DEFAULT = "near";

// the stored record -> the level ("near" without a valid choice)
export function level(rec) {
  return LEVELS.includes(rec?.level) ? rec.level : DEFAULT;
}

// prices, price history and price alerts: from Near Orbit on
export const pricesOn = rec => level(rec) !== "core";
// friends, trading, online backup: only in Full Orbit (the backup on top needs its own opt-in, SYNC-PLAN §2)
export const shareOn = rec => level(rec) === "full";

// Web-B (Oliver 06.11.2026, like desktop v0.9.7.56): what may be SHOWN, not only fetched.
// Card prices (market values) only from Near Orbit on – in Core no price appears anywhere (library, card, search,
// decks, binders, scan, logs, shares, exports); money the user typed himself (trade money, spent on packs) stays.
export const pricesShown = rec => level(rec) !== "core";
// friends and trade tickets (image, camera, mailbox) only in Full Orbit – saved friends stay, only hidden
export const friendsShown = rec => level(rec) === "full";
// friends by FILE (a friend's trade file in, "my trade file" out): off in every level (Oliver 06.11.) – switched off,
// not removed, so it can come back. Ticket images are not this (they follow friendsShown).
export const FILE_FRIENDS = false;
// exports in Core: the price columns stay (other programs read them), empty – the stored eur of a copy is a market
// value too (desktop collection.export_csv, legal 06.11.)
export const withoutPrices = (groups, rec) => pricesShown(rec) ? groups
  : groups.map(g => ({ ...g, eur: null, eur_foil: null, price: null }));

// leaving Full Orbit needs the "Leave" under the levels (the consequence belongs right there)
export const leaving = (rec, lv) => level(rec) === "full" && lv !== "full";

// Age (legal 2026-11-03, Oliver"s OK): turning on Full Orbit needs a one-time confirmation inline under the levels –
// no date of birth, nothing to the server. Kept only on this device in the global store as
// { id: "orbit_age", v: { ok: true, t } } (desktop: settings["orbit_age"], the same for the sync later).
// Who is on Full Orbit already confirms once the next time the levels are open; until then everything keeps running.
export const AGE = "I'm at least 13. If under 18: my parents agree.";   // legal 05.12. word for word
// the grey line right under it (legal 03.11., plain words – Oliver)
export const AGE_NOTE = "We can't check your age, so we ask only once. Your answer stays on your device.";
export const ageOk = rec => rec?.v?.ok === true;
export const withAge = (now = Date.now() / 1000) => ({ id: "orbit_age", v: { ok: true, t: Math.trunc(now) } });
// the confirmation row is shown: Full Orbit tapped (or already on) and not confirmed yet
// legal 12.12.2026 (0.9.14): what creates or joins an account (and what else needs it) may reach the box only in Full
// Orbit with the age answered on this device – one check for all of them. G: the global store (get("settings", id))
export const joined = (rec, ageRec) => level(rec) === "full" && ageOk(ageRec);
export async function isJoined(G) {
  return joined(await G.get("settings", "orbit").catch(() => null), await G.get("settings", "orbit_age").catch(() => null));
}
export const FULL_ORBIT_PAGE_ID = "#/settings/full-orbit/id";   // the same page for „Take an ID“ (legal 12.12.: its own first line, „Back“)
export const FULL_ORBIT_PAGE = "#/settings/full-orbit";   // the slim page with the switches (pages/settings.js); back = where one came from
// Full Orbit without the age answer: the same slim page, only legal's sentence and the 13+ block (legal 12.12.2026)
export const AGE_PAGE = "#/settings/full-orbit/age";
export const needsAge = (rec, ageRec, picked = null) => !ageOk(ageRec) && (picked === "full" || level(rec) === "full");

// the user's own choice -> the new record (or null if the level is unknown)
export function choose(rec, lv) {
  if (!LEVELS.includes(lv)) return null;
  return { ...(rec || {}), id: "orbit", level: lv, asked: true };
}

// ---------- bib-teilen (Oliver 16.12.2026 via Gordon, legal 16.12. Nachtrag; PC system/orbit.py NEW_USER_LIBRARY) ----------
// A NEW user shares the library with the friends they accept: the setup's real first install (setup.firstInstall)
// stores these once – never over a stored share_library (also not over "off"; no record = off, as before). "auto" marks
// the default until someone touches the switch (logic/sharing.js setItem/answer) or the device joins an account
// (libraryJoin, logic/syncrunner.js). The sentence at the Full Orbit choice (orb_lib) only while the library is shared.
export const NEW_USER_LIBRARY = { share_library: true, share_library_confirmed: true, share_library_auto: true };
const libGet = async (G, id) => (await G.get("settings", id).catch(() => null))?.v;
// -> true if stored now (a first install without any library record)
export async function newUserLibrary(G) {
  if ((await G.get("settings", "share_library").catch(() => null)) != null) return false;
  for (const [id, v] of Object.entries(NEW_USER_LIBRARY)) await G.put("settings", { id, v });
  return true;
}
// the first exchange of this device: the account's first device keeps the default; joining an account that already has
// data (an existing user, whose choice isn't known here) switches the untouched default off – never on. -> changed?
export async function libraryJoin(G, existing) {
  if ((await libGet(G, "share_library_auto")) !== true) return false;
  if (G.del) await G.del("settings", "share_library_auto"); else await G.put("settings", { id: "share_library_auto", v: false });
  if (existing) await G.put("settings", { id: "share_library", v: false });
  return true;
}
// the hook in the exchange (logic/syncrunner.js seedNow / takeAll): only before this device's first seed (sync_seeded);
// ver = the vault's version as fetched – > 0: the account had data before this device came
export async function libraryOnSeed(G, ver) {
  if ((await G.get("settings", "sync_seeded").catch(() => null))?.v === true) return false;
  return libraryJoin(G, Number(ver) > 0);
}
// the library goes to friends (the same rule as the parcel, sharing.contents): the records' values
export const libShared = (lib, paused) => lib === true && !paused;
export async function libSharedNow(G) {
  return libShared(await libGet(G, "share_library"), await libGet(G, "share_library_paused"));
}
