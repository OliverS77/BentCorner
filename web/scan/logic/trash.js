// system/datastore.py trash_put / trash_list / trash_take / trash_drop 1:1 – deleted things stay TRASH_DAYS (Oliver
// 29.10.: 60 days), then they go for good. The same entry as the desktop's data/trash/<ms>-<kind>.json:
// {kind: "session" | "deck" | "friend" | "cards" | …, title, deleted: time, data}. Store collection "trash" of the game,
// id "<ms>-<kind>" (the desktop's file name without .json).
import { now as timeNow } from "./py.js";

export const COLL = "trash";
export const TRASH_DAYS = 60;

// Keep a deleted item -> its id
export async function put(store, kind, title, data, now = timeNow()) {
  let id = `${Math.trunc(now * 1000)}-${kind}`;
  while (await store.get(COLL, id)) id = `${Number(id.split("-")[0]) + 1}-${kind}`;   // two in the same millisecond
  await store.put(COLL, { id, kind, title, deleted: now, data });
  return id;
}

const strip = ({ _t, _k, ...e }) => e;

// -> [[id, entry]] newest first; old ones (over TRASH_DAYS) are deleted for good along the way
export async function list(store, now = timeNow()) {
  const out = [];
  for (const e of await store.all(COLL)) {
    if (now - (e.deleted || 0) > TRASH_DAYS * 86400) { await store.del(COLL, e.id); continue; }
    const { id, ...rest } = strip(e);
    out.push([id, rest]);
  }
  return out.sort((a, b) => (b[1].deleted || 0) - (a[1].deleted || 0));
}

// Take an entry out (to restore it) – it leaves the trash. -> the entry or null
export async function take(store, id) {
  const e = await store.get(COLL, id);
  if (!e) return null;
  await store.del(COLL, id);
  const { id: _, ...rest } = strip(e);
  return rest;
}

// Delete for good: one entry or (id null) everything
export async function drop(store, id = null) {
  for (const k of id ? [id] : (await store.all(COLL)).map(e => e.id)) await store.del(COLL, k);
}
