// „Daten online sichern, verschlüsselt“ – the web faces (Oliver/lead/legal 06.11.2026), like the desktop's ui/backupui.py.
// The logic is ports' logic/syncaccount.js (backupState / prepare / confirm(last5) / renewCode / turnOff / restore /
// declineAsk); after confirm and restore the sync clock starts (logic/syncrunner.js boot, like pages/devices.js).
// Rules: the switch only in Full Orbit (Core/Near: off, dimmed); preselected ON in the setup, but nothing goes up before
// the protection code is confirmed by TYPING its last 5 characters (paste blocked); [Back] = no backup, nothing uploaded;
// switching off DELETES the online backup and the rescue envelope (asked inline, equal keys); "doesn't match" never
// says why. One word everywhere: Schutz-Code / protection code (lead 07.11.).
import { tr, t, esc, addTexts, OUT } from "../i18n.js";
import { guardHtml, guardState, wireGuard, failKind, waitLine } from "./guardfield.js";
import { reqHtml, wireReq, prepareReq, lostHtml, wireLost, mineLine } from "./guardreq.js";
import * as Flags from "../logic/buildflags.js";
import { a as accText } from "./account-ui.js";
import { hold, sent, put, clearHeld, enterGo, IDLE_MS } from "./codehold.js";

// only where the sync is built in (ports 06.11.: logic/buildflags.js SYNC – on in the test version and from the big
// 0.9.7 on): elsewhere none of these faces shows (vaultnet has no server then – SYNC_BASE is empty)
export const syncBuilt = () => Flags.SYNC === true;

// lead/library 07.11. (T2/T3: after A2 nothing said a code is set; the desktop's ui/backupui.py GUARD_SET, desk-guardline)
addTexts({ rs_guard_set: ["An {key} is set.", "Ein {Key} ist gesetzt."] });
// „einfacher“ (PLAN-EINFACH C, library desk-backup2 / qtquick aea67af9, legal 07.11. – abgenommen, wortgleich mit dem PC)
addTexts({
  rs_switch: ["Online backup and sync", "Online-Sicherung und Abgleich"],
  rs_guard_what: ["The {key} protects your online backup and your devices (removing, deleting). It doesn't apply to backup files – treat every backup file like a key.",
                  "Der {Key} schützt deine Online-Sicherung und deine Geräte (Entfernen, Löschen). Für Sicherungsdateien gilt er nicht – behandle jede Sicherungsdatei wie einen Schlüssel."],
  // at the switch, in every state (legal 07.11. final, library desk-scopeline): replaces ON_LINE and SYNC_WHAT
  rs_scope: ["When the switch is on, your collection, decks, lists, binders, friends and your profile are stored on our server, end-to-end encrypted – we can't read them. Details under “What is on the server”.",
             "Ist der Schalter an, liegen deine Sammlung, Decks, Listen, Binder, Freunde und dein Profil Ende-zu-Ende verschlüsselt auf unserem Server – wir können sie nicht lesen. Genaues unter „Was auf dem Server liegt“."],
  rs_code_problems: ["Problems with the {key}?", "Probleme mit dem {Key}?"],
  rs_orbit_go: ["Change Orbit settings", "Orbit-Einstellungen ändern"],
  rs_restore_new: ["Restore on a new device", "Auf einem neuen Gerät wiederherstellen"],
  // „Change code“ under „Problems with the code?“ (library e6f87bb7 / 27b060a8, legal 07.11.)
  rs_change: ["Change {key}", "{Key} ändern"],
  rs_change_old: ["First your current {key}:", "Zuerst dein bisheriger {Key}:"],
  rs_old_wrong: ["This {key} isn't right.", "Dieser {Key} stimmt nicht."],   // legal GUARD_WRONG, 1:1 like the PC
  rs_need_old: ["An {key} is already set for your online backup. Enter the current one first – nothing was changed.",
                "Für deine Online-Sicherung ist schon ein {Key} gesetzt. Gib zuerst den bisherigen ein – geändert wurde nichts."],   // bug 1 (12.11.)
  // legal 12.11. (word for word): the consequence – until the envelope is up the code doesn't help if all devices are gone
  rs_half: ["Your {key} is set but isn't on our server yet – until then it won't help if all your devices are gone. Enter the same {key} again once you're online.",
            "Dein {Key} ist gesetzt, liegt aber noch nicht auf unserem Server – bis dahin hilft er nicht, wenn alle deine Geräte weg sind. Gib denselben {Key} noch einmal ein, sobald du online bist."],
  rs_share: ["Anyone who knows your {key} can restore your online backup. Don't share it, and don't use one you already use elsewhere.",
             "Wer deinen {Key} kennt, kann deine Online-Sicherung zurückholen. Gib ihn niemandem und nimm keinen, den du schon woanders nutzt."],
  rs_taken: ["You can't use this {key} – please choose another one.", "Diesen {Key} kannst du nicht verwenden – wähl bitte einen anderen."],   // lead 12.11., never why
  rs_other: ["Choose another {key}", "Anderen {Key} wählen"],
  rs_to_old: ["Enter the current {key}", "Bisherigen {Key} eingeben"],
  rs_same: ["{Key} not changed – that is already your {key}.", "{Key} nicht geändert – das ist schon dein {Key}."],   // lead 12.11. (3)
  // A2 (Oliver 08.11., legal „Neufassung 08.11.“): the setup line while there is only one device
  // A2 (box 8597915: 409 guard_first_only_alone) – library/legal 09.11., PC = web
  // Oliver 13.11. (b): the first code also with 2+ devices – legal 13.11. (1g) word for word
  rs_all_devices: ["This {key} applies to all your linked devices – from then on you need it on each of them to add or remove devices.",
    "Dieser {Key} gilt für alle verbundenen Geräte – zum Hinzufügen und Entfernen von Geräten brauchst du ihn ab dann auf jedem."],
  // A2's fallback until the box has the patch „ohne Code“ (library 13.11.: then out on both sides at once)
  rs_first_alone: ["A first {key} can only be set while just this one device is linked. Sign out your other devices there (“Sign out this device”), set up the {key} here and add them again afterwards – they then get your data back from the online backup.",
                   "Einen ersten {Key} kannst du nur einrichten, solange nur dieses eine Gerät verbunden ist. Melde deine anderen Geräte dort ab („Dieses Gerät abmelden“), richte hier den {Key} ein und füge sie danach wieder hinzu – sie holen sich deine Daten dann aus der Online-Sicherung zurück."],
  rs_without1: ["Without an {key} you can only get back to your online backup through this device or your backup file – with the file only after 14 days.",
                "Ohne {Key} kommst du nur über dieses Gerät oder deine Sicherungsdatei wieder an deine Online-Sicherung – mit der Datei erst nach 14 Tagen."],
  rs_changed: ["From now on only the new {key} works – also for restoring your online backup. You can throw away the old one.",
               "Ab jetzt gilt nur der neue {Key} – auch zum Zurückholen deiner Online-Sicherung. Den alten kannst du wegwerfen."],
  // „What is on the server“ (library's fold, legal 07.11. new: ONE of the two lines by the switch; web without price alerts)
  rs_server: ["What is on the server", "Was auf dem Server liegt"],
  // legal 09.12.2026 (2026-12-09-server-text-ein-code.md): seven lines word for word – the line about technical data
  // must stay; they replace the lines below (kept for the old pages only)
  // legal 09.12. Nachtrag: the first line was too strong – in Full Orbit the random ID is there from the start
  // Oliver 10.12. (point 5, legal 10.12. via library = PC qsetpages SERVER_ROWS): two columns – when | what
  rs_sr1: ["In Core and Near Orbit", "Im Kern und Nahen Orbit"], rs_sr1v: ["nothing of yours", "nichts von dir"],
  rs_sr2: ["In Full Orbit", "Im Ganzen Orbit"], rs_sr2v: ["a random ID, no name, no cards", "eine Zufalls-ID, kein Name, keine Karten"],
  rs_sr3: ["If you share with friends", "Teilst du mit Freunden"], rs_sr3v: ["only what you share", "nur das Geteilte"],
  rs_sr4: ["With an account", "Mit Konto"], rs_sr4v: ["your online backup as well", "dazu deine Online-Sicherung"],
  rs_srv4: ["Content is end-to-end encrypted. We can't read it.", "Inhalte sind Ende-zu-Ende verschlüsselt. Lesen können wir sie nicht."],
  // legal 09.12. (B+C, PC = web): the way to the details right under the lines
  rs_srv_more: ["Details are in the privacy policy", "Genau steht es im Datenschutz"],   // + OUT: leaves the app
  rs_srv7: ["With your {key} you get your backup back or sign in more devices.", "Mit deinem {Key} holst du deine Sicherung zurück oder meldest weitere Geräte an."],
  rs_server_shared: ["Only what you share with friends: shared lists, your library (if you share it) and shared binders – encrypted, only your friends can read it. It stays for 6 months after you last shared it (while you use the app, it re-shares regularly); if you take something back, it's gone at once.",
                     "Nur was du mit Freunden teilst: geteilte Listen, deine Bibliothek (wenn du sie teilst) und geteilte Binder – verschlüsselt, lesen können es nur deine Freunde. Es bleibt 6 Monate nach dem letzten Teilen (solange du die App nutzt, teilt sie regelmäßig neu); nimmst du etwas zurück, ist es sofort weg."],
  rs_server_off: ["Without an account, only what you share is stored there – never your collection, logs, decks, private lists or settings.",
                  "Ohne Konto liegt dort nur, was du teilst – deine Sammlung, Logs, Decks, private Listen und Einstellungen nie."],   // legal 08.12.
  rs_server_on: ["With an account, your online backup is stored there too: your collection with logs, decks, lists, binders, trade offers, friends and your profile – end-to-end encrypted, we can't read it.",
                 "Mit Konto liegt dort zusätzlich deine Online-Sicherung: deine Sammlung samt Logs, Decks, Listen, Binder, Tauschangebote, Freunde und dein Profil – Ende-zu-Ende verschlüsselt, lesen können wir sie nicht."],   // legal 08.12.: the start
  // only with B5 (the device list on the server – Oliver hasn't decided yet, lead 07.11.): DEVICE_KEYS
  rs_server_dev: ["Plus, per device, a random device ID and its public keys, no names.", "Dazu je Gerät eine zufällige Geräte-ID und seine öffentlichen Schlüssel, keine Namen."],
  rs_server_on2: ["Settings stay on the device. If you delete your account online, we delete the online backup at once (our server's backup copies: up to 4 weeks); the same happens if none of your devices accesses it for 6 months (183 days).",
                  "Einstellungen bleiben auf dem Gerät. Löschst du dein Konto online, löschen wir die Online-Sicherung sofort (Sicherungskopien des Servers: bis zu 4 Wochen); ebenso, wenn 6 Monate (183 Tage) lang keines deiner Geräte darauf zugreift."],   // legal 08.12.
  rs_server_id: ["Your ID is like an address: anyone who knows it can send you a friend request, but can't read anything – so it's fine to pass it on. The key to your ID lives in your settings and therefore in every backup. Without a backup a new installation gets a new ID: your friends have to add you again, and what you shared before expires after 6 months.",
                 "Deine ID ist wie eine Adresse: Wer sie kennt, kann dir eine Freundschaftsanfrage schicken, aber nichts lesen – darum darfst du sie ruhig weitergeben. Der Schlüssel zu deiner ID steckt in deinen Einstellungen und damit in jeder Sicherung. Ohne Sicherung bekommt eine neue Installation eine neue ID: deine Freunde müssen dich neu hinzufügen, und das alte Geteilte verfällt nach 6 Monaten."],
});
export const DEVICE_KEYS = true;    // B5 (docs/web/DEVICE-KEYS.md) built: the device sentence in „What is on the server“
export function serverHtml(on) {   // (on: the account here – the same lines either way)
  return fold("server", t("rs_server"), `<div class="rs-srv">` + [1, 2, 3, 4].map(i =>
      `<b>${esc(t("rs_sr" + i))}</b><span>${esc(t("rs_sr" + i + "v"))}</span>`).join("") + `</div>` +
    `<p class="rs-note rs-e2e"><b>${esc(t("rs_srv4"))}</b></p><p class="rs-note">${esc(t("rs_srv7"))}</p>` +
    `<p class="rs-note"><a href="/datenschutz.html#webapp" target="_blank" rel="noopener">${esc(t("rs_srv_more"))}${OUT}</a></p>`);
}
// folded parts (<details>): open/closed stays over redraws (the page draws anew on every state change)
const folds = new Set();
const fold = (key, title, body) => `<details class="rs-fold" data-fold="${key}"${folds.has(key) ? " open" : ""}>` +
  `<summary>${esc(title)}</summary><div class="rs-fold-in">${body}</div></details>`;
export function wireFolds(root) {
  for (const d of root.querySelectorAll("details.rs-fold")) d.addEventListener("toggle", () => { if (d.open) folds.add(d.dataset.fold); else folds.delete(d.dataset.fold); });
}

export const SETUP_LINE = "+ Back up and sync your collection, decks, lists, binders, alerts, trade offers and friends between your devices, end-to-end encrypted";
export const ONLY_FULL = "Online backup is available in Full Orbit.";
export const BACKUP_HINT = "On top, an encrypted backup is kept on our server; your own backup file still makes sense.";
// legal 29.11. (Fassung A: no protection code page in the setup any more) – where the online backup goes on, in sight
export const SETUP_NOCODE = "Without a protection code you need another of your devices or a backup file to restore.";
export const ON_LINE = "Your data is also kept end-to-end encrypted on our server – we can't read it.";
export const CARD = "New in Full Orbit: your collection, decks, lists, binders, alerts, trade offers and friends can now be backed up end-to-end encrypted on our server and synced between your devices – we can't read them. Nothing is uploaded until you decide.";
const T = {
  cardOn: "Turn on backup", cardOff: "Continue without backup", title: "Your protection code",
  why: "With this code you get your backup back if all your devices are gone – up to 6 months (183 days) after the last sync. Every device also needs it to remove other devices, delete the online backup or delete everything. We don't store it and can't send it to you – write it down or keep it in a password manager. If you lose it, you can request a new one on one of your devices; it applies after 14 days.",
  field: "To confirm: the last 5 characters", copy: "Copy", next: "Code noted – continue", back: "Back",
  setup: "Set up code",   // legal A2: later at any time (the sync already runs without a code)
  backNote: "Back: no backup, nothing is uploaded.", failed: "The backup couldn't be set up – nothing was uploaded.",
  busy: "Setting up the backup …", again: "Try again", group: "Online backup",
  ask: "Delete the online backup? The backup on our server is deleted, your data on this device stays. Your other devices stop syncing afterwards.",
  del: "Delete", cancel: "Cancel", deleted: "Online backup deleted.", newCode: "Create a new protection code",
  newNote: "The old code no longer works afterwards.", restore: "Restore with protection code", restoreField: "Protection code",
  wrong: "The code doesn't match.", noNet: "No connection – try again later.",
  tooMany: "Too many tries – try again in a moment.", other: "That didn't work – try again later.",
  // the offer and the own code (Oliver/lead/legal 07.11., the desktop's ui/backupui.py word for word)
  offerTitle: "Protection code",
  offer: "Set up a protection code? Then no device can remove other devices, delete the online backup or delete everything without it. Write it down – if you lose it, a replacement takes 14 days.",
  offerGen: "Let Bent°Corner make a code", offerOwn: "Choose your own code", offerNone: "Without protection code",
  without: "Without a protection code you can only get back to your online backup through one of your devices – if they're all gone, it's lost.",
  ownLine: "Your own code must be hard to guess – don't use one you already use elsewhere. A generated code is safer.",
  ownField: "Your protection code", ownAgain: "Enter the code again", ownDiff: "The two entries don't match.",
  weak: "This code is too easy to guess. Use a longer one or have it generated.", checking: "Checking the code …",
  ownNext: "Next", strength: ["too weak", "too weak", "enough", "strong"],
};
export const TEXTS = T;

const lib = () => Promise.all([import("../logic/syncaccount.js"), import("../store.js"), import("../logic/vaultnet.js")])
  .then(([A, S, V]) => ({ A, S, net: V.vaultClient() }));
const boot = async () => (await import("../logic/syncrunner.js")).boot?.();
// Fassung A (A-10): the setup turns the online backup on WITHOUT the code page – the same way as „Without protection code“
// (startWithout); throws when it couldn't (nothing uploaded) – the setup says so with T.failed
export async function startNoCode(G) {
  const { A, S, net } = await lib();
  await A.startWithout({ G, S, net });   // throws before the switch goes on -> nothing on, nothing of the data uploaded
  try { await boot(); } catch (e) { console.info("backup on, first sync later:", e?.kind || e); }   // on now: never „failed“ (legal 04.12.)
}
export const failedText = () => tr(T.failed);
export const RENEW_READY = false;   // „Neuer Code“ in Settings: back with A4 (the old code asked first)
// shown in groups of 5 with a wide gap (library 13.11.: an em space, no dashes) – copied with single spaces
export const blocks = code => code ? String(code).split(/[\s-]+/).filter(Boolean).join(" ") : "…";
export const last5 = code => code ? code.replace(/[\s-]/g, "").slice(-5).toUpperCase() : "";

// ---------- the switch under the Orbit slider (setup) ----------
export function switchHtml(level, on) {
  const full = level === "full", lit = full && on;
  return `<button type="button" class="rs-switch${lit ? " on" : ""}" data-sync="flip" aria-pressed="${lit}"${full ? "" : " disabled"}>` +
    `${esc(t("ac_switch"))}</button>` +   // lead 08.12. (legal ok, = PC): it makes the account
    (full ? `<p class="rs-note">${esc(tr(SETUP_LINE))}</p>` + (lit ? `<p class="rs-note">${esc(tr(BACKUP_HINT))}</p>` : "")   // „Koppeln neu“: no way without a code (Oliver 08.12.)
          : `<p class="rs-note">${esc(tr(ONLY_FULL))}</p>`);
}

// ---------- the rescue code page – st: { code, typed, sent, err } (RAM only) ----------
export async function prepareCode(G, st) {
  if (st.code) return;
  const { A } = await lib();
  st.code = (await A.prepare({ G })).code;
}

// ---------- the protection code page: the offer, a generated code, the user's own – st.mode: "" | "gen" | "own" ----------
// (st.renewed: a new code from Settings – straight to the generated page)
// the code pages' error line: A2's „first code only alone“ has its own (library/legal 09.11.), else the general one
// legal 12.11. (word for word): on every page where a protection code is set up – the generated one and an own one
const shareLine = () => `<p class="rs-text rs-share">${esc(t("rs_share"))}</p>`;
const errLine = kind => (kind === "first_alone" ? t("rs_first_alone") : kind === "need_old" ? t("rs_need_old") : kind === "half" ? t("rs_half")
  : kind === "code_taken" || kind === "code_taken_half" ? t("rs_taken") : tr(T.failed));
// library's PC finding (12.11.): the protection code went up, only its envelope (rescue/put) didn't – never „failed“; the
// same code again finishes it (syncaccount.setCode: the MISSING mark lets it sign as the previous one)
const halfOr = async (G, kind) => (!/^code_taken/.test(kind || "") && (await G.get("settings", "sync_rescue_missing").catch(() => null))?.v === true ? "half" : kind);
// bug 1 (Oliver/lead 12.11.): the box has a protection code for this ID already (leftovers of an earlier setup) – nothing
// was changed (setCode asks the box first); the way out: the current code (the change field) or „Lost your code?“
const takenHtml = st => (/^code_taken/.test(st.err || "") ? `<div class="rs-keys"><button type="button" class="key" data-rs="other">${esc(t("rs_other"))}</button></div>` : "");
const needOldHtml = st => takenHtml(st) + (st.err === "need_old" ? `<div class="rs-keys"><button type="button" class="key" data-rs="to-old">${esc(t("rs_to_old"))}</button></div>` + lostHtml() : "");

export function rescueHtml(st) {
  if (st.renewed || st.mode === "gen") return genHtml(st);
  if (st.mode === "own") return ownHtml(st);
  return `<h2>${esc(tr(T.offerTitle))}</h2><p class="rs-text">${esc(tr(T.offer))}</p>` +
    // (b) Oliver 13.11.: the first code with other devices linked – BEFORE the choice, the line that it counts for all
    (st.others ? `<p class="rs-text rs-all"><b>${esc(t("rs_all_devices"))}</b></p>` : "") +
    // three keys that look the same; "make a code" first (the default – Tab starts there), nothing on Enter
    `<div class="rs-keys rs-three">` +
    `<button type="button" class="key" data-rs="gen">${esc(tr(T.offerGen))}</button>` +
    `<button type="button" class="key" data-rs="own">${esc(tr(T.offerOwn))}</button>` +
    // later (st.later – the sync runs without a code already): no „Without protection code“, no back note
    // ohne Schutz-Code (Oliver 13.11.): „Without protection code“ with other devices too (A2's „only alone“ taken back)
    (st.later ? "" : `<button type="button" class="key" data-rs="none"${st.sent ? " disabled" : ""}>${esc(tr(T.offerNone))}</button>`) + `</div>` +
    (st.later ? "" : `<p class="rs-note">${esc(t("rs_without1"))}</p>`) +
    (st.err ? `<p class="rs-note rs-err">${esc(errLine(st.err))}</p>` + needOldHtml(st) : "") +
    `<div class="rs-keys"><button type="button" class="key" data-rs="back">${esc(tr(T.back))}</button></div>` +
    (st.later ? "" : `<p class="rs-note">${esc(tr(T.backNote))}</p>`);
}

const bar = score => `<span class="rs-bar" aria-hidden="true">${[0, 1, 2, 3].map(i =>
  `<i${i <= Math.max(0, Math.min(3, score)) ? ' class="on"' : ""}></i>`).join("")}</span>`;

function ownHtml(st) {
  const s = st.strength || { score: 0, ok: false };
  const same = !!st.a && st.a === st.b;
  // paste allowed in both fields (password managers – lead 07.11.); no placeholder, no example anywhere
  return `<h2>${esc(tr(T.offerOwn))}</h2><p class="rs-text">${esc(tr(T.ownLine))}</p>` +
    `<label class="rs-field"><span>${esc(tr(T.ownField))}</span><input class="search rs-own-a" type="password" autocomplete="new-password" ` +
    `spellcheck="false"></label>` +
    `<p class="rs-strength"${st.a ? "" : " hidden"}>${bar(s.score)} <span>${esc(tr(T.strength[Math.max(0, Math.min(3, s.score))]))}</span></p>` +
    `<p class="rs-note rs-weak"${st.a && !s.ok ? "" : " hidden"}>${esc(tr(T.weak))}</p>` +
    `<label class="rs-field"><span>${esc(tr(T.ownAgain))}</span><input class="search rs-own-b" type="password" autocomplete="new-password" ` +
    `spellcheck="false"></label>` +
    `<p class="rs-note rs-diff"${st.b && !same ? "" : " hidden"}>${esc(tr(T.ownDiff))}</p>` +
    `<p class="rs-text">${esc(tr(T.why))}</p>` + shareLine() +
    (st.sent && !st.err ? `<p class="rs-note">${esc(tr(T.checking))}</p>` : "") +
    (st.err === "weak" ? `<p class="rs-note rs-err">${esc(tr(T.weak))}</p>`
      : st.err ? `<p class="rs-note rs-err">${esc(errLine(st.err))}</p>` + needOldHtml(st) : "") +   // typed again – the code isn't kept
    `<div class="rs-keys"><button type="button" class="key" data-rs="back">${esc(tr(T.back))}</button>` +
    `<button type="button" class="key${s.ok && same && !st.sent ? " on" : ""}" data-rs="next"${s.ok && same && !st.sent ? "" : " disabled"}>${esc(tr(T.ownNext))}</button></div>`;
}

export function wireRescue(root, st, opts) {
  root.querySelector('[data-rs="other"]')?.addEventListener("click", () => {   // bug 1: another code – the first row, empty
    st.err = ""; delete st.a; delete st.b; opts.redraw();
    root.isConnected && root.querySelector(".rs-own-a")?.focus();
  });
  if (st.err === "need_old") {   // bug 1: the way out – the current code first, or a new one requested
    root.querySelector('[data-rs="to-old"]')?.addEventListener("click", () => { for (const k of Object.keys(st)) delete st[k]; opts.onBack("need_old"); });
    wireLost(root, () => { for (const k of Object.keys(st)) delete st[k]; opts.onBack("lost"); });
  }
  if (st.renewed || st.mode === "gen") return wireGen(root, st, opts);
  if (st.mode === "own") return wireOwn(root, st, opts);
  const { G, redraw, onBack, onDone } = opts;
  const on = (k, fn) => root.querySelector(`[data-rs="${k}"]`)?.addEventListener("click", fn);
  on("gen", async () => { st.mode = "gen"; st.err = ""; await prepareCode(G, st); redraw(); });
  on("own", () => { st.mode = "own"; st.err = ""; redraw(); });
  on("back", () => { for (const k of Object.keys(st)) delete st[k]; onBack(); });   // nothing uploaded
  on("none", async () => {   // the backup on without a code (ports: startWithout)
    st.sent = true; st.err = ""; redraw();
    try {
      const { A, S, net } = await lib();
      await A.startWithout({ G, S, net });
      await boot();
      for (const k of Object.keys(st)) delete st[k];
      onDone();
    } catch (e) { st.sent = false; st.err = e?.kind || "net"; redraw(); }
  });
}

// the code just set when its envelope couldn't go up (409): the previous code for the next try – only here, gone on
// success, cancel or after IDLE_MS (codehold's ~2 min)
function keepOld(st, code) {
  st.old = code;
  clearTimeout(st.oldTimer);
  st.oldTimer = setTimeout(() => { if (st.old === code) delete st.old; }, IDLE_MS);
}
function wireOwn(root, st, { G, redraw, onDone, onBack }) {
  const a = root.querySelector(".rs-own-a"), b = root.querySelector(".rs-own-b");
  const next = root.querySelector('[data-rs="next"]');
  const show = () => {   // only the lines and the key – the fields keep their focus while typing
    const s = st.strength || { score: 0, ok: false }, same = !!st.a && st.a === st.b;
    const line = root.querySelector(".rs-strength");
    if (line) { line.hidden = !st.a; line.innerHTML = `${bar(s.score)} <span>${esc(tr(T.strength[Math.max(0, Math.min(3, s.score))]))}</span>`; }
    root.querySelector(".rs-weak").hidden = !(st.a && !s.ok);
    root.querySelector(".rs-diff").hidden = !(st.b && !same);
    // locked = dimmed, bright only when it can go (lead 07.11.: selection = brightness; .key.on:disabled stays bright)
    if (next) { next.disabled = !(s.ok && same) || !!st.sent; next.classList.toggle("on", !next.disabled); }
  };
  let asked = 0, refill = false;   // refill: the held code put back after a redraw – never clears the answer's line
  a?.addEventListener("input", async () => {
    st.a = a.value;
    if (!refill) { st.sent = false; st.err = ""; }
    const mine = ++asked;
    const s = st.a ? await (await import("../logic/guard.js")).strength(st.a).catch(() => ({ score: 0, ok: false })) : { score: 0, ok: false };
    if (mine !== asked) return;   // a newer keystroke answered already
    st.strength = { score: s.score || 0, ok: !!s.ok };
    show();
  });
  b?.addEventListener("input", () => { st.b = b.value; if (!refill) { st.sent = false; st.err = ""; } show(); });
  // U2 (lead 11.11.): both rows stay filled across redraws and after an answer that sends them back (memory only)
  hold(b, "rs-own-b"); hold(a, "rs-own-a");
  const nextKey = () => root.querySelector('[data-rs="next"]');
  enterGo(a, nextKey, b); enterGo(b, nextKey);   // A (lead 12.11.): Enter = „Next“ (in the first row: to the second while empty)
  // bug 1 (12.11.): the rows put back after an answer (codehold) must not wipe that answer – the next redraw (any sync
  // state) showed the plain form again: a silent page
  for (const f of [a, b]) if (f?.value && !st.sent) { refill = true; f.dispatchEvent(new Event("input")); refill = false; }
  const on = (k, fn) => root.querySelector(`[data-rs="${k}"]`)?.addEventListener("click", fn);
  on("back", () => { for (const k of Object.keys(st)) if (k !== "later" && k !== "old") delete st[k]; redraw(); });   // back to the choice
  const send = async () => {
    if (!(st.strength?.ok && st.a === st.b)) return;
    const code = st.a;   // the page state drops it; the rows keep it while checked (codehold, memory only)
    delete st.a; delete st.b; delete st.strength;
    st.sent = true; st.err = ""; redraw();
    let done;
    const p = new Promise(r => { done = r; });
    sent("rs-own-a", p); sent("rs-own-b", p);
    try {
      const { A, S, net } = await lib();
      // 3 (Oliver 12.11., PC = web): the same code again – the server checked the old one as always (sig_main), the
      // page says „not changed – that's your code already“, no error
      const old = st.old || null, changed = old ? (old === code ? "same" : true) : false;
      await A.confirmOwn({ G, S, net, code, old });   // one slow run: backup on, envelope, protection code
      await boot();
      for (const k of Object.keys(st)) delete st[k];
      clearHeld("rs-own-a"); clearHeld("rs-own-b");
      onDone(changed);
    } catch (e) {
      if (st.old && ["need_old", "code_wrong", "old_wrong"].includes(e?.kind)) {   // the OLD code was wrong: back to it, filled
        put("rs-old", st.old);
        for (const k of Object.keys(st)) delete st[k];
        return onBack(true);
      }
      if (e?.kind === "code_taken" || e?.kind === "code_taken_half") {   // bug 1: another code – the rows emptied
        clearHeld("rs-own-a"); clearHeld("rs-own-b");
        if (e.kind === "code_taken_half") keepOld(st, code);   // set already: it is the previous one now (RAM, ~2 min)
      }
      st.sent = false; st.err = e?.kind === "weak" ? "weak" : await halfOr(G, e?.kind || "net"); redraw();
    } finally { done(); }
  };
  on("next", send);
}

function genHtml(st) {
  const ok = !!st.code && (st.typed || "").trim().toUpperCase() === last5(st.code);
  return `<h2>${esc(tr(T.title))}</h2>` +
    `<p class="rs-code" translate="no">${esc(blocks(st.code))}</p>` +
    `<div class="rs-keys"><button type="button" class="key" data-rs="copy"${st.code ? "" : " disabled"}>${esc(tr(T.copy))}</button></div>` +
    `<p class="rs-text">${esc(tr(T.why))}</p>` + shareLine() +
    `<label class="rs-field"><span>${esc(tr(T.field))}</span><input class="search" type="text" inputmode="text" autocomplete="off" ` +
    `autocapitalize="characters" spellcheck="false" maxlength="5" value="${esc(st.typed || "")}" placeholder="•••••"></label>` +
    (st.sent && !st.err ? `<p class="rs-note">${esc(tr(T.busy))}</p>` : "") +
    (st.err ? `<p class="rs-note rs-err">${esc(errLine(st.err))} <button type="button" class="pill sm" data-rs="again">${esc(tr(T.again))}</button></p>` + needOldHtml(st) : "") +
    // a new code (Settings): it is in place already – only noting it is asked, no "Back" that would undo nothing
    `<div class="rs-keys">${st.renewed ? "" : `<button type="button" class="key" data-rs="back">${esc(tr(T.back))}</button>`}` +
    `<button type="button" class="key${ok && !st.sent ? " on" : ""}" data-rs="next"${ok && !st.sent ? "" : " disabled"}>${esc(tr(T.next))}</button></div>` +
    (st.renewed || st.later ? "" : `<p class="rs-note">${esc(tr(T.backNote))}</p>`);
}

function wireGen(root, st, { G, redraw, onBack, onDone }) {
  const input = root.querySelector(".rs-field input");
  // typing proves it was written down (lead 06.11.): no paste, no drop into this field
  input?.addEventListener("paste", e => e.preventDefault());
  input?.addEventListener("drop", e => e.preventDefault());
  enterGo(input, () => root.querySelector('[data-rs="next"]'));   // A (lead 12.11.)
  input?.addEventListener("input", () => {
    st.typed = input.value;
    const k = root.querySelector('[data-rs="next"]');
    if (k) { k.disabled = !(st.code && st.typed.trim().toUpperCase() === last5(st.code)) || !!st.sent; k.classList.toggle("on", !k.disabled); }
  });
  const on = (k, fn) => root.querySelector(`[data-rs="${k}"]`)?.addEventListener("click", fn);
  on("copy", () => navigator.clipboard?.writeText(st.code).catch(() => {}));
  on("back", () => { for (const k of Object.keys(st)) if (k !== "later" && k !== "old") delete st[k]; redraw(); });   // the code is dropped – back to the choice
  const send = async () => {
    if (st.renewed) { for (const k of Object.keys(st)) delete st[k]; onDone(); return; }   // renewCode uploaded already
    st.sent = true; st.err = ""; redraw();
    try {
      const { A, S, net } = await lib();
      const old = st.old || null, changed = !!old;
      const ok = await A.confirm({ G, S, net, last5: (st.typed || "").trim().toUpperCase(), old });
      if (!ok) { st.sent = false; redraw(); return; }
      await boot();
      for (const k of Object.keys(st)) delete st[k];
      onDone(changed);
    } catch (e) {
      if (st.old && ["need_old", "code_wrong", "old_wrong"].includes(e?.kind)) { for (const k of Object.keys(st)) delete st[k]; return onBack(true); }
      st.sent = false; st.err = await halfOr(G, e?.kind || "net"); redraw();   // the same code stays valid (ports)
    }
  };
  on("next", send);
  on("again", send);
}

// ---------- existing users in Full Orbit: the card at the top of the Orbit page (lead 06.11.: where it is seen) ----------
let pendingRescue = false;   // "Turn on backup" on the Orbit page: Settings → Data opens with the rescue code page
export const takePending = () => { const p = pendingRescue; pendingRescue = false; return p; };
// Fassung A (A-5): the setup's „No other device to hand?“ jumps to the place in Settings → Data: "code" | "file"
let setupJump = null;
export const jumpFromSetup = what => { setupJump = what; };
export const takeSetupJump = () => { const j = setupJump; setupJump = null; return j; };
// „Set up code“ from Your devices (legal A2: there too): the offer without „Without protection code“
// other devices linked (Oliver 13.11. b): the offer says the first code counts for all of them
export const othersLinked = async () => { try { return !!(await (await import("../logic/syncrunner.js")).deviceList()).others; } catch (e) { return false; } };
export function askSetup(go) { pendingRescue = "later"; go("#/settings/account"); }   // „Koppeln neu“: the account section

export async function cardHtml(G) {
  if (!syncBuilt()) return "";
  const { A } = await lib();
  const s = await A.backupState({ G });
  if (!s.full || s.asked || s.active) return "";   // active: confirmed, without a code or joined by a code (ports)
  return `<div class="orb-card"><p>${esc(tr(CARD))}</p><div class="rs-keys">` +
    `<button type="button" class="key" data-bk="card-on">${esc(accText("ac_create"))}</button>` +
    `<button type="button" class="key" data-bk="card-off">${esc(accText("ac_card_off"))}</button></div></div>`;
}

export function wireCard(root, { G, go, redraw }) {
  root.querySelector('[data-bk="card-on"]')?.addEventListener("click", () => { pendingRescue = true; go("#/settings/account"); });
  root.querySelector('[data-bk="card-off"]')?.addEventListener("click", async () => {
    const { A } = await lib(); await A.declineAsk({ G }); redraw();
  });
}

// ---------- Settings → Online backup (and the existing users' card) – ui: { ask, msg, restore, rescue } ----------
export async function settingsHtml(G, ui) {
  const { A } = await lib();
  const s = await A.backupState({ G });
  if (ui.rescue) return `<h3 class="sec">${esc(tr(T.group))}</h3><div class="st-rescue">${rescueHtml(ui.rescue)}</div>`;
  // restoring with the protection code, data on both sides: the same question as adding a device (PC = web)
  const ask = ui.askBoth;   // read once: Cancel / the answer may clear it while this draw still awaits (restore3 08.11.)
  if (ask) {
    const DL = await import("./devlist-ui.js");
    // its own name, else „Device N“ once its number is known, else nothing (the table says „This device“)
    const myN = Number((await G.get("settings", "sync_my_n").catch(() => null))?.v) || 0;
    await (await import("../logic/nicknames.js")).load().catch(() => null);
    const me = (await G.get("settings", "device_name").catch(() => null))?.v || DL.nickName((await G.get("settings", "sync_my_nick").catch(() => null))?.v) || (myN ? DL.defaultName((await import("../logic/syncdevices.js")).kindOfThis(), myN) : null);
    return `<h3 class="sec">${esc(tr(T.group))}</h3><div class="st-rescue rs-ask3"><p class="rs-text"><b>${esc(t("dl_both"))}</b></p>` +
      DL.compareHtml({ me, other: null, kind: "", here: ask.here, there: ask.there, pick: ask.pick || "", busy: !!ask.busy }) +
      (ask.err ? `<p class="rs-note rs-err">${esc(tr(ask.err))}</p>` : "") + `</div>`;
  }
  if (ui.change) return `<h3 class="sec">${esc(tr(T.group))}</h3><div class="st-rescue"><p class="rs-text"><b>${esc(t("rs_change"))}</b></p>` +
    `<p class="rs-text">${esc(t("rs_change_old"))}</p>` + (ui.change.wrong ? `<p class="rs-note rs-err">${esc(t("rs_old_wrong"))}</p>` : "") +
    `<label class="rs-field"><input class="search rs-old" type="password" autocomplete="off" spellcheck="false"></label>` +
    `<div class="rs-keys"><button type="button" class="key" data-bk="chg-back">${esc(tr(T.back))}</button>` +
    `<button type="button" class="key" data-bk="chg-next">${esc(tr(T.next))}</button></div></div>`;
  if (ui.req) return `<h3 class="sec">${esc(tr(T.group))}</h3><div class="st-rescue">${reqHtml(ui.req)}</div>`;   // „Code verloren?“
  const on = s.active;   // one rule (syncaccount.backupState): joined by a code counts too (performance's T2 finding)
  let h = `<h3 class="sec">${esc(tr(T.group))}</h3>`;
  if (on && s.guard) h += await (await import("./reqnote.js")).noteHtml(G, {}, { here: false });   // another device's request (legal A5, ports): the key leads to Your devices
  if (s.full && !s.asked && !on) h += `<div class="orb-card"><p>${esc(tr(CARD))}</p><div class="rs-keys">` +
    `<button type="button" class="key" data-bk="card-on">${esc(accText("ac_create"))}</button>` +
    `<button type="button" class="key" data-bk="card-off">${esc(accText("ac_card_off"))}</button></div></div>`;
  h += `<button type="button" class="rs-switch${on ? " on" : ""}" data-bk="flip" aria-pressed="${on}"${s.full ? "" : " disabled"}>${esc(t("rs_switch"))}</button>` +
    (s.full && on ? "" : `<p class="rs-note">${esc(tr(s.full ? SETUP_LINE : ONLY_FULL))}</p>`) +
    `<p class="rs-note">${esc(t("rs_scope"))}</p>` +
    // what the protection code covers (legal 07.11.) – greyed outside Full Orbit, with the way there (library: same layout)
    `<p class="rs-note rs-guardwhat${s.full ? "" : " dim"}">${esc(t("rs_guard_what"))}</p>` +
    (s.full ? "" : `<div class="rs-keys"><button type="button" class="key" data-bk="orbit">${esc(t("rs_orbit_go"))}</button></div>`);
  if (ui.guard) return h + guardHtml(ui.guard, T.del, { lost: true });   // a protection code is set: asked before deleting (legal A4)
  // the protection code: this device's own request (legal A5, the date from the server) or "Lost your {key}?" – a
  // request from another device is ports' big line on every page
  if (on && s.guard) {
    // fixed in the group, right above „Lost your code?“ (also while a request runs) – not during the delete question
    if (!ui.ask) h += `<p class="rs-text rs-guardset">${esc(t("rs_guard_set"))}</p>`;
    // after a change (not after a first code), until this section is left (legal 07.11.: mandatory)
    if (!ui.ask && ui.changed) h += `<p class="rs-text rs-changed"><b>${esc(t(ui.changed === "same" ? "rs_same" : "rs_changed"))}</b></p>`;
    const g = await G.get("settings", "sync_guard").catch(() => null), mine = await G.get("settings", "sync_guard_mine").catch(() => null);
    const run = g?.v?.request, until = Number(run?.until) || 0, live = run && (!until || until * 1000 > Date.now());
    const own = mine?.v || ui.mine;   // ui.mine: just sent here (the logic's mark may come with the next exchange)
    // a running request (this device's or another's) stands open, never folded; the rare rest under „Problems with the code?“
    if (own && (live || ui.mine)) h += `<p class="rs-text"><b>${esc(mineLine(until || own.until))}</b></p>`;
    else if (!live && !ui.ask) h += fold("code", t("rs_code_problems"), lostHtml() +
      `<div class="rs-keys"><button type="button" class="key" data-bk="change">${esc(t("rs_change"))}</button></div>`);
  }
  if (ui.ask) return h + `<p class="rs-text">${esc(tr(T.ask))}</p><div class="rs-keys">` +
    `<button type="button" class="key" data-bk="del">${esc(tr(T.del))}</button>` +
    `<button type="button" class="key" data-bk="cancel">${esc(tr(T.cancel))}</button></div>`;   // equal keys, nothing on Enter
  if (ui.msg) h += `<p class="rs-note">${esc(tr(ui.msg))}</p>`;
  // a new code with a protection code set needs the old one (performance 07.11.: need_old; renewCode keeps the old
  // guard) – the key waits for that page (A4), nothing half (lead)
  // syncing without a code (after coupling, or „Without protection code“): set one up now (legal A2, ports' logic sets
  // the first code without an old one)
  if (on && !s.guard) h += `<div class="rs-keys"><button type="button" class="key" data-bk="setup">${esc(tr(T.setup))}</button></div>`;
  if (RENEW_READY && on && s.confirmed) h += `<div class="rs-keys"><button type="button" class="key" data-bk="renew">${esc(tr(T.newCode))}</button></div>` +
    `<p class="rs-note">${esc(tr(T.newNote))}</p>`;
  // restoring only where this device doesn't sync (lead 07.11.: a fresh device, a removed one, sync off) – on a
  // syncing one it would only get in the way
  const syncing = (await G.get("settings", "sync_on").catch(() => null))?.v === true;
  const restore = `<label class="rs-field"><span>${esc(tr(T.restore))}</span><input class="search rs-restore" type="password" autocomplete="off" spellcheck="false" ` +
    `placeholder="${esc(tr(T.restoreField))}"></label>` +   // like guardfield: no value, no form (ports/lead 07.11.)
    `<div class="rs-keys"><button type="button" class="key" data-bk="restore">${esc(tr(T.restore))}</button></div>`;
  // with the backup on here: folded at the end (library/lead 07.11.); otherwise open as before
  // open only on a device that never had an online backup; once it had one (on now, switched off, deleted, synced
  // before) folded at the end (library qtquick 29af5ad7, PC = web)
  const had = on || syncing || (await Promise.all(["sync_backup", "sync_deleted", "sync_ver"].map(id => G.get("settings", id).catch(() => null)))).some(r => r && r.v !== undefined && r.v !== null);
  if (s.full && had) h += fold("restore", t("rs_restore_new"), restore);
  else if (s.full) h += restore;
  h += serverHtml(on);   // the box's end, folded (library); ONE line by the switch (legal 07.11.)
  return h;
}

// the line for a failed call that wasn't the protection code (lead 07.11.): "no connection" only for a real network
// error; restore's {reason} the same way
export function failLine(e) {
  // box a76c5ec (lead 08.11., PC = web): dev/add with a wrong protection code -> 403 guard_wrong, then the growing pause
  const k = e?.kind || e?.reason;
  if (k === "code_wrong") return t("rs_old_wrong");
  if (k === "code_wait") return waitLine(e.retryAfter);
  return { net: T.noNet, busy: T.tooMany, weak: T.weak, nomatch: T.wrong }[failKind(e)] || T.other;
}

export function wireSettings(root, ui, { G, redraw }) {
  const on = (k, fn) => root.querySelector(`[data-bk="${k}"]`)?.addEventListener("click", fn);
  if (ui.rescue) {
    wireRescue(root, ui.rescue, { G, redraw,
      // the server said the current code isn't right: back to its field, the new one dropped (library _wrong_old)
      onBack: async wrongOld => {
        delete ui.rescue;
        if (wrongOld === true) ui.change = { wrong: true };
        else if (wrongOld === "need_old") ui.change = {};   // bug 1: straight to the current code's field
        else if (wrongOld === "lost") { ui.req = {}; await prepareReq(G, ui.req).catch(() => {}); }
        redraw();
      },   // cancelled: no way back kept
      onDone: changed => {
        delete ui.rescue; if (changed === true) ui.changed = true; else if (changed === "same") ui.changed = "same";
        redraw();
      } });
    return;
  }
  if (ui.change) {   // the old code: read once, the field emptied at once – only in RAM until the change is through
    const f = root.querySelector(".rs-old");
    const next = () => { const old = (f?.value || "").trim(); if (!old) return; delete ui.change; ui.rescue = { later: true, old }; redraw(); };
    hold(f, "rs-old");   // U2: [Show], the focus, and back filled when it turns out wrong (put above)
    root.querySelector('[data-bk="chg-next"]')?.addEventListener("click", next);
    f?.addEventListener("keydown", e => { if (e.key === "Enter") next(); });
    root.querySelector('[data-bk="chg-back"]')?.addEventListener("click", () => { delete ui.change; redraw(); });
    return;
  }
  if (ui.req) {
    wireReq(root, ui.req, { G, redraw, onBack: () => { delete ui.req; redraw(); },
      onDone: until => { delete ui.req; ui.mine = { until }; redraw(); } });
    return;
  }
  // another device's request at the top (ports, reqnote.js): its key leads to Your devices, where the field is
  import("./reqnote.js").then(RQ => RQ.wireNote(root, {}, { G, redraw, go: h => import("../router.js").then(r => r.nav.go(h)) }));
  const lost = async () => { ui.guard = null; ui.ask = false; ui.msg = ""; ui.req = {}; await prepareReq(G, ui.req).catch(() => {}); redraw(); };
  if (!ui.guard) wireLost(root, lost);
  wireFolds(root);
  on("orbit", () => import("../router.js").then(r => r.nav.go("#/profile")));
  const others = othersLinked;
  const startRescue = async () => { ui.rescue = { others: await others() }; redraw(); };   // the offer first
  on("change", () => { ui.guard = null; ui.ask = false; ui.msg = ""; ui.changed = false; ui.change = {}; redraw(); });
  on("setup", async () => { ui.guard = null; ui.ask = false; ui.msg = ""; ui.rescue = { later: true, others: await others() }; redraw(); });
  on("card-on", startRescue);
  on("card-off", async () => { const { A } = await lib(); await A.declineAsk({ G }); redraw(); });
  on("flip", async () => {
    const { A } = await lib();
    const s = await A.backupState({ G });
    if (s.active) { ui.ask = true; ui.msg = ""; redraw(); } else await startRescue();
  });
  on("cancel", () => { ui.ask = false; redraw(); });
  const del = async code => {   // the server first (ports): need_code / code_wrong / code_wait change nothing
    ui.ask = false;
    if (ui.guard) ui.guard.busy = true;
    try {
      const { A, S, net } = await lib();
      await A.turnOff({ G, S, net, code });
      ui.guard = null; ui.msg = T.deleted;
    } catch (e) {
      const g = guardState(e);
      if (g) { ui.guard = g; ui.msg = ""; } else { ui.guard = null; ui.msg = failLine(e); }
    }
    redraw();
  };
  on("del", () => del());
  if (ui.guard) wireGuard(root, ui.guard, { onGo: code => del(code), onCancel: () => { ui.guard = null; redraw(); }, onLost: lost });
  on("renew", async () => {   // the new code shown on the rescue page; the old one no longer opens (ports, legal)
    try {
      const { A, net } = await lib();
      ui.rescue = { code: (await A.renewCode({ G, net })).code, renewed: true };
    } catch (e) { ui.msg = failLine(e); }
    redraw();
  });
  const rin = root.querySelector(".rs-restore");
  const finish = async (code, seed, mode, main = null, salt = null) => {   // salt: the ID's, from the envelope (S5)
    try {
      const { A, S, net } = await lib();
      const r = await A.restore({ G, S, net, code, seed, mode, main, salt });
      if (r.ok) { await G.del("settings", "setup_back").catch(() => {}); await boot(); }   // loaded: no way back to the setup
      ui.msg = r.ok ? "" : failLine(r);
    } catch (e) { ui.msg = failLine(e); }
    delete ui.askBoth;
    redraw();
  };
  hold(rin, "rs-restore");   // U2: kept while checked and after a wrong one (memory only); gone when done
  enterGo(rin, () => root.querySelector('[data-bk="restore"]'));   // A (lead 12.11.)
  on("restore", () => sent("rs-restore", restoreNow()));
  async function restoreNow() {
    const code = (rin?.value || "").trim();
    if (!code) return;
    try {
      const { A, S, net } = await lib();
      const c = await A.restoreCheck({ S, net, code });
      if (!c.ok) { ui.msg = failLine(c); return redraw(); }
      // data on both sides: ask first
      // (only the opened identity and the code's key stay in RAM until the answer – never the code; leaveOnline drops them)
      if (c.ask) { ui.msg = ""; ui.askBoth = { seed: c.seed, main: c.main, salt: c.salt, here: c.here, there: c.there }; return redraw(); }
      return finish(code, c.seed, c.mode || "theirs", c.main, c.salt);
    } catch (e) { ui.msg = failLine(e); }
    redraw();
  }
  if (ui.askBoth) {   // the four keys; a choice asks once more as a line (library's „Do it this way?“); Cancel never asks
    for (const b of root.querySelectorAll(".rs-ask3 [data-pick]")) b.addEventListener("click", () => {
      if (!b.dataset.pick) { delete ui.askBoth; return redraw(); }
      ui.askBoth.pick = b.dataset.pick; redraw();
    });
    root.querySelector('.rs-ask3 [data-act="dl-yes"]')?.addEventListener("click", () => {
      const a = ui.askBoth; a.busy = true; redraw();
      finish(null, a.seed, a.pick, a.main, a.salt);
    });
    root.querySelector('.rs-ask3 [data-act="dl-back"]')?.addEventListener("click", () => { ui.askBoth.pick = ""; redraw(); });
  }
}
