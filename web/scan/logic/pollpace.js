// The one cheap question per minute (lead/Oliver 07.11. „einfacher“, docs/web/DEVICE-KEYS.md §7, Gordon's box 7c3bbb7):
// /v1/poll -> {vault_version, box_n, now, guard, guard_request[, deleted, every, closed]}. Pure – the same rules as
// performance's net/poll.py (Pace) and net/poll_ctl.py (_poll_act), PC = web:
//   Pace().next(active, rnd)  seconds to the next question: 60 s used in the last 30 min, 15 min idle, ± 10 s; after errors
//                             twice as long each time up to 15 min; the server's slow hint (every) or Retry-After holds
//                             at least that long – never „right away again“
//   wants(res, mine)          -> {sync, mail}: the vault fetch only when something changed there (version, deleted, the
//                             protection code or its request), never while writing is closed; the mailbox while
//                             parcels wait (box_n > 0 – it stays > 0 until they are acknowledged)
export const EVERY = 60;            // s
export const IDLE_EVERY = 15 * 60;  // s
export const JITTER = 10;           // s
export const MAX_BACKOFF = 15 * 60; // s
export const BURST = 20;            // s between questions for 5 min after an own friend action
export const BURST_FOR = 5 * 60;    // s

export class Pace {
  constructor() { this.fails = 0; this.holdUntil = 0; }
  ok(slow = 0, now = Date.now() / 1000) { this.fails = 0; this.holdUntil = slow ? now + slow : 0; }
  failed(retryAfter = 0, now = Date.now() / 1000) {
    this.fails += 1;
    if (retryAfter) this.holdUntil = Math.max(this.holdUntil, now + retryAfter);
  }
  // rnd in [-1, 1]
  next(active, rnd = 0, now = Date.now() / 1000) {
    let base = active ? EVERY : IDLE_EVERY;
    if (this.fails) base = Math.max(base, Math.min(MAX_BACKOFF, EVERY * 2 ** (this.fails - 1)));
    const wait = Math.max(base + JITTER * rnd, EVERY - JITTER);
    return Math.max(wait, this.holdUntil - now);
  }
}

// the poll's answer -> what to fetch; mine = {version: settings sync_ver, guard: settings sync_guard {set, request}, sync:
// the sync runs here (on + Full Orbit), mail: the mailbox is on}
export function wants(res, { version = 0, guard = null, sync = false, mail = false } = {}) {
  const r = res || {};
  const vault = sync && !r.closed && (Number(r.vault_version || 0) !== Number(version || 0) || !!r.deleted ||
    !!r.guard_request !== !!guard?.request || !!r.guard?.set !== !!guard?.set);
  return { sync: vault, mail: mail && Number(r.box_n || 0) > 0 };
}

export const seconds = v => { const n = Math.trunc(Number(v || 0)); return Number.isFinite(n) && n > 0 ? n : 0; };
