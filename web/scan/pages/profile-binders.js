// Bent°Corner Web – Profile → "Your binders" (ports 02.11.2026; desktop ProfilePage + BinderGrid + qprofile.binderTiles /
// newBinder). The binders themselves are library's (lib-binders.js, #/binder/<id>); this is the grid on the profile.
// A tile: the first card's picture, name, value ("–" without prices, nothing in Core), "{have} of {n} cards"; a tap opens
// the binder. "+ New binder": name and size (3×3 · 4×3 · 2×2) in the tile, like the desktop; at most 8 binders.
// Not in the web: "shared / private" (needs the mailbox – comes with friends by ID).
// All games (library 03.11., qprofile.binderTiles): a chip with the game on every tile; another game's binder opens as a
// view without switching, its numbers and picture from what was saved (lib-binders.js); a game that can't be played
// right now is dimmed. "+ New binder" asks for the game when you have more than one – in another game it waits there
// (said in the tile, no pop-up).
import { t, tr, esc, money as fmt } from "../i18n.js";
import { binderTiles, onBinders, openBinder, newBinder, binderGames, MAX_BINDERS, SIZES } from "../lib-binders.js";

let ctx = null, adding = false, size = "3x3", typed = "", off = null;   // typed: the name so far (kept when the size is picked)
let newGame = null, waiting = "";   // the game for "+ New binder" (null: the open one); the "waits in …" line
const NICK = { mtg: "Magic", pokemon: "Pokémon", yugioh: "Yu-Gi-Oh!", lorcana: "Lorcana" };   // games.NICK
export function initBinders(c) { ctx = c; }
export function listenBinders(redraw) { off?.(); off = onBinders(ctx, redraw); }
export function stopBinders() { off?.(); off = null; adding = false; waiting = ""; }

export async function bindersHtml() {
  const tiles = await binderTiles(ctx);
  const games = adding ? await binderGames(ctx) : [];
  let h = `<h3 class="sec">${esc(tr("YOUR BINDERS"))}</h3><div class="pf-binders">`;
  for (const b of tiles) {
    const cards = b.owned == null ? t(b.cards === 1 ? "pf_card1" : "pf_cards", { n: b.cards }) : t("pf_of_cards", { a: b.owned, n: b.cards });
    const meta = [b.value != null ? (b.value ? fmt(b.value, "EUR") : "–") : "", cards].filter(Boolean).join(" · ");
    h += `<button type="button" class="pf-bt${b.ready ? "" : " dim"}" data-binder="${esc(b.id)}" data-game="${esc(b.game)}">` +
         `<span class="thumb pf-bart" data-art="${esc(b.art || "")}" data-url="${esc(b.artUrl || "")}"></span>` +
         `<span class="pf-bchip">${esc(b.chip)}</span><b>${esc(b.name || tr("Binders"))}</b><small>${esc(meta)}</small></button>`;
  }
  if (tiles.length < MAX_BINDERS) {
    h += adding
      ? `<div class="pf-bt pf-bnew on"><input class="search pf-bname" type="text" autocomplete="off" spellcheck="false" enterkeyhint="done" maxlength="60" placeholder="${esc(tr("New binder"))}" value="${esc(typed)}">` +
        `<div class="seg pf-bsize" role="group">${SIZES.map(([c, r]) => `<button type="button" data-size="${c}x${r}" class="${size === `${c}x${r}` ? "on" : ""}">${c}×${r}</button>`).join("")}</div>` +
        (games.length > 1 ? `<div class="seg pf-bgame" role="group">${games.map(g => `<button type="button" data-bgame="${esc(g.key)}" aria-label="${esc(g.name)}" ` +
          `class="${(newGame || games[0].key) === g.key ? "on" : ""}">${esc(g.chip)}</button>`).join("")}</div>` : "") +
        `<div class="tr-fkeys"><button type="button" class="key" data-bn="cancel">${esc(tr("Cancel"))}</button>` +
        `<button type="button" class="key on" data-bn="ok">${esc(tr("Create"))}</button></div></div>`
      : `<button type="button" class="pf-bt pf-bnew" data-bn="new"><span class="pf-bplus" aria-hidden="true">+</span><b>${esc(tr("New binder"))}</b></button>`;
  }
  return h + `</div>` + (waiting ? `<p class="why pf-bwait">${esc(waiting)}</p>` : "");
}

export function wireBinders(root, redraw) {
  for (const el of root.querySelectorAll(".pf-bart")) {   // the open game: from its cards; another: the saved picture
    const c = el.dataset.art && ctx.cards.get(el.dataset.art);
    ctx.ui.thumb(el, c ? ctx.cards.image(c, "normal") : el.dataset.url || "");
  }
  for (const b of root.querySelectorAll("[data-binder]")) b.addEventListener("click", () => openBinder(b.dataset.binder, b.dataset.game));
  const on = (k, fn) => root.querySelector(`[data-bn="${k}"]`)?.addEventListener("click", fn);
  on("new", () => { adding = true; typed = ""; newGame = null; waiting = ""; redraw().then?.(() => root.querySelector(".pf-bname")?.focus()); });
  on("cancel", () => { adding = false; redraw(); });
  for (const b of root.querySelectorAll("[data-size]")) b.addEventListener("click", () => { size = b.dataset.size; redraw(); });
  for (const b of root.querySelectorAll("[data-bgame]")) b.addEventListener("click", () => { newGame = b.dataset.bgame; redraw(); });
  const name = root.querySelector(".pf-bname");
  name?.addEventListener("input", () => { typed = name.value; });
  const ok = async () => {   // qprofile.newBinder: an empty name becomes "Binders"; opens the new binder – in another game it waits
    const [c, r] = size.split("x").map(Number);
    const title = (name?.value || typed).trim() || tr("Binders");
    const here = !newGame || newGame === ctx.game.key;
    const id = await newBinder(ctx, title, c, r, here ? null : newGame);
    adding = false; typed = "";
    if (id && here) return openBinder(id);
    if (id) waiting = t("pf_bwait", { name: title, game: NICK[newGame] || newGame });   // qprofile: "… is now waiting in Pokémon."
    newGame = null;
    redraw();
  };
  on("ok", ok);
  name?.addEventListener("keydown", e => { if (e.key === "Enter") ok(); else if (e.key === "Escape") { adding = false; redraw(); } });
}
