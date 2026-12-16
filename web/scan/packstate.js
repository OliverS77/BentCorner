// Bent°Corner Web – the card pack's state for the notes „… needs the card data.“ (⑧, lead 14.11.2026). Its own tiny
// module so the note (packnote.js) needs neither gamedata.js nor its stores: gamedata sets the state, the note reads
// it, and a tap on „Load card data“ asks gamedata by the event "bc-packload" (gamedata answers with "bc-pack").
let packState = { state: "idle", why: "" };   // idle | loading | ok | none | failed; why: offline | busy | error

export function setPack(state, why = "", game = "") {
  packState = { state, why };
  if (typeof dispatchEvent === "function") dispatchEvent(new CustomEvent("bc-pack", { detail: { ...packState, game } }));
}
export const packStatus = () => ({ ...packState });
