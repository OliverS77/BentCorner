// The strip code's mask (bloat B-2, 08.11.2026): the only part of logic/stripcode.js the app uses (the sphere draws and
// reads its band with it). stripcode.js itself – the lab's pairing strip, 449 lines – stays in the repo for its tests
// and the lab, but isn't shipped (tools/web_dist.py NOT_SHIPPED).
const masks = new Map();
// n bits of the pseudo-random mask for seed (the same LCG as stripcode.py)
export function mask(n, seed) {
  const id = n + ":" + seed;
  if (!masks.has(id)) {
    const out = new Array(n);
    let x = seed;
    for (let i = 0; i < n; i++) {
      x = (Math.imul(x, 1103515245) + 12345) & 0x7FFFFFFF;
      out[i] = (x >> 16) & 1;
    }
    masks.set(id, out);
  }
  return masks.get(id);
}
