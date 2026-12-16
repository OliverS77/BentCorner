// „Alles auf diesem Gerät löschen“ in 0.9.7 (lead/legal 07.11.2026, A7 – only where the sync is built in; the desktop's
// ui/qforget.py choice): two equal keys, nothing preselected – only this device (nothing sent) or everything, online too
// (ports' logic/forget.js: the server first, then here). legal's sentences under the chosen one; with a protection code
// the A4 field (guardfield.js); no connection: with a code nothing is deleted („needs a connection“), without one this
// phone is emptied now and the server part waits (the mark; the next start says so). Two taps on the delete key, no
// pop-up.
//     st: { open, choice: "" | "here" | "all", armed, busy, guard, line, retry } (RAM only)
import { tr, esc, addShared } from "../i18n.js";
import { guardHtml, wireGuard } from "./guardfield.js";

const T = {
  here: "Delete only this device", all: "Delete everything, online too",
  hereWhy: "Deletes your collection and settings on this device. Your other devices, your online backup and your friends stay.",
  // legal 07.11.: always – the app can't know it is the last device
  last: "If this is your last device, your online backup stays on our server for up to 6 months (183 days) and is then deleted – " +
    "without an {key} you can't get to it in that time. If you don't want that, choose “Delete everything, online too”.",
  allWhy: "First deletes your data on our server – online backup, mailbox, shared lists, binders and decks and your ID – the " +
    "address your friends find you by – and then " +   // legal 07.11.: the ID explained
    "the data on this device. You'll need to add friends again afterwards.",
  // legal 10.12.: the other devices empty themselves (box forget -> 410 gone)
  others: "Your other devices are emptied as soon as they're online. A copy stays there for 30 days.",
  // legal 03.11. (the desktop's B_SMALL / BOTH / NO_ID word for word)
  small: "Exceptions: reports are kept for 6 months (180 days), and the server's backups still contain the data, encrypted, for up to 4 weeks (see privacy policy).",
  both: "Your friends will no longer see your shared lists, binders and decks.",
  noId: "There is nothing of yours on the Bent°Corner server.",
  lost: "Device lost or no longer yours? Use “Remove device” on one of your other devices.",
  go: "Delete", sure: "Sure? Tap again to delete",
  busy: "Deleting …",
  needNet: "“Delete everything, online too” needs a connection.",
  failed: "That didn't work – nothing was deleted. Try again later.", again: "Try again",
  offline: "No connection: your collection and settings on this device are deleted; Bent°Corner only keeps the key for " +
    "deleting on the server until that has worked. We'll delete your data on our server as soon as Bent°Corner is online " +
    "again – until then Bent°Corner doesn't set anything new up here. If you uninstall Bent°Corner before that, your data " +
    "on the server is deleted automatically after the periods in the privacy policy.",
  pending: "Your data on our server isn't deleted yet – that happens as soon as there's a connection.",
};
export const TEXTS = T;
// web-own (lead 08.11.): the web app runs on a phone or in a PC browser – „this device“; not from the desktop's export
// (its own lines say „this PC“), so the next tools/export_web_i18n.py run can't turn them back
export const OWN = {
  "Deletes your collection and settings on this device. Your other devices, your online backup and your friends stay.": ["Deletes your collection and settings on this device. Your other devices, your online backup and your friends stay.", "Löscht deine Sammlung und Einstellungen auf diesem Gerät. Deine anderen Geräte, deine Online-Sicherung und deine Freunde bleiben."],
  "First deletes your data on our server – online backup, mailbox, shared lists, binders and decks and your ID – the address your friends find you by – and then the data on this device. You'll need to add friends again afterwards.": ["First deletes your data on our server – online backup, mailbox, shared lists, binders and decks and your ID – the address your friends find you by – and then the data on this device. You'll need to add friends again afterwards.", "Löscht zuerst deine Daten auf unserem Server – Online-Sicherung, Briefkasten, geteilte Listen, Binder und Decks und deine ID – die Adresse, unter der dich Freunde finden – und danach die auf diesem Gerät. Freunde musst du danach neu hinzufügen."],
  "No connection: your collection and settings on this device are deleted; Bent°Corner only keeps the key for deleting on the server until that has worked. We'll delete your data on our server as soon as Bent°Corner is online again – until then Bent°Corner doesn't set anything new up here. If you uninstall Bent°Corner before that, your data on the server is deleted automatically after the periods in the privacy policy.": ["No connection: your collection and settings on this device are deleted; Bent°Corner only keeps the key for deleting on the server until that has worked. We'll delete your data on our server as soon as Bent°Corner is online again – until then Bent°Corner doesn't set anything new up here. If you uninstall Bent°Corner before that, your data on the server is deleted automatically after the periods in the privacy policy.", "Keine Verbindung: Deine Sammlung und Einstellungen auf diesem Gerät sind gelöscht; nur den Schlüssel zum Löschen auf dem Server behält Bent°Corner, bis das geklappt hat. Deine Daten auf unserem Server löschen wir, sobald Bent°Corner wieder eine Verbindung hat – bis dahin richtet Bent°Corner hier nichts Neues ein. Deinstallierst du Bent°Corner vorher, löschen sich deine Daten auf dem Server nach den Fristen in der Datenschutzerklärung von selbst."],
};
OWN["Your other devices are emptied as soon as they're online. A copy stays there for 30 days."] = ["Your other devices are emptied as soon as they're online. A copy stays there for 30 days.", "Deine anderen Geräte werden geleert, sobald sie online sind. Dort bleibt 30 Tage eine Kopie."];
addShared(OWN);

const SHOWN = "bc-forget-offline";   // one line after the reload (sessionStorage – the wipe clears localStorage only)

const lib = () => Promise.all([import("../logic/forget.js"), import("../logic/vaultnet.js"), import("../store.js"),
  import("../logic/guard.js")]).then(([F, V, S, Gd]) => ({ F, net: V.vaultClient(), wipe: S.wipe, mainOf: Gd.mainOf }));

// the lines on top: the server part still waits (the mark) / right after deleting offline (once)
export async function topHtml(G) {
  let h = "";
  try { if (sessionStorage.getItem(SHOWN)) { sessionStorage.removeItem(SHOWN); h += `<p class="why"><b>${esc(tr(T.offline))}</b></p>`; } }
  catch (e) { /* private mode */ }
  const mark = (await G.get("settings", "forget_pending").catch(() => null))?.v;
  if (mark && !h) h += `<p class="why"><b>${esc(tr(T.pending))}</b></p>`;
  return h;
}

// result -> the page's state (forget.everything's answers; ports 07.11.)
export function resultState(r) {
  if (!r || r.ok) return { done: true };
  if (r.offline) return { done: true, offline: true };
  if (r.needNet) return { line: T.needNet, retry: true };
  if (r.mainRequired) return { guard: { need: r.wrong ? "wrong" : "need" } };
  if (r.codeWait) return { guard: { need: "wait", wait: Number(r.codeWait) || 1 } };
  return { line: T.failed, retry: true };   // failed: the server answered, nothing deleted
}

export function forgetHtml(st, { hasId }) {
  const ch = st.choice || "";
  const key = (k, label, on) => `<button type="button" class="key${ch && ch !== k ? " fg-dim" : ""}${ch === k ? " on" : ""}" ` +
    `data-fg="${k}"${on ? "" : " disabled"}>${esc(tr(label))}</button>`;
  const free = !st.busy && !st.guard;
  let h = `<div class="fg"><div class="rs-keys rs-three">${key("here", T.here, free)}${hasId ? key("all", T.all, free) : ""}</div>` +
    `<p class="why">${esc(tr(T.lost))}</p>`;
  if (!hasId) h += `<p class="why">${esc(tr(T.noId))}</p>`;
  if (ch === "here") h += `<p class="why">${esc(tr(T.hereWhy))}</p><p class="why">${esc(tr(T.last))}</p>`;
  if (ch === "all") h += `<p class="why">${esc(tr(T.allWhy))}</p><p class="why">${esc(tr(T.others))}</p><p class="why">${esc(tr(T.small))}</p><p class="why">${esc(tr(T.both))}</p>`;
  if (st.guard) h += guardHtml(st.guard, T.go, { lost: true });
  else if (ch) h += `<button type="button" class="key wide danger" data-fg="go"${st.busy ? " disabled" : ""}>${esc(tr(st.armed ? T.sure : T.go))}</button>`;
  if (st.busy) h += `<p class="why">${esc(tr(T.busy))}</p>`;
  if (st.line) h += `<p class="why">${esc(tr(st.line))}</p>` +
    (st.retry ? `<button type="button" class="pill sm" data-fg="again">${esc(tr(T.again))}</button>` : "");
  return h + `</div>`;
}

// done(): reload after the wipe (like before); onLost: „Lost your code?“ (guardreq.askRequest)
export function wireForget(root, st, { G, redraw, done, onLost }) {
  const box = root.querySelector(".fg");
  if (!box) return;
  const on = (k, fn) => box.querySelector(`[data-fg="${k}"]`)?.addEventListener("click", fn);
  const pick = k => () => { if (st.busy || st.guard) return; st.choice = k; st.armed = false; st.line = ""; st.retry = false; redraw(); };
  on("here", pick("here"));
  on("all", pick("all"));
  let armT = 0;
  const run = async code => {
    st.busy = true; st.line = ""; st.retry = false; if (st.guard) st.guard.busy = true;
    redraw();
    const { F, net, wipe, mainOf } = await lib();
    let r;
    try {
      r = st.choice === "here" ? await F.onlyThisDevice({ G, net, wipe })
        : await F.everything({ G, net, wipe, main: code ? await mainOf(code, (await G.get("settings", "sync_guard").catch(() => null))?.v?.salt) : null });   // S5: the ID salt
    } catch (e) { r = { failed: e?.status || 0 }; }
    st.busy = false;
    const s = resultState(r);
    if (s.done) {
      if (s.offline) try { sessionStorage.setItem(SHOWN, "1"); } catch (e) { /* private mode */ }
      return done();
    }
    st.guard = s.guard || null; st.line = s.line || ""; st.retry = !!s.retry; st.armed = false;
    redraw();
  };
  on("go", () => {   // two taps, no pop-up: the first asks, the second within 4 s deletes
    if (!st.armed) { st.armed = true; redraw(); clearTimeout(armT); armT = setTimeout(() => { if (st.armed) { st.armed = false; redraw(); } }, 4000); return; }
    clearTimeout(armT); st.armed = false;
    run();
  });
  on("again", () => run());
  if (st.guard) wireGuard(box, st.guard, { onGo: code => run(code), onCancel: () => { st.guard = null; redraw(); }, onLost });
}

export const FORGET_TEXTS = Object.values(T);
