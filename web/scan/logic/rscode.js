// Reed-Solomon error correction over GF(256) – 1:1 port of the desktop's collection/rscode.py (as in QR codes, for the
// pixel code on the trade ticket). encode(data, nsym) appends nsym parity bytes; decode(block, nsym) repairs up to
// nsym/2 wrong bytes and returns the data (throws if too much is damaged). A block is at most 255 bytes long.

const EXP = new Array(512).fill(0);
const LOG = new Array(256).fill(0);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
}
const mod = (a, n) => ((a % n) + n) % n;   // Python's % (never negative)

const mul = (x, y) => (x === 0 || y === 0 ? 0 : EXP[LOG[x] + LOG[y]]);
const div = (x, y) => (x === 0 ? 0 : EXP[mod(LOG[x] + 255 - LOG[y], 255)]);
const pow = (x, p) => EXP[mod(LOG[x] * p, 255)];
const inv = x => EXP[255 - LOG[x]];
const pScale = (p, x) => p.map(c => mul(c, x));

function pAdd(p, q) {
  const r = new Array(Math.max(p.length, q.length)).fill(0);
  p.forEach((c, i) => { r[i + r.length - p.length] = c; });
  q.forEach((c, i) => { r[i + r.length - q.length] ^= c; });
  return r;
}

function pMul(p, q) {
  const r = new Array(p.length + q.length - 1).fill(0);
  q.forEach((b, j) => p.forEach((a, i) => { r[i + j] ^= mul(a, b); }));
  return r;
}

function pEval(p, x) {
  let y = p[0];
  for (let i = 1; i < p.length; i++) y = mul(y, x) ^ p[i];
  return y;
}

function pDiv(dividend, divisor) {
  const out = [...dividend];
  for (let i = 0; i < dividend.length - (divisor.length - 1); i++) {
    const c = out[i];
    if (c) for (let j = 1; j < divisor.length; j++) if (divisor[j]) out[i + j] ^= mul(divisor[j], c);
  }
  const sep = out.length - (divisor.length - 1);
  return [out.slice(0, sep), out.slice(sep)];
}

const GEN = new Map();
function generator(nsym) {
  let g = GEN.get(nsym);
  if (!g) {
    g = [1];
    for (let i = 0; i < nsym; i++) g = pMul(g, [1, pow(2, i)]);
    GEN.set(nsym, g);
  }
  return g;
}

// -> Uint8Array: data + nsym parity bytes
export function encode(data, nsym) {
  const d = [...data];
  if (d.length + nsym > 255) throw new RangeError("Block zu lang");
  const [, rem] = pDiv(d.concat(new Array(nsym).fill(0)), generator(nsym));
  return Uint8Array.from(d.concat(rem));
}

const syndromes = (msg, nsym) => [0].concat([...Array(nsym).keys()].map(i => pEval(msg, pow(2, i))));

function errorLocator(synd, nsym) {
  let loc = [1], old = [1];
  const shift = synd.length - nsym;
  for (let i = 0; i < nsym; i++) {
    const k = i + shift;
    let delta = synd[k];
    for (let j = 1; j < loc.length; j++) delta ^= mul(loc[loc.length - (j + 1)], synd[k - j]);
    old = old.concat([0]);
    if (delta) {
      if (old.length > loc.length) {
        const nw = pScale(old, delta);
        old = pScale(loc, inv(delta));
        loc = nw;
      }
      loc = pAdd(loc, pScale(old, delta));
    }
  }
  while (loc.length && loc[0] === 0) loc.shift();
  if ((loc.length - 1) * 2 > nsym) throw new RangeError("zu viele Fehler");
  return loc;
}

function errorPositions(loc, n) {
  const pos = [];
  for (let i = 0; i < n; i++) if (pEval(loc, pow(2, i)) === 0) pos.push(n - 1 - i);
  if (pos.length !== loc.length - 1) throw new RangeError("Fehlerstellen nicht gefunden");
  return pos;
}

function correct(msg, synd, pos) {
  const coef = pos.map(p => msg.length - 1 - p);
  let loc = [1];
  for (const c of coef) loc = pMul(loc, pAdd([1], [pow(2, c), 0]));
  let [, ev] = pDiv(pMul([...synd].reverse(), loc), [1].concat(new Array(loc.length).fill(0)));
  ev = ev.reverse();
  const xs = coef.map(c => pow(2, -(255 - c)));
  const err = new Array(msg.length).fill(0);
  xs.forEach((xi, i) => {
    const xiInv = inv(xi);
    let prime = 1;
    xs.forEach((xj, j) => { if (j !== i) prime = mul(prime, 1 ^ mul(xiInv, xj)); });
    if (prime === 0) throw new RangeError("Fehlerwert nicht bestimmbar");
    const y = mul(xi, pEval([...ev].reverse(), xiInv));
    err[pos[i]] = div(y, prime);
  });
  return pAdd(msg, err);
}

// -> Uint8Array: the data without parity bytes; throws RangeError if it cannot be recovered.
export function decode(block, nsym) {
  let msg = [...block];
  const synd = syndromes(msg, nsym);
  if (Math.max(...synd) === 0) return Uint8Array.from(msg.slice(0, msg.length - nsym));
  const loc = errorLocator(synd, nsym);
  const pos = errorPositions([...loc].reverse(), msg.length);
  msg = correct(msg, synd, pos);
  if (Math.max(...syndromes(msg, nsym)) > 0) throw new RangeError("nicht korrigierbar");
  return Uint8Array.from(msg.slice(0, msg.length - nsym));
}
