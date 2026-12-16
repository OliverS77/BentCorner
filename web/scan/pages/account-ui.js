// „Koppeln neu“ – the web faces of the account (PC = web: library's labs/_library/koppel-neu PLAN + bilder k1–k8c,
// lead's changes 08.12.2026; logic: logic/account.js). No pop-ups: every question is a line/area in the page.
//   settingsHtml(ui) / wireSettings(el, ui, redraw)   Settings › {Acc}: none -> „Create {acc}“; created -> the code page
//                                    (big code, red lines, Done, the quiet backup line); on -> code blurred until tapped,
//                                    Copy, New code, the devices (✕ asks in its row), Delete {acc} online (asks below it);
//                                    stale / own code dropped / backed up without a code: their lines on top
//   signinHtml(st) / wireSignin(el, st, {onDone, redraw})   the code field + „Sign in“ (setup „I have an account“, removed „No“);
//                                    both sides have data: the join question in its place (PC joinui.choice_items, Fassung A)
//   lockHtml(st) / wireLock(el, st, redraw)   the whole window: „This device was removed.“ (Yes / No) and „Your {acc}
//                                    was deleted on {name}.“ (Empty / Keep it here) – shown by app.js over everything
// ui (RAM only): {made: code just made, newMade, rmAsk: dev, rmBusy, rmDone: name, delAsk, delDone, err, shown, copied,
//                 busy, keepErr}
import { t, esc, addTexts, getLang } from "../i18n.js";
import TEXTS, { WORD } from "../i18n/account.js";
import { mergeHtml } from "./devlist-ui.js";

addTexts(TEXTS);
const acc = () => { const w = WORD[getLang() === "de" ? "de" : "en"]; return { acc: w[0], Acc: w[1] }; };   // {key}: i18n.js
export const a = (k, v = {}) => t(k, { ...acc(), ...v });
export const acc_ = s => Object.entries(acc()).reduce((x, [k, v]) => x.replaceAll(`{${k}}`, v), s);   // {acc} in a PC text (tr)

const G = async () => { const m = await import("../store.js"); return m.store(m.GLOBAL); };
const S = () => import("../store.js");
const net = async () => (await import("../logic/vaultnet.js")).vaultClient();
const Acc = () => import("../logic/account.js");
const key = (act, label, cls = "", extra = "") => `<button type="button" class="key${cls ? " " + cls : ""}" data-ac="${act}"${extra}>${esc(label)}</button>`;
const p = (txt, cls = "why") => `<p class="${cls}">${esc(txt)}</p>`;
// guard_changed: no error line – the page shows „Your new code is on {name}“ (account.guardChanged)
// key_wait (D, box 429): no error line either – the page shows „Possible again from hh:mm“ (PC: only the time line)
// .143 (Oliver 10.12.): „No connection“ only when there was none (no answer) – anything else: „That didn't work.“
// (before, a local need_old after „Delete online“ said „No connection“, PC = web why_text)
const errLine = e => e?.kind === "orbit" || e?.kind === "guard_changed" || e?.kind === "key_wait" ? ""
  : e?.status === 0 || e?.kind === "net" || e instanceof TypeError ? a("ac_no_net")
  // .144: the box's per-IP pause (429 busy, Retry-After) – the time, not „That didn't work“ (lead 10.12.)
  : e?.kind === "busy" && Number(e?.retryAfter) > 0 ? a("ac_wait", { time: hhmm(Date.now() + Number(e.retryAfter) * 1000) }) : a("ac_sw_err");
// .144 (lead 10.12.): a failed sign-in's line from its reason – only „net“ says „No connection“; a wait with its time
const failLine = r => r?.reason === "net" ? a("ac_no_net")
  : r?.reason === "orbit" ? ""   // the gate held it back: the line above the nav says why, never „no connection“
  : (r?.reason === "busy" || r?.reason === "key_wait" || r?.reason === "code_wait") && (Number(r.until) > 0 || Number(r.retryAfter) > 0)
    ? a("ac_wait", { time: hhmm(Number(r.until) > 0 ? Number(r.until) * 1000 : Date.now() + Number(r.retryAfter) * 1000) })
    : a("ac_sw_err");
// D: a time of day for „again from“ / „comes at“ – ms
const hhmm = ms => new Date(ms).toLocaleTimeString(getLang() === "de" ? "de-DE" : "en-GB", { hour: "2-digit", minute: "2-digit" });
// D: a hint as one line + OK (legal 09.12.: no dialog) – the line may carry a bold name
const hint = (html, act, extra = "") => `<div class="ac-note ac-hint"><p class="why">${html}</p><div class="ac-keys">${key(act, a("ac_ok"), "small", extra)}</div></div>`;
const bold = (k, name, v = {}) => esc(a(k, { ...v, name: "\u0001" })).replace("\u0001", `<b>${esc(name)}</b>`);

// the code: big, monospace, groups of 5 – hidden (not in the DOM at all) until [Show] (0.9.14, lead 10.12.: two keys
// [Show] [Copy] instead of „Tap to show“ on the code). Oliver 10.12. (point 2): hidden = blurred, no dots – the blur
// lies over a stand-in of the same shape, never over the key; a tap on the field does nothing, only the keys act
const STAND_IN = "K7QM2RX4TB9WHC3NP8VD6JF5L";
const standIn = code => String(code || "XXXXX XXXXX XXXXX XXXXX XXXXX").replace(/\S/g, (_, i) => STAND_IN[i % STAND_IN.length]);
const codeBox = (code, shown) => shown
  ? `<div class="ac-code" data-st="shown"><b>${esc(code)}</b></div>`
  : `<div class="ac-code ac-hidden" data-st="hidden"><b aria-hidden="true">${esc(standIn(code))}</b></div>`;
const codeKeys = (ui, withShow) => (withShow ? key(ui.shown ? "hide" : "show", a(ui.shown ? "ac_hide" : "ac_show"), "small") : "") +
  key("copy", a(ui.copied ? "ac_copied" : "ac_copy"), "small");
// legal 09.12.2026: four lines – outside this device · only this code without a device · we can't send it (a must) · 183 days
const red = () => `<div class="ac-red">${p(a("ac_red1"), "ac-redl")}${p(a("ac_red2"), "ac-redl")}${p(a("ac_red_we"), "ac-redl")}${p(a("ac_red3"), "ac-redl")}</div>`;

// a device's name from its registry id (the box's guard.by / deleted_by) – from this device's list, else null
export async function nameByRid(rid) {
  if (!rid) return null;
  const [R, DL] = await Promise.all([import("../logic/syncrunner.js"), import("./devlist-ui.js")]);
  const d = (await R.deviceList().catch(() => ({ devices: [] }))).devices.find(x => x.rid === rid);
  return d ? DL.nameOf(d) : null;
}

// D: something on the page waits for the user – a hint (new device, new key from elsewhere, key new after removing) or
// the key page until „I've noted it“ (the lamp at „Account and devices“, PC: the dot on the tab)
export async function waiting() {
  const A = await Acc(), g = await G(), st = await A.state({ G: g });
  if (st.account !== "on") return false;
  if (st.unnoted || st.renewed || st.keyNew || st.newNote) return true;
  if (typeof A.newDevices !== "function") return false;
  const devs = (await (await import("../logic/syncrunner.js")).deviceList().catch(() => ({ devices: [] }))).devices;
  return (await A.newDevices({ G: g, devices: devs }).catch(() => [])).length > 0;
}

export async function settingsHtml(ui) {
  const A = await Acc(), g = await G();
  const st = await A.state({ G: g });
  let h = "";
  // legal 12.12.2026: Full Orbit without the age answer – nothing is sent, so nothing here may say „syncs“; the sentence
  // with its way to the 13+ block stands on top instead
  const O = await import("../logic/orbit.js");
  const paused = O.needsAge(await g.get("settings", "orbit").catch(() => null), await g.get("settings", "orbit_age").catch(() => null));
  if (paused) h += (await import("./orbitslider.js")).pausedLine();
  // Oliver 11.12.: a success line once – it goes when the page is left (settings.leaveAccount) or at „Create“
  if (ui.delDone) h += `<div class="ac-note">${p(a("ac_del_done"))}</div>`;
  // just made (also own code dropped / a new code): the code page – big code, red lines, „I've noted it“, the quiet line once.
  // Not confirmed yet (legal 09.12.): the same page after a reload too – the code then behind „Show“ like everywhere
  const again = !ui.made && st.unnoted ? await A.code({ G: g }) : "";
  if (ui.made || again) {
    const renew = ui.made ? ui.newMade : st.unnotedNew;
    // PC setup_items (W-D1, legal 09.12.): a new key – also the one that came by itself after „Remove“ – heads „New account
    // key“ with its line on top; the quiet line under „I've noted it“ every time (the PC never marks it seen)
    h += `<h3 class="sec">${esc(a(renew ? "ac_new" : "ac_code"))}</h3>` + (renew ? p(a("ac_new_done"), "why ac-h") : "") +
      `<div class="ac-row">${codeBox(ui.made || again, !!ui.made || !!ui.shown)}${codeKeys(ui, !ui.made)}</div>` +
      red() + `<div class="ac-keys">${key("done", a("ac_noted"), "on")}</div>` + p(a("ac_quiet"));
    return h;
  }
  if (st.account === "none") {
    // the box's hourly lock (429 code_wait) – the key off, only „Possible again from hh:mm“ (like „New key“ below)
    const waitMs = Math.max(Number(st.waitUntil) || 0, Number(ui.waitUntil) || 0) * 1000, blocked = waitMs > Date.now();
    // 0.9.14 (Oliver 12.12. „way B“, legal 12.12.): the page starts with the account alone – the two lines, „Create“ and
    // the row „I have an account ›“. Outside Full Orbit (or without the age answer) both lead to the slim page „Full
    // Orbit“ (orbitHtml – Settings: #/settings/full-orbit, back = this page); nothing reaches the box before both
    // switches are on, and coming back makes nothing by itself – „Create“ checks Full Orbit + age itself, every time.
    // Where there is no such page (the setup's account step – it comes after the Orbit step) the same block opens in place.
    const c = await consent(ui);
    if (ui.si?.join || ui.si?.busy) ui.way = "have";   // the join question waits (also after a reload): its place is open
    // an open place from before, but Full Orbit or the age answer went meanwhile (emptied, left Full Orbit): the clean page again
    if (ui.way && !ui.inPlace && !c.ok && !ui.si?.join) delete ui.way;
    h += `<div class="ac-top">${p(a("ac_top1"))}${p(a("ac_top2"), "why ac-h")}</div>`;
    const wait = (blocked ? p(a("ac_wait_new", { time: hhmm(waitMs) }), "why ac-h") : "") + (ui.err ? p(ui.err, "dv-err") : "");
    if (ui.busy) return h + p(a("ac_creating"), "why ac-busy");
    if (ui.way === "create" && (!c.ok || ui.addOk || ui.addAge)) {
      return h + `<div class="dl-consent ac-consent ac-mkask">${orbitTop()}${c.html}</div>` +
        `<div class="ac-keys">${key("create", a("ac_create"), "on", blocked || !c.ok ? " disabled" : "")}${key("way-no", a("ac_cancel"))}</div>` + wait;
    }
    if (ui.way === "have") return h + await haveHtml(ui, c) + (ui.si?.join ? "" : `<div class="ac-keys">${key("way-no", a("ac_cancel"))}</div>`);
    return h + `<div class="ac-keys">${key("create", a("ac_create"), "on", blocked ? " disabled" : "")}</div>` + wait +
      `<button type="button" class="ac-haverow" data-ac="have-open"><span>${esc(a("ac_have"))}</span><b class="chev" aria-hidden="true">›</b></button>` + moveHtml();
  }
  // off here, the backup kept online (left Full Orbit): its line and „Delete online“ – in every Orbit (legal 08.12.)
  if (st.account === "kept") return h + p(a("ac_leave_stays")) + moveHtml() + delHtml(ui);
  if (st.account !== "on") return h;   // removed / deleted elsewhere: the whole window (lockHtml) says it
  const R = await import("../logic/syncrunner.js"), DL = await import("./devlist-ui.js");
  const devs = (await R.deviceList().catch(() => ({ devices: [] }))).devices;
  // D hints, each one line + OK (legal 09.12.): a device joined (V1, legal e) · another device made a new key (V2, legal f)
  const fresh = typeof A.newDevices === "function" ? await A.newDevices({ G: g, devices: devs }).catch(() => []) : [];
  for (const d of fresh) h += hint(bold("ac_new_dev", DL.nameOf(d)), "dev-ok");
  if (st.renewed) {
    const by = st.renewedBy ? await nameByRid(st.renewedBy) : null;
    h += hint(by ? bold("ac_renewed_by", by) : esc(a("ac_renewed_any")), "renewed-ok");
  }
  // lines on top: a new code made elsewhere · own code dropped · backed up without a code
  if (st.newNote) {   // the new code after the update: until „Got it“ (the code itself only after „View code“)
    const me = (await (await import("../logic/syncrunner.js")).deviceList().catch(() => ({ devices: [] }))).devices.find(d => d.me);
    const name = me ? (await import("./devlist-ui.js")).nameOf(me) : a("ac_another");
    h += `<div class="ac-note ac-upd">${p(a("ac_upd1", { name }), "why ac-h")}${p(a("ac_upd2"), "ac-redl")}` +
      `<div class="ac-keys">${ui.shown ? "" : key("upd-view", a("ac_upd_view"), "on")}${key("upd-ok", a("ac_upd_ok"))}</div></div>`;
  }
  if (st.stale) h += `<div class="ac-note">${p(a("ac_stale"), "why ac-h")}${keepHtml(ui)}</div>`;   // 0.9.15 o: no device name
  if (st.nocode) h += `<div class="ac-note">${p(a("ac_nocode1"), "ac-redl")}${p(a("ac_nocode2"))}<div class="ac-keys">${key("new", a("ac_nocode_key"), "on")}</div></div>`;
  const code = await A.code({ G: g });
  if (code) {
    h += `<h3 class="sec">${esc(a("ac_code"))}</h3><div class="ac-row">${codeBox(code, !!ui.shown)}${codeKeys(ui, true)}</div>`;
  } else if (!st.stale && !st.nocode) {
    h += `<div class="ac-note">${p(a("ac_keep_h"), "why ac-h")}${p(a("ac_keep1"))}${p(a("ac_keep2"))}${keepHtml(ui)}</div>`;
  }
  // D (PC accountui.key_items): after „Remove“ the new key came by itself – or comes at hh:mm (legal c2); a new key at
  // most once an hour – while the box says wait, the key is off and only „Possible again from hh:mm“ (no error line)
  if (ui.rmDone) {
    h += p(a("ac_rm_done", { name: ui.rmDone }), "why ac-h");
    if (st.keyNew && !(st.keyDue > Date.now())) h += p(a("ac_key_new"));
  } else if (st.keyNew) h += hint(esc(a("ac_key_new")), "keynew-ok");
  if (st.keyDue > Date.now()) h += p(a("ac_due", { time: hhmm(st.keyDue) }), "why ac-h");
  const waitMs = Math.max(Number(st.waitUntil) || 0, Number(ui.waitUntil) || 0) * 1000, blocked = waitMs > Date.now();   // the logic's or the last 429's
  h += `<div class="ac-keys">${key("new", a("ac_new"), "", blocked ? " disabled" : "")}</div>` +
    p(blocked ? a("ac_wait", { time: hhmm(waitMs) }) : a("ac_new_line") + " " + a("ac_once_hour"));
  if (ui.busy === "new") h += p("…", "why ac-busy");
  // the devices: this one first, the others with ✕ (asks in its row); syncs by itself from two on – no switch
  h += `<h3 class="sec">${esc(a("ac_devices"))}</h3><div class="ac-devs">`;
  for (const d of devs) {
    const name = DL.nameOf(d), sub = DL.kindLine(d), id = d.me ? "me" : d.dev || "";
    if (ui.edit && ui.edit === id) {   // 0.9.14 (Oliver 10.12.: „Rename“ was not to be found): the field in its row
      h += `<div class="dl-row ac-edit" data-dev="${esc(id)}"><input type="text" class="search ac-name" data-ac-in="name" maxlength="60" ` +
        `autocomplete="off" spellcheck="false" value="${esc(d.name || "")}" placeholder="${esc(DL.nickName(d.nickShown || d.nick) || DL.defaultName(d.kind, d.n))}">` +
        `<div class="dl-keys">${key("name-save", t("dl_save"), "small")}${key("name-no", a("ac_cancel"), "small")}</div></div>`;
      continue;
    }
    // U3 (PC = web, accountui 0.9.14): [Rename] first in every row, always at the same place; empty = the nickname again
    const ren = id && !d.wait ? key("name", t("dl_rename"), "small", ` data-dev="${esc(id)}"`) : "";
    h += `<div class="dl-row" data-dev="${esc(d.dev || "")}"><div class="dl-txt"><span>` +
      (d.me ? esc(a("ac_this", { name: "\u0001" })).replace("\u0001", `<b>${esc(name)}</b>`) : `<b>${esc(name)}</b>${paused ? "" : ` · ${esc(a("ac_syncs"))}`}`) +
      `</span>${sub ? `<span class="dl-sub">${esc(sub)}</span>` : ""}</div>` +
      (d.me || !d.rid ? (ren ? `<div class="dl-keys">${ren}</div>` : "") : `<div class="dl-keys">${ren}<button type="button" class="key small dl-x" data-ac="rm" data-rid="${esc(d.rid)}" data-name="${esc(name)}" ` +
        `aria-label="${esc(a("ac_rm_name", { name }))}" title="${esc(a("ac_rm_name", { name }))}">✕</button></div>`) + `</div>`;
    if (ui.rmAsk === d.rid) {
      h += `<div class="ac-ask">${p(a("ac_rm_ask", { name }), "why ac-h")}${p(a("ac_rm_line"))}` +
        (ui.rmBusy ? p(a("ac_rm_busy", { name }), "why ac-busy")
          : `<div class="ac-keys">${key("rm-go", a("ac_rm"), "danger")}${key("rm-no", a("ac_cancel"))}</div>`) +
        (ui.err ? p(ui.err, "dv-err") : "") + `</div>`;
    }
  }
  h += `</div>`;
  if (devs.length <= 1 && !paused) h += p(a("ac_sync_line"));
  // D: no coupling code any more – a new device signs in with the account key (PC „Add a device“ = ADD_LINE)
  h += `<h3 class="sec">${esc(t("dl_add"))}</h3>${p(a("ac_move1"))}` + swHtml(ui.sw || {});
  return h + moveHtml() + delHtml(ui);
}
// .143 (Oliver 10.12.: a new device signs in with the key, without an account of its own first; PC = web: accountui
// kept_groups „I have an account“): the Full Orbit switches first (13+ and „Understood“, legal 29./30.11. – the same as
// Settings › Your devices did), then legal's line and the key field. Both sides have data: the join question in its place
async function haveHtml(ui, c) {
  const si = ui.si ||= {};
  let h = `<h3 class="sec ac-have-h">${esc(a("ac_have"))}</h3>`;
  if (si.join) return h + `<div class="ac-have">${signinHtml(si)}</div>`;
  c ||= await consent(ui);
  ui.haveOk = c.full;
  if (c.html && (ui.inPlace || !c.ok && !(c.full && !c.ageOk))) h += `<div class="dl-consent ac-consent">${orbitTop()}${c.html}</div>`;   // only where the Full Orbit page is missing (setup)
  return h + p(a("ac_signin_line")) + `<div class="ac-have">${signinHtml({ ...si, off: !c.ok })}</div>`;
}
// legal 12.12., word for word, one text for both ways: why (bold) and what Full Orbit includes
const orbitTop = (id = false) => `<p class="why ac-h">${esc(a(id ? "ac_orbit_need_id" : "ac_orbit_need"))}</p><p class="why">${esc(a("ac_orbit_line"))}</p>`;
// The slim page „Full Orbit“ (way B): legal's two lines, the switches (consent), then „Full Orbit is on.“ and „Back to
// the account“ – the key is always there and makes nothing; the switches are this visit's (ui.add…, never on beforehand)
// from: "id" – reached from „Take an ID“ (FULL_ORBIT_PAGE_ID): legal's first line for it and the key „Back“
export async function orbitHtml(ui, { from = null } = {}) {
  // from "age" (orbit.AGE_PAGE): already in Full Orbit, only the age is missing – the block carries legal's sentence,
  // no line about an account in front; „Back“
  const c = await consent(ui), id = from === "id", age = from === "age";
  return `<div class="ac-orbit">${age ? "" : orbitTop(id)}${c.html}${c.ok ? p(a("ac_orbit_on"), "ac-orbit-on") : ""}` +
    `<div class="ac-keys">${key("orbit-back", a(id || age ? "ac_orbit_back_id" : "ac_orbit_back"), c.ok ? "on" : "")}</div></div>`;
}
export function wireOrbit(el, ui, { redraw, back }) {
  for (const sw of el.querySelectorAll("input[data-add]")) sw.addEventListener("change", async () => { await haveSwitch(ui, sw.dataset.add, sw.checked); redraw(); });
  el.querySelector('[data-ac="orbit-back"]')?.addEventListener("click", back);
}
// the Full Orbit switches of this visit, the same block for „Create“ and „I have an account“ (legal 12.12.):
//   outside Full Orbit: 13+ (only without the age answer) and „Understood“ (joinHtml) – both on switch Full Orbit on
//   Full Orbit without the age answer: the 13+ block alone (ageLaterHtml) – the switch stores the Yes only
// ok: Full Orbit is on and the age answered – only then „Create“ may reach the box
async function consent(ui) {
  const O = await import("../logic/orbit.js"), g = await G();
  const full = O.level(await g.get("settings", "orbit").catch(() => null)) === "full";
  const ageOk = O.ageOk(await g.get("settings", "orbit_age").catch(() => null));
  const { joinHtml, ageLaterHtml } = await import("./orbitslider.js");
  const html = full && !ui.addOk ? (ageOk && !ui.addAge ? "" : ageLaterHtml({ ageTick: !!ui.addAge, attr: "data-add" }))
    : joinHtml({ askAge: !ageOk || !!ui.addAge, ageTick: !!ui.addAge, understood: !!ui.addUnd, attr: "data-add" });
  return { full, ageOk, ok: full && ageOk, html };
}
// „Cancel“: the place closes. Only where the switches stood in place (ui.inPlace – no Full Orbit page) they go off
// again and the level of before comes back (haveSwitch); the age answer stays (the device's, asked only once).
// Way B: Full Orbit was switched on on its own page – it stays, like every Orbit setting.
async function closeWay(ui) {
  if (ui.inPlace) { if (ui.addUnd) await haveSwitch(ui, "ok", false); for (const k of ["addAge", "addUnd", "addOk", "addPrev"]) delete ui[k]; }
  for (const k of ["way", "inPlace", "err"]) delete ui[k];
  ui.si = {};
}
// both switches on: Full Orbit now (the level before kept); one off again: that level back while nothing syncs (PC consent_items)
async function haveSwitch(ui, which, on) {
  const O = await import("../logic/orbit.js"), g = await G();
  if (which === "age") { ui.addAge = on; if (on) await g.put("settings", O.withAge()); }
  else ui.addUnd = on;
  const rec = await g.get("settings", "orbit").catch(() => null);
  const ageOk = O.ageOk(await g.get("settings", "orbit_age").catch(() => null));
  if (ui.addUnd && (ui.addAge || ageOk)) {
    if (O.level(rec) !== "full") { ui.addPrev = O.level(rec); await g.put("settings", O.choose(rec, "full")); dispatchEvent(new Event("bc-orbit")); }
    ui.addOk = true;
  } else if (ui.addOk) {
    ui.addOk = false;
    const syncing = (await g.get("settings", "sync_on").catch(() => null))?.v === true;
    if (ui.addPrev && ui.addPrev !== "full" && !syncing) { await g.put("settings", O.choose(rec, ui.addPrev)); dispatchEvent(new Event("bc-orbit")); }
    ui.addPrev = null;
  }
}
// Switching to another account (Oliver 10.12., konto-wechseln.md, PC = web): a quiet link under „Add a device“ that
// opens in place – the key, then ONE step: legal's sentence (only device / other devices) and three keys, the small lines
function swHtml(sw) {
  if (!sw.open) return `<p class="ac-swrow"><button type="button" class="ac-swlink" data-ac="sw-open">${esc(a("ac_sw_link"))}</button></p>`;
  if (sw.busy === "go") return `<div class="ac-ask ac-sw">${p(a("ac_sw_busy"), "why ac-busy")}</div>`;
  if (sw.ask) {
    return `<div class="ac-ask ac-sw">${p(a(sw.only ? "ac_sw_only" : "ac_sw_others"), "why ac-h")}` +
      `<div class="ac-keys ac-swkeys">${key("sw-merge", a("ac_sw_merge"), "on")}${key("sw-theirs", a("ac_sw_theirs"))}${key("sw-no", a("ac_cancel"))}</div>` +
      ["ac_sw_s1", "ac_sw_s2", "ac_sw_s3"].map(k => p(a(k), "why ac-small")).join("") +
      (sw.err ? p(a(sw.err), "dv-err") : "") + `</div>`;
  }
  return `<div class="ac-ask ac-sw"><div class="ac-row"><input type="text" class="search ac-in" data-ac-in="sw" autocomplete="off" ` +
    `spellcheck="false" autocapitalize="characters" placeholder="XXXXX XXXXX XXXXX XXXXX XXXXX"${sw.busy ? " disabled" : ""}></div>` +
    `<div class="ac-keys">${key("sw-check", a("ac_signin"), "on", sw.busy ? " disabled" : "")}${key("sw-no", a("ac_cancel"))}</div>` +
    (sw.busy ? p(a("ac_signing"), "why ac-busy") : sw.err ? p(a(sw.err), "dv-err") : "") + `</div>`;
}
// „Moving to another device“ (library 09.12., PC = web): folded at the bottom, right above „Delete account online“
// Oliver 10.12. (point 3): four lines, „backup“ a link in the sentence (to Settings › Data – in the app, no ↗)
const BK = "\u0001";
const backupLine = () => `<p class="why">${esc(a("ac_mv_none", { backup: BK })).replace(BK,
  `<a class="ac-link" href="#/settings/data">${esc(a("ac_mv_backup"))}</a>`)}</p>`;
const moveHtml = () => `<details class="rs-fold ac-move"><summary>${esc(a("ac_move"))}</summary><div class="rs-fold-in">` +
  p(a("ac_mv_acc")) + backupLine() + p(a("ac_move_give")) + p(a("ac_mv_once")) + `</div></details>`;
// Delete {acc} online: at the very bottom, asks below the key (legal 08.12.: what happens, in short lines)
const delHtml = ui => ui.delAsk
  ? `<div class="ac-ask ac-del">${p(a("ac_del_ask"), "why ac-h")}` +
    // Oliver 11.12.: „This device keeps everything.“ bold – the same words
    ["ac_del1", "ac_del2", "ac_del3", "ac_del4", "ac_del5"].map(k => p(a(k))).join("") + `<p class="why"><b>${esc(a("ac_del6"))}</b></p>` +
    (ui.busy === "del" ? p("…", "why ac-busy") : `<div class="ac-keys">${key("del-go", a("ac_del_key"), "danger")}${key("del-no", a("ac_cancel"))}</div>`) +
    (ui.err ? p(ui.err, "dv-err") : "") + `</div>`
  : `<div class="ac-keys ac-delrow">${key("del", a("ac_del"), "danger")}</div>`;
const keepHtml = ui => `<div class="ac-row"><input type="text" class="search ac-in" data-ac-in="keep" autocomplete="current-password" ` +
  `spellcheck="false" autocapitalize="characters" placeholder="XXXXX XXXXX XXXXX XXXXX XXXXX">${key("keep", a("ac_save"), "small on")}</div>` +
  (ui.keepErr ? p(a("ac_wrong"), "dv-err") : "");   // no „Forgot it?“ link: „New code“ stands right below (lead 08.12., PC the same)

export function wireSettings(el, ui, redraw, { onDone = null, toOrbit = null } = {}) {
  { const f = el.querySelector('[data-ac-in="keep"]'); if (f && ui.keepErr && ui.keepTyped) f.value = ui.keepTyped; }   // U2
  // the rename field: what was typed survives a redraw (a sync tick), Enter saves – empty = the nickname again (lead 10.12.)
  const nameIn = el.querySelector('[data-ac-in="name"]');
  if (nameIn) {
    if (ui.typed != null) nameIn.value = ui.typed;
    nameIn.oninput = () => { ui.typed = nameIn.value; };
    nameIn.onkeydown = e => { if (e.key === "Enter") saveName(); };
  }
  async function saveName() {
    const v = el.querySelector('[data-ac-in="name"]')?.value ?? ui.typed ?? "";
    const dev = ui.edit;
    ui.edit = null; ui.typed = null;
    try { await (await import("../logic/syncrunner.js")).renameDevice(dev === "me" ? null : dev, v); }
    catch (e) { console.info("rename:", e?.status ?? e?.kind ?? e); }
    redraw();
  }
  // .143 „I have an account“: the Full Orbit switches and the key field (the field's text survives a redraw – memory only)
  for (const sw of el.querySelectorAll("input[data-add]")) sw.addEventListener("change", async () => { await haveSwitch(ui, sw.dataset.add, sw.checked); redraw(); });
  const hv = el.querySelector(".ac-have");
  if (hv) {
    const si = ui.si ||= {};
    const f = hv.querySelector('[data-ac-in="signin"]');
    if (f && si.draft && !si.busy) f.value = si.draft;
    f?.addEventListener("input", () => { si.draft = f.value; });
    wireSignin(hv, si, { onDone: () => { ui.si = {}; for (const k of ["way", "addAge", "addUnd", "addOk", "addPrev"]) delete ui[k]; redraw(); }, redraw });
  }
  // the switch (logic/accswitch.js): the key typed stays only in its field (a wrong one: set again after the redraw)
  { const f = el.querySelector('[data-ac-in="sw"]'); if (f && ui.sw?.typed) f.value = ui.sw.typed; }
  const swClick = async k => {
    const W = await import("../logic/accswitch.js"), sw = ui.sw ||= {};
    if (k === "sw-open") { ui.sw = { open: true }; return redraw(); }
    if (k === "sw-no") { W.cancel(); ui.sw = {}; return redraw(); }
    if (k === "sw-check") {
      const v = el.querySelector('[data-ac-in="sw"]')?.value || "";
      Object.assign(sw, { busy: "check", err: "", typed: v }); redraw();
      let r;
      try { r = await W.check({ G: await G(), net: await net(), code: v }); } catch (e) { r = { result: "error" }; }
      sw.busy = null;
      if (r.result === "ask") { Object.assign(sw, { ask: true, only: !!r.only, typed: "" }); return redraw(); }
      sw.err = { wrong: "ac_wrong", same: "ac_sw_same", offline: "ac_sw_net" }[r.result] || "ac_sw_err";   // the key: drawn in the language of the moment
      return redraw();
    }
    if (k === "sw-merge" || k === "sw-theirs") {
      Object.assign(sw, { busy: "go", err: "" }); redraw();
      let r;
      try { r = await W.go({ G: await G(), S: await S(), net: await net(), kind: k === "sw-merge" ? "merge" : "theirs" }); }
      catch (e) { console.info("switch:", e?.status ?? e?.kind ?? e?.message ?? e); r = { result: "error" }; }
      if (r.result === "ok") { location.reload(); return; }   // the whole app anew, in the other account
      sw.busy = null;
      if (r.result === "none") { ui.sw = { open: true }; return redraw(); }
      sw.err = { copy: "ac_sw_copy", offline: "ac_sw_net", wrong: "ac_wrong" }[r.result] || "ac_sw_err";
      if (r.result === "wrong") sw.ask = false;
      return redraw();
    }
  };
  const run = async (busy, fn) => {
    ui.busy = busy; ui.err = ""; redraw();
    try { await fn(); } catch (e) {
      console.info("account:", e?.status ?? e?.kind ?? e?.message ?? e); ui.err = errLine(e);
      // the box's 429 code_wait (performance 817e077c): .until in s, else now + .retryAfter – „Possible again from hh:mm“
      if (e?.kind === "key_wait") ui.waitUntil = Number(e.until) > 0 ? Number(e.until) : Math.floor(Date.now() / 1000) + (Number(e.retryAfter) || 3600);
    }
    ui.busy = null; redraw();
  };
  el.onclick = async ev => {
    const b = ev.target.closest("[data-ac]");
    if (!b || b.disabled || b.closest(".ac-have")) return;   // the key field has its own wiring (wireSignin)
    const k = b.dataset.ac, A = await Acc(), g = await G();
    if (k === "show") { ui.shown = true; return redraw(); }
    if (k.startsWith("sw-")) return swClick(k);
    if (k === "name") { ui.edit = b.dataset.dev; ui.typed = null; ui.rmAsk = null; return redraw(); }
    if (k === "name-no") { ui.edit = null; return redraw(); }
    if (k === "name-save") return saveName();
    if (k === "hide") { ui.shown = false; return redraw(); }
    if (k === "copy") {
      const c = ui.made || await A.code({ G: g });
      try { await navigator.clipboard.writeText(c); ui.copied = true; setTimeout(() => { ui.copied = false; redraw(); }, 2000); } catch (e) { /* no clipboard */ }   // PC: COPIED_MS
      return redraw();
    }
    if (k === "done") { await A.noted(g); ui.made = null; ui.newMade = false; ui.shown = false; return onDone ? onDone() : redraw(); }
    const joined = async () => (await import("../logic/orbit.js")).isJoined(g);   // Full Orbit + the age answer (legal 12.12.)
    if (k === "have-open") { ui.err = ""; if (toOrbit && !(await joined())) return toOrbit(); ui.way = "have"; ui.inPlace = !toOrbit; return redraw(); }
    if (k === "way-no") { await closeWay(ui); return redraw(); }
    if (k === "create") {   // legal 12.12.: never to the box before Full Orbit is on and the age answered – the switches first
      if (!(await joined())) { ui.err = ""; if (toOrbit) return toOrbit(); ui.way = "create"; ui.inPlace = true; return redraw(); }
      ui.delDone = false;
    }
    if (k === "create") return run("create", async () => { ui.made = (await A.create({ G: g, S: await S(), net: await net() })).code; for (const x of ["way", "addAge", "addUnd", "addOk", "addPrev"]) delete ui[x]; startSync(); });
    if (k === "new") return run("new", async () => { ui.made = (await A.newCode({ G: g, net: await net() })).code; ui.newMade = true; ui.blink = false; ui.rmDone = null; });
    if (k === "keep") {
      const v = el.querySelector('[data-ac-in="keep"]')?.value || "";
      ui.keepErr = false; ui.keepTyped = "";
      // U2 (lead 11.11.): a wrong code stays in its own field to fix a typo – in memory only, set after the redraw, never in the HTML
      return run("keep", async () => { if ((await A.keepCode({ G: g, net: await net(), code: v })) !== "ok") { ui.keepErr = true; ui.keepTyped = v; } });
    }
    if (k === "rm") { ui.rmAsk = b.dataset.rid; ui.rmName = b.dataset.name; ui.rmDone = null; ui.err = ""; return redraw(); }
    if (k === "rm-no") { ui.rmAsk = null; return redraw(); }
    if (k === "rm-go") {
      ui.rmBusy = true; redraw();
      try { await A.removeDevice({ G: g, net: await net(), id: ui.rmAsk }); ui.rmDone = ui.rmName; ui.rmAsk = null; }   // D: the new key comes by itself (legal c)
      catch (e) { console.info("remove:", e?.status ?? e?.kind ?? e); ui.err = errLine(e); }
      ui.rmBusy = false; return redraw();
    }
    // D hints: OK marks them seen on this device (settings, never in the sync)
    if (k === "dev-ok") return (async () => { const devs = (await (await import("../logic/syncrunner.js")).deviceList().catch(() => ({ devices: [] }))).devices; await A.newDevicesSeen({ G: g, devices: devs }); redraw(); })();
    if (k === "renewed-ok") return (async () => { await (await import("../logic/keyshare.js")).renewedSeen({ G: g }); redraw(); })();
    if (k === "keynew-ok") return (async () => { await A.keyNewSeen(g); redraw(); })();
    if (k === "upd-view") { ui.shown = true; return redraw(); }
    if (k === "upd-ok") return (async () => { await A.noteSeen(g); ui.shown = false; redraw(); })();
    if (k === "del") { ui.delAsk = true; ui.err = ""; return redraw(); }
    if (k === "del-no") { ui.delAsk = false; return redraw(); }
    if (k === "del-go") return run("del", async () => { await A.deleteOnline({ G: g, S: await S(), net: await net() }); ui.delAsk = false; ui.delDone = true; });
  };
}

// ---------- signing in: the setup's „I have an account“ and the removed device's „No“ ----------
export function signinHtml(st = {}) {
  // D (lead 09.12., PC = web d337c8f7): this device and the account both have data – [Merge] / „Don't merge ›“ [Cancel]
  // instead of the field (account.joinHold: survives a reload); nothing changed here or at the box before the answer
  if (st.join) return `<div class="ac-signin ac-join">${mergeHtml({ ...st.join, busy: !!st.joinBusy, no: !!st.joinNo, err: st.joinErr || "" })}</div>`;
  return `<div class="ac-signin"><h3 class="sec">${esc(a("ac_code"))}</h3><div class="ac-row">` +
    `<input type="text" class="search ac-in" data-ac-in="signin" autocomplete="current-password" spellcheck="false" ` +
    `autocapitalize="characters" placeholder="XXXXX XXXXX XXXXX XXXXX XXXXX"${st.busy ? " disabled" : ""}>` +
    `<button type="button" class="key on" data-ac="signin"${st.busy || st.off ? " disabled" : ""}>${esc(a("ac_signin"))}</button></div>` +
    (st.busy ? p(a("ac_signing"), "why ac-busy") : st.wrong ? p(a("ac_wrong"), "dv-err") : st.err ? p(st.err, "dv-err") : "") + `</div>`;
}
// the account is on now (created or signed in): the sync starts at once – before (D, 09.12.) it waited for the next app
// start, the old coupling booted it itself (devices.js couple)
const startSync = () => import("../logic/syncrunner.js").then(R => R.boot()).catch(e => console.info("sync start:", e?.message || e));
export function wireSignin(el, st, { onDone, redraw }) {
  // U2: after a wrong code it stays in its own field (memory only, set here – never in the HTML)
  { const f = el.querySelector('[data-ac-in="signin"]'); if (f && st.wrong && st.typed) f.value = st.typed; }
  const go = async () => {
    // the Enter key honours the dimmed „Sign in“ (switches not on yet, or busy) – `off` lives in the HTML, not in st
    if (st.busy || el.querySelector('[data-ac="signin"]')?.disabled !== false) return;
    const v = el.querySelector('[data-ac-in="signin"]')?.value || "";
    Object.assign(st, { busy: true, wrong: false, err: "", typed: v }); redraw();
    let r;
    try { r = await (await Acc()).signin({ G: await G(), S: await S(), net: await net(), code: v }); }
    catch (e) { r = { result: "error", reason: "error" }; console.info("signin:", e?.status ?? e?.kind ?? e); }
    st.busy = false;
    if (r.result === "ok") { st.typed = ""; startSync(); return onDone(); }
    if (r.result === "join") { st.typed = ""; st.join = await (await Acc()).joinHold({ G: await G() }); st.joinErr = ""; st.joinNo = false; return redraw(); }
    if (r.result === "wrong") st.wrong = true; else st.err = failLine(r);
    redraw();
  };
  el.querySelector('[data-ac="signin"]')?.addEventListener("click", go);
  el.querySelector('[data-ac-in="signin"]')?.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  // the question waits from before (a reload, another page): shown again – read at every wiring (one settings read),
  // drawn only into the field still on the page (the page may have been drawn anew meanwhile: its own wiring reads too)
  if (!st.join && !st.busy) {
    G().then(async g => { const h = await (await Acc()).joinHold({ G: g }); if (h && !st.join && el.isConnected) { st.join = h; redraw(); } }).catch(() => {});
  }
  const answer = async kind => {
    Object.assign(st, { joinBusy: kind === "merge", joinErr: "" }); redraw();
    let r;
    try { r = await (await Acc()).joinAnswer({ G: await G(), S: await S(), net: await net(), kind }); }
    catch (e) { r = { result: "error" }; console.info("join:", e?.status ?? e?.kind ?? e); }
    st.joinBusy = false;
    if (r.result === "ok") { st.join = null; startSync(); return onDone(); }
    if (r.result === "cancelled" || r.result === "none") { st.join = null; st.joinNo = false; return redraw(); }
    if (r.result === "wrong") { st.join = null; st.wrong = true; return redraw(); }   // the key changed meanwhile: type it again
    st.joinErr = r.result === "aside" ? t("dv_e_other") : a("ac_no_net");   // the question stays
    redraw();
  };
  el.querySelector('.ac-join [data-act="jm-go"]')?.addEventListener("click", () => answer("merge"));
  el.querySelector('.ac-join [data-act="jm-cancel"]')?.addEventListener("click", () => answer(""));
  el.querySelector(".ac-join .dl-jm-no")?.addEventListener("toggle", e => { st.joinNo = e.target.open; });
}

// ---------- the whole window: removed here / deleted on another device ----------
export async function lockState() {
  const A = await Acc(), g = await G();
  const st = await A.state({ G: g });
  // .143 (Oliver 10.12., legal's wording via lead; PC = web): deleted on another device – no question any more. Emptied
  // now (the copy first, 30 days under Settings › Data), then the window only says so. The name before the wipe
  if (st.account === "deleted_elsewhere") {
    const byName = await nameByRid(st.by);
    try { await A.emptyAfterDelete({ G: g, S: await S(), byName }); }
    catch (e) { console.info("emptied after delete:", e?.message || e); return null; }   // the copy couldn't be written: nothing went – again at the next start
    return { account: "deleted_note", byName };
  }
  if (st.account === "deleted_note") return { ...st, byName: await A.deletedByName(g) };
  if (st.account !== "removed") return null;
  return { ...st, byName: await nameByRid(st.by) };
}
export function lockHtml(st, ui = {}) {
  let h = `<div class="ac-lock" role="alertdialog" aria-modal="true">`;
  if (st.account === "removed") {
    h += `<h2>${esc(a("ac_removed"))}</h2>`;
    if (ui.no || st.removedNo) h += p(a("ac_again")) + signinHtml(ui.signin || {}) + `<div class="ac-keys">${key("lock-back", a("ac_back"))}</div>`;
    else if (ui.yes) h += p(a("ac_fresh1")) + p(a("ac_fresh2")) + p(a("ac_copy30")) + `<div class="ac-keys">${key("lock-reset", a("ac_reset"), "danger")}${key("lock-back", a("ac_back"))}</div>`;
    else h += p(a("ac_was_you"), "why ac-h") + `<div class="ac-keys ac-two">${key("lock-yes", a("ac_yes"))}${key("lock-no", a("ac_no"))}</div>`;
  } else {   // .143: emptied already – legal's two lines and OK (no question)
    h += `<h2>${esc(a("ac_gone_h", { name: st.byName || a("ac_another") }))}</h2>${p(a("ac_gone_done"), "why ac-h")}` +
      `<div class="ac-keys">${key("lock-ok", a("ac_ok"), "on")}</div>`;
  }
  if (ui.err) h += p(ui.err, "dv-err");
  return h + `</div>`;
}
export function wireLock(el, st, ui, redraw, done) {
  el.onclick = async ev => {
    const b = ev.target.closest("[data-ac]");
    if (!b || b.disabled) return;
    const k = b.dataset.ac, A = await Acc(), g = await G();
    if (k === "lock-yes") { ui.yes = true; return redraw(); }
    if (k === "lock-no") { await A.removedAnswer({ G: g, S: await S(), yes: false }); ui.no = true; ui.signin = {}; return redraw(); }
    if (k === "lock-back") { ui.yes = false; return redraw(); }
    if (k === "lock-ok") { await A.deletedNoteSeen(g); return done("setup"); }   // .143: the first start (this device is empty)
    try {
      if (k === "lock-reset") { await A.removedAnswer({ G: g, S: await S(), yes: true }); return done("setup"); }
      if (k === "lock-empty") { await A.emptiedAnswer({ G: g, S: await S(), empty: true }); return done("setup"); }
      if (k === "lock-keep") { await A.emptiedAnswer({ G: g, S: await S(), empty: false }); return done("keep"); }
    } catch (e) { console.warn("lock:", e); ui.err = a("ac_no_net"); redraw(); }
  };
  if (ui.no || st.removedNo) {
    ui.signin ||= {};
    wireSignin(el, ui.signin, { onDone: () => done("signedin"), redraw });
  }
}

// shown by app.js at the start and on the sync's news (bc-syncstate): over everything, no navigation (library's 6/7c:
// in the build a whole window). Every answer reloads the page – Reset / Empty lead into the setup.
let lockEl = null, lockBusy = null;
// one window only: the start and the sync's news may ask at once – both waited for lockState and each put up its own
// window (found 09.12. with the join question: the answer went into the lower one, the upper one still asked „Warst du das?“)
export function showLock() {
  if (lockEl?.isConnected) return Promise.resolve(true);
  return (lockBusy ||= openLock().finally(() => { lockBusy = null; }));
}
async function openLock() {
  const st = await lockState().catch(() => null);
  if (!st || lockEl?.isConnected) return !!st;
  const ui = {};
  lockEl = document.createElement("div");
  lockEl.className = "ac-veil";
  document.body.append(lockEl);
  const redraw = () => { lockEl.innerHTML = lockHtml(st, ui); wireLock(lockEl, st, ui, redraw, () => location.replace(location.pathname + location.search)); };
  lockRedraw = redraw;
  redraw();
  return true;
}
let lockRedraw = null;
export function relangLock() { if (lockEl?.isConnected) lockRedraw?.(); }   // app.js relang: the window in the new language
if (typeof document !== "undefined" && document.head && !document.querySelector?.('link[data-page="account"]'))   // tests: a bare document
  document.head.insertAdjacentHTML("beforeend", '<link rel="stylesheet" href="./css/account.css" data-page="account">');
