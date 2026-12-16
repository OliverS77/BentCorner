// The backup lamp (the desktop's system/autobackup.lamp / attention, without the automatic backup – a browser may not
// write into a folder): lit when there is personal data and it was never saved to a file, or the last file is older
// than STALE_DAYS and something changed since. "I'm aware of the risks" (Settings → Data) switches it off – the
// desktop's settings["backup_risk_ok"]. Records in store.global "settings": {id: "backup_last", v: {t}} (ms, set when a
// backup file is saved), {id: "backup_risk_ok", v: true}. Pure – the shell reads the records and the store's newest change.
export const STALE_DAYS = 14;   // the desktop's STALE
const DAY = 86400000;

// -> "" (off) | "never" | "stale"; newest = the latest change of personal data (ms, 0 = none)
export function attention({ last = null, risk = null, newest = 0, now = Date.now() } = {}) {
  if (risk?.v === true || !newest) return "";
  const t = Number(last?.v?.t) || 0;
  if (!t) return "never";
  return newest > t && now - t > STALE_DAYS * DAY ? "stale" : "";
}
export const lamp = s => attention(s) !== "";
export const withSaved = (now = Date.now()) => ({ id: "backup_last", v: { t: Math.trunc(now) } });
export const withRisk = on => ({ id: "backup_risk_ok", v: on === true });
export const daysSince = (last, now = Date.now()) => (Number(last?.v?.t) ? Math.floor((now - last.v.t) / DAY) : null);
