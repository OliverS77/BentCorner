// „Code verloren?“ – a new protection code requested (legal A4/A5 07.11.2026, lead T3; ports' logic/syncaccount.js
// prepareRequest / confirmRequest). The new code is shown once (like the code page), the last 5 typed to prove it was
// written down, only then it goes up – the key and its envelope; nothing before. It applies when nobody declines with
// the old code: the date comes ONLY from the server (test instance 10 minutes, live 14 days – lead: never reckoned
// here), shown with the time in local time. The other devices' big line + [Decline] is ports' (every page).
//     st: { code, typed, sent, err, done, until } (RAM only)
import { tr, esc, getLang } from "../i18n.js";
import { failLine } from "./rescue-ui.js";
import { enterGo } from "./codehold.js";

const T = {
  // legal A4, under the code field and at the backup's protection code
  lost: "Lost your {key}?", lostKey: "Request a new {key}", lostTakes: "– takes 14 days.",
  title: "New protection code",
  why: "This is your new {key} – write it down or keep it in a password manager; we can't send it to you. " +
    "It won't work for the next 14 days: during that time all your devices show the request, and it can be declined " +
    "with the old {key}.",   // legal 07.11. (account key: PC desk-feedback-124)
  field: "To confirm: the last 5 characters", copy: "Copy", back: "Back", send: "Request",
  sending: "Sending the request …",
  // legal A5, the requesting device (date + time from the server)
  mine: "Request made. If nobody declines with the old {key}, your new {key} applies on {date}.",
};
export const TEXTS = T;

const lib = () => Promise.all([import("../logic/syncaccount.js"), import("../logic/vaultnet.js")])
  .then(([A, V]) => ({ A, net: V.vaultClient() }));
// shown in groups of 5 with a wide gap (library 13.11.: an em space, no dashes) – copied with single spaces
const blocks = code => code ? String(code).split(/[\s-]+/).filter(Boolean).join(" ") : "…";
const last5 = code => code ? code.replace(/[\s-]/g, "").slice(-5).toUpperCase() : "";
const pad = n => String(n).padStart(2, "0");

// the server's until (seconds) -> "8.11., 14:05" / "8 Nov, 14:05" in local time (lead: with the time, the test waits 10 min.)
export function fmtWhen(sec, lang = getLang()) {
  const d = new Date(Number(sec) * 1000);
  if (!Number(sec) || Number.isNaN(d.getTime())) return "";
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (lang === "de") return `${d.getDate()}.${d.getMonth() + 1}., ${time}`;
  return `${d.getDate()} ${d.toLocaleString("en-GB", { month: "short" })}, ${time}`;
}

export const mineLine = until => tr(T.mine).replace("{date}", fmtWhen(until) || "…");

// „Koppeln neu“ (lead/legal 08.12.2026): no page reaches the 14-day way (/v1/guard/request) any more – a lost code is
// „New code“ in Settings › Account. The way stays here, switched off in this one place.
export const LOST_WAY = false;
// "Lost your code? [Request a new code] – takes 14 days." – under the A4 field and in the backup block
export const lostHtml = () => !LOST_WAY ? "" : `<p class="rs-note gr-lost">${esc(tr(T.lost))} ` +
  `<button type="button" class="pill sm" data-gr="lost">${esc(tr(T.lostKey))}</button> ${esc(tr(T.lostTakes))}</p>`;
export function wireLost(root, onLost) {
  root.querySelectorAll('[data-gr="lost"]').forEach(b => b.addEventListener("click", onLost));
}

// from another page (Your devices, an A4 field there): Settings → Data opens with the request page
let pending = false;
export const takePending = () => { const p = pending; pending = false; return p; };
export function askRequest(go) { if (!LOST_WAY) return go("#/settings/account"); pending = true; go("#/settings/data"); }

export function reqHtml(st) {
  if (st.done) return `<p class="rs-text"><b>${esc(mineLine(st.until))}</b></p>`;
  const ok = !!st.code && (st.typed || "").trim().toUpperCase() === last5(st.code) && !st.sent;
  return `<h3 class="sec">${esc(tr(T.title))}</h3>` +
    `<p class="rs-code" translate="no">${esc(blocks(st.code))}</p>` +
    `<div class="rs-keys"><button type="button" class="key" data-gr="copy"${st.code ? "" : " disabled"}>${esc(tr(T.copy))}</button></div>` +
    `<p class="rs-text">${esc(tr(T.why))}</p>` +
    `<label class="rs-field"><span>${esc(tr(T.field))}</span><input class="search" type="text" inputmode="text" autocomplete="off" ` +
    `autocapitalize="characters" spellcheck="false" maxlength="5" value="${esc(st.typed || "")}" placeholder="•••••"></label>` +
    (st.sent && !st.err ? `<p class="rs-note">${esc(tr(T.sending))}</p>` : "") +
    (st.err ? `<p class="rs-note rs-err">${esc(tr(st.err))}</p>` : "") +
    `<div class="rs-keys"><button type="button" class="key" data-gr="back"${st.sent ? " disabled" : ""}>${esc(tr(T.back))}</button>` +
    `<button type="button" class="key${ok ? " on" : ""}" data-gr="send"${ok ? "" : " disabled"}>${esc(tr(T.send))}</button></div>`;
}

export async function prepareReq(G, st) {
  if (st.code || st.done) return;
  const { A } = await lib();
  st.code = (await A.prepareRequest({ G })).code;
}

// onBack: the request page closes, nothing was sent (the new code is dropped); onDone(until): sent – the page closes,
// the settings around it show again with the requesting device's line (lead 07.11.: never an empty page)
export function wireReq(root, st, { G, redraw, onBack, onDone = null }) {
  const input = root.querySelector(".rs-field input");
  input?.addEventListener("paste", e => e.preventDefault());   // typing proves it was written down
  input?.addEventListener("drop", e => e.preventDefault());
  input?.addEventListener("input", () => {
    st.typed = input.value;
    const k = root.querySelector('[data-gr="send"]');
    if (k) { k.disabled = !(st.code && st.typed.trim().toUpperCase() === last5(st.code)) || !!st.sent; k.classList.toggle("on", !k.disabled); }
  });
  enterGo(input, () => root.querySelector('[data-gr="send"]'));   // A (lead 12.11.)
  const on = (k, fn) => root.querySelector(`[data-gr="${k}"]`)?.addEventListener("click", fn);
  on("copy", () => navigator.clipboard?.writeText(st.code).catch(() => {}));
  on("back", () => { for (const k of Object.keys(st)) delete st[k]; onBack(); });
  on("send", async () => {
    st.sent = true; st.err = ""; redraw();
    try {
      const { A, net } = await lib();
      const r = await A.confirmRequest({ G, net, last5: (st.typed || "").trim().toUpperCase() });
      st.sent = false;
      if (r) { for (const k of ["code", "typed"]) delete st[k]; st.done = true; st.until = r.until || 0; if (onDone) return onDone(st.until); }
    } catch (e) { st.sent = false; st.err = failLine(e); }   // the same code stays, nothing changed
    redraw();
  });
}

export const GUARDREQ_TEXTS = Object.values(T);
