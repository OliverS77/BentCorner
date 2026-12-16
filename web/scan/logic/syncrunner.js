// The sync running in the app (Sync W4, only the sync test version – logic/buildflags.js SYNC_TEST): with the switch on
// ({id: "sync_on"} in "*"/settings) the Takt (synctakt.js) runs one exchange (sync.js) at a time – on opening, 20 s
// after an own change ("bc-syncop" from store.js), every few minutes while visible, never hidden. The pages read the
// state with status() and redraw on "bc-syncstate".
//   status()  {on, busy, when (ms of the last good exchange), error (VaultError kind or "other"), newer, closed,
//             emptied (the vault is empty: the page asks "back it up again?")} – deleted elsewhere: the sync goes off,
//             settings sync_deleted keeps when (the page says so)
//   boot()    once at the start (app.js); again after coupling / switching (it reads the switch each time)
//   now()     one exchange right away (logic/pollrun.js when the vault changed, an event; the expiry warning's key)
//   quiet(q)  logic/pollrun.js answers every minute: no own steps (only open, own change, now())
//   flush()   one exchange right away and its end awaited (Oliver/lead 07.11., T2: the device showing a coupling code
//             syncs first, so the joining one sees the real state and asks) -> true | false (failed, paused, off, 30 s)
// Only in Full Orbit (lead 07.11., like performance on the PC: Core/Near promise less network): outside it the sync
// pauses – the coupling stays, nothing is sent or deleted, status().paused = "orbit"; every run checks again, and the
// next page change (e.g. back from the Orbit slider on #/profile) boots it again once it is Full Orbit
import { Takt } from "./synctakt.js";
import { SYNC } from "./buildflags.js";

let devTried = false;   // B5: the registry asked once per start
let webVer = "";   // the web package („0.27“, the worker's vN – update.js) for the device list, read once per start
let quietNow = false;   // logic/pollrun.js asks every minute: no own steps (Takt.quiet)
let takt = null, state = { on: false, busy: false, when: 0, error: "", newer: false, closed: false, emptied: false };
let wired = false, orbitWired = false;
// .143 (Gordon's box: „Delete online“ signs every OTHER device out of the registry; a new account may come at the same
// address): a device registered here asks the box's list before it fetches (PC = web, lead 10.12.) – at the start,
// after a run that had no connection, and whenever the box's reg_version (/v1/poll – regNote) moved since the last list;
// LIST_EVERY only as a net. Missing there = the account was deleted elsewhere: nothing fetched any more. Only a valid
// list (200, not empty) counts – an error, no answer or an empty list change nothing
export const LIST_EVERY = 10 * 60_000;
let listedAt = 0, lastOffline = false, listedRv = null, listDue = false;
// pollrun: the poll's reg_version – another than at the last list: list again before the next fetch
export function regNote(rv) { if (rv != null && (listedRv == null || Number(rv) !== Number(listedRv))) listDue = true; return listDue; }
// -> true (listed) | false (registered here, missing in the box's list) | null (unknown: no answer, no registry, not registered here)
export async function listedHere({ net, seed }) {
  const DK = await import("./devkeys.js");
  if (!(await DK.registered({ net, seed }))) return null;
  const me = (await DK.mine().catch(() => null))?.dev_id;
  let list;
  try { const l = await DK.listing({ net, seed }); list = l?.list; if (l?.reg_version != null) listedRv = l.reg_version; } catch (e) { return null; }
  if (!me || !Array.isArray(list) || !list.length) return null;
  return list.some(r => r?.dev_id === me);
}
const fullOrbit = async G => (await import("./orbit.js")).level(await G.get("settings", "orbit").catch(() => null)) === "full";
export const status = () => ({ ...state });
const tell = patch => { state = { ...state, ...patch }; dispatchEvent(new Event("bc-syncstate")); };

// D (Oliver/lead/legal 12.11.): this device was removed from its group (identity_gone with wipe – rekey.movedAway):
// the sync stays off; since „Koppeln neu“ the data goes only on „Yes“ in the window (account.removedAnswer: the copy first)
async function wipeIfRemoved(S, G) {
  const RM = await import("./removal.js");
  const gone = await RM.pendingWipe(G);
  if (!gone || gone.answered) return false;   // answered („No“ + signed in again): the sync runs
  // „Koppeln neu“ (PC = web, KOPPELN-NEU §6; legal 08.12.: ask before emptying): nothing is deleted by itself any more –
  // only the code goes; the whole window (pages/account-ui.js showLock) asks „Yes, that's right“ / „No“
  if (!gone.answered) for (const id of ["sync_code", "sync_code_t"]) await G.del("settings", id).catch(() => {});
  tell({ on: false, busy: false, removed: { by: gone.by ?? null } });
  return true;
}

export async function boot() {
  devTried = false;
  if (!SYNC) { tell({ on: false, busy: false }); return status(); }   // this version has no sync (logic/buildflags.js)
  const S = await import("../store.js");
  const G = S.store(S.GLOBAL);
  const [on, seed, dev] = await Promise.all(["sync_on", "sync_seed", "sync_dev"].map(k => G.get("settings", k).catch(() => null)));
  takt?.stop();
  takt = null;
  // U5: a join cancelled offline after the protection code – take this device out of that ID's list now (never blocks)
  if ((await G.get("settings", "sync_leave_pending").catch(() => null))?.v) {
    Promise.all([import("./syncpair.js"), import("./devkeys.js"), import("./vaultnet.js")])
      .then(([SP, DK, V]) => SP.retryLeave({ G, net: V.vaultClient(), DK })).catch(() => {});
  }
  // D (lead 12.11.): removed from the group but the data isn't gone yet (the tab closed in between): now
  if (await wipeIfRemoved(S, G)) return status();
  // „Alles löschen, auch online“ waited for a connection: try it now – until it went through, no sync (lead/legal 07.11.)
  if ((await G.get("settings", "forget_pending").catch(() => null))?.v) {
    const [F, R] = await Promise.all([import("./forget.js"), import("./relay.js")]);
    let r = { offline: true };
    try { r = await F.retry({ G, net: R.relayClient(), wipe: S.wipe }); } catch (e) { r = { offline: true }; }
    tell({ on: false, busy: false, forgetPending: !r.ok });   // main_required can't come here (forget.js retry)
    if (r.ok) location.reload?.();   // everything is gone: start like the first time
    return status();
  }
  if (on?.v !== true || !seed?.v) { tell({ on: false, busy: false, paused: "" }); return status(); }
  if (!orbitWired && typeof addEventListener === "function") {   // back in Full Orbit: the next page change goes on
    orbitWired = true;
    addEventListener("hashchange", () => { if (state.paused === "orbit") boot(); });
  }
  if (!(await fullOrbit(G))) { tell({ on: false, busy: false, paused: "orbit" }); return status(); }   // no network
  const [{ exchange }, { vaultClient }, LR, GD, SD] = await Promise.all([import("./sync.js"), import("./vaultnet.js"),
    import("./synclogsrun.js"), import("../gamedata.js"), import("./syncdevices.js")]);
  await S.syncReady();   // new log ids carry this device's id from the first one on
  const net = vaultClient();
  if (!webVer) import("../update.js").then(U => { webVer = U.shortVersion(); }).catch(() => {});   // logic/version.js' number ("" = work state)
  const run = async () => {
    if (!(await fullOrbit(G))) { queueMicrotask(stop); tell({ busy: false, on: false, paused: "orbit" }); return {}; }   // left Full Orbit
    tell({ busy: true, paused: "" });
    const d = (await G.get("settings", "sync_dev").catch(() => null))?.v || dev?.v;
    // B5 FIRST (box 4110f5a: every write needs sig_dev with a registry – an unlisted device's exchange only got 403 and
    // never reached the registry): the first one adds itself, else a join request; while it waits or was declined this
    // device doesn't sync (pollrun learns the answer) – the page shows „Your ID“ / the declined line
    if (!devTried || lastOffline || listDue || Date.now() - listedAt > LIST_EVERY) {
      const l = await listedHere({ net, seed: seed.v }).catch(() => null);
      if (l === true) { listedAt = Date.now(); listDue = false; }
      if (l === false) {   // the window (account-ui lockState) empties this device: a copy first, then legal's two lines
        const old = (await G.get("settings", "sync_deleted").catch(() => null))?.v;
        if (!old || old.answered) await G.put("settings", { id: "sync_deleted", v: { at: Date.now(), by: null, unlisted: true } });
        await G.put("settings", { id: "sync_backup", v: false });
        await G.del("settings", "sync_rescue_ok");
        await S.setSync(false);
        queueMicrotask(stop);
        tell({ busy: false, on: false, error: "", emptied: false });
        return {};
      }
    }
    if (!devTried) { devTried = true; await ensureDevice({ G, net, seed: seed.v }).catch(e => console.info("device keys:", e?.status || e?.kind || e)); }
    if (await waitingDevice(G, seed.v)) { tell({ busy: false, error: "" }); return {}; }
    try {
      const io = S.logsIo();
      // bib-teilen: the first seed decides a first install's untouched library default (orbit.libraryJoin, PC syncrun
      // _library_mark) – an account with data already (ver > 0): off; the account's first device: stays on
      const seedNow = async (st, { ver = 0 } = {}) => {
        await (await import("./orbit.js")).libraryOnSeed(G, ver).catch(e => console.warn("library default:", e));
        return S.syncSeedFrom(st);
      };
      const r = await exchange({ G, net, seed: seed.v, dev: d, storeOf: S.store, seedNow,
        logsNow: async st => LR.beforeSend(io, LR.gamesOf(await S.logGames(), st), st, { dev: d }),
        logsBack: async (view, st) => LR.afterExchange(io, LR.gamesOf(await S.logGames(), st), view, { cardOf: g => cardOf(GD, g) }),
        deviceNow: async st => {
          const n = await SD.record({ io, state: st, dev: d, G, ver: webVer, rid: await ridOf(net, seed.v) });
          // D: the account key for every enrolled device, sealed (keyshare.js) – taken or written here
          await (await import("./keyshare.js")).beforeSend({ io, state: st, G, net, seed: seed.v }).catch(e => console.info("key share:", e?.status ?? e?.kind ?? e));
          return n;
        },
        // another device kept its state (takeover) or this one was out of sync too long: own data aside, then 1:1
        takeAll: async (st, why) => {
          // joined by taking an account's state (not yet seeded): an account with data
          await (await import("./orbit.js")).libraryOnSeed(G, 1).catch(e => console.warn("library default:", e));
          await S.setAside();
          await S.dropSynced((await import("./synclog.js")).watches);   // friend data too: the vault's (lead 07.11.)
          await G.put("settings", { id: "sync_seeded", v: true });   // nothing here is seeded: the taken state is the whole truth
          for (const g of LR.gamesOf(await S.logGames(), st)) { await io.setMeta(`logs_ready:${g}`, 1); await io.setMeta(`logs_seeded:${g}`, 1); }
          await G.put("settings", { id: "sync_aside_why", v: { why, at: Date.now() } });   // the page says so (no question)
        },
        // backed up anew on another device and this one's state differs (legal way a): aside first, the same line;
        // the own unsent ops stay and go on top (unlike takeAll)
        asideNow: async why => {
          await S.setAside();
          await G.put("settings", { id: "sync_aside_why", v: { why, at: Date.now() } });
        } });
      // .144: the mark of THIS device's own „Delete online“ (set up again since): back up again, nothing emptied
      if (r.deleted && r.deletedBy && r.deletedBy === await ridOf(net, seed.v)) {
        await G.put("settings", { id: "sync_restore", v: true });
        queueMicrotask(() => now());   // the next run backs up (vault/put drops the box's mark)
        return {};
      }
      if (r.deleted) {   // deleted on purpose on another device: the sync goes off here, the data stays (SYNC-PLAN §6)
        await G.put("settings", { id: "sync_deleted", v: { at: r.deleted, by: r.deletedBy || null } });   // by: the deleting device's registry id (Koppeln neu: its name in the window)
        // the online backup is gone: its switch goes off too (performance' T2 finding, desk-deletedoff) – else Settings
        // still showed it on, with „your data is also kept …“ and the code lines
        await G.put("settings", { id: "sync_backup", v: false });
        await G.del("settings", "sync_rescue_ok");
        await S.setSync(false);
        queueMicrotask(stop);
        tell({ busy: false, on: false, error: "", emptied: false });
        return r;
      }
      tell({ busy: false, when: r.emptied ? state.when : Date.now(), error: "", newer: !!r.newer, closed: !!r.closed, emptied: !!r.emptied,
             aside: r.aside || r.asideFirst || "", again: !!r.again });
      // Koppeln neu: a left-over envelope, the new code after the update (logic/account.js) – never in the sync's way
      import("./account.js").then(A => A.afterExchange({ G, net })).then(n => { if (n) tell({}); }).catch(e => console.info("account:", e?.kind ?? e));
      lastOffline = false;
      // B5: this device in the address's registry – the first one adds itself, a device coupled before B5 (or by an
      // older sender without an invitation) becomes a join request (202). Once per start, never in the way of the sync
      return r;
    } catch (e) {
      // this identity's OWN address moved (rekey on another device, PAIRING §3): "fwd" – follow the new seed and go on;
      // "gone" – removed: the sync is off here, a new identity, the data stays (status removed, by = who did it)
      if (e?.status === 410 && (e.body?.gone || e.body?.fwd !== undefined || e.body?.per_device)) {
        const K = await import("./rekey.js");
        const res = await K.movedAway({ G, net, used: seed.v }, e.body);   // the seed this run signed with (H1-1)
        if (res === "followed") { queueMicrotask(boot); tell({ busy: false, error: "" }); return {}; }
        if (res === "gone") {
          await S.setSync(false);
          queueMicrotask(stop);
          const by = (await G.get("settings", "identity_gone").catch(() => null))?.v?.by ?? null;
          tell({ busy: false, on: false, error: "", removed: { by } });
          queueMicrotask(() => wipeIfRemoved(S, G));   // D: removed from the group -> the code goes, the window asks
          return {};
        }
      }
      lastOffline = e?.kind === "net" || e?.status === 0 || e instanceof TypeError;   // .143: back online -> the list first
      tell({ busy: false, error: e?.kind || "other" });
      throw e;
    }
  };
  const L = await import("./idlock.js");
  takt = new Takt(() => L.job(run));   // S7: never while an ID switch runs (any tab)
  if (!wired) {
    wired = true;
    addEventListener("bc-syncop", () => takt?.changed());
    document.addEventListener("visibilitychange", () => {
      const v = document.visibilityState === "visible";
      if (!v) takt?.hiding();   // leaving/closing: own unsent changes out now (best effort – the browser may freeze the page)
      takt?.show(v);
    });
    for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, () => takt?.touch(), { passive: true });
  }
  takt.quiet(quietNow);
  tell({ on: true });
  takt.show(document.visibilityState !== "hidden");
  takt.start();
  import("./pollrun.js").then(m => m.boot()).catch(() => {});   // coupled / switched on: the minute question too
  return status();
}

// a game's card data for cards new on this device (rarity, images …) – only the open game's is on the phone; the
// others get theirs when that game is opened (the library reads the card by its id)
function cardOf(GD, game) {
  if (game !== GD.activeGame?.()?.key) return null;
  return id => {
    const c = GD.cardsApi.get(id);
    if (!c) return null;
    const out = {};
    for (const k of ["rarity", "finishes", "booster", "eur", "eur_foil", "url"]) if (c[k] != null) out[k] = c[k];
    const img = c.img_en || c.img;
    if (img) out.img = img;
    return out;
  };
}

export function now() { takt?.kick(); }
export function quiet(q) { quietNow = !!q; takt?.quiet(quietNow); }

export async function flush({ wait = 30_000 } = {}) {
  if (!takt) await boot();
  if (!takt || !state.on) return false;   // off, paused outside Full Orbit, no sync in this version
  const t0 = Date.now();
  return new Promise(done => {
    let started = state.busy;   // an exchange running already may have missed the newest change: wait for the next
    const end = ok => { clearTimeout(timer); removeEventListener("bc-syncstate", look); done(ok); };
    const look = () => {
      if (!state.on) return end(false);
      if (state.busy) { started = true; return; }
      if (started && !state.busy) { if (state.error || state.emptied) return end(false); if (state.when >= t0) return end(true); started = false; takt?.kick(); }
    };
    const timer = setTimeout(() => end(false), wait);
    addEventListener("bc-syncstate", look);
    if (!started) takt.kick();
  });
}

// „Deine Geräte“: the own devices the vault knows (this one first) and whether there are (or may be) others
export async function deviceList() {
  const [S, { loadState }, SD] = await Promise.all([import("../store.js"), import("./sync.js"), import("./syncdevices.js")]);
  const G = S.store(S.GLOBAL);
  const me = (await G.get("settings", "sync_dev").catch(() => null))?.v || null;
  const st = await loadState(G);
  return { devices: SD.devices(st, me), others: await SD.hasOthers({ G, state: st, me }) };
}
// this device's registry id once it is registered (B5) – else null
async function ridOf(net, seed) {
  try { const DK = await import("./devkeys.js"); return (await DK.registered({ net, seed })) ? (await DK.mine()).dev_id : null; }
  catch (e) { return null; }
}
// waiting for the join request's answer, or declined: no exchange (the box would refuse it anyway)
export async function waitingDevice(G, seed) {
  const DK = await import("./devkeys.js");
  if (await DK.registered({ seed })) return false;
  const jw = (await G.get("settings", "sync_join_wait").catch(() => null))?.v;
  return !!(jw?.declined || jw?.until || jw?.need_code || (await DK.pending()) === await (await import("./identity.js")).address(seed));
}
// B5 (DEVICE-KEYS §1): registered at this address, waiting (join request) or added now
export async function ensureDevice({ G, net, seed }) {
  const DK = await import("./devkeys.js");
  if (await DK.registered({ net, seed })) return "ok";
  // legal 12.12.2026: no /v1/dev/add outside Full Orbit or without the age answer (a backup file brings the level, never the age)
  if (!(await (await import("./orbit.js")).isJoined(G))) return "orbit";
  const code = await (await import("./identity.js")).address(seed);
  if ((await DK.pending()) === code) return "pending";
  // A3: declined – no new request before the server's date (PC = web, qtquick 4a12ccb3)
  const jw = (await G.get("settings", "sync_join_wait").catch(() => null))?.v;
  if (jw?.cooldown_until && jw.cooldown_until > net.t()) return "declined";
  let r;
  try { r = await DK.register({ net, seed }); }
  catch (e) {
    // the account key kept on this device (signed in / switched while the box was out of reach – PC _rescue_guard,
    // performance 10.12.): enrol with it, as signing in would have, instead of asking for it again
    if (e?.status === 403 && e.body?.main_required) {
      const [A, SA, { mainOf }] = await Promise.all([import("./account.js"), import("./syncaccount.js"), import("./guard.js")]);
      const c = await A.code({ G }).catch(() => "");
      if (c) {
        try { r = await DK.register({ net, seed, main: await mainOf(c, await SA.saltOf(G)) }); e = null; }
        catch (e2) { console.info("device keys (kept key):", e2?.status || e2?.kind || e2); }
      }
    }
    if (e) {
      // A2 (box 8597915): the ID has a protection code – without it no join request any more, only 403 main_required.
      // Marked like a waiting request: „Your ID“ asks for the code (joinWithCode), no exchange meanwhile (PC = web)
      if (e?.status === 403 && e.body?.main_required) { await G.put("settings", { id: "sync_join_wait", v: { need_code: true } }); return "need_code"; }
      throw e;
    }
  }
  const w = DK.joinWait(r);
  if (w) await G.put("settings", { id: "sync_join_wait", v: w });
  return r?.cooldown ? "declined" : r;
}
// rename any own device (PC = web, DEVICE-KEYS §5): the op goes out with the next exchange (own change, 20 s)
export async function renameDevice(dev, name) {
  const [S, { loadState }, SD] = await Promise.all([import("../store.js"), import("./sync.js"), import("./syncdevices.js")]);
  const G = S.store(S.GLOBAL);
  const me = (await G.get("settings", "sync_dev").catch(() => null))?.v || null;
  const st = await loadState(G);
  const made = await SD.rename({ io: S.logsIo(), state: st, dev: dev || me, name, G, me });
  if (made) takt?.kick();   // out now – the list shows the new name once the exchange is through (bc-syncstate)
  return made;
}
export function stop() { takt?.stop(); takt = null; tell({ on: false, busy: false }); }
