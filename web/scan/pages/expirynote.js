// The online backup's expiry warning on the page (legal/lead 07.11.2026, like the desktop's ui/expiryui.py – the rule is
// logic/expiry.js):
//   - Your devices: legal's line at the top in its own frame „Online backup“, bold, the key below – while it applies
//     (also after the start notice was closed); a dot at „Devices“ (profilemenu.js)
//   - at the start: the same line + key as a closable notice at the top – no pop-up: the screens move down by its height;
//     not on the Scan page; once per stage (day 150, day 176, past the date), closed stages kept per expiry date
// The key: in Full Orbit [Sync now] (it touches the vault – the warning goes), else [Switch to Full Orbit] (#/profile).
import { t, esc, addTexts } from "../i18n.js";
import TEXTS from "../i18n/devices.js";
import * as E from "../logic/expiry.js";

addTexts(TEXTS);   // the start notice shows on any page – the texts of Your devices may not be loaded there
// Fassung A (A-10, Oliver 30.11. via Gordon/lead; PC backupui.nocode_notice_due): the protection code isn't offered in the
// setup any more – the tip comes ONCE as this notice (legal's NOCODE_HINT of 13.11., unchanged) with [Set up protection
// code] and ✕; it stays until a code is set up or ✕ is tapped (legal: never gone by itself). Never while the server's
// answer about a code is unknown (sync_guard not read yet – the group may have one).
addTexts({ xn_nocode: ["With an {key} you get your online backup back even if all your devices are broken or gone – up to 6 months (183 days) after the last sync.",
                       "Mit einem {Key} holst du deine Online-Sicherung zurück, auch wenn alle deine Geräte kaputt oder weg sind – bis zu 6 Monate (183 Tage) nach dem letzten Abgleich."],
           xn_close: ["Close", "Schließen"] });
// 0.9.15 d (Oliver 10.12.2026, PC = web: the desktop's backupui.UPDATE_* – the same words): after errors in the first
// starts of a new version, the line „Go back to before the update?“ with one key, ✕ closes it for this update
addTexts({ pu_back: ["Go back to before the update?", "Zurück zum Stand vor dem Update?"],
           pu_back_key: ["Go back", "Zurückholen"],
           pu_damaged: ["The copy from before the update is damaged – nothing was changed.", "Die Kopie vor dem Update ist beschädigt – nichts wurde geändert."],
           pu_failed: ["The data couldn't be restored – your current state is back.", "Die Daten konnten nicht zurückgeholt werden – dein aktueller Stand ist wieder da."] });
export const NOCODE_SEEN = "sync_nocode_hint";
export async function nocodeDue(G) {
  const v = async id => (await G.get("settings", id).catch(() => null))?.v;
  if (!(await fullOrbit(G)) || (await v("sync_backup")) !== true || (await v(NOCODE_SEEN))) return false;
  const g = await v("sync_guard");
  return !!g && g.set === false;
}

const fullOrbit = async G => (await import("../logic/orbit.js")).level(await G.get("settings", "orbit").catch(() => null)) === "full";
const lineOf = e => t(e.stage === 3 ? "dv_exp_after" : "dv_exp_before", { seen: E.day(e.seen), until: E.day(e.until) });

// the key's way: Sync now (the runner boots if it isn't yet) or the Orbit slider
async function act(G, go) {
  if (!(await fullOrbit(G))) return go("#/profile");
  const R = await import("../logic/syncrunner.js");
  await R.boot();
  R.now();
}

// Your devices: "" or the frame (data-xp="go" wired by wireFrame)
export async function frameHtml(G) {
  const e = await E.expiry(G);
  if (!e) return "";
  // in Full Orbit no key (lead 07.11., PC = web): the app syncs by itself on opening and the frame goes by itself;
  // outside it the way into Full Orbit
  const full = await fullOrbit(G);
  return `<h2 class="dv-sec">${esc(t("dv_exp_sec"))}</h2><div class="dv-req dv-exp"><p>${esc(lineOf(e))}</p>` +
    (full ? "" : `<button type="button" class="key wide" data-xp="go">${esc(t("dv_orbit_go"))}</button>`) + `</div>`;
}
export function wireFrame(root, G, go) {
  root.querySelector('.dv-exp [data-xp="go"]')?.addEventListener("click", () => act(G, go));
}

// ---------- the start notice ----------
let box = null, ro = null;
const onScan = () => { const s = document.getElementById("scan"); return !!s && !s.hidden; };
function place() {
  const h = box && !box.hidden ? box.offsetHeight : 0;
  document.documentElement.style.setProperty("--xn", h + "px");
  document.documentElement.classList.toggle("xn", h > 0);
}
// the line about cards missing from a trade (pages/tradefixnote.js): {get() -> {text, keys: [[key, text]]}, act(key)} or
// null. After the crash line and the expiry, before the no-code tip
let trade = null, redraw = () => {};
export function setTradeLine(x) { if (trade === x) return; trade = x; redraw(); }
function showTrade() {
  const b = boxOf(), x = trade, { text, keys } = x.get();
  b.innerHTML = `<p>${esc(text)}</p><div class="xnote-keys">` +
    keys.map(([k, s]) => `<button type="button" class="key small" data-xp="${esc(k)}">${esc(s)}</button>`).join("") +
    `<button type="button" class="key small xnote-x" data-xp="close" aria-label="${esc(t("xn_close"))}" title="${esc(t("xn_close"))}">✕</button></div>`;
  const all = [...b.querySelectorAll("[data-xp]")];
  for (const k of all) k.addEventListener("click", () => {
    for (const o of all) o.disabled = true;   // one tap; act() puts the next line there (or none)
    x.act(k.dataset.xp);
  });
  b.hidden = onScan();
  place();
}
let sync = true;
async function show(G, go) {
  // a crash after the update first (PC: backupui.update_notice_due before the expiry) – also without the sync
  const pre = await preOffer().catch(() => null);
  if (pre) return showPre();
  if (!sync && trade) return showTrade();
  if (!sync) return drop();
  const e = await E.noticeDue(G).catch(() => null);
  if (!e && trade) return showTrade();
  // the expiry first (it is about losing the backup); else the no-code tip (A-10) in the same place
  if (!e && await nocodeDue(G).catch(() => false)) return showNocode(G, go);
  if (!e) { if (box) { box.remove(); box = null; ro?.disconnect(); ro = null; place(); } return; }
  if (!box) {
    box = document.createElement("div");
    box.className = "xnote"; box.setAttribute("role", "status");
    document.body.appendChild(box);
    if ("ResizeObserver" in window) { ro = new ResizeObserver(place); ro.observe(box); }
  }
  const full = await fullOrbit(G);   // in Full Orbit only „close“ (lead 07.11.): it syncs by itself
  box.innerHTML = `<p>${esc(lineOf(e))}</p><div class="xnote-keys">` +
    (full ? "" : `<button type="button" class="key small" data-xp="go">${esc(t("dv_orbit_go"))}</button>`) +
    `<button type="button" class="key small" data-xp="close">${esc(t("dv_exp_close"))}</button></div>`;
  box.querySelector('[data-xp="go"]')?.addEventListener("click", () => act(G, go));
  box.querySelector('[data-xp="close"]').addEventListener("click", async () => {
    await E.noticeClosed(G);
    box?.remove(); box = null; ro?.disconnect(); ro = null; place();
  });
  box.hidden = onScan();
  place();
}

function boxOf() {
  if (!box) {
    box = document.createElement("div");
    box.className = "xnote"; box.setAttribute("role", "status");
    document.body.appendChild(box);
    if ("ResizeObserver" in window) { ro = new ResizeObserver(place); ro.observe(box); }
  }
  return box;
}
function drop() { box?.remove(); box = null; ro?.disconnect(); ro = null; place(); }
// A-10: legal's line + [Set up code] (the known offer in Settings → Data, no pairing code) + ✕; both mark it seen
async function showNocode(G, go) {
  const b = boxOf();
  b.innerHTML = `<p>${esc(t("xn_nocode"))}</p><div class="xnote-keys">` +
    `<button type="button" class="key small" data-xp="code">${esc(t("dl_nocode_setup"))}</button>` +
    `<button type="button" class="key small xnote-x" data-xp="close" aria-label="${esc(t("xn_close"))}" title="${esc(t("xn_close"))}">✕</button></div>`;
  const seen = () => G.put("settings", { id: NOCODE_SEEN, v: true }).catch(() => {});
  b.querySelector('[data-xp="code"]').addEventListener("click", async () => {
    await seen(); drop();
    (await import("./rescue-ui.js")).askSetup(go);
  });
  b.querySelector('[data-xp="close"]').addEventListener("click", async () => { await seen(); drop(); });
  b.hidden = onScan();
  place();
}

// 0.9.15 d: the line after errors in the first starts of a new version – [Go back] is the answer (the line is the
// question, like the PC); it checks the copy first. Damaged or failed: the line goes, the sentence says why (toast)
const preOffer = async () => (await import("../logic/preupdate.js")).offered(await import("../store.js"));
function showPre() {
  const b = boxOf();
  b.innerHTML = `<p>${esc(t("pu_back"))}</p><div class="xnote-keys">` +
    `<button type="button" class="key small" data-xp="back">${esc(t("pu_back_key"))}</button>` +
    `<button type="button" class="key small xnote-x" data-xp="close" aria-label="${esc(t("xn_close"))}" title="${esc(t("xn_close"))}">✕</button></div>`;
  b.querySelector('[data-xp="back"]').addEventListener("click", async ev => {
    ev.currentTarget.disabled = true;
    const [P, S, U] = await Promise.all([import("../logic/preupdate.js"), import("../store.js"), import("../ui.js")]);
    const h = await U.busy("");
    try {
      await P.goBackNow(S);
      location.reload();   // the start again, with the state from before the update
      return;
    } catch (e) {
      console.warn("go back before the update:", e?.message || e);
      P.closeOffer(S);
      drop();
      U.toast(t(e?.name === "Damaged" ? "pu_damaged" : "pu_failed"));
    }
    h();
  });
  b.querySelector('[data-xp="close"]').addEventListener("click", async () => {
    const [P, S] = await Promise.all([import("../logic/preupdate.js"), import("../store.js")]);
    P.closeOffer(S);   // gone for this update; the copy stays in Settings › Data
    drop();
  });
  b.hidden = onScan();
  place();
}

// shell start: once now, again when the sync reports (a sync touches the vault – the warning goes) and on every page
// change (hidden on the Scan page; the Orbit slider may have changed the key)
export function mountNotice(G, go, { sync: on = true } = {}) {
  sync = on;
  const again = () => show(G, go).catch(() => {});
  redraw = again;
  again();
  addEventListener("bc-syncstate", again);
  addEventListener("bc-lang", () => (box ? again() : null));   // a language switch redraws the open notice
  addEventListener("hashchange", () => setTimeout(() => (box ? again() : null), 60));
}
