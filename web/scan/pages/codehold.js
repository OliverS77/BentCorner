// U2 (lead/Oliver 11.11.2026): a typed protection code stays in its field while it is checked and after a wrong one – a
// typo is fixed, not typed again. Never persistent: only in this module's memory (never storage, logs, the URL or an
// attribute – the field's value property only), cleared on success (the field leaves the page), on cancel
// (clearHeld), on leaving the page (hashchange) and after 2 minutes without typing. Next to the field [Show]/[Hide];
// the focus stays in the field across redraws.
// 23.11.2026 (lead/Gordon): after a WRONG code the page may draw twice (a settings write redraws the whole page, the
// field is away for a moment) – the look after the answer then waits like any other absence (GONE_MS) instead of
// forgetting at once, so a wrong code lives up to 1.5 s longer than before. Success: forgotten at once, as before.
// A tab going to the background (timers are slowed there) or a page being left never waits: forgotten right then.
//   hold(input, key)   restore + track this field (key: one per field kind, e.g. "gf:dl-jcode")
//   sent(key, p)       the code went to its check (kept while p runs; forgotten if no field is drawn again after it)
//   clearHeld(key?)    forget one (or all)
import { tr, esc } from "../i18n.js";

export const IDLE_MS = 2 * 60 * 1000;
export const GONE_MS = 1500;   // a redraw puts a new field in at once; longer away = the step is over
const held = new Map();        // key -> {v, at, shown, el, goneSince, pending, settled, back}
const away = h => !h.el?.isConnected || h.el.offsetParent === null;   // removed, or its page isn't shown
const hidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";
let timer = null, wired = false;

export function clearHeld(key = null) {
  if (key === null) held.clear(); else held.delete(key);
  if (!held.size && timer) { clearInterval(timer); timer = null; }
}

// one look every second (also called by tests with their own clock)
export function sweep(now = Date.now()) {
  for (const [k, h] of held) {
    const gone = !h.pending && away(h);
    if (gone) h.goneSince ||= now; else h.goneSince = 0;
    if (now - h.at > IDLE_MS || (h.goneSince && now - h.goneSince > GONE_MS)) {
      if (h.el?.isConnected) h.el.value = "";
      held.delete(k);
    }
  }
  if (!held.size && timer) { clearInterval(timer); timer = null; }
}

// the code went to its check (p: the page's action, a promise or not): while it runs the field may be away (a „busy“
// line); afterwards a field drawn again (wrong code, wait) keeps it – none = done: forgotten at once
export function sent(key, p) {
  const h = held.get(key);
  if (!h) return;
  h.pending = true; h.settled = false; h.back = false;
  Promise.resolve(p).catch(() => {}).finally(() => {
    const y = held.get(key);
    if (y) y.settled = true;   // the answer is there: a field drawn again (hold) means not done – wrong code or a pause
    setTimeout(() => {
      const x = held.get(key);
      if (!x) return;
      const back = !!x.back;
      x.pending = false; x.settled = false; x.back = false;
      if (!away(x)) return;
      // away at this look: never drawn again since the answer = done -> forgotten at once. Drawn again and away just
      // now (the page is redrawing) -> the usual wait (sweep, GONE_MS) – but not in the background, where timers are slow
      if (!back || hidden()) return clearHeld(key);
      x.goneSince ||= Date.now();
      if (!timer && typeof setInterval === "function") timer = setInterval(() => sweep(), 1000);
    }, 400);   // the page's redraw after the answer first
  });
}

// the tab goes to the background (timers are slowed there – a wait could last minutes): every code whose field is away
// and not being checked goes at once; all = the page is left (pagehide, also into the back/forward cache): every code
// goes, out of its field too
export function dropAway(all = false) {
  for (const [k, h] of held) {
    if (!all && (h.pending || !away(h))) continue;
    if (h.el?.isConnected) h.el.value = "";
    held.delete(k);
  }
  if (!held.size && timer) { clearInterval(timer); timer = null; }
}

// a code going back into its field drawn next (the old code turned out wrong one step later)
export function put(key, v) {
  if (!v) return;
  held.set(key, { v, at: Date.now(), el: null, goneSince: 0, shown: !!held.get(key)?.shown });
  if (!timer && typeof setInterval === "function") timer = setInterval(() => sweep(), 1000);
}

export function showKey(shown) {
  return `<button type="button" class="key small cf-eye" data-cf="eye" aria-pressed="${shown ? "true" : "false"}">${esc(tr(shown ? "Hide" : "Show"))}</button>`;
}

export function hold(input, key) {
  if (!input) return null;
  if (!wired && typeof addEventListener === "function") {   // leaving the page: every code goes
    wired = true;
    addEventListener("hashchange", () => clearHeld());
    addEventListener("pagehide", () => dropAway(true));
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => { if (hidden()) dropAway(); });
  }
  const h = held.get(key);
  if (h) { if (!input.value) input.value = h.v; h.el = input; h.goneSince = 0;
    // drawn again for typing after it went to its check (a „busy“ field is disabled): the step isn't over
    if (h.settled || (h.pending && !input.disabled)) h.back = true; }
  let shown = !!h?.shown;
  const keep = () => {
    const o = held.get(key);   // typed on while it is checked: the check's marks stay
    held.set(key, { v: input.value, at: Date.now(), el: input, goneSince: 0, shown, pending: !!o?.pending, settled: !!o?.settled, back: !!o?.back });   // empty too: it keeps [Show]
    if (!timer && typeof setInterval === "function") timer = setInterval(() => sweep(), 1000);
  };
  // [Show]/[Hide] right after the field (once per drawn field)
  if (!input.nextElementSibling?.matches?.(".cf-eye")) input.insertAdjacentHTML("afterend", showKey(shown));
  const eye = input.nextElementSibling;
  input.type = shown ? "text" : "password";
  eye?.addEventListener("click", () => {
    shown = !shown;
    keep();
    input.type = shown ? "text" : "password";
    eye.textContent = tr(shown ? "Hide" : "Show");
    eye.setAttribute("aria-pressed", shown ? "true" : "false");
    input.focus();
  });
  input.addEventListener("input", keep);
  if (h?.v && !timer && typeof setInterval === "function") timer = setInterval(() => sweep(), 1000);
  if (!input.disabled) {
    input.focus();
    try { input.setSelectionRange(input.value.length, input.value.length); } catch (e) { /* not every type */ }
  }
  return h;
}

// A (lead 12.11.): Enter in a field of the backup / devices / sync steps does what that step's main key does – the key
// as it stands right now (found at the press: redraws replace it), never when it is disabled; a key that deletes is
// never passed here. next: an earlier row of the same step (two rows: Enter in the first goes to the second while empty)
export function enterGo(input, findKey, next = null) {
  input?.addEventListener("keydown", e => {
    if (e.key !== "Enter" || e.isComposing) return;
    e.preventDefault();
    if (next && !next.value) { next.focus(); return; }
    const k = typeof findKey === "function" ? findKey() : findKey;
    if (k && !k.disabled) k.click();
  });
}
