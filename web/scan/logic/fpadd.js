// FP-ADD (docs/FP-ADD-FORMAT.md, scanner 14.11.2026, lead-OK; Oliver via Gordon): new card data sends only the new
// fingerprint rows – index-add.bin + meta-add.json next to the unchanged main index. Read after the main index:
// rows behind its rows, cards behind its cards, regroup applied, aliases added. Pure (no browser) – recog/scanner.js
// uses it, test/fpadd.test.js checks it.
//   check(base, add, baseSha)  -> null when the add-on belongs to this main index, else why not (a log line – never a
//                                 message to the user: the main index alone scans as before)
//   mergeMeta(base, add)       -> {meta: base + add (a new object; base stays as it was), dead: [base rows to drop]}
//   mergeRows(rows, addRows, dim, dead) -> Int8Array: the base rows, then the add-on's; dropped rows all 0 (never a hit)
//   withRows(rows, addRows, count, dim, dead) -> {rows, dropped}: mergeRows – or, add-on rows missing/wrong size, the
//                                 base rows whole + the add-on's as 0 (the fingerprint keeps scanning)

const isInt = (n, lo = 0, hi = Infinity) => Number.isInteger(n) && n >= lo && n <= hi;
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export function check(base, add, baseSha) {
  if (!add || typeof add !== "object") return "no meta-add";
  if (!baseSha || add.base !== baseSha) return "base: another main index";
  for (const k of ["model", "batch", "versions"]) if (!same(add.meta?.[k], base.meta?.[k])) return `${k} differs`;
  if (add.dim !== base.dim) return "dim differs";
  if (!isInt(add.count) || !Array.isArray(add.cards)) return "count / cards";
  const total = base.cards.length + add.cards.length;
  if (base.fp) {   // one row per image (Yu-Gi-Oh!): only the new prints, fp = each row's card over base + add
    if (!Array.isArray(add.fp) || add.fp.length !== add.count || !add.fp.every(i => isInt(i, 0, total - 1))) return "fp";
    if (!add.cards.every(c => Array.isArray(c) && c.length === 7)) return "cards: 7 fields";
  } else {         // one row per print (Magic): one card per row, in row order
    if (add.cards.length !== add.count || add.fp) return "cards: one per row";
    if (!add.cards.every(c => Array.isArray(c) && c.length === 5)) return "cards: 5 fields";
  }
  if (!add.cards.every(c => typeof c[0] === "string" && typeof c[1] === "string" && isInt(c[4]))) return "cards: fields";
  const nr = base.fp ? base.cards.length : base.count;
  if (add.regroup && !(Array.isArray(add.regroup) && add.regroup.every(r => Array.isArray(r) && isInt(r[0], 0, nr - 1) && isInt(r[1])))) return "regroup";
  if (add.aliases && !Array.isArray(add.aliases)) return "aliases";
  return null;
}

export function mergeMeta(base, add) {
  const cards = base.cards.map((c, i) => c);   // the base's own entries stay untouched (regroup copies the one it changes)
  for (const [nr, g] of add.regroup || []) cards[nr] = [...cards[nr].slice(0, 4), g, ...cards[nr].slice(5)];
  // an id that is already in the main index (the server stops that – should it come anyway): the add-on wins, the
  // base row goes (FP-ADD §3.2)
  const addIds = new Set(add.cards.map(c => c[0])), dead = [];
  if (base.fp) {
    const gone = new Set();
    base.cards.forEach((c, i) => { if (addIds.has(c[0])) gone.add(i); });
    base.fp.forEach((ci, row) => { if (gone.has(ci)) dead.push(row); });
  } else {
    base.cards.forEach((c, row) => { if (addIds.has(c[0])) dead.push(row); });
  }
  const meta = { ...base, count: base.count + add.count, cards: cards.concat(add.cards) };
  if (base.fp) meta.fp = base.fp.concat(add.fp);
  if (add.aliases?.length) meta.aliases = (base.aliases || []).concat(add.aliases);
  return { meta, dead };
}

// the rows for the merged cards when the add-on's rows came – or didn't (a broken cache, offline and evicted: ports'
// point, lead 15.11.): then the add-on's rows are all 0 (never a hit, its cards count by their lines only) and the base
// rows all stay (none dropped – there is nothing to replace them). -> {rows, dropped: null | why}
export function withRows(rows, addRows, count, dim, dead = []) {
  if (addRows && addRows.length === count * dim) return { rows: mergeRows(rows, addRows, dim, dead), dropped: null };
  const out = new Int8Array(rows.length + count * dim);
  out.set(rows, 0);
  return { rows: out, dropped: addRows ? `${addRows.length} bytes for ${count} rows` : "not read" };
}

export function mergeRows(rows, addRows, dim, dead = []) {
  const out = new Int8Array(rows.length + addRows.length);
  out.set(rows, 0);
  out.set(addRows, rows.length);
  for (const r of dead) out.fill(0, r * dim, (r + 1) * dim);
  return out;
}
