// Bent°Corner Web – "More about the card" in the library's card sheet: prices, card text, legality, all prints from
// 98's card data (ctx.cards / ctx.prices); rulings and own lists still to come. Each row opens right below itself
// (no pop-out), one at a time; the data loads on the first open.
import { t, esc, money, getLang, OUT } from "./i18n.js";
import { loading } from "./ui.js";
import { activeGame } from "./gamedata.js";
import { marketLinks } from "./logic/shoplinks.js";

const LEGAL = { legal: "lg_legal", banned: "lg_banned", restricted: "lg_restricted", not_legal: "lg_not" };
// the formats shown first (the rest under them), names as the formats are known
const FORMATS = [["standard", "Standard"], ["pioneer", "Pioneer"], ["modern", "Modern"], ["legacy", "Legacy"],
  ["vintage", "Vintage"], ["commander", "Commander"], ["pauper", "Pauper"], ["brawl", "Brawl"], ["historic", "Historic"],
  ["timeless", "Timeless"], ["alchemy", "Alchemy"], ["explorer", "Explorer"], ["standardbrawl", "Standard Brawl"],
  ["paupercommander", "Pauper Commander"], ["duel", "Duel Commander"], ["oathbreaker", "Oathbreaker"],
  ["penny", "Penny Dreadful"], ["predh", "PreDH"], ["premodern", "Premodern"], ["oldschool", "Old School"],
  ["future", "Future"], ["gladiator", "Gladiator"], ["competitivebrawl", "Competitive Brawl"]];
const PRINTS_FIRST = 25;

let api = null;        // { cards, prices, busy(), artist(name) }

export function initMore(fns) { api = fns; }

// the card sheet opened: start loading what "Card text" needs (card data + details) right away, so the row is
// mostly ready when it is tapped – never while the camera or a scan runs (scanner's rule: nothing alongside it)
export function prefetchMore(id) {
  if (!api || api.busy?.()) return;
  api.cards.details(id).catch(() => {});
}

export { fill as fillMore };   // the card page's folds (pages/card.js) fill themselves with the same contents
async function fill(panel, key, id) {
  panel.innerHTML = loading(esc(t("loading")));   // the loading sign while card data / details arrive
  try { await api.cards.ready; } catch (e) { /* no card data: say so below */ }
  const c = api.cards.get(id);
  if (!c || !c.type_line && key !== "prices") { panel.innerHTML = `<div class="mnote">${esc(t("more_nodata"))}</div>`; return; }
  if (key === "prices") panel.innerHTML = prices(id);
  if (key === "text") {
    panel.innerHTML = text(c);
    const d = await api.cards.details(id).catch(() => null);
    if (d && panel.isConnected) panel.insertAdjacentHTML("beforeend", extra(d));
    const a = panel.querySelector("[data-artist]");
    if (a && api.artist) a.addEventListener("click", () => api.artist(a.dataset.artist));
  }
  if (key === "legal") panel.innerHTML = legal(c);
  if (key === "prints") prints(panel, id);
}

function prices(id) {
  const p = api.prices.get(id)?.all;
  if (!p || Object.values(p).every(v => v == null)) return `<div class="mnote">${esc(t("more_noprice"))}</div>`;
  const row = (label, a, b, cur) => `<div class="mkv"><span>${esc(label)}</span><b>${esc(money(a, cur) || "–")}</b>` +
                                    `<b>${esc(money(b, cur) || "–")}</b></div>`;
  // Pokémon without € (legal 03.11.: not passed on until Cardmarket answers): a line to Cardmarket instead of "– –"
  const game = activeGame()?.key || "mtg", noEur = p.eur == null && p.eur_foil == null;
  const cm = noEur && game === "pokemon" ? marketLinks(api.cards.get(id), { game, appLang: getLang() }).find(l => l.key === "cardmarket") : null;
  return `<div class="mkv head"><span></span><b>${esc(t("pr_normal"))}</b><b>Foil</b></div>` +
         (cm ? "" : row("Cardmarket", p.eur, p.eur_foil, "EUR")) + row("TCGplayer", p.usd, p.usd_foil, "USD") +
         (cm ? `<a class="mnote mcm" href="${esc(cm.url)}" target="_blank" rel="noopener noreferrer">${esc(t("pr_cm_web"))}${OUT}</a>` : "") +
         (api.prices.day ? `<div class="mnote">${esc(t("pr_day", { day: new Date(api.prices.day).toLocaleDateString(getLang() === "de" ? "de-DE" : "en-GB") }))}</div>` : "");
}

// {T}, {2}, {U}, {W/P} … as small round marks in grey (no colors – design rule); the title says what it is
const SYM = { T: "↷", Q: "↶", S: "❄", CHAOS: "✺" };
const sym = s => esc(s).replace(/\{([^}]+)\}/g, (_, x) => {
  const k = x.toUpperCase();
  return `<i class="ms${k.length > 2 ? " w" : ""}" title="{${k}}">${SYM[k] || k.replace("/", "")}</i>`;
});

function text(c) {
  const name = c.face_name || c.name;
  const stats = c.power != null ? `${c.power}/${c.toughness}` : c.loyalty != null ? `◇ ${c.loyalty}` : "";
  const body = String(c.oracle_text || "").split("\n").map(l => `<p>${sym(l)}</p>`).join("");
  return `<div class="mtext"><div class="mt-head"><b>${esc(name)}</b><span class="mcost">${sym(c.mana_cost || "")}</span></div>` +
         `<div class="mt-type">${esc(c.type_line || "")}</div>${body}` + (stats ? `<div class="mt-stats">${esc(stats)}</div>` : "") + `</div>`;
}
function extra(d) {
  return (d.flavor_text ? `<div class="mt-flavor">${String(d.flavor_text).split("\n").map(l => `<p>${esc(l)}</p>`).join("")}</div>` : "") +
         // the artist: a tap shows all their cards (ArtistTag → qdetail.searchArtist: All cards with a:"Name")
         (d.artist ? `<button type="button" class="mnote martist" data-artist="${esc(d.artist)}">${esc(t("mt_artist", { name: d.artist }))} ›</button>` : "");
}

function legal(c) {
  let l = {};
  try { l = JSON.parse(c.legalities || "{}"); } catch (e) { /* none */ }
  const known = new Map(FORMATS);
  const keys = [...FORMATS.map(f => f[0]).filter(k => k in l), ...Object.keys(l).filter(k => !known.has(k))];
  if (!keys.length) return `<div class="mnote">${esc(t("more_nodata"))}</div>`;
  // where it may be played (legal, banned, restricted) as rows; the rest in one quiet line – only known formats there
  const shown = keys.filter(k => (l[k] || "not_legal") !== "not_legal");
  const not = keys.filter(k => (l[k] || "not_legal") === "not_legal" && known.has(k)).map(k => known.get(k));
  return (shown.length ? `<div class="mlegal">` + shown.map(k => {
    const v = l[k];
    return `<div class="lg ${/^[a-z_]+$/.test(v) ? v : ""}"><span>${esc(known.get(k) || k)}</span><b>${esc(t(LEGAL[v] || "lg_not"))}</b></div>`;
  }).join("") + `</div>` : "") + (not.length ? `<div class="mnote">${esc(t("lg_not_in", { list: not.join(", ") }))}</div>` : "");
}

function prints(panel, id, all = false) {
  const list = api.cards.printsOf(id);
  const shown = all ? list : list.slice(0, PRINTS_FIRST);
  panel.innerHTML = `<div class="mnote">${esc(t("pt_count", { n: list.length }))}</div>` + shown.map(p => {
    const pr = api.prices.get(p.id)?.eur;
    return `<div class="mprint${p.id === id ? " me" : ""}"><span><b>${esc(String(p.set).toUpperCase())}</b> · ${esc(p.number)}` +
           `${p.lang && p.lang !== "en" ? " · " + esc(p.lang.toUpperCase()) : ""}</span><span class="dim">${esc(p.set_name || "")}</span>` +
           `<b>${esc(money(pr, "EUR"))}</b></div>`;
  }).join("") + (shown.length < list.length ? `<button type="button" class="key wide mall">${esc(t("pt_all", { n: list.length }))}</button>` : "");
  panel.querySelector(".mall")?.addEventListener("click", () => prints(panel, id, true));
}
