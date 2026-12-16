// Bent°Corner Web – Profile & friends. First part: Bent°Corner Orbit (legal, 2026-11-02) – the three levels of what
// leaves the phone, in the desktop's words (i18n/shared.txt → tr). Profile, card back and friends follow (with
// report/block – legal: no friends without them).
//   #/profile   Profile (your name for friends – the desktop's settings["profile"], logic/friends.js), Orbit: Core ·
//               Near Orbit · Full Orbit, what each one sends, the links to the full texts; blocked friend files (F1)
//   #/profile/name   the same, the name field focused ("Create my trade file …" without a name)
//   #/profile/back   your card back (pages/profile-back.js, library) – the row "Your card back ›" under the name leads there
// The level lives in the global store (settings/orbit, logic/orbit.js), shown with the desktop's slider (orbitslider.js).
// Going up applies at once; leaving Full Orbit only with "Leave" in the slider's reserved place, where its consequence
// is written (qsetpages: "Leave Full Orbit? [Stay] [Leave]"). With the online backup on, leaving also turns it off –
// the backup itself stays (lead/legal 08.12.2026, web = PC).
import { t, esc, tr, addShared } from "../i18n.js";
import shared from "../i18n/shared.js";
import * as orbit from "../logic/orbit.js";
import * as F from "../logic/friends.js";
import { initBinders, bindersHtml, wireBinders, listenBinders, stopBinders } from "./profile-binders.js";
import { renderBack, hideBack, backLang } from "./profile-back.js";
import { backThumb } from "../logic/backs.js";
import { sliderHtml, wireSlider, resetSlider, termsLine, wayUpHtml } from "./orbitslider.js";
import { SYNC } from "../logic/buildflags.js";   // the sync sentence only where the build has the sync (legal 16.11.)

addShared(shared);

const COLL = "settings";
let ctx = null, root = null, rec = null, pick = null, off = null;   // pick: a level tapped, not yet saved (leaving)
let prof = null, blk = null, age = null, focusName = false, syncOn = false;
// people blocked through the mailbox (relay.blockedList) and the row being asked about / its error (lead 08.11.)
let rblk = [], rAsk = "", rErr = null, rBusy = false;   // rErr: {code, text} – the failed row's line      // the profile and blocked friends records
let ageTick = false, understood = false, flashAge = false, flashOk = false, okSeen = false;   // this visit's switches (Full Orbit)
let libOn = false;   // bib-teilen: the library goes to friends – legal's sentence at the Full Orbit choice (orb_lib)
let joined = false;   // switched on to Full Orbit on this visit: the terms line stays under the slider (legal 04.11.)
let inBack = false;                                                    // #/profile/back: the card back editor is shown
let leaveNote = false;   // an old case caught up (logic/sharing.js leftOrbit): legal's one-time line under the Orbit heading


export default {
  key: "profile",
  title: "pg_profile",
  nav: "more",
  back: true,
  async init(c) {
    ctx = c;
    initBinders(c);
    off = ctx.store.global.on(COLL, async () => { await loadAll(); if (!inBack && root?.isConnected && !root.querySelector(".pf-name input:focus")) draw(); });
  },
  async show(el, p) {
    root = el;
    if (inBack) hideBack();
    inBack = p?.path?.[0] === "back";
    if (inBack) {
      stopBinders();
      const h1 = root.closest("section")?.querySelector(".head h1");
      if (h1) h1.textContent = tr("Your card back");
      return renderBack(el, ctx);
    }
    focusName = p?.path?.[0] === "name";
    await loadAll();
    pick = null;
    ageTick = false; understood = false; okSeen = false;   // never kept from an earlier visit (legal 30.11.)
    draw();
    listenBinders(drawBinders);
  },
  hide() { pick = null; joined = false; resetSlider("profile"); stopBinders(); if (inBack) hideBack(); inBack = false; },
  onLang() {
    if (!root?.isConnected || root.closest("[hidden]")) return;
    if (!inBack) return draw();
    const h1 = root.closest("section")?.querySelector(".head h1");
    if (h1) h1.textContent = tr("Your card back");
    backLang();
  },
};

async function load(key = "orbit") {
  try { return await ctx.store.global.get(COLL, key); } catch (e) { console.warn(key + ":", e); return null; }
}
async function loadAll() {
  let on;
  [rec, prof, blk, age, on] = await Promise.all([load(), load("profile"), load("friends_blocked"), load("orbit_age"), load("sync_on")]);
  syncOn = on?.v === true;
  libOn = await orbit.libSharedNow(ctx.store.global).catch(() => false);
  try {
    const R = await import("../logic/relay.js");
    [rblk, leaveNote] = await Promise.all([R.blockedList({ G: ctx.store.global }), R.leaveNote({ G: ctx.store.global })]);
  } catch (e) { rblk = []; leaveNote = false; }
}

async function save(lv) {
  const next = orbit.choose(rec, lv);
  if (!next) return;
  if (lv === "full" && orbit.level(rec) !== "full") joined = true;
  rec = next;
  pick = null;
  ageTick = false; understood = false; okSeen = false;   // the next way up asks again (legal 30.11.)
  await ctx.store.global.put(COLL, next);
  dispatchEvent(new Event("bc-orbit"));   // the mailbox / the sync may start now – the minute question asks at once (pollrun)
  draw();
}

function choose(lv) {
  if (orbit.leaving(rec, lv)) { pick = lv; draw(); return; }   // the consequence first, "Leave" saves
  // the way up to Full Orbit: only with this visit's switch(es) on – never on beforehand (Oliver/legal 30.11.)
  if (lv === "full" && orbit.level(rec) !== "full") { pick = lv; draw(); return; }   // never on by itself: the block below saves
  if (lv !== "full") { ageTick = false; understood = false; okSeen = false; }
  pick = null;
  if (lv !== orbit.level(rec)) save(lv); else draw();   // back to the saved level: the reserved place fades again
}

// "Stay" / "Leave" in the slider's reserved place; with the online backup on, leaving turns sync off here first – the backup
// stays on the server (lead/legal 08.12.2026, web = PC; delete: Settings → Account) – fails without a connection: nothing
// changes, the slider says so (orbitslider.js)
async function decide(go) {
  if (!go || !pick) { pick = null; draw(); return; }
  if (syncOn) {
    const [{ turnOff }, { vaultClient }, { setSync }] = await Promise.all([
      import("../logic/syncaccount.js"), import("../logic/vaultnet.js"), import("../store.js")]);
    await turnOff({ G: ctx.store.global, net: vaultClient(), setSync, del: false });
    syncOn = false;
  }
  await save(pick);
}

// "Your binders" fills its own part (the tiles need the card data) – also on every change of binders or copies
async function drawBinders() {
  const wrap = root?.querySelector(".pf-bwrap");
  if (!wrap) return;
  wrap.innerHTML = await bindersHtml();
  wireBinders(wrap, drawBinders);
}

// one mailbox block (library's PC row): the name as known in bold · the short ID, [Unblock]; the question, „Unblocking …“
// and a failure as a line under it – after a failure the key is back
function blockedRow(x) {
  const short = x.code.replace(/(.{4})(?=.)/g, "$1-");   // the whole ID in groups, like library's PC row (u1–u4)
  const asked = rAsk === x.code;
  let h = `<div class="lrow pf-blk"><span>${x.name ? `<b>${esc(x.name)}</b> · ` : ""}${esc(short)}</span>` +
    (asked ? "" : `<button type="button" class="key" data-runblock="${esc(x.code)}">${esc(tr("Unblock"))}</button>`) + `</div>`;
  if (asked && rBusy) h += `<p class="why pf-ask">${esc(t("pf_unblock_busy"))}</p>`;
  else if (asked) {
    h += `<div class="pf-ask"><p class="why">${esc(t("pf_unblock_ask"))}</p><div class="pf-two">` +
      `<button type="button" class="key wide" data-act="rub-yes">${esc(t("pf_yes"))}</button>` +
      `<button type="button" class="key wide" data-act="rub-back">${esc(t("pf_back"))}</button></div></div>`;
  } else if (rErr?.code === x.code) {
    h += `<p class="orb-note pf-err">${esc(rErr.text)}</p>` +
      (rErr.orbit ? `<button type="button" class="key wide" data-act="rub-orbit">${esc(t("pf_orbit_go"))}</button>` : "");
  }
  return h;
}

function draw() {
  const cur = orbit.level(rec);
  const shown = pick || cur;   // the slider stands where it was moved; the level changes with "Leave" / the age
  // the age (legal 03.11.): one row, dimmed until tapped – only then Full Orbit is saved; no tick, no pop-up
  // the terms line (legal 04.11.): on every step up to Full Orbit – with the age row, or after switching on at once
  const terms = pick === "full" || (joined && cur === "full") ? termsLine() : "";
  // Full Orbit's block (like the PC's consent line, Oliver/legal 16.11. + 30.11.): framed, the terms line on top, legal's
  // sentence, the 13+ switch (never on beforehand), the note under it; it lights up twice when it appears and when the
  // other switch was turned without it (no layout jump: only the frame's shadow; less motion: lit, no blinking)
  const joining = pick === "full" && cur !== "full";
  const first = joining && !okSeen;
  okSeen = joining;
  // under the tiles (orbitslider.js wayUpHtml – every state tested there): the way up (variant B, Oliver 30.11.), already
  // Full without the age answered (the sentence + 13+, stores the Yes only), already Full with it (the sentence, grey)
  const ageRow = wayUpHtml({ page: "profile", cur, pick, ageOk: orbit.ageOk(age), ageTick, understood, lib: libOn,
                             flashAge: flashAge || first, flashOk: flashOk || first }).html;
  flashAge = flashOk = false;
  const blocked = F.blocked(blk);
  root.innerHTML =
    // "Edit" from the profile key's old drop-down (Oliver 30.11.2026): a key by the heading – it goes to the name
    `<h3 class="sec pf-headrow">${esc(t("pf_profile"))}<button type="button" class="pill pf-edit" data-act="edit">${esc(tr("Edit"))}</button></h3>` +
    `<label class="pf-name"><span>${esc(tr("Your name or nickname"))}</span>` +
    `<input class="search" type="text" autocomplete="nickname" spellcheck="false" enterkeyhint="done" maxlength="${F.NAME_MAX}" value="${esc(F.profile(prof)?.name || "")}"></label>` +
    `<p class="orb-note">${esc(t("pf_name_why"))}</p>` +
    (orbit.friendsShown(rec)   // Full: the long version behind "More about it ›" (legal 16.11.); Core/Near: the short line (legal 06.11.)
      ? `<details class="rs-fold pf-namemore"><summary>${esc(t("pf_more"))}</summary><p class="orb-note">${esc(t("pf_name_until"))}` +
        (SYNC ? ` ${esc(t("pf_name_sync"))}` : "") + ` <a href="#/help/privacy">${esc(t("pf_name_privacy"))}</a></p></details>`
      : `<p class="orb-note pf-private">${esc(tr("Nobody sees your profile."))}</p>`) +
    `<a class="pf-back" href="#/profile/back">${backThumb(F.profile(prof)?.back, 56)}<span>${esc(tr("Your card back"))}</span><b class="chev" aria-hidden="true">›</b></a>` +
    `<div class="pf-bwrap"></div>` +   // Your binders (profile-binders.js), filled after
    `<h3 class="sec">${esc(tr("Bent°Corner Orbit"))}</h3>` +
    // legal 16.11.2026 (Oliver: less to read): the short line, the full text of before unchanged behind "More about it ›"
    // (a <details>, reachable by keyboard); the slider's line per level, the age and the terms rows stay open
    `<p class="orb-lead">${esc(t("pf_orbit_short"))}</p>` +
    (leaveNote ? `<div class="pf-leavenote" role="status"><p class="orb-note">${esc(t("pf_leave_note"))}</p>` +
      `<button type="button" class="key small xnote-x" data-act="leave-note" aria-label="${esc(t("pf_leave_close"))}" title="${esc(t("pf_leave_close"))}">✕</button></div>` : "") +
    `<details class="rs-fold pf-orbmore"><summary>${esc(t("pf_more"))}</summary><p class="orb-note">${esc(tr("Orbit is everything that circles around your collection: prices, marketplaces, price alerts, friends and trading. The rings show how far your data travels – Near: you fetch, Full: you share."))}</p></details>` +
    sliderHtml({ id: "profile", level: orbit.LEVELS.indexOf(shown), compact: true, leave: cur === "full", confirm: true, sync: syncOn }) +
    (joining ? "" : terms) + ageRow +
    (blocked.length || rblk.length ? `<h3 class="sec">${esc(t("pf_blocked"))}</h3>` + blocked.map(x =>
      `<div class="lrow pf-blk"><span>${esc(x.name || "?")}</span><button type="button" class="key" data-unblock="${esc(x.id)}">${esc(tr("Unblock"))}</button></div>`).join("") +
      rblk.map(x => blockedRow(x)).join("") : "");
  wireSlider(root, { id: "profile", level: orbit.LEVELS.indexOf(shown), pick: i => choose(orbit.LEVELS[i]), decide });
  root.querySelector('[data-act="leave-note"]')?.addEventListener("click", async () => {
    leaveNote = false;
    draw();
    await (await import("../logic/relay.js")).leaveNoteSeen({ G: ctx.store.global }).catch(() => {});
  });
  root.querySelector("[data-act=edit]")?.addEventListener("click", () => { const i = root.querySelector(".pf-name input"); i?.focus(); i?.select(); });
  root.querySelector("[data-act=age]")?.addEventListener("change", async e => {
    ageTick = e.target.checked;
    if (ageTick) { age = orbit.withAge(); await ctx.store.global.put(COLL, age); if (orbit.level(rec) === "full") dispatchEvent(new Event("bc-orbit")); }
    if (ageTick && pick === "full" && understood) return save("full");   // both on: Full Orbit
    if (ageTick) flashOk = true;   // the other switch still waits
    draw();
  });
  root.querySelector("[data-act=ok]")?.addEventListener("change", e => {
    understood = e.target.checked;
    if (understood && (ageTick || orbit.ageOk(age)) && pick === "full") return save("full");
    if (understood) flashAge = true;   // the 13+ one still waits
    draw();
  });
  const name = root.querySelector(".pf-name input");
  const keep = async () => {   // userprofile.ensure: the ID once, the name as typed (≤ 40)
    const v = name.value.trim();
    if (v === (F.profile(prof)?.name || "") || (!v && !F.profile(prof))) return;
    prof = F.withName(prof, v);
    await ctx.store.global.put(COLL, prof);
  };
  name.addEventListener("change", keep);
  name.addEventListener("keydown", e => { if (e.key === "Enter") name.blur(); });
  if (focusName) { focusName = false; setTimeout(() => { if (name.isConnected) { name.focus(); name.scrollIntoView({ block: "center" }); } }, 380); }   // after the page change (a hidden field takes no focus)
  // the mailbox ones: the question as a line under the row; Yes -> the server first (relay.unblock), else the line
  for (const b of root.querySelectorAll("[data-runblock]")) b.addEventListener("click", () => {
    // outside Full Orbit the mailbox is off – nothing is unblocked (also not locally): the line + the way to the slider
    // only a block that may lie on the server needs the mailbox; a purely local one is lifted here (PC d46a4436)
    const x = rblk.find(r => r.code === b.dataset.runblock);
    if (orbit.level(rec) !== "full" && x?.server !== false) { rAsk = ""; rErr = { code: b.dataset.runblock, text: t("pf_unblock_orbit"), orbit: true }; return draw(); }
    rAsk = b.dataset.runblock; rErr = null; draw();
  });
  root.querySelector('[data-act="rub-orbit"]')?.addEventListener("click", () => {
    root.querySelector(".orb-lead")?.scrollIntoView({ block: "start", behavior: "smooth" });
  });
  root.querySelector('[data-act="rub-back"]')?.addEventListener("click", () => { rAsk = ""; rErr = null; draw(); });
  root.querySelector('[data-act="rub-yes"]')?.addEventListener("click", async () => {
    if (rBusy) return;
    rBusy = true; draw();
    try {
      const R = await import("../logic/relay.js");
      const x = rblk.find(r => r.code === rAsk), local = orbit.level(rec) !== "full" && x?.server === false;
      await R.unblock({ G: ctx.store.global, net: local ? null : R.relayClient(), code: rAsk, localOnly: local });
      rblk = await R.blockedList({ G: ctx.store.global });
      rErr = null;
    } catch (e) {   // only no answer at all is „no connection“ (vaultnet/relay status 0); any refusal the other line
      const net = e?.kind === "net" || e?.status === 0 || (e?.status == null && !e?.kind);
      rErr = { code: rAsk, text: t(net ? "pf_unblock_net" : "pf_unblock_other") };
      console.info("unblock:", e?.status ?? e?.kind ?? e);
    }
    rAsk = "";
    rBusy = false;
    draw();
  });
  for (const b of root.querySelectorAll("[data-unblock]")) b.addEventListener("click", async () => {
    blk = F.withUnblocked(blk, b.dataset.unblock);
    await ctx.store.global.put(COLL, blk);
    draw();
  });
  drawBinders();
}
