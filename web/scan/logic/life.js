// Life counter (Oliver 13.11.2026 via Gordon/lead, plan labs/_ports/LEBENSPUNKTE-PLAN.md) – the pure part: the table
// (2–8 seats, each turned toward its player), life, poison, commander damage per source (a partner/background = its own
// source), commander tax, energy/experience, monarch/initiative, undo, dice/coin/first player. Purely local: no server,
// no account, no Orbit – the page keeps the game in the browser's own storage (never synced, never in a backup).

export const MIN = 2, MAX = 8;
export const STARTS = [20, 25, 30, 40];
export const CMD_OUT = 21, POISON_OUT = 10, UNDO_MAX = 200;
// colours instead of a picture (no network, no commander picked): quiet, low-chroma tones that keep white text readable
// (Oliver 15.11. late) the seats' colours in Bent°Corner's way: dark, flat ink tones that sit in the greys – graphite, ink
// blue, moss, oxide red, ochre, plum, petrol, warm grey – each clearly its own, none loud
export const COLORS = ["#34363b", "#263a57", "#2e4d3d", "#5e2f2b", "#5f4b20", "#43325a", "#1e4b52", "#4d4741"];
const OLD_COLORS = ["#4a4f5c", "#5c4a4f", "#4a5c52", "#5c574a", "#544a5c", "#4a585c", "#5c4f4a", "#50504f"];
// (Oliver 15.11. late) game modes: Commander (commander damage, partners) · Brawl / Oathbreaker (one commander, no commander
// damage) · Standard (no commanders: a card only as the background, no tax)
export const MODES = { cmd: { start: 40, dmg: true, cmdrs: true }, brawl: { start: 25, dmg: false, cmdrs: true },
                       oath: { start: 20, dmg: false, cmdrs: true }, std: { start: 20, dmg: false, cmdrs: false } };
export const modeOf = g => (MODES[g?.opts?.mode] ? g.opts.mode : "cmd");

// where each seat sits, in grid terms, and how far its field turns (degrees, clockwise) so it faces its player:
//   2:      top (180) · bottom (0), each over the full width
//   even:   two columns – left (90, read from the left edge) and right (-90), n/2 rows
//   odd:    like n-1, plus one across the bottom (0)
// -> [{ r, col: "1" | "2" | "1 / 3", row }] in seat order (seat i = player i)
export function seats(n) {
  n = clampN(n);
  if (n === 2) return [{ r: 180, col: "1 / 3", row: 1 }, { r: 0, col: "1 / 3", row: 2 }];
  const pairs = Math.floor(n / 2), out = [];
  for (let i = 0; i < pairs; i++) out.push({ r: 90, col: "1", row: i + 1 }, { r: -90, col: "2", row: i + 1 });
  if (n % 2) out.push({ r: 0, col: "1 / 3", row: pairs + 1 });
  return out;
}
// the grid's rows: equal rows, the odd seat's row a little lower
export function rowsOf(n) {
  n = clampN(n);
  if (n === 2) return "1fr 1fr";
  return `repeat(${Math.floor(n / 2)}, 1fr)` + (n % 2 ? " 0.8fr" : "");
}

// the seats in clockwise order round the table, seen from above with the phone lying flat: up the left side, the top
// end, down the right side, the bottom end
export function ring(n) {
  n = clampN(n);
  if (n === 2) return [1, 0];
  const pairs = Math.floor(n / 2), left = [], right = [];
  for (let i = 0; i < pairs; i++) { left.push(2 * i); right.push(2 * i + 1); }
  return [...left.reverse(), ...right, ...(n % 2 ? [n - 1] : [])];
}
// the other players as at the table: clockwise, starting after one's own seat (lead 14.11.)
export function opponents(n, i) {
  const r = ring(n), at = r.indexOf(i);
  return r.slice(at + 1).concat(r.slice(0, at));
}

const clampN = n => Math.min(MAX, Math.max(MIN, Math.round(+n) || 4));
const player = (i, life, keep = null) => ({
  name: keep?.name ?? "", cmdrs: keep?.cmdrs ? keep.cmdrs.map(c => ({ ...c })) : [], color: keep?.color ?? COLORS[i % COLORS.length], partner: !!keep?.partner,
  life, poison: 0, tax: [0, 0], energy: 0, exp: 0, cmd: {},
});

// a new game: n seats, start life; same = keep the names, commanders and colours of the seats that stay
export function newGame({ n = 4, start = 40, opts = {} } = {}, old = null) {
  n = clampN(n);
  start = Math.max(1, Math.min(999, Math.round(+start) || 40));
  return {
    v: 1, n, start,
    opts: { cmdLife: true, energy: false, mode: "cmd", ...(old?.opts || {}), ...opts },
    players: Array.from({ length: n }, (_, i) => player(i, start, old?.players?.[i])),
    monarch: null, initiative: null, first: null, undo: [],
  };
}
// a game read back from storage – anything broken gives a fresh one
export function revive(g) {
  if (!g || g.v !== 1 || !Array.isArray(g.players) || g.players.length !== clampN(g.n)) return newGame();
  // a seat still in one of the old default colours gets the new one in its place (a colour picked by hand stays)
  const players = g.players.map(p => { const k = OLD_COLORS.indexOf(p?.color); return k >= 0 ? { ...p, color: COLORS[k] } : p; });
  return { ...newGame({ n: g.n, start: g.start, opts: g.opts }), ...g, players, undo: Array.isArray(g.undo) ? g.undo.slice(-UNDO_MAX) : [] };
}

// the source key of a commander: seat j, commander k (0, or 1 for the partner/background)
export const src = (j, k = 0) => k ? `${j}:${k}` : String(j);
// two commanders: two cards picked – or the switch „Partner“ (round 3, lead 14.11.: also without the card search, e.g.
// offline or in another game; a card picked later simply fills the place)
export const twoOf = p => !!p.partner || p.cmdrs.length > 1;
// the sources that can hurt seat i, in table order: every opponent, and their second commander when they have one
export function sources(g, i, ring = null) {
  const out = [];
  const order = ring ? ring.slice(ring.indexOf(i) + 1).concat(ring.slice(0, ring.indexOf(i))) : opponents(g.n, i);
  for (const j of order) {
    out.push({ key: src(j), seat: j, k: 0 });
    if (twoOf(g.players[j])) out.push({ key: src(j, 1), seat: j, k: 1 });
  }
  return out;
}
// the switch „Partner“ for seat i (undo-able). Off – and no second card – : the second commander's damage on every
// other seat and its tax go (the life they took stays, like any damage)
export function setPartner(g, i, on) {
  const p = g.players[i];
  if (!p || !!p.partner === !!on) return;
  step(g, { i, kind: "partner" });
  p.partner = !!on;
  if (!twoOf(p)) {
    p.tax[1] = 0;
    for (const q of g.players) delete q.cmd[src(i, 1)];
  }
}

const snap = g => JSON.stringify({ players: g.players, monarch: g.monarch, initiative: g.initiative });
function step(g, what) {
  g.undo.push({ what, s: snap(g) });
  if (g.undo.length > UNDO_MAX) g.undo.splice(0, g.undo.length - UNDO_MAX);
}
export function undo(g) {
  const u = g.undo.pop();
  if (!u) return null;
  const s = JSON.parse(u.s);
  g.players = s.players; g.monarch = s.monarch; g.initiative = s.initiative;
  return u.what;
}

// one change: kind "life" | "poison" | "energy" | "exp" | "tax0" | "tax1" | "cmd:<source>" -> the new value
export function change(g, i, kind, d) {
  const p = g.players[i];
  if (!p || !d) return null;
  step(g, { i, kind, d });
  if (kind === "life") return (p.life += d);
  if (kind === "poison") return (p.poison = Math.max(0, p.poison + d));
  if (kind === "energy" || kind === "exp") return (p[kind] = Math.max(0, p[kind] + d));
  if (kind === "tax0" || kind === "tax1") { const k = +kind[3]; return (p.tax[k] = Math.max(0, p.tax[k] + d)); }
  if (kind.startsWith("cmd:")) {
    const s = kind.slice(4), was = p.cmd[s] || 0, now = Math.max(0, was + d);
    if (now) p.cmd[s] = now; else delete p.cmd[s];
    if (g.opts.cmdLife) p.life -= now - was;   // commander damage is damage: the life goes down with it (switchable)
    return now;
  }
  g.undo.pop();
  return null;
}
// the highest commander damage seat i took from one source (for the badge "⚔ 7/21")
export const cmdMax = p => Math.max(0, ...Object.values(p.cmd));
// out? – only a hint, nothing happens by itself: "life" (0 or less), "poison" (10), "cmd" (21 from one commander)
export function outWhy(p) {
  if (cmdMax(p) >= CMD_OUT) return "cmd";
  if (p.poison >= POISON_OUT) return "poison";
  if (p.life <= 0) return "life";
  return null;
}

// two players change seats (round 3, lead 14.11.: on the table only the seats are changed): everything that belongs to a
// player goes with them – name, commanders, colour, life, counters, the damage they took and the damage they dealt
// (the source keys follow the seat), monarch, initiative, who began. Undo-able.
export function swapSeats(g, a, b) {
  const P = g.players;
  if (a === b || !P[a] || !P[b]) return false;
  step(g, { i: a, j: b, kind: "swap" });
  [P[a], P[b]] = [P[b], P[a]];
  const move = k => { const [j, x] = String(k).split(":"), n = +j === a ? b : +j === b ? a : +j; return x ? `${n}:${x}` : String(n); };
  for (const p of P) p.cmd = Object.fromEntries(Object.entries(p.cmd).map(([k, v]) => [move(k), v]));
  for (const w of ["monarch", "initiative", "first"]) g[w] = g[w] === a ? b : g[w] === b ? a : g[w];
  return true;
}

// (Oliver 15.11.) one moves to seat b, the ones in between move up one place – as at a real table (dragging); everything
// of theirs goes along: their damage taken and dealt (the seat keys), Monarch / Initiative / the first player. Undo-able.
export function moveSeat(g, a, b) {
  const P = g.players;
  if (a === b || !P[a] || !P[b]) return false;
  step(g, { i: a, j: b, kind: "move" });
  const order = [...P.keys()];
  order.splice(b, 0, order.splice(a, 1)[0]);   // order[new seat] = old seat
  const to = [];
  order.forEach((old, seat) => { to[old] = seat; });
  P.splice(0, P.length, ...order.map(old => P[old]));
  const move = k => { const [j, x] = String(k).split(":"), n = to[+j] ?? +j; return x ? `${n}:${x}` : String(n); };
  for (const p of P) p.cmd = Object.fromEntries(Object.entries(p.cmd).map(([k, v]) => [move(k), v]));
  for (const w of ["monarch", "initiative", "first"]) if (g[w] !== null && g[w] !== undefined) g[w] = to[g[w]] ?? g[w];
  return true;
}

// monarch / initiative: one at the table; giving it to the one who has it takes it away
export function crown(g, which, i) {
  if (which !== "monarch" && which !== "initiative") return;
  step(g, { i, kind: which });
  g[which] = g[which] === i ? null : i;
}

// chance: rnd = () => [0, 1)
export const roll = (sides, rnd = Math.random) => 1 + Math.floor(rnd() * sides);
export const coin = (rnd = Math.random) => (rnd() < 0.5 ? "heads" : "tails");
export const firstPlayer = (n, rnd = Math.random) => Math.floor(rnd() * clampN(n));

// where the round middle key sits on a field, in the field's own reading frame -> "start" | "mid" | "end" | null
// (null = it doesn't touch the field's top row). cell: {w, h} on screen, hub: {x, y} relative to the cell, r: turn
// edge: "top" (the name row) or "bottom" (the chips and the artist line – round 2: with all fields facing one way the
// key sits on the upper fields' bottom edge)
export function hubSide({ w, h }, { x, y }, r, reach = 44, edge = "top") {
  let u, v, len, deep;                             // u along the reading top edge, v down from it; len = its length
  if (r === 0) { u = x; v = y; len = w; deep = h; }
  else if (r === 180) { u = w - x; v = h - y; len = w; deep = h; }
  else if (r === 90) { u = y; v = w - x; len = h; deep = w; }
  else { u = h - y; v = x; len = h; deep = w; }
  if (edge === "bottom") v = deep - v;
  if (v < -reach || v > reach || u < -reach || u > len + reach) return null;
  return u < len / 3 ? "start" : u > (2 * len) / 3 ? "end" : "mid";
}

// ---------- round 2 (Oliver 14.11. via Gordon/lead): the menu and the big field make room, nothing lies on top ----------
// orient: "table" (each field to its seat) · "table180" (the same, turned round – the other end of the table holds the
// phone) · "me" (all fields 0°: an upright phone or a tablet in front of one person). landscape: the table's long sides
// are top and bottom. The menu is a track of its own in the middle (0 px when closed – the tracks never move, so the
// fields only grow and shrink, never jump); the big field (commander damage open) gets 2fr in its row, 1.5fr in its column.
// round 3 (lead 14.11.): "me180" – all facing one way, the other way round („alle nach oben“; "me" = „alle nach unten“)
export const ORIENTS = ["table", "table180", "me", "me180"];
export const baseOf = orient => (orient === "me180" ? "me" : orient === "table180" ? "table" : orient);
const turn = r => (r === 180 ? 0 : r === 0 ? 180 : -r);
// R3b 4b (Oliver 14.11.): focus – the commander-damage view even bigger (3× its row, 2× its column), the others stay small
export function layout(n, { orient = "table", landscape = false, menuPx = 0, big = null, focus = false } = {}) {
  n = clampN(n);
  let cells, cols, rows, menuAfter, menuCol = "1 / -1";
  const base = baseOf(orient);
  if (base === "me") {
    const c = landscape && n > 2 ? Math.ceil(n / 2) : n === 2 ? 1 : 2;
    const R = Math.ceil(n / c);
    cells = Array.from({ length: n }, (_, i) => {
      const last = i === n - 1 && n % c && c === 2;
      return { col: last ? "1 / 3" : String((i % c) + 1), row: Math.floor(i / c) + 1, r: 0 };
    });
    cols = c; rows = R; menuAfter = Math.max(1, Math.floor(R / 2));
  } else if (landscape && n > 2) {
    const pairs = Math.floor(n / 2), odd = n % 2;
    cells = [];
    for (let i = 0; i < pairs; i++) cells.push({ col: String(i + 1), row: 1, r: 180 }, { col: String(i + 1), row: 2, r: 0 });
    if (odd) { cells.push({ col: String(pairs + 1), row: "1 / 4", r: -90 }); menuCol = `1 / ${pairs + 1}`; }   // beside the end seat
    cols = pairs + odd; rows = 2; menuAfter = 1;
  } else {   // portrait – and 2 at the table also in landscape (upright is what 2 want, lead 14.11.)
    cells = seats(n).map(s => ({ ...s }));
    cols = 2; rows = n === 2 ? 2 : Math.floor(n / 2) + (n % 2);
    menuAfter = n === 2 ? 1 : Math.max(1, Math.ceil(Math.floor(n / 2) / 2));
  }
  if (orient === "table180" || orient === "me180") {   // turned round: every place to the opposite one, every field half a turn
    const span = v => /\//.test(String(v));
    cells = cells.map(c => ({
      col: span(c.col) ? c.col : String(cols + 1 - +c.col),
      row: span(c.row) ? c.row : rows + 1 - +c.row,
      r: turn(c.r),
    }));
  }
  // the menu track after row menuAfter: rows behind it move one down (always – a closed menu is 0 px)
  const shift = r => (/\//.test(String(r)) ? String(r) : +r > menuAfter ? +r + 1 : +r);
  cells = cells.map(c => ({ ...c, row: shift(c.row) }));
  const rowFr = Array.from({ length: rows }, (_, k) => (n % 2 && base !== "me" && !landscape && k === rows - 1 && n > 2 ? 0.8 : 1));
  const colFr = Array.from({ length: cols }, () => 1);
  if (big !== null && cells[big]) {
    const c = cells[big];
    const r = /\//.test(String(c.row)) ? null : +c.row;
    if (r) { const k = r > menuAfter ? r - 2 : r - 1; rowFr[k] = focus ? 3 : 2; }               // 2× / 1.5×: the others stay readable
    if (!/\//.test(c.col) && cols > 1) colFr[+c.col - 1] = focus ? 2 : 1.5;
  }
  const tracks = rowFr.map(f => `minmax(0, ${f}fr)`);
  tracks.splice(menuAfter, 0, `${Math.max(0, Math.round(menuPx))}px`);
  return {
    cells, menuRow: menuAfter + 1, menuCol, cols: colFr.map(f => `minmax(0, ${f}fr)`).join(" "), rows: tracks.join(" "),
  };
}

// the seats in clockwise order for any layout: by the angle of each field's middle round the screen's middle (y down)
export function ringOf(cells) {
  const mid = v => { const [a, b] = String(v).split("/").map(x => +x.trim()); return b ? (a + b - 1) / 2 : a; };
  const pts = cells.map((c, i) => ({ i, x: mid(c.col), y: mid(c.row) }));
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  const ang = p => { const a = Math.atan2(p.y - cy, p.x - cx) * 180 / Math.PI; return (a + 360 - 90) % 360; };   // from the bottom
  return pts.sort((a, b) => ang(a) - ang(b) || a.i - b.i).map(p => p.i);
}

// ---------- round 3 (lead 14.11.): the little table in each field's corner ----------
// where the others sit, seen from seat i's own place and reading direction (a top view of the table): every field's
// middle, turned into i's frame (its turn r: screen = R(r) · frame, so frame = R(-r) · screen), then counted into a small
// grid (equal steps – the menu track or a wide end seat don't stretch it). -> {cols, rows, cells: [{seat, col, row, self}]}
const R = (x, y, deg) => { const a = deg * Math.PI / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
                           return [x * c - y * s, x * s + y * c]; };
export function mapOf(cells, i) {
  const mid = v => { const [a, b] = String(v).split("/").map(x => +x.trim()); return b ? (a + b - 1) / 2 : a; };
  const rows = [...new Set(cells.map(c => mid(c.row)))].sort((a, b) => a - b);
  const pts = cells.map(c => ({ x: mid(c.col), y: rows.indexOf(mid(c.row)) }));   // rows by rank: the menu track is no gap
  const me = pts[i], r = cells[i].r;
  const at = pts.map(p => R(p.x - me.x, p.y - me.y, -r).map(v => Math.round(v * 100) / 100));
  const xs = [...new Set(at.map(a => a[0]))].sort((a, b) => a - b), ys = [...new Set(at.map(a => a[1]))].sort((a, b) => a - b);
  return { cols: xs.length, rows: ys.length,
           cells: at.map((a, j) => ({ seat: j, col: xs.indexOf(a[0]) + 1, row: ys.indexOf(a[1]) + 1, self: j === i })) };
}

// a lone 6 or 9 gets a line under it (Oliver 04.12.2026): the fields are turned to their seats, so 6 and 9 are easy to
// mix up – only when the whole number is that one digit (not 16, 69, -6, „+6“ – the tax's sign already shows the way)
export const u69 = v => String(v) === "6" || String(v) === "9";
