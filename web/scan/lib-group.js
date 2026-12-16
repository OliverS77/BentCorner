// Bent°Corner Scan – "Group by" of the library: the desktop's qml/components/GroupPanel.qml for the phone. No sheet: the
// strip opens in place under the library's head and the grid moves down (Oliver 29.10. on the desktop, lead 02.11. here).
// - Top: "Group by" + the properties to start with (nothing grouped yet) or "Grouped by Set · Rarity"; the saved
//   groupings as chips (up to 5, lit = in use), ☆ saves the chain; then "Ungroup" and the switch "Active" (off = the
//   normal list, the path stays).
// - The tree from left to right, a strip of columns to swipe (sideways and, when tall, down): the root "All n", per level
//   the branches of the picked node with their number (the 9 biggest and "+ n more"), curved lines whose width follows
//   the share of the cards; only the bright path fans out, every other node is dimmed. Above each column its crumb
//   (tap: back to this level; × takes the level out). A tap on a node shows its cards at once (a lit one: back there);
//   at the end of the path "Branch on by …".
// - The chips "Group by: Set · Rare" in the filter chip row (lib-adv.js draws them, ↺ like the other chips).
// Kept like the desktop's ui/qgroup.py in the settings (store.global "settings"): "group_last" {game: {chain, path,
// disabled, off}} and "group_saved" {game: [{name, chain}]}. Logic: logic/grouping.js (= ui/grouping.py).
// "My collection" counts copies (grouping.tree over the copies search, filters and Display options leave); "All cards"
// prints (grouping.treeAll).
import { esc } from "./i18n.js";
import * as Grp from "./logic/grouping.js";
import { word } from "./lib-adv.js";
import { store, GLOBAL } from "./store.js";
import { query } from "./logic/testhooks.js";

const $ = id => document.getElementById(id);
const NS = query().get("fresh");
const OLD_KEY = game => "bc-scan-lib" + (NS ? `-test-${NS}` : "") + "-grp-" + game;   // before 02.11.: on the phone only
const SAVED_CHIPS = 5;                       // qgroup.SAVED_CHIPS
const ROOT_W = 96, GAP = 30, NODE_W = 132, COL_W = NODE_W + GAP, ROW_H = 44, NODE_H = 34;   // the tree's grid (px)

let api = null;   // from lib.js: game(), mode(), rows() -> {all, rows}, cards(), pricesOn(), sort(), changed(), layout()
let st = { game: null, chain: [], path: [], disabled: new Set(), off: false };   // path: one entry per level (null = none)
let last = {}, saved = {};   // the settings records: {game: …}
let more = new Set();        // columns that show all their branches ("+ n more")
let open = false;
let jump = null;             // after a tap: the column to bring into view (-1 = the root)
let aim = null;              // where the tree is scrolling to ({left, top}) – kept when it is drawn again on the way

// ---------- the state: one per game, in the settings like the desktop ----------
const settings = () => store(GLOBAL);
const known = () => new Set(Grp.KEYS.map(k => k[0]));

export async function loadGroup(game) {
  st = { game, chain: [], path: [], disabled: new Set(), off: false };
  more = new Set();
  try {
    const g = settings();
    last = (await g.get("settings", "group_last"))?.v || {};
    saved = (await g.get("settings", "group_saved"))?.v || {};
  } catch (e) { last = {}; saved = {}; }
  if (st.game !== game) return;   // another game meanwhile
  let s = last[game];
  if (!s) {   // the chain this phone kept before (localStorage): once into the settings
    try { s = JSON.parse(localStorage.getItem(OLD_KEY(game)) || "null"); } catch (e) { s = null; }
  }
  const ok = new Set(known());
  const chain = Array.isArray(s?.chain) ? s.chain : [], path = Array.isArray(s?.path) ? s.path : [];
  const keep = chain.map((k, i) => i).filter(i => ok.has(chain[i]) && chain.indexOf(chain[i]) === i);
  st.chain = keep.map(i => chain[i]);
  st.path = keep.map(i => (path[i] == null ? null : String(path[i])));
  st.disabled = new Set((s?.disabled || []).filter(k => st.chain.includes(k)));
  st.off = !!s?.off;
  api?.changed();
}
function store_() {
  last = { ...last, [st.game]: { chain: [...st.chain], path: padPath(), disabled: [...st.disabled].sort(), off: st.off } };
  settings().put("settings", { id: "group_last", v: last }).catch(e => console.warn("group_last:", e));
}
function padPath() {
  const p = st.path.slice(0, st.chain.length);
  while (p.length < st.chain.length) p.push(null);
  while (p.length && p[p.length - 1] === null) p.pop();   // qgroup._push: no trailing None
  return p;
}
const mine = () => saved[st.game] || [];
function storeSaved(list) {
  saved = { ...saved, [st.game]: list };
  settings().put("settings", { id: "group_saved", v: saved }).catch(e => console.warn("group_saved:", e));
}

// the levels that work (qgroup._push): not switched off, the whole grouping not off; the path up to its first gap
function live() {
  const idx = st.off ? [] : st.chain.map((k, i) => i).filter(i => !st.disabled.has(st.chain[i]));
  const chain = idx.map(i => st.chain[i]), path = [];
  for (const i of idx) {
    const v = st.path[i] ?? null;
    if (v === null) break;
    if (api?.mode?.() === "all" && st.chain[i] === "foil") break;   // "All cards" has no finish level (sql_chain)
    path.push(v);
  }
  return { idx, chain, path };
}
// after every change: what the tree really kept (a branch that doesn't exist under the new node is dropped), stored,
// the grid drawn again (qgroup._apply + _take_tree_path)
function apply() {
  const t = tree();
  if (t) {
    const { idx } = live();
    idx.forEach((fi, j) => { st.path[fi] = j < t.path.length ? t.path[j] : null; });
  }
  store_();
  api.changed();
}

export const groupKey = () => { const l = live(); return `${l.chain.join(">")}|${l.path.join(">")}`; };
// the grid's filter: null = everything; "All cards": card row -> bool, else library row (with db) -> bool
export function groupKeep() {
  const { chain, path } = live();
  if (!path.length || !api) return null;
  return api.mode() === "all" ? Grp.keepAll(chain, path, api.game()) : Grp.keep(chain, path, api.game());
}
export const groupActive = () => live().path.length > 0;
const enabled = () => api.mode() === "mine" || api.mode() === "all";

// a branch's name: the set's name from the pack (else its code), the others as grouping names them; a bare number says
// nothing: "Mana value 3" (qgroup._level)
function levelLabel(key) { return Grp.labelOfKey(api.game(), key, { tr: word, allCards: false }); }
function branchName(key, v) {
  const s = key === "set" ? api.cards?.()?.pack?.sets?.[String(v).toLowerCase()]?.[0] || v : Grp.branchLabel(api.game(), key, v, [], word);
  return String(s ?? "").replace(/[.+]/g, "").match(/^\d+$/) ? `${levelLabel(key)} ${s}` : String(s ?? "");
}
function keysNow() {
  return Grp.keys(api.game(), { allCards: api.mode() === "all", tr: word }).filter(([k]) => k !== "price" || api.pricesOn());
}

// ---------- the chips in the filter chip row (lib-adv.js draws and undoes them) ----------
// [{title, values: [{shown, take}], offTake, grey}] – the picked levels; grey (not tappable) while the grouping is off
export function groupChips() {
  if (!enabled() || !st.chain.length) return [];
  const picked = st.chain.map((k, i) => i).filter(i => (st.path[i] ?? null) !== null);
  if (!picked.length) return [];
  const back = (chain, path) => () => { st.chain = chain; st.path = path; apply(); };
  const grey = st.off;
  const values = picked.map(i => ({
    shown: branchName(st.chain[i], st.path[i]),
    take: () => { const undo = back([...st.chain], [...st.path]); toLevel(i - 1); return undo; },
  }));
  return [{ title: "Group by", grey, values,
            offTake: () => { const undo = back([...st.chain], [...st.path]); st.path = st.chain.map(() => null); apply(); return undo; } }];
}

// ---------- the actions (qgroup slots) ----------
function addLevel(key) {
  if (st.chain.includes(key) || !keysNow().some(([k]) => k === key)) return;
  st.chain.push(key); st.path.push(null); st.off = false;
  jump = live().idx.length - 2;
  apply();
}
function removeLevel(i) {
  if (i < 0 || i >= st.chain.length) return;
  st.disabled.delete(st.chain[i]);
  st.chain.splice(i, 1); st.path.splice(i, 1);
  more = new Set();
  if (!st.chain.length) st.off = false;
  apply();
}
function toggleLevel(i) {
  const k = st.chain[i];
  if (k === undefined) return;
  if (st.disabled.has(k)) st.disabled.delete(k); else st.disabled.add(k);
  more = new Set();
  apply();
}
function toLevel(i) {   // back to level i (the ones after it no longer picked); -1 = the root
  st.path = st.path.map((v, j) => (j <= i ? v : null));
  jump = i < 0 ? -1 : live().idx.indexOf(i);
  apply();
}
function pick(depth, v) {   // a node in column depth: its cards; a lit one goes back there, a dimmed one jumps across
  const { idx } = live();
  const fi = idx[depth];
  if (fi === undefined) return;
  if (st.path[fi] === v) for (const j of idx.slice(depth + 1)) st.path[j] = null;
  else st.path[fi] = v;
  jump = depth;
  apply();
}
function clear() { st = { ...st, chain: [], path: [], disabled: new Set(), off: false }; more = new Set(); apply(); }
function setOn(on) { if (st.off === !on) return; st.off = !on; apply(); }
function isSaved() { return mine().some(s => same(s.chain, st.chain)); }
const same = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);
function toggleSave() {
  if (!st.chain.length) return;
  const list = mine();
  storeSaved(isSaved() ? list.filter(s => !same(s.chain, st.chain))
                       : [...list, { name: st.chain.map(levelLabel).join(" › "), chain: [...st.chain] }]);
  draw();
}
function useSaved(i) {
  const s = mine()[i];
  if (!s) return;
  const ok = known();
  st.chain = (s.chain || []).filter(k => ok.has(k));
  st.path = st.chain.map(() => null);
  st.disabled = new Set(); st.off = false; more = new Set();
  jump = -1;
  apply();
}

// ---------- the strip ----------
export function toggleGroup() { open = !open; jump = -1; draw(); api.layout(); }
export const groupOpen = () => open;
export function refreshGroup() { if (open) draw(); }

function tree() {
  if (!api || !st.chain.length || !enabled()) return null;
  const { chain, path } = live();
  if (!chain.length) return null;
  const { all, rows } = api.rows();
  const by = api.sort() === "count" ? "count" : api.sort() === "price" && api.pricesOn() ? "value" : "natural";
  const opts = { more: [...more], by, tr: word };
  return all ? Grp.treeAll(rows, chain, path, api.game(), opts) : Grp.tree(rows, chain, path, api.game(), opts);
}
const num = n => Number(n || 0).toLocaleString(document.documentElement.lang === "de" ? "de-DE" : "en-US");
const hasMore = c => c.hidden > 0 || c.all > Grp.MORE_AT;

// where every node stands (GroupPanel.lay): a column's nodes centred on their parent, kept inside the tree's height
function layout(t) {
  const cols = t.cols, out = { cols: [], h: ROW_H, rootY: 0 };
  let maxN = 1;
  for (const c of cols) maxN = Math.max(maxN, c.nodes.length + (hasMore(c) ? 1 : 0));
  const nextN = t.next.length ? t.next.length + 1 : 0;
  const H = Math.max(maxN, nextN, 1) * ROW_H;
  let parentY = H / 2;
  Object.assign(out, { h: H, rootY: parentY });
  for (const c of cols) {
    const n = c.nodes.length + (hasMore(c) ? 1 : 0);
    const y0 = Math.max(0, Math.min(H - n * ROW_H, parentY - n * ROW_H / 2));
    const ys = c.nodes.map((_, i) => y0 + i * ROW_H + ROW_H / 2), lit = c.nodes.findIndex(x => x.on);
    out.cols.push({ ys, lit, parentY, moreY: y0 + c.nodes.length * ROW_H + ROW_H / 2 });
    if (lit < 0) break;
    parentY = ys[lit];
  }
  out.nextY0 = Math.max(0, Math.min(H - nextN * ROW_H, parentY - nextN * ROW_H / 2));
  out.leafY = parentY;
  return out;
}

// the lines (GroupPanel's Canvas): from the parent's right edge to every node of the next level, width 1–6 px by the
// share against the level's biggest branch; dashed to "Branch on by …"
function linesSvg(t, lay, w) {
  const x0 = ROOT_W + GAP;
  let px = ROOT_W, s = "";
  for (let d = 0; d < lay.cols.length; d++) {
    const col = lay.cols[d], nodes = t.cols[d].nodes, x1 = x0 + d * COL_W, mx = (px + x1) / 2;
    const top = Math.max(0, ...nodes.map(n => n.share));
    nodes.forEach((n, i) => {
      const op = n.on ? 0.85 : col.lit < 0 ? 0.4 : 0.16, sw = 1 + 5 * (top > 0 ? n.share / top : 0);
      s += `<path d="M${px} ${col.parentY}C${mx} ${col.parentY} ${mx} ${col.ys[i]} ${x1} ${col.ys[i]}" stroke-opacity="${op}" stroke-width="${sw.toFixed(2)}"/>`;
    });
    if (col.lit < 0) { px = null; break; }
    px = x1 + NODE_W;
  }
  if (px !== null && t.next.length) {
    const xn = x0 + lay.cols.length * COL_W, m2 = (px + xn) / 2;
    t.next.forEach((x, k) => {
      const y = lay.nextY0 + (k + 1) * ROW_H + ROW_H / 2;
      s += `<path class="dash" d="M${px} ${lay.leafY}C${m2} ${lay.leafY} ${m2} ${y} ${xn} ${y}" stroke-opacity=".3" stroke-width="1.2"/>`;
    });
  }
  return `<svg class="glines" width="${w}" height="${lay.h}" viewBox="0 0 ${w} ${lay.h}" aria-hidden="true">${s}</svg>`;
}

function topHtml() {
  const chain = st.chain, savedList = mine();
  let h = `<span class="gtitle">${esc(word(chain.length ? "Grouped by" : "Group by"))}</span>`;
  if (chain.length) h += `<span class="gchain">${esc(chain.map(levelLabel).join("  ·  "))}</span>`;
  else h += keysNow().map(([k, l]) => `<button type="button" class="pill" data-act="add" data-k="${esc(k)}">${esc(l)}</button>`).join("");
  h += savedList.slice(0, SAVED_CHIPS).map((s, i) =>
    `<button type="button" class="pill gsaved${same(s.chain, chain) ? " on" : ""}" data-act="saved" data-i="${i}" aria-pressed="${same(s.chain, chain)}">${esc(s.name || "")}</button>`).join("");
  if (chain.length) {
    const on = isSaved();
    h += `<button type="button" class="key sq gstar${on ? " on" : ""}" data-act="star" aria-pressed="${on}" ` +
         `aria-label="${esc(word(on ? "Saved – click: forget this grouping" : "Save this grouping"))}">${on ? "★" : "☆"}</button>`;
  }
  // "Ungroup" and the switch "Active" on a row of their own, always in view (the desktop has them right of the crumbs)
  const ctl = chain.length ? `<div class="gctl"><button type="button" class="key" data-act="clear">${esc(word("Ungroup"))}</button>` +
    `<button type="button" class="key gled${st.off ? "" : " on"}" data-act="on" aria-pressed="${!st.off}">${esc(word("Active"))}</button></div>` : "";
  return `<div class="gtop">${h}</div>${ctl}`;
}

function treeHtml(t) {
  const lay = layout(t), x0 = ROOT_W + GAP;
  const w = x0 + lay.cols.length * COL_W + (t.next.length ? 220 : 0) + 16;
  let h = linesSvg(t, lay, w);
  // the root: everything search and filters leave
  h += `<button type="button" class="gn root${t.path.length ? "" : " on"}" data-act="root" style="left:0;top:${lay.rootY - NODE_H / 2}px;width:${ROOT_W}px">` +
       `<span class="gl">${esc(word("All"))}</span><span class="gc">${num(t.root.cards)}</span></button>`;
  lay.cols.forEach((col, d) => {
    const c = t.cols[d], x = x0 + d * COL_W;
    c.nodes.forEach((n, i) => {
      h += `<button type="button" class="gn${n.on ? " on" : col.lit >= 0 ? " dim" : ""}" data-act="node" data-d="${d}" data-v="${esc(n.v)}" ` +
           `style="left:${x}px;top:${col.ys[i] - NODE_H / 2}px;width:${NODE_W}px" aria-pressed="${!!n.on}">` +
           `<span class="gl">${esc(branchName(c.key, n.label))}</span><span class="gc">${num(n.cards)}</span></button>`;
    });
    if (hasMore(c)) h += `<button type="button" class="gmore" data-act="${c.hidden > 0 ? "more" : "less"}" data-d="${d}" style="left:${x}px;top:${col.moreY - NODE_H / 2}px">` +
                        esc(c.hidden > 0 ? "+ " + word("%1 more").replace("%1", c.hidden) : "− " + word("show fewer")) + `</button>`;
  });
  if (t.next.length) {   // at the end of the bright path: branch on by …
    const xn = x0 + lay.cols.length * COL_W;
    h += `<p class="gnext" style="left:${xn}px;top:${lay.nextY0 + ROW_H / 2 - 8}px">${esc(word("Branch on by …"))}</p>` +
         t.next.map((x, k) => `<button type="button" class="pill gadd" data-act="add" data-k="${esc(x.key)}" style="left:${xn}px;top:${lay.nextY0 + (k + 1) * ROW_H + ROW_H / 2 - 17}px">` +
                              `${esc(x.label)} · ${esc(word("%1 branches").replace("%1", x.branches))}</button>`).join("");
  }
  // the crumbs above their columns (moving with the tree): picked = its branch, else the level; × takes the level out
  const { idx } = live();
  const crumbs = st.chain.map((k, i) => {
    const col = idx.indexOf(i);
    if (col < 0) return "";
    const v = st.path[i] ?? null, picked = v !== null;
    return `<span class="gcrumb${picked ? " on" : ""}" style="left:${x0 + col * COL_W}px;width:${NODE_W}px">` +
           `<button type="button" class="gcb" data-act="crumb" data-i="${i}">${esc(picked ? branchName(k, v) : levelLabel(k))}</button>` +
           `<button type="button" class="gx" data-act="drop" data-i="${i}" aria-label="×">×</button></span>`;
  }).join("");
  // levels switched off (on the desktop): grey after the others, a tap switches them on again
  const offs = st.chain.map((k, i) => (idx.includes(i) ? "" :
    `<button type="button" class="pill grey" data-act="toggle" data-i="${i}">${esc(levelLabel(k))}</button>`)).join("");
  return `<div class="gscroll" id="lib-grp-scroll"><div class="gcrumbs" style="width:${w}px">${crumbs}</div>` +
         `<div class="gcanvas" style="width:${w}px;height:${lay.h}px">${h}</div></div>` + (offs ? `<div class="gtop">${offs}</div>` : "");
}

function draw() {
  const el = $("lib-grp");
  if (!el || !api) return;
  el.classList.toggle("open", open);
  el.setAttribute("aria-hidden", String(!open));
  const b = $("lib-grp-b");
  if (b) b.setAttribute("aria-expanded", String(open));
  if (!open) return;
  let body = topHtml();
  if (!enabled()) body += `<p class="gnote">${esc(word("Group by works in “My Collection”."))}</p>`;
  else if (st.chain.length && st.off) body += `<p class="gnote">${esc(word("Grouping is off – the library shows the normal list, the path stays."))}</p>`;
  else { const t = tree(); if (t) body += treeHtml(t); }
  const inner = el.firstElementChild;
  const keep = $("lib-grp-scroll"), sx = keep?.scrollLeft || 0, sy = keep?.scrollTop || 0;
  inner.innerHTML = body;
  const sc = $("lib-grp-scroll");
  if (!sc) return;
  sc.scrollLeft = sx; sc.scrollTop = sy;
  sc.addEventListener("pointerdown", () => { aim = null; }, { passive: true });   // the finger takes over
  sc.addEventListener("scroll", () => {
    if (aim && Math.abs(sc.scrollLeft - Math.min(aim.left, sc.scrollWidth - sc.clientWidth)) < 2) aim = null;
  }, { passive: true });
  if (jump !== null) {   // after a tap: the picked column and the one it opened in view, the lit node in the middle
    const lit = sc.querySelectorAll(".gn.on");
    const y = lit.length ? lit[lit.length - 1].offsetTop + NODE_H / 2 : 0;
    aim = { left: jump < 0 ? 0 : Math.max(0, ROOT_W + GAP + jump * COL_W - 12), top: Math.max(0, y - sc.clientHeight / 2 + 20) };
    jump = null;
  }
  if (aim) sc.scrollTo({ ...aim, behavior: document.documentElement.classList.contains("calm") ? "auto" : "smooth" });
}

function onTap(e) {
  const b = e.target.closest("button[data-act]");
  if (!b) return;
  const d = +b.dataset.d, i = +b.dataset.i;
  switch (b.dataset.act) {
    case "add": return addLevel(b.dataset.k);
    case "saved": return useSaved(i);
    case "star": return toggleSave();
    case "clear": return clear();
    case "on": return setOn(st.off);
    case "root": return toLevel(-1);
    case "node": return pick(d, b.dataset.v);
    case "crumb": {   // the desktop's crumb: a switched-off level on again, a picked one back to it, else the root
      if (st.disabled.has(st.chain[i])) return toggleLevel(i);
      return (st.path[i] ?? null) !== null ? toLevel(i) : toLevel(-1);
    }
    case "toggle": return toggleLevel(i);
    case "drop": return removeLevel(i);
    case "more": more.add(d); jump = null; return draw();
    case "less": more.delete(d); jump = null; return draw();
  }
}

// ---------- start ----------
export function initGroup(a) {
  api = a;
  $("lib-grp").addEventListener("click", onTap);
}
