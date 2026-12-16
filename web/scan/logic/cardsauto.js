// „Karten aktuell halten“ in the web (Oliver 17.11.2026 via Gordon/lead; plan labs/_ports/karten-aktuell-web-PLAN.md;
// the desktop: desk-mtgcatchup, switch cards_auto). The switch „Always keep cards up to date automatically“ – in the web
// ON at the start (the desktop: off; docs/FASSUNGEN-UNTERSCHIEDE.md), kept only on this device as
// { id: "cards_auto", v: false } (no record = on).
//   ON   as before: the web takes the server's list (/dl/web/manifest.json) as it is – new card data loads by itself at
//        the next start or game switch.
//   OFF  the web HOLDS the files it took last ({ id: "cards_held", v: { files } } – the list's entries per key): the
//        server's newer entries are only counted („Magic: new cards · about 110 MB“) until „Load new sets“ or the switch
//        takes them. What a game needs to run always loads: a game with nothing held, and a game whose held files are
//        not (all) on this device any more – it takes the current list without asking.
// Pure – no DOM, no store, no network (gamedata.js does those).
export const isOn = rec => rec?.v !== false;
// ON on mobile data / with data saver (lead/legal 30.11.2026): when the browser SAYS so (navigator.connection: saveData,
// or type "cellular") and what would load now – all games together – is more than 20 MB, ON holds like OFF: nothing loads
// until a tap, the line with the size shows. Exactly 20 MB still loads. A browser that says nothing (no connection – Safari,
// Firefox): loads as before. The connection is only read here, never stored or sent.
export const BIG = 20e6;
export const thrifty = conn => !!conn && (conn.saveData === true || conn.type === "cellular");
export const holds = ({ on, thrifty: t, bytes }) => !on || (!!t && Number(bytes) > BIG);
export const gameOf = key => String(key).split("/")[0];
const same = (a, b) => !!a && !!b && a.path === b.path && (a.sha256 || "") === (b.sha256 || "");
export const heldGames = held => new Set(Object.keys(held || {}).map(gameOf));

// what the server's list has newer than what is held, per game: { games: { game: { bytes, keys } }, bytes }
// bytes = the sizes of the changed files as the list gives them (the gz size where there is one – what is downloaded)
export function pending(cur, held) {
  const games = {}, mine = heldGames(held);
  for (const [k, e] of Object.entries(cur || {})) {
    const g = gameOf(k);
    if (!mine.has(g) || same(e, held[k])) continue;
    (games[g] ||= { bytes: 0, keys: [] }).keys.push(k);
    games[g].bytes += Number(e?.size) || 0;
  }
  return { games, bytes: Object.values(games).reduce((n, x) => n + x.bytes, 0) };
}

// the list the app works with while the switch is off: the held entries of the games in `hold`, the server's for the rest
export function effective(cur, held, hold) {
  const out = { ...(cur || {}) };
  for (const [k, e] of Object.entries(held || {})) if (hold.has(gameOf(k))) out[k] = e;
  return out;
}

// take the server's entries: all games (games = null) or only these – the held entries of the others stay
export function accept(cur, held, games = null) {
  const take = games ? new Set(games) : null, out = {};
  for (const [k, e] of Object.entries(held || {})) if (take && !take.has(gameOf(k))) out[k] = e;
  for (const [k, e] of Object.entries(cur || {})) if (!take || take.has(gameOf(k))) out[k] = e;
  return out;
}

// the line's words: Magic gets single cards between sets („new cards“), the others whole sets („new sets“)
export const kindOf = game => (game === "mtg" ? "cards" : "sets");
// MB as the desktop writes them: whole numbers, at least 1
export const mb = bytes => String(Math.max(1, Math.round((Number(bytes) || 0) / 1e6)));
