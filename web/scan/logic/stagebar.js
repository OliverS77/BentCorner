// The scan page's status bar (Oliver 04.11.2026: "like on the PC"): what SCAN° is doing right now, as the desktop's
// status tile (qml ScanTiles "Status", ui/qscan.py) – a chain of the real steps, the reached ones lit, the current one
// with a running light, and the step's text under it. Texts are the desktop's (scanner/recognizer.py STAGES, de.py);
// the steps keep the web's real order (lines first, the fingerprint and the image match only when the lines don't
// settle it – recog/scanner.js), with the desktop's words. No invented steps: without a card there is no chain.
// Pure logic, no DOM: app.js draws it.

// the chain, in the web's order (desktop words: qml ScanTiles steps / stepsShort)
export const STEPS = ["Frame", "Print", "Fingerprint", "Image match", "Price"];
export const STEPS_SHORT = ["Frame", "Print", "Fingerpr.", "Match", "Price"];

// scanner code -> {step (-1 = no card / not working), text: [kind, key]} – kind "tr" = a desktop text (shared.js),
// "t" = a text the web scan page already has (i18n.js)
export const STAGES = {
  loading: { step: -1, text: ["tr", "Loading card data …"] },
  empty: { step: -1, text: ["tr", "Put a card in view"] },
  paused: { step: -1, text: ["tr", "Paused"] },
  ticket: { step: -1, text: ["tr", "Looking for a trade ticket …"] },   // the ticket mode (recognizer.py ticket_mode)
  found: { step: 0, text: ["tr", "Looking …"] },
  hold: { step: 0, text: ["t", "how_hold"] },
  reading: { step: 1, text: ["tr", "Reading the collector line …"] },
  print: { step: 1, text: ["tr", "Which print? – please choose"] },
  twins: { step: 1, text: ["tr", "Which print? – please choose"] },
  unsure: { step: 1, text: ["t", "how_unsure"] },
  fingerprint: { step: 2, text: ["tr", "Looking …"] },
  fpload: { step: 2, text: ["tr", "Loading a comparison image …"] },   // the fingerprint still loading, the card lies there
  comparing: { step: 3, text: ["tr", "Comparing card images …"] },
  counted: { step: 4, text: ["tr", "Counted – remove the card for the next one"] },
};

// a scan result (or an onStage call) -> its stage code; "looking" (not decided yet, two frames must agree) stays
// where the card had got to – the light keeps running there
export function codeOf(r, current) {
  if (r.status === "ok") return "counted";
  if (r.status === "ask") return STAGES[r.code] ? r.code : "unsure";
  if (r.status === "empty") return "empty";
  if (r.code === "looking" || r.code == null) return current && STAGES[current]?.step >= 0 ? current : "found";
  return STAGES[r.code] ? r.code : current || "empty";
}

// The name preview (Oliver 28.11.2026 over Gordon, to try how it feels; tempo plan 4, labs/scan-live/vier): while SCAN° is
// still checking a card whose NAME the lines already read, the status line says that name („<name> – checking …“)
// instead of the step's text. A display only: what counts and when is the scanner's business and stays as it is
// (a name alone still needs two readings, a name with several prints its collector line). A misread name may show
// for a moment and go again. To switch it off: NAME_PREVIEW = false – nothing else hangs on it.
export const NAME_PREVIEW = true;
// the stages that may show it: the card is being worked on, nothing is asked of the user („hold still“, a question,
// the stuck hint and „counted“ keep their own text)
const PREVIEW_AT = new Set(["found", "reading", "fingerprint", "fpload", "comparing"]);
// the name to show after scan result r (prev: the one shown so far): a round that read nothing (waiting, hold still)
// keeps it; a reading without a known name, a count, a question, an empty frame or a round given up clear it
export function previewOf(r, prev = "") {
  if (!NAME_PREVIEW || !r || r.status !== "none" || r.code === "counted" || r.gaveUp) return "";
  if (!r.read) return prev;
  return (r.read.name_as || "").split(" // ")[0];   // a card with two faces: the front's name (the line is one row wide)
}
// may the view v (Stager.view()) show a name?
export const previewAt = v => !!v && PREVIEW_AT.has(v.code) && !v.stuck;

// The desktop's calming (ui/qscan.py _stage_tick): a stage must last AFTER s before the bar shows it, and a shown one
// stays at least HOLD s – no flicker between frames. "Counted" and a question show at once (the user acts on them).
export const AFTER = 0.3, HOLD = 0.6;
// a card in the picture this long (s) without a count or a question: SCAN° can't read it – the step's text gives way
// to a hint to add it by the search (Magic web hotfix, lead 20.11.2026: a line on the page, no pop-up); the steps run on.
// 12 s, not 8 (lead 21.11.2026: on a phone one frame takes seconds – the hint came while SCAN° was still at work)
export const STUCK = 12;
const QUICK = new Set(["counted", "print", "twins", "unsure", "paused", "ticket"]);

export class Stager {
  constructor() {
    this.shown = ""; this.cand = ""; this.since = 0; this.at = -Infinity; this.reached = new Set();
    this.card = null;     // since when (s) the card lying there is being looked at – null: no card / settled
    this.stuck = false;   // shown: the hint instead of the step's text
  }

  // a new code at time now (s) -> true when the shown stage changed
  feed(code, now) {
    const st = STAGES[code];
    // the step shown is the one running now (lead 20.11.2026 – before, the bar only went forward per card and stayed
    // at Fingerprint while every frame read the lines again: it looked as if the fingerprint hung)
    if (st && (st.step < 0 || st.step === 4 || QUICK.has(code))) this.card = null;   // no card, counted, asked
    else if (st && this.card == null) this.card = now;
    if (st && st.step < 0) this.reached.clear();          // no card: the next one starts the chain afresh
    else if (st) this.reached.add(st.step);              // a step that really ran lights up (even if not shown)
    if (code !== this.cand) { this.cand = code; this.since = now; }
    if (code === this.shown) return false;
    if (QUICK.has(code) || !this.shown || (now - this.since >= AFTER && now - this.at >= HOLD)) {
      this.shown = code; this.at = now;
      return true;
    }
    return false;
  }

  // call now and then without a new code (a timer): a candidate that has waited long enough comes through
  tick(now) {
    const changed = this.cand ? this.feed(this.cand, now) : false;
    const stuck = this.card != null && now - this.card >= STUCK;
    if (stuck === this.stuck) return changed;
    this.stuck = stuck;
    return true;
  }

  // the scanner found a card at the start of a frame: only news when there was none – it doesn't cut into a stage of
  // the card lying there (every frame says "found" first, a held-back "hold still" would never calm through)
  found(now) { return STAGES[this.cand]?.step >= 0 ? false : this.feed("found", now); }

  // what to draw: {code, step, text, steps: ["done" | "now" | "skip" | "off"] × 5}
  view() {
    const st = STAGES[this.shown] || STAGES.empty;
    const steps = STEPS.map((_, i) => i === st.step ? (st.step === 4 ? "done" : "now")
                                      : i < st.step ? (this.reached.has(i) ? "done" : "skip") : "off");
    const stuck = this.stuck && this.card != null && st.step >= 0 && st.step < 4;
    return { code: this.shown, step: st.step, text: stuck ? ["t", "scan_stuck"] : st.text, steps, stuck };
  }
}
