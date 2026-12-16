// Bent°Corner Web – the deck editor's "Info" tab: the desktop's deck info (collection/deckcore.py StatsPanel +
// ui/qdeckedit.py _build_stats) in one column for the phone: key figures, bracket with reasons, curve, colours, card
// types, functions (a tap shows those cards), "What counts where?", tokens (counters, saved at once), chances
// (ui/qtesting.chance_items), notes, missing cards. Greyscale like the statistics; the numbers: logic/decks.js analyze.
// Combos: only the local list of known pairs – Commander Spellbook / EDHTop16 stay on the PC for now (lead 03.11.).
import * as D from "../logic/decks.js";
import * as P from "../logic/deckpage.js";
import { deckGame } from "../logic/deckgames.js";
import { GAME_DESC } from "../logic/advsearch.js";
import { esc, tr, foldInfo } from "../i18n.js";
import RULES, { WORDS } from "../i18n/deckrules.js";

const RX = RULES.map(([p, to]) => [new RegExp(`^(?:${p})$`), to]);
// tr() for a composed desktop text (deck notes, bracket reasons): whole texts first, then de.py's RULES like
// system/i18n.tr (the first pattern that matches the whole text)
// WORDS: the deck descriptions' own words (legacy German keys like "Kreaturen" too). Magic's "Ramp" and "Removal" stay
// as Magic players say them: de.py has them with Lorcana's / Yu-Gi-Oh!'s meaning (reported to lead 03.11.)
const MTG_SAME = new Set(["Ramp", "Removal"]);
export function trw(text, lang, game = "mtg") {
  if (text == null) return "";
  if (game === "mtg" && MTG_SAME.has(text)) return text;
  const w = WORDS[text];
  if (w) return w[lang === "de" ? 1 : 0];
  const whole = tr(text);
  if (whole !== text || lang !== "de") return whole;
  for (const [rx, to] of RX) if (rx.test(text)) return text.replace(rx, to);
  return text;
}

const shades = ["var(--hi)", "var(--text2)", "var(--muted)", "var(--dim)", "var(--line2)", "var(--line)"];
const MANA_NAMES = { W: "White", U: "Blue", B: "Black", R: "Red", G: "Green", C: "Colorless" };

// opts: {t, lang, money(v), priced, deck, rows, game, picked: "kind:i" | null}
export function render(a, o) {
  const { t, deck } = o, g = deckGame(o.game), lang = o.lang;
  const w = x => trw(x, lang, o.game);
  const generic = a.kpis != null;
  const num = v => String(Math.round(v));
  const kpi = (l, v, sub = "", strong = false) =>
    `<div class="dk-kpi${strong ? " hi" : ""}"><span class="dk-kl">${esc(l)}</span><span class="dk-kv">${esc(v)}</span>${sub ? `<span class="dk-ks">${esc(sub)}</span>` : ""}</div>`;
  const total = generic ? (a.total ?? a.count) : a.count;
  const ownShare = total ? a.owned / total * 100 : 0;
  const missN = a.missing.reduce((n, [, k]) => n + k, 0);
  let html = `<div class="dk-kpis">`;
  if (generic) {
    a.kpis.slice(0, 3).forEach(([name, v, sub], i) => { html += kpi(w(name), num(v), sub ? w(sub) : "", i === 0); });
  } else {
    html += kpi(tr("Cards"), `${a.count}${a.size ? " / " + a.size : ""}`, "", true) +
            kpi(tr("Ø mana value"), lang === "de" ? a.avg_mv.toFixed(2).replace(".", ",") : a.avg_mv.toFixed(2), tr("without lands")) +
            kpi(tr("Lands"), num(a.lands));
  }
  html += `</div><div class="dk-kpis">`;
  if (o.priced) html += kpi(tr("Value"), o.money(a.price), "", true);
  html += kpi(t("dk_owned"), `${ownShare.toFixed(0)} %`, t("dk_of", { n: a.owned, m: total }));
  html += o.priced ? kpi(tr("Still missing"), o.money(a.missing_price), missN === 1 ? t("dk_card1") : t("dk_cards", { n: missN }))
                   : kpi(tr("Still missing"), num(missN));
  if (generic) for (const [name, v, sub] of a.kpis.slice(3, 4)) html += kpi(w(name), num(v), sub ? w(sub) : "");
  html += `</div>`;
  // bracket (Commander): the level, its name, the reasons
  if (!generic && deck.format === "commander") {
    html += `<div class="dk-bracket"><div class="dk-bh"><b>${esc(tr("Bracket"))}</b><span>${esc(tr("(Deck info: estimated from card text and various sources)"))}</span></div>` +
      `<div class="dk-bl"><b>${a.bracket}</b><span>${esc(D.BRACKETS[a.bracket])}</span></div>` +
      `<ul>${a.bracket_reasons.map(x => `<li>${esc(x.startsWith("Offline, combos come only") ? t("dk_offline_combos") : w(x))}</li>`).join("")}</ul></div>`;
    // combos: the local list of known pairs; online lookups (Spellbook, EDHTop16) stay on the PC
    html += sec(t("dk_combos"), (a.combos.length
      ? `<p class="dk-p">${a.combos.map(([x, y]) => `• ${esc(x)} + ${esc(y)}`).join("<br>")}</p>`
      : `<p class="dk-p dim">${esc(t("dk_no_combo"))}</p>`) + `<p class="dk-note">${esc(t("dk_combos_pc"))}</p>`);
  }
  // the charts: curve, colours, types, functions – a tap on a bar shows those cards (again: closes)
  const pick = (kind, i, label, rows) => o.picked === `${kind}:${i}` ? pickedList(label, rows, t) : "";
  if (generic) {
    const cm = a.curve_meta;
    html += sec(w(cm.title), cols(a.curve, cm.labels.map(w), "curve", o.picked) +
      cm.labels.map((lab, i) => pick("curve", i, w(lab), a.curve_rows[i] || [])).join(""), cm.sub ? w(cm.sub) : "");
  } else {
    const labels = [0, 1, 2, 3, 4, 5, 6, "7+"].map(String);
    html += sec(tr("Mana curve"), cols(a.curve, labels, "curve", o.picked, a.curve_creatures) +
      labels.map((lab, i) => pick("curve", i, t("dk_mv", { n: lab }), (a.curve_rows || [])[i] || [])).join(""),
      t("dk_curve_sub", { avg: lang === "de" ? a.avg_mv.toFixed(2).replace(".", ",") : a.avg_mv.toFixed(2) }));
  }
  const pal = generic ? [...g.palette] : [..."WUBRGC"];
  const gNames = Object.fromEntries((GAME_DESC[o.game]?.colors || []).map(([k, n]) => [k, n]));   // games/<g>.color_names
  const colorName = c => generic ? w(gNames[c] || c) : w(MANA_NAMES[c]);
  const colors = pal.filter(c => a.colors[c]);
  html += sec(tr("Colors"), donut(colors.map(c => [colorName(c), a.colors[c]]),
    num(colors.reduce((s, c) => s + a.colors[c], 0)), generic ? tr("Cards") : tr("symbols"), "colors", o.picked) +
    colors.map((c, i) => pick("colors", i, colorName(c), a.color_rows?.[c] || [])).join(""));
  const typeNames = Object.fromEntries(g.typeOrder);
  const types = Object.entries(a.types).sort((x, y) => y[1] - x[1]);
  html += sec(tr("Card types"), bars(types.map(([k, n]) => [w(typeNames[k] || k), n, ""]), "types", o.picked) +
    types.map(([k], i) => pick("types", i, w(typeNames[k] || k), a.type_rows?.[k] || [])).join(""));
  const roles = Object.entries(a.roles);
  if (roles.length) {
    html += sec(tr("Functions"), bars(roles.map(([k, n]) => [w(k), n, a.role_cards[k].slice(0, 8).join(", ") + (a.role_cards[k].length > 8 ? " …" : "")]), "roles", o.picked) +
      roles.map(([k], i) => pick("roles", i, w(k), a.role_rows?.[k] || [])).join(""));
    const help = generic ? a.role_help : D.ROLE_HELP;
    html += sec(tr("What counts where?"), roles.map(([k]) => {
      const cards = generic ? [...new Set(a.role_cards[k])] : a.role_cards[k];
      return `<p class="dk-p"><b>${esc(w(k))}</b> <span class="dim">– ${esc(w(help?.[k] || ""))}</span><br>` +
        (cards.length ? esc(cards.join(", ")) : `<span class="dim">${esc(t("dk_none"))}</span>`) + `</p>`;
    }).join("") + `<p class="dk-note">${esc(generic ? tr("Estimated from the card text.") : tr("Estimated from the rules text – a card can be in several categories."))}</p>`);
  }
  // tokens: a counter per token (a game counter – saved at once, doesn't make the deck "unsaved")
  if (g.deckExtras.includes("tokens")) {
    const toks = Object.entries(a.tokens).sort((x, y) => D.cmpStr(x[0], y[0]));
    html += sec(tr("Tokens"), toks.length ? `<div class="dk-toks">${toks.map(([name, src]) =>
      `<div class="dk-tok"><span class="dk-tn">${esc(name)}<small>${esc(src.slice(0, 2).join(", ") + (src.length > 2 ? " …" : ""))}</small></span>` +
      `<button class="key" data-tok="${esc(name)}" data-d="-1" aria-label="−">−</button><b>${(deck.tokens || {})[name] || 0}</b>` +
      `<button class="key" data-tok="${esc(name)}" data-d="1" aria-label="+">+</button></div>`).join("")}</div>`
      : `<p class="dk-p dim">${esc(tr("No cards that create tokens."))}</p>`);
  }
  // chances (moved here from "Play" on the desktop, Oliver review .72)
  const ch = P.chanceTable(deck, o.rows, o.game);
  if (ch) html += sec(tr("Chances"), chanceHtml(ch, t, lang, w));
  html += sec(t("dk_notes"), a.warnings.length
    ? `<p class="dk-p">${a.warnings.map(x => `⚠ ${esc(warnText(x, lang, t, o.game))}`).join("<br>")}</p>`
    : `<p class="dk-p ok">✓ ${esc(tr("Deck is legal"))}</p>`);
  if (a.missing.length || a.count) {
    const items = a.missing.slice(0, 40).map(([name, n]) => n > 1 ? `${n}× ${name}` : name).join(", ");
    const more = a.missing.length - 40;
    html += sec(tr("Missing from collection"), a.missing.length
      ? `<p class="dk-p">${esc(items)}${more > 0 ? esc(t("dk_more", { n: more })) : ""}</p>`
      : `<p class="dk-p ok">${esc(tr("All cards are in your collection."))}</p>`);
  }
  return html;
}

// the desktop's note says "right-click"; on the phone it is a tap
function warnText(x, lang, t, game) {
  if (x === "No commander chosen yet (right-click a card → As commander)") return t("dk_no_cmdr");
  return trw(x, lang, game);
}

const sec = (title, body, sub = "") => `<section class="dk-sec"><h3>${esc(title)}${sub ? `<span>${esc(sub)}</span>` : ""}</h3>${body}</section>`;
const empty = () => `<p class="dk-p dim">–</p>`;
function pickedList(label, rows, t) {
  const seen = new Set(), uniq = rows.filter(r => !seen.has(r.id) && seen.add(r.id))
    .sort((a, b) => (a.cmc || 0) - (b.cmc || 0) || D.cmpStr(a.name, b.name));
  return `<div class="dk-picked"><b>${esc(label)}</b><span>${esc(t("dk_from_deck", { n: uniq.length }))}</span>` +
    `<p>${uniq.map(r => `<a href="#/card/${encodeURIComponent(r.id + "_0")}">${esc(r.name)}</a>`).join(", ")}</p></div>`;
}
// columns (the curve): the creatures' share brighter
function cols(values, labels, kind, picked, inner = null) {
  if (!values.some(Boolean)) return empty();
  const max = Math.max(...values, 1);
  return `<div class="dk-cols">` + values.map((n, i) => `<button class="dk-col${picked === `${kind}:${i}` ? " on" : ""}" data-pick="${kind}:${i}"${n ? "" : " disabled"}>` +
    `<span class="dk-cn">${n || ""}</span><i style="height:${(n / max * 100).toFixed(1)}%">${inner && inner[i] ? `<u style="height:${(inner[i] / n * 100).toFixed(1)}%"></u>` : ""}</i>` +
    `<span class="dk-cl">${esc(labels[i])}</span></button>`).join("") + `</div>`;
}
function bars(rows, kind, picked) {
  if (!rows.length) return empty();
  const max = Math.max(...rows.map(r => r[1]), 1);
  return `<div class="dk-hb">` + rows.map(([l, v, extra], i) =>
    `<button class="dk-hr${picked === `${kind}:${i}` ? " on" : ""}" data-pick="${kind}:${i}"><span class="dk-hl">${esc(l)}</span><b>${v}</b>` +
    `<span class="dk-track"><i style="width:${(v / max * 100).toFixed(1)}%"></i></span>${extra ? `<span class="dk-hx">${esc(extra)}</span>` : ""}</button>`).join("") + `</div>`;
}
function donut(parts, center, centerLabel, kind, picked) {
  if (!parts.length) return empty();
  const sum = parts.reduce((s, p) => s + p[1], 0);
  let at = 0;
  const stops = parts.map(([, n], i) => { const a0 = at; at += n / sum * 360; return `${shades[i % shades.length]} ${a0.toFixed(2)}deg ${at.toFixed(2)}deg`; });
  return `<div class="dk-donut"><div class="dk-ring" style="background:conic-gradient(${stops.join(",")})"><div><b>${esc(center)}</b><span>${esc(centerLabel)}</span></div></div>` +
    `<div class="dk-legend">${parts.map(([l, n], i) => `<button class="${picked === `${kind}:${i}` ? "on" : ""}" data-pick="${kind}:${i}"><i style="background:${shades[i % shades.length]}"></i>${esc(l)}<b>${n}</b></button>`).join("")}</div></div>`;
}
function chanceHtml(ch, t, lang, w) {
  const facts = ch.facts.map(([k, v]) => t("dkc_" + k.replace(/[^a-z]+/gi, "_").replace(/^_|_$/g, "").toLowerCase(), v)).join(" · ");
  const head = first => `<tr><th>${esc(first)}</th><th>×</th><th>${esc(tr("Hand"))}</th>${P.TURNS.map(n => `<th>${esc(t("dk_turn", { n }))}</th>`).join("")}</tr>`;
  const row = ([name, k, ...p]) => `<tr><td>${esc(name)}</td><td>${k}</td>${p.map(x => `<td>${esc(pct(x, lang))}</td>`).join("")}</tr>`;
  let html = `<p class="dk-note">${esc(facts)}</p>`;
  if (ch.mulligan !== null) html += `<p class="dk-p${ch.mulligan > 0.15 ? "" : " dim"}">${esc(t("dk_mulligan", { p: pct(ch.mulligan, lang) }))}</p>`;
  if (ch.groups.length) html += `<table class="dk-tab">${head(tr("Group"))}${ch.groups.map(([n, ...r]) => row([w(n), ...r])).join("")}</table>`;
  html += `<h4>${esc(tr("Single cards"))}</h4><table class="dk-tab">${head(tr("Card"))}${ch.cards.map(row).join("")}` +
    (ch.others ? row([t("dk_each_other", { n: ch.others }), 1, ...ch.otherP]) : "") + `</table>`;
  return html + foldInfo(`<p class="dk-note">${esc(t("dk_chance_note"))}</p>`, "lt_chance", t("lt_chance"));   // lead 30.11.: the word next to the ⓘ, like 20
}
const pct = (p, lang) => (lang === "de" ? P.pct(p).replace(".", ",") : P.pct(p)).replace(" %", " %");
