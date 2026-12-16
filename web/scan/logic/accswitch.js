// Switching to another account from the running app (Oliver 10.12.2026 via Gordon/lead; docs\entscheidungen\
// konto-wechseln.md; PC = web: performance's desk-acc-switch). No DOM – pages/account-ui.js draws it.
//
//   check({G, net, code})  the other account's key: opened at the box, nothing changed yet. ->
//                          {result: "wrong" | "same" | "offline" | "error" | "ask", only}
//                          only: this device is the old account's only one (the registry lists no other dev_id) –
//                          then the old account is deleted online, else this device only signs out there
//   go({G, S, net, kind})  kind "merge" | "theirs" (after check). The order (PC = web):
//                          1. a copy here (30 days, like emptying) – none written: nothing changed
//                          2. the old account: only device -> the server part of „Delete everything, online too“ (posts
//                             off with „gone“ to each friend first, then /v1/forget); else -> signed out there (registry
//                             leave) – without emptying. Fails (no connection, a server error): nothing deleted, no switch
//                          3. the old key and this device's keys go; „merge“ keeps only collection, lists, decks, binders
//                             (+ their alarms) – friends, trades, profile, the mailbox state go (the copy has them);
//                             „theirs“ = the known way: this device's state set aside, the account 1:1
//                          4. into the other account (registered, the sync off and on again: seeded anew)
//                          -> {result: "ok" | "copy" | "offline" | "error" | "none" | "wrong"}
// Never „only mine“ (Oliver). The key is never sent or logged.
import * as SA from "./syncaccount.js";
import { normRescue } from "./rescue.js";
import { mainOf } from "./guard.js";
import { watches } from "./synclog.js";
import { keepInCopy } from "./removal.js";

const val = async (G, id) => (await G.get("settings", id).catch(() => null))?.v ?? null;
let held = null;   // {code, seed, salt, only} between check() and go() – memory only, never stored

// what „merge“ takes along (legal 10.12.): the per-game decks and lists documents (lists, wishes, binders) – the
// collection's logs aren't sync documents of watches(), they stay as they are. Everything else the sync carries goes.
export const keeps = (g, c) => g !== "*" && (c === "decks" || c === "lists");
export const drops = (g, c, k) => watches(g, c, k) && !keeps(g, c, k);

export async function check({ G, net, code: typed }) {
  held = null;
  let c;
  try { c = normRescue(typed); } catch (e) { return { result: "wrong" }; }
  let o;
  try { o = await SA.seedSaltOf({ net, code: c }); } catch (e) { return { result: "offline" }; }
  if (!o?.seed) return { result: "wrong" };
  const mine = await val(G, "sync_seed");
  if (mine && o.seed === mine) return { result: "same" };
  // only device? the old account's registry – no connection: no switch (PC: unlike signing out, never guessed)
  let only = true;
  if (mine) {
    try {
      const DK = await import("./devkeys.js");
      const me = (await DK.mine())?.dev_id || null;
      const rows = (await DK.listing({ net, seed: mine }))?.list || [];
      only = !rows.some(r => r?.dev_id && r.dev_id !== me);
    } catch (e) {
      if (!e?.status) return { result: "offline" };
      if (![403, 404, 410].includes(e.status)) return { result: "error" };
      only = true;   // the old account is gone at the box already: nothing to sign out of
    }
  }
  held = { code: c, seed: o.seed, salt: o.salt || null, only };
  return { result: "ask", only };
}
export const pending = () => (held ? { only: held.only } : null);
export const cancel = () => { held = null; };

export async function go({ G, S, net, kind, relayNet = null }) {
  if (!held) return { result: "none" };
  const h = held;
  return (await import("./idlock.js")).idSwitch(() => goNow({ G, S, net, kind: kind === "theirs" ? "theirs" : "merge", h, relayNet }));
}

async function goNow({ G, S, net, kind, h, relayNet }) {
  const R = await import("./syncrunner.js");
  // 1. the copy first (30 days, no codes/keys – keepInCopy)
  try { await S.makeRemovedCopy({ kind: "switch", keep: keepInCopy }); }
  catch (e) { console.warn("switch: the copy failed – nothing changed", e?.message || e); return { result: "copy" }; }
  // what is still unsent goes up to the old account while there is a connection (its other devices keep it)
  if (!h.only && navigator?.onLine !== false) await R.flush({ wait: 15_000 }).catch(() => false);
  // 2. the old account
  const old = await val(G, "sync_seed");
  const DK = await import("./devkeys.js");
  if (old) {
    if (h.only) {
      const F = await import("./forget.js");
      const A = await import("./account.js");
      const own = await A.code({ G }).catch(() => "");
      const salt = (await val(G, "sync_guard"))?.salt || null;
      let r;
      try {
        r = await F.everything({ G, net, relayNet, main: own ? await mainOf(own, salt) : null,
          wipe: async () => { /* the data stays: this device moves on with it (merge) or sets it aside (theirs) */ } });
      } catch (e) { return { result: e?.status ? "error" : "offline" }; }
      // no connection: forget.js leaves its mark for a later deletion – not here: the old account stays, no switch
      if (r?.offline || r?.needNet) { await G.del("settings", "forget_pending").catch(() => {}); return { result: "offline" }; }
      if (!r?.ok) return { result: "error" };
    } else {
      try { await DK.leave({ net, seed: old }); }
      catch (e) {
        if (!e?.status) return { result: "offline" };
        if (![403, 404, 410].includes(e.status)) return { result: "error" };
      }
    }
  }
  // 3. the old identity goes here: its keys, its account key, the sync (off – seeded anew under the other account)
  R.stop();
  await S.setSync(false);
  await DK.forget();
  for (const id of ["sync_code", "sync_code_t", "sync_code_stale", "sync_code_unnoted", "sync_code_new_note", "sync_own_code_dropped",
    "sync_devs_seen", "sync_key_wait", "sync_key_due", "sync_key_new", "sync_join_hold", "sync_merged", "forget_pending"]) {
    await G.del("settings", id).catch(() => {});
  }
  await (await import("./rekey.js")).dropIdentity(G);
  for (const d of await G.all("sync_meta").catch(() => [])) {   // the logs are seeded anew under the other account
    if (/^logs_(seeded|backup):/.test(d.id) || d.id.startsWith("logs_shadow:")) await G.del("sync_meta", d.id);
  }
  await G.put("settings", { id: "sync_seeded", v: false });
  if (kind === "merge") await S.dropSynced(drops);   // friends, trades, profile, the mailbox state: the account's count
  // 4. into the other account („theirs“: this device's state set aside first – SP.couple)
  const r = await SA.restore({ G, S, net, code: h.code, seed: h.seed, salt: h.salt, mode: kind,
    main: await mainOf(h.code, h.salt) });
  held = null;
  if (!r.ok) {
    console.warn("switch: joining failed", r.reason);
    await R.boot().catch(() => {});
    return { result: r.reason === "nomatch" || r.reason === "code_wrong" ? "wrong" : "error" };
  }
  await (await import("./account.js")).keepSwitched({ G, code: h.code });
  await R.boot().catch(() => {});
  R.now();
  return { result: "ok" };
}
