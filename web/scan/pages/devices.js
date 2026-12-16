// Your devices (Sync W4 – only the sync test version, logic/buildflags.js SYNC_TEST; lead 06.11.2026): the phone side of
// the desktop's Settings → Your devices. D „one account key“ (Oliver/legal 09.12.2026): no coupling code any more – a new
// device signs in with the account key (account-ui.js). The states set aside can be brought back (two taps, like
// "Delete everything"). Signed in: the list, turning it off on this phone.
//   #/devices
import { esc, t, tr, getLang } from "../i18n.js";
import { blockReload } from "../update.js";
import { SYNC } from "../logic/buildflags.js";
import { guardHtml, guardState, wireGuard, failKind } from "./guardfield.js";
import * as RQ from "./reqnote.js";
import * as AT from "./asidetickets.js";
import * as XP from "./expirynote.js";
import { joinHtml as orbitSwitches } from "./orbitslider.js";
import { a as accT } from "./account-ui.js";

let ctx = null, root = null;
// Fassung A „Add a device“ outside Full Orbit (PC qsync full_ok/consent_items): this visit's switches (13+, „Understood“ –
// never on beforehand), whether they switched Full Orbit on here (ok) and the level of before; allowed = may the box talk
// to the server (drawn state, the code field reads it)
let addAge = false, addUnd = false, addOk = false, addPrev = null, addAllowed = false;
// D: this device joins an account with the account key (the sign-in field under „I have an account“) – RAM only
let addSignin = {};
let done = "";
let gate = { need: false, msg: "", busy: false };
let fx = { step: "" }, fxDone = false;
let guardOn = false;   // A2: the ID has a protection code (drawn state)   // „A foreign device with your ID“ (foreign-ui.js): the frame's state, the done line   // the test instance's access code missing (lead 07.11.)
// turning off (lead/legal 07.11.): null, or the last device's question {mode: "ask" | "nocode", busy, err}
let off = null;
// „Gerät entfernen“ (legal A8): null, or {busy} / {guard} (the A4 field) / {err}; the request notice (A5, reqnote.js): {guard, err}
let req = {};
let armed = { act: "", at: 0 };   // "back" / "drop": the first tap asks, the second within ARM_MS does it
// the code-set line shown on this visit: it stays while the page is open (every sync tick redraws the page – before
// 14.11. the redraw right after drawing it dropped it again, it was „seen“ without anyone seeing it); gone next visit
const ARM_MS = 4000;

export default {
  key: "devices",
  title: "pg_devices",
  nav: "more",
  back: true,
  async init(c) {
    // signing in with the account key: never reloaded by itself (0.9.9, lead 14.11.)
    blockReload("devices", () => !!addSignin.busy);
    ctx = c;
    addEventListener("bc-syncstate", () => { if (root?.isConnected) draw(); });
  },
  async show(el) {
    root = el; done = ""; off = null; req = {};
    addAge = false; addUnd = false; addOk = false; addPrev = null;   // the switches never kept from an earlier visit
    await draw();
  },
  hide() {},
  onLang() { if (root?.isConnected) draw(); },
};

const G = () => ctx.store.global;
const key = (label, act, cls = "") => `<button type="button" class="key wide${cls}" data-act="${act}">${esc(label)}</button>`;
const why = s => `<p class="why">${esc(s)}</p>`;
const sec = s => `<h2 class="dv-sec">${esc(s)}</h2>`;

// "3 decks, 2 lists and 1 friend" – only what isn't 0
export function whatText(s) {
  const parts = [["decks", "deck"], ["lists", "list"], ["wishes", "wish"], ["binders", "binder"], ["friends", "friend"], ["cards", "card"]]
    .filter(([k]) => s?.[k]).map(([k, one]) => (s[k] === 1 ? t("dv_" + one) : t("dv_" + k, { n: s[k] })));
  return parts.length < 2 ? parts.join("") : parts.slice(0, -1).join(", ") + t("dv_and") + parts[parts.length - 1];
}

function ago(when) {
  if (!when) return t("dv_never");
  const m = Math.floor((Date.now() - when) / 60000);
  return m < 1 ? t("dv_just") : t("dv_ago", { m });
}

// „Auf diesem Handy ausschalten“ – legal's four cases (07.11.):
//   (1) other devices in the list            this one leaves at once (the line below the key says so)
//   (2) the only one, with a protection code   [Keep and turn off] [Delete online backup] – alike, nothing on Enter
//   (3) the only one, surely without a code    the line + [Turn off and delete] [Cancel] (no code, no device: nobody
//                                              could ever reach the backup – keeping it = storing without a purpose)
//   (4) the only one, not sure about the code  like (2)
// Like the desktop (performance's sync_switch_plan leave | delete | ask): others = more than this one in the device list
// or ever coupled (sync_paired – syncdevices.hasOthers); "with a code" = this phone confirmed one (sync_rescue_ok); alone
// and never coupled without one = it set the backup up itself without a code: (3). A rekey (devices removed) needs a
// coupling first, so it never lands in (3).
function offHtml() {
  if (!off) return "";   // the key sits in this device's row (devlist-ui)
  if (off.mode === "leave") return `<div class="dv-ask dv-off"><p>${esc(t("dl_out_ask"))}</p><div class="dv-two">` +
    `<button type="button" class="key wide" data-act="off-leave"${off.busy ? " disabled" : ""}>${esc(t("dv_off"))}</button>` +
    `<button type="button" class="key wide" data-act="off-cancel"${off.busy ? " disabled" : ""}>${esc(t("dv_cancel"))}</button></div>` +
    (off.busy ? `<p class="dv-busy">${esc(t("dl_out_busy"))}</p>` : "") + `</div>`;
  const dis = off.busy ? " disabled" : "";
  const k = (label, act) => `<button type="button" class="key wide" data-act="${act}"${dis}>${esc(label)}</button>`;
  if (off.guard) return `<div class="dv-ask dv-off">${guardHtml(off.guard, t("dv_off_del"), { lost: true })}</div>`;   // legal A4: the code before deleting
  return `<div class="dv-ask dv-off">` + (off.mode === "nocode"
    ? `<p>${esc(t("dv_off_nocode"))}</p><div class="dv-two">${k(t("dv_off_del_off"), "off-del")}${k(t("dv_cancel"), "off-cancel")}</div>`
    : `<p>${esc(t("dv_off_ask"))}</p><p class="why">${esc(t("dv_off_keep_note"))}</p>` +
      `<div class="dv-two">${k(t("dv_off_keep"), "off-keep")}${k(t("dv_off_del"), "off-del")}</div>` +
      `<div class="dv-keys">${k(t("dv_cancel"), "off-cancel")}</div>`) +
    (off.busy ? `<p class="dv-busy">${esc(t("dv_busy"))}</p>` : "") + (off.err ? `<p class="dv-err">${esc(off.err)}</p>` : "") + `</div>`;
}

let offAlone = false;
let edit = null;   // the row being renamed (dev | "me")
async function offCase() {
  const R = await import("../logic/syncrunner.js");
  if ((await R.deviceList()).others) return "others";
  return (await G().get("settings", "sync_rescue_ok").catch(() => null))?.v === true ? "ask" : "nocode";
}

async function offDo(del, code, { wipe = false } = {}) {
  const [S, R, A, { vaultClient }] = await Promise.all([import("../store.js"), import("../logic/syncrunner.js"),
    import("../logic/syncaccount.js"), import("../logic/vaultnet.js")]);
  if (!del) {
    // B5 (legal 07.11.): signing out leaves the registry, then this device forgets the identity and its device keys –
    // the data here stays; a new identity is made when it is needed again
    // review H1-7 (08.11.): the server first – no connection / a server problem: NOTHING changed, the error line (never
    // „signed out“ while the device is still listed with its keys); the box doesn't know it any more: on locally
    const DK = await import("../logic/devkeys.js"), seed = (await G().get("settings", "sync_seed"))?.v;
    if (wipe) {   // D (lead 12.11.): busy at once; anything unsent goes up first while there is a connection
      if (off) Object.assign(off, { busy: true, err: "" });
      draw();
      if (navigator.onLine !== false) await R.flush({ wait: 15_000 }).catch(() => false);
    }
    if (seed) {
      try { await DK.leave({ net: vaultClient(), seed }); }
      catch (e) {
        if (![403, 404, 410].includes(e?.status)) {
          console.info("sign out: registry", e?.status || e?.kind || e);
          if (off) { off.busy = false; off.err = t(offErrKey(e)); }
          return draw();
        }
      }
    }
    try {
      await DK.forget();
      if (seed && (await R.deviceList()).others) await (await import("../logic/rekey.js")).dropIdentity(G());
    } catch (e) { console.info("sign out: local", e?.kind || e); }
    await S.setSync(false);
    if (wipe) {   // D: the copy (30 days, no codes/keys), then the data goes; the page starts fresh with legal's line
      try {
        // z17 (16.12.2026, offshots 1 of 20): an exchange still running wrote its sync settings (sync_fetched_at …) into
        // the FRESH database after the wipe – the next sign-in saw „the online backup is empty“. So: no new exchange,
        // and the wipe waits for running jobs (exchange, minute question – also in other tabs) under the ID switch lock
        R.stop();
        const RM = await import("../logic/removal.js");
        await (await import("../logic/idlock.js")).idSwitch(async () => {
          await RM.wipeHere({ S, G: G(), kind: "off" });
          history.replaceState(null, "", location.pathname + location.search + "#/devices");
          location.reload();
        });
        return;
      } catch (e) {   // signed out, the data kept: the earlier line (legal 07.11.), never „deleted“
        console.warn("sign out: the copy failed – nothing deleted", e?.message || e);
        off = null;
        done = t("dv_off_note_kept");
        await R.boot();
        return draw();
      }
    }
    off = null;
    done = t("dv_off_note");   // the PC's LEAVE line (signed out): the others and the online backup keep everything
    await R.boot();
    return draw();
  }
  if (off) { off.busy = true; off.err = ""; if (off.guard) off.guard.busy = true; }
  draw();
  try {
    await A.turnOff({ G: G(), S, net: vaultClient(), code });   // the server first: nothing switched off if that fails
  } catch (e) {
    const g = guardState(e);   // a protection code is set: the field, never the "no connection" line (lead/ports)
    if (!g) console.warn("turning off:", e?.kind || e?.status || e);
    if (off) { off.busy = false; off.guard = g; off.err = g ? "" : t(offErrKey(e)); }
    return draw();
  }
  off = null;
  R.stop();
  done = t("dv_off_deleted");
  draw();
}

// identity_gone {by, at, seen} (rekey.movedAway): with a name -> signed out by one of the own devices – legal A6, who
// and the way out, [Couple again] -> the code field right below (Full Orbit); without one -> a backup / old state of a
// removed identity (library 07.11., the desktop's joinui.GONE) – [OK] marks it seen (the new identity may speak)
export function goneHtml(gone, canCouple, delName = null) {
  // B5: removed by another device while syncing (410 per_device, no envelope) – A6 without a name + [Couple again]; the
  // backup line below only for a restored backup of a removed identity (like the PC's joinui REMOVED / GONE)
  // D (lead 12.11.): the data went (wiped) – no „Add again“, only [OK]; adding it is „Add a device“ like a new one
  // .143 (legal 10.12. + 12.12., PC = web: accountui GONE / GONE_ANY): emptied because the account was deleted on another
  // device (account.emptyAfterDelete / emptiedAnswer – wiped is set only after the copy was written and the data went):
  // the account page's two lines; delName = sync_deleted.byName, else „another device“ (before: A6 with an empty name)
  if (gone.wiped && gone.deleted) {
    return `<div class="dv-req dv-gone"><p>${esc(accT("ac_gone_h", { name: delName || accT("ac_another") }))}</p>` +
      `<p>${esc(accT("ac_gone_done"))}</p>${key(t("dv_ok"), "gone-ok")}</div>`;
  }
  // legal 12.12.: A6 never with an empty name – without one „by another device“
  if (gone.wiped) return `<div class="dv-req dv-gone"><p>${esc(gone.removed ? t("dv_removed") : t("dv_gone", { by: gone.by || accT("ac_another") }))}</p>${key(t("dv_ok"), "gone-ok")}</div>`;
  if (gone.removed) return `<div class="dv-req dv-gone"><p>${esc(t("dv_removed"))}</p>` + (canCouple ? key(t("dv_recouple"), "recouple") : "") + `</div>`;
  // D: the group / online backup was deleted on another device – everything stays here (legal's dv_deleted, 07.11.)
  if (gone.group) return `<div class="dv-req dv-gone"><p>${esc(t("dv_deleted"))}</p>${key(t("dv_ok"), "gone-ok")}</div>`;
  if (!gone.by) return `<div class="dv-req dv-gone"><p>${esc(t("dv_gone_backup"))}</p>${key(t("dv_ok"), "gone-ok")}</div>`;
  return `<div class="dv-req dv-gone"><p>${esc(t("dv_gone", { by: gone.by }))}</p>` +
    (canCouple ? key(t("dv_recouple"), "recouple") : "") + `</div>`;
}

// ---------- the protection code while the sync runs without one (legal A2, B5 – library's offer in Settings) ----------
// Only once the server has answered about the code (settings sync_guard is there – noteGuard on every exchange):
// coupled to a device that has a code, nothing flashes up. Coupled (sync_paired) and not answered yet: legal's A2
// offer with two equal keys; „Without protection code“ only hides it (sync_offer_seen). Else the key „Set up
// protection code“ (A2: „later at any time … on Your devices“).
async function codeHtml() {
  const [g, paired, seen] = await Promise.all(["sync_guard", "sync_paired", "sync_offer_seen"]
    .map(id => G().get("settings", id).catch(() => null)));
  if (!g || g.v?.set === true) return "";
  const { TEXTS: T } = await import("./rescue-ui.js");
  if (paired?.v === true && seen?.v !== true) {
    return `<div class="dv-ask dv-offer"><p>${esc(tr(T.offer))}</p><div class="dv-two">` +
      key(tr(T.setup), "code-setup") + key(tr(T.offerNone), "code-none") + `</div></div>`;
  }
  return key(tr(T.setup), "code-setup");
}


// ---------- B5: remove ONE device (✕ in its row; legal A8/A4, library's qsync 7ed6370c) ----------
// one: {dev (its list id), rid, name, with: [names], guard, busy, done, err} – the question / the field / the result
// as a line right under that row; „Removed with it“ bold BEFORE the question
let one = null;
const dayOf = ms => { const d = new Date(Number(ms)), p2 = n => String(n).padStart(2, "0"); return `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.${d.getFullYear()}`; };
// rq: {dev, guard, busy, err} – „Allow now“ with a protection code set asks for it (A4 field); declining never does
let rq = null;
function reqJoinHtml(q) {
  const mine = rq?.dev === q.dev ? rq : null;
  let h = `<h2 class="dv-sec">${esc(t("rq_title"))}</h2><div class="dv-req dv-join" data-dev="${esc(q.dev)}"><p>${esc(t("rq_join", { date: dayOf(Number(q.until) * 1000) }))}</p>`;
  if (mine?.guard) h += guardHtml(mine.guard, t("rq_allow"), { lost: true });
  else h += `<div class="dv-two"><button type="button" class="key wide" data-act="rq-no" data-dev="${esc(q.dev)}"${mine?.busy ? " disabled" : ""}>${esc(t("rq_decline"))}</button>` +
    `<button type="button" class="key wide" data-act="rq-yes" data-dev="${esc(q.dev)}"${mine?.busy ? " disabled" : ""}>${esc(t("rq_allow"))}</button></div>`;
  if (mine?.err) h += `<p class="dv-err">${esc(mine.err)}</p>`;
  return h + `</div>`;
}
async function rqDo(dev, allow, code = null) {
  const [DK, { vaultClient }, A, R, { mainOf }] = await Promise.all([import("../logic/devkeys.js"), import("../logic/vaultnet.js"),
    import("../logic/syncaccount.js"), import("../logic/syncrunner.js"), import("../logic/guard.js")]);
  if (allow && !code && (await A.backupState({ G: G() })).guard) { rq = { dev, guard: { need: "need" } }; return draw(); }
  rq = { dev, busy: true, guard: rq?.guard ? { ...rq.guard, busy: true } : null };
  draw();
  try {
    const seed = (await G().get("settings", "sync_seed"))?.v;
    await DK.decide({ net: vaultClient(), seed, about: dev, ok: allow, main: allow && code ? await mainOf(code, (await G().get("settings", "sync_guard").catch(() => null))?.v?.salt) : null });   // S5: the ID salt
    rq = null;
    const left = ((await G().get("settings", "sync_dev_request").catch(() => null))?.v || []).filter(q => q.dev !== dev);
    await G().put("settings", { id: "sync_dev_request", v: left });
    R.now();
  } catch (e) {
    const g = guardState(e);
    rq = g ? { dev, guard: g } : { dev, err: t(RQ.errKey(e)) };
  }
  draw();
}
function oneHtml(d) {
  if (!one || one.dev !== (d.dev || "me")) return "";
  const ok = `<div class="dv-keys"><button type="button" class="key small" data-act="rm1-ok">${esc(t("dl_ok"))}</button></div>`;
  if (one.err) return `<div class="dv-ask dv-rm1"><p class="dv-err">${esc(one.err)}</p>${ok}</div>`;
  if (one.busy) return `<div class="dv-ask dv-rm1"><p class="dv-busy">${esc(t("rm_busy1", { name: one.name }))}</p></div>`;
  if (!one.ready) return `<div class="dv-ask dv-rm1"><p class="dv-busy">…</p></div>`;
  const withLine = one.with.length ? `<p><b>${esc(t("rm_with", { names: one.with.join(", ") }))}</b></p>` : "";
  if (one.guard) return `<div class="dv-ask dv-rm1">${withLine}<p><b>${esc(t("rm_ask1", { name: one.name }))}</b></p>${why(t("rm_line1"))}${guardHtml(one.guard, t("rm_x", { name: one.name }), { lost: true })}</div>`;
  return `<div class="dv-ask dv-rm1">${withLine}<p><b>${esc(t("rm_ask1", { name: one.name }))}</b></p>${why(t("rm_line1"))}<div class="dv-two">` +
    `<button type="button" class="key wide" data-act="rm1-yes">${esc(t("dl_rm_key"))}</button>` +   // A-8: [Remove] [Cancel]
    `<button type="button" class="key wide" data-act="rm1-no">${esc(t("dv_cancel"))}</button></div></div>`;
}
async function rm1Start(dev) {
  off = null; req = {}; edit = null;
  const [R, A, { vaultClient }, DL] = await Promise.all([import("../logic/syncrunner.js"), import("../logic/syncaccount.js"),
    import("../logic/vaultnet.js"), import("./devlist-ui.js")]);
  const list = (await R.deviceList()).devices, row = list.find(x => x.dev === dev);
  if (!row?.rid) { one = { dev, err: t("rm_gone_list") }; return draw(); }
  one = { dev, rid: row.rid, name: DL.nameOf(row), with: [], ready: false };
  draw();
  try {
    const plan = await A.removePlan({ G: G(), net: vaultClient(), dev: row.rid });
    if (one?.dev !== dev) return;
    const byRid = Object.fromEntries(list.filter(x => x.rid).map(x => [x.rid, DL.nameOf(x)]));
    // D (Oliver/legal 09.12.2026): a registered device removes without the key – no code step any more
    one = { ...one, ready: true, with: plan.with.map(r => byRid[r] || t("dl_other")), guard: null };
  } catch (e) { one = { dev, err: t(RQ.errKey(e)) }; }
  draw();
}
async function rm1Do() {
  if (!one?.rid) return;
  const [R, Acc, { vaultClient }] = await Promise.all([import("../logic/syncrunner.js"), import("../logic/account.js"), import("../logic/vaultnet.js")]);
  const cur = one;
  one = { ...cur, busy: true, guard: cur.guard ? { ...cur.guard, busy: true } : null };
  draw();
  R.stop();   // the clock holds the old identity: an exchange in between would get the old address's 410 first
  try {
    // D (legal a/c 09.12.2026, PC = web): the same removal as Settings › Account – the new account key comes by itself
    await Acc.removeDevice({ G: G(), net: vaultClient(), id: cur.rid });
  } catch (e) {
    one = e?.kind === "conflict" ? { dev: cur.dev, err: t("rm_conflict") } : { dev: cur.dev, err: t(RQ.errKey(e)) };
    await R.boot();
    return draw();
  }
  try {   // friends: my shared lists again from the new address (the desktop's relay_rekey)
    const [SH, RL, RU] = await Promise.all([import("../logic/sharing.js"), import("../logic/relay.js"), import("./relay-ui.js")]);
    const storeOf = await RU.storesOf(ctx);
    await SH.rekey({ G: G(), net: RL.relayClient(), storeOf, game: ctx.game?.key, games: storeOf.games(), tr, t });
  } catch (e) { console.warn("remove device: sharing anew", e?.kind || e); }
  await R.boot();
  one = null;   // Fassung A (A-8): no „{name} is removed“ + [OK] – the row is gone, the new key was said in the question
  // W-D1 (legal 09.12.): the new key came – its note page (Settings › Account) right away; due later: it says when there
  if ((await Acc.state({ G: G() })).unnoted) return ctx.nav.go("#/settings/account");
  draw();
}

export const rmErrKey = RQ.errKey;
// „Code verloren?“ under an A4 field (legal A4): library's request page in Settings → Data (guardreq.askRequest)
const lost = async () => (await import("./guardreq.js")).askRequest(h => ctx.nav.go(h));

// the line when turning off failed and it wasn't the protection code: "no connection" only for a real network error
export function offErrKey(e) {
  return { net: "dv_off_err", busy: "dv_off_busy" }[failKind(e)] || "dv_off_other";
}

async function offStart() {
  const c = await offCase();
  one = null; edit = null;   // one question at a time (PC = web)
  off = { mode: c === "others" ? "leave" : c, busy: false, err: "" };   // with others: asked as a line first (PLAN-EINFACH B)
  draw();
}

// z17 (16.12.2026): draws overtake each other (a sync tick, the language, a tap) – only the newest writes the page,
// like settings.js accDrawGuard
let devDraw = 0;
export const devDrawGuard = () => { const n = ++devDraw; return () => n === devDraw; };
async function draw() {
  if (!root) return;
  const latest = devDrawGuard();
  if (!SYNC) { root.innerHTML = why(t("dv_unavailable")); return; }
  const [R, S] = await Promise.all([import("../logic/syncrunner.js"), import("../store.js")]);
  const on = (await G().get("settings", "sync_on").catch(() => null))?.v === true;
  const full = (await import("../logic/orbit.js")).level(await G().get("settings", "orbit").catch(() => null)) === "full";
  // every state set aside, newest first – none is replaced any more (lead 07.11.): one line each
  const asides = await S.asides().catch(() => []);
  // the viewed state's open trades (legal 07.11.): only to look at and delete – never brought back
  const viewTickets = viewing && S.asideTickets ? await S.asideTickets(viewing).catch(() => []) : [];
  if (on && !off) offAlone = (await offCase().catch(() => "others")) !== "others";
  // the online backup's expiry warning (legal/lead 07.11.): its own frame, first on the page, while it applies
  let html = await XP.frameHtml(G()).catch(() => "");
  const later = (await G().get("settings", "sync_empty_later").catch(() => null))?.v === true;
  const deleted = (await G().get("settings", "sync_deleted").catch(() => null))?.v;
  // signed out by another device (its „Gerät entfernen“ – rekey.movedAway): legal A6 until this one acts (couples again)
  const gone = (await G().get("settings", "identity_gone").catch(() => null))?.v || null;
  // PLAN-EINFACH B (lead/Oliver 07.11., PC = web, library's qsync.page): the list of devices on top, one „Add a device“
  // (or the comparison while both have data), no switch and no „Sync now“ – a coupled device always syncs
  const DL = await import("./devlist-ui.js");
  const L = await R.deviceList().catch(() => ({ devices: [] }));
  const myName = (await G().get("settings", "device_name").catch(() => null))?.v || null;
  // signed out / off: the others aren't „your devices“ here any more – only this one (PC desk-leavefix, 08.11.)
  const listed = on ? L.devices : L.devices.filter(d => d.me);
  // F2 a (lead 11.11.): right after joining this device's state is empty until its first exchange – meanwhile the list
  // read from the vault while joining (other rows without keys), never a made-up „Device 1 – this device“ alone
  const jl = (await G().get("settings", "sync_join_list").catch(() => null))?.v || null;
  const SDK = await import("../logic/syncdevices.js");
  if (jl && (!on || listed.some(d => d.me))) await G().del("settings", "sync_join_list").catch(() => {});
  const NK = await import("../logic/nicknames.js");
  await NK.load().catch(() => null);
  const myNick = (await G().get("settings", "sync_my_nick").catch(() => null))?.v || null;
  const waitList = on && jl && !listed.some(d => d.me)
    ? [{ dev: "", me: true, name: myName, n: jl.n, nick: jl.nick || null, kind: SDK.kindOfThis(), os: "web", wait: true }, ...jl.devs.map(d => ({ ...d, me: false, wait: true }))] : null;
  const myN = Number((await G().get("settings", "sync_my_n").catch(() => null))?.v) || 1;
  const devs0 = waitList || (listed.length ? listed : [{ dev: "", me: true, name: myName, n: myN, nick: myNick, kind: SDK.kindOfThis(), os: "web" }]);
  const devs = NK.loaded() ? await NK.resolve(devs0) : devs0;   // nicknames: never two the same in the list
  const meDev = devs.find(d => d.me) || devs[0];
  const st = on ? R.status() : {};
  const backupOn = on || (await (await import("../logic/syncaccount.js")).backupState({ G: G() }).catch(() => ({}))).active === true;
  if (on && full && st.error === "gate") gate.need = true;
  else if (on && full && st.when && !st.error) gate.need = false;
  // „A foreign device with your ID“ (library desk-foreign, lead 08.11., PC = web): while this device's join request is
  // pending, ONLY the frame „Your ID“ (and the missing access code line) – no list, no „Add a device“, no „Sign out“
  const FX = await import("./foreign-ui.js");
  if (FX.isForeign((await G().get("settings", "sync_join_wait").catch(() => null))?.v) || fx.step === "busy") {
    const hasCode = (await G().get("settings", "sync_guard").catch(() => null))?.v?.set === true;
    html += FX.frameHtml(fx, { hasCode });
    if (on && full && gate.need) html += gateHtml();
    if (!latest()) return;
    root.innerHTML = `<div class="dv">${html}</div>`;
    FX.wireFrame(root, fx, { redraw: draw, take: fxTake, newId: fxNew,
      onLost: async () => (await import("./guardreq.js")).askRequest(h => ctx.nav.go(h)) });
    wire();
    XP.wireFrame(root, G(), h => ctx.nav.go(h));
    return;
  }
  if (fxDone) html += `<div class="dv-done"><p class="why">${esc(t("fx_done"))}</p>${key(t("fx_ok"), "fx-ok")}</div>`;   // legal 09.11., with [OK]
  if (on && full) html += await RQ.noteHtml(G(), req);
  if (gone && !gone.seen) html += goneHtml(gone, full, gone.deleted ? (deleted?.byName || null) : null);
  // D: signed out here with other devices in the group – the data went, legal's line until [OK] (after the fresh start)
  const rmNote = (await G().get("settings", "removed_note").catch(() => null))?.v || null;
  if (rmNote) html += `<div class="dv-req dv-gone dv-rmnote"><p>${esc(t("dv_off_note"))} ${esc(t("dv_rm_where"))}</p>${key(t("dv_ok"), "rmnote-ok")}</div>`;
  // not when this device was emptied (.143 emptyAfterDelete / emptiedAnswer): „your data stays“ would contradict the box above
  if (deleted && !on && !deleted.emptied) html += `<p class="dv-err">${esc(t("dv_deleted"))}</p>`;
  // B5 join requests from other devices (a device restored from a backup file without a code): own frame on top
  const reqs = on && full ? (await G().get("settings", "sync_dev_request").catch(() => null))?.v || [] : [];
  if (reqs.length) {   // seen here: the profile button stops pulsing for these (profilemenu.joinAsks)
    const seen = reqs.map(q => `${q.dev}:${q.until}`), had = (await G().get("settings", "sync_dev_request_seen").catch(() => null))?.v || [];
    if (seen.some(k => !had.includes(k))) { await G().put("settings", { id: "sync_dev_request_seen", v: seen }); dispatchEvent(new Event("bc-guard")); }
  }
  for (const q of reqs) html += reqJoinHtml(q);
  // „Auf {Gerät} wurde ein {Key} eingerichtet.“ went under D (lead 09.12., PC = web tests/test_code_seen_front.py): a new key
  // from another device shows only the V2 hint (Settings › Account)
  html += sec(t("dl_list"));
  // Fassung A (Oliver 30.11.): merged on joining – „Merged. [Undo] …“ + [Close] on top, while its state set aside is there
  const merged = (await G().get("settings", "sync_merged").catch(() => null))?.v || null;
  if (merged && asides.some(a => a.id === merged.id)) html += DL.mergedHtml();
  const jw = (await G().get("settings", "sync_join_wait").catch(() => null))?.v;   // this device waiting / declined
  if (jw?.declined && jw.cooldown_until) html += `<p class="dv-err">${esc(t("jw_declined_until", { date: dayOf(jw.cooldown_until * 1000) }))}</p>`;
  else if (jw?.declined) html += `<p class="dv-err">${esc(t("jw_declined"))}</p>`;
  else if (jw?.until) html += why(t("jw_wait", { date: dayOf(jw.until * 1000) }));
  // Fassung A (A-4): no name field after joining any more – the list shows the nickname, [Rename] is in the list
  if (on && full && gate.need) html += gateHtml();   // the access code missing (test only): the line with the field first
  guardOn = (await G().get("settings", "sync_guard").catch(() => null))?.v?.set === true;
  html += DL.listHtml(devs, { edit, on, asking: !!off, canRemove: on && full && !gate.need, after: d => oneHtml(d) + (d.me && on ? offHtml() : "") });   // U4: the sign-out question under this device's row
  if (one && !devs.some(d => (d.dev || "me") === one.dev)) html += oneHtml({ dev: one.dev });   // its row is gone: the result stays
  // ohne Schutz-Code (Oliver 13.11., A2 taken back, PC = web – library NO_CODE_HINT): a quiet grey line + [Set up protection
  // code] while this device syncs with others and the ID has no code; the key opens the known offer
  // Fassung A (A-10): the grey no-code line under the list is gone – the tip comes ONCE as the notice at the top
  // (pages/expirynote.js nocodeDue, like the online backup's expiry notice)
  // the box rests (PC accountui.paused_line, Fassungen gleich): outside Full Orbit legal 07.11.'s line, in Full Orbit
  // without the age answer legal 13.12.'s (PC boxbase.AGE_PAUSED_183) – scanner 13.12.: the age case had no line
  const ageOk = (await import("../logic/orbit.js")).ageOk(await G().get("settings", "orbit_age").catch(() => null));
  if (on && (!full || !ageOk)) html += why(t(full ? "dv_age_paused" : "dv_orbit_paused"));
  if (on && full && !gate.need) {
    const row = st.busy ? t("dv_busy") : st.newer ? t("dv_e_newer") : st.closed ? t("dv_e_closed")
      : st.error ? t("dv_e_" + (["net", "busy", "conflict"].includes(st.error) ? st.error : "other")) : "";
    // the vault is empty (SYNC-PLAN §6, legal 06.11.): the question; after "Not now" a quiet line with its key
    if (st.emptied && !later) html += `<div class="dv-ask"><p>${esc(t("dv_empty_ask"))}</p><div class="dv-two">${key(t("dv_restore"), "restore")}${key(t("dv_not_now"), "later")}</div></div>`;
    else if (st.emptied) html += `<div class="lrow dv-row"><span>${esc(t("dv_empty"))}</span><button type="button" class="key small" data-act="restore"${st.busy ? " disabled" : ""}>${esc(t("dv_restore"))}</button></div>`;
    else if (row) html += `<p class="why dl-status">${esc(row)}</p>`;   // grey, only while syncing or with news
  }   // the protection code lives under Settings → Backup only (lead 07.11., like the PC)
  // D „one account key“ (Oliver/legal 09.12.2026, PC = web: ui/accountui.py devices_items b0b49ccc): no coupling code.
  // With an account: the new device signs in with the account key – one line. Without one: this device joins an
  // account – the Full Orbit switches first (13+ and „Understood“, never on beforehand – legal 29./30.11.), then the key
  // legal 12.12.: Full Orbit alone is not enough – the age answered too (scanner 12.12.: Full without it let „Sign in“ through)
  addAllowed = (full && ageOk) || addOk;
  const ACC = await import("./account-ui.js");
  if (backupOn) html += sec(t("dl_add")) + why(ACC.a("ac_move1"));
  else {
    html += sec(ACC.a("ac_have"));
    if (addSignin.join) html += `<div class="dl-signin">${ACC.signinHtml(addSignin)}</div>`;   // the join question alone (PC choice_items)
    else {
      if (!full || !ageOk || addOk) {
        html += `<div class="dl-consent"><p class="why">${esc(t("dl_link_line"))}</p>` +
          orbitSwitches({ askAge: !ageOk || addAge, ageTick: addAge, understood: addUnd, attr: "data-add" }) + `</div>`;
      }
      html += why(ACC.a("ac_signin_line")) + `<div class="dl-signin">${ACC.signinHtml({ ...addSignin, off: !addAllowed })}</div>`;
    }
  }
  if (asides.length) {
    const p2 = n => String(n).padStart(2, "0");
    const whenOf = at => {
      const d = new Date(at), hm = `${p2(d.getHours())}:${p2(d.getMinutes())}`;
      return getLang() === "de" ? `${p2(d.getDate())}.${p2(d.getMonth() + 1)}., ${hm}` : `${d.getDate()} ${d.toLocaleString("en", { month: "short" })}, ${hm}`;
    };
    // per state: [View] [Bring back] [Delete] – bringing back / deleting ask once, for exactly this line (the id)
    const rowKey = (label, act, id, cls = "") => `<button type="button" class="key${cls}" data-act="${act}" data-id="${esc(id)}">${esc(label)}</button>`;
    html += sec(t("dv_sec_aside"));
    for (const a of asides) {
      const back = isArmed("back:" + a.id), drop = isArmed("drop:" + a.id);
      html += `<div class="dv-aside">` + why(t("dv_aside_line", { when: whenOf(a.at), what: whatText(a.summary) || t("dv_aside_empty") })) +
        (viewing === a.id ? why(tr(VIEW)) + AT.ticketsHtml(a.id, viewTickets, tid => isArmed(`tk:${a.id}:${tid}`)) : "") +
        (back ? why(t("dv_back_ask")) : "") + (drop ? why(t("dv_drop_ask")) : "") +
        `<div class="dv-keys">` + rowKey(tr("View"), "view", a.id, viewing === a.id ? " on" : "") +
        rowKey(t("dv_back"), "back", a.id, back ? " armed" : "") + rowKey(tr("Delete"), "drop", a.id, drop ? " armed" : "") + `</div></div>`;
    }
    html += why(t("dv_aside_where", { wipe: t("st_wipe") }));
  }
  if (done) html += why(done);
  if (!latest()) return;
  root.innerHTML = `<div class="dv">${html}</div>`;
  // the code-set note was drawn: seen (never again – also not after a restart); the profile button stops pulsing
  wire();
  XP.wireFrame(root, G(), h => ctx.nav.go(h));
}

async function fxTake(code) {
  // legal 12.12.2026: outside Full Orbit / without the age answer to the page „Full Orbit“ (back = this page); the key
  // typed here is dropped, nothing reaches the box and nothing starts by itself afterwards
  { const O = await import("../logic/orbit.js"); if (!(await O.isJoined(G()))) { fx = { step: "" }; return ctx.nav.go(O.FULL_ORBIT_PAGE_ID); } }
  fx = { step: "busy" };
  draw();
  try {
    const [A, { vaultClient }, R] = await Promise.all([import("../logic/syncaccount.js"), import("../logic/vaultnet.js"), import("../logic/syncrunner.js")]);
    await A.joinWithCode({ G: G(), net: vaultClient(), code });   // lead 09.11.: signed in, nobody removed
    fx = { step: "" }; fxDone = true;
    R.boot();
  } catch (e) {
    const g = (await import("./guardfield.js")).guardState(e);
    fx = g ? { step: "code", guard: g }
      : { step: "err", msg: e?.kind === "unknown_device" ? t("dv_rm_unknown") : e?.kind === "sync_busy" ? t("dv_rm_busy_sync") : "" };
  }
  draw();
}
async function fxNew() {
  try {
    const [A, S, RU] = await Promise.all([import("../logic/syncaccount.js"), import("../store.js"), import("./relay-ui.js")]);
    await A.startNewId({ G: G(), S, storeOf: await RU.storesOf(ctx) });
    fx = { step: "" };
  } catch (e) { fx = { step: "err", msg: "" }; }
  draw();
}

async function addSwitch(which, on) {
  const O = await import("../logic/orbit.js");
  if (which === "age") { addAge = on; if (on) await G().put("settings", O.withAge()); }
  else addUnd = on;
  const rec = await G().get("settings", "orbit").catch(() => null);
  const ageOk = O.ageOk(await G().get("settings", "orbit_age").catch(() => null));
  if (addUnd && (addAge || ageOk)) {
    if (O.level(rec) !== "full") { addPrev = O.level(rec); await G().put("settings", O.choose(rec, "full")); dispatchEvent(new Event("bc-orbit")); }
    addOk = true;
  } else if (addOk) {
    addOk = false;
    const syncing = (await G().get("settings", "sync_on").catch(() => null))?.v === true;
    if (addPrev && addPrev !== "full" && !syncing) { await G().put("settings", O.choose(rec, addPrev)); dispatchEvent(new Event("bc-orbit")); }
    addPrev = null;
  }
  draw();
}

function gateHtml() {
  return `<p class="dv-err"><b>${esc(t("dv_gate_need"))}</b></p>` +
    `<label class="dv-code dv-gate"><span>${esc(t("dv_gate_field"))}</span><input type="password" autocomplete="off" ` +
    `spellcheck="false" maxlength="64"${gate.busy ? " disabled" : ""}></label>` +
    `<button type="button" class="key wide" data-act="gate-go"${gate.busy ? " disabled" : ""}>${esc(t("dv_gate_go"))}</button>` +
    (gate.msg ? `<p class="dv-err">${esc(t(gate.msg))}</p>` : "");
}
async function gateGo() {
  const f = root?.querySelector(".dv-gate input");
  const c = f?.value || "";
  if (f) f.value = "";   // never kept in the page (T3: no field value after sending)
  if (!c.trim() || gate.busy) return;
  gate.busy = true; gate.msg = ""; draw();
  const r = await (await import("../logic/vaultnet.js")).gateLogin(c);
  gate.busy = false;
  if (r !== "ok") { gate.msg = r === "wrong" ? "dv_gate_wrong" : r === "busy" ? "dv_gate_busy" : "dv_err_net"; return draw(); }
  gate.need = false;
  const R = await import("../logic/syncrunner.js");
  if ((await G().get("settings", "sync_on").catch(() => null))?.v === true) R.now();
  draw();
}

function wire() {
  const on = (act, fn) => root.querySelector(`[data-act="${act}"]`)?.addEventListener("click", fn);
  on("gate-go", gateGo);
  root.querySelector(".dv-gate input")?.addEventListener("keydown", e => { if (e.key === "Enter") gateGo(); });
  // the Full Orbit switches above the box: both on -> Full Orbit (the level before kept); one off again -> that level back
  // (only while nothing syncs – PC consent_items)
  for (const sw of root.querySelectorAll("input[data-add]")) sw.addEventListener("change", () => addSwitch(sw.dataset.add, sw.checked));
  // D: „I have an account“ – the account key signs this device in (account.signin), then the page shows the account
  const si = root.querySelector(".dl-signin");
  if (si) import("./account-ui.js").then(ACC => {
    const wireSi = () => ACC.wireSignin(si, addSignin, { onDone: () => { addSignin = {}; draw(); },
      // the question came or went: the whole page (the switches and the key's line go with it), else only the box
      redraw: () => { if (!!addSignin.join !== !!si.querySelector(".ac-join")) return draw(); si.innerHTML = ACC.signinHtml({ ...addSignin, off: !addAllowed }); wireSi(); } });
    wireSi();
  });
  on("fx-ok", () => { fxDone = false; draw(); });
  on("jm-close", async () => { await G().del("settings", "sync_merged").catch(() => {}); draw(); });
  on("jm-undo", async () => {   // this device's state from before back: the known [Bring back] of that state (sync off here)
    const m = (await G().get("settings", "sync_merged").catch(() => null))?.v;
    await G().del("settings", "sync_merged").catch(() => {});
    if (m?.id) await bringBack(m.id); else draw();
  });
  for (const b of root.querySelectorAll('[data-act="dl-rename"]')) b.addEventListener("click", () => { edit = b.dataset.dev; draw(); });
  on("dl-stop", () => { edit = null; draw(); });
  const saveName = async () => {
    const v = root.querySelector(".dl-edit .dl-name")?.value || "";
    const dev = edit;
    edit = null;
    const R = await import("../logic/syncrunner.js");
    if (dev === "me" || !(await R.status()).on) await (await import("../logic/syncdevices.js")).setDeviceName(G(), v);
    if (dev && (await R.status()).on) await R.renameDevice(dev === "me" ? null : dev, v);
    draw();
  };
  on("dl-save", saveName);
  root.querySelector(".dl-edit .dl-name")?.addEventListener("keydown", e => { if (e.key === "Enter") saveName(); });
  on("dl-backup", () => ctx.nav.go("#/settings/account"));   // Koppeln neu: the backup is the account (no switch in Data)
  on("off-leave", () => offDo(false, null, { wipe: true }));   // D: with other devices in the group the data here goes
  for (const b of root.querySelectorAll('[data-act="dl-x"]')) b.addEventListener("click", () => rm1Start(b.dataset.dev));
  on("rm1-yes", () => rm1Do());
  on("rm1-no", () => { one = null; draw(); });
  on("rm1-ok", () => { one = null; draw(); });
  for (const b of root.querySelectorAll('[data-act="rq-no"]')) b.addEventListener("click", () => rqDo(b.dataset.dev, false));
  for (const b of root.querySelectorAll('[data-act="rq-yes"]')) b.addEventListener("click", () => rqDo(b.dataset.dev, true));
  if (rq?.guard && !rq.busy) wireGuard(root.querySelector(`.dv-join[data-dev="${rq.dev}"]`) || root, rq.guard, { onGo: code => rqDo(rq.dev, true, code), onCancel: () => { rq = null; draw(); }, onLost: lost });
  on("rmnote-ok", async () => { await G().del("settings", "removed_note").catch(() => {}); draw(); });
  on("gone-ok", async () => { await (await import("../logic/rekey.js")).goneSeen({ G: G() }); draw(); });
  on("recouple", async () => {   // legal A6 [Couple again]: the account key's sign-in field right below – ready
    const f = root.querySelector(".dl-signin input");
    f?.scrollIntoView({ block: "center" });
    f?.focus();
  });
  on("orbit-go", () => ctx.nav.go("#/profile"));   // the Orbit slider (library: like the settings link set_orbit)
  on("code-setup", async () => (await import("./rescue-ui.js")).askSetup(h => ctx.nav.go(h)));
  on("code-none", async () => { await G().put("settings", { id: "sync_offer_seen", v: true }); draw(); });
  RQ.wireNote(root, req, { G: G(), redraw: draw, onOpen: () => { off = null; } });
  on("off", () => { if (off) { off = null; return draw(); } req = {}; offStart(); });   // A-9: the fold – a second tap closes
  on("off-keep", () => offDo(false));
  on("off-del", () => offDo(true));
  on("off-cancel", () => { off = null; draw(); });
  if (off?.guard) wireGuard(root.querySelector(".dv-off") || root, off.guard, { onGo: code => offDo(true, code), onCancel: () => { off = null; draw(); }, onLost: lost });
  // the set-aside lines: every key acts on its own line's state (data-id) – never on all of them
  for (const b of root.querySelectorAll("[data-act][data-id]")) b.addEventListener("click", () => {
    const id = b.dataset.id;
    if (b.dataset.act === "view") { viewing = viewing === id ? null : id; draw(); }
    else if (b.dataset.act === "back") { if (arm("back:" + id)) bringBack(id); }
    else if (b.dataset.act === "drop") { if (arm("drop:" + id)) dropAside(id); }
  });
  AT.wireTickets(root, { arm, drop: async (id, tid) => {
    if (await (await import("../store.js")).dropAsideTicket(id, tid)) done = tr("Trade deleted from the state set aside.");
    draw();
  } });
  on("restore", async () => {   // "Back it up again": the next exchange sends this phone's whole state (logic/sync.js)
    await G().put("settings", { id: "sync_restore", v: true });
    await G().del("settings", "sync_empty_later");
    (await import("../logic/syncrunner.js")).now();
  });
  on("later", async () => { await G().put("settings", { id: "sync_empty_later", v: true }); draw(); });

}

const isArmed = act => armed.act === act && Date.now() - armed.at < ARM_MS;
// two taps, no pop-up (like "Delete everything"): false = the first tap, it only asks
function arm(act) {
  if (isArmed(act)) { armed = { act: "", at: 0 }; return true; }
  armed = { act, at: Date.now() };
  done = "";
  draw();
  setTimeout(() => { if (root?.isConnected) draw(); }, ARM_MS + 50);
  return false;
}

let viewing = null;   // the set-aside state whose [View] is open
// legal 07.11.: what [View] says about a state set aside
const VIEW = "This is the earlier state of this device. It may include entries you have since deleted on another device. It stays on this device only and is not synced. You can delete it if you no longer need it.";
async function dropAside(id) {
  if (!id) return;   // never without an id: dropAside() alone deletes every state
  await (await import("../store.js")).dropAside(id);
  done = t("dv_drop_done");
  draw();
}

async function bringBack(id) {
  if (!id) return;
  const [SP, S, R] = await Promise.all([import("../logic/syncpair.js"), import("../store.js"), import("../logic/syncrunner.js")]);
  await SP.bringBack({ G: G(), S, id });
  await R.boot();
  done = t("dv_back_done");
  draw();
}
