// The online backup's expiry warning (legal/lead 07.11.2026; the desktop's syncrun.expiry + ui/expiryui.py, library's
// texts): the box deletes the backup TTL_DAYS after its last signed get/put. This device only knows ITS last vault access
// (settings sync_fetched_at, written after every exchange) – hence legal's „if none of your other devices …“. Reckoned
// here without network, also while the sync pauses outside Full Orbit. Only a coupled device (sync on, seeded), not after
// „deleted on another device“ nor „removed“. The rule is docs/web/vault-expiry.json (one file for both, tested).
//   stage 1 from day WARN_DAYS, 2 from day SOON_DAYS (a week before), 3 from the date itself
// The start notice (shell, pages/expirynote.js) shows each stage once; closed stages are kept per expiry date
// (settings expiry_notice = {[until]: stage} – only the current date, a new one starts over, like the PC).
export const WARN_DAYS = 150, TTL_DAYS = 183, SOON_DAYS = 176;
const DAY = 86400 * 1000;

const val = async (G, id) => (await G.get("settings", id).catch(() => null))?.v;

// -> null or {seen, until, stage} (ms)
export async function expiry(G, nowMs = Date.now()) {
  const seen = Number(await val(G, "sync_fetched_at")) || 0;
  if (!seen || (await val(G, "sync_on")) !== true || (await val(G, "sync_seeded")) !== true || !(await val(G, "sync_seed"))) return null;
  if (await val(G, "sync_deleted")) return null;
  const gone = await val(G, "identity_gone");
  if (gone && !gone.seen) return null;
  if (nowMs - seen < WARN_DAYS * DAY) return null;
  const until = seen + TTL_DAYS * DAY;
  return { seen, until, stage: nowMs >= until ? 3 : nowMs - seen >= SOON_DAYS * DAY ? 2 : 1 };
}

// DD.MM.YYYY (library/legal: the date written out, like the PC)
export const day = ms => { const d = new Date(ms); return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`; };

// the start notice: this stage not closed yet for this date
export async function noticeDue(G, nowMs = Date.now()) {
  const e = await expiry(G, nowMs);
  if (!e) return null;
  const closed = (await val(G, "expiry_notice")) || {};
  return e.stage > Number(closed[String(e.until)] || 0) ? e : null;
}
export async function noticeClosed(G, nowMs = Date.now()) {
  const e = await expiry(G, nowMs);
  if (e) await G.put("settings", { id: "expiry_notice", v: { [String(e.until)]: e.stage } });
}
