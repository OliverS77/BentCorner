// Lists → „Price alerts“ (BACKLOG: as a folder in Lists like the PC's side bar, Oliver 29.11.2026) – the desktop's folder
// in TradePage.qml / ui/qtrade_alarms.py / AlarmEditor.qml, made for the phone. The same flow and words:
//   „+ Alert for a card …“ (name field with suggestions) · „+ Alert for a list …“ (the lists without one, to tap)
//   search, „triggered first“, sort by Card / list · What · Now · Alert (a second tap turns it round)
//   three sections – Whole lists · Wish cards · Trade cards –, one row per alert: picture, name, what, now, the rule
//   (● = triggered); ✎ opens the editor in the row (WHAT · WHICH PRICE · ALERT WHEN · Save / Cancel / Delete alert),
//   the bin deletes. A tap on the row: the card page (cards) or the list in the library (lists).
// The bell on the card page (pages/card.js → openFor) comes here with that card's editor open (exactly that print, foil
// when foil is shown) – the desktop's alarmForCard.
// Not on the web (no data for it): TCGplayer, both sources, averages, the price table and chart of a print, alerts of
// other games in the table (they stay stored and untouched). Core Orbit: the whole folder is the price note (PriceVeil).
// Checked once per new day's prices (the desktop: after every price update) – logic/alarms.js check.
import { t, tr, esc, eur, money, addTexts } from "../i18n.js";
import texts from "../i18n/alarms.js";
import * as A from "../logic/alarms.js";
import * as orbit from "../logic/orbit.js";
import * as LO from "../logic/listops.js";
import { veilHtml } from "../veil.js";
import { listTrade, listItems, listsReady, openList, cardsText } from "../lib-lists.js";
import { fake } from "../logic/testhooks.js";

addTexts(texts);

export const CARDS = "price_alarms", LISTS = "list_alarms";
const CHECKED = "alarm_checked";   // {game: price day} – the day's prices this device checked the alerts against (stays here)
const SORT = "alarm_sort", SORT_DESC = "alarm_sort_desc", SORT_BY = "alarm_sort_by";
const LIST_ICON = { wish: "★", have: "⇄", custom: "◧" };

let ctx = null;
const st = { open: [], opts: {}, vals: {}, adding: "", addErr: "", q: "", typed: "", focus: "" };

export function initAlerts(c) { ctx = c; }
export function resetAlerts() { st.adding = ""; st.addErr = ""; st.typed = ""; st.focus = ""; }

const G = () => ctx.store.global;
const getV = async id => (await G().get("settings", id).catch(() => null))?.v ?? null;
async function load() {
  const [cards, lists] = await Promise.all([getV(CARDS), getV(LISTS)]);
  return { cards: Array.isArray(cards) ? cards : [], lists: Array.isArray(lists) ? lists : [] };
}
async function save({ cards, lists }) {
  if (cards) await G().put("settings", { id: CARDS, v: cards });
  if (lists) await G().put("settings", { id: LISTS, v: lists });
}

// ---------- the prices: the card data's prints and the day's Cardmarket € (nothing fetched here) ----------
// prices(): the day's prices (gamedata.pricesApi) – on this PC's own test server a tour may hand in its own
// (testhooks.fake "BC_FAKE_PRICES": {day, get(id)}; never on bentcorner.app)
const prices = () => fake("BC_FAKE_PRICES") || ctx.prices;
let idx = null;   // [cards, {byName, byId, byPrint, at}]
const pushTo = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
function indexOf(c) {
  const byName = new Map(), byId = new Map(), byPrint = new Map();
  const add = (i, id, name, set, number) => {
    byId.set(id, i);
    const pkey = `${String(set).toLowerCase()}|${number}`;
    if (byPrint.has(pkey)) return;   // one print once (SCAN°'s meta lists a print in every language)
    byPrint.set(pkey, i);
    const n = String(name).toLowerCase();
    for (const k of n.includes(" // ") ? [n, n.split(" // ")[0]] : [n]) pushTo(byName, k, i);
  };
  const pk = c.pack;
  if (pk) {
    const P = pk.prints, O = pk.oracle;
    for (let i = 0; i < P.id.length; i++) {
      if (P.lang[i] !== "en" && c.hasEn?.[P.o[i]]) { byId.set(String(P.id[i]), i); continue; }   // English prints (others only where a card has none)
      add(i, String(P.id[i]), O.name[P.o[i]], P.set_code[i], P.number[i]);
    }
    const at = (i, p) => ({ id: String(P.id[i]), name: O.name[P.o[i]], set: P.set_code[i], number: P.number[i],
      set_name: pk.sets?.[P.set_code[i]]?.[0] || "", layout: O.layout?.[P.o[i]] ?? null, finishes: String(P.finishes?.[i] || ""),
      eur: p?.eur ?? null, eur_foil: p?.eur_foil ?? null });
    return { byName, byId, byPrint, at };
  }
  // no pack (only SCAN°'s meta: id, name, set, number) – the same, fewer fields
  const R = c.rows || [];
  R.forEach((r, i) => add(i, String(r.id).replace(/_\d+$/, ""), r.name, r.set, r.number));
  const at = (i, p) => ({ id: String(R[i].id).replace(/_\d+$/, ""), name: R[i].name, set: R[i].set, number: R[i].number, set_name: "",
    layout: null, finishes: "", eur: p?.eur ?? null, eur_foil: p?.eur_foil ?? null });
  return { byName, byId, byPrint, at };
}
export function priceSource(c = ctx.cards.raw?.(), pr = prices()) {
  if (!c?.pack && !c?.rows?.length) return { prints: () => [], row: () => null, print: () => null };
  if (idx?.[0] !== c) idx = [c, indexOf(c)];
  const { byName, byId, byPrint, at } = idx[1];
  const row = i => (i === undefined ? null : (r => at(i, pr?.get?.(r + "_0")?.all || null))(c.pack ? String(c.pack.prints.id[i]) : String(c.rows[i].id).replace(/_\d+$/, "")));
  return {
    prints: name => (byName.get(String(name || "").toLowerCase()) || []).map(row),
    row: id => row(byId.get(String(id || ""))),
    print: (set, number) => row(byPrint.get(`${String(set || "").toLowerCase()}|${number}`)),
  };
}
const packReady = () => { const c = ctx.cards.raw?.(); return !!(c?.pack || c?.rows?.length); };

function listOf(a) {
  const trade = listTrade();
  if (!trade || !trade.lists(a.lkind)?.some(x => x.id === a.lid)) return null;
  const items = listItems();
  return { entries: trade.listEntries(a.lkind, a.lid, items), items };
}

// the desktop's check after a price update: once per new price day and game (the day's prices loaded, the pack there)
export async function checkNow() {
  const day = prices()?.day, g = ctx.game.key;
  if (!day || !packReady()) return false;
  const seen = (await getV(CHECKED)) || {};
  if (seen[g] === day) return false;
  await listsReady();
  const { cards, lists } = await load();
  const r = A.check(cards, lists, g, priceSource(), listOf);
  if (r.changed) await save({ cards: r.cards, lists: r.lists });
  await G().put("settings", { id: CHECKED, v: { ...seen, [g]: day } });
  return true;
}

// without holding the page up: with the card data there, at once; else it is loaded and the check follows (redraw then)
export async function checkSoon(redraw) {
  if (packReady()) return checkNow();
  if (!st.waited) {
    st.waited = true;
    ctx.cards.ready?.then?.(async () => { st.waited = false; await checkNow().catch(e => console.warn("alarms check:", e)); redraw?.(); },
                            () => { st.waited = false; });
  }
  return false;
}

// the box on the Lists home: "triggered/all" of every game (the desktop's folder count)
export async function boxCount() {
  const { cards, lists } = await load();
  const ca = A.allAlarms(cards), la = A.listAlarms(lists);
  const hits = ca.filter(a => a.hit).length + la.filter(a => Object.values(a.hit || {}).some(Boolean)).length;
  return `${hits}/${ca.length + la.length}`;
}

// the bell on the card page: this folder with the card's editor open – exactly this print, foil when foil is shown
export function openFor(card, foil = false) {
  const key = A.cardKey({ kind: "wish", name: card.name });
  if (!st.open.includes(key)) st.open.push(key);
  st.opts[key] = { psid: String(card.id || "").replace(/_\d+$/, "") || null, ...(foil ? { finish: "f" } : {}) };
  delete st.vals[key];
  st.adding = "";
}
// is there an alert for exactly this print? (qdetail.alarm: a wish "cheapest printing" counts for any print)
export async function hasAlarm(card) {
  const { cards } = await load(), g = ctx.game.key, sid = String(card.id || "").replace(/_\d+$/, "");
  const a = A.find(cards, g, "wish", card.name);
  if (a && (!A.optsOf(a).psid || A.optsOf(a).psid === sid)) return true;
  return A.alarmsOf(cards, g).some(x => x.kind === "trade" && x.sid === sid);
}

// ---------- the rows ----------
const kindName = k => ({ wish: tr("Wishlist"), have: tr("Trade list"), custom: tr("own list") })[k] || "";
function cardRow(a, pr, P, rule, hit, draft = false) {
  const o = A.optsOf(a), [p, id] = pr || [null, null];
  let where, img;
  if (a.kind === "wish" && o.psid) { const r = P.row(o.psid); where = `${String(r?.set || "").toUpperCase()} #${r?.number ?? ""}`; img = o.psid; }
  else if (a.kind === "wish") { where = tr("cheapest printing"); img = id; }
  else { where = `${String(a.set || "").toUpperCase()}${a.foil ? " · Foil" : ""}`; img = a.sid; }
  const ot = A.optsText(o, t);
  return { key: A.cardKey(a), section: a.kind, name: a.name, where: where + (ot ? ` · ${ot}` : ""), now: p !== null ? eur(p) : "–",
           nowVal: p ?? -1, rule, hit, draft, img: img ? String(img) + "_0" : "" };
}
function rowsOf(cards, lists, ov, P) {
  const g = ctx.game.key, out = [], trade = listTrade(), items = listItems();
  for (const a of A.listAlarms(lists, g)) {
    const x = trade?.lists(a.lkind)?.find(y => y.id === a.lid);
    if (!x) continue;
    const sec = ov.find(s => s.kind === a.lkind)?.lists.find(l => l.id === a.lid);
    const n = trade.listEntries(a.lkind, a.lid, items).length;
    const hits = Object.entries(a.hit || {}).filter(([, v]) => v).map(([k]) => k).sort();
    const ot = A.optsText(A.optsOf(a), t);
    out.push({ key: `list:${a.lkind}:${a.lid}`, section: "list", name: LO.shownName(x, tr), lkind: a.lkind, lid: a.lid,
               where: `${kindName(a.lkind)} · ${cardsText(n)}` + (ot ? ` · ${ot}` : ""),
               now: sec?.value != null ? money(sec.value, ctx.prefs?.currency || "EUR") : "–", nowVal: sec?.value ?? -1,
               rule: A.listRule(a, t) + (hits.length ? ` · ${tr("triggered")}: ${hits.slice(0, 3).join(", ")}${hits.length > 3 ? ` +${hits.length - 3}` : ""}` : ""),
               hit: hits.length > 0, art: sec?.art || "", draft: false });
  }
  const mine = A.alarmsOf(cards, g), pm = A.prices(mine.map(a => [A.keyOf(a), a]), P);
  for (const a of mine) out.push(cardRow(a, pm.get(A.keyOf(a)), P, A.textOf(a, t, eur), !!a.hit));
  for (const k of st.open) {   // new alerts, not saved yet: the row is there already
    if (k.startsWith("list:") || out.some(r => r.key === k)) continue;
    const tg = A.targetOf(k);
    if (tg) out.push(cardRow(tg, A.prices([["x", { ...tg, ...(st.opts[k] || {}) }]], P).get("x"), P, tr("new – not saved yet"), false, true));
  }
  return out;
}

async function sortOf() {
  const [col, desc, by] = await Promise.all([getV(SORT), getV(SORT_DESC), getV(SORT_BY)]);
  return { col: A.SORTS.includes(col) ? col : "name", desc: !!desc, by: Array.isArray(by) ? by.filter(k => k === "hits") : [] };
}
function sections(rows, s) {
  const q = st.q.trim().toLowerCase();
  let r = rows.filter(x => !q || `${x.name} ${x.where}`.toLowerCase().includes(q));
  const key = s.col === "now" ? x => x.nowVal : s.col === "rule" ? x => [x.hit ? 1 : 0, String(x.rule).toLowerCase()] : x => String(x[s.col] || "").toLowerCase();
  const cmp = (x, y) => { const a = key(x), b = key(y); return Array.isArray(a) ? (a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0)) : a < b ? -1 : a > b ? 1 : 0; };
  r = [...r].sort((x, y) => (s.desc ? -cmp(x, y) : cmp(x, y)));
  if (s.by.includes("hits")) r.sort((x, y) => (y.hit ? 1 : 0) - (x.hit ? 1 : 0));
  return A.SECTIONS.map(([k, title, sub]) => ({ key: k, title: tr(title), sub: tr(sub), rows: r.filter(x => x.section === k) })).filter(x => x.rows.length);
}

// ---------- the editor ----------
const numText = (v, dec) => { const s = Number(v).toFixed(dec); return ctx.lang() === "de" ? s.replace(".", ",") : s; };
const numOf = s => { const v = Number(String(s).trim().replace(/\s/g, "").replace(",", ".")); return isFinite(v) ? v : null; };
function formOf(cards, lists, key, P) {
  const f = A.form(cards, lists, ctx.game.key, key, P, st.opts[key] || {});
  const v = st.vals[key];
  if (v) for (const s of ["a", "b"]) { if (s + "On" in v) f[s].on = v[s + "On"]; if (s in v) f[s].value = v[s]; }
  return f;
}
function segHtml(items, cur, attr, off = () => false) {
  return `<div class="seg al-seg" role="group">${items.map(([k, label]) =>
    `<button type="button" ${attr}="${esc(k)}" class="${k === cur ? "on" : ""}" aria-pressed="${k === cur}"${off(k) ? " disabled" : ""}>${esc(label)}</button>`).join("")}</div>`;
}
function editorHtml(f, P) {
  let h = `<div class="al-ed" data-ed="${esc(f.key)}" data-sid="${esc(f.sid || "")}">`;
  if (!f.list) {
    h += `<h4>${esc(tr("WHAT"))}</h4>`;
    if (f.kind === "wish") h += segHtml([["cheapest", tr("cheapest printing")], ["print", tr("one exact printing")]], f.mode, "data-mode");
    const r = f.sid ? P.row(f.sid) : null;
    const lab = f.kind === "trade" ? tr("Your copy") : f.mode === "print" ? tr("Chosen") : tr("Cheapest right now");
    h += `<p class="al-shown">${esc(lab)}: ${esc(A.printLabel(r) || "–")} · ${esc(tr("Now"))} ${esc(f.now !== null ? eur(f.now) : "–")}</p>`;
    if (f.kind === "wish" && f.mode === "print") {
      const all = A.printsByPrice(f.name, P), cur = f.psid || f.sid, top = all.slice(0, 60);
      if (cur && !top.some(x => x.id === cur)) { const c = all.find(x => x.id === cur); if (c) top.unshift(c); }   // the chosen one always there
      h += `<div class="al-prints">${top.map(x => {
        const pv = x.eur ?? x.eur_foil;
        return `<button type="button" class="pill sm${x.id === (f.psid || f.sid) ? " on" : ""}" data-psid="${esc(x.id)}">` +
               `${esc(String(x.set).toUpperCase())} #${esc(x.number)}${pv != null ? " · " + esc(eur(pv)) : ""}</button>`;
      }).join("")}</div>`;
    }
  }
  h += `<h4>${esc(tr("WHICH PRICE"))}</h4>`;
  const row = (label, body, cls = "") => `<div class="al-prow${cls}"><span>${esc(label)}</span>${body}</div>`;
  const srcName = f.src === "cm" ? "Cardmarket" : f.src === "tcg" ? "TCGplayer" : "Cardmarket + TCGplayer";
  const basisName = f.basis === "day" ? t("al_daily") : t(f.basis === "avg7" ? "al_avg7" : "al_avg30");
  h += row(tr("Platform"), segHtml([[f.src, srcName]], f.src, "data-fixed")) + row(tr("Price type"), segHtml([[f.basis, basisName]], f.basis, "data-fixed"));
  if (f.kind !== "trade" && f.kind !== "have") {
    const r = f.mode === "print" && f.sid ? P.row(f.sid) : null;
    const fins = new Set(String(r?.finishes || "").split(",").filter(Boolean));
    const off = k => fins.size > 0 && ((k === "n" && !fins.has("nonfoil")) || (k === "f" && !fins.has("foil") && !fins.has("etched")));
    h += row(tr("Finish"), segHtml(A.FINISHES.map(([k, key]) => [k, t(key)]), f.finish, "data-fin", off), " al-fin");   // three choices: under the label
  }
  h += `<h4>${esc(tr("ALERT WHEN"))}</h4>`;
  for (const s of ["a", "b"]) {
    const d = f[s];
    h += `<div class="al-lim"><button type="button" class="pill${d.on ? " on" : ""}" data-on="${s}" aria-pressed="${d.on}">${esc(tr(d.label))}</button>` +
         `<input class="search al-num" data-val="${s}" type="text" inputmode="decimal" autocomplete="off" value="${esc(numText(d.value, d.dec))}"${d.on ? "" : " disabled"}>` +
         `<span class="al-unit">${esc(d.unit)}</span></div>`;
  }
  if (f.list) h += `<p class="why al-note">${esc(t(A.NOTE_LIST))}</p>`;
  h += `<div class="tr-keys al-keys">` + (f.exists ? `<button type="button" class="key al-delk" data-delete>${esc(tr("Delete alert"))}</button>` : "") +
       `<button type="button" class="key" data-cancel>${esc(tr("Cancel"))}</button>` +
       `<button type="button" class="key on" data-save>${esc(tr("Save"))}</button></div></div>`;
  return h;
}

// ---------- the folder ----------
// rec: the Orbit record (Core: the note only). ov: listsOverview() (the lists' values and pictures)
export async function alertsHtml(rec, ov) {
  if (!orbit.pricesOn(rec)) return veilHtml();
  await listsReady();
  await checkSoon(() => st.redraw?.()).catch(e => console.warn("alarms check:", e));   // the prints come with the card data
  const P = priceSource(), { cards, lists } = await load(), s = await sortOf();
  const all = rowsOf(cards, lists, ov, P), secs = sections(all, s);
  let h = `<div class="al-add">`;
  if (st.adding === "card") {
    h += `<input class="search al-name" type="text" autocomplete="off" spellcheck="false" enterkeyhint="go" placeholder="${esc(tr("Card name – e.g. Sol Ring"))}" value="${esc(st.typed)}">` +
         `<button type="button" class="key" data-addx>${esc(tr("Cancel"))}</button></div><div class="al-sugg">${suggHtml()}</div>`;
  } else {
    h += `<button type="button" class="key on al-addb" data-add="card">+ ${esc(tr("Alert for a card …"))}</button>` +
         `<button type="button" class="key al-addb${st.adding === "list" ? " act" : ""}" data-add="list" aria-expanded="${st.adding === "list"}">+ ${esc(tr("Alert for a list …"))}</button></div>`;
  }
  if (st.addErr) h += `<p class="why al-err" role="status">${esc(st.addErr)}</p>`;
  if (st.adding === "list") {
    const have = new Set(A.listAlarms(lists, ctx.game.key).map(a => a.lid)), trade = listTrade();
    const choices = trade ? ["wish", "have", "custom"].flatMap(k => trade.lists(k).filter(x => !have.has(x.id)).map(x => ({ key: `list:${k}:${x.id}`, name: LO.shownName(x, tr), kind: kindName(k) }))) : [];
    h += `<div class="al-lpick">` + (choices.length ? choices.map(c => `<button type="button" class="pill" data-lpick="${esc(c.key)}">${esc(c.name)} · ${esc(c.kind)}</button>`).join("")
                                                  : `<p class="why">${esc(tr("All lists already have an alert."))}</p>`) + `</div>`;
  }
  const cols = [["name", tr("Card / list")], ["where", tr("What")], ["now", tr("Now")], ["rule", tr("Alert")]];
  h += `<div class="al-filter"><input class="search al-q" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(tr("Search alerts …"))}" value="${esc(st.q)}">` +
       `<button type="button" class="pill${s.by.includes("hits") ? " on" : ""}" data-by="hits" aria-pressed="${s.by.includes("hits")}">${esc(tr("triggered first"))}</button></div>`;
  if (secs.length || all.length) {
    h += `<div class="seg al-sort" role="group">${cols.map(([k, label]) =>
      `<button type="button" data-sort="${k}" class="${s.col === k ? "on" : ""}" aria-pressed="${s.col === k}">${esc(label)}${s.col === k ? (s.desc ? " ↓" : " ↑") : ""}</button>`).join("")}</div>`;
  }
  if (!all.length) h += `<p class="why al-empty">${esc(t("al_empty"))}</p>`;
  for (const sec of secs) {
    const icon = sec.key === "list" ? "☰" : sec.key === "wish" ? "★" : "⇄";
    h += `<h3 class="sec al-sec"><span aria-hidden="true">${icon}</span> ${esc(sec.title)} <small>${esc(sec.sub)}</small></h3>`;
    for (const r of sec.rows) {
      const open = st.open.includes(r.key);
      h += `<div class="al-row${open ? " open" : ""}${r.hit ? " hit" : ""}${r.draft ? " draft" : ""}" data-key="${esc(r.key)}">` +
           `<div class="al-line"><button type="button" class="al-main" data-row="${esc(r.key)}">` +
           `<span class="thumb al-img" data-img="${esc(r.img || r.art || "")}">${r.section === "list" && !r.art ? esc(LIST_ICON[r.lkind] || "") : ""}</span>` +
           `<span class="al-t"><b>${esc(r.name)}</b><small>${esc(r.where)}</small>` +
           `<span class="al-rule">${r.hit ? "● " : ""}${esc(r.rule)}</span></span><span class="al-now">${esc(r.now)}</span></button>` +
           `<button type="button" class="key small al-ek${open ? " on" : ""}" data-edit="${esc(r.key)}" aria-label="${esc(tr("Change"))}" title="${esc(tr("Change"))}">✎</button>` +
           (r.draft ? "" : `<button type="button" class="key small al-dk" data-del="${esc(r.key)}" aria-label="${esc(tr("Delete alert"))}" title="${esc(tr("Delete alert"))}">${BIN}</button>`) +
           `</div>` + (open ? editorHtml(formOf(cards, lists, r.key, P), P) : "") + `</div>`;
    }
  }
  return h;
}
const BIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg>';

// the names to pick while typing (the desktop's alarmSuggest: up to 8, the English name)
function suggestions(text) {
  const q = String(text || "").trim();
  if (q.length < 2) return [];
  const seen = new Set(), out = [];
  for (const c of ctx.cards.find(q, { limit: 200 }) || []) {
    const n = c?.name;
    if (!n || seen.has(n.toLowerCase())) continue;
    seen.add(n.toLowerCase());
    out.push(n);
    if (out.length >= 8) break;
  }
  return out;
}
const suggHtml = () => suggestions(st.typed).map(n => `<button type="button" class="al-sg" data-sg="${esc(n)}">${esc(n)}</button>`).join("");

// a card chosen: its row with the editor open (not saved yet) – an unknown name: the desktop's line, nothing opens
function newCard(name) {
  name = String(name || "").trim();
  if (!name) return false;
  const P = priceSource(), rows = P.prints(name);
  if (packReady() && !rows.length) { st.addErr = t("al_unknown", { name }); return false; }
  const key = A.cardKey({ kind: "wish", name: rows[0]?.name && rows[0].name.toLowerCase() === name.toLowerCase() ? rows[0].name : name });
  if (!st.open.includes(key)) st.open.push(key);
  st.adding = ""; st.typed = ""; st.addErr = "";
  return true;
}

function close(key) { st.open = st.open.filter(k => k !== key); delete st.opts[key]; delete st.vals[key]; }

export function wireAlerts(root, redraw) {
  const el = root.querySelector(".al");
  if (!el) return;
  st.redraw = () => (el.isConnected ? redraw() : null);
  for (const im of el.querySelectorAll(".al-img[data-img]")) {
    const id = im.dataset.img, c = id && ctx.cards.get(id);
    if (c) ctx.ui.thumb(im, ctx.cards.image(c, "small"));
  }
  const again = async () => { await redraw(); };
  el.querySelector('[data-add="card"]')?.addEventListener("click", () => {
    st.adding = "card"; st.addErr = ""; st.typed = ""; st.focus = "name"; again();
  });
  el.querySelector('[data-add="list"]')?.addEventListener("click", () => { st.adding = st.adding === "list" ? "" : "list"; st.addErr = ""; again(); });
  el.querySelector("[data-addx]")?.addEventListener("click", () => { st.adding = ""; st.typed = ""; st.addErr = ""; again(); });
  const name = el.querySelector(".al-name");
  if (name) {
    const sg = el.querySelector(".al-sugg");
    const wireSg = () => { for (const b of sg.querySelectorAll("[data-sg]")) b.addEventListener("click", () => { if (newCard(b.dataset.sg)) again(); }); };
    let to = 0;
    name.addEventListener("input", () => {
      st.typed = name.value;
      if (st.addErr) { st.addErr = ""; el.querySelector(".al-err")?.remove(); }
      clearTimeout(to);
      to = setTimeout(() => { sg.innerHTML = suggHtml(); wireSg(); }, 180);   // only after a pause (the desktop's 180 ms)
    });
    name.addEventListener("keydown", e => {
      if (e.key === "Enter") { const first = suggestions(name.value)[0]; newCard(first || name.value); st.focus = st.adding === "card" ? "name" : ""; again(); }
      else if (e.key === "Escape") { st.adding = ""; st.typed = ""; again(); }
    });
    wireSg();
  }
  for (const b of el.querySelectorAll("[data-lpick]")) b.addEventListener("click", async () => {
    const key = b.dataset.lpick, { cards, lists } = await load(), P = priceSource();
    const f = A.form(cards, lists, ctx.game.key, key, P);
    await save(A.saveForm(cards, lists, ctx.game.key, key, f.a.on, f.a.value, f.b.on, f.b.value, {}, o => listNow(key, o, P)));
    st.adding = "";
    if (!st.open.includes(key)) st.open.push(key);
    again();
  });
  const q = el.querySelector(".al-q");
  q?.addEventListener("input", () => { st.q = q.value; st.focus = "q"; again(); });
  el.querySelector('[data-by="hits"]')?.addEventListener("click", async () => {
    const s = await sortOf();
    await G().put("settings", { id: SORT_BY, v: s.by.includes("hits") ? [] : ["hits"] });
    again();
  });
  for (const b of el.querySelectorAll("[data-sort]")) b.addEventListener("click", async () => {
    const s = await sortOf(), col = b.dataset.sort;
    if (col === s.col) await G().put("settings", { id: SORT_DESC, v: !s.desc });
    else { await G().put("settings", { id: SORT, v: col }); await G().put("settings", { id: SORT_DESC, v: col === "now" || col === "rule" }); }
    again();
  });
  for (const b of el.querySelectorAll("[data-row]")) b.addEventListener("click", async () => {
    const key = b.dataset.row;
    if (key.startsWith("list:")) { const [kind, lid] = key.slice(5).split(/:(.*)/s); openList(kind, lid); return; }
    const im = b.querySelector(".al-img")?.dataset.img;
    if (im) ctx.nav.go("#/card/" + encodeURIComponent(im));
  });
  for (const b of el.querySelectorAll("[data-edit]")) b.addEventListener("click", () => {
    const key = b.dataset.edit;
    if (st.open.includes(key)) close(key); else st.open.push(key);
    again();
  });
  for (const b of el.querySelectorAll("[data-del]")) b.addEventListener("click", () => del(b.dataset.del).then(again));
  for (const ed of el.querySelectorAll("[data-ed]")) wireEditor(ed, again);
  if (st.focus === "name") { const i = el.querySelector(".al-name"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
  if (st.focus === "q" && q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  st.focus = "";
}

function listNow(key, o, P) {
  const [lkind, lid] = key.slice(5).split(/:(.*)/s), l = listOf({ lkind, lid });
  return l ? A.listPrices(lkind, l.entries, l.items, o, P) : {};
}
async function del(key) {
  const { cards, lists } = await load();
  await save(A.remove(cards, lists, ctx.game.key, key));
  close(key);
}

function wireEditor(ed, again) {
  const key = ed.dataset.ed;
  const opts = () => (st.opts[key] ||= {});
  const vals = () => (st.vals[key] ||= {});
  for (const s of ["a", "b"]) {
    const inp = ed.querySelector(`[data-val="${s}"]`);
    inp?.addEventListener("input", () => { const v = numOf(inp.value); if (v !== null) vals()[s] = v; });
    ed.querySelector(`[data-on="${s}"]`)?.addEventListener("click", e => {
      const on = e.currentTarget.getAttribute("aria-pressed") !== "true";
      vals()[s + "On"] = on;
      again();
    });
  }
  for (const b of ed.querySelectorAll("[data-mode]")) b.addEventListener("click", () => {
    if (b.dataset.mode === "cheapest") opts().psid = "";
    else if (!opts().psid) opts().psid = ed.dataset.sid || "";   // the print shown now
    again();
  });
  for (const b of ed.querySelectorAll("[data-psid]")) b.addEventListener("click", () => { opts().psid = b.dataset.psid; again(); });
  for (const b of ed.querySelectorAll("[data-fin]")) b.addEventListener("click", () => { opts().finish = b.dataset.fin; again(); });
  ed.querySelector("[data-cancel]")?.addEventListener("click", () => { close(key); again(); });
  ed.querySelector("[data-delete]")?.addEventListener("click", () => del(key).then(again));
  ed.querySelector("[data-save]")?.addEventListener("click", async () => {
    const { cards, lists } = await load(), P = priceSource();
    const f = formOf(cards, lists, key, P);
    for (const s of ["a", "b"]) { const v = numOf(ed.querySelector(`[data-val="${s}"]`)?.value ?? ""); if (v !== null) f[s].value = Math.min(f[s].to, Math.max(f[s].from, v)); }
    const o = { ...(st.opts[key] || {}) };
    if ("psid" in o && !o.psid) o.psid = null;
    await save(A.saveForm(cards, lists, ctx.game.key, key, f.a.on, f.a.value, f.b.on, f.b.value, o, oo => listNow(key, oo, P)));
    close(key);
    again();
  });
}
