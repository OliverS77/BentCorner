// Bent°Corner Scan – the library (like the desktop app's "Bibliothek", made for the phone): every counted card lands
// here (with "End" of a session, like the desktop), the session list is only "what I scanned just now". One tile per
// print (all languages / foils of it on one tile, chips say which), a tap opens the card page (#/card/<id>, scanner's
// cardsheet.js) with its copies. Stays on this phone: the store's "items" of the active game (store.js), every copy in
// the desktop's format (collection/collection.py). The library only READS items: every change goes through
// logic/copies.js (collection + hand log, like the desktop), and the library redraws on store.on("items").
// Search and sorts are the desktop's (logic/libquery.js: the search syntax, the filters, all ten sorts) on the card rows
// of the pack (cards.js) – without the pack only on name, set and number.
// Advanced search (lib-adv.js: the sheet and the filter chips; logic/advsearch.js: the desktop's state) – one state per
// game, kept on this phone; its card filters go into libquery like the desktop's SearchBox.filters(), its Display options
// (languages, foil, alt-arts) pick the copies before they are grouped into tiles (librarycore.mine_rows).
// Three modes like the desktop (librarycore.set_mode): "My collection", "All cards" (every print of the pack, the own count
// on the tile – logic/allcards.js = librarycore's mode "all"), "Alt-arts" (My collection with "alt-arts only"). Group by
// (lib-group.js, logic/grouping.js), Set completion (lib-sets.js, logic/completion.js), the value of the shown cards in
// the status line (not in Core Orbit: no prices there, no € at all).
// Lists (lib-lists.js, logic/listops.js on logic/trade.js): the sheet, a picked list filters the grid (its count on the
// tiles, − n + under them), the chip "List: name".
// "Display" opens the settings at their "Presentation" fold (the desktop: lib.openDisplay -> go_settings("display")).
// No export here: the desktop library has none either – exporting lives on the import/export page.
import { t, tr, esc, money } from "./i18n.js";
import { shortHtml } from "./veil.js";
import { choices, sideScroll, spot } from "./ui.js";
import { initMore } from "./cardmore.js";   // the card page uses cardmore; its helpers are handed over here once
import { openCard } from "./cardsheet.js";
import { addCopy } from "./logic/copies.js";
import { filters as queryFilters, matcher, sortRows, sortReverse, SORT_NATURAL, ctxFrom, GAMES, warmText } from "./logic/libquery.js";
import * as View from "./logic/libview.js";
import * as Conditions from "./logic/conditions.js";
import { forGame } from "./logic/finishes.js";
import { langShort } from "./logic/collection.js";
import { fromRecords, priceIn } from "./logic/prefs.js";
import { store, GLOBAL } from "./store.js";
import * as Adv from "./logic/advsearch.js";
import { initAdv, openAdv, drawChips, resetUndo, word } from "./lib-adv.js";
import { printIndices, printRows, dbQuery } from "./logic/allcards.js";
import { initGroup, loadGroup, toggleGroup, groupOpen, groupKeep, groupKey, groupActive, groupChips, refreshGroup } from "./lib-group.js";
import { initSets, openSets, refreshSets } from "./lib-sets.js";
import * as Lists from "./lib-lists.js";
import * as Sel from "./lib-select.js";
import * as Decks from "./logic/decks.js";
import { cardUsage } from "./logic/deckpage.js";
import { deckGame } from "./logic/deckgames.js";
import * as LO from "./logic/listops.js";
import * as Hooks from "./logic/testhooks.js";
import { packNoteHtml } from "./packnote.js";   // („query“ is this page's search text below)

const $ = id => document.getElementById(id);

// the page itself: index.html only holds the box (<section id="lib">). Drawn when this module loads – before app.js
// translates the document (apply) and hangs its listeners on #lib-scan – so data-t/data-ph work as before.
// The "Alt-arts" pill is hidden ON PURPOSE (Oliver 29.11.2026, Gordon confirmed): the web has no alt-arts yet. Five
// quick taps on "All cards" bring it out for the visit. Once there are alt-arts: set this to true – nothing else.
const ALT_PILL_SHOWN = false;
const PAGE = `
  <div class="page">
    <!-- the head (REVIEW 2.2, lead 02.11.): no title (the desktop has none, the nav says "Library"); row 1 the modes as a
         segment + the count, row 2 search · sort · columns, then ONE strip to swipe: the tools and the filter chips, and
         Group by opening in place. It lies over the grid: folding it while scrolling moves only the head (transform),
         the grid keeps its size and place. -->
    <div class="lhead" id="lib-head">
      <div class="lrow1" id="lib-row1">
        <span class="seg lmodes" role="group">
          <button type="button" class="on" data-mode="mine" data-t="mode_mine"></button>
          <button type="button" data-mode="all" data-t="mode_all"></button>
          <button type="button" data-mode="alt" data-t="mode_alt"${ALT_PILL_SHOWN ? "" : " hidden"}></button>
        </span>
        <div class="tot" id="lib-tot"></div>
      </div>
      <div class="tools">
        <input class="search" id="lib-q" type="search" autocomplete="off" spellcheck="false" data-ph="lib_search">
        <button type="button" class="sel dd" id="lib-sort" aria-label="Sort" aria-expanded="false"><span id="lib-sort-l"></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
        <button type="button" class="key cols dir" id="lib-dir" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg></button>
        <button type="button" class="key cols ltools-b" id="lib-tools-b" aria-expanded="false" aria-controls="lib-tools">⋯</button>
      </div>
      <!-- v2 (Oliver 16.11.2026): the library's keys that are not search behind „⋯“ next to the sorting – a list that opens
           in place (no window), one bar at the bottom; the same keys and ids as the thumb bar before -->
      <div class="ltools" id="lib-tools" role="group" hidden>
        <button class="tk" id="lib-sel-b" type="button" data-ic="sel" aria-pressed="false"></button>
        <button class="tk" id="lib-grp-b" type="button" data-ic="grp" aria-expanded="false"></button>
        <button class="tk" id="lib-sets-b" type="button" data-ic="sets"></button>
        <button class="tk" id="lib-lists-b" type="button" data-ic="lists"></button>
        <button class="tk" id="lib-display-b" type="button" data-ic="disp" data-t="lib_display"></button>
      </div>
      <div class="lbar" id="lib-lbar" hidden></div>   <!-- a picked list: its name (tap = rename) and ✕ (LibraryView listTools) -->
      <div class="lstrip" id="lib-strip">
        <!-- the "?" (search syntax) sits in the Advanced search sheet since Oliver 16.11.2026 (lib-adv.js, api.help) -->
        <button class="pill adv" id="lib-adv-b" type="button"></button>
        <div class="advchips" id="lib-advchips" hidden></div>
      </div>
      <div id="lib-grp" aria-hidden="true"><div class="gin"></div></div>
    </div>
    <p class="empty-list" id="lib-none" data-t="lib_none" hidden></p>   <!-- above the grid: the grid takes all the room -->
    <div class="lib-note" id="lib-note" hidden></div>   <!-- "All cards" without the pack, "Alt-arts" without one -->
    <div class="libgrid" id="lib-grid"></div>
    <div class="selbar" id="lib-selbar" hidden></div>   <!-- several cards at once (lib-select.js) -->
    <div class="lib-empty" id="lib-empty" hidden>
      <p data-t="lib_empty"></p>
      <button class="key wide" id="lib-scan" data-t="scan"></button>
      <button class="key wide" id="lib-import" type="button"></button>   <!-- "Import collection …" (LibraryView emptyCollection) -->
    </div>
  </div>
  <div class="libfoot"><span id="lib-status"></span><span id="lib-veil"></span></div>
  <style>
    #lib-grid { scrollbar-width: none } #lib-grid::-webkit-scrollbar { display: none }
    /* the head over the grid: --lhead = its height (the grid's room at the top), --r1 = row 1 (folded away) */
    #lib .page { padding-top: 0; overflow: hidden; --lhead: 170px; --r1: 58px }
    #lib .lhead { position: absolute; left: 0; right: 0; top: 0; z-index: 5; padding: 0 16px; pointer-events: none;
                  transition: transform .26s var(--ease) }
    #lib .lhead > * { pointer-events: auto; background: var(--bg); margin: 0 -16px; padding-left: 16px; padding-right: 16px }
    #lib .lrow1 { display: flex; align-items: center; gap: 10px; padding-top: 14px; padding-right: var(--corner); min-width: 0; container-type: inline-size }   /* 66 px: the mode bar ends before the profile button (58 px from the right) – on a narrow phone it swipes */
    #lib .lmodes { flex: 0 1 auto; min-width: 0; overflow-x: auto; scrollbar-width: none }
    #lib .lmodes::-webkit-scrollbar { display: none }
    #lib .lmodes button { flex: none; height: 38px; padding: 0 10px; text-transform: none; letter-spacing: 0;
                          font: 500 13px "Inter", system-ui, sans-serif; position: relative }
    #lib .lmodes button::after { content: ""; position: absolute; inset: -3px 0 }   /* 44 px to tap – ::after: ::before is the chosen mode's dot (.seg), they met as a stray white mark (16.11.2026) */
    #lib .lrow1 .tot { margin-left: auto; flex: none; white-space: nowrap; font: 11px var(--mono); color: var(--muted);
                       letter-spacing: .06em; text-transform: uppercase }
    @container (max-width: 345px) { #lib .lrow1 .tot { display: none } }   /* 360 px: the modes first – the status line has the count too */
    #lib .lhead .tools { margin-top: 0; padding-top: 10px; position: relative; z-index: 1 }   /* over the strip: the keys' shadows were cut flat by its ground (Oliver 29.11.) */
    #lib .lstrip { display: flex; align-items: center; gap: 8px; overflow-x: auto; scrollbar-width: none; padding-top: 10px; padding-bottom: 10px;
                   -webkit-mask-image: linear-gradient(90deg, transparent, #000 16px, #000 calc(100% - 16px), transparent);
                           mask-image: linear-gradient(90deg, transparent, #000 16px, #000 calc(100% - 16px), transparent);
                   transition: opacity .2s }
    #lib .lstrip::-webkit-scrollbar { display: none }
    #lib .lsyn-w { padding-top: 10px }
    /* a picked list's bar: its name (✎ – tap: rename here) and ✕ */
    #lib .lbar { display: flex; align-items: center; gap: 8px; padding-top: 8px }
    #lib .lbar .lb-name { flex: 1; min-width: 0; min-height: 44px; display: flex; align-items: center; gap: 8px; text-align: left;
                          font-size: 15px; font-weight: 500; color: var(--text) }
    #lib .lbar .lb-name span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
    #lib .lbar .lb-name i { font-style: normal; color: var(--dim); font-size: 13px }
    #lib .lbar .search { flex: 1 }
    #lib .lbar .key { height: 44px; min-width: 44px; padding: 0 14px; font-size: 13px }
    /* the deck badge (CardTile): the stack (filled = one of them built) and how many decks; a tap names them */
    #lib-grid .dkb { position: absolute; left: 7%; top: 9%; z-index: 2; display: inline-flex; align-items: center; gap: 3px; height: 20px;
                     padding: 0 6px; border-radius: 5px; background: rgba(14,14,16,.86); color: #f2f2f2; font: 600 11px "Inter", system-ui, sans-serif }
    #lib-grid .dkb::before { content: ""; position: absolute; inset: -12px -10px }   /* 44 px to tap */
    #lib-grid .dkb i { width: 9px; height: 11px; border: 1.3px solid #f2f2f2; border-radius: 1.5px; box-shadow: -3px 2px 0 -1px rgba(14,14,16,.86), -3px 2px 0 0 #f2f2f2 }
    #lib-grid .dkb.built i { background: #f2f2f2 }
    .choices .sortdesc { width: 100%; font-size: 12px; color: var(--dim); line-height: 1.4; margin-top: 2px }
    /* several cards at once (lib-select.js): from the first chosen card on the others are dimmed (0.38 – the desktop's
       CardTile selA, the one allowed dimming); a chosen one keeps its brightness and a frame drawn INSIDE the card
       (the grid cuts what stands out at its edges – lead 03.11.) */
    #lib-grid .ct .im { transition: opacity .16s var(--ease) }
    #lib-grid .ct, #lib-grid .ct img { -webkit-touch-callout: none; -webkit-user-drag: none }   /* the long press chooses (W3): no image menu */
    #lib-grid.selmode .ct:not(.picked) .im, #lib-grid.selmode .ct:not(.picked) .nmrow, #lib-grid.selmode .ct:not(.picked) .sub { opacity: .38 }
    #lib-grid .ct.picked .img::after { content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; z-index: 2;
                                       box-shadow: inset 0 0 0 2px var(--text), inset 0 0 0 4px var(--bg) }
    #lib .selbar { position: absolute; left: 0; right: 0; bottom: 0; z-index: 6; background: var(--bg); border-top: 1px solid var(--line);
                   padding: 10px 16px 12px; display: flex; flex-direction: column; gap: 8px }
    #lib.selbar-on .libgrid { padding-bottom: 150px }
    #lib .selbar .sb-top { display: flex; align-items: center; gap: 10px }
    #lib .selbar .sb-info { flex: 1; min-width: 0; font-size: 13px; color: var(--text2) }
    #lib .selbar .sb-acts { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; margin: 0 -16px; padding: 2px 16px }
    #lib .selbar .sb-acts::-webkit-scrollbar { display: none }
    #lib .selbar .key { flex: none; height: 44px; min-width: 44px; padding: 0 14px; font-size: 13px }
    #lib .selbar .key:disabled { opacity: .5 }
    /* W3: the four actions fit side by side at 360–390 px (no sideways swipe for "More …"): written like the thumb bar */
    #lib .selbar .sb-acts .key { flex: 1 1 auto; min-width: 0; padding: 0 8px; text-transform: none; letter-spacing: 0;
                                 font: 500 13px "Inter", system-ui, sans-serif; white-space: nowrap }
    #lib .selbar .sb-gap { flex: none; width: 1px; background: var(--line); margin: 6px 2px }
    #lib .selbar .sb-targets { display: flex; flex-wrap: wrap; gap: 6px; max-height: 40vh; overflow-y: auto; padding-bottom: 4px }
    #lib .selbar .sb-targets .pill { min-height: 36px; position: relative }
    #lib .selbar .sb-targets .pill::before { content: ""; position: absolute; inset: -4px 0 }   /* 44 px to tap */
    #lib .selbar .sb-th { width: 100%; font: 11px var(--mono); letter-spacing: .12em; text-transform: uppercase; color: var(--dim); margin-top: 4px }
    #lib .selbar .sb-ask p { font-size: 13px; color: var(--text2); line-height: 1.45 }
    #lib .selbar .sb-row { display: flex; gap: 8px; justify-content: flex-end; margin-top: 8px }
    .lsyntax { padding: 12px 14px; border-radius: 12px; background: var(--surface); box-shadow: 0 0 0 1px var(--line); flex: none }
    .lsyntax p { font-size: 12px; color: var(--muted); line-height: 1.45 }
    .lsyntax .lsy-h { color: var(--text2); margin-bottom: 6px }
    .lsyntax .lsy-f { margin-top: 6px }
    .lsy-r { display: flex; flex-direction: column; padding: 4px 0 }
    .lsy-r code { font: 12.5px var(--mono); color: var(--text); white-space: pre-wrap }
    #lib .lsy-r span { font-size: 12px; color: var(--dim) }
    #lib .lstrip .pill { flex: none; height: 32px; font-size: 12px; border-style: dashed; position: relative }
    #lib .lstrip .pill::before { content: ""; position: absolute; inset: -6px 0 }   /* 44 px to tap */
    #lib .lstrip .advchips { display: flex; flex: none; margin: 0 0 0 6px; padding: 0; overflow: visible }
    #lib .lstrip .advchips[hidden] { display: none }
    #lib #lib-grp { transition: grid-template-rows .3s var(--ease), opacity .2s }
    /* folded (scrolling down): row 1 out, strip and Group by gone – only the search row stays; back when scrolling up */
    #lib .lhead.folded { transform: translateY(calc(-1 * var(--r1))) }
    #lib .lhead.folded .lstrip, #lib .lhead.folded #lib-grp { opacity: 0; pointer-events: none }
    /* folded, only the search row stays: a band of ground under it and a hairline, so the cards don't run right up to the
       keys (Oliver 29.11.) – drawn as shadows: nothing changes size */
    #lib .lhead.folded .tools { box-shadow: 0 10px 0 var(--bg), 0 11px 0 var(--line2) }
    #lib .libgrid { margin-top: 0; padding-top: calc(var(--lhead) + 2px); padding-bottom: calc(var(--thumb) + 48px) }
    /* v2 (Oliver 16.11.2026): no thumb bar any more – one bar at the bottom (the nav); --thumb stays 0 for what measured it */
    #lib { --thumb: 0px }
    /* „⋯“ next to the sorting opens the five keys as a list in place, right under the search row (lib.js toolsOpen) */
    #lib .tools .ltools-b { flex: none; width: 44px; min-width: 44px; padding: 0; font-size: 20px; letter-spacing: .05em }
    #lib .tools .ltools-b[aria-expanded="true"] { color: var(--hi) }
    /* a narrow phone (≤ 360 px): with „⋯“ the search field had no room left – the arrow key goes, the direction still
       turns by picking the same sort again (qlibrary.setSort, „the same sort again: the other way round“) */
    @media (max-width: 360px) { #lib .tools .key.dir { display: none } }
    #lib .lhead > .ltools { position: absolute; right: 16px; z-index: 9; width: 216px; margin: 0; padding: 6px; border-radius: 14px;
                            background: var(--bg); box-shadow: 0 10px 28px rgba(0,0,0,.45), inset 0 0 0 1px var(--line2) }
    #lib .lhead > .ltools[hidden] { display: none }
    #lib .ltools .tk { width: 100%; height: 44px; display: flex; align-items: center; gap: 12px; padding: 0 12px; border-radius: 9px;
                       color: var(--text); font: 500 14px "Inter", system-ui, sans-serif; text-align: left }
    #lib .ltools .tk::before { content: ""; flex: none; width: 20px; height: 20px; background: currentColor;
                               -webkit-mask: var(--ic) center / contain no-repeat; mask: var(--ic) center / contain no-repeat }
    /* the empty library: its text and both keys end above the bar (they lay under it); a very short screen scrolls */
    #lib .lib-empty { flex: 0 1 auto; min-height: 0; overflow-y: auto; margin-bottom: calc(var(--thumb) + 12px); scrollbar-width: none;
                      margin-inline: -12px; padding: 0 12px 14px }   /* room for the keys' shadows inside the scroll box */
    #lib .libgrid:has(~ .lib-empty:not([hidden])) { flex: none; padding-bottom: 0 }
    #lib .ltools .tk.on { color: var(--hi); font-weight: 600 }
    #lib .ltools .tk:active { background: var(--surface) }
    #lib [data-ic="sel"] { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.7' stroke-linecap='round'%3E%3Crect x='4' y='4' width='16' height='16' rx='3' stroke-dasharray='3.2 2.6'/%3E%3C/svg%3E") }
    #lib [data-ic="grp"] { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.7' stroke-linecap='round'%3E%3Cpath d='M4 5h16M6 5v14M6 12h14M6 19h14'/%3E%3C/svg%3E") }
    #lib [data-ic="sets"] { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Crect x='3' y='5' width='18' height='2.6' rx='1.3'/%3E%3Crect x='3' y='10.7' width='10.8' height='2.6' rx='1.3'/%3E%3Crect x='3' y='16.4' width='4.5' height='2.6' rx='1.3'/%3E%3C/svg%3E") }   /* the PC's "bars" (NavIcon.qml), Oliver 16.11.2026 */
    #lib [data-ic="lists"] { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.7' stroke-linecap='round'%3E%3Cpath d='M9 6h11M9 12h11M9 18h11M4.5 6h.5M4.5 12h.5M4.5 18h.5'/%3E%3C/svg%3E") }
    #lib [data-ic="disp"] { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.7' stroke-linecap='round'%3E%3Cpath d='M4 7h9M19 7h1M4 17h3M13 17h7'/%3E%3Ccircle cx='16' cy='7' r='2.5'/%3E%3Ccircle cx='10' cy='17' r='2.5'/%3E%3C/svg%3E") }
    /* the status line stands on the nav (v2: no thumb bar under it any more) */
    #lib .libfoot { bottom: calc(var(--nav) + var(--thumb)); padding-bottom: 10px }
    /* a lamp before every mode, like the PC's pills (Oliver 29.11.2026): a ring when off, lit when chosen – on every
       button, so switching never moves the words (it was: no dot here, lead 16.11.2026) */
    #lib .lmodes button::before { content: ""; display: inline-block; width: 7px; height: 7px; box-sizing: border-box;
                                  border-radius: 50%; border: 1.5px solid var(--muted); background: none; margin-right: 7px;
                                  vertical-align: middle; transform: translateY(-1px); transition: background-color .2s, border-color .2s, box-shadow .2s }
    #lib .lmodes button.on::before { background: var(--hi); border-color: var(--hi); box-shadow: 0 0 6px var(--glow) }
    #lib .lmodes button[hidden] { display: none }
    #lib .page > :is(#lib-none, #lib-note) { margin-top: calc(var(--lhead) + 14px) }
    html.calm #lib .lhead, html.calm #lib .lstrip, html.calm #lib #lib-grp { transition: none }
    #lib .nmrow { display: flex; align-items: baseline; gap: 6px; margin-top: 6px; min-width: 0 }
    #lib .nmrow .nm { margin-top: 0; flex: 1 1 auto; min-width: 0 }
    #lib .nmrow .pr { flex: none; font: 10px var(--mono); color: var(--text2); letter-spacing: .02em }
    /* the price: next to the name with 2 columns (room enough), else right in the set line – the name stays readable */
    #lib .ct .sub { display: flex; gap: 6px; } #lib .ct .sub b { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis }
    #lib .ct .sub .pr { flex: none; color: var(--text2); text-transform: none; letter-spacing: .02em }
    #lib .libgrid:not([style*="--cols: 2"]) .nmrow .pr, #lib .libgrid[style*="--cols: 2"] .sub .pr { display: none }
    /* "Set + number" with prices, 3/4 columns: the set line gets the whole width, the price a line of its own on the right
       (lead 03.11., v17 L3 "PLST #FUT-153") – two lines on every tile, also one without a price: the rows stay even */
    #lib .libgrid.setnum:not([style*="--cols: 2"]) .ct .sub { flex-wrap: wrap; row-gap: 1px; min-height: calc(2lh + 1px) }
    #lib .libgrid.setnum:not([style*="--cols: 2"]) .ct .sub b { flex-basis: 100% }
    #lib .libgrid.setnum:not([style*="--cols: 2"]) .ct .sub .pr { margin-left: auto }
    #lib .libgrid.setnum[style*="--cols: 4"] .ct .sub b { font-size: 9.5px; letter-spacing: 0 }   /* "PLST #FUT-153" fits 4 columns too */
    #lib .ct.dim .img { opacity: .3 } #lib .ct.dim .nm { color: var(--muted) } #lib .ct.dim .sub b { color: var(--dim) }
    #lib .libfoot { white-space: normal; line-height: 1.5 }   /* the status line may take two lines (value + languages): nothing cut off */
    #lib .lib-note { margin-top: 24px; color: var(--text2); font-size: 14px; line-height: 1.45 }
    #lib .lib-note p + p { margin-top: 10px; color: var(--muted); font-size: 13px }
    #lib .nm.rar-common { color: #c3c8da } #lib .nm.rar-uncommon { color: #b8c7d9 }
    #lib .nm.rar-rare { color: #e7c35a } #lib .nm.rar-mythic { color: #ff8a3d }
    :root[data-theme="light"] #lib .nm.rar-common { color: #5d6275 } :root[data-theme="light"] #lib .nm.rar-uncommon { color: #4f6178 }
    :root[data-theme="light"] #lib .nm.rar-rare { color: #9a7a10 } :root[data-theme="light"] #lib .nm.rar-mythic { color: #c25510 }
    @media (prefers-color-scheme: light) {
      :root:not([data-theme="dark"]) #lib .nm.rar-common { color: #5d6275 } :root:not([data-theme="dark"]) #lib .nm.rar-uncommon { color: #4f6178 }
      :root:not([data-theme="dark"]) #lib .nm.rar-rare { color: #9a7a10 } :root:not([data-theme="dark"]) #lib .nm.rar-mythic { color: #c25510 }
    }
  </style>`;
if (typeof document !== "undefined" && $("lib") && !$("lib-grid")) $("lib").innerHTML = PAGE;

const NS = Hooks.query().get("fresh");
const ADOPT_KEY = "bc-scan-lib" + (NS ? `-test-${NS}` : "") + "-adopted";
const ADV_KEY = game => "bc-scan-lib" + (NS ? `-test-${NS}` : "") + "-adv-" + game;   // the advanced search, per game
// the desktop app's sorts, in its order (ui/qlibrary.py SORTS)
const SORTS = ["relevance", "count", "name", "price", "set", "new", "type", "mv", "color", "rarity"];

let ui = null;            // from app.js: setThumb, toast, openSheet, closeSheet
let db = null;            // store(game) of the active game
let items = [];           // the active game's items (desktop format), all in memory like the desktop's collection
let query = "", sort = "new", cols = 3;   // always 3 in a row – no key to change it any more (Oliver 29.11.2026)
let sortDir = null;        // null = the sort's natural direction (SORT_NATURAL), else "asc"/"desc" (librarycore.sort_dir)
const reversed = () => sortReverse(sort, sortDir);
let offItems = null;      // store.on("items") of the active game -> off()
let offDecks = null, usage = {};   // the decks a card is in (deckcore.card_usage: name key -> [[deck, n, built]]) – the tile's badge
let version = 0;          // goes up with every change of items: prints() and the shown list are made again only then
let adv = null;           // the advanced search of the active game (logic/advsearch.js state) – null: a game it doesn't know
let mode = "mine";        // "mine" | "all" | "alt" (the mode pills)

// the active game's items from the store (start, game switch) – and again after every change (card page, sessions,
// sync, another tab): one reload per burst of changes
export async function loadLib(gameStore) {
  if (db !== gameStore) {
    offItems?.();
    db = gameStore;
    loadAdv(db.game);
    loadGroup(db.game);
    let again = 0;
    offItems = db.on?.("items", () => { clearTimeout(again); again = setTimeout(() => reload().catch(e => console.error(e)), 60); }) || null;
    offDecks?.();
    offDecks = db.on?.("decks", () => loadUsage().catch(e => console.error(e))) || null;
    loadUsage().catch(e => console.error(e));
  }
  await reload();
  await Lists.loadLists(db);
}
// the decks' cards by name key (deckcore.usage_chips) – the tiles draw their badge from it
async function loadUsage() {
  const g = db, list = await Decks.load(g);
  if (g !== db) return;
  const rows = new Proxy({}, { get: (_, sid) => ui.cards?.get?.(String(sid) + "_0") || null });
  usage = cardUsage(list, rows, g.game);
  tiles = new Map(); tilesVersion = null; win = null;   // the tiles again (with their badges)
  renderLib();
}
const usageOf = p => usage[deckGame(db?.game || "mtg").deckNameKey(ui.cards?.get?.(p.id) || p)] || [];

async function reload() {
  const g = db;
  const list = (await g.all("items")).sort((a, b) => (b.added || 0) - (a.added || 0));
  if (g !== db) return;   // the game changed meanwhile
  items = list;
  version++;
  Lists.itemsChanged();
  renderLib();
}

// the cards scanned before the library existed: once into it – through copies.js like every other change
export async function libAdopt(list) {
  try { if (localStorage.getItem(ADOPT_KEY)) return; localStorage.setItem(ADOPT_KEY, "1"); } catch (e) { return; }
  if (items.length || !db) return;
  for (const r of list.slice().reverse()) {
    const card = { id: r.id, name: r.name, set: r.set, number: r.number, img: r.img || r.image_small || "" };
    try { await addCopy(db, card, { lang: r.lang || "en", count: r.qty || 1, game: db.game }); }
    catch (e) { console.error(e); ui?.toast(t("lib_full")); return; }
  }
}

// ---------- the advanced search: one state per game, saved on this phone (like the desktop's _sec_get/_sec_set) ----------
function loadAdv(game) {
  resetUndo();
  try {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(ADV_KEY(game)) || "null"); } catch (e) { /* private mode, broken */ }
    adv = saved ? Adv.load(saved, game, "library") : Adv.empty(game, "library");
  } catch (e) { adv = null; }   // a game without advanced search
}
function saveAdv() {
  try { localStorage.setItem(ADV_KEY(adv.game), JSON.stringify(Adv.save(adv))); } catch (e) { /* private mode */ }
}
function setAdv(state) {
  adv = state;
  saveAdv();
  renderLib();
}
function setQuery(text) {
  query = text;
  const q = $("lib-q");
  if (q && q.value !== text) q.value = text;
  renderLib();
}
const advDisplay = () => (adv ? Adv.display(adv) : null);
// the Display options as the mode uses them: "Alt-arts" = My collection with "alt-arts only" (librarycore.set_mode)
function modeDisplay() {
  const d = advDisplay();
  if (mode !== "alt") return d;
  return { ...(d || { langs: [], langMode: "or", foil: "any", ownLang: false }), altOnly: true };
}
// the Display options on the copies (librarycore.mine_rows): languages (OR: a copy in one of them; AND: the print owned in
// all of them), foil only / none, alt-arts only. null = nothing to pick
function itemFilter(d) {
  if (!d) return null;
  const langs = d.langs || [], foil = d.foil || "any", alt = !!d.altOnly;
  if (!langs.length && foil === "any" && !alt) return null;
  let both = null;
  if (langs.length > 1 && d.langMode === "and") {
    const have = new Map();
    for (const x of items) { if (!have.has(x.id)) have.set(x.id, new Set()); have.get(x.id).add(x.lang || "en"); }
    both = new Set([...have].filter(([, ls]) => langs.every(l => ls.has(l))).map(([id]) => id));
  }
  return x => (!both || both.has(x.id)) && (!langs.length || langs.includes(x.lang || "en"))
    && !(foil === "only" && !x.foil) && !(foil === "none" && x.foil) && (!alt || !!(x.altart || x.card?.altart));
}

// ---------- tiles: like the desktop (logic/libview.js) ----------
// Settings (Gordon's logic/prefs.js, the same records app.js reads; again on its "bc-prefs"): cond_chip, rarity_colors,
// currency – and display (the desktop's settings["display"]: group prints, chips, the line under the name) once prefs
// has it; until then the desktop's defaults
let prefs = null;
async function readPrefs() {
  try { prefs = fromRecords(await store(GLOBAL).all("settings")); } catch (e) { console.warn("lib prefs:", e); return; }
  printsMemo = null;
  renderLib();
}
const disp = () => View.display(prefs);
const currency = () => prefs?.currency || "EUR";
// a copy's price in my currency (the desktop's item_price: the foil price for foil copies) – none in Core Orbit
function itemPrice(it) {
  return priceIn(ui.prices?.get(it.id)?.all, currency(), !!it.foil);
}
// one tile per print (or per card name, "group prints" off → "group sets"): the desktop's rows of every copy, grouped;
// items come newest first, so a tile's first row – the one it starts with – is its newest copy (sort "new")
let printsMemo = null;    // [version|display|price day, tiles]
let pickedMemo = null;    // the same for the copies the Display options leave: [key|options, tiles]
const printsKey = () => `${version}|${Lists.listKey()}|${JSON.stringify(disp())}|${ui.prices?.day || ""}|${currency()}|${!!prefs?.rarity_colors}|${prefs?.cond_chip ?? true}`;
function group(list) {
  const F = forGame(db?.game || "mtg", ui.cards?.finishData?.() || {});
  const h = { fullLabel: it => F.fullLabel(it), price: itemPrice, rank: Conditions.rank, short: Conditions.short,
              isPlain: Conditions.isPlain, game: db?.game || "" };
  const out = View.tilesOf(list, h, disp());
  for (const p of out) {
    p.id = p.sid; p.tile = p.key;
    p.rarity ||= ui.cards?.get(p.sid)?.rarity || null;   // older copies carry no rarity: the pack's
  }
  return out;
}
// the copies the tiles are made of: all of them – or, with a list picked, its copies with the count on the list
let srcMemo = null;
function srcItems() {
  const k = Lists.listKey();
  if (!k) return items;
  if (srcMemo?.[0] !== `${version}|${k}`) srcMemo = [`${version}|${k}`, Lists.listCopies() || items];
  return srcMemo[1];
}
function prints() {
  const key = printsKey();
  if (printsMemo?.[0] !== key) printsMemo = [key, group(srcItems())];
  return printsMemo[1];
}
// the tiles of the copies the Display options leave (all of them when the options pick nothing) -> [tiles, key];
// extra = one more copy filter (the branch of Group by) and its key
function picked(extra = null, extraKey = "") {
  const d = modeDisplay(), opt = itemFilter(d);
  const keep = opt && extra ? x => opt(x) && extra(x) : opt || extra;
  if (!keep) return [prints(), printsMemo[0]];
  const key = `${printsKey()}|${JSON.stringify(d)}|${extraKey}`;
  if (pickedMemo?.[0] !== key) pickedMemo = [key, group(srcItems().filter(keep))];
  return [pickedMemo[1], key];
}
// a copy as the library row Group by reads (libview.rowOf + the card as db: rarity, type line, colors, mana value, set name)
let grpRows = new WeakMap();
function groupRow(x) {
  let r = grpRows.get(x);
  if (!r) {
    const F = forGame(db?.game || "mtg", ui.cards?.finishData?.() || {});
    r = View.rowOf(x, { fullLabel: it => F.fullLabel(it), price: itemPrice, game: db?.game || "" });
    r.db = ui.cards?.get(x.id) || {};
    if (!r.rarity && r.db.rarity) r.rarity = r.db.rarity;
    grpRows.set(x, r);
  }
  return r;
}
// copies owned per print (the "Owned" filter counts every copy, like the desktop's owned_cache)
let ownedMemo = null;
function owned(id) {
  if (ownedMemo?.[0] !== version) {
    const m = new Map();
    for (const x of items) m.set(x.id, (m.get(x.id) || 0) + (x.count || 0));
    ownedMemo = [version, m];
  }
  return ownedMemo[1].get(id) || 0;
}

// ---------- search + sort: the desktop's (logic/libquery.js) ----------
// a print's card row: the pack's fields (cards.js) under the print's own id, name, set and number – made again when the
// items changed or the pack came (its size); without the pack only those four fields (the syntax then finds less)
let rowsMemo = null;      // [version|pack size, WeakMap(tile -> row)] (a tile of the picked copies is its own object)
function rowOf(p) {
  const raw = ui.cards?.raw?.(), det = raw?.details;
  const key = `${version}|${ui.cards?.size || 0}|${!!det}`;
  if (rowsMemo?.[0] !== key) rowsMemo = [key, new WeakMap()];
  let r = rowsMemo[1].get(p);
  if (!r) {
    const c = ui.cards?.get(p.id) || {};
    r = { ...c, id: p.id, name: c.name || p.name, set: c.set || p.set, set_code: c.set_code || p.set, number: c.number ?? p.number, _p: p };
    const at = det && raw.byId?.get(p.id)?.[0];
    if (at != null) for (const k of ["artist", "flavor_text", "flavor_name"]) r[k] = det[k]?.[at] ?? null;
    rowsMemo[1].set(p, r);
  }
  return r;
}
// what the desktop asks its card database: set codes and names, card names – from the pack; without it the sets of
// the own collection (so "sos 123" still works there)
let ctxMemo = null;       // [pack size, ctx]
function queryCtx() {
  const cards = ui.cards?.raw?.();
  const key = cards?.pack ? cards.size : -version;
  if (ctxMemo?.[0] !== key) ctxMemo = [key, cards?.pack ? ctxFrom(cards) : { codes: new Set(items.map(x => String(x.set).toLowerCase())), setNames: new Map() }];
  return ctxMemo[1];
}
// a print's price for search and sort: like the desktop COALESCE(eur, eur_foil); none in Core Orbit (no prices fetched)
function priceOf(r) {
  const all = ui.prices?.get(r.id)?.all;
  return priceIn(all, currency(), false) ?? priceIn(all, currency(), true);
}
const pricesOn = () => !!ui.prices?.day;
let priceAsked = false;   // the search has a price range ("eur<5")

function shownOf(all) {
  const game = GAMES[db?.game] || GAMES.mtg;
  const { f, text } = queryFilters(query, adv ? Adv.toAdv(adv, game.key) : {}, game, queryCtx());
  priceAsked = !!f.ranges?.price;
  wantDetails(f);
  const opts = { game, text, price: priceOf, count: r => owned(r.id), added: r => r._p.added };
  const hit = Object.keys(f).length || text ? matcher(f, text, opts) : null;
  const rows = all.map(rowOf);
  return sortRows(hit ? rows.filter(hit) : rows, sort, { ...opts, reverse: reversed() }).map(r => r._p);
}

// ---------- "All cards" (librarycore mode "all"; logic/allcards.js) ----------
// The pack's prints as light rows (made once per pack: fields are read from its columns only when asked), filtered by
// search + advanced search (+ "missing only") and sorted – in memory; the grid draws only the rows on screen and a tile
// asks the card (cards.get, cached) only when it is drawn.
let allMemo = null;       // {cards, size, rows, every}
function packRows(every = false) {
  const c = ui.cards?.raw?.();
  if (!c?.pack) return null;
  if (allMemo?.cards !== c || allMemo.size !== c.size) allMemo = { cards: c, size: c.size, rows: null, every: null };
  const price = id => ui.prices?.get(id)?.all || null;
  if (every) return allMemo.every ||= printRows(c, Int32Array.from({ length: c.size }, (_, i) => i), { price });   // Set completion: every print
  return allMemo.rows ||= printRows(c, printIndices(c), { price });
}
// "All cards": fold the search words of every print while the phone is idle (libquery.warmText, performance) – the first
// search after loading then takes ~0.3 s instead of ~1.2 s. A new pack/game = new rows: starts again from 0.
let warm = null;
function warmAll() {
  const rows = packRows();
  if (!rows || warm?.rows === rows) return;
  const idle = window.requestIdleCallback || (f => setTimeout(() => f({ timeRemaining: () => 8 }), 50));
  const w = warm = { rows, at: 0 };
  const step = d => {
    if (warm !== w) return;   // replaced by a newer pack
    w.at = warmText(rows, Math.max(4, d.timeRemaining()), w.at);
    if (w.at < rows.length) idle(step);
  };
  idle(step);
}
let ownedIdsMemo = null;
function ownedIds() {
  if (ownedIdsMemo?.[0] !== version) ownedIdsMemo = [version, new Set(items.map(x => x.id))];
  return ownedIdsMemo[1];
}
// [rows search and filters leave (before Group by), key] – again only when the search, the filters, the pack or (for
// "missing only" and "Owned") the copies changed
let allBaseMemo = null;
// a:"…" / ft:"…" need the details file (the pack has no artist or flavor text): load it once, then search again.
// Until then those words filter nothing (libquery: a row without the field isn't ruled out).
let detailsAsked = false;
function wantDetails(f) {
  if (detailsAsked || ui.cards?.raw?.()?.details || !f.texts?.some(([k]) => k === "artist" || k === "flavor")) return;
  detailsAsked = true;
  ui.cards?.loadDetails?.().then(ok => { if (ok) { allBaseMemo = null; allShownMemo = null; renderLib(); } else detailsAsked = false; },
                                 () => { detailsAsked = false; });
}

function allBase() {
  const rows = packRows();
  if (!rows) return [[], "none"];
  const game = GAMES[db?.game] || GAMES.mtg, d = advDisplay();
  const { f, text } = queryFilters(query, adv ? Adv.toAdv(adv, game.key) : {}, game, queryCtx());
  priceAsked = !!f.ranges?.price;
  wantDetails(f);
  const f2 = dbQuery(f, text, { missing: !!d?.missing, ownedIds: d?.missing ? ownedIds() : null });
  const usesOwned = !!(f2.exclude_ids || f2.owned);
  const la = Lists.listAll(rows);
  const key = `${Lists.listKey()}|${allMemo.size}|${!!ui.cards?.raw?.()?.details}|${JSON.stringify(f2, (k, v) => (v instanceof Set ? "owned" : v))}|${text}|${usesOwned ? version : ""}|${f2.ranges?.price ? ui.prices?.day || "" : ""}`;
  if (allBaseMemo?.[0] !== key) {
    const opts = { game, text, price: priceOf, count: r => owned(r.id) };
    const hit = Object.keys(f2).length || text ? matcher(f2, text, opts) : null;
    const lk = la ? la.keep : null;
    const keep = hit && lk ? r => lk(r) && hit(r) : hit || lk;
    allBaseMemo = [key, keep ? rows.filter(keep) : rows, text];
  }
  return [allBaseMemo[1], key];
}
// the rows shown: Group by's branch, then sorted (kept until something of that changes)
let allShownMemo = null;
function allShown() {
  const [base, bkey] = allBase();
  const keep = groupKeep();
  const key = `${bkey}|${groupKey()}|${sort}|${reversed()}|${sort === "count" ? version : ""}|${sort === "price" ? ui.prices?.day || "" : ""}`;
  if (allShownMemo?.[0] !== key) {
    const game = GAMES[db?.game] || GAMES.mtg, text = allBaseMemo?.[2] || "";
    const rows = keep ? base.filter(keep) : base;
    allShownMemo = [key, sortRows(rows, sort, { game, text, price: priceOf, count: r => owned(r.id), reverse: reversed() })];
  }
  return allShownMemo[1];
}
// a print of "All cards" as a tile (only for the tiles drawn): the own count as its chip ("2×", chip_texts mode "all")
function allTile(r) {
  const c = ui.cards?.get(r.id) || {};
  const la = Lists.listSel() ? Lists.listAll(packRows() || []) : null;
  const n = la ? la.counts.get(r.id) || 0 : owned(r.id);
  return { id: r.id, sid: r.id, tile: r.id, name: r.name, set: r.set, number: r.number, rarity: r.rarity, lang: r.lang || "en",
           count: n, price: priceOf(r), img: c.img || ui.cards?.image?.(c) || "", sets: [[r.set, r.number, n]],
           any: !!la?.any.has(r.id), own: owned(r.id) };
}

// "images in own language" (Display): a copy in another language shows that print's image when the pack has it (set +
// number + language), else the English one – like the desktop's card_source(own_lang)
let langImgMemo = null;
function langImage(p) {
  const c = ui.cards?.raw?.();
  if (!c?.pack || !p.lang || p.lang === "en") return null;
  if (langImgMemo?.[0] !== c) {
    const P = c.pack.prints, m = new Map();
    for (let i = 0; i < P.id.length; i++) if (P.lang[i] && P.lang[i] !== "en") m.set(`${String(P.set_code[i]).toLowerCase()}|${P.number[i]}|${P.lang[i]}`, i);
    langImgMemo = [c, m];
  }
  const i = langImgMemo[1].get(`${String(p.set).toLowerCase()}|${p.number}|${p.lang}`);
  return i == null ? null : c.imageAt(i, 0, "small") || null;
}

// chips on a tile, the condition and the line under the name – the desktop's (chip_texts, cond_chip, sets_text)
const COUNTER_FOIL = { mtg: "Foil", pokemon: "Holo", yugioh: "Holo", lorcana: "Foil" };   // games/*.py counter_foil
// a picked wish list: "Any version" first on the tile that stands for such a wish (qlibrary: list_any)
const chips = p => (p.any ? [tr("Any version")] : []).concat(View.chipTexts(p, disp(), mode === "all" ? "all" : "mine", { counterFoil: COUNTER_FOIL[db?.game] || "Foil", langShort, tr }));
const condOf = p => (mode !== "all" && (prefs?.cond_chip ?? true)) ? View.condChip(p) : "";

// The grid draws only the rows around what is on screen (a few rows more above and below); the rows above and below
// that are held by two spacers (full-width grid items), so the scroll bar and the position stay right. Tiles are made once per print and data
// version and kept while scrolling. The shown list is only made again when the items, the search or the sort changed.
const BUFFER_ROWS = 4;      // rows drawn beyond the screen, each way: fast scrolling doesn't run into empty space
let headH = 0;              // the head over the grid (lib-head): the grid's room at the top is headH + 2
const ROW_GAP = 14;         // its row gap (ui.css .libgrid gap)
let view = null;            // { key, shown, all } – the list as shown
let win = null;             // { from, to } – the tiles in the grid (indices into view.shown)
let drawnTo = 0;            // how far the grid has drawn this list ("All": the choice's "All" takes these, like the desktop's pages)
let tiles = new Map();      // print id -> its tile (for the current version)
let tilesVersion = -1;
let rowH = 0, rowFor = "";  // a row's height (tile + gap) for the grid width and columns it was measured at
let scrollTop = 0;          // the grid's position (back to #/lib: the same place)
let pending = false;        // changed while the library was hidden: drawn when it shows again

export function renderLib() {
  if (!ui) return;
  const grid = $("lib-grid");
  const list = `${db?.game}|${mode}|${query.trim()}|${sort}|${reversed()}|${adv ? JSON.stringify(adv.sections) : ""}|${groupKey()}|${Lists.listSel()?.lid || ""}`;
  // the items, the pack, the day's prices or a setting (display, currency, rarity colors, condition chip) changed: the
  // tiles are made again – printsKey() holds all of them (a setting changed while the library was hidden: drawn on enter)
  const data = `${printsKey()}|${ui.cards?.size || 0}`;
  if (view?.list !== list || view.data !== data) {
    let v;
    if (mode === "all") {
      const pack = !!packRows();
      const shown = pack ? allShown() : [];
      if (pack) warmAll();
      const d = advDisplay();
      v = { all: shown, shown, base: pack ? allBase()[0] : [], pack,
            tkey: `all|${version}|${Lists.listKey()}|${ui.prices?.day || ""}|${currency()}|${!!d?.markOwned}|${!!prefs?.rarity_colors}` };
    } else {
      const [pick, tkey0] = picked();
      const base = shownOf(pick);
      const keep = groupKeep(), d = modeDisplay();
      let shown = base, tkey = tkey0;
      if (keep) {   // Group by: the branch's copies, as tiles again (the tree counts what base leaves)
        const [pick2, tkey2] = picked(x => keep(groupRow(x)), groupKey());
        shown = shownOf(pick2);
        tkey = tkey2;
      }
      v = { all: prints(), shown, base, pick, tkey: `${tkey}|${!!d?.ownLang}` };
    }
    // another game, mode, search or sort starts at the top; changed copies (same list) stay where they were
    if (view?.list !== list) { scrollTop = 0; grid.scrollTop = 0; setFolded(false); }
    view = { list, data, ...v };
    win = null;
    drawnTo = 0;
    Sel.prune();
  }
  drawAdv();
  drawModes();
  drawListBar();
  $("lib-import").textContent = tr("Import collection …");
  Sel.paint();   // the "Select" pill's word (also after a language change) and, while choosing, the bar
  const note = noteHtml();
  $("lib-note").hidden = !note;
  if (note) $("lib-note").innerHTML = note;
  $("lib-empty").hidden = mode !== "mine" || view.all.length > 0 || !!Lists.listSel();
  $("lib-none").hidden = !!note || (mode === "all" ? !view.pack : !view.all.length) || view.shown.length > 0;
  grid.style.setProperty("--cols", cols);
  grid.classList.toggle("setnum", disp().set_line === "setnum" && pricesOn());
  renderStatus(view.all, view.shown);
  $("lib-sort-l").textContent = t("sort_" + sort);
  const rv = reversed(), db_ = $("lib-dir");   // ↓ = the sort's normal order, ↑ = reversed (DropList directional)
  db_.classList.toggle("up", rv);
  db_.setAttribute("aria-pressed", String(rv));
  db_.setAttribute("aria-label", tr("Reverse direction"));
  if ($("lib").hidden) { pending = true; return; }   // drawn once it shows (enter("lib") calls renderLib)
  pending = false;
  if (grid.scrollTop !== scrollTop) grid.scrollTop = scrollTop;   // back from another screen: the same place
  drawWindow(true);
  refreshGroup();
  refreshSets();
}

// the note instead of an empty grid: an empty list, "All cards" without the card pack, "Alt-arts" without any
function noteHtml() {
  if (Lists.listSel() && !Lists.listTotal()) return `<p>${esc(t("lists_empty"))}</p>`;
  if (mode === "all" && !view.pack) return packNoteHtml("lib_all_nopack");   // ⑧: with why and „Load card data“
  if (mode === "alt" && !view.pick?.length) {
    // the web has no Scan Studio and no artists' catalogue (yet): only the own cards marked on the desktop (legal 03.11.)
    return `<p>${esc(t("lib_alt_empty"))}</p>`;
  }
  return "";
}
function drawModes() {
  for (const b of document.querySelectorAll("#lib .lmodes [data-mode]")) {
    const on = b.dataset.mode === mode;
    if (on && b.hidden) b.hidden = false;   // opened as "Alt-arts" from elsewhere: its pill shows too
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on);
    // a narrow phone: the bar swipes (it ends before the profile button) – the chosen mode is always whole in view
    if (on) {
      const m = b.parentElement, br = b.getBoundingClientRect(), mr = m.getBoundingClientRect();
      if (br.right > mr.right) m.scrollLeft += br.right - mr.right + 4;
      else if (br.left < mr.left) m.scrollLeft -= mr.left - br.left + 4;
    }
  }
}
function loadPack() {   // "All cards" without the pack yet: load it once, then draw again
  if (!ui.cards?.raw?.()?.pack) ui.cards?.ready?.then?.(() => renderLib(), () => renderLib());
}
function setMode(m) {
  if (m === mode) return renderLib();
  mode = m;
  if (m === "all") loadPack();
  renderLib();
}


function tileOf(p0) {
  if (tilesVersion !== view?.tkey) { tiles = new Map(); tilesVersion = view?.tkey; }
  let b = tiles.get(mode === "all" ? p0.id : p0.tile);
  if (!b) {
    const p = mode === "all" ? allTile(p0) : p0;
    b = document.createElement("button");
    // dimmed: "All cards" with "dim missing" – and a picked list: the cards you don't own (the tile shows the list's count)
    const listOn = !!Lists.listSel();
    b.className = "ct" + (mode === "all" && (listOn ? !p.own : !p.count && advDisplay()?.markOwned) ? " dim" : "") + (listOn ? " inlist" : "");
    const use = usageOf(p);   // CardTile's deck badge: the stack, filled when one of them is built, and how many decks
    b.innerHTML = `<div class="im"><div class="img"></div><div class="cc">${chips(p).map(c => `<span>${esc(c)}</span>`).join("")}</div>` +
                  (use.length ? `<span class="dkb${use.some(u => u[2]) ? " built" : ""}" data-dkb aria-label="${esc(tr("In your decks:"))}"><i aria-hidden="true"></i>${use.length}</span>` : "") +
                  (condOf(p) ? `<div class="cd">${esc(condOf(p))}</div>` : "") +
                  `</div><div class="nmrow"><div class="nm${prefs?.rarity_colors && p.rarity ? ` rar-${esc(p.rarity)}` : ""}">${esc(p.name)}</div>` +
                  (p.price != null ? `<span class="pr">${esc(money(p.price, currency()))}</span>` : "") + `</div><div class="sub"><b>${esc(View.setsText(p, disp()).toUpperCase())}</b>` +
                  (p.price != null ? `<span class="pr">${esc(money(p.price, currency()))}</span>` : "") + `</div>` +
                  (listOn ? `<div class="lsrow">${Lists.stepHtml(p.count || 0, tileCard(p))}</div>` : "");
    b.dataset.k = mode === "all" ? p0.id : p0.tile;   // the choice's key (lib-select.js)
    b._row = p0;   // the long press / slide of lib-select.js reads the row from the tile
    b.addEventListener("click", e => {
      if (e.target.closest("[data-dkb]") && !Sel.choosing()) {   // the badge: which decks (the desktop's hover tip)
        return ui.toast(tr("In your decks:") + " " + use.map(([d, n, built]) => `${d} (${n}×)${built ? " · " + tr("built") : ""}`).join(", "));
      }
      if (!Sel.tap(p0) && !Lists.stepTap(e, tileCard(p))) { seqOn = true; window.__bcZoom = { el: b, id: p.id }; openCard(p.id); }   // the card zoom (shell.js)
    });
    b._img = (mode !== "all" && modeDisplay()?.ownLang && langImage(p)) || p.img || View.cardImage(ui.cards, p.id);
    b._pid = p.id;
    tiles.set(p.tile, b);
  } else if (!b._img) {
    // made without an image (a copy synced in before this game's card data was on the phone): look again – the
    // card data's arrival ("bc-pack") draws again, and a tile kept in the grid gets no setThumb from drawWindow
    const url = View.lookAgain(b, ui.cards);
    if (url) {
      const im = b.querySelector(".img");
      if (b.isConnected) ui.setThumb(im, url); else im.classList.remove("none");
    }
  }
  return b;
}

// the card behind a tile for the list's −/+ (a print; with language and finish when the tile is one copy kind)
const tileCard = p => ({ id: p.id, name: p.name, set: p.set, number: p.number, lang: p.lang || "en", foil: !!p.foil });

// the rows [from, to) for the grid's position – before any change to the grid (reading it then costs no layout)
function wanted(grid) {
  const n = view.shown.length;
  if (!rowH) return { from: 0, to: Math.min(n, cols * 12) };   // not measured yet: the first rows, measured right after
  const top = Math.max(0, grid.scrollTop - headH - 2), h = grid.clientHeight || innerHeight;
  const r0 = Math.max(0, Math.floor(top / rowH) - BUFFER_ROWS), r1 = Math.ceil((top + h) / rowH) + BUFFER_ROWS;
  return { from: Math.min(n, r0 * cols), to: Math.min(n, r1 * cols) };
}

function drawWindow(force = false) {
  const grid = $("lib-grid");
  if (!view || $("lib").hidden) return;
  const fit = `${grid.clientWidth}|${cols}|${grid.classList.contains("setnum")}`;
  if (fit !== rowFor) rowH = 0;
  const w = wanted(grid);
  if (!force && win && w.from === win.from && w.to === win.to) return;
  const n = view.shown.length, rows = Math.ceil(n / cols);
  const want = view.shown.slice(w.from, w.to).map(tileOf);
  const [above, below] = spacers(grid);
  const keep = new Set([...want, above, below]);
  for (const el of [...grid.children]) if (!keep.has(el)) el.remove();
  // in order: walk the wanted tiles, insert where the grid differs
  let at = above.nextElementSibling;
  for (const b of want) {
    Sel.paintTile(b);
    if (b === at) { at = at.nextElementSibling; continue; }
    grid.insertBefore(b, at);
    const im = b.querySelector(".img");
    if (!im.firstChild && !im.classList.contains("none")) ui.setThumb(im, b._img);   // new, or put back before its image came
  }
  win = w;
  drawnTo = Math.max(drawnTo, w.to);
  if (!rowH && want.length) {      // once per width and column count: one tile's height + the gap
    rowH = want[0].offsetHeight + ROW_GAP;
    rowFor = fit;
    return drawWindow(true);       // now with the right rows (and the padding below)
  }
  // a spacer is a grid row too (one gap more): its height is the rows it stands for, less that gap
  const r0 = Math.floor(w.from / cols), r1 = Math.ceil(w.to / cols);
  const hold = (el, n) => { el.hidden = n <= 0; el.style.height = n > 0 ? `${n * rowH - ROW_GAP}px` : ""; };
  hold(above, r0);
  hold(below, rows - r1);
}
function spacers(grid) {
  let a = grid.firstElementChild, b = grid.lastElementChild;
  if (!a?.classList.contains("sp")) {
    grid.prepend(a = Object.assign(document.createElement("div"), { className: "sp", hidden: true }));
    grid.append(b = Object.assign(document.createElement("div"), { className: "sp", hidden: true }));
    for (const el of [a, b]) { el.style.gridColumn = "1 / -1"; el.setAttribute("aria-hidden", "true"); }
  }
  return [a, b];
}

function renderStatus(all, shown) {
  if (Lists.listSel()) {   // the list bar's words: "n cards on the list · n hidden by search or filters" (+ its value)
    const la = mode === "all" ? Lists.listAll(packRows() || []) : null;
    const total = Lists.listTotal(), k = shown.reduce((s, p) => s + ((la ? la.counts.get(p.id) : p.count) || 0), 0);
    const hidden = Math.max(0, total - k), v = pricesOn() ? Lists.listValue() : null;
    $("lib-status").textContent = tr("%1 cards on the list").replace("%1", total) +
      (hidden ? " · " + tr("%1 hidden by search or filters").replace("%1", hidden) : "") +
      (v != null ? " · " + tr("value") + " " + money(v, currency()) : "");
    const n = items.reduce((s, x) => s + x.count, 0);
    $("lib-tot").textContent = n ? Lists.cardsText(n) : "";
    return;
  }
  if (mode === "all") {   // the desktop: "<n> cards" (prints), no value
    const noPrice = !pricesOn() && (sort === "price" || priceAsked) ? t("lib_noprice") + " — " : "";
    $("lib-status").textContent = view.pack ? noPrice + Lists.cardsText(shown.length) : "";
    const n = items.reduce((s, x) => s + x.count, 0);
    $("lib-tot").textContent = n ? Lists.cardsText(n) : "";
    return;
  }
  if (mode === "alt") {   // the desktop: "<n> alt-arts"
    const k = shown.reduce((s, p) => s + p.count, 0);
    $("lib-status").textContent = shown.length ? tr("<b>{n}</b> alt-arts", { n: shown.length }).replace(/<\/?b>/g, "") + value(shown, " · ") : "";
    $("lib-tot").textContent = k ? Lists.cardsText(k) : "";
    return;
  }
  const n = items.reduce((s, x) => s + x.count, 0);
  const perLang = new Map();
  for (const x of items) { const l = (x.lang || "en").toUpperCase(); perLang.set(l, (perLang.get(l) || 0) + x.count); }
  const langs = [...perLang.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([l, k]) => `${l} ${k}`).join(" · ");
  const k = shown.reduce((s, p) => s + p.count, 0);   // the copies left by search, filters and Display options
  const head = shown.length !== all.length || k !== n ? t("lib_shown", { n: k }) + " — " : "";
  // by price without prices (Core Orbit): said once, quietly, in the status line – the order is then by name
  const noPrice = !pricesOn() && (sort === "price" || priceAsked) ? t("lib_noprice") + " — " : "";
  $("lib-status").textContent = !n ? "" : noPrice + head + t("lib_total", { n, k: all.length }) + value(shown, " · ") + (langs ? ` · ${langs}` : "");
  $("lib-veil").innerHTML = n && !pricesOn() ? " " + shortHtml() : "";   // Web-B: where the value stood
  $("lib-tot").textContent = n ? Lists.cardsText(n) : "";
}


// a picked list's bar (LibraryView listTools, row 1): its name – a tap renames it right there –, ✕ closes the list.
// The counts stand in the status line, "Clear all filters" with the chips (as before).
let lbarEdit = false;
function drawListBar() {
  const bar = $("lib-lbar"), on = !!Lists.listSel();
  bar.hidden = !on;
  if (!on) { lbarEdit = false; bar.innerHTML = ""; return; }
  const name = Lists.listName();
  if (lbarEdit && bar.querySelector("input")) return;   // typing: leave the field alone
  bar.innerHTML = lbarEdit
    ? `<input class="search" id="lib-lbar-in" value="${esc(name)}" maxlength="60" autocomplete="off" enterkeyhint="done">` +
      `<button type="button" class="key" data-lb="ok">${esc(tr("Done"))}</button>`
    : `<button type="button" class="lb-name" data-lb="rename" aria-label="${esc(tr("Rename"))}"><span>${esc(name)}</span><i aria-hidden="true">✎</i></button>` +
      `<button type="button" class="key lb-x" data-lb="close" aria-label="${esc(t("lb_close"))}">✕</button>`;
  if (lbarEdit) {
    const inp = $("lib-lbar-in");
    inp.focus(); inp.select();
    const ok = async () => { lbarEdit = false; await Lists.renameSel(inp.value); drawListBar(); };
    inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); ok(); } if (e.key === "Escape") { lbarEdit = false; drawListBar(); } });
    bar.querySelector('[data-lb="ok"]').addEventListener("click", ok);
  }
}

// the value of the shown copies (sum of price × count, like the desktop's "value" in the status line) – nothing without
// prices (Core Orbit: no € at all, not even 0)
function value(shown, sep) {
  if (!pricesOn()) return "";
  let v = 0;
  for (const p of shown) v += p.value ?? (p.price || 0) * (p.count || 0);
  return sep + tr("value") + " " + money(v, currency());
}

// the key "Advanced search (n)" (bright while filters are on, like update_adv_btn) and the chips under the tools row
function drawAdv() {
  const b = $("lib-adv-b");
  if (!b) return;
  const n = adv ? Adv.activeCount(adv, adv.game) : 0;
  b.textContent = word("Advanced search") + (n ? ` (${n})` : "");
  b.classList.toggle("on", n > 0);
  b.hidden = !adv;
  const g = $("lib-grp-b");
  g.textContent = word("Group by");
  g.classList.toggle("on", groupOpen() || groupActive());   // the desktop's button: active while open or grouping
  $("lib-sets-b").textContent = t("lib_sets_key");   // "Sets": only the key's word – the page keeps "Set completion" (Oliver 16.11.2026)
  const lb = $("lib-lists-b");
  lb.textContent = tr("Lists");
  lb.classList.toggle("on", !!Lists.listSel());
  // v2: „⋯“ is lit while one of its keys is on (grouping, a list) – the list itself is closed most of the time
  const tb = $("lib-tools-b");
  tb.setAttribute("aria-label", t("lib_tools"));
  tb.classList.toggle("on", g.classList.contains("on") || lb.classList.contains("on"));
  drawChips();
}

// the copies behind a tile of "My collection" (the choice's Change / To the trash): the Display options' copies the tile
// stands for – one kind of copy, or all prints / all sets of the card when the Display groups them (librarycore row items)
function tileItems(p) {
  if (mode === "all") return [];
  const keep = itemFilter(modeDisplay()), d = disp(), gk = groupKeep();
  const same = d.group_sets ? x => x.name === p.name : d.group_prints ? x => x.id === p.sid : x => View.copyKey(x) === p.tile;
  return srcItems().filter(x => same(x) && (!keep || keep(x)) && (!gk || gk(groupRow(x))));
}

// what Group by's tree counts: "All cards" the card rows search and filters leave; else the copies of the tiles search,
// filters and Display options leave (librarycore.mine_rows: group_base), as library rows with their card
function groupBase() {
  if (!view) renderLib();
  if (mode === "all") return { all: true, rows: view?.base || [] };
  const keep = itemFilter(modeDisplay()), d = disp(), base = view?.base || [];
  const ids = new Set(), names = new Set(), keys = new Set();
  for (const p of base) { ids.add(p.sid); names.add(p.name); keys.add(p.tile); }
  const inBase = x => (d.group_sets ? names.has(x.name) : d.group_prints ? ids.has(x.id) : keys.has(View.copyKey(x)));
  return { all: false, rows: srcItems().filter(x => (!keep || keep(x)) && inBase(x)).map(groupRow) };
}
// Set completion: a tap on a set shows it in "All cards" with this set as the set filter (the desktop's show_set)
function showSet(codes) {
  ui.closeSheet();
  if (adv) {
    let s = Adv.apply(adv, { sec: "sets", op: "reset" });
    s = Adv.apply(s, { sec: "sets", op: "add", codes });
    s = Adv.apply(s, { sec: "sets", op: "on", on: true });
    adv = s;
    saveAdv();
  }
  if (query) setQuery("");
  mode = "all";
  loadPack();
  renderLib();
}

// searchbox.SYNTAX_HELP for the phone: one row per example (code above, meaning below – 85 monospace characters
// don't fit 360 px)
const SYNTAX = [["t:elf  t:creature  t:legendary", "syn_type"], ["k:flying", "syn_kw"], ['o:"draw a card"', "syn_oracle"],
  ['n:dragon  a:"john avon"  ft:…', "syn_name"], ["c:rg  c=rg  c<=rg", "syn_color"], ["mv>=3  pow>4  tou<=2  eur<5", "syn_num"],
  ["r:mythic  s:fin  f:modern", "syn_rar"], ["year:1999  year>=2020", "syn_year"], ["-o:flying  -t:land  -r:common", "syn_minus"]];
const syntaxHtml = () => `<p class="lsy-h">${esc(t("syn_head"))}</p>` +
  SYNTAX.map(([c, k]) => `<div class="lsy-r"><code>${esc(c)}</code><span>${esc(t(k))}</span></div>`).join("") +
  `<p class="lsy-f">${esc(t("syn_rest"))}</p>`;

// the card page's artist: all their cards – "All cards" with a:"Name", which Enter's syntax turns into the chip
// "Artist: …" (qdetail.searchArtist: set_mode("all"), the search text, commit_syntax, then the library)
// W3: the card page swipes through the library's order – the cards as shown when one was opened from the grid (only
// then: from a deck, a binder or a link there is no order, and the card page doesn't swipe)
let seqOn = false;
addEventListener("hashchange", () => { const h = location.hash; if (!h.startsWith("#/card/") && !h.startsWith("#/lib")) seqOn = false; });
export function cardNext(id, dir) {
  if (!seqOn || !view?.shown?.length) return null;
  const ids = [];
  for (const p of view.shown) if (p?.id && ids[ids.length - 1] !== p.id) ids.push(p.id);
  const i = ids.indexOf(id);
  return i < 0 ? null : ids[i + dir] || null;
}

export function searchArtist(name) {
  const nm = String(name || "").trim();
  if (!nm) return;
  ui.closeSheet?.();
  mode = "all";
  loadPack();
  const text = `a:"${nm}"`;
  if (adv) {
    const r = Adv.commit(adv, text, adv.game, queryCtx());
    adv = r.state;
    saveAdv();
    setQuery(r.text);
  } else setQuery(text);
  if (location.hash !== "#/lib") location.hash = "#/lib";
}

// a wish's price for a list's value (only with prices): its print – or, for "any version", the cheapest print of the name
let wishMemo = null;      // [pack size|price day, Map(set|number -> price), Map(name -> cheapest price)]
function wishPrice(w) {
  const rows = packRows(true);
  if (!rows || !pricesOn()) return null;
  const key = `${rows.length}|${ui.prices?.day || ""}`;
  if (wishMemo?.[0] !== key) {
    const byPrint = new Map(), byName = new Map();
    for (const r of rows) {
      const p = priceOf(r);
      if (p == null) continue;
      const k = `${String(r.set).toLowerCase()}|${r.number}`;
      if (!byPrint.has(k) || r.lang === "en") byPrint.set(k, p);
      const n = String(r.name).toLowerCase();
      if (!byName.has(n) || p < byName.get(n)) byName.set(n, p);
    }
    wishMemo = [key, byPrint, byName];
  }
  return w.set && w.number ? wishMemo[1].get(`${String(w.set).toLowerCase()}|${w.number}`) ?? null : wishMemo[2].get(String(w.name).toLowerCase()) ?? null;
}
// a name's picture (a list's art, qtrade_lists._list_value_art): the desktop's carddb.by_names – the newest print, booster
// prints first – here the English ones; null without the card pack
let nameMemo = null;      // [cards, Map(lowercase name -> [id, booster, released])]
function printOfName(name) {
  const c = ui.cards?.raw?.();
  if (!c?.pack) return null;
  if (nameMemo?.[0] !== c) {
    const P = c.pack.prints, O = c.pack.oracle, best = new Map();
    for (let i = 0; i < P.id.length; i++) {
      if (P.lang[i] !== "en") continue;
      const n = String(O.name[P.o[i]]).toLowerCase(), boo = P.booster[i] ? 1 : 0;
      const rel = String(P.released[i] || c.pack.sets[P.set_code[i]]?.[1] || ""), b = best.get(n);
      if (!b || boo > b[1] || (boo === b[1] && rel > b[2])) best.set(n, [P.id[i] + "_0", boo, rel]);
    }
    for (const [n, v] of [...best]) if (n.includes(" // ") && !best.has(n.split(" // ")[0])) best.set(n.split(" // ")[0], v);   // front faces
    nameMemo = [c, best];
  }
  return nameMemo[1].get(String(name || "").toLowerCase())?.[0] ?? null;
}
// automatic trade lists (a saved search, trade.ruleCounts): which of these card ids match – the library's own search
function matchingIds(text, ids, f) {
  const game = GAMES[db?.game] || GAMES.mtg;
  const hit = matcher(f || {}, text || "", { game, price: priceOf, count: r => owned(r.id) });
  return ids.filter(id => { const c = ui.cards?.get(String(id).includes("_") ? id : id + "_0"); return c && hit({ ...c, id: c.id || id }); });
}

// ---------- the head over the grid: its room, folding while scrolling ----------
let folded = false, lastY = 0;
function measureHead() {
  const head = $("lib-head"), page = head?.parentElement;
  if (!head || !head.offsetHeight) return;
  const h = head.offsetHeight, r1 = $("lib-row1").offsetHeight;
  if (h === headH && page.style.getPropertyValue("--r1") === `${r1}px`) return;
  headH = h;
  page.style.setProperty("--lhead", `${h}px`);
  page.style.setProperty("--r1", `${r1}px`);
  if (view && !$("lib").hidden) drawWindow(true);
}
// "Group by" as a drop-down over the page (Oliver 29.11.2026: overlays, nothing moves): its panel lives outside the head
// (the head's height – the grid's room – stays), under the head's last row; the rest dims, a tap there closes it
let unspotGroup = null;
function placeGroup() {
  const g = $("lib-grp");
  if (!g) return;
  if (g.parentElement !== document.body) { document.body.appendChild(g); g.classList.add("drop"); }
  unspotGroup?.(); unspotGroup = null;
  if (!groupOpen()) return;
  const strip = $("lib-strip"), last = strip?.offsetHeight ? strip : document.querySelector("#lib .lhead .tools");
  g.style.top = Math.round(last.getBoundingClientRect().bottom) + "px";
  unspotGroup = spot($("lib-tools-b"), () => { if (groupOpen()) toggleGroup(); });
}
addEventListener("hashchange", () => { if (groupOpen() && !location.hash.startsWith("#/lib")) toggleGroup(); });
function setFolded(f) {
  if (f === folded) return;
  folded = f;
  $("lib-head")?.classList.toggle("folded", f);
  if (f) toolsOpen(false);   // v2: the „⋯“ list closes when the head folds away
}
// v2 (Oliver 16.11.2026): „⋯“ next to the sorting opens the five keys as a list in place, right under the search row;
// a key, a tap outside, Escape or scrolling the head away closes it
function toolsOpen(open) {
  const tm = $("lib-tools"), tb = $("lib-tools-b");
  if (!tm || !tb || tm.hidden === !open) return;
  if (open) {
    const h = $("lib-head").getBoundingClientRect(), r = tb.closest(".tools").getBoundingClientRect();
    tm.style.top = `${Math.round(r.bottom - h.top + 6)}px`;
  }
  tm.hidden = !open;
  tb.setAttribute("aria-expanded", String(open));
}
// down: the head folds (only the search row stays); up: it comes back; within its own room at the top: always open
function foldOnScroll(y) {
  const dy = y - lastY;
  lastY = y;
  if (y <= headH) return setFolded(false);
  if (dy > 4) setFolded(true);
  else if (dy < -4) setFolded(false);
}

export function initLib(fns) {
  ui = fns;
  readPrefs();
  addEventListener("bc-prefs", () => readPrefs());
  // the day's prices came (or went: Core Orbit) after the first drawing – gamedata.js "bc-prices"; the view key holds
  // the price day, so drawing again makes the tiles, values and price sort anew
  addEventListener("bc-prices", () => renderLib());
  addEventListener("bc-pack", () => { if (!$("lib").hidden) renderLib(); });   // ⑧: loading / loaded / failed again
  initMore({ cards: fns.cards, prices: fns.prices, busy: fns.busy, artist: searchArtist });
  // sort: the desktop's sorts as choices below the tools row
  const sb = $("lib-sort");
  sb.addEventListener("click", () => { const panel = choices(sb, sb.closest(".tools"),
    SORTS.map(k => ({ value: k, label: t("sort_" + k) })), sort, v => {
      if (v === sort) return toggleDir();   // the same sort again: the other way round
      sort = v; sortDir = null;              // a new sort: in its natural direction (qlibrary.setSort)
      renderLib();
    });
    // under the choices: what the current sort does (SortMenu's grey line, qlibrary.SORT_DESC)
    panel?.insertAdjacentHTML("beforeend", `<p class="sortdesc">${esc(t("sortd_" + sort))}</p>`);
  });
  // the arrow: reverse the direction, the choices stay closed (qlibrary.toggleSortDir)
  const toggleDir = () => {
    const nat = SORT_NATURAL[sort] || "asc";
    sortDir = reversed() ? null : nat === "desc" ? "asc" : "desc";
    renderLib();
  };
  $("lib-dir").addEventListener("click", toggleDir);
  // "?": the search syntax under the tools row (the desktop's tip on "?"), a second tap closes it
  $("lib-lbar").addEventListener("click", e => {
    const b = e.target.closest("[data-lb]");
    if (!b) return;
    if (b.dataset.lb === "rename") { lbarEdit = true; drawListBar(); }
    else if (b.dataset.lb === "close") Lists.listChips()[0]?.offTake();
  });
  // typing: the list follows a moment after the last key (one redraw for a quickly typed word)
  let typing = 0;
  $("lib-q").addEventListener("input", e => { query = e.target.value; clearTimeout(typing); typing = setTimeout(renderLib, 80); });
  // Enter: what the search syntax recognizes becomes chips of the advanced search, the rest stays in the field
  // (searchbox.commit_syntax)
  $("lib-q").addEventListener("keydown", e => {
    if (e.key !== "Enter" || !adv) return;
    e.preventDefault();
    clearTimeout(typing);
    const r = Adv.commit(adv, e.target.value, adv.game, queryCtx());
    adv = r.state;
    saveAdv();
    setQuery(r.text);
  });
  initAdv({ game: () => adv?.game || db?.game || "mtg", state: () => adv, set: setAdv, query: () => query, setQuery,
            cards: () => ui.cards?.raw?.() || null, openSheet: fns.openSheet, mode: () => mode,
            // no List chip in the row: a picked list has its own bar above (#lib-lbar, name + ✕) – like the desktop
            // (LibraryView: lead only without listBar; lead 05.11.)
            tailChips: groupChips,
            // the "?" of the search field: folded at the top of the sheet (Oliver 16.11.2026 – out of the library's head)
            help: () => ({ title: t("syn_title"), html: `<div class="lsyntax">${syntaxHtml()}</div>` }) });
  $("lib-adv-b").addEventListener("click", () => openAdv());
  // the rows that scroll sideways (the chips, the modes): also with a mouse (the PC preview, Oliver 29.11.)
  sideScroll($("lib-strip")); sideScroll(document.querySelector("#lib .lmodes"));
  initGroup({ game: () => db?.game || "mtg", mode: () => mode, cards: () => ui.cards?.raw?.() || null, pricesOn, sort: () => sort,
              changed: () => renderLib(), rows: groupBase, layout: () => { setFolded(false); drawAdv(); placeGroup(); } });
  $("lib-grp-b").addEventListener("click", toggleGroup);
  $("lib-tools-b").addEventListener("click", () => toolsOpen($("lib-tools").hidden));
  $("lib-tools").addEventListener("click", e => { if (e.target.closest(".tk")) toolsOpen(false); });
  document.addEventListener("pointerdown", e => {   // a tap outside the list and its key closes it
    if (!e.target.closest?.("#lib-tools, #lib-tools-b")) toolsOpen(false);
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") toolsOpen(false); });
  initSets({ cards: () => ui.cards?.raw?.() || null, rows: () => packRows(true) || [], items: () => items, pricesOn, toast: fns.toast,
             priceDay: () => ui.prices?.day || "", version: () => version, openSheet: fns.openSheet, showSet });
  $("lib-sets-b").addEventListener("click", () => { loadPack(); openSets(); });
  LO.configure({ matchingIds });
  Sel.initSelect({ db: () => db, mode: () => mode, shown: () => view?.shown || [], keyOf: p => (mode === "all" ? p.id : p.tile),
                   itemsOf: tileItems, drawnTo: () => drawnTo || view?.shown?.length || 0, pricesOn, currency, game: () => db?.game || "mtg",
                   price: p => (mode === "all" ? priceOf(p) : p.price),
                   finishes: () => forGame(db?.game || "mtg", ui.cards?.finishData?.() || {}), toast: (...a) => ui.toast(...a),
                   changed: () => reload().catch(e => console.error(e)) });
  Sel.initPress($("lib-grid"), b => b._row || null);   // W3: long press starts choosing, the finger slides on
  Lists.initLists({ db: () => db, items: () => items, mode: () => mode, setMode, pack: () => !!ui.cards?.raw?.()?.pack, pricesOn, currency,
                    itemPrice, wishPrice, printOfName, matchingIds, openSheet: fns.openSheet, closeSheet: fns.closeSheet, toast: fns.toast,
                    changed: () => renderLib() });
  $("lib-lists-b").addEventListener("click", () => { loadPack(); Lists.openLists(); });
  for (const b of document.querySelectorAll("#lib .lmodes [data-mode]")) b.addEventListener("click", () => setMode(b.dataset.mode));
  // "Alt-arts" waits hidden while there are none on the web yet (Oliver 29.11.2026): five quick taps on "All cards"
  // bring it out for this visit – the mode itself is unchanged
  let altTaps = [];
  document.querySelector('#lib .lmodes [data-mode="all"]')?.addEventListener("click", () => {
    const now = Date.now();
    altTaps = altTaps.filter(x => now - x < 2000).concat(now);
    const alt = document.querySelector('#lib .lmodes [data-mode="alt"]');
    if (altTaps.length >= 5 && alt?.hidden) { alt.hidden = false; drawModes(); }
  });
  // scrolling: the rows around the screen, at most once a frame
  const grid = $("lib-grid");
  let frame = 0;
  grid.addEventListener("scroll", () => {
    scrollTop = grid.scrollTop;
    foldOnScroll(scrollTop);
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; drawWindow(); });
  }, { passive: true });
  // the head's height is the grid's room at the top (Group by opening: the grid moves down); row 1 is what folds away
  let measuring = 0;   // the next frame: drawing in the observer's own callback would make it report a loop
  if ("ResizeObserver" in window) new ResizeObserver(() => { if (!measuring) measuring = requestAnimationFrame(() => { measuring = 0; measureHead(); }); }).observe($("lib-head"));
  measureHead();
  // another width (turned phone, window): the row height is measured again
  if ("ResizeObserver" in window) new ResizeObserver(() => { if (!$("lib").hidden && view) drawWindow(true); }).observe(grid);
  $("lib-scan").addEventListener("click", () => fns.scan());
  $("lib-import").addEventListener("click", () => { location.hash = "#/import/collection"; });
  $("lib-display-b").addEventListener("click", () => { location.hash = "#/settings/looks"; });
}
