// The off-switches (Oliver via Gordon/lead 16.11.2026: "a switch really switches off"): /dl/games-off.json is flat as
// before – {<game>: {de, en}, …} = these games are off – and carries beside them (owner.py, performance 16.11.)
//   "images_off": {<game>: {de, en}}   only these games' card images are off (the data stays); gone when on again
// (a file with "games_off": {…} reads too.)
// Off = nothing of it is fetched – not from our mirror, not from the source – the placeholder instead. The last state
// read is kept on the device: a list that can't be read (offline, an error) changes nothing – off stays off, never
// "everything on" (legal 16.11.). The service worker gets the same state (sw.js: it answers 410 itself and never hands
// out its image cache for such a game).
// The web's own switch (Oliver 12.12.2026, one switch per platform): /dl/games-off-web.json, the same form, read beside
// the shared file. What counts here is BOTH lists together – the web file can only switch off more, never switch on what
// the shared file switches off. Each list is kept on its own: one that can't be read (missing, broken, offline) keeps
// its last state, the other one still counts. The shared file is untouched (older web versions read every unknown key
// in it as a game).
// No DOM, no network here: the pages, SCAN° and the tests share these rules.
const KEY = "bc-off", KEY_WEB = "bc-off-web";
const ls = () => { try { return globalThis.localStorage || null; } catch (e) { return null; } };
const plain = o => (o && typeof o === "object" && !Array.isArray(o) ? o : {});

// the file's content -> {games, images}: every key but "images_off" (and "games_off") is a game that is off
export function parse(j) {
  const o = plain(j);
  const games = "games_off" in o ? plain(o.games_off) : Object.fromEntries(Object.entries(o).filter(([k, v]) => k !== "images_off" && v && typeof v === "object"));
  return { games, images: plain(o.images_off) };
}

const none = () => ({ games: {}, images: {} });
const read = key => { try { const s = ls()?.getItem(key); if (s) return parse(JSON.parse(s)); } catch (e) { /* nothing kept yet */ } return none(); };
// both lists together; where both name a game, the shared list's reason is shown
const both = (a, b) => ({ games: { ...b.games, ...a.games }, images: { ...b.images, ...a.images } });
let shared = read(KEY), web = read(KEY_WEB);
let st = both(shared, web);
const listeners = new Set();

export const state = () => st;
function keep(key, part) {
  try { ls()?.setItem(key, JSON.stringify({ games_off: part.games, images_off: part.images })); } catch (e) { /* private mode: this session only */ }
  st = both(shared, web);
  for (const fn of listeners) { try { fn(st); } catch (e) { /* a listener's own trouble */ } }
  return st;
}
// a fresh list from the server replaces the kept one (also when it is empty: switched on again) – the shared file …
export function set(j) { shared = parse(j); return keep(KEY, shared); }
// … and the web's own file
export function setWeb(j) { web = parse(j); return keep(KEY_WEB, web); }
// is this what a list file looks like? (an object – a broken or foreign answer must not read as "nothing off")
export const isList = j => !!j && typeof j === "object" && !Array.isArray(j);
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

// A 410 for a game's data while no list names it (the server's off-<game> flag, nginx; pokemon-410 16.12.2026): the
// game is off for THIS session only – not kept, no reason text of its own (that only comes with a list). The next start
// asks again: a game the server serves again is simply back.
const gone = new Set();
export function setGone(key) {
  if (!key || gone.has(key)) return st;
  gone.add(key);
  for (const fn of listeners) { try { fn(st); } catch (e) { /* a listener's own trouble */ } }
  return st;
}

export const gameOff = key => !!st.games[key] || gone.has(key);
export const imagesOff = key => gameOff(key) || !!st.images[key];
export const why = key => st.games[key] || st.images[key] || null;
// the games whose images are not shown (for the service worker)
export const blocked = () => [...new Set([...Object.keys(st.games), ...Object.keys(st.images), ...gone])];

// which game an image address belongs to (our mirror's folders and the sources' hosts) – "" = not a card image we know
export function gameOfUrl(url) {
  let u;
  try { u = new URL(String(url), "https://bentcorner.app/"); } catch (e) { return ""; }
  const h = u.hostname, p = u.pathname;
  if (h === "cards.scryfall.io" || /(^|\.)scryfall\.(io|com)$/.test(h)) return "mtg";
  if (/(^|\.)tcgdex\.(net|dev)$/.test(h) || h === "images.pokemontcg.io" || p.startsWith("/dl/tcgdex/")) return "pokemon";
  if (/(^|\.)ygoprodeck\.com$/.test(h)) return "yugioh";
  const m = /^\/dl\/(?:packs|web|img)\/(mtg|pokemon|yugioh|lorcana)\//.exec(p);
  return m ? m[1] : "";
}
// hosts the web app never asks for a card image, whatever the lists say: the sources we mirror (legal G18 – no way
// round the mirror)
export const neverHost = url => { try { return /(^|\.)tcgdex\.(net|dev)$|^images\.pokemontcg\.io$|(^|\.)ygoprodeck\.com$/.test(new URL(String(url), "https://bentcorner.app/").hostname); } catch (e) { return false; } };

// may this image address be asked for? data:/blob: (the app's own pictures) always
export function allowed(url) {
  if (!url) return false;
  if (/^(data|blob):/i.test(String(url))) return true;
  if (neverHost(url)) return false;
  const g = gameOfUrl(url);
  return !(g && imagesOff(g));
}
// the address when it may be asked for, else "" (every page shows its placeholder for "")
export const gate = url => (allowed(url) ? String(url) : "");
