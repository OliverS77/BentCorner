// L4b (live 12.12.2026, lead + scanner): a delete another connection holds fires „blocked“ and stays queued – every
// later open of that name waits behind it, after a reload too. store.js took „blocked“ for „done“: device B was emptied
// after „account deleted on A“ and then hung. Now only success counts: the database itself and the device keys are
// waited for (the page shows the „another tab“ line meanwhile), the small side databases never hold anything up.
// A small IndexedDB stand-in with the browser's order: open and delete queue per name; a delete waits until every
// connection is closed (versionchange first, then „blocked“ if one still holds).
//     node --test --test-force-exit web/scan/test/idbdrop.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { missing } from "./skipprivate.js";

const tick = () => new Promise(r => setTimeout(r, 0));
function fakeIDB() {
  const conns = new Map(), queue = new Map(), log = [];   // name -> Set(conn); name -> pending deletes
  const set = n => conns.get(n) || (conns.set(n, new Set()), conns.get(n));
  const holdsDelete = n => (queue.get(n) || []).length > 0;
  function tryDeletes(n) {
    const q = queue.get(n) || [];
    while (q.length && set(n).size === 0) { const r = q.shift(); log.push("deleted " + n); setTimeout(() => r.onsuccess?.(), 0); }
    if (!q.length) for (const w of waitingOpens.splice(0)) w();
  }
  const waitingOpens = [];
  const conn = n => {
    const c = { name: n, closed: false, onversionchange: null,
      close() { if (c.closed) return; c.closed = true; set(n).delete(c); tryDeletes(n); },
      transaction() { throw new Error("not used here"); } };
    set(n).add(c);
    return c;
  };
  return {
    log, conns, queued: n => (queue.get(n) || []).length,
    open(n) {
      const r = { result: null };
      const go = () => { r.result = conn(n); setTimeout(() => r.onsuccess?.(), 0); };
      setTimeout(() => { if (holdsDelete(n)) waitingOpens.push(go); else go(); }, 0);   // behind a hanging delete: no event at all
      return r;
    },
    deleteDatabase(n) {
      const r = {};
      setTimeout(() => {
        (queue.get(n) || queue.set(n, []).get(n)).push(r);
        for (const c of [...set(n)]) c.onversionchange?.({});
        setTimeout(() => { if (set(n).size) r.onblocked?.(); tryDeletes(n); }, 0);
      }, 0);
      return r;
    },
    // a raw connection that doesn't let go (an old page, a page kept in the back/forward cache)
    holder(n) { return conn(n); },
  };
}

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
globalThis.location ??= { hash: "", search: "", hostname: "example.test" };
globalThis.indexedDB = fakeIDB();
const S = await import("../store.js");
// line ends as git checks them out here (CRLF on Windows with autocrlf, LF elsewhere) – the checks read LF
const src = p => readFileSync(new URL("../" + p, import.meta.url), "utf-8").replace(/\r\n/g, "\n");
const HELPER = ["helfer.js", "lab.js"];   // the helper mode's pages: private – checked only where they are

test("the helper mode's pages are checked too", { skip: missing(...HELPER.map(f => new URL("../" + f, import.meta.url))) },
  () => assert.ok(HELPER.every(f => src(f).length > 0)));

test("dropDb waits for success: „blocked“ is not done – the line is on meanwhile, off once the holder lets go", async () => {
  const idb = globalThis.indexedDB = fakeIDB();
  const said = [];
  const off = S.onDbWait(on => said.push(on));
  const holder = idb.holder("bc-web");
  let done = false;
  const p = S.dropDb("bc-web").then(() => { done = true; });
  for (let i = 0; i < 5; i++) await tick();
  assert.equal(done, false, "not done while another connection holds it");
  assert.deepEqual(said, [true], "the page is told");
  holder.close();
  await p;
  assert.deepEqual(said, [true, false]);
  assert.ok(idb.log.includes("deleted bc-web"));
  off();
});

test("a connection that listens to versionchange lets go by itself – no line", async () => {
  const idb = globalThis.indexedDB = fakeIDB();
  const said = [];
  const off = S.onDbWait(on => said.push(on));
  const polite = idb.holder("bc-web");
  polite.onversionchange = () => polite.close();
  await S.dropDb("bc-web");
  assert.deepEqual(said, []);
  off();
});

test("side databases never hold anything up: not awaited, noted, tried again at the next start", async () => {
  const idb = globalThis.indexedDB = fakeIDB();
  const holder = idb.holder("bc-web-aside");
  let back = false;
  await S.dropDb("bc-web-aside", { wait: false }).then(() => { back = true; });
  assert.equal(back, true, "returns at once");
  for (let i = 0; i < 5; i++) await tick();
  assert.deepEqual(JSON.parse(mem.get("bc-drop-later")), ["bc-web-aside"], "noted for later");
  // the next start: the old queued delete is gone with the page (a new stand-in), the holder is gone too
  holder.close();
  globalThis.indexedDB = fakeIDB();
  mem.set("bc-drop-later", JSON.stringify(["bc-web-aside"]));
  S.retryDrops();
  for (let i = 0; i < 6; i++) await tick();
  assert.ok(globalThis.indexedDB.log.includes("deleted bc-web-aside"));
  assert.equal(mem.get("bc-drop-later"), undefined, "the note goes once it got through");
});

test("the start's open behind a hanging delete: after OPEN_WAIT_MS the page is told, and again when it opens", async t => {
  const idb = globalThis.indexedDB = fakeIDB();
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const said = [];
  const off = S.onDbWait(on => said.push(on));
  const holder = idb.holder("bc-web");
  idb.deleteDatabase("bc-web");   // left by the page before the reload
  t.mock.timers.tick(1); t.mock.timers.tick(1);
  const opened = S.store(S.GLOBAL).get("settings", "x").catch(e => e);
  t.mock.timers.tick(1);
  t.mock.timers.tick(S.OPEN_WAIT_MS);
  assert.deepEqual(said, [true], "told after the wait");
  holder.close();
  for (let i = 0; i < 6; i++) { t.mock.timers.tick(1); await Promise.resolve(); }
  assert.deepEqual(said, [true, false], "off once open");
  t.mock.timers.reset();
  off();
  void opened;
});

test("in the code: no delete takes „blocked“ for done any more; the start waits only for the database and the keys", () => {
  const files = ["store.js", "helfer.js", "lab.js", ...readdirSync(new URL("../logic/", import.meta.url)).map(f => "logic/" + f),
                 ...readdirSync(new URL("../pages/", import.meta.url)).map(f => "pages/" + f)].filter(f => f.endsWith(".js"))
    .filter(f => !HELPER.includes(f) || !missing(new URL("../" + f, import.meta.url)));   // helper mode: private
  for (const f of files) {
    const s = src(f);
    assert.ok(!/onblocked\s*=\s*\(\)\s*=>\s*ok\(\)/.test(s) && !/onerror\s*=\s*r\.onblocked/.test(s) && !/onsuccess\s*=\s*r\.onerror\s*=\s*r\.onblocked/.test(s), f);
    // every connection lets go when a delete (or an upgrade) wants the name
    const opens = (s.match(/indexedDB\.open\(/g) || []).length, lets = (s.match(/onversionchange\s*=/g) || []).length;
    assert.ok(lets >= opens, `${f}: ${opens} opens, ${lets} let go`);
  }
  const st = src("store.js");
  for (const fn of ["wipe", "wipeRemoved"]) {
    const body = st.slice(st.indexOf(`export async function ${fn}(`)).split("\nexport ")[0];
    assert.match(body, /await dropDb\(DB\)/, fn);
    assert.match(body, /await dropDb\("bc-devkey"\)/, fn);
    assert.match(body, /dropDb\(ASIDE, \{ wait: false \}\)/, fn);
    assert.ok(!/await dropDb\((ASIDE|n|"bc-lab"|"bc-helfer")/.test(body), fn + ": a side database awaited");
  }
  assert.match(st, /await dropDb\(ASIDE, \{ wait: false \}\);/);     // dropAside
  assert.match(st, /await dropDb\(REMOVED, \{ wait: false \}\);/);   // dropRemovedCopy
});

test("the line: lead's two lines and „Reload“ beside, registered before main() opens the storage, no pop-up", async () => {
  globalThis.document ??= { documentElement: { lang: "de" }, querySelectorAll: () => [] };
  const I = await import("../i18n.js");
  const app = src("app.js");
  assert.ok(app.indexOf("onDbWait(dbWaitLine);") > 0 && app.indexOf("onDbWait(dbWaitLine);") < app.indexOf("async function main()"));
  assert.match(app, /<span>\$\{esc\(t\("db_wait_tab"\)\)\}<br>\$\{esc\(t\("db_wait_close"\)\)\}<\/span><button type="button" class="dbwait-go">/);
  assert.match(app, /addEventListener\("click", \(\) => location\.reload\(\)\)/);
  assert.match(app, /retryDrops\(\);/);
  const want = { db_wait_tab: ["Bent°Corner is still open in another tab.", "Bent°Corner ist noch in einem anderen Tab offen."],
                 db_wait_close: ["Close it, then reload.", "Schließ ihn, dann neu laden."], db_reload: ["Reload", "Neu laden"] };
  for (const [k, [en, de]] of Object.entries(want)) {
    assert.ok(src("i18n.js").includes(`${k}: ["${en}", "${de}"]`), k);
    void I;
  }
});

// ---------- part 2: the race (live-diag 12.12.: a reload between the delete and the note lost both) ----------
test("the decision rides with the copy: one record \"__wipe\" in the copy's own transaction, worked off by wipeRemoved, finished at the start", () => {
  const st = src("store.js");
  const mk = st.slice(st.indexOf("export async function makeRemovedCopy("), st.indexOf("export async function removedCopies"));
  // the copy and the record in ONE removedRun (one transaction): both or neither
  assert.match(mk, /await req\(s\.put\(\{ at, until, kind, summary, file, asides, own \}, id\)\);\s*\n\s*if \(then\) await req\(s\.put\(\{ at, copy: id, keep: keepNow, ls, then:/);
  const wr = st.slice(st.indexOf("export async function wipeRemoved("), st.indexOf("export async function finishWipe("));
  assert.ok(wr.indexOf("await dropDb(DB)") < wr.indexOf('G.put("settings", o)'), "the note only after the delete…");
  assert.ok(wr.indexOf('G.put("settings", o)') < wr.indexOf("s.delete(WIPE_ID)"), "…and the record goes last");
  // never a copy, never in a backup or an export (backup() reads only the main database)
  assert.match(st, /const copies = all\.filter\(c => isCopyId\(c\.id\)\);/);
  assert.match(st, /export async function dropRemovedCopy\(id\) \{\n  if \(!isCopyId\(id\)\) return;/);
  assert.match(st, /export async function takeBackRemoved\(id\) \{\n  if \(!isCopyId\(id\)\) return \{ n: 0 \};/);
  const bk = st.slice(st.indexOf("export async function backup("), st.indexOf("export async function backup(") + 400);
  assert.ok(!/REMOVED|removedRun|WIPE_ID/.test(bk.split("\n}")[0]), "backup reads only the main database");
  // the start finishes a cut-off wipe before anything reads the settings (and before the language is read)
  const app = src("app.js"), main = app.slice(app.indexOf("async function main() {"));
  assert.ok(main.indexOf("await finishWipe()") < main.indexOf("initLang();") && main.indexOf("initLang();") < main.indexOf("await loadPrefs();"));
});

test("the callers put the note and „first start“ into the record – nothing is written after the wipe any more", async () => {
  const Acc = await import("../logic/account.js"), RM = await import("../logic/removal.js");
  const { memStore } = await import("./fakes.js");
  const mk = () => { const calls = []; let job = null;
    return { calls, get job() { return job; }, S: { REMOVED_DAYS: 30,
      async makeRemovedCopy({ then }) { calls.push("copy"); job = then; return { id: "r", until: 1 }; },
      async wipeRemoved() { calls.push("wipe"); } } }; };
  // emptyAfterDelete
  let G = memStore(), m = mk();
  await G.put("settings", { id: "sync_deleted", v: { at: 1, by: "rid" } }); await G.put("settings", { id: "setup", v: "done" });
  await Acc.emptyAfterDelete({ G, S: m.S, byName: "Handy" });
  assert.deepEqual(m.calls, ["copy", "wipe"]);
  assert.deepEqual(m.job.del, ["setup"]);
  assert.deepEqual(m.job.put.find(o => o.id === "sync_deleted").v, { at: 1, by: "rid", answered: true, emptied: true, note: true, byName: "Handy" });
  assert.equal((await G.get("settings", "sync_deleted")).v.emptied, undefined, "not written beside the record (the wipe writes it)");
  // removedAnswer yes
  G = memStore(); m = mk();
  await G.put("settings", { id: "identity_gone", v: { at: 2, wipe: true } });
  await Acc.removedAnswer({ G, S: m.S, yes: true });
  assert.deepEqual(m.job.del, ["setup", "orbit_age"]);   // 0.9.15 k: the age answer goes too
  assert.deepEqual(m.job.put.map(o => o.id), ["identity_gone", "identity_gone"], "the wiped mark, then the answer on top");
  assert.equal(m.job.put[1].v.answered, true);
  // legal: always asked – „keep here“ makes no record and wipes nothing; only „empty“ does
  G = memStore(); m = mk();
  await G.put("settings", { id: "sync_deleted", v: { at: 3 } });
  await Acc.emptiedAnswer({ G, S: m.S, empty: false });
  assert.deepEqual(m.calls, [], "no record, no wipe without the answer „empty“");
  assert.deepEqual((await G.get("settings", "sync_deleted")).v, { at: 3, answered: true, emptied: false });
  await Acc.emptiedAnswer({ G, S: m.S, empty: true });
  assert.deepEqual(m.calls, ["copy", "wipe"]);
  assert.equal(m.job.put.find(o => o.id === "sync_deleted").v.emptied, true);
  // removal.wipeHere: the note first in the record
  m = mk();
  await RM.wipeHere({ S: m.S, G: memStore(), kind: "off", now: 5 });
  assert.deepEqual(m.job.put, [{ id: "removed_note", v: { at: 5, until: 5 + 30 * 86400 * 1000 } }]);
});
