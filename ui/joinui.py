"""Settings → Your devices: coupling when BOTH devices already have data (three equal keys) and the state set aside
(lead 07.11.2026, docs/KOPPEL-TEXTE.md – legal's wording 06./07.11., 1:1). Only with the sync built in
(collection/syncrun.available()); the logic is performance's (net/sync_ctl.py):
    ctrl.sync_join_choice      None | {"other": "phone"|"pc"|…, "here": counts, "there": counts}   nothing sent before
    ctrl.sync_join_answer(k)   "merge" | "theirs" (keep the other device's state) | "mine" (keep this PC's) | "" (cancel)
    sync_status["join"]        "busy" | "ok" | "error" (+ "join_text") | "again" (another device took over first)
    ctrl.aside_list()          [{"id", "when", "what": counts, "why": "theirs"|"takeover"|"offline"}]
    ctrl.aside_restore(id) / aside_delete(id) / aside_open(id) (the folder, local) / aside_seen(id)
    sync_status["aside"]       id of the newest one set aside without asking (takeover/offline) until seen
No window, no key chosen beforehand, none of them primary (nothing on Enter), Cancel of its own."""
import time

from system.i18n import tr

KINDS = ("merge", "theirs", "mine")


def built():
    try:
        from collection import syncrun
        return bool(syncrun.available())
    except ImportError:
        return False


def _ui_state(b):
    return b.__dict__.setdefault("join_ui", {})


# ---------- counts ("2 decks, 3 lists and 120 cards") ----------
_ONE = {"decks": "1 deck", "lists": "1 list", "binders": "1 binder", "friends": "1 friend", "cards": "1 card"}


def what(counts):
    parts = []
    for k, one in _ONE.items():
        n = int((counts or {}).get(k) or 0)
        if n:
            parts.append(tr(one) if n == 1 else tr(f"{n} {k}"))
    if not parts:
        return tr("nothing that syncs")
    return parts[0] if len(parts) == 1 else ", ".join(parts[:-1]) + tr(" and ") + parts[-1]


# ---------- the device words: German needs the article, so whole sentences per device ----------
# Weniger Text (Oliver 16.11., legal 16.11.): one short sentence each – who takes over whose state, and that what was
# there can be brought back (the [Bring back] key is on the same page, „Set aside“). „Delete“ and „on this device
# only“ go behind „More about it ›“, the full sentence of before word for word.
SHORT = {
    ("here", "phone"): "This device takes over the phone's state. You can bring back what was here.",
    ("here", "pc"): "This device takes over the PC's state. You can bring back what was here.",
    ("here", ""): "This device takes over the other device's state. You can bring back what was here.",
    ("there", "phone"): "The phone takes over this device's state. What was there can be brought back on the phone.",
    ("there", "pc"): "The PC takes over this device's state. What was there can be brought back on the PC.",
    ("there", ""): "The other device takes over this device's state. What was there can be brought back on that device.",
    ("took", "phone"): "The phone took over with its state. What was here is set aside – you can bring it back.",
    ("took", "pc"): "The PC took over with its state. What was here is set aside – you can bring it back.",
    ("took", ""): "Another device took over with its state. What was here is set aside – you can bring it back.",
}


def short(kind, other):
    """The one sentence for kind "here" | "there" | "took" and the other device ("phone", "pc", else "")."""
    return tr(SHORT[(kind, other if other in ("phone", "pc") else "")])


def line(ui, mem, key, short_text, full, refresh):
    """The short sentence, the full one behind „More about it ›“ (ui/moretext.py)."""
    from ui import moretext
    return moretext.more(ui, mem, key, short_text, full, refresh)


def _took_over(other):
    if other == "phone":
        return tr("The phone took over with its state. What was here is set aside on this device only – you can "
                  "restore or delete it.")
    if other == "pc":
        return tr("The PC took over with its state. What was here is set aside on this device only – you can restore "
                  "or delete it.")
    return tr("Another device took over with its state. What was here is set aside on this device only – you can "
              "restore or delete it.")


OFFLINE = ("This device was not synced for over 90 days and has now taken over the current state. Its earlier state "
           "is set aside on this device only and is not uploaded.")
VIEW = ("This is the earlier state of this device. It may include entries you have since deleted on another device. "
        "It stays on this device only and is not synced. You can delete it if you no longer need it.")
WHERE = ("States set aside stay only on this PC and don't go to our server. You can delete each one in its line, "
         "or everything with “Delete Bent°Corner”.")   # legal 07.11.: no key names but the real one for everything


# ---------- both devices have data (Oliver 30.11.2026 via Gordon, Fassung A): one sentence, one key ----------
# No table, no four keys: [Merge] – merging takes everything of both devices (nothing disappears) and this device's
# state is set aside first (collection/syncrun.py _merge_aside), so the line afterwards can offer [Undo]. „Keep only
# one state“ is gone (lead 30.11.); only [Cancel] stays, folded away under „Don't merge ›“.
# legal 30.11. word for word (no absolute promise – profile and settings keep only one version)
MERGE_HEAD = "Both devices have data – they are merged. Bent°Corner sets this device's state aside first."
MERGE_HEAD_NAMED = ("This device and “{name}” both have data – they are merged. Bent°Corner sets this device's state "
                    "aside first.")   # lead 30.11.: say WHICH
NO_MERGE = "Don't merge"
PROFILE_HERE = "Name and card back come from this device."   # lead/legal 30.11.: only when they differ
COUNTS = "This device: {here} · {name}: {there}"   # Gordon/lead 30.11.: the numbers in one line, no table
NO_MERGE_LINE = "Then nothing is merged, and this device doesn't sync."
MERGED = "Merged."
MERGED_UNDO = ("brings back this device's earlier state – sync then stays off here, and your other devices keep what was "
               "merged.")   # legal 30.11. word for word


def other_name(c):
    """The other device by its name (Gordon/lead 07.11.: always names – someone may have two PCs): its own name, else
    „Device N“; not known yet (performance' other_name/other_n): None."""
    if c.get("other_name"):
        return c["other_name"]
    if c.get("other_nick"):   # Oliver/lead 12.11.: its nickname
        from system import nicknames
        name = nicknames.render(c["other_nick"], nicknames.lang())
        if name:
            return name
    if c.get("other_n"):
        from ui import qsync
        return qsync.default_name(c.get("other"), c["other_n"])
    return None


def choice_items(ui, ctrl, refresh, mem=None):
    """The rows while ctrl.sync_join_choice is set; [] otherwise: the sentence, [Merge] (the one key – nothing else to
    pick), folded „Don't merge ›“ with [Cancel]. mem: the page's memory (the fold)."""
    if not built():
        return []
    c = getattr(ctrl, "sync_join_choice", None)
    if not c or not hasattr(ctrl, "sync_join_answer"):
        return []
    mem = mem if mem is not None else ctrl.__dict__.setdefault("join_more", {})
    st = getattr(ctrl, "sync_status", {}) or {}
    state = st.get("join")
    busy = state == "busy"

    def answer(kind):
        mem.pop("no", None)
        ctrl.sync_join_answer(kind)
        refresh()

    def fold():
        mem["no"] = not mem.get("no")
        refresh()
    from ui import textsafe
    name = other_name(c)
    head = tr(MERGE_HEAD_NAMED).replace("{name}", textsafe.name(name)) if name else tr(MERGE_HEAD)
    # „deutlich“ (Oliver 30.11.): bigger than the page's text; the key is the only one – no primary mark needed
    out = [ui.label(head, bold=True, px=17)]
    if c.get("here") or c.get("there"):   # the counts of both are known since the fetch (_join_question)
        out.append(ui.note(tr(COUNTS).replace("{here}", what(c.get("here"))).replace(
            "{name}", textsafe.name(name) if name else tr("Other device")).replace("{there}", what(c.get("there")))))
    if c.get("profile_differs"):   # the one part of the other device that isn't set aside anywhere
        out.append(ui.note(tr(PROFILE_HERE)))
    out.append(ui.row([ui.button(tr("Merge"), lambda: answer("merge"), enabled=not busy), ui.stretch()]))
    if busy:
        out.append(ui.label(tr("Coupling … (a few seconds)")))
        return out
    if state == "again":   # another device answered first: its answer counts, this one asks again
        out.append(ui.label(tr("Another device chose first – please choose again.")))
    elif state == "error":
        out.append(ui.label(st.get("join_text") or tr("Coupling didn't work – try again.")))
    # folded away quietly: text, not a second key (lead 30.11. – it folds a choice, not a text); the one arrow (lead 05.12.)
    from ui import moretext
    out.append(ui.row([ui.tag(tr(NO_MERGE) + " " + moretext.arrow(mem.get("no")), fold, plain=True), ui.stretch()]))
    if mem.get("no"):
        out += [ui.note(tr(NO_MERGE_LINE)),
                ui.row([ui.button(tr("Cancel"), lambda: answer("")), ui.stretch()])]
    return out


# ---------- set aside ----------
# [Bring back], second click (legal/lead 07.11.: what really comes back – friends and open trades don't)
BACK_ASK = ("Click again to bring it back: sync turns off on this PC, and your collection, decks, lists, binders, trade "
            "offers, price and list alerts and your profile go back to the state set aside. Your friends and open trades "
            "stay as they are now. Bent°Corner sets the current state aside first.")

# open trades of a state set aside (legal 07.11.; performance' aside_tickets / aside_ticket_delete): look and delete only
TICKETS_LINE = ("You can only view and delete open trades from this saved state. What still applies is shown under "
                "Trades.")
TICKET_ROW = "Trade with {partner}, {date}: {what}"
TICKET_GIVE = "you give {cards}"
TICKET_TAKE = "you get {cards}"
TICKET_PAY = "you pay {amount}"
TICKET_PAID = "{partner} pays {amount}"   # lead 07.11.: money from the partner – „bekommst“ never twice
TICKET_ASK = "Click again to delete this trade from the state set aside – the current one under Trades stays."


def _count(rows):
    return sum(int(r[4] or 1) if isinstance(r, (list, tuple)) and len(r) > 4 else 1 for r in rows or [])


def _cards(n):
    return tr("1 card") if n == 1 else tr("{n} cards").format(n=n)


def ticket_line(tk):
    """One open trade in words: partner, date, what goes each way, the agreed amount (the user's, no market value)."""
    from ui.scanlook import money
    from ui import textsafe
    partner = textsafe.name(tk.get("partner")) or "–"   # display only: the stored name stays as it came
    give, take = _count(tk.get("give")), _count(tk.get("get"))
    cards = ", ".join(x for x in (give and tr(TICKET_GIVE).format(cards=_cards(give)),
                                  take and tr(TICKET_TAKE).format(cards=_cards(take))) if x)   # zero parts left out
    m = int(tk.get("money") or 0)
    pay = (tr(TICKET_PAY).format(amount=money(m / 100)) if m > 0 else
           tr(TICKET_PAID).format(partner=partner, amount=money(-m / 100)) if m < 0 else "")
    return tr(TICKET_ROW).format(partner=partner, date=_when(tk.get("t")), what=" · ".join(x for x in (cards, pay) if x))


def _ticket_items(ui, ctrl, st, sid, refresh):
    try:
        by_game = ctrl.aside_tickets(sid) if hasattr(ctrl, "aside_tickets") else {}
    except Exception:  # noqa: BLE001 – a broken state must not take the page down
        by_game = {}
    tickets = sorted(((g, tk) for g, ts in (by_game or {}).items() for tk in ts or []), key=lambda x: x[1].get("t") or 0)
    if not tickets:
        return []
    out = [ui.note(tr(TICKETS_LINE))]
    for g, tk in tickets:
        key = ("tdrop", sid, g, tk.get("id"))

        def ask(key=key):
            st["ask"] = None if st.get("ask") == key else key
            refresh()

        def drop(g=g, tid=tk.get("id")):
            st["ask"] = None
            if ctrl.aside_ticket_delete(sid, g, tid):
                st["done"] = tr("Trade deleted from the state set aside.")
            refresh()
        if st.get("ask") == key:   # two clicks, no pop-up (like deleting a state)
            out += [ui.label(ticket_line(tk)), ui.note(tr(TICKET_ASK)),
                    ui.row([ui.button(tr("Delete"), drop), ui.button(tr("Cancel"), ask), ui.stretch()])]
        else:   # the key in the trade's own row – clear which one it deletes
            out.append(ui.row([ui.label(ticket_line(tk), fixed=True), ui.button(tr("Delete"), ask), ui.stretch()]))
    return out


def _when(t):
    return time.strftime("%d.%m.%Y", time.localtime(t)) if t else "–"


def _entries(ctrl):
    try:
        return list(ctrl.aside_list() or []) if hasattr(ctrl, "aside_list") else []
    except Exception:  # noqa: BLE001 – a broken folder must not take the page down
        return []


def notice_items(ui, b, refresh):
    """The line at the top of „Your devices“ after a state was set aside without asking (offline / takeover)."""
    ctrl = b.ctrl
    if not built():
        return []
    aid = (getattr(ctrl, "sync_status", {}) or {}).get("aside")
    e = next((e for e in _entries(ctrl) if e.get("id") == aid), None) if aid else None
    if not e:
        return []
    if e.get("why") == "merge":   # Oliver 30.11.: after merging, one line with [Undo] – no question before
        def undo():
            ctrl.aside_restore(e["id"])   # sync off here, this device's earlier state back (the current one aside)
            refresh()

        def done():
            if hasattr(ctrl, "aside_seen"):
                ctrl.aside_seen(e["id"])
            refresh()
        return [ui.row([ui.label(tr(MERGED), bold=True, fixed=True), ui.button(tr("Undo"), undo),
                        ui.label(tr(MERGED_UNDO)), ui.button(tr("Close"), done)])]
    offline = e.get("why") == "offline"

    def view():
        _ui_state(b)["view"] = e["id"]
        if hasattr(ctrl, "aside_seen"):
            ctrl.aside_seen(e["id"])
        if hasattr(ctrl, "aside_open"):
            ctrl.aside_open(e["id"])
        refresh()

    def close():
        if hasattr(ctrl, "aside_seen"):
            ctrl.aside_seen(e["id"])
        refresh()
    said = ui.note(tr(OFFLINE)) if offline else line(ui, _ui_state(b), "took", short("took", e.get("other")),
                                                        _took_over(e.get("other")), refresh)
    return [said, ui.row([ui.button(tr("View"), view), ui.button(tr("Close"), close), ui.stretch()])]


def aside_items(ui, b, refresh):
    """„Set aside“: one line per state set aside on this PC with [View] [Bring back] [Delete what's set aside];
    bringing back and deleting ask once inline (click again), equal keys."""
    ctrl = b.ctrl
    if not built():
        return []
    entries = _entries(ctrl)
    if not entries:
        return []
    st = _ui_state(b)
    out = []
    for e in entries:
        i = e.get("id")

        def ask(what, i=i):
            def f():
                st["ask"] = None if st.get("ask") == (what, i) else (what, i)
                refresh()
            return f

        def do(what, i=i):
            def f():
                st["ask"] = None
                if what == "back":
                    ctrl.aside_restore(i)
                    st["done"] = tr("Brought back.")
                else:
                    ctrl.aside_delete(i)
                    st["done"] = tr("What was set aside is deleted.")
                refresh()
            return f

        def view(i=i):
            st["view"] = None if st.get("view") == i else i
            if st["view"] and hasattr(ctrl, "aside_open"):
                ctrl.aside_open(i)
            refresh()
        out.append(ui.label(tr("From {when}: {what}").format(when=_when(e.get("when")), what=what(e.get("what")))))
        if st.get("view") == i:
            out.append(ui.note(tr(VIEW)))
            out += _ticket_items(ui, ctrl, st, i, refresh)
        a = st.get("ask")
        if a == ("back", i):
            out += [ui.note(tr(BACK_ASK)),
                    ui.row([ui.button(tr("Bring back"), do("back")), ui.button(tr("Cancel"), ask("back")),
                            ui.stretch()])]
        elif a == ("drop", i):
            out += [ui.note(tr("Click again to delete what's set aside on this PC – it can't be brought back "
                               "afterwards.")),
                    ui.row([ui.button(tr("Delete"), do("drop")), ui.button(tr("Cancel"), ask("drop")),
                            ui.stretch()])]
        else:
            out.append(ui.row([ui.button(tr("View"), view), ui.button(tr("Bring back"), ask("back")),
                               ui.button(tr("Delete"), ask("drop")), ui.stretch()]))
    if st.get("done"):
        out.append(ui.label(st.pop("done")))
    out.append(ui.note(tr(WHERE)))
    return out


# ---------- this device was signed out / a backup of a removed identity (PAIRING §3, legal 07.11.2026; logic: performance) ----------
#   sync_status["removed"]                     410 without forwarding: another device chose „Remove device“ –
#                                              True or {"by": "<that device's name>"} (legal A6: say WHO)
#   settings["relay"]["identity_gone"] = t     a restored backup came from a removed identity; ctrl.identity_gone_seen()
REMOVED = ('This device was removed. Your data on this device has therefore been deleted; a backup of it stays '
           "here for 30 days (Settings → Backup). Wasn't that you? Then a device that isn't yours has taken over"
           ' your ID: restore the backup and save your collection as a file, then start over (“Delete '
           'Bent°Corner”) and tell your friends to decline the “moved” message from you.')   # legal A6 (code model); on the PC only „Delete Bent°Corner“ (lead)
WIPED_WHERE = "You can bring the data back under Settings → Backup for 30 days."   # D (lead 12.11.)
GONE = ("This backup comes from a removed identity. Your data has been restored; sync starts with a new identity.")


def _removed(ctrl):
    """Signed out by another device: the live answer (sync_status) or the kept mark (settings relay.removed {by, at} –
    performance: it survives a restart). -> {"by": …} / True / None"""
    live = (getattr(ctrl, "sync_status", {}) or {}).get("removed")
    kept = ((getattr(ctrl, "settings", {}) or {}).get("relay") or {}).get("removed")
    return live or kept or None


def really_coupled(ctrl):
    """„Coupled ✓“ only while this device is really paired and syncing (lead 07.11.): sync on, not signed out, not
    switched off by a deletion on another device, the test server reached, another device in the list. Paused
    outside Full Orbit still counts (the pairing stays)."""
    eng = getattr(ctrl, "sync_engine", None)
    if eng is None or not eng.on() or _removed(ctrl):
        return False
    if (getattr(ctrl, "sync_status", None) or {}).get("gate") == "missing":   # never reached the test server (T2 07.11.)
        return False
    devs = getattr(eng, "devices", None)
    if callable(devs) and not any(not d.get("me") for d in devs()):   # alone after „Remove device“ (performance 07.11.)
        return False
    return not (getattr(eng, "meta", {}) or {}).get("deleted_off")


def status_items(ui, b, refresh):
    """The lines at the very top of „Your devices“: signed out (with [Couple again] – the sphere reading starts) and
    the restored backup of a removed identity (until [OK])."""
    ctrl = b.ctrl
    if not built():
        return []
    out = []
    removed = _removed(ctrl)
    settings = getattr(ctrl, "settings", {}) or {}
    if removed:
        def seen():
            settings.pop("sync_wiped", None)
            if hasattr(ctrl, "identity_gone_seen"):
                ctrl.identity_gone_seen()
            refresh()
        # D (Oliver/lead 12.11.): removed = emptied (a 30-day copy) – no „Add again“: it is added like a new device
        out += [ui.note(tr(REMOVED)), ui.row([ui.button(tr("OK"), seen), ui.stretch()])]
    elif isinstance(settings.get("sync_wiped"), dict):   # signed itself out: emptied after the copy (D)
        from ui import qsync

        def ok():
            settings.pop("sync_wiped", None)
            if hasattr(ctrl, "settings_changed"):
                ctrl.settings_changed()
            refresh()
        out += [ui.note(tr(qsync.LEAVE) + " " + tr(WIPED_WHERE)), ui.row([ui.button(tr("OK"), ok), ui.stretch()])]
    # a restored backup of a removed identity – only when this device wasn't simply signed out (that line says it all)
    if not removed and ((getattr(ctrl, "settings", {}) or {}).get("relay") or {}).get("identity_gone"):
        def seen():
            if hasattr(ctrl, "identity_gone_seen"):
                ctrl.identity_gone_seen()
            refresh()
        out += [ui.note(tr(GONE)), ui.row([ui.button(tr("OK"), seen), ui.stretch()])]
    return out


# The pairing code (this PC joins with a code / the sphere) is gone with D (Oliver/legal 09.12.: one account key for
# everything – a new device signs in with the key, accountui.signin_items).
