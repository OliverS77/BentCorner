// Sync W2: when the app talks to the vault (SYNC-PLAN §3 "Takt", SERVER-REGELN §6 – like the mailbox). Pure: the clock and
// the timer come in from outside, the page tells it what happens (open, own change, visible/hidden, a touch, the button,
// the server's answer); it calls run() – the actual exchange (logic/sync.js) – never two at once.
//
//   open            right away
//   own change      20 s after the last one (several changes: one exchange)
//   visible         otherwise at most every 3 min
//   idle 30 min     (no touch) every 15 min
//   hidden          never (the browser may freeze the page anyway); visible again -> due at once if it's time
//   "now" button    right away (also while a slower step is waiting)
//   server "every"  (emergency switch vault-langsam) seconds: no exchange earlier than that, buttons included
//   errors          "busy"/"closed"/"net": the next try after the normal step, never a loop
//   quiet           (logic/pollrun.js answers, lead 07.11. „einfacher“) no own steps any more: only open, own change, the
//                   kicks – the minute question decides when the vault or the mailbox is fetched
export const AFTER_CHANGE = 20_000;
export const VISIBLE = 3 * 60_000;
export const IDLE_AFTER = 30 * 60_000;
export const IDLE = 15 * 60_000;

export class Takt {
  constructor(run, { now = () => Date.now(), setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = id => clearTimeout(id) } = {}) {
    Object.assign(this, { run, now, setTimer, clearTimer });
    this.visible = true;
    this.lastTouch = now();
    this.last = -Infinity;      // the end of the last exchange
    this.changeAt = null;       // an own change waiting to be sent
    this.minGap = 0;            // the server's "every" (ms)
    this.busy = false;
    this.timer = null;
    this.stopped = true;
  }

  start() { this.stopped = false; this.kick(); }                   // the app opened (sync on)
  stop() { this.stopped = true; this.clear(); }
  changed() { this.changeAt = this.now(); this.touch(); this.plan(); }
  touch() { this.lastTouch = this.now(); }
  show(visible) { this.visible = !!visible; if (visible) this.touch(); this.plan(); }
  kick() { this.forced = true; this.plan(); }                     // open / the "now" button
  // the exchange's answer: {every} seconds from the server
  told({ every } = {}) { this.minGap = every ? every * 1000 : 0; }
  quiet(on) { this.isQuiet = !!on; this.plan(); }
  // the page goes hidden (lead 07.11.: on leaving/closing): own unsent changes out at once, as far as the browser lets
  // the page run – never a question about it, the rest goes at the next opening
  hiding() {
    if (this.stopped || this.busy || this.changeAt === null) return null;
    this.visible = true;
    this.forced = true;
    const done = this.fire();
    this.visible = false;
    return done;
  }

  // when the next exchange is due (ms since epoch), null = not now
  due() {
    if (this.stopped || !this.visible) return null;
    const earliest = this.last + this.minGap;
    let at;
    if (this.forced) at = this.now();
    else {
      const step = this.now() - this.lastTouch >= IDLE_AFTER ? IDLE : VISIBLE;
      at = this.isQuiet ? Infinity : this.last + step;
      if (this.changeAt !== null) at = Math.min(at, this.changeAt + AFTER_CHANGE);
      if (at === Infinity) return null;
    }
    return Math.max(at, earliest);
  }

  clear() { if (this.timer !== null) { this.clearTimer(this.timer); this.timer = null; } }
  plan() {
    this.clear();
    if (this.busy) return;   // fire() plans again when the exchange is done
    const at = this.due();
    if (at === null) return;
    this.timer = this.setTimer(() => { this.timer = null; this.fire(); }, Math.max(0, at - this.now()));
  }

  async fire() {
    if (this.busy || this.stopped || !this.visible) return;
    const at = this.due();
    if (at === null || at > this.now()) return this.plan();
    this.busy = true;
    this.forced = false;
    const sentChange = this.changeAt;
    try {
      const answer = await this.run();
      if (answer) this.told(answer);
      if (this.changeAt === sentChange) this.changeAt = null;   // a change during the exchange stays due
    } catch (e) {
      if (e?.body?.every) this.told(e.body);
      if (this.changeAt === sentChange) this.changeAt = null;   // the ops stay in sync_ops: the next step sends them
    } finally {
      this.last = this.now();
      this.busy = false;
      this.plan();
    }
  }
}
