// Bent°Corner Web – Help & licenses (like the desktop app's "Legal & data", made for the phone).
//   #/help            the list: help for every page (soon), data sources & credits, privacy & imprint, licenses
//   #/help/sources    where the data, images and prices come from, the thanks list of bentcorner.app, the notices
//   #/help/privacy    privacy & imprint in short – the full texts stay on bentcorner.app (one source, no second copy)
//   #/help/licenses   LICENSES.txt as a readable page (sources and parts above, the full license texts folded below)
// Only the games that are on the web (mtg, pokemon, yugioh); Lorcana comes with its release.
// Nothing is fetched from others – the texts are in i18n/help.js; the licenses page reads our own LICENSES.txt.
import { esc, tr, addShared, OUT, outLinks } from "../i18n.js";
import shared from "../i18n/shared.js";   // "License" (the GPL notice, 230) from the desktop
import { sourceOff, sources as allSources } from "../logic/off.js";
addShared(shared);

let ctx = null, root = null, params = { path: [], query: {} };

const t = (k, v) => ctx.t(k, v);
const sec = k => `<h3 class="sec">${esc(t(k))}</h3>`;
// a fact: a quiet label over its text (the text may hold our own links, from i18n/help.js only)
const fact = (label, html) => `<div class="hlp-fact"><b>${esc(t(label))}</b><p>${html}</p></div>`;
const ext = (href, label) => `<a href="${href}" target="_blank" rel="noopener">${esc(label)}${OUT}</a>`;
// z14: a source that is switched off says so at its line (legal 16.12.2026: „vorübergehend aus“) – items [name, href,
// what, source key of games/sources.json]
const offMark = key => (key && sourceOff(key) ? ` · <b class="hlp-off">${esc(tr("switched off for now"))}</b>` : "");
const thanks = (title, items) => `<div class="hlp-group"><h4>${esc(title)}</h4><ul>` +
  items.map(([name, href, what, key]) => `<li>${href ? ext(href, name) : esc(name)} – ${esc(t(what))}${offMark(key)}</li>`).join("") + `</ul></div>`;
// the sources that are off right now, in legal's sentences: a data source keeps the last state, the others are just off
function offNotes() {
  const S = allSources();
  const rows = Object.keys(S).filter(sourceOff).map(k => (Object.values(S[k].games).some(kinds => kinds.includes("data"))
    ? tr("New data from {source} is off for now. You see the last state.", { source: S[k].name })
    : tr("{source} is off for now.", { source: S[k].name })));
  return rows.map(r => `<p class="hlp-note hlp-off">${esc(r)}</p>`).join("");
}
const site = (path, label) => `<a class="lrow" href="${path}" target="_blank" rel="noopener"><span>${esc(t(label))}</span><b class="chev">↗</b></a>`;

export default {
  key: "help",
  title: "pg_help",
  nav: "more",
  back: true,
  async init(c) { ctx = c; },
  async show(el, p) {
    root = el;
    const before = params.path[0];
    params = p || { path: [], query: {} };
    if (params.path[0] !== before) root.scrollTop = 0;
    draw();
  },
  onLang() { if (root?.isConnected && !root.closest("[hidden]")) draw(); },
};

function draw() {
  const sub = params.path[0];
  root.innerHTML = outLinks(sub === "sources" ? sources() : sub === "privacy" ? privacy() : sub === "licenses" ? licenses()
    : sub in OWN ? license() : list());   // the texts' own links (data sources, prices, Fan Content Policy, mail) get ↗
  if (sub === "licenses") fillLicenses();
  if (sub in OWN) fillLicense();
  for (const b of root.querySelectorAll("[data-go]")) b.addEventListener("click", e => { e.preventDefault(); ctx.nav.go(b.dataset.go); });
}

function list() {
  return `<div class="list">` +
    `<button class="lrow" data-go="#/help/sources"><span>${esc(t("help_sources"))}</span><b class="chev">›</b></button>` +
    `<button class="lrow" data-go="#/help/privacy"><span>${esc(t("help_privacy"))}</span><b class="chev">›</b></button>` +
    `<button class="lrow" data-go="#/help/licenses"><span>${esc(t("licenses"))}</span><b class="chev">›</b></button></div>`;
}

function sources() {
  return `<h2 class="hlp-h">${esc(t("help_sources"))}</h2><p class="hlp-lead">${esc(t("hlp_intro"))}</p>` +
    sec("hlp_sec_web") + `<p class="hlp-note">${esc(t("hlp_web_now"))}</p>` + offNotes() +
    fact("hlp_data", t("hlp_data_v")) + fact("hlp_images", t("hlp_images_v")) +
    fact("hlp_prices", t("hlp_prices_v")) +
    fact("hlp_recog", t("hlp_recog_v") + ` <a href="#/help/licenses" data-go="#/help/licenses">${esc(t("licenses"))}</a>`) +
    sec("hlp_sec_thanks") +
    thanks(t("hlp_general"), [
      ["Cardmarket", "https://www.cardmarket.com", "hlp_t_cardmarket", "cardmarket"],
      ["TCGCSV", "https://tcgcsv.com", "hlp_t_tcgcsv", "tcgcsv"],
      ["PICO-8", "https://www.lexaloffle.com/pico-8.php", "hlp_t_pico"],
      ["Inter & Barlow", "", "hlp_t_fonts"]]) +
    thanks("Magic: The Gathering", [
      ["Scryfall", "https://scryfall.com", "hlp_t_scryfall", "scryfall"],
      ["MTGJSON", "https://mtgjson.com", "hlp_t_mtgjson", "mtgjson"],
      ["EDHREC", "https://edhrec.com", "hlp_t_edhrec", "edhrec"],
      ["Commander Spellbook", "https://commanderspellbook.com", "hlp_t_spellbook", "spellbook"],
      ["EDHTop16", "https://edhtop16.com", "hlp_t_edhtop", "edhtop16"]]) +
    thanks("Pokémon TCG", [["TCGdex", "https://tcgdex.dev", "hlp_t_tcgdex", "tcgdex"],
                           ["pokemontcg.io", "https://pokemontcg.io", "hlp_t_ptcgio", "pokemontcg"]]) +   // legal 02.11.
    thanks("Yu-Gi-Oh! TCG", [
      ["YGOPRODeck", "https://ygoprodeck.com", "hlp_t_ygo", "ygoprodeck"],
      ["YGOJSON · Yugipedia", "https://github.com/iconmaster5326/YGOJSON", "hlp_t_ygojson", "ygojson"],   // names-es/-ja … (CC BY-SA 4.0)
      ["TCGCSV", "https://tcgcsv.com", "hlp_t_ygo_tcgcsv", "tcgcsv"]]) +
    sec("hlp_sec_legal") +
    `<p class="hlp-note">${esc(t("hlp_l_general"))}</p>` +
    `<div class="hlp-group"><h4>Magic: The Gathering</h4><p class="hlp-note">${t("hlp_l_mtg")}</p>` +
    `<p class="hlp-note">${esc(t("hlp_l_mtg2"))}</p></div>` +
    `<div class="hlp-group"><h4>Pokémon TCG</h4><p class="hlp-note">${esc(t("hlp_l_pokemon"))}</p></div>` +
    `<div class="hlp-group"><h4>Yu-Gi-Oh! TCG</h4><p class="hlp-note">${esc(t("hlp_l_yugioh"))}</p></div>`;
}

function privacy() {
  return `<h2 class="hlp-h">${esc(t("help_privacy"))}</h2><p class="hlp-lead">${esc(t("hlp_pv_short"))}</p>` +
    fact("hlp_pv_storage", esc(t("hlp_pv_storage_v"))) +
    `<div class="list hlp-act"><button class="lrow" data-go="#/settings/data"><span>${esc(t("set_storage"))}</span><b class="chev">›</b></button></div>` +
    fact("hlp_pv_camera", esc(t("hlp_pv_camera_v"))) +
    fact("hlp_pv_requests", esc(t("hlp_pv_requests_v"))) +
    sec("hlp_pv_full") +
    `<div class="list">` + site("/datenschutz.html#webapp", "hlp_privacy_link") + site("/nutzung.html", "hlp_terms_link") +
    site("/impressum.html", "hlp_imprint_link") + `</div>` +
    sec("hlp_imprint") + `<p class="hlp-note">${t("hlp_imprint_v")}</p>`;
}

// ---------- #/help/license | brand | assets: the program's own license (LICENSE: GPL-3.0 + additional terms) and what is
// NOT under it – the brand assets (BRAND.md: logo, app icons, loading card – all rights reserved) and graphics/texts
// (LICENSE-ASSETS.md: CC BY 4.0), bundled; the GPL notice in Settings → About links here (qsetpages._gpl_license,
// legal 03.11.). The texts stay exactly as shipped (legal: only the original binds) ----------
const OWN = { license: ["LICENSE", () => tr("License")], brand: ["BRAND.md", () => t("hlp_brand")], assets: ["LICENSE-ASSETS.md", () => t("hlp_assets")] };
const ownText = {};
function license() {
  const [file, title] = OWN[params.path[0]];
  return `<h2 class="hlp-h">${esc(title())}</h2><pre class="hlp-gpl" id="hlp-gpl"></pre>` +
    `<div class="list hlp-act"><a class="lrow" href="./${file}" target="_blank" rel="noopener"><span>${esc(file)}</span><b class="chev">↗</b></a></div>`;
}
async function fillLicense() {
  const box = root.querySelector("#hlp-gpl"), [file] = OWN[params.path[0]];
  try {
    if (ownText[file] == null) {
      const r = await fetch("./" + file, { credentials: "same-origin" });
      if (!r.ok) throw new Error(r.status);
      ownText[file] = await r.text();
    }
  } catch (e) { if (box?.isConnected) box.textContent = t("hlp_lic_err"); return; }
  if (box?.isConnected) box.textContent = ownText[file];
}

// ---------- licenses: our own LICENSES.txt (one source for the file and this page), read once ----------
let licText = null;
function licenses() {
  const orig = t("hlp_lic_orig");   // German only (legal: in English it would say nothing new)
  return `<h2 class="hlp-h">${esc(t("hlp_lic_title"))}</h2><p class="hlp-lead">${esc(t("hlp_lic_lead"))}</p>` +
    (orig ? `<p class="hlp-note hlp-orig">${esc(orig)}</p>` : "") +
    `<div class="hlp-lic" id="hlp-lic"></div>` +
    `<div class="list hlp-act"><a class="lrow" href="./LICENSES.txt" target="_blank" rel="noopener"><span>${esc(t("hlp_lic_raw"))}</span>` +
    `<b class="chev">↗</b></a></div>`;
}
async function fillLicenses() {
  const box = root.querySelector("#hlp-lic");
  try {
    if (licText == null) {
      const r = await fetch("./LICENSES.txt", { credentials: "same-origin" });
      if (!r.ok) throw new Error(r.status);
      licText = await r.text();
    }
  } catch (e) { if (box?.isConnected) box.innerHTML = `<p class="hlp-note">${esc(t("hlp_lic_err"))}</p>`; return; }
  if (box?.isConnected) box.innerHTML = renderLicenses(licText);
}
// the frame in the user's language (legal 03.11.): the file's block headings and its opening paragraph (our own words);
// everything else – items with names, copyright lines and the publishers' sentences, the license texts – as in the file
const HEADINGS = {
  "This web app": "hlp_h_web",
  'Card data, images and prices (more on the Help page "Sources & thanks")': "hlp_h_data",
  "Recognition (runs on this device, nothing is uploaded)": "hlp_h_recog",
  "Encryption (friends and trade – runs on this device)": "hlp_h_crypto",   // "and sync" comes with the sync ship (legal 03.11.)
  "Fonts (fonts/)": "hlp_h_fonts",
};
const INTRO = "Bent°Corner is a free, unofficial fan project.";
const heading = s => (HEADINGS[s] ? t(HEADINGS[s]) : s);
const intro = s => (s.startsWith(INTRO) && t("hlp_lic_intro") ? t("hlp_lic_intro") : s);
// the file: a title, then blocks (a heading line + "- " items, wrapped lines indented), then the full texts – each a
// title with a "----" line under it. Links only as plain https text from our own file, shown as links.
const link = s => esc(s).replace(/https:\/\/[^\s)]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}${OUT}</a>`);
// a license text's paragraphs flow on the phone (the file breaks at 120 characters); indented ones keep their lines
const unwrap = s => s.split(/\n\s*\n/).map(par => /^\s/m.test(par) ? par : par.replace(/\n/g, " ")).join("\n\n");
export function renderLicenses(text) {
  const lines = text.replace(/\r/g, "").split("\n");
  const full = lines.findIndex((l, i) => i > 2 && /^-{6,}$/.test(lines[i + 1] || ""));
  const head = (full < 0 ? lines : lines.slice(0, full)).slice(2);   // without the file's own title + underline
  let html = "", items = [], para = [];
  const flushItems = () => { if (items.length) html += `<ul>${items.map(x => `<li>${link(x)}</li>`).join("")}</ul>`; items = []; };
  const flushPara = () => { if (para.length) html += `<p class="hlp-note">${link(intro(para.join(" ")))}</p>`; para = []; };
  for (const [n, l] of head.entries()) {   // a heading is the line right above a block's list
    if (!l.trim()) { flushItems(); flushPara(); continue; }
    if (l.startsWith("- ")) { flushPara(); items.push(l.slice(2).trim()); continue; }
    if (/^\s/.test(l) && items.length) { items[items.length - 1] += " " + l.trim(); continue; }
    if (!items.length && !para.length && (head[n + 1] || "").startsWith("- ")) { html += `<h3 class="sec">${esc(heading(l.trim()))}</h3>`; continue; }
    para.push(l.trim());
  }
  flushItems(); flushPara();
  if (full >= 0) {
    html += `<h3 class="sec">${esc(t("hlp_lic_full"))}</h3>`;
    const rest = lines.slice(full);
    const parts = [];
    for (let i = 0; i < rest.length; i++) {
      if (/^-{6,}$/.test(rest[i + 1] || "") && rest[i].trim()) { parts.push({ title: rest[i].trim(), body: [] }); i++; continue; }
      parts.at(-1)?.body.push(rest[i]);
    }
    html += parts.map(p => `<details class="hlp-licfull"><summary>${esc(p.title)}</summary>` +
      `<pre>${esc(unwrap(p.body.join("\n").trim()))}</pre></details>`).join("");
  }
  return html;
}
