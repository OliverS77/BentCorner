// The card search in the picture (Quad.find) only when the picture has changed (W1, scanner 10.11.2026). It was 70 %
// of the web scanner's computing – also on an empty table and under a card already counted (labs/scan-mess/BEFUND.md).
// A small grey thumbnail of the whole picture against the one of the last search: about the same -> the last search's
// result again (the same picture gives the same quad, so nothing downstream sees a difference). The thumbnail is
// compared with the one at the last SEARCH, not the last frame: a slow drift adds up and searches again.
// Safety net: at most MAX_SKIP frames in a row reuse a result, and none older than MAX_AGE ms, whatever the thumbnail says.
//   const g = new FindGate();  g.need(thumb, now) -> true: search, then g.store(quad);  false: g.quad is the result
export const W = 32, H = 32;      // thumbnail size (grey, 0…255)
export const MEAN_DIFF = 2;       // mean grey difference above this = changed …
export const CELL_DIFF = 24;      // … or this many cells (CELLS) each changed by more than this (a card corner, a finger)
export const CELLS = 3;
export const MAX_SKIP = 10;       // frames in a row
export const MAX_AGE = 1500;      // ms

export class FindGate {
  constructor() { this.reset(); }
  reset() { this.thumb = null; this.quad = null; this.skipped = 0; this.at = -Infinity; this.pending = null; }
  // does this picture need a new search?
  // maxAge / maxSkip: the safety net – wider while nothing is going on (126: a counted card lying still, an empty table)
  need(thumb, now, maxAge = MAX_AGE, maxSkip = MAX_SKIP) {
    this.pending = thumb;
    if (!this.thumb || this.skipped >= maxSkip || now - this.at >= maxAge) return true;
    if (changed(thumb, this.thumb)) return true;
    this.skipped++;
    return false;
  }
  // the search ran on the picture given to need(): its result
  store(quad, now) { this.thumb = this.pending; this.quad = quad; this.skipped = 0; this.at = now; }
}

export function changed(a, b) {
  let sum = 0, cells = 0;
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i]);
    sum += d;
    if (d > CELL_DIFF && ++cells >= CELLS) return true;
  }
  return sum / a.length > MEAN_DIFF;
}
