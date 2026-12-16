// Bent°Corner Web – the note „… needs the card data.“ (⑧, lead 14.11.2026) where the card pack is missing: „All cards“,
// Advanced search, Set completion. It says why (offline / server busy / failed) and has ONE key „Load card data“ that
// tries again – only on a tap, never by itself in a loop; while it loads, the key says so and a thin grey bar runs.
// When the server has no pack for the game at all, the note says that and shows no key. No pop-up: the note stays
// where it stood. The pages redraw on "bc-pack"; the key asks gamedata.js by "bc-packload" (packstate.js – so the note
// needs no stores, the tests import it without them).
import { t, tr, esc, addShared, getLang } from "./i18n.js";
import shared from "./i18n/shared.js";   // legal's z14 sentences (the desktop's wording)
import { packStatus } from "./packstate.js";
import { why as offWhy } from "./logic/off.js";
addShared(shared);

export function packNoteHtml(needKey, cls = "") {
  const s = packStatus();
  if (s.state === "none") return `<div class="packnote${cls}"><p>${esc(t("pack_none"))}</p></div>`;
  // z14: a data source is off – nothing to load, so no key (legal 16.12.2026); the game is off – the list's own words
  if (s.state === "held") return `<div class="packnote${cls}"><p>${esc(tr("New data from {source} is off for now. You see the last state.", { source: s.why }))}</p></div>`;
  if (s.state === "off") return `<div class="packnote${cls}"><p>${esc(offWhy(s.game)?.[getLang() === "de" ? "de" : "en"] || t("game_off"))}</p></div>`;
  const loading = s.state === "loading";
  const why = loading ? "" : s.state === "failed" ? t("pack_why_" + (s.why || "error")) : "";
  return `<div class="packnote${cls}"><p>${esc(t(needKey))}</p>` +
    (why ? `<p class="pn-why">${esc(why)}</p>` : "") +
    `<button type="button" class="key pn-load${loading ? " on" : ""}" data-packload${loading ? " disabled aria-busy=\"true\"" : ""}>` +
    `${esc(t(loading ? "pack_loading" : "pack_load"))}</button>` +
    (loading ? `<span class="pn-bar" aria-hidden="true"><i></i></span>` : "") + `</div>`;
}

// one listener for every note on the page
addEventListener("click", e => {
  const b = e.target.closest?.("[data-packload]");
  if (!b || b.disabled) return;
  dispatchEvent(new CustomEvent("bc-packload"));
});
