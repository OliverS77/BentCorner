// The mailbox in the web app (ports, big 0.9.7 – lead/Oliver 06.11.2026): friends through the Bent°Corner mailbox like the
// desktop (net/relay.py, the same server box.py and the same parcel formats – identity.js has the crypto, checked
// against the desktop's vectors). No DOM; the pages (library) call these and show the events.
//
// Switch: logic/buildflags.js RELAY + RELAY_BASE – off/empty in web-all, the test version speaks to the test box, the
// big 0.9.7 to the real mailbox. relayClient() without a base throws: never a request.
// Identity: ONE for mailbox and vault, like the desktop – the seed in store("*") settings "sync_seed".
// State: store("*") settings {id: "relay", v: {registered, friends: {CODE: {status, name, back, pid, sign_pk, t, boards,
//        hide_back, folders, last_list}}, audience: {codes}, posted: {"game/slot": {t, until, to, n, lib}}}} – the desktop's
//        settings["relay"] without the seed.
// Friends' shared lists land in the game's "friends" collection like imported friend files (Trade.friendFromImport),
// with source "relay" (as the desktop) – the pages read them as before.
//
//   relayClient({base, fetch, now})        the transport (RelayError on failure)
//   myCode({G}) / pretty(code) / norm(text)
//   friends({G}) -> [{code, name, status: ok|in|out|no|blocked, pid, back, t, boards}]
//   request({G, net, code}) · answer({G, net, code, accept}) (accept null = block on the request) · remove({G, code}) ·
//   block({G, net, code}) · unblock({G, code})
//   poll({G, net, storeOf, names?}) -> events [{kind, code, name, …}] (applied, acknowledged, lists stored/fetched)
//   fetchBoard({G, net, storeOf, names?}, code, game, slot="lists") -> number of cards
//   binder({G, net}, code, game, slot) -> the binder content
//   shareLists({G, net, game, payload, title?}) -> {n, errors} · withdraw({G, net, game, slot})
//   shareCodes({G}) / setShare({G, code, on})
//   friendOfProfile({G}, pid) -> code | null · sendTicket({G, net, code, ticket}) -> {ok, status} ·
//   sendTicketGone({G, net, code, x, n, why}) -> {ok, status}
//   reportContent({G}, code, {png}) -> what is seen of the friend · report({G, net}, code, reason, note, content) -> id
// Errors: RelayError with .kind "off" | "removed" (identity_gone, nothing sent until the user acts) | "unknown" (no such ID) | "self" | "invalid" | "blocked" (403) | "full" (507) |
//         "busy" (429) | "net" (no answer) | "other", .status the HTTP status.
import * as Id from "./identity.js";
import { RELAY_BASE } from "./buildflags.js";
import { ensureSeed } from "./seed.js";
import { check as gate } from "./boxgate.js";
import { Trade } from "./trade.js";
import * as DF from "./deckfriends.js";
import { isGame, field, foilOk } from "./gamekeys.js";
import * as TK from "./ticket.js";
// box 4110f5a (Prüfkette 08.11.): with a device registry every mailbox write – and board/get – needs this device's
// sig_dev over the same line (devkeys.attach adds nothing before this device is registered). Weg A (Oliver via Gordon
// 04.12., lead 04.12.): send, fetch and ack carry it too – same line as sig (PC = web, performance's net/devkeys.py)
const devSigned = async (seed, body, msg) => (await import("./devkeys.js")).attach({ seed }, body, msg);

export const KINDS = ["friend", "friend_ok", "friend_no", "list", "board_key", "team", "list_delta", "board_gone", "ticket", "rekey",
                      "ticket_gone", "friend_gone"];
export const BOARD_LISTS = "lists";
export const BOARD_DECKS = DF.SLOT;   // deck sharing (04.12.2026): all shared decks of a game in ONE post "decks"
export const BOARD_DAYS = 180;
export const BASE_SLACK = 2;
export const MAX_SLOTS = 20;
// review H2-6 (ports 10.11.): what strangers and friends can make this device keep is bounded – at most 50 open
// requests (the oldest go), a request I said no to comes back only after 7 days, a friend's boards at most MAX_SLOTS
export const MAX_IN = 50, NO_WAIT = 7 * 86400;
export const LIB_KEY = "|l";
export const TICKET_MAX = 2000;
const SAFE = /^[A-Za-z0-9_-]{1,40}$/;
// review H2-5 (08.11.): what a friend's parcel may name – a game key (never "*", never a hidden namespace) and a slot;
// the rows of their lists in shape and size (one cap per friend document, like the desktop)
export { GAME_KEYS } from "./gamekeys.js";
const GAME_OK = isGame;
export const MAX_ROWS = 20000;
const fits = (v, n) => typeof v === "string" && v.length <= n;
// a card row [set, number, lang, foil, count, name?, …] -> the clean row or null
export function cleanRow(r) {
  if (!Array.isArray(r) || r.length < 5 || r.length > 12) return null;
  if (!field(r[0]) || !field(r[1]) || !field(r[2]) || !foilOk(r[3] ?? 0)) return null;   // the ticket's field rule (library 08.11.)
  const n = Math.trunc(Number(r[4]));
  if (!(n >= 1 && n <= 9999)) return null;
  if (r.length > 5 && r[5] != null && !fits(r[5], 200)) return null;
  if (!r.slice(6).every(x => x == null || typeof x === "number" || typeof x === "boolean" || fits(x, 200))) return null;
  return [r[0], r[1], r[2], r[3] ? 1 : 0, n, ...r.slice(5)];
}
// a wish row [name, count?, …] -> clean or null
export function cleanWish(w) {
  if (!Array.isArray(w) || !w.length || w.length > 6 || !fits(w[0], 200) || !w[0]) return null;
  if (!w.slice(1).every(x => x == null || typeof x === "number" || typeof x === "boolean" || fits(x, 200))) return null;
  return w;
}
const SEED = "sync_seed", STATE = "relay";

export class RelayError extends Error {
  constructor(kind, message = "", status = 0) {
    super(message || kind);
    Object.assign(this, { kind, status });
  }
}
const kindOf = status => status === 0 ? "net" : status === 403 ? "blocked" : status === 507 ? "full"
  : status === 429 ? "busy" : status === 404 ? "unknown" : status === 410 ? "moved" : "other";

// ---------- transport ----------
export function relayClient({ base = RELAY_BASE, fetch: f = (...a) => globalThis.fetch(...a), now = () => Date.now() } = {}) {
  if (!base) throw new RelayError("off", "the mailbox is off in this version");
  let skew = 0;
  const t = () => Math.trunc((now() + skew) / 1000);
  async function call(path, body = null) {
    await gate(path);   // logic/boxgate.js: outside Full Orbit / without the age answer nothing is sent (GateError, kind „orbit“)
    let r;
    try {
      r = await f(base + path, body === null ? { method: "GET", cache: "no-store", credentials: "same-origin" }
        : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
            credentials: "same-origin", cache: "no-store" });
    } catch (e) {
      throw new RelayError("net", "server unreachable", 0);
    }
    let j = null;
    try { j = await r.json(); } catch (e) { /* no JSON */ }
    const srv = Number.isFinite(j?.now) ? j.now * 1000 : Date.parse(r.headers?.get?.("Date") || "");
    if (Number.isFinite(srv)) skew = srv - now();
    if (r.status !== 200) {
      const e = new RelayError(kindOf(r.status), j?.error || `error ${r.status}`, r.status);
      e.body = j || {};
      throw e;
    }
    return j || {};
  }
  return { base, t, post: (path, body) => call(path, body), get: path => call(path) };
}

// ---------- identity + state ----------
export const norm = code => { const c = [...String(code ?? "").toUpperCase()].filter(ch => "0123456789ABCDEF".includes(ch)).join(""); return c.length === Id.ADDRESS_LEN ? c : ""; };
export const pretty = code => (norm(code).match(/.{1,4}/g) || []).join("-");
const short = code => norm(code).slice(0, 6) + "…";   // in logs: never a name, never the whole ID (legal)

// the one identity, made once even when the Orbit card and the first poll ask at the same moment (logic/seed.js)
const seedOf = ensureSeed;
export async function myCode({ G }) { return Id.address(await seedOf(G)); }
async function load(G) {
  const v = (await G.get("settings", STATE).catch(() => null))?.v;
  const st = v && typeof v === "object" ? v : {};
  st.friends ||= {};
  return st;
}
const save = (G, st) => G.put("settings", { id: STATE, v: st });

async function signed(G, ...parts) {
  const seed = await seedOf(G);
  return { seed, sig: await Id.sign(seed, Id.line(...parts)) };
}

export async function register({ G, net }) {
  // removed by another device (identity_gone, PAIRING §3): this NEW identity sends nothing – no registration, no parcel,
  // no post – until the user has seen it and acts (couples again / turns the backup on: rekey.goneSeen) – lead 07.11.
  const gone = (await G.get("settings", "identity_gone").catch(() => null))?.v;
  if (gone && !gone.seen) throw new RelayError("removed", "this device was removed – nothing is sent until you act");
  // „Alles löschen, auch online“ waits for a connection (logic/forget.js): nothing new until it went through
  if ((await G.get("settings", "forget_pending").catch(() => null))?.v) throw new RelayError("forgetting", "deleting everything – waiting for a connection");
  const st = await load(G);
  if (st.registered === net.base) return;
  const seed = await seedOf(G), code = await Id.address(seed), t = net.t();
  await net.post("/v1/register", { code, sign_pk: await Id.signPk(seed), t, sig: await Id.sign(seed, Id.line("register", code, t)) });
  const st2 = await load(G);
  st2.registered = net.base;
  await save(G, st2);
}

// the public key of an address – checked: it must belong to the address (the server cannot swap it)
export async function lookup({ net }, code) {
  code = norm(code);
  let r;
  try { r = await net.get(`/v1/key/${code}`); } catch (e) {
    if (e.status === 404) throw new RelayError("unknown", "the server doesn't know this ID", 404);
    throw e;
  }
  const pk = String(r.sign_pk || "");
  if (await Id.addressOfKey(pk) !== code) throw new RelayError("other", "the server's answer doesn't match the ID");
  return pk;
}

async function me(G) {
  const p = (await G.get("settings", "profile").catch(() => null))?.v || {};
  return { name: String(p.name || ""), back: p.back ?? null, pid: String(p.id || "") };
}

// ---------- parcels ----------
export async function send({ G, net }, to, kind, body, { game = "mtg", signPk = null, slot = "" } = {}) {
  to = norm(to);
  if (!KINDS.includes(kind)) throw new Error("unknown kind " + kind);
  await register({ G, net });
  const seed = await seedOf(G), from = await Id.address(seed);
  const pk = signPk || (await load(G)).friends[to]?.sign_pk || await lookup({ net }, to);   // a friend's stored key first
  const t = net.t();
  const env = { v: 1, kind, game, from, to, t, body };
  let data;
  try { data = await Id.parcelSeal(seed, pk, env); } catch (e) {
    throw new RelayError("other", e.code === "size" ? "too big for the mailbox" : e.message);
  }
  const line = Id.line("send", from, to, await Id.digest(data), t) + (slot ? `|${slot}` : "");
  const msg = await devSigned(seed, { from, to, t, data, sig: await Id.sign(seed, line) }, line);
  if (slot) msg.slot = slot;
  try {
    return await net.post("/v1/send", msg);
  } catch (e) {
    // the friend moved (PAIRING §3): the server hands back their note – checked like a parcel, marked at the old
    // entry, the user decides (answerMove). "gone" without a note: the friend is gone – nothing to do here
    if (e?.status === 410 && typeof e.body?.moved === "string") {
      const env = await openParcel({ G, net }, e.body.moved);
      if (env?.kind === "rekey") e.moved = await apply({ G }, env, { oldGone: true });
    }
    throw e;
  }
}

// any parcel's data -> its verified envelope or null (the sender's key: stored for a friend, else looked up)
export async function openParcel({ G, net }, data) {
  try {
    const seed = await seedOf(G), me = await Id.address(seed);
    const frm = norm(await Id.parcelSender(seed, data));
    if (!frm) return null;
    const st = await load(G);
    const pk = st.friends[frm]?.sign_pk || await lookup({ net }, frm);
    const env = await Id.parcelOpen(seed, data, pk);
    if (norm(env.from) !== frm || env.to !== me || !KINDS.includes(env.kind)) return null;
    env._sign_pk = pk;
    return env;
  } catch (e) {
    return null;
  }
}

// -> {envs, ids}: verified envelopes; broken or forged ones are dropped (but acknowledged)
export async function fetchParcels({ G, net }) {
  await register({ G, net });
  const seed = await seedOf(G), code = await Id.address(seed), t = net.t();
  const line = Id.line("fetch", code, t);
  const d = await net.post("/v1/fetch", await devSigned(seed, { code, t, sig: await Id.sign(seed, line) }, line));
  const st = await load(G);
  const envs = [], ids = [];
  for (const it of d.items || []) {
    ids.push(String(it.id));
    try {
      const frm = norm(it.from);
      if (!frm) continue;
      const pk = st.friends[frm]?.sign_pk || await lookup({ net }, frm);
      const env = await Id.parcelOpen(seed, it.data, pk);
      if (norm(env.from) !== frm || env.to !== code || !KINDS.includes(env.kind)) continue;
      env._sign_pk = pk;
      envs.push(env);
    } catch (e) {
      console.info("mailbox: parcel discarded", e?.code || e?.kind || "");
    }
  }
  return { envs, ids };
}

export async function ack({ G, net }, ids) {
  if (!ids.length) return;
  const seed = await seedOf(G), code = await Id.address(seed), t = net.t();
  const line = Id.line("ack", code, ids.join(","), t);
  await net.post("/v1/ack", await devSigned(seed, { code, ids, t, sig: await Id.sign(seed, line) }, line));
}

// ---------- friends ----------
const cleanPerson = body => {
  const back = typeof body.back === "string" && body.back.length < 4000 ? body.back : null;
  const pid = SAFE.test(String(body.pid || "")) ? String(body.pid) : "";
  return { name: [...String(body.name || "")].slice(0, 40).join(""), back, pid };
};
export const shownBack = f => (f.hide_back || f.status === "blocked" ? null : f.back ?? null);

export async function friends({ G }) {
  const st = await load(G);
  return Object.entries(st.friends).map(([code, f]) => ({ code, ...f }));
}

// z8 (Oliver/legal 16.12.2026, "alle an"): the switch on an open request – what a NEW friend gets once paired, shown
// with what goes out right above "Accept" and under the ID field. A received request is on; a sent one from before the
// switch existed is off (nobody saw a line then – nothing is switched on silently). As the desktop (relay.pending_share).
export function pendingShare(f) {
  if (f && "share" in f) return f.share === true;
  return f?.status === "in";
}
export async function setPendingShare({ G, code, on }) {
  const st = await load(G);
  const f = st.friends[norm(code)];
  if (!f || !["in", "out"].includes(f.status)) return null;
  f.share = !!on;
  await save(G, st);
  return { code: norm(code), ...f };
}
// a request turned into a friendship: switched on, the friend joins the audience – before any parcel goes out
function paired(st, code, f) {
  const on = pendingShare(f);
  delete f.share;
  if (on) {
    const codes = (st.audience?.codes || []).filter(c => c !== code);
    codes.push(code);
    st.audience = { mode: "only", codes };
  }
  return on;
}

export async function request({ G, net, code, share = false }) {
  code = norm(code);
  if (!code) throw new RelayError("invalid", "not a valid ID");
  if (code === await myCode({ G })) throw new RelayError("self", "that's your own ID");
  const pk = await lookup({ net }, code);
  await send({ G, net }, code, "friend", await me(G), { signPk: pk });
  const st = await load(G);
  const f = st.friends[code] ||= {};
  if (f.status !== "ok") Object.assign(f, { status: "out", sign_pk: pk, t: Date.now() / 1000, share: !!share });
  await save(G, st);
  return { code, ...f };
}

// share: the switch of the request row (null = as it stands on the request). Accepted and on: in the audience at once,
// {shared: true} for the caller (it posts anew – sharing.rekey).
export async function answer({ G, net, code, accept, storeOf = null, share = null }) {
  code = norm(code);
  const st = await load(G);
  const f = st.friends[code];
  if (!f) return null;
  let shared = false;
  if (accept) {
    f.share = share === null ? pendingShare(f) : !!share;   // read while it is still a request
    await send({ G, net }, code, "friend_ok", await me(G), { signPk: f.sign_pk });
    Object.assign(f, { status: "ok", t: Date.now() / 1000 });
    shared = paired(st, code, f);
  } else {
    try { await send({ G, net }, code, "friend_no", {}, { signPk: f.sign_pk }); } catch (e) { /* no answer needed */ }
    if (accept === null) { await save(G, st); return block({ G, net, code, storeOf }); }
    Object.assign(f, { status: "no", t: Date.now() / 1000 });
  }
  await save(G, st);
  return { code, ...f, shared };
}

export async function remove({ G, code, storeOf = null }) {
  code = norm(code);
  const st = await load(G);
  const pid = st.friends[code]?.pid;
  delete st.friends[code];
  leaveAudience(st, code);
  await save(G, st);
  if (pid && storeOf) await dropFriendDocs(storeOf, pid);
  if (storeOf) await dropFriendDecks(storeOf, code);
}

// block: accept nothing more, their lists go, card back off – and the server is told (best effort)
export async function block({ G, net, code, storeOf = null }) {
  code = norm(code);
  const st = await load(G);
  const f = st.friends[code] ||= {};
  Object.assign(f, { status: "blocked", hide_back: true, t: Date.now() / 1000 });
  delete f.boards;
  leaveAudience(st, code);
  await save(G, st);
  if (f.pid && storeOf) await dropFriendDocs(storeOf, f.pid);
  if (storeOf) await dropFriendDecks(storeOf, code);
  try {
    await register({ G, net });
    const seed = await seedOf(G), mine = await Id.address(seed), t = net.t();
    const msg = Id.line("block", mine, code, 1, t);
    await net.post("/v1/block", await devSigned(seed, { code: mine, about: code, on: 1, t, sig: await Id.sign(seed, msg) }, msg));
    // the block lies on the server too: lifting it must go there (performance d46a4436, PC = web)
    const st2 = await load(G);
    if (st2.friends[code]) { st2.friends[code].on_server = true; await save(G, st2); f.on_server = true; }
  } catch (e) { console.info("mailbox: block on the server", e?.kind); }
  return { code, ...f };
}

// lifting a block (lead 08.11., before the ship – the web had no way back): the server first (/v1/block on:0, signed
// like the block, + sig_dev with a registry); no connection -> it throws and nothing changed here. Then the entry goes:
// the person can send a friend request again (and is asked like anyone new)
// does this block (maybe) lie on the server? marked when the server took it; an older one without the mark counts if the
// person came through the mailbox (a sign key) – only one that never left this device is purely local (PC: d46a4436)
export const blockOnServer = f => !!(f?.on_server || (!("on_server" in (f || {})) && f?.sign_pk));

// localOnly: a purely local block (blockOnServer false) while the mailbox is off – lifted here at once, nothing sent
export async function unblock({ G, net, code, localOnly = false }) {
  code = norm(code);
  if (localOnly) {
    const st0 = await load(G);
    if (blockOnServer(st0.friends[code])) throw new RelayError("other", "this block may lie on the server");
    if (st0.friends[code]?.status === "blocked") delete st0.friends[code];
    await save(G, st0);
    return true;
  }
  await register({ G, net });
  const seed = await seedOf(G), mine = await Id.address(seed), t = net.t();
  const msg = Id.line("block", mine, code, 0, t);
  await net.post("/v1/block", await devSigned(seed, { code: mine, about: code, on: 0, t, sig: await Id.sign(seed, msg) }, msg));
  const st = await load(G);
  if (st.friends[code]?.status === "blocked") delete st.friends[code];
  await save(G, st);
  return true;
}
// the people blocked through the mailbox -> [{code, name}] (the page lists them with „Unblock“)
export async function blockedList({ G }) {
  const st = await load(G);
  return Object.entries(st.friends || {}).filter(([, f]) => f?.status === "blocked")
    .map(([code, f]) => ({ code, name: f.name || "", server: blockOnServer(f) }));
}

// ---------- who gets what I share (the desktop's audience, AUDIENCE_V 2: only these – nobody without a choice) ----------
function leaveAudience(st, code) {
  if (st.audience?.codes) st.audience.codes = st.audience.codes.filter(c => c !== norm(code));
}
export async function shareCodes({ G }) {
  const st = await load(G);
  const ok = Object.entries(st.friends).filter(([, f]) => f.status === "ok").map(([c]) => c);
  const on = new Set(st.audience?.codes || []);
  return ok.filter(c => on.has(c));
}
export async function setShare({ G, code, on }) {
  const st = await load(G);
  const codes = (st.audience?.codes || []).filter(c => c !== norm(code));
  if (on) codes.push(norm(code));
  st.audience = { mode: "only", codes };
  await save(G, st);
}

// ---------- posting and fetching boards ----------
export function slimExport(data) {
  const d = { ...data };
  for (const k of ["c", "lib"]) if (Array.isArray(d[k])) d[k] = d[k].map(c => (Array.isArray(c) ? c.slice(0, 5) : c));
  return d;
}

export function serverTime(res, tLocal) {
  let srv;
  try { srv = res.t ? Math.trunc(Number(res.t)) : Math.trunc(Number(res.until)) - BOARD_DAYS * 86400; } catch (e) { return tLocal; }
  return Number.isFinite(srv) && Math.abs(srv - tLocal) <= 86400 ? srv : tLocal;
}
export const sameBase = (fetched, base) => !!fetched && Math.abs(Math.trunc(fetched || 0) - Math.trunc(base || 0)) <= BASE_SLACK;

export async function boardPut({ G, net }, game, slot, payload, audience = null, title = "") {
  const st = await load(G);
  st.posted ||= {};
  if (!st.posted[`${game}/${slot}`] && Object.keys(st.posted).length >= MAX_SLOTS)
    throw new RelayError("other", `the mailbox holds at most ${MAX_SLOTS} shared things`);
  await register({ G, net });
  const seed = await seedOf(G), code = await Id.address(seed);
  const key = await Id.newBoardKey();
  const data = await Id.boardSeal(key, payload);
  let t = net.t();
  const putMsg = Id.line("board_put", code, game, slot, await Id.digest(data), t);
  const res = await net.post("/v1/board/put", await devSigned(seed, { code, game, slot, t, data, sig: await Id.sign(seed, putMsg) }, putMsg));
  const until = Math.trunc(res.until || t + BOARD_DAYS * 86400);
  t = serverTime(res, t);
  const n = { c: (payload.c || []).length, w: (payload.w || []).length };
  const targets = audience ?? await shareCodes({ G });
  let sent = 0;
  const errors = [];
  for (const c of targets) {
    try {
      await send({ G, net }, c, "board_key", { game, slot, key, t, until, n, title: String(title || "").slice(0, 60) },
                 { game, signPk: st.friends[c]?.sign_pk });
      sent++;
    } catch (e) { errors.push(`friend ${short(c)}: ${e.kind}`); }
  }
  const st2 = await load(G);
  // p: when this device posted it (a new key each time) – sharing.rekeyOnce tells a slot posted anew by it
  (st2.posted ||= {})[`${game}/${slot}`] = { t, until, to: [...targets], n, lib: !!payload.lib, p: Date.now() };
  // posted anew: a "gone" still owed for this slot must never follow the new key to a friend who has it now (one who
  // doesn't – switched off, removed – still gets it)
  if (st2.gone_out) st2.gone_out = st2.gone_out.filter(g => `${g.game}/${g.slot}` !== `${game}/${slot}` || !targets.includes(g.to));
  await save(G, st2);
  return { n: sent, errors };
}

export const shareLists = ({ G, net, game, payload, audience = null }) => boardPut({ G, net }, game, BOARD_LISTS, slimExport(payload), audience);

export async function withdraw({ G, net, game, slot = BOARD_LISTS }) {
  await register({ G, net });
  const seed = await seedOf(G), code = await Id.address(seed), t = net.t(), msg = Id.line("board_del", code, game, slot, t);
  await net.post("/v1/board/del", await devSigned(seed, { code, game, slot, t, sig: await Id.sign(seed, msg) }, msg));
  const st = await load(G);
  const info = (st.posted || {})[`${game}/${slot}`] || {};
  delete (st.posted || {})[`${game}/${slot}`];
  await save(G, st);
  let n = 0;
  const owed = [];
  for (const c of info.to || []) {
    if (st.friends[c]?.status !== "ok") continue;
    try { await send({ G, net }, c, "board_gone", { game, slot }, { game, signPk: st.friends[c].sign_pk }); n++; } catch (e) { owed.push(c); }
  }
  // not delivered (no connection): kept, goneRetry sends it later – the friend must still drop their copy (lead 04.12.)
  await owe(G, owed.map(to => ({ to, game, slot })));
  return n;
}

// "gone" parcels not delivered: kept in the relay state (gone_out) for goneRetry; pk: the key of someone who is no
// friend any more (removed, blocked) – they are still asked to delete
async function owe(G, list) {
  if (!list.length) return;
  const st = await load(G), have = new Set((st.gone_out || []).map(owedKey));
  st.gone_out = [...(st.gone_out || []), ...list.filter(g => !have.has(owedKey(g)))];
  await save(G, st);
}

const owedKey = g => g.kind === FRIEND_GONE ? `${g.to}|${FRIEND_GONE}` : `${g.to}|${g.game}/${g.slot}`;
// „friend_gone“ (lead/Gordon 07.12.2026, the desktop's desk-friendgone): the removed/blocked friend's app drops this
// friend entirely – entry, name, card back, copies. Owed until delivered; after half a year it lapses (the posts too).
export const FRIEND_GONE = "friend_gone";
const FRIEND_GONE_KEEP = 183 * 86400;

// the "gone" parcels still owed (withdraw/revoke without a connection): sent again; a friend who is no longer one and
// was not cut off on purpose (no pk): dropped
// -> number sent
export async function goneRetry({ G, net }) {
  const owed = (await load(G)).gone_out || [];
  if (!owed.length) return 0;
  const done = new Set();
  let n = 0;
  for (const g of owed) {
    const f = (await load(G)).friends[g.to];
    const pk = g.pk || (f?.status === "ok" ? f.sign_pk : null);
    if (!pk) { done.add(g); continue; }
    if (g.kind === FRIEND_GONE) {
      if (net.t() - (g.t || 0) > FRIEND_GONE_KEEP) { done.add(g); continue; }
      try { await send({ G, net }, g.to, FRIEND_GONE, {}, { signPk: pk }); done.add(g); n++; } catch (e) { /* stays: next time */ }
      continue;
    }
    try { await send({ G, net }, g.to, "board_gone", { game: g.game, slot: g.slot }, { game: g.game, signPk: pk }); done.add(g); n++; }
    catch (e) { /* stays: next time */ }
  }
  const st = await load(G), gone = new Set([...done].map(owedKey));
  st.gone_out = (st.gone_out || []).filter(g => !gone.has(owedKey(g)));
  if (!st.gone_out.length) delete st.gone_out;
  await save(G, st);
  return n;
}

// ---------- what I posted: switching a friend off, new keys, everything off (the desktop's relay.py) ----------
export const DELTA_MAX = 400;   // more changed entries since the last full post: better post everything anew
export async function posted({ G }, game, slot = BOARD_LISTS) { return ((await load(G)).posted || {})[`${game}/${slot}`] || null; }
export async function slotsUsed({ G }) { return Object.keys((await load(G)).posted || {}).length; }
export async function okFriends({ G }) {
  return Object.fromEntries(Object.entries((await load(G)).friends).filter(([, f]) => f.status === "ok"));
}

// a friend switched off: the posts they had ("game/slot") – and they are taken off each post's list right away.
// Decided before the new posts (rekey) rewrite who had what.
export async function revokePlan({ G }, code) {
  code = norm(code);
  const st = await load(G), had = [];
  for (const [k, info] of Object.entries(st.posted || {})) {
    if ((info.to || []).includes(code)) {
      had.push(k);
      info.to = info.to.filter(c => c !== code);
    }
  }
  if (had.length) await save(G, st);
  return had;
}

// a friend removed or blocked (lead/legal 04.12.2026, like switching them off – the desktop's relay_ctl): decided here
// on the device before anything is sent – the posts they had come off their list, and they are owed a "gone" each (with
// their key, which a removal deletes). Then: cutOff sends them (goneRetry), sharing.rekey gives the rest a new key.
// Last of all a „friend_gone“: their app drops me entirely (entry, name, card back) – the board_gone first, so older apps
// at least drop the copies (lead/Gordon 07.12.2026, the desktop's format).
export async function cutOffPlan({ G }, code, now = Date.now() / 1000) {
  code = norm(code);
  const f = (await load(G)).friends[code], pk = f?.sign_pk || null;
  if (!pk || !["ok", "out", "in"].includes(f.status)) return [];   // as the desktop's cut_off_plan (705223a4)
  const had = await revokePlan({ G }, code);
  return pk ? [...had.map(k => ({ to: code, game: k.slice(0, k.indexOf("/")), slot: k.slice(k.indexOf("/") + 1), pk })),
               { to: code, kind: FRIEND_GONE, pk, t: Math.trunc(now) }] : [];
}
export async function cutOff({ G, net }, plan) {
  await owe(G, plan);
  return goneRetry({ G, net });
}

// ask the switched-off friend's app to delete my shared content: board_gone for each post they had. -> parcels sent
export async function revoke({ G, net }, code, keys) {
  code = norm(code);
  const f = (await load(G)).friends[code] || {};
  let n = 0;
  const owed = [];
  for (const k of keys) {
    const i = k.indexOf("/"), game = k.slice(0, i), slot = k.slice(i + 1);
    try { await send({ G, net }, code, "board_gone", { game, slot }, { game, signPk: f.sign_pk }); n++; }
    catch (e) { console.info("mailbox: revoke", k, e?.kind); if (f.sign_pk) owed.push({ to: code, game, slot, pk: f.sign_pk }); }
  }
  await owe(G, owed);
  return n;
}

// which posted lists need a new key: [lists of the open game posted?, lists of other games ["game/lists"]] – only the
// open game's lists can be built now, the others are taken off the server (retire) and posted again when that game is
// open. Binders: all games (sharing.js autoShare with force).
export async function rekeyPlan({ G }, game) {
  const keys = Object.keys((await load(G)).posted || {});
  const slotOf = k => k.slice(k.indexOf("/") + 1), gameOf = k => k.slice(0, k.indexOf("/"));
  return [keys.includes(`${game}/${BOARD_LISTS}`), keys.filter(k => (slotOf(k) === BOARD_LISTS || slotOf(k) === BOARD_DECKS) && gameOf(k) !== game)];
}

// delete posted content from the server without telling the friends (they keep their copy) and mark it "stale", so the
// next lists round posts it anew with a fresh key. -> number deleted
export async function retire({ G, net }, keys) {
  await register({ G, net });
  const seed = await seedOf(G), code = await Id.address(seed);
  let n = 0;
  for (const k of keys) {
    const i = k.indexOf("/"), game = k.slice(0, i), slot = k.slice(i + 1), t = net.t();
    try {
      const msg = Id.line("board_del", code, game, slot, t);
      await net.post("/v1/board/del", await devSigned(seed, { code, game, slot, t, sig: await Id.sign(seed, msg) }, msg));
    } catch (e) { console.info("mailbox: retire", k, e?.kind); continue; }
    const st = await load(G);
    if (st.posted?.[k]) { st.posted[k].stale = true; await save(G, st); }
    n++;
  }
  return n;
}

// leaving Full Orbit (sharing.leftOrbit): a mark while it isn't through – {old: true} when found at the start without
// one, i.e. a web that left before the fix (0.9.12.109); through: the old case leaves a one-time note on the profile
// (legal 04.12.2026: only where catching up really ran, only after it went through)
export async function leaveMark({ G }, old) {
  const st = await load(G);
  if (st.leaving) return;
  st.leaving = { old: !!old };
  await save(G, st);
}
// back in Full Orbit (full) or nothing left posted below it: the mark goes; -> true when the note is due now
export async function leaveEnd({ G }, { full = false } = {}) {
  const st = await load(G);
  if (!st.leaving) return false;
  const note = !full && st.leaving.old === true;
  delete st.leaving;
  if (note) st.leave_note = true;
  await save(G, st);
  return note;
}
export async function leaveNote({ G }) { return (await load(G)).leave_note === true; }
export async function leaveNoteSeen({ G }) {
  const st = await load(G);
  if (!st.leave_note) return;
  delete st.leave_note;
  await save(G, st);
}

// the exchange off (leaving Full Orbit): withdraw everything shared, all games, lists, binders and decks. A slot that
// fails stays in "posted" – the next round takes it (sharing.leftOrbit). stop(): checked before each slot (back in Full
// Orbit meanwhile: what is still posted stays)
export async function withdrawAll({ G, net }, { stop = null } = {}) {
  let n = 0;
  for (const k of Object.keys((await load(G)).posted || {})) {
    if (stop && await stop()) break;
    const i = k.indexOf("/");
    try { n += await withdraw({ G, net, game: k.slice(0, i), slot: k.slice(i + 1) }); } catch (e) { /* stays posted: next time */ }
  }
  return n;
}

// short form of a trade file for comparison: {set|number|lang|foil: count, "w:"name: count, …|l: count (the library)}
export function fingerprint(data) {
  const out = {};
  for (const c of data?.c || []) if (Array.isArray(c) && c.length >= 5) out[`${c[0]}|${c[1]}|${c[2]}|${c[3] ? 1 : 0}`] = Math.trunc(Number(c[4]) || 0);
  for (const w of data?.w || []) if (Array.isArray(w) && w.length) out["w:" + String(w[0])] = Math.trunc(Number(w.length > 1 ? w[1] : 1) || 0);
  for (const c of data?.lib || []) {
    if (!Array.isArray(c) || c.length < 5) continue;
    const k = `${c[0]}|${c[1]}|${c[2]}|${c[3] ? 1 : 0}${LIB_KEY}`;
    out[k] = (out[k] || 0) + Math.trunc(Number(c[4]) || 0);
  }
  return out;
}
export const hasLib = fp => Object.keys(fp || {}).some(k => k.endsWith(LIB_KEY) && !k.startsWith("w:"));
const allKeys = (a, b) => new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
// how many entries changed since posting
export const changes = (old, neu) => [...allKeys(old, neu)].filter(k => (old || {})[k] !== (neu || {})[k]).length;
// the changes as new counts {key: count} (0 = gone) – absolute: applying twice ends at the same state
export const delta = (old, neu) => Object.fromEntries([...allKeys(old, neu)].filter(k => (old || {})[k] !== (neu || {})[k])
  .map(k => [k, Math.trunc(Number((neu || {})[k]) || 0)]));

// only the changes to the friends (instead of posting everything): one small parcel per friend, base = time of the full
// post they refer to. -> {n, errors}
export async function sendDelta({ G, net }, game, base, d, pid, audience = null) {
  const targets = audience ?? await shareCodes({ G });
  const st = await load(G);
  let n = 0;
  const errors = [];
  for (const c of targets) {
    try {
      await send({ G, net }, c, "list_delta", { base: Math.trunc(base), d, id: pid }, { game, signPk: st.friends[c]?.sign_pk, slot: `delta-${game}` });
      n++;
    } catch (e) { errors.push(`friend ${short(c)}: ${e.kind}`); }
  }
  return { n, errors };
}

export async function boardGet({ G, net }, owner, game, slot, keyB64) {
  await register({ G, net });
  const seed = await seedOf(G), code = await Id.address(seed), t = net.t();
  owner = norm(owner);
  // the READER's registry counts (Gordon 08.11.): a friend without one reads on without
  const msg = Id.line("board_get", code, owner, game, slot, t);
  const res = await net.post("/v1/board/get", await devSigned(seed, { code, owner, game, slot, t, sig: await Id.sign(seed, msg) }, msg));
  return { body: await Id.boardOpen(keyB64, res.data), t: Math.trunc(res.t || 0) };
}

// a trade file from a friend: only card rows, the profile ID must be the friend's (it becomes a document id)
export function cleanList(body, f) {
  if (body?.app !== "BentCorner" || !Array.isArray(body.c) || !Array.isArray(body.w ?? [])) return null;
  const pid = String(body.id || "");
  if (!f.pid || pid !== f.pid || !SAFE.test(pid)) return null;   // no ID of the friend: no list (review H2-1)
  const d = {};
  for (const k of ["v", "app", "id", "date", "what", "c", "w", "lib"]) if (k in body) d[k] = body[k];
  d.name = f.name || [...String(body.name || "")].slice(0, 40).join("");
  d.back = shownBack(f);
  // H2-5: every row in shape, the whole list within MAX_ROWS – else the list isn't taken
  for (const k of ["c", "w", "lib"]) {
    if (!(k in d)) continue;
    if (!Array.isArray(d[k]) || d[k].length > MAX_ROWS) return null;
    const rows = d[k].map(k === "w" ? cleanWish : cleanRow);
    if (rows.some(x => x === null)) return null;
    d[k] = rows;
  }
  return d;
}

// into the game's friends like an imported friend file (Trade.friendFromImport), source "relay"; names filled when the
// page passes names(game, rows) – posted content comes without card names. -> what is new: "lists" | "library" | null
async function storeList(storeOf, game, d, names = null) {
  const store = storeOf(game);
  const tr = await Trade.load(store);
  const before = tr.friend(d.id);
  const out = tr.friendFromImport({ kind: "bentcorner", data: d });
  if (names) await names(game, [...(out.cards || []), ...(out.library || [])]);
  out.source = "relay";
  tr.saveFriend(out);
  await tr.save();
  return change(before, out);
}
function change(old, nu) {
  const rows = (d, ...keys) => keys.flatMap(k => (d?.[k] || []).map(r => JSON.stringify(Array.isArray(r) ? r.slice(0, 5) : r))).sort();
  if ((nu.cards?.length || nu.wants?.length) && JSON.stringify(rows(old, "cards", "wants")) !== JSON.stringify(rows(nu, "cards", "wants"))) return "lists";
  if (nu.library?.length && !old?.library?.length) return "library";
  return null;
}
async function dropFriendDocs(storeOf, pid, games = null) {
  for (const g of games || storeOf.games?.() || ["mtg"]) {
    try { await storeOf(g).del("friends", pid); } catch (e) { /* not there */ }
  }
}
// the decks a friend shares with me (logic/deckfriends.js): gone when the sharing ends – removed, blocked, board_gone
async function dropFriendDecks(storeOf, code, games = null) {
  for (const g of games || storeOf.games?.() || ["mtg"]) await DF.dropFriendDecks(storeOf, g, norm(code));
}

// A friend whose address is gone at the server („Alles löschen, auch online“ – /v1/forget drops the „gone“ parcels they
// sent, so nothing else would ever tell us): their copies go here – lists, library, decks, binder keys (lead/legal/Gordon
// 05.12.2026). Only on an unambiguous answer about EXACTLY this address: the read said 410 {gone} and nothing else (no
// note for me = moved, no fwd, no removed device, no per_device) AND /v1/key/<their address> says 410 {gone} too – a
// question about them only, so a 410 about my own address (asked first by the server) can't be taken for theirs. Never on
// a network error, 5xx, 404 or a time-out. legal 05.12.: everything goes, like removing the friend – copies, keys and the
// entry with name and card back, quietly (docs/entscheidungen/loeschen-gone.md); finished trade tickets stay (remove()).
const GONE_DROPS_ENTRY = true;
const MOVE_KEYS = ["moved", "fwd", "removed", "per_device", "by"];
export const goneAnswer = e => e?.status === 410 && e.body?.gone === true && !MOVE_KEYS.some(k => k in (e.body || {}));
export async function healGone({ G, net, storeOf }, code, e) {
  code = norm(code);
  if (!code || !goneAnswer(e)) return false;
  try { await net.get(`/v1/key/${code}`); return false; }   // the address answers: not gone
  catch (e2) { if (!goneAnswer(e2)) return false; }        // 404, net, 5xx …: not sure – nothing happens
  const st = await load(G), f = st.friends[code];
  if (!f || f.status !== "ok") return false;   // blocked / asked: their own ways
  if (GONE_DROPS_ENTRY) { await remove({ G, code, storeOf }); return true; }
  const pid = f.pid;
  delete f.boards;
  f.gone = Math.trunc(Date.now() / 1000);
  leaveAudience(st, code);
  await save(G, st);
  if (pid && storeOf) await dropFriendDocs(storeOf, pid);
  if (storeOf) await dropFriendDecks(storeOf, code);
  return true;
}

// once a day for every friend: is their address still there? board/get checks the owner before the post (box.py: key,
// then _moved_fail with me as the asking friend), so it answers for friends who share nothing too. -> number healed
export async function goneCheck({ G, net, storeOf }, { max = 30 } = {}) {
  let n = 0;
  for (const [code, f] of Object.entries(await okFriends({ G })).slice(0, max)) {
    const k = Object.keys(f.boards || {})[0] || `mtg/${BOARD_LISTS}`, i = k.indexOf("/");
    try { await boardGet({ G, net }, code, k.slice(0, i), k.slice(i + 1), (f.boards || {})[k]?.key || ""); }
    catch (e) { if (await healGone({ G, net, storeOf }, code, e)) n++; }
  }
  return n;
}

// „Start a new ID“ (performance's desk-thief: relay.{friends, posted, audience, …} gone): every friend's data here and
// the whole mailbox state – nothing of the old ID's friendships stays
export async function dropAllFriends({ G, storeOf = null }) {
  const st = await load(G);
  if (storeOf) for (const [code, f] of Object.entries(st.friends || {})) {
    if (f?.pid) await dropFriendDocs(storeOf, f.pid);
    await dropFriendDecks(storeOf, code);
  }
  await G.put("settings", { id: STATE, v: { friends: {} } });
}

export const fetchBoard = async (ctx, code, game, slot = BOARD_LISTS) => (await boardIn(ctx, code, game, slot)).n;
// the same, and what is new for the eye: -> {n, what: "lists" | "library" | null} (poll tells the page – ports 21.11.2026:
// lists come through the board, and the page said „New lists from …“ only for the old direct parcel)
async function boardIn({ G, net, storeOf, names = null }, code, game, slot = BOARD_LISTS) {
  code = norm(code);
  const st = await load(G);
  const f = st.friends[code] || {};
  const b = (f.boards || {})[`${game}/${slot}`];
  if (!b) throw new RelayError("other", "this friend hasn't posted anything for you");
  const { body, t } = await boardGet({ G, net }, code, game, slot, b.key);
  const d = cleanList(body, f);
  if (!d) throw new RelayError("other", "posted content doesn't match this friend");
  d.date = t || d.date;
  const what = await storeList(storeOf, game, d, names);
  const st2 = await load(G);
  const f2 = st2.friends[code];
  if (f2) {
    f2.last_change = what;
    f2.last_list = Date.now() / 1000;
    if (f2.boards?.[`${game}/${slot}`]) f2.boards[`${game}/${slot}`].fetched = t;
    await save(G, st2);
  }
  return { n: (d.c || []).length, what };
}

// a friend's shared decks of a game (the post "decks"): fetched, read by the format (deckfriends.readPost – a newer format
// is not shown), kept here as the copy; a post without decks drops it. -> number of decks
export async function decksIn({ G, net, storeOf }, code, game) {
  code = norm(code);
  const f = (await load(G)).friends[code] || {};
  const b = (f.boards || {})[`${game}/${BOARD_DECKS}`];
  if (!b || f.status !== "ok") throw new RelayError("other", "this friend hasn't posted decks for you");
  const { body, t } = await boardGet({ G, net }, code, game, BOARD_DECKS, b.key);
  const decks = DF.readPost(body);
  if (decks === null) return 0;   // not a decks post / a newer format: nothing changes here
  await DF.keepFriendDecks(storeOf, game, code, decks, t);
  const st2 = await load(G), f2 = st2.friends[code];
  if (f2?.boards?.[`${game}/${BOARD_DECKS}`]) { f2.boards[`${game}/${BOARD_DECKS}`].fetched = t; await save(G, st2); }
  return decks.length;
}

export async function binder({ G, net }, code, game, slot) {
  const st = await load(G);
  const b = (st.friends[norm(code)]?.boards || {})[`${game}/${slot}`];
  if (!b) throw new RelayError("other", "this binder isn't posted (anymore)");
  const { body } = await boardGet({ G, net }, code, game, slot, b.key);
  if (body?.kind !== "binder" || !Array.isArray(body.slots)) throw new RelayError("other", "that's not a binder");
  body.slots = body.slots.slice(0, 4000).map(s => (s === null || (Array.isArray(s) && s.length >= 4) ? s : null));
  return body;
}

// a friend's changes onto their stored list: trade list, wants, and – keys ending in "|l" – their library.
// -> false if there is no stored list (or library changes for a list without one): fetch the full post instead
export async function applyDelta(storeOf, game, pid, d) {
  const store = storeOf(game);
  const data = await store.get("friends", pid).catch(() => null);
  if (!data) return false;
  const key = c => `${c[0]}|${c[1]}|${c[2]}|${c[3] ? 1 : 0}`;
  const cards = new Map((data.cards || []).filter(c => Array.isArray(c) && c.length >= 5).map(c => [key(c), c]));
  const wants = new Map((data.wants || []).filter(w => Array.isArray(w) && w.length).map(w => [String(w[0]), w]));
  const lib = Array.isArray(data.library) ? new Map(data.library.filter(c => Array.isArray(c) && c.length >= 5).map(c => [key(c), c])) : null;
  for (const [k, v0] of Object.entries(d)) {
    const v = Math.max(0, Math.min(9999, Math.trunc(Number(v0) || 0)));
    if (k.startsWith("w:")) {
      const name = k.slice(2, 202);
      if (v === 0) wants.delete(name);
      else if (wants.has(name)) { const w = wants.get(name); if (w.length > 1) w[1] = v; else w.push(v); }
      else wants.set(name, [name, v]);
      continue;
    }
    const parts = k.split("|");
    if (parts.slice(0, 3).some(x => x.length > 12)) continue;   // H2-5: set / number / lang short
    let target = cards, kk = k;
    if (parts.length === 5 && k.endsWith(LIB_KEY)) {
      if (lib === null) return false;
      target = lib; kk = k.slice(0, -LIB_KEY.length);
    } else if (parts.length !== 4) continue;
    const p = kk.split("|");
    if (v === 0) target.delete(kk);
    else if (target.has(kk)) target.get(kk)[4] = v;
    else target.set(kk, [p[0], p[1], p[2], Number(p[3]), v]);
  }
  if (cards.size + wants.size + (lib?.size || 0) > MAX_ROWS) return false;   // H2-5: too big – the full post instead
  data.cards = [...cards.values()];
  data.wants = [...wants.values()];
  if (lib) data.library = [...lib.values()];
  data.imported = data.date = Date.now() / 1000;
  await store.put("friends", data);
  return true;
}

// ---------- tickets (desktop net/relay.py, lead/legal 06.11.) ----------
export const ticketSlot = x => "tk-" + String(x || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 37);
// ---------- reporting a friend (the desktop's net/relay.py report / report_content, PC = web; Oliver 30.11.2026) ----------
// Bent°Corner can't read along: the reporter sends what they see – name, card back (text + picture), the titles of what the
// friend shared. The server (box.py _report) checks: a known address, content ≤ MAX_REPORT as JSON, back_png plain base64,
// MAX_REPORTS_DAY a day; the signature over "report|me|about|sha256(reason|note|content)|t" – content the same compact JSON
// as Python's json.dumps(ensure_ascii=False, separators=(",", ":")) of what we send (JSON.stringify: the same text).
export const REPORT_REASONS = ["illegal", "sexual", "hate", "harass", "other"];
export const MAX_REPORT = 600 * 1024;
export const reportRaw = content => JSON.stringify(content || {});
export const reportDigest = (reason, note, content) => Id.digest(`${reason}|${note}|${reportRaw(content)}`);
// png(back) -> plain base64 of the back's picture (the page draws it; none in tests) – left out when it doesn't fit
// deck sharing (legal 04.12.2026, c): the titles of the decks they share go along too – read from the copy here (the
// key parcel carries no deck name); the post "decks" itself is no title
export async function reportContent({ G, storeOf = null }, code, { png = null } = {}) {
  const f = (await load(G)).friends[norm(code)] || {};
  const titles = Object.entries(f.boards || {}).filter(([k]) => !k.endsWith(`/${BOARD_DECKS}`)).map(([k, b]) => String(b?.title || k));
  if (storeOf) for (const g of storeOf.games?.() || ["mtg"]) for (const d of await DF.friendDecks(storeOf, g, norm(code))) titles.push(String(d.name || ""));
  const out = { name: f.name || "", back: f.back || "",
                shared: [...new Set(titles.filter(Boolean))].sort().slice(0, 40) };
  if (f.back && png) {
    try {
      const b64 = await png(f.back);
      if (typeof b64 === "string" && /^[A-Za-z0-9+/]+={0,2}$/.test(b64) && reportRaw({ ...out, back_png: b64 }).length <= MAX_REPORT) out.back_png = b64;
    } catch (e) { console.info("report: no picture of the back", e); }   // the report works without it (PC alike)
  }
  return out;
}
export async function report({ G, net }, code, reason, note = "", content = {}) {
  code = norm(code);
  if (!code) throw new RelayError("unknown", "unknown ID");
  await register({ G, net });
  const seed = await seedOf(G), me = await Id.address(seed), t = net.t();
  reason = String(reason || "other").slice(0, 40);
  note = String(note || "").slice(0, 2000);
  const msg = Id.line("report", me, code, await reportDigest(reason, note, content), t);
  const d = await net.post("/v1/report", { code: me, about: code, reason, note, content: content || {}, t, sig: await Id.sign(seed, msg) });
  return d?.id ?? null;
}
// report + „Block right away“ (legal 30.11.2026, Auflage 3: the switch must hold even when sending fails): what is seen
// goes in first (the block drops their boards – the titles must still go along), then the block on this device (block()
// never throws for the network), then the report. The server takes a report about a blocked ID (box.py _report checks
// no blocks). -> {id, blocked} or throws the report's error, with e.blocked = true when the block was made before it
export async function reportAndBlock({ G, net, storeOf = null }, code, reason, note = "", { png = null, block: blk = false } = {}) {
  if (!norm(code)) throw new RelayError("unknown", "unknown ID");
  const content = await reportContent({ G, storeOf }, code, { png });
  if (blk) await block({ G, net, code, storeOf });
  try { return { id: await report({ G, net }, code, reason, note, content), blocked: !!blk }; } catch (e) {
    if (blk && e && typeof e === "object") e.blocked = true;   // the page says what happened: not sent, but blocked
    throw e;
  }
}

export async function friendOfProfile({ G }, pid) {
  if (!pid) return null;
  const st = await load(G);
  return Object.entries(st.friends).find(([, f]) => f.status === "ok" && f.pid === pid)?.[0] || null;
}
async function deliver(fn) {
  try { await fn(); return { ok: true, status: 200 }; } catch (e) {
    if (e instanceof RelayError) return { ok: false, status: e.status };
    throw e;
  }
}
export async function sendTicket({ G, net, code, ticket }) {
  const st = await load(G);
  return deliver(() => send({ G, net }, code, "ticket", { tk: ticket },
                            { game: ticket.g || "mtg", signPk: st.friends[norm(code)]?.sign_pk, slot: ticketSlot(ticket.x || ticket.id) }));
}
export async function sendTicketGone({ G, net, code, x, n = 1, why = "withdrawn" }) {
  const st = await load(G);
  return deliver(() => send({ G, net }, code, "ticket_gone", { x: String(x), n: Math.trunc(n || 1), why: why === "declined" ? "declined" : "withdrawn" },
                            { signPk: st.friends[norm(code)]?.sign_pk, slot: ticketSlot(x) }));
}
export function cleanTicket(tk, f, myPid) {
  if (!TK.valid(tk)) return null;   // review H2-4: library's PC ticket checker 1:1
  const fr = tk.f, to = tk.o;
  if (!(Array.isArray(fr) && Array.isArray(to) && fr.length === 2 && to.length === 2)) return null;
  if (!Array.isArray(tk.a) || !Array.isArray(tk.b) || tk.a.length + tk.b.length > TICKET_MAX) return null;
  if (!tk.id || !SAFE.test(String(tk.x || tk.id))) return null;
  if (!f.pid || String(fr[0]) !== f.pid || !myPid || String(to[0]) !== myPid) return null;
  return tk;
}

// ---------- applying a parcel (desktop relay.apply) ----------
// a note from a friend's NEW address (the desktop's relay._moved_note): genuine only with the OLD key's signature over
// "rekey_friend|old|new|<me>|t" and a new key that is the new address (and the parcel's sender). Marked at the old
// entry ("moved"), the user decides (answerMove). -> event {kind: "moved", code: old, name} or null
async function movedNote(st, body, sender, senderPk, me, oldGone = false) {
  const old = norm(body.old), neu = norm(body.new);
  const f = st.friends[old];
  if (!f || f.status !== "ok" || !f.sign_pk || !neu || neu !== norm(sender)) return null;
  if (f.moved?.new && f.moved.new !== neu) return null;   // M8: a waiting move with another new is never overwritten
  const npk = String(body.new_sign_pk || "");
  try {
    if (await Id.addressOfKey(npk) !== neu || npk !== senderPk) return null;
    const t = Math.trunc(Number(body.t) || 0);
    if (!(await Id.verify(f.sign_pk, Id.line("rekey_friend", old, neu, me, t), String(body.sig_old || "")))) return null;
    f.moved = { new: neu, new_sign_pk: npk, t, old_gone: !!oldGone };
  } catch (e) {
    return null;   // forged: nothing happens
  }
  return { kind: "moved", code: old, name: f.name };
}

// the user's answer to a friend's move (the desktop's relay.move_answer). Accept: the entry goes to the new address
// (name, back, status, boards stay; shared with them stays switched on – the caller posts my things anew, e.g.
// sharing.rekey). Decline: nothing moves. -> the friend's address now
export async function answerMove({ G, code, accept }) {
  const st = await load(G);
  const old = norm(code), f = st.friends[old];
  if (!f?.moved) return old;
  const mv = f.moved;
  delete f.moved;
  if (!accept) {
    f.move_declined = mv.new;
    await save(G, st);
    return old;
  }
  Object.assign(f, { sign_pk: mv.new_sign_pk, t: Date.now() / 1000 });
  delete f.move_declined;
  st.friends[mv.new] = f;
  delete st.friends[old];
  if (st.audience?.codes?.includes(old)) st.audience.codes = st.audience.codes.map(c => (c === old ? mv.new : c));
  for (const info of Object.values(st.posted || {})) if (info.to?.includes(old)) info.to = info.to.map(c => (c === old ? mv.new : c));
  await save(G, st);
  return mv.new;
}

// a friend's profile ID (review H2-1, 08.11.): fixed once with the friendship – a later parcel can't change it, an empty
// one never replaces one, and an ID another friend already has is never given to a second (it is the key of their lists
// and the address of tickets „to“ them)
function keepPid(st, code, person) {
  const f = st.friends[code];
  if (f?.pid) return { ...person, pid: f.pid };
  const taken = person.pid && Object.entries(st.friends).some(([c, o]) => c !== code && o?.pid === person.pid);
  return { ...person, pid: taken ? "" : person.pid };
}

// M8 (performance's desk-m8-movenote, 08.11., PC = web): a move note that comes as a PARCEL counts only when the server
// confirms the move – board/get on the old address (game "move-check": the box takes no "*") answers a moved address with
// 410 {moved: the note for me}; that note must be a rekey with the same old and new. Else (200/404/403, another new, no
// answer) nothing is shown. Notes from /v1/send's 410 (oldGone) come from the server already.
export async function moveConfirmed({ G, net }, old, neu) {
  if (!net) return false;
  try {
    const seed = await seedOf(G), code = await Id.address(seed), t = net.t(), owner = norm(old), game = "move-check";
    const msg = Id.line("board_get", code, owner, game, BOARD_LISTS, t);
    await net.post("/v1/board/get", await devSigned(seed, { code, owner, game, slot: BOARD_LISTS, t, sig: await Id.sign(seed, msg) }, msg));
    return false;   // the old address answers normally: no move
  } catch (e) {
    if (e?.status !== 410 || typeof e.body?.moved !== "string") return false;
    const env = await openParcel({ G, net }, e.body.moved).catch(() => null);
    const b = env?.body || {};
    return env?.kind === "rekey" && norm(b.old) === norm(old) && norm(b.new) === norm(neu);
  }
}

export async function apply({ G, net = null }, env, { oldGone = false } = {}) {
  if (env?.kind === "rekey" && !oldGone && !(await moveConfirmed({ G, net }, env.body?.old, env.body?.new))) return null;   // M8
  const st = await load(G);
  const code = norm(env.from), kind = env.kind;
  const body = env.body && typeof env.body === "object" && !Array.isArray(env.body) ? env.body : {};
  const f = st.friends[code];
  const done = async ev => { await save(G, st); return ev; };
  if (f?.status === "blocked") return null;
  if (kind === "friend") {
    const person = keepPid(st, code, cleanPerson(body));
    if (f && (f.status === "ok" || f.status === "out")) {
      const wasOut = f.status === "out";
      Object.assign(f, person, { status: "ok", sign_pk: env._sign_pk, t: Date.now() / 1000 });
      return done({ kind: "friend_ok", code, name: person.name, share: wasOut ? paired(st, code, f) : false });
    }
    if (f?.status === "no" && Date.now() / 1000 - (Number(f.t) || 0) < NO_WAIT) return null;   // H2-6: asked again too soon
    if (f?.status !== "in") {   // H2-6: a new open request – the oldest go beyond MAX_IN
      const open = Object.entries(st.friends).filter(([, x]) => x?.status === "in").sort(([, a], [, b]) => (a.t || 0) - (b.t || 0));
      for (const [c] of open.slice(0, Math.max(0, open.length - MAX_IN + 1))) delete st.friends[c];
    }
    st.friends[code] = { ...person, status: "in", sign_pk: env._sign_pk, t: Date.now() / 1000 };
    return done({ kind: "friend", code, name: person.name });
  }
  if (kind === "team") return null;   // the team's messages: the desktop checks the team key – the web shows none yet
  if (kind === "rekey") {   // a friend moved (PAIRING §3) – legal 07.11.: shown with Accept / Decline, never silent
    const ev = await movedNote(st, body, code, env._sign_pk, await Id.address(await seedOf(G)), oldGone);
    return ev ? done(ev) : null;
  }
  if (!f) return null;
  if (kind === "friend_ok" && (f.status === "out" || f.status === "ok")) {
    const wasOut = f.status === "out";
    Object.assign(f, keepPid(st, code, cleanPerson(body)), { status: "ok", t: Date.now() / 1000 });
    return done({ kind: "friend_ok", code, name: f.name, share: wasOut ? paired(st, code, f) : false });
  }
  // they removed or blocked me: all of theirs goes here, quietly, like removing them (ok, out or in; blocked: above)
  if (kind === FRIEND_GONE && ["ok", "out", "in"].includes(f.status)) return { kind: FRIEND_GONE, code, name: f.name };
  if (kind === "friend_no" && f.status === "out") {
    Object.assign(f, { status: "no", t: Date.now() / 1000 });
    return done({ kind: "friend_no", code, name: f.name });
  }
  if (f.status !== "ok") return null;
  if (kind === "board_key") {
    const game = String(body.game || ""), slot = String(body.slot || "");
    if (!GAME_OK(game) || !SAFE.test(slot) || typeof body.key !== "string" || body.key.length > 100) return null;   // H2-5
    if (!f.boards?.[`${game}/${slot}`] && Object.keys(f.boards || {}).length >= MAX_SLOTS) return null;   // H2-6
    (f.boards ||= {})[`${game}/${slot}`] = { key: body.key, t: Math.trunc(body.t || 0), until: Math.trunc(body.until || 0),
                                              title: String(body.title || "").slice(0, 60) };
    return done({ kind: "board_key", code, name: f.name, game, slot });
  }
  if (kind === "board_gone") {
    const game = String(body.game || ""), slot = String(body.slot || "");
    if (!GAME_OK(game) || !SAFE.test(slot)) return null;   // H2-5
    delete (f.boards || {})[`${game}/${slot}`];
    return done({ kind: "board_gone", code, name: f.name, game, slot, pid: f.pid || "" });
  }
  if (kind === "list_delta") {
    const game = String(env.game || ""), pid = String(body.id || ""), d = body.d;
    if (!GAME_OK(game) || !d || typeof d !== "object" || Array.isArray(d) || Object.keys(d).length > 800 || (f.pid && pid !== f.pid) || !SAFE.test(pid)) return null;
    const b = (f.boards || {})[`${game}/${BOARD_LISTS}`] || {};
    return done({ kind: "list_delta", code, name: f.name, game, pid, d, refetch: !sameBase(b.fetched, body.base) });
  }
  if (kind === "list") {
    const d = cleanList(body, f);
    if (!d) return null;
    const game = String(env.game || "mtg");
    if (!GAME_OK(game)) return null;   // H2-5: never "*" (the global store) or a namespace no page shows
    return done({ kind: "list", code, name: f.name, game, d });
  }
  if (kind === "ticket") {
    const myPid = (await me(G)).pid;
    const tk = cleanTicket(body.tk, f, myPid);
    return tk ? done({ kind: "ticket", code, name: f.name, ticket: tk }) : null;
  }
  if (kind === "ticket_gone") {
    const x = String(body.x || "");
    if (!SAFE.test(x)) return null;
    return done({ kind: "ticket_gone", code, name: f.name, x, n: Math.trunc(body.n || 1), pid: f.pid || "",
                  why: body.why === "declined" ? "declined" : "withdrawn" });
  }
  return null;
}

// one round: fetch, verify, apply, store lists / fetch posted ones, acknowledge. -> the events for the page
// S7: one round is a job – never while an ID switch runs (logic/idlock.js)
export async function poll(a) { return (await import("./idlock.js")).job(() => pollNow(a)); }
async function pollNow({ G, net, storeOf, names = null }) {
  const K = await import("./rekey.js");   // (dynamic: rekey.js imports this module)
  if ((await load(G)).rekey_pending) await K.finish({ G, net }).catch(e => console.info("mailbox: rekey notes later", e?.kind));
  let got;
  const usedSeed = await seedOf(G);   // the seed this fetch signs with (review H1-1)
  try {
    got = await fetchParcels({ G, net });
  } catch (e) {
    // this identity's own address moved (PAIRING §3): follow ("fwd") or a new identity ("gone") – the page says so
    if (e?.status === 410 && (e.body?.gone || e.body?.fwd !== undefined || e.body?.per_device)) {
      const res = await K.movedAway({ G, net, used: usedSeed }, e.body);
      if (res === "gone") return [{ kind: "removed", by: (await G.get("settings", "identity_gone").catch(() => null))?.v?.by ?? null }];
      if (res === "followed") return [{ kind: "followed" }];
    }
    throw e;
  }
  const { envs, ids } = got;
  const events = [];
  for (const env of envs) {
    let ev = null;
    try { ev = await apply({ G, net }, env); } catch (e) { console.info("mailbox: parcel", e?.message); }
    if (!ev) continue;
    try {
      if (ev.kind === "list") ev.change = await storeList(storeOf, ev.game, ev.d, names);   // ev.game: a known key (apply, H2-5)
      else if (ev.kind === "board_key" && ev.slot === BOARD_LISTS) ev.change = (await boardIn({ G, net, storeOf, names }, ev.code, ev.game)).what;
      else if (ev.kind === "board_gone" && ev.slot === BOARD_LISTS && ev.pid) await dropFriendDocs(storeOf, ev.pid, [ev.game]);
      else if (ev.kind === "board_key" && ev.slot === BOARD_DECKS) ev.change = (await decksIn({ G, net, storeOf }, ev.code, ev.game)) ? "decks" : null;
      else if (ev.kind === "board_gone" && ev.slot === BOARD_DECKS) await dropFriendDecks(storeOf, ev.code, [ev.game]);
      else if (ev.kind === FRIEND_GONE) await remove({ G, code: ev.code, storeOf });
      else if (ev.kind === "list_delta") {
        const ok = !ev.refetch && await applyDelta(storeOf, ev.game, ev.pid, ev.d);
        if (!ok) ev.change = (await boardIn({ G, net, storeOf, names }, ev.code, ev.game)).what;   // an applied delta stays quiet (as the desktop)
      }
    } catch (e) { console.info("mailbox: after", ev.kind, e?.kind || e?.message); }
    delete ev.d;
    events.push(ev);
  }
  await ack({ G, net }, ids);
  return events;
}
