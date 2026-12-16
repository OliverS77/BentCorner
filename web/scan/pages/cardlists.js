// The card page's fold "My lists" – the desktop's MyLists.qml (ui/librarycore.refresh_lists) for the phone. Per section
// (wishlists, own lists, trade lists) every list with two equally wide keys: wish/own "＋ this one" · "＋ any", trade
// "＋ this one" · "＋ all". A list the card is on opens (tap on its name): its entries with − n + ✕ (the desktop shows
// them on hover; the phone has none, so they stand there while open). "+ New list" per section, the name in place
// (the desktop's _new_list: last of its kind, the card on it). The data and every change: logic/listops.js (listsFor,
// wish, setWish, setHave, setHavePrint, addToList, haveAll, newList – ports of librarycore with parity tests).
// No binder section (the desktop has none here, lead 02.11.: binders fill on their own page).
import * as LO from "../logic/listops.js";
import { esc, tr } from "../i18n.js";

const opened = new Set();   // "kind|lid" of the lists shown open (this session, like the desktop's _open_my)
let adding = null;          // the section whose name field for "+ New list" is open

// the fold's grey extra: "3 entries" · "1 entry" · "none" (refresh_lists set_sub)
export function listsSub(data, t) {
  const used = data.sections.reduce((s, sec) => s + sec.lists.reduce((k, x) => k + x.entries.length, 0), 0);
  return used > 1 ? t("cd_entries", { n: used }) : used ? tr("1 entry") : t("cd_list_none");
}

const entryText = e => (e.any ? tr("any version") : e.red ? e.text.replace("  (not in the collection)", "  " + tr("(not in the collection)")) : e.text);

export function listsHtml(data, t) {
  let h = `<div class="cl">`;
  for (const sec of data.sections) {
    h += `<div class="cl-sec"><div class="cl-head"><span>${esc(tr(sec.title))}</span>` +
         (adding === sec.kind ? "" : `<button type="button" class="cl-new" data-cl="new" data-kind="${sec.kind}">+ ${esc(tr("New list"))}</button>`) + `</div>`;
    if (adding === sec.kind)
      h += `<div class="cl-edit"><input class="search" data-cl-name autocomplete="off" enterkeyhint="done" placeholder="${esc(tr("New list"))}">` +
           `<button type="button" class="key" data-cl="new-cancel">${esc(tr("Cancel"))}</button>` +
           `<button type="button" class="key on" data-cl="new-ok" data-kind="${sec.kind}">${esc(tr("Create"))}</button></div>`;
    for (const x of sec.lists) {
      const key = `${x.kind}|${x.id}`, has = x.entries.length > 0, open = has && opened.has(key);
      const wishy = x.kind !== "have";
      // the summary under the name (collapsed): "2× MH2 #138 · 1× any version"; a trade list without the card says why
      let summary = x.entries.slice(0, 3).map(e => `${e.n}× ${entryText(e)}`).join(" · ") + (x.entries.length > 3 ? ` · +${x.entries.length - 3}` : "");
      if (x.kind === "have" && !has) summary = x.auto ? tr("automatic") : x.dim ? tr("not in collection") : "";
      const keys = wishy
        ? [["this", tr("＋ this one"), tr("Put exactly this printing on the list"), x.canThis], ["any", tr("＋ any"), tr("Any printing"), x.canAny]]
        : [["this", tr("＋ this one"), x.auto ? tr("Automatic list – fills itself") : tr("Offer one copy of this printing for trade"), x.canThis],
           ["all", tr("＋ all"), tr("All your copies of this card (every version) on the list"), x.canAll]];
      h += `<div class="cl-list${x.dim ? " dim" : ""}${open ? " open" : ""}">` +
        `<button type="button" class="cl-name" data-cl="toggle" data-key="${esc(key)}"${has ? ` aria-expanded="${open}"` : " disabled"}>` +
        (has ? `<i class="cl-chev" aria-hidden="true"></i>` : `<i class="cl-chev none" aria-hidden="true"></i>`) +
        `<span class="cl-nm${has ? " has" : ""}">${esc(LO.shownName(x, tr))}</span>` +
        (summary && (!open || !has) ? `<small>${esc(summary)}</small>` : "") + `</button>` +
        `<span class="cl-keys">` + keys.map(([act, label, tip, on]) =>
          `<button type="button" class="key cl-k" data-cl="${act}" data-kind="${x.kind}" data-lid="${esc(x.id)}" aria-label="${esc(label)} – ${esc(tip)}"${on ? "" : " disabled"}>${esc(label)}</button>`).join("") +
        `</span></div>`;
      if (open) h += `<div class="cl-entries">` + x.entries.map((e, i) =>
        `<div class="cl-e${e.here ? " here" : ""}${e.red ? " red" : ""}"><i class="cl-dot" aria-hidden="true"></i><span class="cl-et">${esc(entryText(e))}</span>` +
        `<span class="cl-n">${e.n}×</span>` +
        `<button type="button" class="key sq" data-cl="minus" data-kind="${x.kind}" data-lid="${esc(x.id)}" data-i="${i}" aria-label="${esc(tr("One less"))}">−</button>` +
        `<button type="button" class="key sq" data-cl="plus" data-kind="${x.kind}" data-lid="${esc(x.id)}" data-i="${i}" aria-label="${esc(tr("One more"))}"${e.max != null && e.n >= e.max ? " disabled" : ""}>+</button>` +
        `<button type="button" class="key sq" data-cl="remove" data-kind="${x.kind}" data-lid="${esc(x.id)}" data-i="${i}" aria-label="${esc(tr("Remove from list"))}">✕</button></div>`).join("") + `</div>`;
    }
    h += `</div>`;
  }
  return h + `</div>`;
}

// the taps; redraw() draws the page again (the store's events also tell the library)
export function wireLists(root, ctx, card, data, redraw) {
  const el = root.querySelector(".cl");
  if (!el) return;
  const store = ctx.store;
  const entry = b => data.sections.find(s => s.kind === b.dataset.kind)?.lists.find(x => x.id === b.dataset.lid)?.entries[+b.dataset.i];
  const setEntry = async (b, n) => {
    const e = entry(b), lid = b.dataset.lid;
    if (!e) return;
    if (b.dataset.kind !== "have") await LO.setWish(store, lid, e.key, n, card);
    else if (e.uid) await LO.setHave(store, lid, e.uid, n, card);
    else await LO.setHavePrint(store, lid, e.print, n, card.name, card);
  };
  el.addEventListener("click", async ev => {
    const b = ev.target.closest("button[data-cl]");
    if (!b || b.disabled) return;
    const kind = b.dataset.kind, lid = b.dataset.lid;
    switch (b.dataset.cl) {
      case "toggle": { const k = b.dataset.key; if (opened.has(k)) opened.delete(k); else opened.add(k); return redraw(); }
      case "this": if (kind === "have") await LO.addToList(store, card, lid, 1); else await LO.wish(store, card, { listId: lid }); break;
      case "any": await LO.wish(store, card, { listId: lid, anyVersion: true }); break;
      case "all": await LO.haveAll(store, card, lid); break;
      case "minus": { const e = entry(b); if (e) await setEntry(b, e.n - 1); break; }
      case "plus": { const e = entry(b); if (e) await setEntry(b, e.n + 1); break; }
      case "remove": {   // off the list – Undo brings it back
        const snap = await LO.snapshot(store);
        await setEntry(b, 0);
        ctx.ui.toast(tr("Remove from list"), { label: tr("Undo"), run: async () => { await LO.restore(store, snap); redraw(); } });
        break;
      }
      case "new": adding = kind; redraw(); setTimeout(() => root.querySelector("[data-cl-name]")?.focus(), 0); return;
      case "new-cancel": adding = null; return redraw();
      case "new-ok": return create(kind);
    }
    if (["this", "any", "all"].includes(b.dataset.cl)) opened.add(`${kind}|${lid}`);   // what it did stands in view
    redraw();
  });
  const create = async kind => {
    const name = (root.querySelector("[data-cl-name]")?.value || "").trim();
    adding = null;
    if (name) { const { id } = await LO.newList(store, kind, name, card); opened.add(`${kind}|${id}`); }
    redraw();
  };
  root.querySelector("[data-cl-name]")?.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); create(adding); } });
}
