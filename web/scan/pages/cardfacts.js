// The card page's sections "Card", "Print" and "IDs" and the comparison of two prints – the desktop's
// ui/librarycore.fill_text (sec card / print / ids) and DetailView's compare, for the phone.
// The desktop fills much of it from Scryfall's full card it fetches; the web has its pack (cards.js) and the details
// file (gamedata.loadDetails, only when a card page asks): every row whose data isn't there is left out (no "soon").
// Fields the details file carries once performance's bulk build is in (lead 03.11.): oracle_id, illustration_id,
// set_type, frame, watermark, security_stamp, textless, oversized, reprint, promo, variation, story_spotlight,
// content_warning, digital, games, color_indicator, produced_mana, hand_modifier, life_modifier, all_parts.
import { esc, tr, getLang } from "../i18n.js";
import { GROUP_GAMES } from "../logic/grouping.js";
import { ALL_LANGS } from "../logic/collection.js";

const BORDER = { black: "black", white: "white", borderless: "borderless", silver: "silver", gold: "gold", yellow: "yellow" };
const GAMES_NAMES = { paper: "Paper", arena: "MTG Arena", mtgo: "MTG Online" };

export const pretty = s => (s ? String(s).replace(/_/g, " ").trim().replace(/\b\w/g, ch => ch.toUpperCase()) : "");   // _pretty
const list = v => (Array.isArray(v) ? v : String(v || "").split(",")).map(x => String(x).trim()).filter(Boolean);
export function date(iso) {   // _date, in the reader's language
  const d = iso && new Date(String(iso).slice(0, 10) + "T12:00:00");
  return d && !isNaN(d) ? d.toLocaleDateString(getLang() === "de" ? "de-DE" : "en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }) : iso || "";
}
// colours as the grey marks of the card text (no colours in the UI – design rule); none = "colorless"
const colors = cs => (cs ? [...String(cs).replace(/[^WUBRGC]/gi, "")].map(c => `<i class="ms" title="{${c}}">${esc(c)}</i>`).join("") : esc(tr("colorless")));
export const rarityName = (game, r) => {
  const hit = (GROUP_GAMES[game]?.rarities || []).find(([k]) => k === String(r || "").toLowerCase());
  return hit ? tr(hit[1]) : pretty(r);
};
const rows = rs => rs.filter(Boolean).map(([l, v, raw]) => `<div class="cf-row"><span>${esc(l)}</span><b>${raw ? v : esc(v)}</b></div>`).join("");

// "Card": Magic's mana value, colours, keywords, layout …; other games their card type and HP (fill_text sec card)
export function cardHtml(c, d, game, t) {
  const r = [];
  if (game !== "mtg") {
    if (c.type_line) r.push([tr("Card type"), c.type_line]);
    if (c.power) r.push([tr("HP"), String(c.power)]);
  } else {
    if (c.cmc != null) r.push([tr("Mana value"), String(+c.cmc)]);
    if (c.colors != null) r.push([tr("Colors"), colors(c.colors), true]);
    if (c.color_identity != null) r.push([tr("Color identity"), colors(c.color_identity), true]);
    if (d?.color_indicator) r.push([tr("Color indicator"), colors(d.color_indicator), true]);
    if (d?.produced_mana) r.push([tr("Produces mana"), colors(d.produced_mana), true]);
  }
  const kw = list(c.keywords);
  if (kw.length) r.push([tr("Keywords"), kw.join(", ")]);
  if (d?.hand_modifier || d?.life_modifier) r.push([tr("Hand / life"), `${d.hand_modifier ?? "–"} / ${d.life_modifier ?? "–"}`]);
  if (c.layout && game === "mtg") r.push([t("cf_layout"), pretty(c.layout)]);
  const parts = Array.isArray(d?.all_parts) ? d.all_parts : [];
  if (parts.length) r.push([tr("Related cards"), parts.map(p => `${esc(p.name)} <small>· ${esc(pretty(p.component))} · ${esc(p.type_line || "")}</small>`).join("<br>"), true]);
  return rows(r);
}

// first printing: Scryfall's "reprint" when the details have it, else this print is among the earliest of its card
function firstPrint(c, d, prints) {
  if (d && d.reprint != null) return !d.reprint;
  const days = prints.map(p => String(p.released || "")).filter(Boolean).sort();
  return !!(days.length && c.released && String(c.released) <= days[0]);
}

// "Print": set, number · rarity, released, artist (a tap: all their cards), language, finishes, look, promo, traits
export function printHtml(c, d, prints, game, t, { finishName = x => pretty(x) } = {}) {
  const r = [];
  if (c.set_name) r.push([tr("Set"), `${c.set_name} (${String(c.set || "").toUpperCase()})${d?.set_type ? " · " + pretty(d.set_type) : ""}`]);
  r.push([tr("Number"), `#${c.number} · ${rarityName(game, c.rarity)}`]);
  if (c.released) r.push([tr("Released"), date(c.released)]);
  if (d?.artist) r.push([t("cf_illustration"), `<button type="button" class="cf-artist" data-artist="${esc(d.artist)}">${esc(d.artist)} ›</button>`, true]);
  if (c.lang) r.push([tr("Language of this record"), ALL_LANGS.find(x => x[0] === c.lang)?.[2] || c.lang]);
  const fin = list(c.finishes);
  if (fin.length) r.push([tr("Finishes"), fin.map(finishName).join(", ")]);
  const looks = [];
  if (d?.frame) looks.push(t("cf_frame", { x: d.frame }));
  looks.push(...list(c.frame_effects).map(pretty));
  if (c.border_color) looks.push(t("cf_border", { x: t("cf_b_" + (BORDER[c.border_color] || "black")) }));
  if (c.full_art) looks.push("Full Art");
  if (d?.textless) looks.push(tr("Textless"));
  if (d?.oversized) looks.push(tr("Oversized"));
  if (looks.length) r.push([tr("Look"), looks.join(" · ")]);
  if (d?.watermark) r.push([tr("Watermark"), pretty(d.watermark)]);
  if (d?.security_stamp) r.push([tr("Security stamp"), pretty(d.security_stamp)]);
  const promo = list(c.promo_types);
  if (promo.length) r.push([t("cf_promo"), promo.map(pretty).join(", ")]);
  const flags = [firstPrint(c, d, prints) ? tr("First printing") : tr("Reprint"), c.booster ? tr("in boosters") : tr("not in boosters")];
  if (c.reserved) flags.push("Reserved List");
  if (c.game_changer) flags.push("Game Changer");
  for (const [k, label] of [["story_spotlight", "Story Spotlight"], ["variation", tr("Variant")], ["digital", tr("digital only")],
                            ["promo", "Promo"], ["content_warning", tr("Content warning")]]) if (d?.[k]) flags.push(label);
  r.push([tr("Traits"), flags.join(" · ")]);
  const g = list(d?.games);
  if (g.length) r.push([tr("Playable in"), g.map(x => GAMES_NAMES[x] || x).join(", ")]);
  return rows(r);
}

// "IDs": the print's id (Magic: Scryfall), the card's and the illustration's when the details have them – a tap copies
export function idsHtml(c, d, game, t) {
  const id = String(c.id || "").replace(/_\d+$/, "");
  const r = [[game === "mtg" ? "Scryfall ID" : t("cf_id"), id]];
  if (d?.oracle_id) r.push(["Oracle ID", d.oracle_id]);
  if (d?.illustration_id) r.push([t("cf_illu_id"), d.illustration_id]);
  return r.map(([l, v]) => `<button type="button" class="cf-row cf-id" data-copy="${esc(v)}"><span>${esc(l)}</span><b>${esc(v)}</b></button>`).join("");
}

// ---------- comparing two prints (DetailView's compare; the phone: one below the strip, two pictures, one table) ----------
// rows: [label, left, right] – the same values dimmed, the differing ones bright (selection = brightness)
export function compareHtml(a, b, { game, t, price = () => "", own = () => 0, finishName = x => pretty(x), swapped = false }) {
  const [l, r] = swapped ? [b, a] : [a, b];
  const look = c => [...list(c.frame_effects).map(pretty), c.border_color ? t("cf_b_" + (BORDER[c.border_color] || "black")) : "",
                     c.full_art ? "Full Art" : ""].filter(Boolean).join(" · ") || "–";
  const line = (label, f) => {
    const x = f(l) || "–", y = f(r) || "–";
    return `<div class="cmp-row${x === y ? " same" : ""}"><span>${esc(label)}</span><b>${esc(x)}</b><b>${esc(y)}</b></div>`;
  };
  return `<div class="cmp" role="region" aria-label="${esc(t("cmp_title"))}">` +
    `<div class="cmp-pics"><span class="cmp-img" data-cmp-img="${esc(l.id)}"></span><span class="cmp-img" data-cmp-img="${esc(r.id)}"></span></div>` +
    line("Set", c => String(c.set || "").toUpperCase()) +
    line(tr("Number"), c => `#${c.number}`) +
    line(t("cf_rarity"), c => rarityName(game, c.rarity)) +
    line(tr("Released"), c => date(c.released)) +
    line(t("cf_price"), price) +
    line(tr("Finishes"), c => list(c.finishes).map(finishName).join(", ")) +
    line(tr("Look"), look) +
    line(t("cf_promo"), c => list(c.promo_types).map(pretty).join(", ")) +
    line(t("lc_mine"), c => `${own(c)}×`) +
    `<div class="cmp-keys"><button type="button" class="key" data-cmp="close">✕</button>` +
    `<button type="button" class="key" data-cmp="swap">${esc(t("cmp_swap"))}</button>` +
    `<button type="button" class="key on" data-cmp="open" data-id="${esc(b.id)}">${esc(t("cmp_open"))}</button></div></div>`;
}
