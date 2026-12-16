// Undo / Redo for the whole app (the last 5 steps) – the desktop's system/undo.py 1:1, on the store's documents instead
// of files. store.js reports every write to the personal data before it happens (note: the old document, null = there
// was none); whatever is written in quick succession (one action often writes several documents) is one step. undo()
// writes the old state back through the store and remembers the current one for redo(); the store's change events then
// make the pages read again (the desktop's app.after_undo).
//   watched: items, hidden (Sammlung), lists (Listen / Wunschliste / Binder), decks, friends, offers, bookings – the
//            files the desktop's before_write guards. sessions only inside track("sessions", …): a booking's log and
//            ending a log count (bookings.py, scansession), the running log never does.
//   quiet(fn)  writes without a step (restoring a backup, the sync's incoming data, the undo itself …)
//   clear()    switching the game, after something that can't be taken back (a trade booked when a log ends)
//   lastId() / drop(id)  a step taken back another way (scansession's reopen after "End"): it leaves the history
// A step that would hold more than MAX_DOCS old documents (a large import) isn't kept: it becomes a wall – the rest of
// that burst of writes is swallowed, undo stops there (nothing older is restored across it).
export const MAX = 5;            // this many steps back
export const GROUP_S = 2.0;      // writes within this interval belong to one step
export const MAX_DOCS = 5000;    // more old documents in one step: no undo for it

// pending_trades (store.global): the waiting part of a mixed trade belongs to the booking's step (Mehrspiel f, lead 03.11.)
const WATCH = new Set(["items", "hidden", "lists", "decks", "friends", "offers", "bookings", "pending_trades"]);
// the desktop's labels (system/undo.py's callers) – the page translates them (t("undo_" + label))
const LABELS = { items: "collection", hidden: "collection", decks: "decks", friends: "friends", offers: "offer",
                 bookings: "trade", sessions: "trade", pending_trades: "trade" };
const LIST_LABELS = { lists: "lists", wishlist: "wishlist", binders: "binders" };

let steps = [], redos = [], quietN = 0, nextId = 1;
let cleared = "";               // why the history was emptied last ("game": a game switch) – until the next step
const tracked = new Map();       // coll -> [depth, label]
let clock = () => performance.now() / 1000;
let writer = null;               // store.js: async (key, doc|null) -> the document there before (null = none)
const listeners = new Set();     // the More menu's entries (has undo / redo, the label)

export function configure({ now = null, write = null } = {}) {
  if (now) clock = now;
  if (write) writer = write;
}
export const onChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const tell = () => { for (const fn of listeners) { try { fn(); } catch (e) { console.error(e); } } };

// does the store report a write to this collection? (sessions only while tracked)
export const watches = c => !quietN && (WATCH.has(c) || tracked.has(c));
export function labelOf(c, key) {
  if (tracked.has(c) && tracked.get(c)[1]) return tracked.get(c)[1];
  if (c === "lists") return LIST_LABELS[key] || "lists";
  return LABELS[c] || "";
}

// key: "<game>|<coll>|<key>" – about to be written: remember the old document (once per step and key)
export function note(key, old, label = "") {
  if (quietN) return;
  cleared = "";
  const now = clock();
  let st;
  if (steps.length && now - steps[steps.length - 1].t < GROUP_S) {
    st = steps[steps.length - 1];
    st.t = now;
  } else {
    st = { id: nextId++, t: now, docs: new Map(), label };
    steps.push(st);
    steps.splice(0, Math.max(0, steps.length - MAX));
  }
  if (st.wall) { redos = []; return; }
  if (!st.docs.has(key)) st.docs.set(key, old == null ? null : JSON.parse(JSON.stringify(old)));
  if (label && !st.label) st.label = label;
  redos = [];
  if (st.docs.size > MAX_DOCS) steps = [{ id: st.id, t: now, docs: new Map(), label: st.label, wall: true }];   // too big
  tell();
}

async function swap(src, dst) {
  const st = src.pop();
  const back = { id: st.id, t: 0, docs: new Map(), label: st.label || "" };
  quietN++;
  try {
    for (const [key, doc] of st.docs) back.docs.set(key, await writer(key, doc));
  } finally { quietN--; }
  dst.push(back);
  dst.splice(0, Math.max(0, dst.length - MAX));
  tell();
  return { keys: [...st.docs.keys()], label: st.label || "" };
}
// -> {keys, label} or null (nothing to undo)
export const canUndo = () => steps.length > 0 && !steps[steps.length - 1].wall;
export const undo = () => (canUndo() ? swap(steps, redos) : Promise.resolve(null));
export const redo = () => (redos.length ? swap(redos, steps) : Promise.resolve(null));
export const canRedo = () => redos.length > 0;
export const undoLabel = () => (canUndo() ? steps[steps.length - 1].label || "" : "");
export const redoLabel = () => redos[redos.length - 1]?.label || "";

// why: "game" (a game switch) – the More menu's Undo row says it in grey until the next step
export function clear(why = "") { steps = []; redos = []; cleared = String(why || ""); tell(); }
export const clearedWhy = () => cleared;
export const lastId = () => steps[steps.length - 1]?.id ?? null;
export function drop(id) {
  const n = steps.length;
  steps = steps.filter(s => s.id !== id);
  if (steps.length !== n) { redos = []; tell(); }
}

export async function quiet(fn) {
  quietN++;
  try { return await fn(); } finally { quietN--; }
}
// writes to coll inside fn count (label: the step's label when it starts here)
export async function track(c, fn, label = "") {
  const cur = tracked.get(c);
  tracked.set(c, [(cur?.[0] || 0) + 1, cur?.[1] || label]);
  try { return await fn(); } finally {
    const t = tracked.get(c);
    if (t[0] <= 1) tracked.delete(c); else tracked.set(c, [t[0] - 1, t[1]]);
  }
}

// for the tests: the history as plain data
export const _state = () => ({ steps: steps.map(s => ({ label: s.label, keys: [...s.docs.keys()] })),
                               redos: redos.map(s => ({ label: s.label, keys: [...s.docs.keys()] })) });
export function _reset() { steps = []; redos = []; quietN = 0; tracked.clear(); nextId = 1; cleared = ""; }
