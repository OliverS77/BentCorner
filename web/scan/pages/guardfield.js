// The protection code asked for an action (legal A4, 07.11.): „You need your code for this.“ + the field –
// for „Online-Sicherung löschen“, the device switch's „delete“, later Remove device / New code. ports' logic answers
// need_code (none given / set on another device), code_wrong, code_wait (+ retryAfter seconds); nothing was changed then
// and none of it is an error line (performance/lead).
// The code never stays persistent (ports, T3; lead 11.11. U2): no value attribute, no data-, no <form> (no password
// saving), nothing in storage/logs/URL. While it is checked and after a wrong one it stays in the field (pages/codehold.js,
// memory only) so a typo is fixed; it goes on success, cancel, leaving the page and after 2 minutes without typing.
//     st: { need: "need" | "wrong" | "wait", wait: seconds, busy }
import { tr, esc } from "../i18n.js";
import { lostHtml, wireLost } from "./guardreq.js";
import { hold, clearHeld, sent } from "./codehold.js";

const T = {
  need: "You need your {key} for this.",
  wrong: "That {key} isn't right.",
  field: "{Key}",   // D: the account key – the word from i18n/account.js KEY (PC = web)
  wait: "Too many wrong tries – try again in {n} min.",
  waitSec: "Too many wrong tries – try again in {n} sec.",   // the pause grows from 1 s (legal 07.11.)
  go: "Continue", cancel: "Cancel",
};

// the logic's answer -> this page's state, or null when it was something else (no connection …)
export function guardState(e) {
  const k = e?.kind;
  if (k === "need_code" || k === "need_old") return { need: "need" };
  if (k === "code_wrong" || k === "old_wrong") return { need: "wrong" };
  if (k === "code_wait") return { need: "wait", wait: Number(e.retryAfter) || 1 };
  return null;
}

// everything that isn't a protection-code answer: "net" only for a real network error (no answer, vaultnet status 0),
// "busy" for too many tries (429 without the code), "weak" / "nomatch" for the code itself, else "other" (lead 07.11.)
export function failKind(e) {
  const k = e?.kind || e?.reason;
  if (k === "net" || (e?.status === 0 && !k)) return "net";
  if (k === "busy" || k === "weak" || k === "nomatch") return k;
  return "other";
}

// lost: the "Lost your code? [Request a new code]" line under it (legal A4) – the page wires onLost
// the wait line for {kind: "code_wait", retryAfter} (also restore's {reason: "code_wait"})
export function waitLine(secs) {
  secs = Math.max(1, Math.round(Number(secs) || 1));
  return secs < 60 ? tr(T.waitSec).replace("{n}", secs) : tr(T.wait).replace("{n}", Math.ceil(secs / 60));
}
// need: false leaves out „You need your code for this.“ (the joining step has its own bold line – lead 09.11.)
export function guardHtml(st, go = T.go, { lost = false, need = true } = {}) {   // go: the key names the action (e.g. „Delete“)
  const secs = Math.max(1, Math.round(st.wait || 1));   // seconds under a minute, else whole minutes rounded up
  const waitLine = secs < 60 ? tr(T.waitSec).replace("{n}", secs) : tr(T.wait).replace("{n}", Math.ceil(secs / 60));
  return `<div class="gf">` +
    (need ? `<p class="rs-text">${esc(tr(T.need))}</p>` : "") +
    `<label class="rs-field"><span>${esc(tr(T.field))}</span>` +
    `<input class="search gf-code" type="password" autocomplete="off" autocapitalize="characters" spellcheck="false"${st.busy ? " disabled" : ""}></label>` +
    (st.need === "wrong" ? `<p class="rs-note rs-err">${esc(tr(T.wrong))}</p>` : "") +
    (st.need === "wait" ? `<p class="rs-note">${esc(waitLine)}</p>` : "") +
    `<div class="rs-keys"><button type="button" class="key" data-gf="cancel"${st.busy ? " disabled" : ""}>${esc(tr(T.cancel))}</button>` +
    `<button type="button" class="key" data-gf="go" disabled>${esc(tr(go))}</button></div>` +
    (lost ? lostHtml() : "") + `</div>`;
}

// onGo(code) runs the action once with the code; the field is cleared before that
export function wireGuard(root, st, { onGo, onCancel, onLost = null }) {
  const box = root.querySelector(".gf");
  if (!box) return;
  const input = box.querySelector(".gf-code"), go = box.querySelector('[data-gf="go"]');
  const ready = () => {
    const ok = !!input?.value.trim() && !st.busy;
    go.disabled = !ok;
    go.classList.toggle("on", ok);   // bright only when it can go (lead 07.11.)
  };
  // one held code per place the field stands in (the step's frame), U2
  const key = "gf:" + ((root.className || root.id || "page") + "").split(/\s+/)[0];
  input?.addEventListener("input", ready);
  const send = () => {
    if (!input || !input.value.trim() || st.busy) return;
    sent(key, onGo(input.value));   // the field keeps it while checked / after a wrong one (U2); the page's redraw shows it again
  };
  go?.addEventListener("click", send);
  input?.addEventListener("keydown", e => { if (e.key === "Enter") send(); });
  const drop = () => { clearHeld(key); if (input) input.value = ""; };
  box.querySelector('[data-gf="cancel"]')?.addEventListener("click", () => { drop(); onCancel(); });
  if (onLost) wireLost(box, () => { drop(); onLost(); });
  hold(input, key);   // the code again after a redraw, [Show]/[Hide], the focus
  if (input) ready();
}

export const GUARD_TEXTS = Object.values(T);
