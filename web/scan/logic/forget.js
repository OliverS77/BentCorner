// „Alles auf diesem Gerät löschen“ under the protect-code model (lead/legal 07.11.2026; the desktop's net/forget.py):
//   only this device   -> the local data goes (store.wipe), nothing is sent – the other devices, the online backup
//                         and the friends stay
//   everything, online -> /v1/forget FIRST (the identity with its vault, rescue envelope, mailbox, posts and blocks; the
//                         address becomes "gone": an old seed – also in a backup file – gets 410 everywhere). With a
//                         protect code set it needs it (sig_main; without: 403 main_required, nothing deleted). Only
//                         after the server confirmed, the local data goes too.
//                         No connection (lead 07.11.: the device is to be empty NOW, e.g. before selling it): the local
//                         data goes at once; only the seed (to sign the deletion later) and the mark (settings
//                         forget_pending) stay – no collection, no friends, no board keys, nothing set aside. The page
//                         shows legal's line; nothing new is set up (the mailbox refuses, no sync) until retry() got
//                         through at the next start – then seed and mark go too
// No DOM: the page (library) asks first and shows the lines.
//
//   onlyThisDevice({wipe})                    -> {ok: true}
//   everything({G, net, main?, wipe, relayNet?}) (first: takeBack – all posts off, friends told; else needNet/failed) -> {ok: true} | {offline: true} | {needNet: true} | {mainRequired: true, wrong} | {codeWait: s}
//                                                | {failed: status} (the server answered 5xx / 429 / …: nothing
//                                                deleted, try again) – mainRequired: wrong = a code was given but doesn't
//                                                fit (else none given); codeWait: too many wrong codes, wait s seconds
//                                                (a right one still goes through); in both nothing is deleted;
//                                                needNet: no connection but a protection code is set (legal A7 (3):
//                                                „… braucht Bent°Corner eine Verbindung.“) – nothing deleted, no mark
//   pending(G)                                -> the mark or null
//   retry({G, net, main?, wipe})              -> like everything(), only with a mark. Never main_required (ports/lead
//                                                10.11., box 8597915): the mark needs an ID without a code, and a
//                                                first code needs the setting device alone in the list (A2) – this one
//                                                stays listed; removed with ✕ the ID moves and the retry gets 410 = done
//                                                (test/forgetchain + labs forgetchain.mjs; abandon() went as ballast)
import * as Id from "./identity.js";

const MARK = "forget_pending";
const getS = async (G, id) => (await G.get("settings", id).catch(() => null))?.v ?? null;

// review H1-3/W1 (08.11.): this device leaves the ID's device list first (best effort – offline it stays listed until
// removed there), then its keys go with the rest (store.wipe)
export async function onlyThisDevice({ G = null, net = null, wipe }) {
  const seed = G ? await getS(G, "sync_seed") : null;
  if (seed && net) { try { await (await import("./devkeys.js")).leave({ net, seed }); } catch (e) { /* offline */ } }
  await wipe();
  return { ok: true };
}

// Before /v1/forget (lead 05.12.2026, like the PC's forget.delete_shared(notify=True)): every post comes off and every
// friend who had it gets „gone“ – after /v1/forget the key is gone, nothing can be signed, and the server deletes the
// parcels we sent with it. -> null (go on) | {needNet: true} | {failed: status}. Only a post that can't be taken off
// the server (no connection, a server error) stops it: no /v1/forget, the user sees the line and tries again. A friend
// who can't be told (address gone, …) is skipped – the right to have it deleted comes first (lead/legal 05.12.).
async function takeBack(G, relayNet) {
  const st = (await G.get("settings", "relay").catch(() => null))?.v || {};
  if (!Object.keys(st.posted || {}).length && !(st.gone_out || []).length) return null;   // nothing shared, nothing owed
  const R = await import("./relay.js");
  let rnet = relayNet;
  try { rnet = rnet || R.relayClient(); } catch (e) { return { failed: 0 }; }   // posts but no mailbox in this version
  try {
    for (const k of Object.keys(st.posted || {})) {
      const i = k.indexOf("/");
      await R.withdraw({ G, net: rnet, game: k.slice(0, i), slot: k.slice(i + 1) });   // off the server + „gone“ to each
    }
  } catch (e) { return e?.status ? { failed: e.status } : { needNet: true }; }
  try { await R.goneRetry({ G, net: rnet }); } catch (e) { /* one try for the rest – then skipped */ }
  return null;
}

export async function everything({ G, net, main = null, wipe, relayNet = null }) {
  const seed = await getS(G, "sync_seed");
  if (!seed) { await wipe(); return { ok: true, local: true }; }   // never had an identity: nothing online
  const back = await takeBack(G, relayNet);
  if (back) return back;
  const code = await Id.address(seed), t = net.t();
  const msg = Id.line("forget", code, t);
  const body = { code, t, sig: await Id.sign(seed, msg) };
  if (main) body.sig_main = await main.sign(msg);
  try {
    await net.post("/v1/forget", await (await import("./devkeys.js")).attach({ net, seed }, body, msg));   // B5: + dev_id, sig_dev
  } catch (e) {
    const st = e?.status;
    // the protection code (like syncaccount.turnOff – library 07.11.): never the offline way – nothing deleted here
    if (st === 403 && e.body?.main_required) return { mainRequired: true, wrong: !!main };   // none given / a wrong one
    if (st === 429 && e.body?.main_required) return { codeWait: Number(e.body.retry_after) || 1 };   // too many wrong ones
    // already gone on the server (unknown / moved away): nothing left online – go on locally
    if (!(st === 410 || (st === 403 && e.body?.unknown))) {
      // only no answer at all (offline, timeout, DNS) empties now and leaves the online part for later; a server that
      // answers with a problem (5xx, 429 not about the code) -> failed, nothing deleted, „try again“ (lead 07.11., like the PC)
      if (!st) {
        // legal A7 (3), 07.11.: with a protection code set „everything, also online“ needs a connection – nothing
        // deleted, no mark (else the online part would wait for a code nobody may have at the next start)
        if ((await getS(G, "sync_guard"))?.set === true) return { needNet: true };
        const at = (await pending(G))?.at || Date.now();
        await wipe({ keepKeys: true });   // the retry signs /v1/forget with this device's key (B5)
        await G.put("settings", { id: "sync_seed", v: seed });
        await G.put("settings", { id: MARK, v: { at, code } });
        return { offline: true };
      }
      return { failed: st };
    }
  }
  await wipe();   // the server confirmed (or the identity was gone already): now the local data too
  return { ok: true };
}

export const pending = G => getS(G, MARK);

export async function retry({ G, net, main = null, wipe }) {
  if (!(await pending(G))) return { ok: true, nothing: true };
  return everything({ G, net, main, wipe });
}
