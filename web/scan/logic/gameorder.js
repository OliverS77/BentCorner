// The order of the games (ui/quickshell.py gameChoices + reorderGames): the ready ones first – in the user's own order
// (settings "game_order", the desktop's key) where they are in it, the rest by card count (most first); the others keep
// their place behind them. One function for every list of games (switch game, later multi-game – ports).
//   gameOrder(list, order, counts) -> the list sorted      moveGame(shownKeys, key, up) -> the new "game_order"
export const ready = g => g.status === "ready";

export function gameOrder(list, order = [], counts = {}) {
  const o = Array.isArray(order) ? order : [];
  const rank = g => (ready(g) && o.includes(g.key) ? o.indexOf(g.key) : o.length);
  return list.map((g, i) => ({ g, i })).sort((a, b) =>
    (ready(b.g) - ready(a.g)) || (rank(a.g) - rank(b.g)) ||
    (ready(a.g) ? (counts[b.g.key] || 0) - (counts[a.g.key] || 0) : 0) || (a.i - b.i)).map(x => x.g);
}

// reorderGames: from now on the shown order of the ready games applies (instead of "by card count") – the phone moves one
// place up or down (the desktop drags onto the edge of another)
export function moveGame(keys, key, up) {
  const i = keys.indexOf(key), j = up ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= keys.length) return [...keys];
  const out = [...keys];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
