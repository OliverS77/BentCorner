// Friends from files (web F1, ports 02.11.2026) – the records in store.global "settings" beside the Orbit level:
//   {id: "profile", v: {id, name, back}}      the desktop's settings["profile"] (system/userprofile.ensure): ID 32 hex
//                                             forever, name ≤ 40; back = the card back's text (logic/backs.js,
//                                             #/profile/back), null = the default back (as the desktop shows it)
//   {id: "friend_notes", v: {fid: note}}      the desktop's settings["friend_notes"] (the "Note" tab)
//   {id: "friends_blocked", v: [{id, name, t}]}  web only (legal 02.11.): friend IDs whose files this device no longer
//                                             accepts – local, nobody is notified, nothing goes to a server
//   v.new_back = true                         web only, never synced (syncops: name, back, id): the back is still the
//                                             one a new user got on the first install (pages/setup.js) – not chosen
// Pure – the page reads and writes the records (no DOM, no storage here).
import { NEW_USER_BACK } from "./backs.js";
export const COLL = "settings";
export const NAME_MAX = 40, NOTE_MAX = 2000;

const hex32 = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
const cut = (s, n) => [...String(s ?? "").trim()].slice(0, n).join("");

// the stored profile or null (not created yet) – userprofile.get
export function profile(rec) {
  const p = rec?.v;
  return p && typeof p.id === "string" && p.id ? { id: p.id, name: cut(p.name, NAME_MAX), back: p.back ?? null } : null;
}

// the profile with a new name -> the record (the ID is made once and stays forever) – userprofile.ensure
export function withName(rec, name, newId = hex32) {
  const p = profile(rec) || { id: newId(), name: "", back: null };
  return { id: "profile", v: { ...p, name: cut(name, NAME_MAX), ...(rec?.v?.new_back === true ? { new_back: true } : {}) } };
}

// the profile with a new card back (the text as logic/backs.js writes it; null = the default) -> the record – the ID
// stays, a missing profile is made like userprofile.ensure(settings, back=…); a back set here is chosen (no new_back)
export function withBack(rec, back, newId = hex32) {
  const p = profile(rec) || { id: newId(), name: "", back: null };
  return { id: "profile", v: { ...p, back: typeof back === "string" && back ? back : null } };
}

// the first install's profile (lead 04.12.2026): Sternennacht, stored once, marked as not chosen
export const newUser = (newId = hex32) => ({ id: "profile", v: { id: newId(), name: "", back: NEW_USER_BACK, new_back: true } });

// joining another device (the first exchange seeds this device's state against the vault, store.syncSeedFrom): what
// nobody chose here never goes over the profile the others have – no back (null, never chosen: lead 04.12.2026) or a
// Sternennacht a first install put here (new_back) takes the vault's back, an empty name the vault's name. vault = the
// vault's "me" entry or null (nothing there yet: this device's own profile goes up as it is – a new user's start).
// -> the profile's v without the mark (once: the mark goes); unchanged: the same object
export function joinedProfile(v, vault) {
  if (!v) return v;
  const mark = v.new_back === true;
  const { new_back, ...out } = v;
  if (vault) {
    if (!out.back || (mark && out.back === NEW_USER_BACK)) out.back = vault.back ?? null;
    if (!String(out.name ?? "").trim() && vault.name) out.name = vault.name;
  }
  return mark || (out.back ?? null) !== (v.back ?? null) || out.name !== v.name ? out : v;
}

// ---------- notes ----------
export const note = (rec, fid) => String(rec?.v?.[fid] ?? "");
export function withNote(rec, fid, text) {
  const v = { ...(rec?.v || {}) };
  const s = String(text ?? "").slice(0, NOTE_MAX);
  if (s.trim()) v[fid] = s; else delete v[fid];
  return { id: "friend_notes", v };
}

// ---------- blocked friend files ----------
export const blocked = rec => (Array.isArray(rec?.v) ? rec.v.filter(x => x && typeof x.id === "string") : []);
export const isBlocked = (rec, fid) => !!fid && blocked(rec).some(x => x.id === fid);
export function withBlocked(rec, fid, name, now = Date.now() / 1000) {
  const v = blocked(rec).filter(x => x.id !== fid);
  v.push({ id: fid, name: cut(name, NAME_MAX), t: Math.floor(now) });
  return { id: "friends_blocked", v };
}
export const withUnblocked = (rec, fid) => ({ id: "friends_blocked", v: blocked(rec).filter(x => x.id !== fid) });

// ---------- sorting and folders (qtrade_friends.friendGroups / railMenu / newFriendFolderNamed) ----------
// The desktop's settings keys as records: {id: "friend_sort", v: "name"|"recent"|"cards"}, {id: "friend_sort_rev", v: bool},
// {id: "friend_folders", v: [name, …]}, {id: "friend_folders_closed", v: [folder, …]}. The friend's own folder is d.folder.
// "General" (folder "") always exists and has no heading; there are no predefined folders.
export const SORTS = ["name", "recent", "cards"];
export const sortOf = rec => (SORTS.includes(rec?.v) ? rec.v : "name");   // default: alphabetical
export const cardCount = d => (d.cards || []).reduce((s, c) => s + (Array.isArray(c) && c.length > 4 ? parseInt(c[4], 10) || 1 : 0), 0);
const strs = rec => (Array.isArray(rec?.v) ? rec.v.filter(f => typeof f === "string" && f) : []);
export const folders = rec => ["", ...new Set(strs(rec))];

// sorted(friends, key, reverse=rev) – Python's sort: stable, equal ones keep their order also when reversed; names
// compared like str.lower() (code points, not the locale)
export function sortFriends(friends, sort = "name", rev = false) {
  const key = sort === "recent" ? d => -(d.imported || 0) : sort === "cards" ? d => -cardCount(d) : d => String(d.name || "").toLowerCase();
  const cmp = (a, b) => { const x = key(a), y = key(b); return x < y ? -1 : x > y ? 1 : 0; };
  return [...friends].sort((a, b) => (rev ? -cmp(a, b) : cmp(a, b)));
}

// [{folder, open, count, friends}] – General first, then the folders in the order they were made; a friend whose
// folder no longer exists counts as General
export function groups(friends, { sort = "name", rev = false, folders: fl = [""], closed = [] } = {}) {
  const shut = new Set(closed), fr = sortFriends(friends, sort, rev);
  return fl.map(f => {
    const members = fr.filter(d => (fl.includes(d.folder || "") ? d.folder || "" : "") === f);
    return { folder: f, open: !shut.has(f), count: members.length, friends: members };
  });
}

// a new folder -> the record, or null (empty or already there)
export function withFolder(rec, name) {
  const n = cut(name, NAME_MAX), fl = strs(rec);
  return n && !fl.includes(n) ? { id: "friend_folders", v: [...fl, n] } : null;
}
// renameFriendFolderTo: null when the new name is empty, taken or the old one unknown (the friends move with it – the page)
export function withFolderRenamed(rec, old, name) {
  const n = cut(name, NAME_MAX), fl = strs(rec);
  return old && n && !fl.includes(n) && fl.includes(old) ? { id: "friend_folders", v: fl.map(f => (f === old ? n : f)) } : null;
}
export const withoutFolder = (rec, name) => ({ id: "friend_folders", v: strs(rec).filter(f => f !== name) });
export function withToggled(rec, folder) {
  const s = new Set(Array.isArray(rec?.v) ? rec.v.filter(f => typeof f === "string") : []);
  if (s.has(folder)) s.delete(folder); else s.add(folder);
  return { id: "friend_folders_closed", v: [...s].sort() };
}

// ---------- friends over all games (qtrade_friends.friends, Mehrspiel d) ----------
// the desktop's games.SHORT – the chip on a friend from another game
export const SHORT = { mtg: "MTG", pokemon: "PKM", yugioh: "YGO", lorcana: "LOR" };
// byGame: {game: [friend docs]} -> every friend once: the open game's file first (its order), then the other games'
// -> [{...doc, home: the game of the doc shown, games: [their games, the open one first], other: not in the open game}]
export function acrossGames(byGame, cur) {
  const out = new Map();
  for (const [g, docs] of [[cur, byGame[cur] || []], ...Object.entries(byGame).filter(([g]) => g !== cur)])
    for (const d of docs || []) {
      if (!d?.id) continue;
      const e = out.get(d.id);
      if (e) { if (!e.games.includes(g)) e.games.push(g); }
      else out.set(d.id, { ...d, home: g, games: [g], other: g !== cur });
    }
  return [...out.values()];
}

// the ID a parsed friend file carries (only Bent°Corner files have one; CSV/text get a new one on import)
export const fileId = parsed => (parsed?.kind === "bentcorner" ? String(parsed.data?.id || "") : "");

// a file name for the own trade file ("Oliver.bentcorner"; nothing a file system minds)
export const fileName = name => `${cut(name, NAME_MAX).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").replace(/^\.+/, "") || "Bent°Corner"}.bentcorner`;
