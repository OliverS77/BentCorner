// Test stand-ins: ctx.store in memory (same API as store.js) and a collection with the desktop API
// (collection/collection.py: get, update, set_count, restore_items, remove_session, sync_session, hidden, save).

export function memStore() {
  const colls = new Map();
  const of = c => colls.get(c) || colls.set(c, new Map()).get(c);
  const copy = o => JSON.parse(JSON.stringify(o));
  return {
    async get(c, id) { const o = of(c).get(id); return o ? copy(o) : null; },
    async all(c) { return [...of(c).values()].map(copy); },
    async each(c, fn) { for (const o of of(c).values()) fn(copy(o)); },
    async put(c, obj) {
      if (typeof obj.id !== "string") throw new Error("store.put: id must be a string");
      of(c).set(obj.id, copy({ ...obj, _t: Date.now() / 1000 }));
    },
    async del(c, id) { of(c).delete(id); },
    on() { return () => {}; },
    raw: colls,
  };
}

export class FakeCollection {
  constructor(items = []) { this.items = items; this.hidden = new Set(); this.saves = 0; }
  get(uid) { return this.items.find(it => it.uid === uid) || null; }
  update(uid, fields) { const it = this.get(uid); if (it) Object.assign(it, fields); return it; }
  set_count(uid, n) {
    const it = this.get(uid);
    if (!it) return;
    if (n > 0) it.count = Math.trunc(n);
    else {
      this.items.splice(this.items.indexOf(it), 1);
      if (it.src) this.hidden.add(it.src);
    }
  }
  restore_items(items) {
    const have = new Set(this.items.map(it => it.uid));
    for (const it of items) if (!have.has(it.uid)) this.items.push({ ...it });
  }
  remove_session(sid) { this.items = this.items.filter(it => !(it.src || "").startsWith(sid + "/")); }
  sync_session(sess) {   // enough for the tests: one copy per session card
    for (const p of sess.packs) for (const e of p.cards)
      this.items.push({ uid: "s" + this.items.length, set: e.set, number: e.number, lang: e.lang, foil: e.foil,
                        count: 1, src: `${sess.id}/${e.added}` });
    return true;
  }
  async save() { this.saves += 1; }
}
