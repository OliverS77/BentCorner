// Bent°Corner Web – Orbit → "Shared with friends" (library, lead 07.11.2026; the desktop's TradePage folder "shared" +
// ui/qshared.py + the SYNC box of FriendRail.qml). ports' logic/sharing.js has the data and does the sending – ONE source
// for the parcel and this page, so it never shows more or less than goes out. New friends get nothing until switched on.
//   the (c′) card      for whoever shared from before: two equal keys, nothing preselected, nothing on Enter
//   friends            per friend a switch, the chips show what goes out (bright = goes out, name + card back always)
//   what you share     per content (library, wish/trade lists, binders of every game) a switch, with its card count
//   profile            name and card back – always
//   sync               "Send to friends now" / "Get from friends" (each rests 5 min.), usable once "I understand" is
//                      ticked under the explanation – like the desktop
// Only in Full Orbit with the mailbox built in (sharing.enabled); otherwise the page says so and does nothing.
import { tr, t, esc } from "../i18n.js";
import { cardsText } from "../lib-lists.js";
import * as RL from "./relay-ui.js";
import { addTexts } from "../i18n.js";
import dsTexts from "../i18n/deckshare.js";

addTexts(dsTexts);

let ctx = null, redraw = () => {}, unsub = null, note = "", info = false, timer = null;
const G = () => ctx.store.global;

export function initShared(c, again) {
  ctx = c; redraw = again; RL.init(c);
  if (!unsub) import("../logic/sharing.js").then(SH => { unsub = SH.onChange(() => redraw()); }).catch(() => {});
}
export const resetShared = () => { note = ""; info = false; };

async function sctx() {
  const [SH, R, Games] = await Promise.all([import("../logic/sharing.js"), import("../logic/relay.js"), import("../gamedata.js")]);
  let net = null;
  try { net = R.relayClient(); } catch (e) { /* off in this version: nothing is sent */ }
  const storeOf = await RL.storesOf(ctx);
  return { SH, c: { G: G(), net, storeOf, game: ctx.game.key, games: storeOf.games(), tr, t, _games: Games,
                    cardRow: sid => ctx.cards?.get?.(sid + "_0") || ctx.cards?.get?.(sid) || null } };
}

// the folder's number: friends who get something
export async function sharedCount() {
  if (!(await RL.relayOn(ctx))) return 0;
  const R = await import("../logic/relay.js");
  return (await R.shareCodes({ G: G() }).catch(() => [])).length;
}

const sw = (on, attrs, label) =>
  `<button type="button" class="sh-sw${on ? " on" : ""}" role="switch" aria-checked="${on}" aria-label="${esc(label)}" ${attrs}><i aria-hidden="true"></i></button>`;
const wait = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export async function sharedHtml() {
  const { SH, c } = await sctx();
  const v = await SH.overview(c);
  let h = `<div class="sh">`;
  if (v.card?.text)
    h += `<div class="sh-card"><p>${esc(v.card.text)}</p>${v.card.small ? `<p class="why">${esc(v.card.small)}</p>` : ""}` +
      `<div class="sh-keys"><button type="button" class="key" data-sh="keep">${esc(v.card.keep)}</button>` +
      `<button type="button" class="key" data-sh="stop">${esc(v.card.stop)}</button></div></div>`;
  for (const line of [v.also, v.slots]) if (line) h += `<p class="sh-line">${esc(line)}</p>`;
  if (v.empty) h += `<p class="why sh-line">${esc(v.empty)}</p>`;
  if (v.friends.length) {
    h += `<p class="rl-head">${esc(tr("FRIENDS · WHO GETS SOMETHING"))}</p>`;
    for (const f of v.friends)
      h += `<div class="sh-row sh-friend${f.on ? " on" : ""}"><div class="sh-main"><b>${esc(f.name)}</b><div class="sh-chips">${f.chips.map(ch =>
        `<span class="pill sm${ch.on ? " on" : ""}">${esc(ch.text)}</span>`).join("")}</div></div>` +
        sw(f.on, `data-shf="${esc(f.code)}"`, tr("Gets everything you share – or nothing but your name and card back")) + `</div>`;
    if (note) h += `<p class="why sh-line" role="status">${esc(note)}</p>`;
  }
  if (v.full) {
    h += `<p class="rl-head">${esc(tr("WHAT YOU SHARE"))}</p>`;
    for (const it of v.items) {
      if (it.kind === "deck") {   // deck sharing: its switch lives in Deck info – › leads there
        h += `<div class="sh-row sh-item on"><div class="sh-main"><b>${esc(it.name)}</b><small>${esc(it.sub)}</small></div>` +
          (it.href ? `<a class="key sh-go" href="${esc(it.href)}" aria-label="${esc(t("ds_share"))}">›</a>` : "") + `</div>`;
        continue;
      }
      h += `<div class="sh-row sh-item${it.on ? " on" : ""}"><div class="sh-main"><b>${esc(it.name)}</b>` +
        `<small>${esc([it.sub, it.count != null ? cardsText(it.count) : ""].filter(Boolean).join(" · "))}</small></div>` +
        sw(it.on, `data-shi="${esc(it.kind)}" data-key="${esc(it.key)}" data-game="${esc(it.game)}"`, it.name) + `</div>`;
    }
    h += `<div class="sh-row on"><div class="sh-main"><b>${esc(tr("Profile"))}</b><small>${esc(v.profile)}</small></div>` +
      `<span class="sh-always">${esc(tr("always"))}</span></div>`;
    if (v.others) h += `<p class="why sh-line">${esc(v.others)}</p>`;
    h += await syncHtml(SH, c);
  }
  return h + `</div>`;
}

// FriendRail's SYNC box: two keys, usable once the explanation is understood; each rests 5 minutes afterwards
async function syncHtml(SH, c) {
  const ok = (await G().get("settings", "sync_understood").catch(() => null))?.v === true;
  const [ws, wf] = await Promise.all([SH.shareWait(c), SH.fetchWait(c)]);
  const key = (k, s, w, label, done) =>
    `<button type="button" class="key wide sh-sync${ok ? "" : " dim"}" data-shs="${k}" data-wait="${w}" data-done="${esc(done)}" data-label="${esc(label)}"${w > 0 ? " disabled" : ""}>` +
    `${esc(w > 0 ? `${s}  ${done} · ${wait(w)}` : `${s}  ${label}`)}</button>`;
  let h = `<div class="sh-sync-head"><p class="rl-head">${esc(tr("SYNC"))}</p>` +
    `<button type="button" class="pill sm${info ? " on" : ""}" data-sh="info" aria-expanded="${info}" aria-label="${esc(tr("How does it work?"))}">i</button></div>` +
    key("share", "↑", ws, tr("Send to friends now"), tr("Shared")) + key("fetch", "↓", wf, tr("Get from friends"), tr("Fetched"));
  if (info || !ok)
    h += info ? `<div class="sh-info"><p class="why">${esc(tr("Bent°Corner syncs by itself: when your shared lists change, only the changes go to your friends every few minutes – small and encrypted. Once a day the full state follows (including your library, if you share it). What your friends share is picked up every three minutes."))}</p>` +
      `<p class="why">${esc(tr("The buttons do it right away – for example while you're trading on Discord. Afterwards each rests for five minutes."))}</p>` +
      sw(ok, `data-sh="understood"`, tr("I understand")) + `<span class="sh-ok">${esc(tr("I understand"))}</span></div>` : "";
  return h;
}

export function wireShared(root) {
  const run = async fn => { const { SH, c } = await sctx(); await fn(SH, c); redraw(); };
  const on = (sel, fn) => { for (const b of root.querySelectorAll(sel)) b.addEventListener("click", () => fn(b)); };
  on('[data-sh="keep"]', () => run((SH, c) => SH.answer(c, true)));
  on('[data-sh="stop"]', () => run((SH, c) => SH.answer(c, false)));
  on("[data-shf]", b => run(async (SH, c) => { note = (await SH.setFriend(c, b.dataset.shf, b.getAttribute("aria-checked") !== "true")) || ""; }));
  on("[data-shi]", b => run((SH, c) => SH.setItem(c, b.dataset.shi, b.dataset.key, b.dataset.game, b.getAttribute("aria-checked") !== "true")));
  on('[data-sh="info"]', () => { info = !info; redraw(); });
  on('[data-sh="understood"]', async b => {
    const v = b.getAttribute("aria-checked") !== "true";
    await G().put("settings", { id: "sync_understood", v });
    if (v) info = false;
    redraw();
  });
  on("[data-shs]", async b => {
    const ok = (await G().get("settings", "sync_understood").catch(() => null))?.v === true;
    if (!ok) { info = true; redraw(); return; }   // first read how it works (opens the explanation)
    await run((SH, c) => (b.dataset.shs === "share" ? SH.shareNow(c) : SH.fetchNow(c)));
    RL.fast();
  });
  // the rest time counts down on the keys while the page is shown
  clearInterval(timer);
  timer = setInterval(() => {
    const keys = [...root.querySelectorAll("[data-shs][data-wait]")].filter(b => +b.dataset.wait > 0);
    if (!root.isConnected || !keys.length) { clearInterval(timer); return; }
    for (const b of keys) {
      const w = +b.dataset.wait - 1;
      b.dataset.wait = String(w);
      if (w <= 0) { redraw(); return; }
      b.textContent = `${b.dataset.shs === "share" ? "↑" : "↓"}  ${b.dataset.done} · ${wait(w)}`;
    }
  }, 1000);
}
