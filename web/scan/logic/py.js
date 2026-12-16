// Python's number rules in JS – so sums, rounding and keys come out exactly as in the desktop app (the formats travel
// between both: sessions, bookings, tickets, backups). Pure functions, no DOM.

// round(x, nd) as in Python: the nearest decimal of the exact binary value, exact ties to even (round(0.125, 2) = 0.12,
// round(2.675, 2) = 2.67 – 2.675 is a little less in binary). JS toFixed agrees except on exact ties (it rounds up).
export function pyRound(x, nd = 0) {
  if (x == null || !Number.isFinite(x)) return x;
  const s = Math.abs(x).toFixed(Math.min(100, nd + 60));
  const dot = s.indexOf(".");
  const tail = s.slice(dot + 1 + nd);
  let r = Number(x.toFixed(nd));
  if (/^50*$/.test(tail)) {   // exact tie: toFixed went away from zero – Python goes to the even digit
    const keep = s.slice(0, dot + 1 + nd).replace(".", "");
    if (Number(keep[keep.length - 1]) % 2 === 0) r = Number((Math.sign(x) * Number(keep) / 10 ** nd).toFixed(nd));
  }
  return r === 0 ? 0 : r;   // no -0 (Python prints round(-0.001, 2) as -0.0; JSON can't tell anyway)
}

// sum() of floats as in Python 3.12+: Neumaier compensated summation (sum([0.1] * 10) == 1.0, not 0.9999999999999999)
export function pySum(values) {
  let total = 0, c = 0;
  for (const v of values) {
    const x = Number(v);
    const t = total + x;
    c += Math.abs(total) >= Math.abs(x) ? (total - t) + x : (x - t) + total;
    total = t;
  }
  return c && Number.isFinite(c) ? total + c : total;
}

// repr(float) as in Python: shortest digits (as JS), but "1.0" for whole numbers and exponent form outside
// 1e-4 … 1e16 ("1e+16", "1.5e-05"). Used for keys such as a collection copy's src "<session id>/<repr(added)>".
export function pyReprFloat(x) {
  if (Number.isNaN(x)) return "nan";
  if (!Number.isFinite(x)) return x > 0 ? "inf" : "-inf";
  if (x === 0) return Object.is(x, -0) ? "-0.0" : "0.0";
  const [mant, e] = Math.abs(x).toExponential().split("e");
  const exp = Number(e);
  const digits = mant.replace(".", "");
  const sign = x < 0 ? "-" : "";
  if (exp >= -4 && exp < 16) {
    let out;
    if (exp < 0) out = "0." + "0".repeat(-exp - 1) + digits;
    else if (digits.length <= exp + 1) out = digits + "0".repeat(exp + 1 - digits.length) + ".0";
    else out = digits.slice(0, exp + 1) + "." + digits.slice(exp + 1);
    return sign + out;
  }
  const m = digits.length > 1 ? digits[0] + "." + digits.slice(1) : digits;
  return `${sign}${m}e${exp < 0 ? "-" : "+"}${String(Math.abs(exp)).padStart(2, "0")}`;
}

// time.strftime("%Y-%m-%d_%H-%M-%S", time.localtime(t)) – t in seconds, like time.time()
export function stamp(t) {
  const d = new Date(t * 1000), p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
}

// time.time(): seconds as a float, like everything the desktop app stores
export const now = () => Date.now() / 1000;

// time.strftime("%Y-%m-%d", time.localtime(t)) – the day of a time in the phone's local time
export function localDay(t) {
  const d = new Date(t * 1000), pad = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// uuid.uuid4().hex[:n]
export function hexId(n) {
  let s = "";
  const b = new Uint8Array(Math.ceil(n / 2));
  globalThis.crypto.getRandomValues(b);
  for (const x of b) s += x.toString(16).padStart(2, "0");
  return s.slice(0, n);
}
