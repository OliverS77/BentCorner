// Coupling when BOTH devices already have data (lead 07.11.2026, legal's wording 1:1 – docs/KOPPEL-TEXTE.md), like the
// desktop's ui/joinui.py. ports' pages/devices.js calls it where the old replace lines were, after the code is read and
// the vault only READ (nothing sent before the choice):
//   choiceHtml({other, here, there})   other "pc" | "phone"; here/there counts {decks, lists, wishes, binders, friends, cards}
//   wireChoice(root, {pick(kind), cancel()})   kind "merge" | "theirs" (keep the other device's state) | "mine"
//   setChoiceState(root, "busy" | "error" | "again" | "", text?)
// Rules: three keys that look the same, none chosen beforehand, none on Enter (type="button", no form, no autofocus),
// a Cancel of its own, no window. Only where the sync is built in (the caller is the #/devices page, SYNC only).
import { tr, t, esc } from "../i18n.js";

const ONE = [["decks", "deck"], ["lists", "list"], ["wishes", "wish"], ["binders", "binder"], ["friends", "friend"]];

// "3 decks, 2 lists and 412 cards" – only what isn't 0 (the dv_ texts are ports', the cards line the desktop's)
export function whatText(s) {
  const parts = ONE.filter(([k]) => s?.[k]).map(([k, one]) => (s[k] === 1 ? t("dv_" + one) : t("dv_" + k, { n: s[k] })));
  if (s?.cards) parts.push(s.cards === 1 ? tr("1 card") : tr("{n} cards", { n: s.cards }));
  if (!parts.length) return tr("nothing that syncs");
  return parts.length < 2 ? parts[0] : parts.slice(0, -1).join(", ") + t("dv_and") + parts[parts.length - 1];
}

// German needs the article („Das Handy“ / „Der PC“) – whole sentences per device, as on the desktop
export function words(other) {
  if (other === "pc") return [tr("Keep the PC's state"),
    tr("This device takes over the state of the PC. What is here now is set aside on this device – you can restore or delete it."),
    tr("The PC takes over the state of this device. What is there now is set aside there – you can restore or delete it there.")];
  if (other === "phone") return [tr("Keep the phone's state"),
    tr("This device takes over the state of the phone. What is here now is set aside on this device – you can restore or delete it."),
    tr("The phone takes over the state of this device. What is there now is set aside there – you can restore or delete it there.")];
  return [tr("Keep the other device's state"),
    tr("This device takes over the state of the other device. What is here now is set aside on this device – you can restore or delete it."),
    tr("The other device takes over the state of this device. What is there now is set aside there – you can restore or delete it there.")];
}

export function choiceHtml({ other, here, there } = {}) {
  const [keepThere, lineThere, lineMine] = words(other);
  const opt = (kind, label, line) =>
    `<div class="jc-opt"><button type="button" class="key jc-key" data-jc="${kind}">${esc(label)}</button><p class="rs-note">${esc(line)}</p></div>`;
  return `<section class="jc" aria-live="polite">` +
    `<h2 class="dv-sec">${esc(tr("Both devices have data"))}</h2>` +
    `<p class="rs-text">${esc(tr("Both devices already have data. Want to keep only part of it? Cancel pairing, delete the entries you don't want on that device, then pair again."))}</p>` +
    `<p class="jc-count">${esc(tr("On this device: {what}", { what: whatText(here) }))}</p>` +
    `<p class="jc-count">${esc(tr("On the other device: {what}", { what: whatText(there) }))}</p>` +
    `<p class="jc-state" hidden></p>` +
    opt("merge", tr("Merge"), tr("Logs, decks, lists, binders, alerts, trade offers and friends from both devices are merged. Afterwards both have the same state.")) +
    opt("theirs", keepThere, lineThere) +
    opt("mine", tr("Keep this device's state"), lineMine) +
    `<p class="rs-note">${esc(tr("Anything set aside stays on that device only and doesn't go to our server."))}</p>` +
    `<div class="rs-keys"><button type="button" class="key" data-jc="cancel">${esc(tr("Cancel"))}</button></div>` +
    `</section>`;
}

export function wireChoice(root, { pick, cancel } = {}) {
  for (const b of root.querySelectorAll("[data-jc]")) {
    b.addEventListener("click", () => {
      if (b.disabled) return;
      if (b.dataset.jc === "cancel") cancel?.();
      else pick?.(b.dataset.jc);
    });
  }
}

export function setChoiceState(root, state, text = "") {
  const busy = state === "busy";
  for (const b of root.querySelectorAll("[data-jc]")) b.disabled = busy;
  const line = root.querySelector(".jc-state");
  if (!line) return;
  const s = busy ? tr("Coupling … (a few seconds)")
    : state === "error" ? (text || tr("Coupling didn't work – try again."))
    : state === "again" ? tr("Another device chose first – please choose again.") : "";
  line.textContent = s;
  line.hidden = !s;
}
