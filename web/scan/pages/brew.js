// Bent°Corner Brew in the web (step 4c) – the desktop's DeckSuggest.qml + qdeckmore.BrewBackend/SuggestBackend +
// deckcore.SuggestPage: choose a format, optionally colours and a play style (each shows how many of your cards fit),
// then suggestions with "Create deck" – or "Surprise me". Logic: logic/brew.js, logic/suggest.js (1:1, tested).
// Web deviations (docs/WEB-ALLE-FUNKTIONEN.md): no EDHREC (legal) – drafts and the commander check run offline as
// the desktop does without it; "Surprise me" for Commander shows the candidates' coverage at once (no "Check these"
// step – offline it is instant); everything by tapping. Texts: the desktop's (tr / trw), nothing of the web's own.
import * as B from "../logic/brew.js";
import * as Sg from "../logic/suggest.js";
import { esc, tr, t, foldMore } from "../i18n.js";
import { setThumb } from "../ui.js";

let S = null;   // {fmt, colors, key, ov, poolKey, pool, results, surprise, status, warn, busy, own: {text, hits, none}}
// Weniger Text 2 (30.11.2026): the short line in the status, the full text of before behind „More about it ›“ below it
function more(full) { S.status = esc(t("lt_brew")); S.statusMore = foldMore(`<p class="bw-status">${esc(full)}</p>`); S.statusFor = S.status; }
let env = null; // from pages/decks.js: {ctx, t, w(text), own: {id}, rowOf, packRows(), newDeck, addCard, create(deck, toast)}
let el = null;

const KINDS = () => [["commander", "Commander"]].concat(Sg.FORMATS_60);
const MANA = { W: "#f4ecc8", U: "#4a90d9", B: "#8c7f86", R: "#e0553d", G: "#3f9b5a", C: "#b6b6b6" };
const COLOR_WORD = { W: "White", U: "Blue", B: "Black", R: "Red", G: "Green" };
const qt = (key, ...args) => args.reduce((s, a, i) => s.replace(`%${i + 1}`, a), tr(key));   // QML's text("…%1").arg()
const filled = x => Array.isArray(x) ? Object.entries(x[1]).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, v), x[0]) : x;
const say = x => env.w(filled(x));   // a desktop sentence (English template + values) the way the desktop translates it
const nameOf = a => B.SAME_WORD.has(a.name) ? a.name : say(a.name);
const sidOf = r => String(r.id).replace(/_\d+$/, "");
const img = r => r ? env.ctx.cards.image(r, "normal") : "";

export function reset() { S = null; }

// enter Brew (BrewBackend.enter): a fresh pool, the last choice of format/colours/style stays
export function render(root, e) {
  el = root; env = e;
  if (!S) S = { fmt: "commander", colors: "", key: "", ov: null, pool: null, results: [], surprise: null, status: "", busy: false,
                own: { text: "", hits: [], none: false } };
  draw();
}

function pool() {
  const key = Object.keys(env.own.id).length + "|" + Object.values(env.own.id).reduce((s, n) => s + n, 0);
  if (!S.pool || S.poolKey !== key) { S.pool = Sg.ownedRows(env.own.id, env.rowOf); S.poolKey = key; S.ov = null; }
  return S.pool;
}
const overview = () => S.ov || (S.ov = B.overview(pool(), S.fmt, S.colors));
const empty = () => !Object.keys(env.own.id).length;

// the card data's commanders sorted by EDHREC rank (carddb.search("", sort="edhrec", formats=["commander"], one per name,
// no tokens, limit 400) on the desktop)
let popularMemo = null;
function popular() {
  const all = env.packRows();
  if (popularMemo?.all === all) return popularMemo.rows;
  const seen = new Set(), rows = [];
  const cand = all.filter(r => !r.layout || !["token", "double_faced_token", "emblem"].includes(r.layout))
    .filter(r => Sg.legal(r, "commander"))
    .sort((a, b) => (a.edhrec_rank ?? 1e9) - (b.edhrec_rank ?? 1e9));
  for (const r of cand) {
    if (seen.has(r.name)) continue;
    seen.add(r.name); rows.push(r);
    if (rows.length >= 400) break;
  }
  popularMemo = { all, rows };
  return rows;
}
// the newest normal printing of a basic land (suggest._basics)
function basicRow(name) {
  let best = null;
  for (const r of env.packRows()) {
    if (r.name === name && (r.layout || "normal") === "normal" && (!best || String(r.released || "") > String(best.released || ""))) best = r;
  }
  return best;
}
// the desktop's warning above the suggestions: cards the card data doesn't know (brew.diagnose, level "warn" only)
function warning() {
  const known = ids => new Set(ids.filter(s => env.rowOf(s)));
  return B.diagnose(env.own.id, [], S.fmt, "", known).filter(([lvl]) => lvl === "warn").map(([, x]) => "⚠ " + say(x));
}

// ---------- drawing ----------
function draw() {
  const ov = overview(), counts = { ...ov.per_color, total: ov.total };
  const top = Math.max(1, ...ov.archetypes.map(a => a.count));
  let h = `<div class="bw"><p class="bw-lead"><b>Bent°Corner Brew</b><br>${esc(tr("What can you build from your cards? Pick a format, then color and/or play style – or let us surprise you."))}</p>`;
  // 1 · format
  h += `<h3 class="bw-sec">${esc(tr("1 · FORMAT"))}</h3><div class="bw-pills">` +
    KINDS().map(([k, l]) => `<button class="pill${S.fmt === k ? " on" : ""}" data-bwfmt="${k}">${esc(env.w(l))}</button>`).join("") + `</div>`;
  // 2 · colours
  h += `<h3 class="bw-sec">${esc(tr("2 · COLORS (OPTIONAL)"))}</h3><p class="bw-note">${esc(S.colors === "" ? tr("none selected = all colors")
    : S.fmt === "commander" ? tr("commanders with exactly these colors") : tr("only cards in these colors"))}</p><div class="bw-colors">` +
    [...Sg.COLORS].map(c => `<button class="bw-col${S.colors.includes(c) ? " on" : ""}" data-bwcol="${c}" aria-pressed="${S.colors.includes(c)}">` +
      `<i style="background:${MANA[c]}">${c}</i><b>${esc(tr(COLOR_WORD[c]))}</b><small>${counts[c] || 0} ${esc(tr("Cards"))}</small></button>`).join("") +
    `</div><div class="bw-fitrow"><span>${esc(qt("%1 cards fit", counts.total || 0))}</span>` +
    (S.colors ? `<button class="key" data-bwcolreset>${esc(tr("Reset colors"))}</button>` : "") + `</div>`;
  // 3 · play style
  h += `<h3 class="bw-sec">${esc(tr("3 · PLAY STYLE (OPTIONAL)"))}</h3><p class="bw-note">${esc(tr("sorted by how many of your cards fit"))}</p>`;
  if (empty()) h += `<p class="dk-empty">${esc(tr("Your collection is still empty – scan or import some cards first."))}</p>`;
  else h += `<div class="bw-styles">` + ov.archetypes.map(a => `<button class="bw-st${a.key === S.key ? " on" : ""}" data-bwkey="${esc(a.key)}" aria-pressed="${a.key === S.key}">` +
      `<span class="bw-bar" style="width:${(a.count / top * 100).toFixed(1)}%"></span>` +
      `<span class="bw-sthead"><b>${esc(nameOf(a))}</b><span class="bw-dots">${[...a.colors].map(c => `<i style="background:${MANA[c]}"></i>`).join("")}</span></span>` +
      `<span class="bw-desc">${esc(say(a.desc))}</span>` +
      `<span class="bw-cnt"><b>${a.count}</b> ${esc(tr(a.count === 1 ? "matching card" : "matching cards"))}${a.examples.length ? "  ·  " + esc(a.examples.join(", ")) : ""}</span></button>`).join("") + `</div>`;
  // go
  h += `<div class="bw-go"><button class="key on wide" data-bwrun${empty() || S.busy ? " disabled" : ""}>${esc(S.busy ? tr("Searching …") : tr("Show suggestions"))}</button>` +
    `<button class="key wide" data-bwsurprise${empty() ? " disabled" : ""} title="${esc(tr("Bent°Corner picks the best candidates itself (commanders by the good cards you own in their colors, 60-card decks by color + theme)"))}">${esc(tr("Surprise me"))}</button></div>`;
  const warn = empty() ? [] : warning();
  if (warn.length) h += `<p class="bw-warn">${warn.map(esc).join("<br>")}</p>`;
  if (S.status) h += `<p class="bw-status">${S.status}</p>` + (S.statusFor === S.status ? S.statusMore : "");   // Weniger Text 2
  if (S.surprise?.kind === "commander") h += surpriseHtml();
  h += `<div class="bw-ideas">${S.results.map((x, i) => ideaHtml(x, i)).join("")}</div></div>`;
  el.innerHTML = h;
  for (const t of el.querySelectorAll("[data-bwimg]")) setThumb(t, S.results[+t.dataset.bwimg]?.img || "");   // NoImage when none
  el.onclick = ev => click(ev).catch(e => { console.error("brew", e); window.__errs?.push?.(String(e?.stack || e)); });
  const q = el.querySelector("[data-bwown]");
  if (q) {
    let tm = null;
    q.addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(() => ownFind(q.value), 250); });
  }
}

function ideaHtml(x, i) {
  return `<div class="bw-idea${x.owned === false ? " notown" : ""}"><span class="bw-ipic"><span class="bw-img" data-bwimg="${i}"></span>` +
    (x.tag ? `<em class="${x.owned ? "on" : ""}">${esc(x.tag)}</em>` : "") + `</span>` +
    `<b class="bw-ititle">${esc(x.title)}</b><span class="bw-iinfo">${x.info}</span>` +
    `<button class="key on wide" data-bwpick="${i}">${esc(tr("Create deck"))}</button></div>`;
}

// "Surprise me" for Commander: the candidates (tap = in/out, at most 5) and your own commander
function surpriseHtml() {
  const s = S.surprise;
  let h = `<div class="bw-surp"><p class="bw-note">${esc(env.t("dk_bw_picks", { n: Sg.CHECK_MAX }))}</p><div class="bw-pills wrap">` +
    s.picks.map((p, i) => `<button class="pill${p.on ? " on" : ""}" data-bwpk="${i}" title="${esc(p.tip)}">${esc(p.row.name.split(" // ")[0])}</button>`).join("") + `</div>` +
    `<label class="bw-ownl">${esc(tr("Or pick your own commander:"))}<input class="search" type="search" enterkeyhint="search" data-bwown value="${esc(S.own.text)}" placeholder="${esc(tr("Search a commander, e.g. Atraxa"))}"></label>` +
    `<div class="bw-pills wrap">` + S.own.hits.map((r, i) => {
      const mine = pool().some(x => x.name === r.name);
      return `<button class="pill" data-bwownpick="${i}" title="${esc(mine ? tr("✓ = you already own it") : tr("You don't own it (yet) – the deck is still built from your cards"))}">${esc(r.name.split(" // ")[0] + (mine ? "  ✓" : ""))}</button>`;
    }).join("") + (S.own.none ? `<span class="bw-note">${esc(tr("No matching commander found."))}</span>` : "") + `</div></div>`;
  return h;
}

// ---------- actions ----------
async function click(ev) {
  const b = ev.target.closest("button");
  if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.bwfmt) { S.fmt = d.bwfmt; S.ov = null; return draw(); }
  if (d.bwcol) {
    const cur = new Set(S.colors);
    cur.has(d.bwcol) ? cur.delete(d.bwcol) : cur.add(d.bwcol);
    S.colors = [...Sg.COLORS].filter(c => cur.has(c)).join(""); S.ov = null; return draw();
  }
  if (d.bwcolreset !== undefined) { S.colors = ""; S.ov = null; return draw(); }
  if (d.bwkey) { S.key = d.bwkey === S.key ? "" : d.bwkey; return draw(); }
  if (d.bwrun !== undefined) return run();
  if (d.bwsurprise !== undefined) return surprise();
  if (d.bwpick !== undefined) return pick(+d.bwpick);
  if (d.bwpk !== undefined) return togglePick(+d.bwpk);
  if (d.bwownpick !== undefined) { const r = S.own.hits[+d.bwownpick]; if (r) check([r]); return; }
}

const later = () => new Promise(r => setTimeout(r, 30));   // let "Searching …" paint first (the desktop runs it async)

async function run() {
  S.surprise = null; S.results = []; S.busy = true; S.status = ""; draw();
  await later();
  const fmt = S.fmt, colors = S.colors, key = S.key || null;
  let res = [], err = null;
  try {
    res = fmt === "commander" ? B.commanderIdeas(pool(), colors, key, { popular: env.packRows().length ? popular : null })
      : B.sixtyIdeas(pool(), fmt, colors, key);
  } catch (e) { err = e; }
  S.busy = false;
  S.results = res.map(x => fmt === "commander" ? {
    kind: "brew-commander", data: x, title: x.row.name.split(" // ")[0], img: img(x.row), owned: !!x.owned_cmdr,
    tag: x.owned_cmdr ? tr("you own it") : tr("you don't own it yet"),
    info: esc(say(`${x.fit} matching cards from your collection in its colors`))
      + (x.fit < 40 ? `<br><span class="bw-amber">${esc(tr("Not enough for a full deck yet – the draft will be incomplete."))}</span>` : "")
      + (x.examples.length ? `<br><span class="bw-muted">${esc(tr("e.g. ") + x.examples.join(", "))}</span>` : ""),
  } : {
    kind: "brew-sixty", data: x, title: Sg.ideaTitle(x, (s, v) => say(v ? [s, v] : s)), img: img(x.cards[0]), owned: true, tag: "",
    info: esc(say(`${x.count} matching cards in your collection`)) + (x.theme ? "<br>" + esc(say(`${x.theme_n} of them for ${filled(x.theme)}`)) : ""),
  });
  if (err) S.status = esc(say(`Suggestions not possible: ${err.message || err}`));
  else if (!S.results.length) {
    const why = B.diagnose(env.own.id, pool(), fmt, colors, ids => new Set(ids.filter(s => env.rowOf(s))))
      .map(([lvl, x]) => lvl === "warn" ? `<span class="bw-amber">⚠ ${esc(say(x))}</span>` : esc(say(x))).join("<br>");
    S.status = esc(tr("Your collection doesn't have enough for that yet – drop a color or the play style.")) + (why ? "<br>" + why : "");
  } else more(tr("“Create deck” builds a rough draft from your cards (plus basic lands) – then fine-tune it in the deck builder."));
  draw();
}

// "Surprise me" (SuggestPage.run with the chosen format)
async function surprise() {
  S.results = []; S.surprise = null; S.own = { text: "", hits: [], none: false };
  const kind = S.fmt;
  if (empty()) { S.status = esc(tr("Your collection is still empty – scan or import some cards first.")); return draw(); }
  S.status = esc(tr("Looking for suggestions in your collection …")); draw();
  await later();
  if (kind === "commander") {
    const cands = Sg.commanderCandidates(pool());
    if (!cands.length) { S.status = esc(tr("No legendary creatures in your collection – no commander, no suggestion.")); return draw(); }
    S.surprise = { kind, picks: cands.slice(0, 30).map((x, i) => ({ on: i < Sg.CHECK_MAX, row: x.row,
      tip: say(`Offline estimate: ${Math.round(x.offline * 100)} %`) })) };
    return check();
  }
  const ideas = Sg.sixtyIdeas(pool(), kind);
  if (!ideas.length) {
    const why = B.diagnose(env.own.id, pool(), kind, "", ids => new Set(ids.filter(s => env.rowOf(s))))
      .map(([lvl, x]) => lvl === "warn" ? `<span class="bw-amber">⚠ ${esc(say(x))}</span>` : esc(say(x))).join("<br>");
    S.status = esc(tr("Your collection doesn't have enough for that yet.")) + (why ? "<br>" + why : "");
    return draw();
  }
  S.surprise = { kind };
  S.results = ideas.map(x => ({ kind: "sixty", data: x, title: Sg.ideaTitle(x, (s, v) => say(v ? [s, v] : s)), img: img(x.cards[0]), owned: true, tag: "",
    info: esc(say(`${x.count} matching cards in your collection`)) + (x.theme ? "<br>" + esc(say(`Theme: ${x.theme_n} cards`)) : "") }));
  more(tr("The best candidates from your collection – “Create deck” builds a rough draft from your cards only (plus basic lands) that you then refine in the deck builder."));
  draw();
}

function togglePick(i) {
  const p = S.surprise?.picks?.[i];
  if (!p) return;
  if (!p.on && S.surprise.picks.filter(x => x.on).length >= Sg.CHECK_MAX) {
    S.status = esc(say(`At most ${Sg.CHECK_MAX} at once – remove another one first.`)); return draw();
  }
  p.on = !p.on;
  check();
}

// the offline check of the chosen commanders (suggest.commander_ideas without EDHREC) – instant, so no "Check these"
function check(chosen = null) {
  chosen = (chosen || S.surprise.picks.filter(p => p.on).map(p => p.row)).slice(0, Sg.CHECK_MAX);
  if (!chosen.length) { S.results = []; S.status = esc(tr("Pick at least one commander.")); return draw(); }
  const ideas = Sg.commanderIdeas(pool(), chosen);
  S.results = ideas.map(x => ({ kind: "commander", data: x, title: x.row.name.split(" // ")[0], img: img(x.row), owned: true, tag: "",
    info: esc(say(`offline estimate: ${x.owned} matching cards in its colors`)) }));
  more(tr("The best candidates from your collection – “Create deck” builds a rough draft from your cards only (plus basic lands) that you then refine in the deck builder."));
  draw();
}

function ownFind(text) {
  S.own.text = text;
  const q = text.trim().toLowerCase();
  S.own.hits = [];
  if (q.length >= 2 && env.packRows().length) {
    S.own.hits = popular().filter(r => r.name.toLowerCase().includes(q) && Sg.legendaryCreature(r)).slice(0, 10);
    S.own.none = !S.own.hits.length;
  } else S.own.none = false;
  const pos = el.querySelector("[data-bwown]")?.selectionStart ?? text.length;
  draw();
  const inp = el.querySelector("[data-bwown]");
  if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch { /* type=search */ } }
}

// "Create deck": the rough draft from your cards (BrewBackend.pick / SuggestPage.pick) – opens in the deck builder
async function pick(i) {
  const x = S.results[i];
  if (!x) return;
  // the style in the name as on the desktop (qdeckmore.pick, 0.9.7.22): translated like in the list – a tribe
  // ("Tribal: Elf") and _SAME_WORD ("Discard") stay as they are
  const p = pool(), raw = S.key && x.kind.startsWith("brew") ? B.archetype(S.key)[1] : "";
  const style = !raw ? "" : S.key.startsWith("tribe:") || B.SAME_WORD.has(filled(raw)) ? filled(raw) : say(raw);
  let deck, cards, size, have;
  if (x.kind === "brew-commander" || x.kind === "commander") {
    const [cmdr, cs] = Sg.draftCommander(x.data.row, p, { bonus: x.kind === "brew-commander" ? B.bonus(S.key || null) : null, basicRow });
    const name = cmdr.name.split(" // ")[0].split(",")[0] + " · " + (x.kind === "brew-commander" ? (style || tr("Suggestion")) : tr("Suggestion"));
    deck = env.newDeck(name, "commander");
    deck.commanders = [sidOf(cmdr)];
    env.rowOf(sidOf(cmdr));
    cards = cs; size = 100; have = cs.reduce((s, [, n]) => s + n, 0) + 1;
  } else {
    cards = Sg.draftSixty(x.data, p, { basicRow });
    deck = env.newDeck(Sg.ideaTitle(x.data, (s, v) => say(v ? [s, v] : s)) + " · " + tr("Suggestion"), S.fmt);
    size = 60; have = cards.reduce((s, [, n]) => s + n, 0);
  }
  for (const [r, n] of cards) { env.rowOf(sidOf(r)); env.addCard(deck, sidOf(r), n); }
  const toast = x.kind.startsWith("brew") ? (have < size ? say(`Draft: ${have} of ${size} cards – ${size - have} missing. Fill up in the deck builder: ⬆ Upgrades or “All cards” (including cards you don't own yet).`) : "")
    : tr("Rough draft created – from your cards only. Fill gaps and fine-tune in the deck builder (⬆ Upgrades, ⇄ Alternatives).");
  await env.create(deck, toast);
}
