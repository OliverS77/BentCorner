// „Auf {Gerät} wurde ein Schutz-Code eingerichtet.“ (Oliver 13.11.2026, Gordon confirmed; lead: the box's way – PC = web,
// performance' box-guard-by.patch): the box names the registered device that set the code (guard.by, checked through
// sig_dev) and when (guard.t). Every OTHER device shows the line once – no key, no „Wasn't that you?“, never again after
// a restart. Pure – the settings store comes in.
//   settings guard_seen_t   local only (never synced, never in a backup file): the t this device has taken note of.
//     0 = it has seen its group WITHOUT a code (noteGuard writes it) – only then is a newly set code news for it.
//     unset = it never saw the group without a code (joined or restored into a group that has one): the t is taken
//     over silently. A device that set the code itself (by = its own registry id) takes it silently too.
//   noteSeen(G, guard)            after every vault/get: no code -> seen 0 (if unset); a code + seen unset -> seen = t
//   pending(G, myRid)             -> {by, t} to show once, or null (an old box without by/t: never anything)
//   markSeen(G, t)                the line was drawn
export const SEEN = "guard_seen_t";
const num = v => (Number.isFinite(Number(v)) ? Number(v) : null);
export const ofGuard = g => (g?.set === true && typeof g.by === "string" && g.by && num(g.t) > 0 ? { by: g.by, t: num(g.t) } : null);

export async function seenOf(G) { return num((await G.get("settings", SEEN).catch(() => null))?.v); }
export const markSeen = (G, t) => G.put("settings", { id: SEEN, v: num(t) || 0 });

export async function noteSeen(G, guard) {
  const seen = await seenOf(G);
  if (guard?.set !== true) { if (seen === null) await markSeen(G, 0); return; }
  const cs = ofGuard(guard);
  if (seen === null && cs) await markSeen(G, cs.t);   // never saw it without a code: nothing to tell (an old box without
                                                      // by/t: stays unset – taken over silently once the box names it)
}

// the setter's row may come a little later than the code (its */devices record) – only when it is still missing a day
// after the code was set, the setter is gone (removed meanwhile): then the note is taken as seen without a word, and
// the profile button stops pulsing (lead 14.11.)
export const GONE_AFTER_S = 24 * 3600;
export async function pending(G, myRid, { rids = null, now = Date.now() } = {}) {
  const cs = ofGuard((await G.get("settings", "sync_guard").catch(() => null))?.v);
  if (!cs) return null;
  const seen = await seenOf(G);
  if (seen === null || cs.t <= seen) return null;
  if (myRid && cs.by === myRid) { await markSeen(G, cs.t); return null; }   // this device set it
  if (rids && !rids.includes(cs.by) && now / 1000 - cs.t > GONE_AFTER_S) { await markSeen(G, cs.t); return null; }
  return cs;
}
