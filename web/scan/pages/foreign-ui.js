// „A foreign device with your ID“ (library desk-foreign 0372bcdb/2e39528d, legal 08.11., lead: PC = web 1:1) – the frame
// „Your ID“ at the very top of Your devices while this device's join request is pending (dev/add without an invitation
// and without a code went pending: another device holds the ID). While it applies the page shows ONLY this frame (and
// a missing access code line); a new ID or a done take-over brings the normal page back.
//   isForeign(jw)                     the page's settings sync_join_wait says so: waiting, not declined
//   frameHtml(st, {hasCode})          the frame; st = {step: "" | "ask-new" | "code" | "busy" | "err", guard, msg}
//   wireFrame(root, st, {redraw, take(code), newId(), onLost})   the keys; the code only in the one take(code) call
import { t, esc, addTexts } from "../i18n.js";
import { guardHtml, wireGuard } from "./guardfield.js";

const TEXTS = {
  fx_title: ["Your ID", "Deine ID"],
  fx_line: ["Another device is already signed in with your ID that you don't see here. If it's yours (e.g. an old phone or another browser), allow this device there.",
            "Für deine ID ist schon ein anderes Gerät angemeldet, das du hier nicht siehst. Ist es deins (z. B. ein altes Handy oder ein anderer Browser), lass dieses Gerät dort zu."],
  fx_nocode: ["If you don't recognise it, someone may have a copy of your backup file. Then create a new ID: your data here stays, but your friends have to add you again. Tell them to remove your old ID – the other device can keep using it.",
              "Kennst du es nicht, hat vielleicht jemand eine Kopie deiner Sicherungsdatei. Dann leg eine neue ID an: Deine Daten hier bleiben, deine Freunde müssen dich aber neu hinzufügen. Sag ihnen, dass sie deine alte ID entfernen sollen – das andere Gerät kann sie weiter nutzen."],
  // lead 09.11.: with the code this device is only signed in (nobody removed) – legal 09.11. final (library desk-guardadd)
  fx_line_code: ["Your ID is already used on other devices. If they're yours, sign this device in with your {key}.",
                 "Deine ID wird schon auf anderen Geräten genutzt. Sind es deine, melde dieses Gerät mit deinem {Key} an."],
  fx_code: ["With your {key} you sign this device in; your other devices stay. Then check the list of your devices: if you don't recognise one, remove it with ✕ – your ID, your friends and your online backup stay with you.",
            "Mit deinem {Key} meldest du dieses Gerät an; deine anderen Geräte bleiben. Schau danach in die Liste deiner Geräte: Kennst du eins nicht, entferne es mit ✕ – deine ID, deine Freunde und deine Online-Sicherung bleiben bei dir."],
  fx_or_new: ["Or create a new ID; then your friends have to add you again.", "Oder leg eine neue ID an; dann müssen dich deine Freunde neu hinzufügen."],
  fx_new: ["Create new ID", "Neue ID anlegen"],
  fx_take: ["Sign in with {key}", "Mit {Key} anmelden"],   // lead 08.12.: „Code“ everywhere (no PC twin needed)
  fx_new_ask: ["Really create a new ID?", "Wirklich eine neue ID anlegen?"],
  fx_yes: ["Yes", "Ja"],
  fx_back: ["Back", "Zurück"],
  fx_busy: ["Signing this device in …", "Dieses Gerät wird angemeldet …"],
  fx_err: ["That didn't work – try again later.", "Das hat nicht geklappt – versuch es später noch einmal."],
  // after signing in: above the device list, with [OK] (legal 09.11.)
  fx_done: ["This device is signed in. Check the list of your devices – if you don't recognise one, remove it with ✕.",
            "Dieses Gerät ist angemeldet. Schau in die Liste deiner Geräte – kennst du eins nicht, entferne es mit ✕."],
  fx_ok: ["OK", "OK"],
};
addTexts(TEXTS);

// waiting (a join request, the ID without a code) or – A2, box 8597915 – the ID has a code this device must type
export const isForeign = jw => !!(jw && !jw.declined && (jw.until || jw.need_code));

// text keys: „wide“ (padding 0 18px) like the rest of Your devices – the bare .key is for icons (lead 08.11.: x2)
const key = (label, act, cls = " wide") => `<button type="button" class="key${cls}" data-fx="${act}">${esc(label)}</button>`;

export function frameHtml(st, { hasCode = false } = {}) {
  // the head line: the code case has its own (legal 09.11.: there's nothing to „allow“ – this device needs the code)
  let h = `<section class="fx"><h2 class="dv-sec">${esc(t("fx_title"))}</h2><p class="why"><b>${esc(t(hasCode ? "fx_line_code" : "fx_line"))}</b></p>`;
  if (st.step === "busy") return h + `<p class="dv-busy">${esc(t("fx_busy"))}</p></section>`;
  if (st.step === "err") return h + `<p class="dv-err">${esc(st.msg || t("fx_err"))}</p>` + key(t("fx_back"), "back") + `</section>`;
  if (st.step === "ask-new") {
    return h + `<div class="dv-ask"><p>${esc(t("fx_new_ask"))}</p><div class="dv-two">${key(t("fx_yes"), "new-yes")}${key(t("fx_back"), "back")}</div></div></section>`;
  }
  if (hasCode) {
    h += `<p class="why">${esc(t("fx_code"))}</p>`;
    if (st.step === "code") return h + guardHtml(st.guard || {}, t("fx_take"), { lost: true }) + `</section>`;
    return h + key(t("fx_take"), "take") +
      `<div class="lrow dv-row"><span class="why">${esc(t("fx_or_new"))}</span>${key(t("fx_new"), "new", " small")}</div></section>`;
  }
  return h + `<p class="why">${esc(t("fx_nocode"))}</p>` + key(t("fx_new"), "new") + `</section>`;
}

export function wireFrame(root, st, { redraw, take, newId, onLost = null }) {
  const on = (act, fn) => root.querySelector(`[data-fx="${act}"]`)?.addEventListener("click", fn);
  on("take", () => { st.step = "code"; st.guard = {}; redraw(); });
  on("new", () => { st.step = "ask-new"; redraw(); });
  on("new-yes", () => newId());
  on("back", () => { st.step = ""; st.msg = ""; st.guard = null; redraw(); });
  if (st.step === "code") {
    wireGuard(root, st.guard || (st.guard = {}), {
      onGo: code => take(code),   // the field is empty already (wireGuard) – the code only in this call
      onCancel: () => { st.step = ""; st.guard = null; redraw(); },
      onLost,
    });
  }
}
