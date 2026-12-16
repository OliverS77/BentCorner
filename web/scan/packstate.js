// Bent°Corner Web – the card pack's state for the notes „… needs the card data.“ (⑧, lead 14.11.2026). Its own tiny
// module so the note (packnote.js) needs neither gamedata.js nor its stores: gamedata sets the state, the note reads
// it, and a tap on „Load card data“ asks gamedata by the event "bc-packload" (gamedata answers with "bc-pack").
// z14: + held (a data source is off and this phone holds no card data of the game; why = the source's name) and off
// (the game itself is off – Magic too, when no game is on)
let packState = { state: "idle", why: "", game: "" };   // idle | loading | ok | none | failed | held | off; why: offline | busy | error

export function setPack(state, why = "", game = "") {
  packState = { state, why, game };
  if (typeof dispatchEvent === "function") dispatchEvent(new CustomEvent("bc-pack", { detail: { ...packState, game } }));
}
export const packStatus = () => ({ ...packState });
