// D (Oliver/lead/legal 12.11.2026): Settings → Data – the copies made before this device's data went (signed out or
// removed from the group; store.makeRemovedCopy). One block per copy while it lasts (30 days, then it deletes itself):
// what is in it and until when, [Bring back] [Delete]. Delete asks once in place (it can't be undone); bringing back sets
// what is here now aside first (Your devices → Set aside), so nothing is lost either way.
import { t, esc, addTexts, getLang } from "../i18n.js";

addTexts({
  rmc_title: ["Data from before the removal", "Daten vor dem Entfernen"],
  rmc_line: ["Deleted on {date}: {what}. The backup stays only here on this device until {until}, then it deletes itself.",
             "Gelöscht am {date}: {what}. Die Sicherung bleibt nur hier auf diesem Gerät bis {until}, dann löscht sie sich selbst."],
  // made before cards missing from a trade were added (pages/tradefixnote.js) – nothing was deleted there
  rmc_title_repair: ["Before cards were added from a trade", "Vor dem Nachtragen aus einem Tausch"],
  rmc_repair: ["As of {date}: {what}. The backup stays only here on this device until {until}, then it deletes itself.",
               "Stand vom {date}: {what}. Die Sicherung bleibt nur hier auf diesem Gerät bis {until}, dann löscht sie sich selbst."],
  rmc_nothing: ["nothing but settings", "nur Einstellungen"],
  rmc_back: ["Bring back", "Zurückholen"],
  rmc_drop: ["Delete", "Löschen"],
  rmc_drop_ask: ["Delete this backup? This can't be undone.", "Diese Sicherung löschen? Das lässt sich nicht rückgängig machen."],
  rmc_cancel: ["Cancel", "Abbrechen"],
  rmc_done: ["Brought back. What was here before is under Your devices → Set aside.",
             "Zurückgeholt. Was vorher hier war, liegt unter Deine Geräte → Beiseitegelegt."],
  // 0.9.15 d: the state set aside by „Go back to before the update“ (PC: backupui.UNDO_ASK – the same words)
  rmc_update: ["Bring back the state from before you went back to before the update? Your current state is saved first. Bent°Corner restarts afterwards.",
               "Den Stand zurückholen, den du vor dem Zurückholen hattest? Dein jetziger Stand wird vorher gesichert. Bent°Corner startet danach neu."],
  rmc_err: ["That didn't work – nothing changed. Try again.", "Das hat nicht geklappt – nichts wurde geändert. Versuch es noch einmal."],
});

const p2 = n => String(n).padStart(2, "0");
// legal 10.12. (via lead, PC pictures): English dates as „9 Jan 2027“, German „09.01.2027“
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const day = ms => { const d = new Date(Number(ms));
  return getLang() === "de" ? `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.${d.getFullYear()}` : `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; };

// ui: {ask: id asked to delete, busy, msg, err}. kind: "update" – only the state set aside by „Go back to before the
// update“ (shown under „Before the update“, no heading of its own); else all the others under „Data from before the removal“
export async function html(ui, { kind = null } = {}) {
  const S = await import("../store.js");
  const list = (await S.removedCopies().catch(() => [])).filter(c => kind === "update" ? c.kind === "update" : c.kind !== "update");
  if (!list.length) return ui.msg ? `<p class="why rmc-done">${esc(ui.msg)}</p>` : "";
  const { whatText } = await import("./devices.js");
  if (kind !== "update") list.sort((a, b) => (a.kind === "repair") - (b.kind === "repair"));   // stable: the newest first in each part
  const titleOf = c => (c.kind === "repair" ? "rmc_title_repair" : "rmc_title");
  let part = titleOf(list[0]);
  let h = kind === "update" ? "" : `<h3 class="sec">${esc(t(part))}</h3>`;
  for (const c of list) {
    if (kind !== "update" && titleOf(c) !== part) h += `<h3 class="sec">${esc(t(part = titleOf(c)))}</h3>`;
    const what = whatText(c.summary || {}) || t("rmc_nothing");
    const line = c.kind === "update" ? t("rmc_update") : t(c.kind === "repair" ? "rmc_repair" : "rmc_line", { date: day(c.at), what, until: day(c.until) });
    h += `<div class="rmc-row" data-id="${esc(c.id)}" data-kind="${esc(c.kind)}"><p class="why">${esc(line)}</p>`;
    if (ui.ask === c.id) {
      h += `<p class="rmc-ask"><b>${esc(t("rmc_drop_ask"))}</b></p><div class="st-two">` +
        `<button type="button" class="key danger" data-rmc="drop-yes" data-id="${esc(c.id)}"${ui.busy ? " disabled" : ""}>${esc(t("rmc_drop"))}</button>` +
        `<button type="button" class="key" data-rmc="cancel">${esc(t("rmc_cancel"))}</button></div>`;
    } else {
      h += `<div class="st-two"><button type="button" class="key" data-rmc="back" data-id="${esc(c.id)}"${ui.busy ? " disabled" : ""}>${esc(t("rmc_back"))}</button>` +
        `<button type="button" class="key" data-rmc="drop" data-id="${esc(c.id)}"${ui.busy ? " disabled" : ""}>${esc(t("rmc_drop"))}</button></div>`;
    }
    h += `</div>`;
  }
  if (ui.msg) h += `<p class="why rmc-done">${esc(ui.msg)}</p>`;
  if (ui.err) h += `<p class="dv-err">${esc(ui.err)}</p>`;
  return h;
}

export function wire(el, ui, { redraw }) {
  for (const b of el.querySelectorAll("[data-rmc]")) b.addEventListener("click", async () => {
    const act = b.dataset.rmc, id = b.dataset.id || null;
    ui.msg = ""; ui.err = "";
    if (act === "drop") { ui.ask = id; return redraw(); }
    if (act === "cancel") { ui.ask = null; return redraw(); }
    const S = await import("../store.js");
    ui.busy = true; redraw();
    try {
      if (act === "drop-yes") { await S.dropRemovedCopy(id); ui.ask = null; }
      if (act === "back") {
        await S.takeBackRemoved(id);
        if (b.closest(".rmc-row")?.dataset.kind === "update") return location.reload();   // its text says: restarts afterwards (PC)
        ui.msg = t("rmc_done");
      }
    } catch (e) { console.warn("removed copy:", e?.message || e); ui.err = t("rmc_err"); }
    ui.busy = false;
    redraw();
  });
}
