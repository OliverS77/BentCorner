// The desktop's price estimates (est/day: a price from an older day, marked „≈“) are in the parity fixtures since the
// desktop has them (z18, round bib-teilen 16.12.2026). The web does not compute them yet, so a check leaves these
// fields out – but only while they are off (false/null). A fixture with a real estimate (est true, a day) keeps them,
// and the check goes red: then the web must learn them too.
//     const FIX = noEstimates(JSON.parse(readFileSync(…)))
export const ESTIMATE_KEYS = new Set(["est", "day", "est_day", "value_est", "value_day", "total_est", "missing_est"]);

// -> a copy of x without the estimate fields that are off, at any depth
export function noEstimates(x) {
  if (Array.isArray(x)) return x.map(noEstimates);
  if (x === null || typeof x !== "object") return x;
  const out = {};
  for (const [k, v] of Object.entries(x)) {
    if (ESTIMATE_KEYS.has(k) && (v === false || v === null)) continue;
    out[k] = noEstimates(v);
  }
  return out;
}
