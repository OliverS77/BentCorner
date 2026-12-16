// The game keys a friend's data may name (review H2-4/H2-5, 08.11.; the PC's games.GAMES): tickets, lists, deltas and
// board keys never carry a free string here – it would become a store namespace no page shows (or "*" = the global one).
// FIELD: set / number / lang of a card line – library's PC rule 1:1 (no path characters, no "..", at most 24; real
// prints like „118†s“ or „★12“ pass).
export const GAME_KEYS = ["mtg", "pokemon", "yugioh", "lorcana"];
export const isGame = g => GAME_KEYS.includes(g);
// eslint-disable-next-line no-control-regex
export const FIELD = /^(?!.*\.\.)[^/\\:*?"<>|\x00-\x1f]{0,24}$/;
export const field = v => typeof v === "string" && FIELD.test(v);
// foil: 0/1 or bool – and "" / null as „not foil“ (rows passed through as they are, older data; library 08.11.)
export const foilOk = v => v === 0 || v === 1 || v === true || v === false || v === "" || v == null;
