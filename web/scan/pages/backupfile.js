// Bent°Corner Web – saving the backup file (Settings → Data, #/setup's backup step): the whole store as JSON, a download –
// then the lamp's record "backup_last" (logic/backup.js) and an event, so the shell puts the lamp out.
import { backup, store, GLOBAL } from "../store.js";
import { withSaved } from "../logic/backup.js";
import { fileOf } from "../logic/backupplan.js";

export async function saveBackupFile() {
  // what friends shared stays out of the file (legal 04.12.2026, backupplan.fileOf) – store.backup() itself keeps it,
  // the coupling counts friends from it (syncpair.summary / isEmpty)
  const data = fileOf(await backup());
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
  a.download = `bentcorner-web-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  await store(GLOBAL).put("settings", withSaved());
  dispatchEvent(new Event("bc-backup"));
  return data.count;
}
