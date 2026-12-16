// „Deine Geräte“ einfach (PLAN-EINFACH B, lead/Oliver 07.11.) – PC = web: library's ui/qsync.py (list_items, _add_items)
// and ui/joinui.py (compare_table, choice_items), qtquick 7cebb1b1 / a6c697b4 / dc27bd8c; texts 1:1, legal 07.11. approved
// (texts 1–12; web: „on this device“ in the sign-out question). pages/devices.js draws and wires them:
//   listHtml(devs, ui)          one row per device: „<b>name</b> – this device“ / „– added on <date>“, platform · version
//                               in grey, [Rename] (a field in the row: [Save] [Cancel], empty = „Device N“); the own row
//                               [Sign out this device] while it syncs; alone: „No other devices“
//   compareHtml({me, other, kind, here, there, pick, busy, again})   both devices have data: the table (device names as
//                               heads, one row per kind, „–“ for none), [Merge] [Keep <other>] [Keep <me>] [Cancel]; after a
//                               choice its name in bold + what it does + the set-aside line + „Do it this way? [Yes] [Back]“
import { t, esc, addTexts, getLang } from "../i18n.js";
import * as NK from "../logic/nicknames.js";
import { words, whatText } from "./joinchoice-ui.js";
import TEXTS from "../i18n/devices.js";

addTexts(TEXTS);   // dv_* (counts, Cancel, the coupling line) – also where the page texts aren't loaded (like reqnote.js)

addTexts({
  dl_me: ["{name} – this device", "{name} – dieses Gerät"],
  dl_added: ["{name} – added on {date}", "{name} – hinzugefügt am {date}"],
  dl_n: ["Device {n}", "Gerät {n}"],   // only older texts – a device without a name is „<kind> N“ (B, lead 12.11.)
  dl_n_phone: ["Phone {n}", "Handy {n}"], dl_n_pc: ["PC {n}", "PC {n}"],
  dl_list: ["Your devices", "Deine Geräte"],
  dl_device: ["Device", "Gerät"],
  dl_this_device: ["This device", "Dieses Gerät"],   // the table head while its own number isn't known (PC 4227)
  dl_keep_this: ["Keep this device's state", "Stand von diesem Gerät behalten"],
  dl_join_name: ["Name of this device", "Name dieses Geräts"],   // legal 07.11. frei (ohne Hinweiszeile, lead)
  dl_none: ["No other devices", "Keine anderen Geräte"],
  dl_rename: ["Rename", "Umbenennen"],
  dl_save: ["Save", "Speichern"],
  dl_out_ask: ["Sign out this device? It no longer syncs, and your data on this device is deleted – a backup stays here for 30 days. Your other devices and the online backup keep everything.",
               "Dieses Gerät abmelden? Es gleicht dann nicht mehr ab, und deine Daten auf diesem Gerät werden gelöscht – eine Sicherung bleibt 30 Tage hier. Deine anderen Geräte und die Online-Sicherung behalten alles."],
  dl_out_busy: ["Signing out …", "Wird abgemeldet …"],
  dl_add: ["Add a device", "Gerät hinzufügen"],
  dl_os_windows: ["Windows", "Windows"], dl_os_linux: ["Linux", "Linux"], dl_os_mac: ["macOS", "macOS"], dl_os_web: ["Web app", "Web-App"],
  // „Spitzname + Art“ (30.11., PC = web: ui/qsync.py PC_KIND / DOS_NAMES; legal: the makers' own spelling, words only)
  dl_pc: ["PC", "PC"],
  "dl_dos_android-phone": ["Android phone", "Android-Handy"], dl_dos_android: ["Android", "Android"], dl_dos_iphone: ["iPhone", "iPhone"],
  dl_dos_ipad: ["iPad", "iPad"], dl_dos_windows: ["Windows", "Windows"], dl_dos_mac: ["macOS", "macOS"], dl_dos_linux: ["Linux", "Linux"],
  dl_dos_chromeos: ["ChromeOS", "ChromeOS"],
  dl_both: ["Both devices have data", "Daten auf beiden Geräten"],
  dl_this: ["{name} (this one)", "{name} (dieses)"],
  dl_keep_named: ["Keep the state of {name}", "Stand von {name} behalten"],
  dl_other: ["Other device", "Anderes Gerät"],
  dl_merge: ["Merge", "Zusammenführen"],
  dl_merge_line: ["Logs, decks, lists, binders, alerts, trade offers and friends from both devices are merged. Afterwards both have the same state.",
                  "Logs, Decks, Listen, Binder, Alarme, Tauschangebote und Freunde beider Geräte werden zusammengeführt. Danach haben beide denselben Stand."],
  dl_aside_line: ["Anything set aside stays on that device only and doesn't go to our server.", "Beiseitegelegtes bleibt nur auf dem Gerät und geht nicht an unseren Server."],
  dl_again: ["Another device chose first – please choose again.", "Ein anderes Gerät hat zuerst gewählt – bitte noch einmal wählen."],
  dl_confirm: ["Do it this way?", "So machen?"],
  dl_yes: ["Yes", "Ja"], dl_back: ["Back", "Zurück"],
  // B5 (library qtquick 7ed6370c, legal 07.11. final)
  // D (legal 09.12.2026): the short question of Settings › Account (PC accountui RM_ASK) – PC and web word for word
  rm_ask1: ["Remove {name}?", "{name} entfernen?"],
  rm_line1: ["Its data there is deleted when it is online again.", "Die Daten dort werden gelöscht, wenn es wieder online ist."],
  rm_with: ["Removed with it: {names}", "Mit entfernt: {names}"],
  rm_yes: ["Yes", "Ja"], rm_no: ["No", "Nein"],
  rm_busy1: ["Removing {name} …", "{name} wird entfernt …"],
  rm_done1: ["{name} is removed. Your other devices get the new key automatically.", "{name} ist entfernt. Deine übrigen Geräte bekommen den neuen Schlüssel automatisch."],
  rm_conflict: ["The list of devices has just changed – look again and try once more.", "Die Geräteliste hat sich gerade geändert – schau noch einmal und versuch es erneut."],
  rm_x: ["Remove {name}", "{name} entfernen"],
  rm_gone_list: ["This device isn't in the list any more.", "Dieses Gerät steht nicht mehr in der Liste."],
  rq_title: ["New device", "Neues Gerät"],
  rq_join: ["A device wants to join your devices (from a backup file). If you allow it, it gets access to your online backup and your friends – as if it were you. Without an answer it joins on {date}. If you don't recognise it, decline.",
            "Ein Gerät möchte zu deinen Geräten (aus einer Sicherungsdatei). Lässt du es zu, bekommt es Zugang zu deiner Online-Sicherung und deinen Freunden – so, als wärst du es. Ohne Antwort kommt es am {date} dazu. Kennst du es nicht, lehne ab."],
  rq_decline: ["Decline", "Ablehnen"], rq_allow: ["Allow now", "Jetzt zulassen"],
  jw_wait: ["This device wants to join your devices. It joins on {date} if none of your devices declines – or allow it right away on one of your other devices.",
            "Dieses Gerät möchte zu deinen Geräten. Es kommt am {date} dazu, wenn keines deiner Geräte ablehnt – oder lass es auf einem deiner anderen Geräte gleich zu."],
  // A3 (box 01e8440, PC = web, legal 08.11.): the date only from the server's cooldown_until
  jw_declined_until: ["One of your devices declined. This device doesn't sync; your data here stays. You can ask again from {date}.",
                      "Eines deiner Geräte hat abgelehnt. Dieses Gerät gleicht nicht ab; deine Daten hier bleiben. Einen neuen Antrag kannst du ab {date} stellen."],
  jw_declined: ["One of your devices declined. This device doesn't sync; your data here stays.", "Eines deiner Geräte hat abgelehnt. Dieses Gerät gleicht nicht ab; deine Daten hier bleiben."],
  dl_ok: ["OK", "OK"],
  // Geräte verbinden, Fassung A (Oliver 30.11. über Gordon/lead; legal 30.11. frei, Sätze wörtlich wie am PC ui/joinui.py)
  dl_jm_head: ["Both devices have data – they are merged. Bent°Corner sets this device's state aside first.",
               "Beide Geräte haben Daten – sie werden zusammengeführt. Den Stand dieses Geräts legt Bent°Corner vorher beiseite."],
  dl_jm_named: ["This device and “{name}” both have data – they are merged. Bent°Corner sets this device's state aside first.",
                "Dieses Gerät und „{name}“ haben beide Daten – sie werden zusammengeführt. Den Stand dieses Geräts legt Bent°Corner vorher beiseite."],
  dl_jm_counts: ["This device: {here} · {name}: {there}", "Dieses Gerät: {here} · {name}: {there}"],
  dl_jm_profile: ["Name and card back come from this device.", "Name und Kartenrücken kommen von diesem Gerät."],
  dl_jm_no: ["Don't merge", "Nicht zusammenführen"],
  dl_jm_no_line: ["Then nothing is merged, and this device doesn't sync.", "Dann wird nichts zusammengeführt, und dieses Gerät gleicht nicht ab."],
  dl_merged: ["Merged.", "Zusammengeführt."],
  dl_merged_undo: ["brings back this device's earlier state – sync then stays off here, and your other devices keep what was merged.",
                   "holt den Stand dieses Geräts von vorher zurück – der Abgleich bleibt dann hier aus, auf deinen anderen Geräten bleibt das Zusammengeführte."],
  dl_undo: ["Undo", "Rückgängig"], dl_close: ["Close", "Schließen"],
  // „Gerät hinzufügen“ as ONE box (Fassung A, PC ui/qsync.py SHOW_HEAD/TAP_SHOW/ENTER_HEAD; LINK_LINE = the setup's line
  // of 16.11., ui/onboarding.py – legal frei)
  dl_rm_key: ["Remove", "Entfernen"],   // A-8: the keys under legal's A8 question (sentence unchanged): [Remove] [Cancel]
  dl_show_head: ["Enter on the new device:", "Auf dem neuen Gerät eingeben:"],
  dl_tap: ["Tap to show a code", "Antippen, um einen Code zu zeigen"],
  dl_enter_head: ["Code from your other device:", "Code von deinem anderen Gerät:"],
  dl_link_line: ["Linking switches this device to Full Orbit – this includes syncing your devices and the online backup.",
                 "Verknüpfen schaltet dieses Gerät in den Ganzen Orbit – dazu gehören der Abgleich deiner Geräte und die Online-Sicherung."],
  dl_k_cards: ["Cards", "Karten"], dl_k_decks: ["Decks", "Decks"], dl_k_lists: ["Lists", "Listen"], dl_k_binders: ["Binders", "Binder"], dl_k_friends: ["Friends", "Freunde"],
});

const p2 = n => String(n).padStart(2, "0");
const day = ms => { const d = new Date(Number(ms)); return `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.${d.getFullYear()}`; };
// B (Oliver/lead 12.11., PC = web): a device without its own name is „<kind> N“ – „Handy 1“, „PC 2“ – with N the shared
// device number (DEVICE-KEYS §5, unique across all devices), never „Device N“; kind "phone" | anything else = PC
export const defaultName = (kind, n) => t(kind === "phone" ? "dl_n_phone" : "dl_n_pc", { n: n || "?" });
// nicknames (Oliver/lead 12.11., PC = web – logic/nicknames.js): a device without a typed name shows its nick in the app's
// language; the shown one (nickShown: resolve() made the list's names distinct) before the stored one; „<kind> N“ only
// while the list isn't loaded
export const nickName = nick => NK.render(nick, getLang() === "de" ? "de" : "en");
// the name in the list: the device's own, else its nickname
export const nameOf = d => d?.name || nickName(d?.nickShown || d?.nick) || defaultName(d?.kind, d?.n);
const btn = (label, act, extra = "") => `<button type="button" class="key small" data-act="${act}"${extra}>${esc(label)}</button>`;

// „Spitzname + Art“ (Oliver 30.11., PC = web: ui/qsync.py kind_line, vectors docs/web/device-line-vectors.json): the grey line
// under the name – what we know for sure: „Windows 11 · PC · 0.9.11.156“, „Android-Handy · Web-App · 0.9.11.152“, „iPhone · Web-App“;
// entries from before (no osv/dos) „Windows · PC · …“ / „Web-App · …“; an unknown dos drops out. Plain text.
const DOS_KNOWN = new Set(["android-phone", "android", "iphone", "ipad", "windows", "mac", "linux", "chromeos"]);
const PC_OS = new Set(["windows", "linux", "mac"]);
export function kindLine(d) {
  const os = String(d?.os || ""), ver = String(d?.ver || "");
  let parts;
  if (os === "web") {
    const dos = String(d?.dos || "");
    parts = [DOS_KNOWN.has(dos) ? t("dl_dos_" + dos) : "", t("dl_os_web")];
  } else if (PC_OS.has(os)) {
    const osv = String(d?.osv || "").trim().slice(0, 30);
    let name = t("dl_os_" + os);
    if (os === "linux" && osv) name = osv;   // the distribution's own name („Ubuntu“) says more than „Linux“
    else if (osv) name = `${name} ${osv}`;
    parts = [name, t("dl_pc")];
  } else parts = [os];
  return [...parts, ver].filter(Boolean).join(" · ");
}

// ui: {edit: dev being renamed ("me" for this one), on: syncing here, asking: the sign-out question shown}
export function listHtml(devs, ui = {}) {
  let h = "";
  for (const d of devs) {
    const id = d.dev || "me", name = `<b>${esc(nameOf(d))}</b>`;
    const line = d.me ? t("dl_me", { name: "\u0001" }) : d.added ? t("dl_added", { name: "\u0001", date: day(d.added) }) : "\u0001";
    const sub = kindLine(d);
    if (ui.edit === id) {
      h += `<div class="dl-row dl-edit" data-dev="${esc(id)}"><label class="dv-code"><input type="text" class="dl-name" maxlength="60" autocomplete="off" ` +
        `spellcheck="false" value="${esc(d.name || "")}" placeholder="${esc(nickName(d.nickShown || d.nick) || defaultName(d.kind, d.n))}"></label>` +
        `<div class="dv-keys">${btn(t("dl_save"), "dl-save", ` data-dev="${esc(id)}"`)}${btn(t("dv_cancel"), "dl-stop")}</div></div>`;
      continue;
    }
    // B5: ✕ in every other device's row (always visible on a phone), with its registry id; it keeps its place
    const x = !d.me && ui.canRemove ? `<button type="button" class="key small dl-x" data-act="dl-x" data-dev="${esc(id)}"` +
      `${d.rid ? "" : " disabled"} aria-label="${esc(t("rm_x", { name: nameOf(d) }))}" title="${esc(t("rm_x", { name: nameOf(d) }))}">✕</button>` : "";
    // d.wait (F2 a): the vault's list until the first exchange – no keys yet (nothing to rename/remove in this state)
    // U3/U4 (lead 11.11., PC = web: ui/qsync.py 152859e5): every row [Rename] [✕], always visible – this device's ✕ is
    // „Sign out this device“ (asked right under its row), so „Rename“ sits at the same place in every row
    // Fassung A (A-9, PC 27b8b76b): this device's row has no ✕ – „Sign out this device ›“ as a quiet fold, the question
    // right under the row as before
    const me = d.me && ui.on ? `<button type="button" class="dl-outlink" data-act="off" aria-expanded="${ui.asking ? "true" : "false"}">` +
      `${esc(t("dv_off"))} ${ui.asking ? "‹" : "›"}</button>` : "";
    const keys = d.wait ? "" : btn(t("dl_rename"), "dl-rename", ` data-dev="${esc(id)}"`) + x + me;
    h += `<div class="dl-row" data-dev="${esc(id)}"><div class="dl-txt"><span>${esc(line).replace("\u0001", name)}</span>` +
      (sub ? `<span class="dl-sub">${esc(sub)}</span>` : "") + `</div><div class="dl-keys">${keys}</div></div>`;
    if (ui.after) h += ui.after(d);   // the remove question / its result right under that row
  }
  if (devs.length <= 1) h += `<p class="why">${esc(t("dl_none"))}</p>`;
  return h;
}

// Fassung A (Oliver 30.11., PC = web: ui/joinui.py choice_items): both devices have data – one sentence that names the other
// device, the counts in one line, [Merge] as the only key; „Don't merge ›“ folded away (a <details>, open = no) with its
// line and [Cancel]. No table, no „keep one state“ (lead 30.11.). profile: name or card back set differently on both
// (this device's wins when merged – the line says so). err: the set-aside copy failed (nothing coupled)
export function mergeHtml({ other = null, here = {}, there = {}, profile = false, busy = false, again = false, no = false, err = "" } = {}) {
  const head = other ? t("dl_jm_named", { name: other }) : t("dl_jm_head");
  const dis = busy ? " disabled" : "";
  let h = `<div class="dl-jm"><p class="dl-jm-head"><b>${esc(head)}</b></p>` +
    `<p class="why">${esc(t("dl_jm_counts", { here: whatText(here), name: other || t("dl_other"), there: whatText(there) }))}</p>` +
    (profile ? `<p class="why">${esc(t("dl_jm_profile"))}</p>` : "") +
    `<div class="dv-keys">${btn(t("dl_merge"), "jm-go", dis)}</div>`;
  if (busy) return h + `<p class="dv-busy">${esc(t("dv_coupling"))}</p></div>`;
  if (again) h += `<p class="why">${esc(t("dl_again"))}</p>`;
  if (err) h += `<p class="dv-err">${esc(err)}</p>`;
  return h + `<details class="rs-fold dl-jm-no"${no ? " open" : ""}><summary>${esc(t("dl_jm_no"))}</summary><div class="rs-fold-in">` +
    `<p class="why">${esc(t("dl_jm_no_line"))}</p><div class="dv-keys">${btn(t("dv_cancel"), "jm-cancel")}</div></div></details></div>`;
}
// after merging (PC = web: ui/joinui.py notice_items, why "merge"): on top of the list, until [Close] or [Undo]
export function mergedHtml() {
  return `<div class="dl-merged"><p><b>${esc(t("dl_merged"))}</b> ${btn(t("dl_undo"), "jm-undo")} ${esc(t("dl_merged_undo"))}</p>` +
    `<div class="dv-keys">${btn(t("dl_close"), "jm-close")}</div></div>`;
}

const ROWS = ["cards", "decks", "lists", "binders", "friends"];
// me: this device's name; other: the other's name (null: not known yet – „Other device“); kind: "pc" | "phone" | ""
export function compareHtml({ me, other, kind = "", here = {}, there = {}, pick = "", busy = false, again = false }) {
  const otherName = other || t("dl_other");
  const n = (d, k) => Number(d?.[k] || 0) ? String(Number(d[k])) : "–";
  const shown = ROWS.filter(k => Number(here?.[k] || 0) || Number(there?.[k] || 0));
  // me null: this device's name/number not known yet – „This device“ / „Keep this device's state“ (like the PC)
  let h = `<table class="dl-cmp"><thead><tr><th></th><th>${esc(me ? t("dl_this", { name: me }) : t("dl_this_device"))}</th><th>${esc(otherName)}</th></tr></thead><tbody>` +
    (shown.length ? shown : ROWS.slice(0, 1)).map(k => `<tr><td>${esc(t("dl_k_" + k))}</td><td>${n(here, k)}</td><td>${n(there, k)}</td></tr>`).join("") +
    `</tbody></table>`;
  if (again) h += `<p class="why">${esc(t("dl_again"))}</p>`;
  const [keepGeneric, lineThere, lineMine] = words(other ? kind : "");
  const kinds = [["merge", t("dl_merge"), t("dl_merge_line")],
                 ["theirs", other ? t("dl_keep_named", { name: other }) : keepGeneric, lineThere],
                 ["mine", me ? t("dl_keep_named", { name: me }) : t("dl_keep_this"), lineMine]];
  const chosen = !busy && kinds.find(k => k[0] === pick);
  if (chosen) {
    return h + `<p class="dl-pick"><b>${esc(chosen[1])}</b></p><p class="why">${esc(chosen[2])}</p><p class="why">${esc(t("dl_aside_line"))}</p>` +
      `<div class="dv-keys dl-confirm"><span>${esc(t("dl_confirm"))}</span>${btn(t("dl_yes"), "dl-yes")}${btn(t("dl_back"), "dl-back")}</div>`;
  }
  const dis = busy ? " disabled" : "";
  return h + `<div class="dv-keys dl-choice">` + kinds.map(([k, label]) => `<button type="button" class="key" data-pick="${k}"${dis}>${esc(label)}</button>`).join("") +
    `<button type="button" class="key" data-pick=""${dis}>${esc(t("dv_cancel"))}</button></div>` +
    (busy ? `<p class="dv-busy">${esc(t("dv_coupling"))}</p>` : "");
}
