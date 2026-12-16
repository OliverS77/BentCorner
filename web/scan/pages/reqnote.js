// legal A5 (07.11.2026, without a device name – lead): another of your devices asked for a new protection code. Big,
// framed, at the top of Your devices (with [Decline (with code)] and the A4 field right there) and of
// Settings → Online backup (its key leads to Your devices); with the dot at the profile button (profilemenu.js) that is
// „shown on all devices“ (lead 07.11.). The asking device: its own line (guardreq.mineLine). Date + time ONLY from the
// server (guardreq.fmtWhen – the test instance waits 10 minutes, live 14 days; never reckoned here).
//     st: { guard, err } (RAM only; the typed code lives only in the one call – guardfield.js)
import { t, esc, addTexts } from "../i18n.js";
import TEXTS from "../i18n/devices.js";
import { fmtWhen, mineLine } from "./guardreq.js";
import { guardHtml, guardState, wireGuard, failKind } from "./guardfield.js";

addTexts(TEXTS);   // Settings shows it too – the page texts of Your devices may not be loaded there

// the running request: {until, mine} (mine = this device asked – settings sync_guard_mine) or null
export async function requestOf(G) {
  const r = (await G.get("settings", "sync_guard").catch(() => null))?.v?.request;
  if (!r?.until) return null;
  const mine = (await G.get("settings", "sync_guard_mine").catch(() => null))?.v;
  return { until: Number(r.until), mine: Number(mine?.until) === Number(r.until) };
}

export const errKey = e => (e?.kind === "unknown_device" ? "dv_rm_unknown" : e?.kind === "sync_busy" ? "dv_rm_busy_sync"
  : { net: "dv_err_net", busy: "dv_err_busy" }[failKind(e)] || "dv_rm_other");

// here: the page with the field (Your devices); elsewhere the key only leads there and the own line is the page's
export async function noteHtml(G, st = {}, { here = true } = {}) {
  const r = await requestOf(G);
  if (!r) return "";
  if (r.mine) return here ? `<div class="dv-req"><p>${esc(mineLine(r.until))}</p></div>` : "";
  return `<div class="dv-req"><p>${esc(t("dv_req_other", { when: fmtWhen(r.until) }))}</p>` +
    (here && st.guard ? guardHtml(st.guard, t("dv_req_decline"))
      : `<button type="button" class="key wide" data-rq="decline">${esc(t("dv_req_decline"))}</button>`) +
    (st.err ? `<p class="dv-err">${esc(st.err)}</p>` : "") + `</div>`;
}

// go: elsewhere -> to Your devices; onOpen: the page closes its other code fields (one A4 field at a time)
export function wireNote(root, st, { G, redraw, go = null, onOpen = null }) {
  const box = root.querySelector(".dv-req");
  if (!box) return;
  box.querySelector('[data-rq="decline"]')?.addEventListener("click", () => {
    if (go) return go("#/devices");
    onOpen?.();
    st.guard = { need: "need" }; st.err = "";
    redraw();
  });
  if (st.guard) wireGuard(box, st.guard, { onGo: code => decline(G, st, code, redraw), onCancel: () => { st.guard = null; redraw(); } });
}

async function decline(G, st, code, redraw) {
  const [A, { vaultClient }] = await Promise.all([import("../logic/syncaccount.js"), import("../logic/vaultnet.js")]);
  st.guard = { ...st.guard, busy: true };
  redraw();
  try {
    await A.declineRequest({ G, net: vaultClient(), code });
  } catch (e) {
    const g = guardState(e);   // need / wrong / wait: the field again
    st.guard = g; st.err = g ? "" : t(errKey(e));
    return redraw();
  }
  st.guard = null; st.err = "";
  dispatchEvent(new Event("bc-guard"));   // the dot at the profile button goes at once
  redraw();
}
