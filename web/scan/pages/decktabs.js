// "Decks | Playtest" (Oliver 04.12.2026 via Gordon, lead): Playtest is a sub-tab of Decks like Logs | Stats – no own
// entry in "More" any more, the nav lights "Decks", the heading stays "Decks" (in a folder: the folder's name, as the
// Decks tab). #/play stays Playtest's address; a folder goes along (?folder=…) so "Decks" leads back into it.
// Same names and order as the PC (performance 04.12.: tr "Decks" | new "Playtest").
import { esc, tr } from "../i18n.js";

const folderQ = f => f != null ? "?folder=" + encodeURIComponent(f) : "";
export const folderName = f => f === "*" ? tr("All decks") : f === "~" ? tr("No folder") : f;
// the query value -> deckpage's folder key, as pages/decks.js fkey: "*" all decks (null) · "~" no folder (LOOSE "") · a name
export const folderKey = f => f == null || f === "*" ? null : f === "~" ? "" : f;

export function tabsHtml(on, t) {
  return `<div class="dk-tabs seg" role="tablist">` +
    [["decks", "pg_decks"], ["play", "pg_playtest"]].map(([k, l]) =>
      `<button data-dtab="${k}" role="tab"${k === on ? ' class="on" aria-selected="true"' : ""}>${esc(t(l))}</button>`).join("") + `</div>`;
}
// folder: the open folder's query value (or null) – it goes along both ways
export function wireTabs(root, nav, folder) {
  for (const b of root.querySelectorAll("[data-dtab]")) b.addEventListener("click", () => {
    if (b.classList.contains("on")) return;
    nav.replace((b.dataset.dtab === "play" ? "#/play" : "#/decks") + folderQ(folder));
  });
}
