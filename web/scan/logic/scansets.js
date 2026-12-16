// The filtered scan's sets ("Only these sets" in the log settings) – 1:1 from the desktop's ui/scantiles.py.
// session.info.sets: [{code, name}], code "" = free text (shown only). A click switches a whole set with all its parts
// (Commander, tokens, promos … – via "parent" in the card pack's set list).
// catalog: [{code, name, parent, released}] (the card pack's sets).

import { kindOf } from "./sessions.js";

export const setKey = s => s.code || s.name;

// code -> the code of its whole set (the set itself, or the set it belongs to)
export function setRoots(catalog) {
  const byCode = new Map(catalog.map(s => [s.code, s]));
  const out = new Map();
  for (const s of catalog) {
    let cur = s;
    const seen = new Set();
    while (cur.parent && byCode.has(cur.parent) && !seen.has(cur.code)) { seen.add(cur.code); cur = byCode.get(cur.parent); }
    out.set(s.code, cur.code);
  }
  return out;
}

const groupKey = (s, roots) => s.code ? (roots.get(s.code) ?? s.code) : s.name;

// a whole set: the set and all its parts -> [{code, name}], the set first
export function setFamily(code, catalog) {
  const roots = setRoots(catalog), root = roots.get(code) ?? code;
  const fam = catalog.filter(s => roots.get(s.code) === root).map(s => ({ code: s.code, name: s.name }));
  fam.sort((a, b) => (a.code !== root) - (b.code !== root));   // Python's sort by (code != root): stable
  return fam.length ? fam : [{ code, name: code.toUpperCase() }];
}

// the chosen sets as whole sets for the panel: [{key, label, name, n}] – n = how many parts are in it
export function setGroups(sets, catalog) {
  const roots = setRoots(catalog), byCode = new Map(catalog.map(s => [s.code, s]));
  const out = [], at = new Map();
  for (const s of sets) {
    const key = groupKey(s, roots);
    if (at.has(key)) { out[at.get(key)].n += 1; continue; }
    at.set(key, out.length);
    const name = byCode.has(key) ? byCode.get(key).name : s.name;
    out.push({ key, label: s.code ? key.toUpperCase() : s.name, name, n: 1 });
  }
  return out;
}

// the list without one whole set (key from setGroups)
export function setsWithout(sets, key, catalog) {
  const roots = setRoots(catalog);
  return sets.filter(s => groupKey(s, roots) !== key);
}

// the list with entry ({code, name}) switched: in -> out, out -> in (at the end)
export function setsToggled(sets, entry) {
  const key = setKey(entry);
  if (sets.some(s => setKey(s) === key)) return sets.filter(s => setKey(s) !== key);
  if (!entry.code && sets.some(s => s.name.toLowerCase() === entry.name.toLowerCase())) return [...sets];
  return [...sets, { code: entry.code || "", name: entry.name }];
}

// the menu's click: a whole set in -> out (with all its parts), out -> in; free text as it stands
export function setsFlipped(sets, entry, catalog) {
  if (!entry.code) return setsToggled(sets, entry);
  const roots = setRoots(catalog), root = roots.get(entry.code) ?? entry.code;
  if (new Set(sets.map(s => groupKey(s, roots))).has(root)) return setsWithout(sets, root, catalog);
  const have = new Set(sets.map(s => s.code));
  return [...sets, ...setFamily(entry.code, catalog).filter(s => !have.has(s.code))];
}

// the picker's entries (pick_sets): the chosen whole sets first, then every whole set, newest first
export function pickEntries(sets, catalog) {
  const roots = setRoots(catalog), byCode = new Map(catalog.map(s => [s.code, s]));
  const chosen = setGroups(sets, catalog), have = new Set(chosen.map(g => g.key));
  const heads = catalog.filter(s => roots.get(s.code) === s.code)
    .map((s, i) => [s, i]).sort((a, b) => String(b[0].released || "").localeCompare(String(a[0].released || "")) || a[1] - b[1])
    .map(x => x[0]);
  return chosen.map(g => byCode.has(g.key) ? { code: g.key, name: g.name, on: true } : { code: "", name: g.name, on: true })
    .concat(heads.filter(s => !have.has(s.code)).map(s => ({ code: s.code, name: s.name, on: false })));
}

// the codes the recognizer ranks first (recognizer.focus_sets): opening boosters or scanning cards only
export function focusCodes(info) {
  if (!["packs", "cards"].includes(kindOf(info || {}))) return [];
  return [...new Set((info?.sets || []).filter(s => s.code).map(s => s.code.toLowerCase()))].sort();
}
