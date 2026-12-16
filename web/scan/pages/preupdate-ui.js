// 0.9.15 d (Oliver 10.12.2026, PC = web: qsetpages.update_part + backupui.update_items): Settings › Data – the copy
// before the update, also without a crash: „Before the update“, „Copy from <when> · <old> → <new>“ [Go back]; the
// question in place (no pop-up), then the copy is checked, the state now saved (a 30-day copy) and the page loads anew.
// Nothing here when there is no copy. The rules: logic/preupdate.js.
import { t, esc, addTexts } from "../i18n.js";
import { day } from "./removed-ui.js";

addTexts({
  pu_head: ["Before the update", "Vor dem Update"],
  pu_copy: ["Copy from {when} · {old} → {new}", "Kopie vom {when} · {old} → {new}"],
  pu_back: ["Go back to before the update?", "Zurück zum Stand vor dem Update?"],
  pu_back_key: ["Go back", "Zurückholen"],
  pu_saved: ["Your current state is saved first. Bent°Corner restarts afterwards.",
             "Dein jetziger Stand wird vorher gesichert. Bent°Corner startet danach neu."],
  pu_damaged: ["The copy from before the update is damaged – nothing was changed.", "Die Kopie vor dem Update ist beschädigt – nichts wurde geändert."],
  pu_failed: ["The data couldn't be restored – your current state is back.", "Die Daten konnten nicht zurückgeholt werden – dein aktueller Stand ist wieder da."],
  pu_cancel: ["Cancel", "Abbrechen"],
});

const p2 = n => String(n).padStart(2, "0");
// the date as legal wants it in each language (removed-ui.day) and the time
export const when = ms => { const d = new Date(Number(ms)); return `${day(ms)} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
// a copy made over a version before this feature knows no „from“
export const lineOf = m => t("pu_copy", { when: when(m.made), old: m.from || "?", new: m.to });

// ui: {ask, busy, msg}
export async function html(ui) {
  const [P, S] = await Promise.all([import("../logic/preupdate.js"), import("../store.js")]);
  const m = await P.copyMeta(S);
  if (!m) return "";
  let h = `<h3 class="sec">${esc(t("pu_head"))}</h3><div class="pu-row"><p class="why">${esc(lineOf(m))}</p>`;
  if (ui.ask) {
    h += `<p class="pu-ask"><b>${esc(t("pu_back"))}</b> ${esc(t("pu_saved"))}</p><div class="st-two">` +
      `<button type="button" class="key on" data-pu="yes"${ui.busy ? " disabled" : ""}>${esc(t("pu_back_key"))}</button>` +
      `<button type="button" class="key" data-pu="cancel">${esc(t("pu_cancel"))}</button></div>`;
  } else {
    h += `<div class="st-two"><button type="button" class="key" data-pu="ask">${esc(t("pu_back_key"))}</button></div>`;
  }
  if (ui.msg) h += `<p class="dv-err">${esc(ui.msg)}</p>`;
  return h + `</div>`;
}

export function wire(el, ui, { redraw, reload = () => location.reload() }) {
  for (const b of el.querySelectorAll("[data-pu]")) b.addEventListener("click", async () => {
    const act = b.dataset.pu;
    ui.msg = "";
    if (act === "ask") { ui.ask = true; return redraw(); }
    if (act === "cancel") { ui.ask = false; return redraw(); }
    const [P, S] = await Promise.all([import("../logic/preupdate.js"), import("../store.js")]);
    ui.busy = true; redraw();
    try {
      await P.goBackNow(S);
      return reload();   // restarts with the state from before the update
    } catch (e) {
      console.warn("go back before the update:", e?.message || e);
      ui.msg = t(e?.name === "Damaged" ? "pu_damaged" : "pu_failed");
    }
    ui.busy = false; ui.ask = false;
    redraw();
  });
}
