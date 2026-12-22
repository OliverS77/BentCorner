// Loading a backup file (review H2-2, 08.11.2026): what goes in and what not – store.restore writes it.
//   identityOf(file)                 the file's identity (its sync_seed) or null
//   isIdentity(doc)                  the records that make up WHO this device is: the seed, the mailbox state with friends
//                                    and board keys, the sync bookkeeping and this device's own marks – never taken
//                                    without asking (the page asks when the file's identity differs from this device's)
//   plan(file, have, {withIdentity, now, ageHere})   -> {write: [docs], n: {added, updated, kept, skipped}}: newer-or-missing docs;
//                                    a time from the future is capped at now (else a file could win every later
//                                    comparison). withIdentity takes ONLY the ID and its friends (TAKE: sync_seed, relay)
//                                    – always, whatever their time; the other identity records never come from a file
//                                    (another installation's device id, clock, sync log, join marks)
//   takeIdentity({G, S, net, file, restore, ensureDevice})   „Take the ID“ (legal 08.11.): the data here set aside
//                                    first, this device leaves the old ID's device list (best effort), then the file
//                                    with its ID; the sync starts new like a coupled device, and the device registers at
//                                    the new ID through B5 – a registry there means a join request (14 days / allowed),
//                                    never a way around it. -> {n, dev: "ok" | "pending" | "later"}
// legal 30.11.2026 (way a): the age answer belongs to the DEVICE – never into a backup file, never out of one (also not
// from older files that still carry it); a device's own answer stays as it is (orbit.js orbit_age, PC: the same)
// sync_code: the account code on this device (Koppeln neu 08.12.2026, legal: it never leaves the device) – never in a file
// Koppeln neu: the kept backup, the note after the update, the envelope still to put – this device's own state
// relay_recut: the old keys after a removal (sharing.js, lead 08.12.)
const DEVICE_ONLY = new Set(["orbit_age", "sync_code", "sync_kept", "sync_code_new_note", "sync_code_unnoted", "sync_rescue_pending", "relay_recut",
  // D (09.12.2026): the account key's bookkeeping stays on this device
  "sync_code_t", "sync_code_shared_sent", "sync_key_renewed_by", "sync_key_wait", "sync_key_due", "sync_key_new", "sync_devs_seen", "sync_join_hold"]);
export const deviceOnly = d => !!d && d.g === "*" && d.c === "settings" && DEVICE_ONLY.has(d._k);
const IDENTITY_SETTINGS = new Set(["relay", "identity_gone", "forget_pending", "device_name"]);
const IDENTITY_COLLS = new Set(["sync_ops", "sync_state", "sync_meta"]);
const TAKE = new Set(["sync_seed", "relay"]);

export function isIdentity(d) {
  if (!d || d.g !== "*") return false;
  if (IDENTITY_COLLS.has(d.c)) return true;
  return d.c === "settings" && (/^sync_/.test(d._k) || IDENTITY_SETTINGS.has(d._k));
}
const taken = d => d.c === "settings" && TAKE.has(d._k);
// what friends share through the mailbox (their lists, library – later their decks): legal 04.12.2026 – never into a
// backup file (store.backup leaves it out) and never out of one, also not with „Take the ID“ and not from older files
// that still carry it; the device fetches it fresh. The friend list and the board keys (the "relay" record) stay, and
// of each friend's document only what belongs to the friend list (lead 04.12.: Oliver wants it all back as it was –
// the friend's folder, else they'd land in „General“): id, name, back, folder – no cards, wants, library, dates.
export const friendData = d => !!d && d.c === "friends" && d.source === "relay";
// the decks friends share with me (logic/deckfriends.js, deck sharing 04.12.2026): content – never into a file, never out
export const friendDecks = d => !!d && d.c === "friend_decks";
const SHELL_KEYS = ["g", "c", "_k", "_t", "id", "name", "back", "folder"];
export function friendShell(d) {
  const out = { source: "relay", cards: [], wants: [] };   // empty like a friend who hasn't posted yet
  for (const k of SHELL_KEYS) if (d[k] !== undefined) out[k] = d[k];
  return out;
}
// store.backup() -> what goes into the file: friendData only as its shell (friendShell); the sync bookkeeping (ops,
// state, meta) never – it holds the account key's entry sealed for each device (D, legal b 09.12.2026, PC = web:
// sync/state.json stays out of the PC's ZIP); a restore never took it anyway (isIdentity, not in TAKE)
export const syncBook = d => !!d && d.g === "*" && IDENTITY_COLLS.has(d.c);
export function fileOf(data) {
  const docs = (data?.docs || []).filter(d => !friendDecks(d) && !syncBook(d)).map(d => friendData(d) ? friendShell(d) : d);
  return { ...data, count: docs.length, docs };
}
// the "relay" record taken with the ID: its boards lose "fetched" – the content wasn't taken, so a small change
// (list_delta) must not be laid onto nothing; without the mark the next one fetches the whole post (relay.js sameBase)
function unfetched(d) {
  const fr = d?.v?.friends;
  if (!fr || typeof fr !== "object") return d;
  const friends = {};
  for (const [code, f] of Object.entries(fr)) {
    if (!f || typeof f !== "object" || !f.boards || typeof f.boards !== "object") { friends[code] = f; continue; }
    const boards = {};
    for (const [k, b] of Object.entries(f.boards)) {
      if (b && typeof b === "object") { const { fetched, ...rest } = b; boards[k] = rest; } else boards[k] = b;
    }
    friends[code] = { ...f, boards };
  }
  return { ...d, v: { ...d.v, friends } };
}

export function identityOf(file) {
  const d = (file?.docs || []).find(x => x && x.g === "*" && x.c === "settings" && x._k === "sync_seed");
  return d?.v || null;
}

// 0.9.15 p (legal 12.12., PC = web datastore.full_needs_age): a file brings Full Orbit only to a device that has the age
// answer already (ageHere) – otherwise its Orbit record comes as Near Orbit; Full Orbit is then turned on the usual way,
// with the 13+ question. Nobody is moved up to Full Orbit by a file.
export const orbitFromFile = (d, ageHere) =>
  !ageHere && d.g === "*" && d.c === "settings" && d._k === "orbit" && d.level === "full" ? { ...d, level: "near" } : d;

// bib-teilen: the library switch a backup file holds (store.restore, over a first install's untouched default) – on only
// if the file says on; an older file without the record = off (as it was for that user)
export const libraryFromFile = file => (file?.docs || []).some(d => d && d.g === "*" && d.c === "settings" && d._k === "share_library" && d.v === true);

// have: Map "g|c|k" -> _t of what this device holds; ageHere: this device has its own age answer (orbit_age ok)
// 22.12.2026: number fields are numbers after loading. A right value stays as it is; a number written as text becomes the
// number, anything else the field's default – nothing is refused and nothing else of the document is touched.
const asNum = (v, dflt) => (typeof v === "number" && Number.isFinite(v)) ? v
  : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : dflt;
function numbers(o, dflts) {   // {field: default} -> o itself when all is right, else a copy; a missing field stays missing
  let out = o;
  for (const [k, dflt] of Object.entries(dflts)) {
    if (o?.[k] === undefined || o[k] === null) continue;
    const v = asNum(o[k], dflt);
    if (v !== o[k]) { if (out === o) out = { ...o }; out[k] = v; }
  }
  return out;
}
// columns or rows of a binder page: 1 to 10 (binders.js SIZES offers 2 to 4); no number or less than 1 = the usual 3
export const side = v => { const n = Math.trunc(Number(v) || 0); return n >= 1 ? Math.min(10, n) : 3; };
const eachOf = (list, f) => { const out = list.map(f); return out.some((x, i) => x !== list[i]) ? out : list; };
const isObj = o => !!o && typeof o === "object" && !Array.isArray(o);
function numberFields(d) {
  let out = d;
  const set = (k, v) => { if (v !== d[k]) out = { ...out, [k]: v }; };
  if (d.c === "decks") {
    if (Array.isArray(d.cards)) set("cards", eachOf(d.cards, c => (isObj(c) ? numbers(c, { count: 1 }) : c)));
    if (isObj(d.tokens)) set("tokens", numbers(d.tokens, Object.fromEntries(Object.keys(d.tokens).map(k => [k, 0]))));
  } else if (d.c === "lists" && Array.isArray(d.binders)) {
    set("binders", eachOf(d.binders, b => {
      if (!isObj(b)) return b;
      const n = { ...b };
      for (const k of ["cols", "rows"]) if (b[k] !== undefined && b[k] !== null) n[k] = side(b[k]);
      return n.cols === b.cols && n.rows === b.rows ? b : n;
    }));
  } else if (d.c === "sessions" && isObj(d.info)) set("info", numbers(d.info, { packs_planned: 0 }));
  else if (d.c === "items") out = numbers(d, { count: 1, trade: 0 });
  return out;
}

export function plan(file, have, { withIdentity = false, now = Date.now(), ageHere = false } = {}) {
  const n = { added: 0, updated: 0, kept: 0, skipped: 0 };
  const write = [];
  for (const d0 of file.docs) {
    const id = isIdentity(d0), force = id && withIdentity && taken(d0);
    const fd = friendData(d0);
    // a friend's document: only with the ID (its friends), only as the shell, and never over one this device has
    // (that one may hold content fetched here – it stays)
    if ((id && !force) || (fd && !withIdentity) || friendDecks(d0) || deviceOnly(d0)) { n.skipped++; continue; }
    const t = Math.min(Number(d0._t) || 0, now);
    let d = t === d0._t ? d0 : { ...d0, _t: t };
    if (fd) d = friendShell(d);
    if (force && d.c === "settings" && d._k === "relay") d = unfetched(d);
    d = numberFields(orbitFromFile(d, ageHere));
    const k = [d.g, d.c, d._k].join("|");
    if (fd && have.has(k)) { n.kept++; continue; }
    if (!force && have.has(k) && have.get(k) >= t) { n.kept++; continue; }
    n[have.has(k) ? "updated" : "added"]++;
    write.push(d);
  }
  return { write, n };
}

// what a new ID never inherits from the old one here (couple's „a new start“ plus the B5 and removal marks)
const RESET = ["sync_ver", "sync_clock", "sync_deleted", "sync_restore", "sync_empty_later", "sync_guard", "sync_guard_mine",
  "sync_join_wait", "sync_dev_request", "sync_dev_request_seen", "sync_takeover_out", "sync_takeover_seen", "sync_my_n",
  "sync_my_added", "sync_join_n", "sync_my_nick", "sync_join_nick", "sync_join_list", "sync_seeded", "identity_gone", "forget_pending",
  "guard_seen_t"];   // the code-set note's mark (logic/codeset.js): a new ID takes its code over silently

export async function takeIdentity({ G, S, net, file, restore, ensureDevice, leave = null }) {
  if (!identityOf(file)) throw new Error("the file has no ID");
  // legal 12.12.2026: never outside Full Orbit / without the age answer – checked BEFORE the old ID is signed off
  // (dev/leave) and before anything here changes; the page leads to „Full Orbit“ instead (settings.js takeId)
  if (!(await (await import("./orbit.js")).isJoined(G))) throw Object.assign(new Error("Full Orbit and the age answer first"), { kind: "orbit" });
  await S.setSync(false);
  await S.setAside();   // the data here first – „Set aside“ brings it back
  const old = (await G.get("settings", "sync_seed").catch(() => null))?.v;
  if (old && leave) { try { await leave({ net, seed: old }); } catch (e) { /* offline: the old ID's list keeps it */ } }
  const n = await restore(file, { withIdentity: true });
  for (const d of await G.all("sync_ops")) await G.del("sync_ops", d.id);
  await G.del("sync_state", "state");
  for (const id of RESET) await G.del("settings", id);
  for (const d of await G.all("sync_meta").catch(() => [])) await G.del("sync_meta", d.id);
  await G.put("settings", { id: "sync_paired", v: true });   // the ID lives elsewhere too (the delete page asks)
  let dev = "later";   // offline: the sync registers it with its first exchange (syncrunner.ensureDevice)
  try { const r = await ensureDevice({ G, net, seed: identityOf(file) }); dev = r === "declined" ? "declined" : r?.pending || r === "pending" ? "pending" : "ok"; }
  catch (e) { /* later */ }
  return { n, dev };
}
