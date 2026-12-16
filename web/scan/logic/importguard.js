// collection/importguard.py 1:1 – Import: does the file belong to the open game? Card names repeat across games (Magic ↔
// Yu-Gi-Oh!: "Forest", "Mountain" are also YGO field spells …), so a Magic export imported while Yu-Gi-Oh! is open must
// not land on the YGO cards of the same name (Oliver, 30.10.2026).
//
//   rate(items, db)          how many lines of the file this game confirms – by its own ID, set + number, or name
//                            within a set it knows; lines without a set count by name alone
//   guess(items, dbs, cur)   the same for every game whose card data is on the phone -> best first
//   verdict(items, dbs, cur) for the import page: fits / few / a better game
//   nameOnlyOk(…)            may a line whose set this game doesn't know be matched by name alone?
//
// The web difference: the desktop rates against every game set up on the PC; the phone keeps only the active game's
// card data, so dbs usually holds just that one (a better game is then found only if its data is loaded too).
// items: [[name, set code, number, own ID]] – empty strings where the file has nothing.
// db: dbOf(cards) – the index of a game's card data (cards.js Cards, with its pack or only SCAN°'s meta).

export const FITS = 0.8;   // share of lines a game confirms: from here the file is that game's
export const FEW = 0.5;    // below: don't import silently – show what was found and what wasn't

const low = s => String(s ?? "").trim().toLowerCase();
const faces = n => [n, ...n.split(" // ").map(x => x.trim())];

// the index of a game's card data (built once per Cards object): ids, set codes, names (every face), set+number -> name
const built = new WeakMap();
export function dbOf(cards) {
  if (built.has(cards)) return built.get(cards);
  const ids = new Set(), sets = new Set(), names = new Set(), at = new Map(), inSet = new Set();
  const add = (id, name, set, number) => {
    const n = low(name), s = low(set);
    ids.add(id);
    if (s) sets.add(s);
    if (n) for (const f of faces(n)) names.add(f);
    const k = s + "\u0000" + String(number ?? "");
    if (!at.has(k)) at.set(k, n);
    inSet.add(s + "\u0000" + n);
  };
  const pk = cards.pack;
  if (pk) {
    const P = pk.prints, O = pk.oracle;
    for (let i = 0; i < P.id.length; i++) add(P.id[i], O.name[P.o[i]], P.set_code[i], P.number[i]);
  } else for (const c of cards.rows || []) add(String(c.id).replace(/_\d+$/, ""), c.name, c.set, c.number);
  const db = { ids, sets, names, at, inSet };
  built.set(cards, db);
  return db;
}

// -> [lines this game confirms, lines]
export function rate(items, db) {
  if (!db || !items || !items.length) return [0, (items || []).length];
  let ok = 0;
  for (const [nm, st, number, sid] of items) {
    const name = low(nm), set = low(st);
    if (sid) { if (db.ids.has(sid)) ok += 1; }   // its own ID: only that counts
    else if (set) {
      if (!db.sets.has(set)) continue;
      const r = number ? db.at.get(set + "\u0000" + String(number)) : undefined;
      if (r !== undefined && (!name || faces(r).includes(name))) ok += 1;
      else if (name && db.inSet.has(set + "\u0000" + name)) ok += 1;
    } else if (db.names.has(name)) ok += 1;
  }
  return [ok, items.length];
}

// [[game, confirmed, lines]] of every game in dbs ({key: db}), best first; the open game wins a tie
export function guess(items, dbs, cur) {
  const out = Object.entries(dbs).filter(([, db]) => db).map(([k, db]) => [k, ...rate(items, db)]);
  return out.sort((a, b) => b[1] - a[1] || (a[0] !== cur) - (b[0] !== cur));
}

// {game, ok, n, other, other_ok, few, fits} – the same keys as the desktop's verdict
export function verdict(items, dbs, cur) {
  const res = guess(items, dbs, cur);
  const mine = (res.find(r => r[0] === cur) || [cur, 0, items.length]).slice(1);
  const best = res[0] || [cur, ...mine];
  const n = mine[1] || 1;
  const other = best[0] !== cur && best[1] >= FITS * best[2] && best[1] > mine[0] ? best[0] : null;
  return { game: cur, ok: mine[0], n: mine[1], other, other_ok: other ? best[1] : 0,
           few: mine[1] > 0 && mine[0] < FEW * n, fits: other === null && mine[0] >= FEW * n };
}

// A set code from the file this game doesn't have -> true
export function foreignSet(code, db) {
  const c = low(code);
  return !!c && !!db && db.sets.size > 0 && !db.sets.has(c);
}

// May a line be matched by its name alone? Without a set: yes. With a set this game knows: yes. With a set it doesn't
// know – or an ID it doesn't have: only if the file as a whole is this game's (fits).
export const nameOnlyOk = (setCode, fits, db, sid = "") => !!fits || !(sid || foreignSet(setCode, db));
