"""Settings › Your data › Account – the new coupling (Oliver via Gordon 07./08.12.2026, docs/entscheidungen/koppeln-neu.md).

One place instead of „Your devices“ and the online part of „Backup“: create an account (the app makes the code), the
code (blurred until tapped), „New code“ at any time, the devices (✕ removes at once, no code), „Delete account online“.
Every question is a line in the page, never a pop-up. The logic is performance's (net/sync_ctl.py); this module only
reads ctrl.sync_status and calls (names agreed with performance 08.12., placeholders until his part lands):

    sync_status["account"]   none | on | removed | deleted_elsewhere  (+ sync_status["account_by"]: a device name, may be "")
    ctrl.account_code()      the code, or "" (never on a removed device)
    ctrl.account_create()    -> sync_status["create"]   busy | ok | error
    ctrl.account_signin(c)   -> sync_status["signin"]   busy | ok | wrong | error   (never why – legal)
    ctrl.account_new_code()  -> sync_status["new_code"] busy | ok | error
    ctrl.device_remove(dev)  -> sync_status["remove"]   busy | ok | error  (the one asked: mem["rm_dev"])
    ctrl.account_delete()    -> sync_status["delete"]   busy | ok | error
    ctrl.removed_answer(yes) / ctrl.emptied_answer(empty)
    sync_status["code_new_on"]       name of the device that made a new code (this one dropped its old one) → RENEWED
    sync_status["account_no_code"]   True: backed up without a code → hint + „Make a code“ (account_new_code)
    sync_status["own_code_dropped"]  True until ctrl.own_code_seen() (own codes of before 08.12. no longer work)
    sync_status["code_renewed"]      time (0 = none): this first device made the new code after the update; kept until
                                     ctrl.code_renewed_seen(), across starts (legal 08.12.) – same notice as above
    ctrl.account_store_code(c) -> sync_status["store"]  busy | ok | wrong | error  (plan § 4, name: library's proposal)
    legal 08.12.: no last-5 check; another device always asks before emptying (no setting)

Texts: short (one thing per line, LRS/ADHS rule 05.12.); all new user texts go to legal (TEXTS at the end)."""
import html

from system.i18n import tr as _tr

# the one word (Oliver still decides „Account“ or just „Code“, lead 08.12.): every text says {acc} / {Acc}, acc() puts
# the word in – swapping it is this one line (and its de.py line)
WORD = "account"
# the name of the account's code (Oliver via lead 09.12.: working name „account key“, legal 09.12.: always the whole
# word, never just „key“) – texts say {key} / {Key}; swapping the name is this one line (and its de.py line)
KEY = "account key"


def tr(text):
    """i18n's tr, with the account key's name put in ({key} / {Key}) – every text of this page goes through here."""
    k = _tr(KEY)
    return _tr(text).replace("{Key}", k[:1].upper() + k[1:]).replace("{key}", k)


def acc(text, **kw):
    w = _tr(WORD)
    out = tr(text).replace("{Acc}", w[:1].upper() + w[1:]).replace("{acc}", w)
    return out.format(**kw) if kw else out


TITLE = "{Acc}"
SUB = "Your {key} and your devices"
# what it is – at most two short lines (Oliver via lead 09.12.): one that sells it, one legal line (legal 09.12., a must;
# it holds only while the four RED lines and the 183-day line stay)
INTRO = ("Your collection on all your devices – no name, no mail, no password.",
         "Without your {key} and without a device nobody gets to your backup – not even us.")
CREATE = "Create {acc}"
YOUR_CODE = "Your {key}"
COPY, COPIED = "Copy", "Copied"
# 0.9.14 (Oliver via Gordon/lead 10.12.): two keys [Show] [Copy] next to the blurred key instead of „Click to show“ on it
SHOW, HIDE = "Show", "Hide"
COPIED_MS = 2000   # „Copied“ only briefly, then „Copy“ again
# blurred: a stand-in in the key's shape (its groups), never the key itself – it reaches the page only after [Show];
# no dots and no words over it (Oliver 10.12. via lead, PC = web)
STAND_IN = "Q7XK2M9RTB4HWNP3ZDA8VJCE5LGF6S"


def stand_in(code):
    """A blurred look-alike: every letter/digit swapped for a fixed one, the dashes and spaces kept."""
    out, i = [], 0
    for ch in str(code or ""):
        if ch.isalnum():
            out.append(STAND_IN[i % len(STAND_IN)])
            i += 1
        else:
            out.append(ch)
    return "".join(out)
# the red hint (Oliver 08.12.: when the code is set up – settings and first start). legal 09.12. 01:21 (word for word):
# lines 1 + 2 replace the old two, line 3 is a must, line 4 stays (183 days)
RED = ("Keep this {key} outside this device – on paper or in a password manager.",
       "If no device is left, only this {key} gets your online backup back.",
       "We don't know it and can't send it to you.",
       "Without access we delete the data after 6 months (183 days).")
NOTED = "I've noted it"   # legal 09.12.: instead of „Done“ – a note taken, no consent
# the page stays until „I've noted it“, across starts too (lead 09.12.); after a start the code is blurred behind [Show]
NOTE_KEY = "code_note"   # device setting: "create" | "renew" while the page waits
# the quiet backup hint (Oliver 08.12.: no pushing)
QUIET = "Bent°Corner offers several ways to back up. You find them under Settings › Backup."
NEW_CODE = "New {key}"
NEW_LINE = "The old {key} stops working at once."
NEW_DONE = "This is your new {key}. The old one no longer works."
# legal 08.12.: say from when the old code no longer works
# Oliver via Gordon 08.12.: say clearly that only this first device has the new code, and since when the old one is void
# legal 08.12. via lead: four things – a new code; the old one is void from now; noted or password-manager codes are
# wrong; see the new one here. Stays until „Got it“, across starts too (performance keeps own_code_dropped / code_renewed).
OWN_DROPPED = ("New {key} (formerly: code).", "The old one no longer works – not in a password manager either.")
OWN_VIEW = "View {key}"
OWN_DATE = "15 January 2027"   # placeholder until the ship date is set
DEVICES = "Your devices"
ME = "{name} – this device"
SYNCS = "syncs"
ONLY_ME = "Sync starts by itself as soon as a second device signs in."
# legal 08.12.: never „at once“ – the data goes when that device is online again
RM_ASK = ("Remove {name}?", "Its data there is deleted when it is online again.")
RM_YES, CANCEL = "Remove", "Cancel"
# performance 08.12. (sync_status["leave_last"]): signing out the last device changes nothing – offer the delete
LEAVE_LAST = "No other device is signed in. Nothing changed. To end it, delete the {acc} online."
RM_BUSY = "Removing {name} …"
RM_DONE = "{name} is removed."
DELETE = "Delete {acc} online"
# legal 08.12.: name the other devices, the server at once, backup copies up to 4 weeks, friends; legal 10.12. (.143,
# Oliver: no question on the other devices any more): they are emptied, with a copy
OTHERS_EMPTIED = "Your other devices are emptied as soon as they're online. A copy stays there for 30 days."
DEL_ASK = ("Delete your {acc} online?", "Sync ends.", OTHERS_EMPTIED,
           "The server deletes your data at once.", "Its backup copies are gone after 4 weeks at the latest.",
           "Your friends no longer see what you share.", "This device keeps everything.")
DEL_YES = "Delete {acc}"
DEL_DONE = "{Acc} deleted. This device keeps everything."
NO_NET = "No connection. Nothing changed. Try again in a moment."
# lead 09.12.: the real reason of a failed account step (sync_status["why"], net/account_ctl._why)
WHY_DEVICE = "This device isn't in your device list yet. Nothing changed."
WHY_OTHER = "That didn't work. Nothing changed. Try again later."
WHY_UNCLEAR = "That may not have worked. Check again in a moment."   # legal 09.12.: it may have been done
# a removed device (the whole window, nothing else to click)
REMOVED = "This device was removed."
REMOVED_ASK = "Was that you?"   # lead 08.12. (PC = web): the answers need a question
REMOVED_YES, REMOVED_NO = "Yes, that's right", "No, that's not right"
RESET_ASK = ("This device starts fresh.", "Your data here is deleted.")
RESET, BACK = "Reset", "Back"
SIGN_IN_AGAIN = "Enter your {key} to sign in again."
# the account deleted on another device
GONE = "Your {acc} was deleted on {name}."
GONE_ANY = "Your {acc} was deleted on another device."
# Oliver 10.12. (.143): no „empty or keep“ any more – emptied by itself (account_ctl.gone_empty), then this, word for
# word legal 10.12.; the copy is restorable under Settings › Backup (backupui.removed_items, right below it)
GONE_DONE = ("Your data here was deleted.", "A copy stays here for 30 days – in Settings › Backup.")
TRY_AGAIN, LATER = "Try again", "Later"   # lead 10.12.: „Later“ only closes the screen, tried again at the next start
# legal 08.12. (A1): under „Reset“ and „Empty“ – both set a 30-day copy aside first (datastore.remove_copy), without
# the code (code.bin stays out); the friend-ID key rides along in earlier automatic copies, so only „your code“
COPY_STAYS = "A copy stays on this device for 30 days – without your {key}."
OK = "OK"
# signing in (first start „I have an account“ and the removed device's „No“)
SIGN_IN = "Sign in"
CODE_FIELD = "Your {key}"
CODE_HINT = "XXXXX XXXXX XXXXX XXXXX XXXXX"   # 5 × 5 like the code itself and the web (lead 08.12.)
SIGNIN_WRONG = "That {key} doesn't fit."
SIGNIN_BUSY = "Signing in …"
# switching into another account from the running app (Oliver 10.12., legal 10.12. word for word –
# docs/entscheidungen/konto-wechseln.md)
SWITCH_LINK = "Sign in with another {key}"
SWITCH_ONLY = ("This device switches to the other account. Your previous account is deleted online completely – your "
               "friends there too. This can't be undone.")
SWITCH_OTHERS = "This device switches to the other account. Your previous one stays for your other devices."
SWITCH_MERGE, SWITCH_THEIRS = "Merge and sign in", "Only the other account"
SWITCH_SMALL = ("Merge: collection, lists, decks, binders and alerts come along – friends, trades and profile don't. All "
                "devices in the other account get them.",
                "Only the other account: this device is emptied.",
                "A copy stays on this device for 30 days.")
SWITCH_SAME = "That is already your account."
SWITCH_FAILED = "No connection. Nothing deleted, no switch."
SWITCH_BUSY = "Switching …"
# performance plan § 4: after the update no device knows its code – type it in once (lead still decides)
STORE = "Keep your {key} on this device"
STORE_LINE = ("Type it in once.", "Then you can see it here.")
STORE_BTN = "Save"
STORE_FORGOT = "Forgot it? Make a new {key}."
# legal 08.12.: backed up online without a code today – the data never gets lost silently (sync_status["account_no_code"])
NO_CODE = ("Your online backup has no {key} yet.", "Without an {key}, nobody can get it back.")
NO_CODE_BTN = "Make an {key}"
# lead 08.12. (with ports and performance, PC = web): another device made a new code, this one dropped its old one
RENEWED = ("Your new {key} is on {name}.", "Read it there and type it in here – or make a new one.")

# „Moving to another PC“ moved here from Backup (Oliver via lead 09.12.) as „Moving to another device“: the account
# way first, the old backup way after it; the ID lines of the old text stay (legal)
MOVING = "Moving to another device"
# Oliver 10.12. (DEV .136): two plain sentences, „backup“ a link to the Backup page; legal 10.12.: W3 and the new
# one-device line stay, the cloud folder line short (lead 10.12.)
MOVING_LINES = ("If you have an {acc}: sign in on the new device with your {key} – your devices then sync.",
                "Without an {acc}: export a <a href='bc:backup'>backup</a> and restore it on the new device.",
                "If you give the old device away: sign it out first.",   # legal 09.12. (W3)
                "Use a backup on one device at a time – otherwise shared lists can overwrite each other.",   # legal 10.12.
                "Never open a data folder in a cloud folder on two PCs at the same time.")   # lead 10.12.

# D „one account key for everything“ (Oliver 09.12., legal 09.12. D1–D6 + c–g; performance' sync_status names):
# no pairing code any more – a new device signs in with the account key, the key goes to all devices by itself
KEY_ONCE_HOUR = "At most once per hour."                           # legal D3
CREATE_WAIT = "You can create a new {acc} again from {time}."     # legal 10.12.: 429 code_wait on create (box: delete + new once an hour)
KEY_WAIT = "Possible again from {time}."                           # sync_status["code_wait_until"] (box 429 code_wait)
KEY_DUE = "New {key} comes at {time}. Until then the old one is valid."   # legal c2, sync_status["key_due"]
RM_KEY_NEW = "Your {key} is new now. The old one no longer works."  # after „Remove“: made by itself (legal c)
NEW_DEVICE = "New device: {name}. Don't know it? Remove it with ✕."   # legal P1 09.12.; legal e (V1), sync_status["new_devices"]
KEY_RENEWED_BY = "New {key} from {name} – the old one no longer works."   # legal f (V2), sync_status["key_renewed_by"]
KEY_RENEWED_ANY = "New {key} – the old one no longer works."       # the same, the device's name unknown
ADD_LINE = "On the new device, pick “I have an account” and enter your {key}."   # „Add a device“ without a code
HAVE_ACCOUNT = "I have an account"
SIGNIN_LINE = "Enter the {key} from one of your devices."          # this device joins an account
# 0.9.14 way B (Oliver 12.12.2026, legal 12.12., PC = web account-ui.js orbitHtml): outside Full Orbit „Create“ and
# „I have an account“ lead to a slim view „Full Orbit“ on this page – legal's two lines, the switches, back. Nothing
# reaches the box before Full Orbit is on and the age answered (joined); coming back makes nothing by itself.
ORBIT_NEED = "An account needs Full Orbit."
ORBIT_LINE = "Full Orbit includes syncing your devices and the online backup."
ORBIT_ON = "Full Orbit is on."
ORBIT_BACK = "Back to the account"

RED_COLOR = "#ff5252"
# more air in the boxes, lines never across the full width (Oliver via lead 09.12.) – Account and Backup alike
AIR, TEXTW = 14, 640


def moving_items(ui, b, refresh):
    """The folded „Moving to another device“ – at the end of the account page, in both states (none / on)."""
    from ui import backupui
    folds = b.__dict__.setdefault("backup_folds", {})
    return backupui.fold(ui, folds, "moving", tr(MOVING),
                         [ui.col([ui.label(acc(x), color="gray", link=lambda _h: b.ctrl.show_settings("backup"))
                                  for x in MOVING_LINES], spacing=10)], refresh)


def why_text(ctrl):
    """The line under a failed account step: the reason, „No connection“ only when there really was none."""
    w = status(ctrl).get("why") or "offline"
    return tr({"device": WHY_DEVICE, "other": WHY_OTHER, "unclear": WHY_UNCLEAR}.get(w, NO_NET))


def status(ctrl):
    return getattr(ctrl, "sync_status", None) or {}


def state(ctrl):
    """none | on | removed | deleted_elsewhere | deleted_later (its copy failed, „Later“) | deleted_done (emptied
    after it, until OK)."""
    return status(ctrl).get("account") or "none"


def code_of(ctrl):
    try:
        return str(ctrl.account_code() or "") if hasattr(ctrl, "account_code") else ""
    except Exception:  # noqa: BLE001 – a missing code is never worth an error
        return ""


def _call(ctrl, name, *a):
    fn = getattr(ctrl, name, None)
    if callable(fn):
        fn(*a)


def lines(ui, texts, **kw):
    return [ui.label(tr(t), **kw) for t in texts]


# ---------- the code ----------
def code_items(ui, ctrl, mem, refresh, blurred=True, blink=False):
    """The code as a framed line: blurred until [Show] (0.9.14, lead 10.12.: two keys instead of „Click to show“),
    [Copy] next to it – „Copied“ for a moment."""
    code = code_of(ctrl)

    def copy():
        from PySide6 import QtCore, QtGui
        QtGui.QGuiApplication.clipboard().setText(code)
        mem["copied"] = True
        refresh()

        def back():
            if mem.pop("copied", None):
                try:
                    refresh()
                except RuntimeError:   # the page is gone meanwhile
                    pass
        QtCore.QTimer.singleShot(COPIED_MS, back)

    def show():
        mem["shown"] = not mem.get("shown")
        refresh()
    keys = [ui.button(tr(HIDE) if mem.get("shown") else tr(SHOW), show)] if blurred else []
    keys.append(ui.button(tr(COPIED) if mem.get("copied") else tr(COPY), copy))
    hidden = blurred and not mem.get("shown")
    return [ui.row([ui.code(stand_in(code) if hidden else code, blurred=hidden)] + keys + [ui.stretch()])]


def note_due(ctrl):
    """The code page still waits for „I've noted it“ ("create" | "renew" | "")."""
    return str((getattr(ctrl, "settings", None) or {}).get(NOTE_KEY) or "")


def _note(ctrl, kind):
    s = getattr(ctrl, "settings", None)
    if s is None or (s.get(NOTE_KEY) or "") == kind:
        return
    if kind:
        s[NOTE_KEY] = kind
    else:
        s.pop(NOTE_KEY, None)
    _call(ctrl, "settings_changed")   # kept on the device at once – a crash right after must not lose it
    _call(ctrl, "autobackup_badge")   # the dot on the gear and on „Account“ (lead 09.12., PC = web)


def setup_items(ui, ctrl, mem, refresh, on_done, head=YOUR_CODE, lead=(), blurred=False):
    """A code just made (create, new code): shown open, the red hint (no last-5 check, legal 08.12.), the quiet backup
    line once – the same in Settings and in the first start. Stays until „I've noted it“ (NOTE_KEY, across starts);
    blurred: after a start (legal 09.12.: then blurred behind [Show])."""
    code = code_of(ctrl)
    if code:
        _note(ctrl, "renew" if head == NEW_CODE else "create")
    # the card's title is the head (lead 08.12.: „Your code“, not the page's word twice) – see setup_group
    items = [ui.label(tr(x).format(date=tr(OWN_DATE)) if '{date}' in x else tr(x), bold=True) for x in lead]
    items += code_items(ui, ctrl, mem, refresh, blurred=blurred)
    items += [ui.label(acc(x), color=RED_COLOR, bold=True) for x in RED]
    s = getattr(ctrl, "settings", None) or {}

    def done():
        _note(ctrl, "")
        on_done()
    items.append(ui.row([ui.button(tr(NOTED), done, primary=True), ui.stretch()]))
    if not s.get("quiet_backup_seen"):
        items += [ui.space(4), ui.note(tr(QUIET))]
    return items


# ---------- the devices ----------
def device_items(ui, ctrl, mem, refresh, b=None):
    from ui import qsync
    devs = qsync._devices(ctrl)
    if not devs:   # not coupled yet: only this device, from the settings – with its nickname already (as qsync)
        nick = ctrl.sync_my_nick() if hasattr(ctrl, "sync_my_nick") else None
        devs = [{"dev": "", "name": (getattr(ctrl, "settings", None) or {}).get("device_name"), "n": 1, "me": True,
                 "nick": nick}]
    rm = status(ctrl).get("remove") or ""   # performance: busy | ok | error for the one being removed (mem["rm_dev"])
    busy = mem.get("rm_dev") if rm == "busy" else None
    out = []
    for d in devs:
        if rm == "ok" and d.get("dev") and d.get("dev") == mem.get("rm_dev"):
            continue   # removed: gone from the list at once, even before the next sync brings the new list
        name = html.escape(qsync.device_name(d))
        dev = d.get("dev") or ""
        sub = qsync.kind_line(d)
        if d.get("me"):
            line = tr(ME).format(name=f"<b>{name}</b>")
        else:
            line = f"<b>{name}</b> · {tr(SYNCS)}"
        key = dev or "me"
        if mem.get("edit") == key:   # 0.9.14 (Oliver 10.12.: „Rename“ was not to be found): the field in the row
            out.append(_rename_row(ui, ctrl, mem, refresh, d, key))
            continue
        # U3 (lead 11.11.): [Rename] first in every row, so it is always at the same place; empty = its nickname again
        def edit(k=key):
            mem.pop("ask_rm", None)
            mem.pop("typed", None)
            mem["edit"] = k
            refresh()
        keys = [ui.button(tr(qsync.RENAME), edit)] if busy != dev or not dev else []
        if not d.get("me") and busy != dev:
            def ask(v=dev, n=qsync.device_name(d)):
                mem["ask_rm"] = {"dev": v, "name": n}
                mem.pop("ask_delete", None)
                refresh()
            keys.append(ui.button("✕", ask, tip=tr("Remove {name}").format(name=qsync.device_name(d))))
        if d.get("me") and b is not None and len(devs) > 1 and not (b.__dict__.get("devices_off") or {}).get("ask"):
            def sign_out():   # kept from „Your devices“ (A-9): a quiet tag in this device's own row
                plan = ctrl.sync_leave_plan() if hasattr(ctrl, "sync_leave_plan") else "leave"
                b.__dict__["devices_off"] = {"ask": plan}
                mem.pop("ask_rm", None)
                status(ctrl).pop("leave_last", None)
                refresh()
            keys.append(ui.tag(tr(qsync.SIGN_OUT) + " ›", sign_out, plain=True))
        out.append(ui.row([ui.label(line + (f"<br><span style='color:gray'>{html.escape(sub)}</span>" if sub else ""),
                                    rich=True), ui.stretch()] + keys))
        if d.get("me") and b is not None:
            out += qsync._leave_items(ui, b, refresh)
            if status(ctrl).get("leave_last"):   # performance 08.12.: the server knows no other device – nothing changed
                def offer():
                    status(ctrl).pop("leave_last", None)
                    b.__dict__.pop("devices_off", None)
                    mem["ask_delete"] = True
                    refresh()
                out += [ui.label(acc(LEAVE_LAST)),
                        ui.row([ui.button(acc(DELETE), offer, alert=RED_COLOR), ui.stretch()])]
        ask_rm = mem.get("ask_rm") or {}
        if ask_rm.get("dev") == dev and dev:
            def go(v=dev):
                mem["removed"] = ask_rm.get("name", "")
                mem["rm_dev"] = v
                mem.pop("ask_rm", None)
                # D (legal c): the new key comes by itself – nothing to offer, nothing blinks
                _call(ctrl, "device_remove", v)
                refresh()

            def stop():
                mem.pop("ask_rm", None)
                refresh()
            out += [ui.label("<br>".join([tr(RM_ASK[0]).format(name=f"<b>{html.escape(ask_rm.get('name', ''))}</b>"), tr(RM_ASK[1])]), rich=True),
                    ui.row([ui.button(tr(RM_YES), go, danger=True), ui.button(tr(CANCEL), stop), ui.stretch()])]
        if busy == dev:
            out.append(ui.note(tr(RM_BUSY).format(name=qsync.device_name(d))))
        elif rm == "error" and mem.get("rm_dev") == dev:
            out.append(ui.label(tr(NO_NET), color="gray"))
    if len(devs) <= 1:
        out.append(ui.note(tr(ONLY_ME)))
    return out


def _rename_row(ui, ctrl, mem, refresh, d, key):
    """[name field] [Save] [Cancel] in the device's row – as „Your devices“ had it (qsync.list_items). The placeholder
    is the name it gets back when the field is left empty: its nickname (lead 10.12.)."""
    from ui import qsync
    typed = mem.setdefault("typed", d.get("name") or "")

    def keep(v):
        mem["typed"] = v

    def save():
        _call(ctrl, "device_rename", mem.get("typed", ""), None if d.get("me") else d.get("dev"))
        mem.pop("edit", None)
        mem.pop("typed", None)
        refresh()

    def stop():
        mem.pop("edit", None)
        mem.pop("typed", None)
        refresh()
    return ui.row([ui.edit(typed, keep, key=f"accname_{key}", live=keep,
                           placeholder=qsync.device_name(dict(d, name=None)), enter=lambda _t: save()),
                   ui.button(tr(qsync.SAVE), save, primary=True), ui.button(tr(CANCEL), stop), ui.stretch()])


# ---------- the page ----------
def joined(ctrl):
    """Full Orbit is on and this device has the age answer (legal 12.12.: only then „Create“ / „Sign in“ may reach
    the box) – asked by the keys themselves, every time."""
    from system import orbit
    return orbit.level(ctrl.settings) == "full" and orbit.age_ok(ctrl.settings)


def to_orbit(b):
    """The account page shows the view „Full Orbit“ (also from the backup page's „Create“). The switches are never on
    beforehand: every visit starts with its own state."""
    b.__dict__.setdefault("account_ui", {})["orbit_page"] = {}


def orbit_items(ui, ctrl, mem, refresh, back):
    """The view „Full Orbit“: legal's two lines, the switches into Full Orbit (13+ only without the age answer, and
    „Understood“ – onboarding.join_switches; already in Full Orbit without the age answer: the 13+ block alone, as the
    web's ageLaterHtml), „Full Orbit is on.“ once it is, and „Back to the account“ – always there, it makes nothing.
    Both on: Full Orbit now; one off again: the level of before (as qsync.consent_items)."""
    from system import orbit
    from ui import onboarding
    items = [ui.label(tr(ORBIT_NEED), bold=True), ui.label(tr(ORBIT_LINE))]
    full = orbit.level(ctrl.settings) == "full"

    def flip(on):
        if on and not mem.get("full_ok"):
            mem.setdefault("full_prev", orbit.level(ctrl.settings))
            orbit.set_level(ctrl, "full")
            mem["full_ok"] = True
        elif not on and mem.get("full_ok"):
            prev = mem.pop("full_prev", None)
            if prev and prev != "full" and not getattr(ctrl, "sync_on", lambda: False)():
                orbit.set_level(ctrl, prev)
            mem["full_ok"] = False
        refresh()

    def age(on):
        mem["age_tick"] = bool(on)
        if on:
            orbit.confirm_age(ctrl.settings)
        refresh()
    if full and not mem.get("full_ok"):
        if not orbit.age_ok(ctrl.settings) or mem.get("age_tick"):
            items.append(ui.consent(tr(orbit.AGE), bool(mem.get("age_tick")), age, lead=tr(orbit.SEE),
                                    note=tr(orbit.AGE_NOTE)))
    else:
        items += onboarding.join_switches(ui, ctrl.settings, mem, flip)
    if joined(ctrl):
        items.append(ui.label(tr(ORBIT_ON)))
    items.append(ui.row([ui.button(tr(ORBIT_BACK), back, primary=joined(ctrl)), ui.stretch()]))
    return items


def page(ui, b):
    ctrl = b.ctrl
    mem = b.__dict__.setdefault("account_ui", {})

    def refresh():
        b.form.refresh() if hasattr(b, "form") else None
    ss = status(ctrl)
    st = state(ctrl)
    if st == "removed":
        return ui.col(removed_items(ui, ctrl, mem.setdefault("removed_page", {}), refresh))
    if st in ("deleted_elsewhere", "deleted_later"):   # later: the same lines on the page, without „Later“
        return ui.col(gone_items(ui, ctrl, mem.setdefault("gone_page", {}), refresh))
    if st == "deleted_done":
        return ui.col(gone_done_items(ui, ctrl, mem.setdefault("gone_page", {}), refresh))
    if ss.get("own_code_dropped") or ss.get("code_renewed"):   # an own code typed in / the first device after the update
        def seen():
            if ss.pop("own_code_dropped", None):
                _call(ctrl, "own_code_seen")
            if ss.get("code_renewed"):
                ss["code_renewed"] = 0
                ctrl.code_renewed_seen()   # performance dfc6d5d1
            mem.clear()
            refresh()
        om = mem.setdefault("own", {})

        def view():
            om["open"] = True
            refresh()
        # D (legal D1): the new key goes to all devices – no „only on this device“ any more
        items = [ui.label(tr(OWN_DROPPED[0]), bold=True),
                 ui.label(tr(OWN_DROPPED[1]), color=RED_COLOR, bold=True)]
        if om.get("open"):
            items += code_items(ui, ctrl, om, refresh, blurred=False)
        items += [ui.label(acc(x), color=RED_COLOR, bold=True) for x in RED]   # lead 09.12.: own code too
        items.append(ui.row(([] if om.get("open") else [ui.button(tr(OWN_VIEW), view, primary=True)])
                            + [ui.button(tr(NOTED), seen, primary=bool(om.get("open"))), ui.stretch()]))
        return ui.col([ui.group(tr(NEW_CODE), items, air=AIR, textw=TEXTW)])
    if ss.get("account_no_code") and mem.get("setup") is None:
        def make():
            mem["setup"] = {}
            _call(ctrl, "account_new_code")
            refresh()
        items = [ui.label(tr(NO_CODE[0]), bold=True, color=RED_COLOR), ui.label(tr(NO_CODE[1])),
                 ui.row([ui.button(tr(NO_CODE_BTN), make, primary=True), ui.stretch()])]
        hints = notice_items(ui, ctrl, refresh)   # D: the dot on the tab waits for them – so they show here too
        return ui.col(([ui.group("", hints, air=AIR, textw=TEXTW)] if hints else [])
                      + [ui.group(acc(TITLE), items, air=AIR, textw=TEXTW)])
    if mem.get("setup") is not None and (st == "on" or ss.get("create") == "ok" or ss.get("new_code") == "ok"):
        def done():
            mem.pop("setup", None)
            ss.pop("create", None)
            ss.pop("new_code", None)
            refresh()
        head = NEW_CODE if mem.get("renew") else YOUR_CODE
        lead = (NEW_DONE,) if mem.get("renew") else ()
        return ui.col([ui.group(tr(head), setup_items(ui, ctrl, mem["setup"], refresh, done, head=head, lead=lead),
                                 air=AIR, textw=TEXTW)])
    if st == "on" and note_due(ctrl) and code_of(ctrl):   # not noted yet, after a start: the same page, the code hidden
        renew = note_due(ctrl) == "renew"
        head = NEW_CODE if renew else YOUR_CODE
        lead = (NEW_DONE,) if renew else ()
        return ui.col([ui.group(tr(head), setup_items(ui, ctrl, mem.setdefault("note", {}), refresh, refresh,
                                                     head=head, lead=lead, blurred=True),
                                       air=AIR, textw=TEXTW)])
    if st == "none" and mem.get("orbit_page") is not None:
        def back():
            mem.pop("orbit_page", None)
            refresh()
        return ui.col([ui.group(tr("Full Orbit"), orbit_items(ui, ctrl, mem["orbit_page"], refresh, back),
                                air=AIR, textw=TEXTW)])
    if st == "none":
        def create():
            if not joined(ctrl):   # legal 12.12.: the switches first – nothing to the box, nothing remembered
                to_orbit(b)
                return refresh()
            mem["setup"] = {}
            mem.pop("renew", None)
            _call(ctrl, "account_create")
            refresh()
        items = [ui.label(acc(INTRO[0])), ui.label(acc(INTRO[1]), bold=True)]
        if ss.get("delete") == "ok":   # Oliver 10.12. (round 2): once, as a success line – gone with a new account
            items.insert(0, ui.label(acc(DEL_DONE), color="gray"))   # (account_create drops it; memory only)
        if ss.get("create") == "busy":
            items.append(ui.note(acc("Creating your {acc} …")))
        elif ss.get("create") == "error" and future(ss.get("code_wait_until")):   # delete + new: once an hour (box)
            items.append(ui.label(acc(CREATE_WAIT, time=hhmm(ss["code_wait_until"])), color="gray"))
        elif ss.get("create") == "error":
            items.append(ui.label(why_text(ctrl), color="gray"))
        items.append(ui.row([ui.button(acc(CREATE), create, primary=True), ui.stretch()]))
        return ui.col(kept_groups(ui, b, refresh, before=True) + [ui.group(acc(TITLE), items, air=AIR, textw=TEXTW)]
                      + kept_groups(ui, b, refresh) + [ui.group("", moving_items(ui, b, refresh), flat=True, air=AIR, textw=TEXTW)],
                      spacing=16)
    # set up
    cmem = mem.setdefault("code", {})

    def renew():
        mem["setup"] = {}
        mem["renew"] = True
        mem.pop("blink", None)
        mem.pop("removed", None)
        _call(ctrl, "account_new_code")
        refresh()
    # 8b „type it in once“ (performance § 4): lead ok, Oliver decides via Gordon – off: settings code_store_once False
    store_once = (getattr(ctrl, "settings", None) or {}).get("code_store_once", True)
    renewed = ss.get("code_new_on")
    if (code_of(ctrl) or ss.get("store") == "ok" or not store_once) and not renewed:
        title, box = YOUR_CODE, code_items(ui, ctrl, cmem, refresh, blurred=not cmem.get("open"))
    else:   # plan § 4: the device doesn't know the code yet
        title = STORE
        box = ([ui.label(tr(RENEWED[0]).format(name=f"<b>{html.escape(str(renewed))}</b>"), rich=True),
                ui.label(tr(RENEWED[1]))] if renewed
               else lines(ui, STORE_LINE))
        box += signin_items(ui, ctrl, mem.setdefault("store", {}), refresh, call="account_store_code",
                            button=STORE_BTN, key="store")
        if not renewed:   # RENEWED already offers a new one
            box.append(ui.note(tr(STORE_FORGOT)))
    box += key_items(ui, ctrl, mem, refresh, renew)   # D: the new key by itself after a removal, once per hour
    if ss.get("new_code") == "error" and not future(ss.get("code_wait_until")):   # 429: „possible again from hh:mm“ says it
        box.append(ui.label(why_text(ctrl), color="gray"))
    out = [ui.group(tr(title), box, air=AIR, textw=TEXTW),
           ui.group(tr(DEVICES), device_items(ui, ctrl, mem, refresh, b), air=AIR, textw=TEXTW)]
    hints = notice_items(ui, ctrl, refresh)   # D (legal e/f): new device / new key from elsewhere – until „OK“
    if hints:
        out.insert(0, ui.group("", hints, air=AIR, textw=TEXTW))

    def ask_delete():
        mem["ask_delete"] = True
        mem.pop("ask_rm", None)
        refresh()

    def delete(yes):
        mem.pop("ask_delete", None)
        if yes:
            _call(ctrl, "account_delete")
        refresh()
    if mem.get("ask_delete"):
        # Oliver 10.12. (round 2): „This device keeps everything.“ in bold – the same words, only the markup
        dele = [ui.label(acc(DEL_ASK[0]), bold=True)] + lines(ui, DEL_ASK[1:-1]) + [ui.label(tr(DEL_ASK[-1]), bold=True)]
        dele.append(ui.row([ui.button(acc(DEL_YES), lambda: delete(True), danger=True),
                            ui.button(tr(CANCEL), lambda: delete(False)), ui.stretch()]))   # equal, nothing on Enter
    else:
        dele = [ui.row([ui.button(acc(DELETE), ask_delete, alert=RED_COLOR), ui.stretch()])]
        if ss.get("delete") == "error":
            dele.append(ui.label(why_text(ctrl), color="gray"))
    return ui.col(kept_groups(ui, b, refresh, before=True) + out + kept_groups(ui, b, refresh)
                  + [ui.group("", moving_items(ui, b, refresh) + dele, flat=True, air=AIR, textw=TEXTW)],
                  spacing=16)


def kept_groups(ui, b, refresh, before=False):
    """What „Your devices“ had and the new coupling keeps until Oliver's word (lead 08.12.): before – the test server's
    access code, a device with this ID elsewhere, the backup's expiry (no join request – the 14-day way is gone); after – „Add a device“ (D: no
    pairing code – with an account one line how, without one „I have an account“ with the key field) or the
    both-have-data choice, and what was set aside."""
    from ui import expiryui, joinui, qsync
    ctrl = b.ctrl
    if getattr(ctrl, "sync_engine", None) is None or not hasattr(b, "form"):
        return []
    if before:
        gate = qsync.gate_items(ui, ctrl, b.__dict__.setdefault("devices_gate", {}), refresh, b.form)
        return ([ui.group("", gate, flat=True)] if gate else []) + expiryui.items(ui, ctrl) \
            + qsync.foreign_group(ui, b, refresh)   # no join request: the 14-day way is gone (lead 08.12.)
    choice = joinui.choice_items(ui, ctrl, refresh, b.__dict__.setdefault("devices_choice", {}))
    have = state(ctrl) == "on"
    way_only = False   # the closed way „I have an account ›“ alone: no title over it (lead/Gordon 12.12., as the web's row)
    if choice:
        add = choice
    elif have:   # D (Oliver 09.12.): the new device signs in with the account key – one line; and this device can
        # switch into another account (Oliver 10.12.)
        add = [ui.label(tr(ADD_LINE))] + switch_items(ui, ctrl, b.__dict__.setdefault("switch_ui", {}), refresh)
    else:   # this device joins an account: the Full Orbit consent first (legal 29.11.), then the key
        # 0.9.14 way B: the clean page shows the way only; outside Full Orbit it leads to the view „Full Orbit“, then
        # the key field opens in its place (the field's key asks joined() itself – enabled only then)
        mem = b.__dict__.setdefault("devices_add", {})

        def open_have():
            if not joined(ctrl):
                to_orbit(b)
            else:
                mem["open"] = True
            refresh()
        if mem.get("open") and joined(ctrl):
            add = [ui.label(tr(SIGNIN_LINE))] + signin_items(ui, ctrl, mem.setdefault("signin", {}), refresh,
                                                             enabled=True)
        else:
            way_only = True
            add = [ui.row([ui.tag(tr(HAVE_ACCOUNT + " ›"), open_have, plain=True), ui.stretch()])]
    notice = joinui.status_items(ui, b, refresh) + joinui.notice_items(ui, b, refresh)
    out = [ui.group("" if way_only else tr(qsync.ADD_TITLE if have else HAVE_ACCOUNT), notice + add, air=AIR, textw=TEXTW)]
    aside = joinui.aside_items(ui, b, refresh)
    if aside:
        out.append(ui.group(tr("Set aside"), aside, air=AIR, textw=TEXTW))
    return out


def switch_items(ui, ctrl, mem, refresh):
    """„Sign in with another account key ›“ – opens in place: the key field (account_switch_check, nothing changes), then
    one sentence what happens to the current account and three keys: merge / only the other account / cancel."""
    ss = status(ctrl)
    st = ss.get("switch")
    if ss.pop("switched", None):   # done: the page is the new account's now
        mem.clear()
    if st == "ask":
        def go(kind):
            def f():
                mem["asked"] = True
                _call(ctrl, "account_switch", kind)
                refresh()
            return f

        def cancel():
            mem.clear()
            _call(ctrl, "account_switch_cancel")
            refresh()
        return ([ui.label(tr(SWITCH_ONLY if ss.get("switch_only") else SWITCH_OTHERS), bold=True),
                 ui.row([ui.button(tr(SWITCH_MERGE), go("merge"), primary=True), ui.button(tr(SWITCH_THEIRS), go("theirs")),
                         ui.button(tr(CANCEL), cancel), ui.stretch()])]
                + [ui.label(tr(x), color="gray") for x in SWITCH_SMALL])
    if st == "busy" and mem.get("asked"):
        return [ui.note(tr(SWITCH_BUSY))]
    if not mem.get("open") and not st:
        def open_():
            mem["open"] = True
            refresh()
        return [ui.row([ui.tag(tr(SWITCH_LINK) + " ›", open_, plain=True), ui.stretch()])]
    mem.pop("asked", None)
    items = signin_items(ui, ctrl, mem.setdefault("field", {}), refresh, call="account_switch_check", key="switch",
                         label=False)   # „Your account key“ would be wrong here – it is the other account's
    if st == "same":
        items.append(ui.label(tr(SWITCH_SAME), color="gray"))
    elif st == "failed":
        items.append(ui.label(tr(SWITCH_FAILED), color="gray"))
    elif st == "copy_failed":
        from net.sync_ctl import WIPE_FAILED
        items.append(ui.label(tr(WIPE_FAILED), color="gray"))
    return items


# ---------- signing in (first start, removed device) ----------
def signin_items(ui, ctrl, mem, refresh, enabled=True, call="account_signin", button=SIGN_IN, key="signin", label=True):
    ss = status(ctrl)

    def typed(v):
        mem["code"] = v

    def go(_t=None):
        if (mem.get("code") or "").strip():
            _call(ctrl, call, mem["code"].strip())
            refresh()
    items = ([ui.label(tr(CODE_FIELD), bold=True)] if label else []) + [
             ui.row([ui.edit(mem.get("code", ""), typed, key="acc_signin", live=typed, placeholder=CODE_HINT,
                             enter=go, enabled=enabled),
                     ui.button(tr(button), go, primary=enabled, enabled=enabled), ui.stretch()])]
    st = ss.get(key)
    if st == "busy":
        items.append(ui.note(tr(SIGNIN_BUSY)))
    elif st == "wrong":
        items.append(ui.label(tr(SIGNIN_WRONG), color="gray"))
    elif st == "error":
        items.append(ui.label(why_text(ctrl), color="gray"))
    return items


def removed_items(ui, ctrl, mem, refresh):
    """„This device was removed.“ – Yes: reset to the first start (asked once more, inline); No: the code field."""
    items = [ui.space(40), ui.label(tr(REMOVED), px=26, bold=True)]
    if mem.get("ans") == "yes":
        def reset():
            _call(ctrl, "removed_answer", True)

        def back():
            mem.pop("ans", None)
            refresh()
        items += lines(ui, RESET_ASK)
        items.append(ui.row([ui.button(tr(RESET), reset, danger=True), ui.button(tr(BACK), back), ui.stretch()]))
        items.append(ui.label(tr(COPY_STAYS), color="gray"))
    elif mem.get("ans") == "no" or status(ctrl).get("signin_offer"):
        items.append(ui.label(tr(SIGN_IN_AGAIN)))
        items += signin_items(ui, ctrl, mem.setdefault("signin", {}), refresh)

        def back():
            mem.pop("ans", None)
            status(ctrl).pop("signin_offer", None)
            refresh()
        items.append(ui.row([ui.button(tr(BACK), back), ui.stretch()]))
    else:
        def ans(v):
            mem["ans"] = v
            if v == "no":   # performance: drops the code here, offers the sign-in (signin_offer)
                _call(ctrl, "removed_answer", False)
            refresh()
        items.append(ui.label(tr(REMOVED_ASK)))
        items.append(ui.row([ui.button(tr(REMOVED_YES), lambda: ans("yes"), h=40),
                             ui.button(tr(REMOVED_NO), lambda: ans("no"), h=40), ui.stretch()]))
    return [ui.col(items, spacing=14, maxw=560)]


def _gone_head(ctrl):
    by = str(status(ctrl).get("account_by") or "")   # "" until the server names the device (Gordon)
    return acc(GONE, name=html.escape(by)) if by else acc(GONE_ANY)


def gone_items(ui, ctrl, mem, refresh):
    """The account was deleted on another device (Oliver 10.12., .143): no question – this device empties itself at
    once (account_ctl.gone_empty, the app restarts). Shown only meanwhile, or when the 30-day copy couldn't be made
    (nothing deleted then): the reason and [Try again]."""
    items = [ui.space(40), ui.label(_gone_head(ctrl), px=22, bold=True, rich=True)]
    if status(ctrl).get("wipe") == "failed":
        from net.sync_ctl import WIPE_FAILED
        later = ([ui.button(tr(LATER), lambda: _call(ctrl, "gone_later"), h=40)]
                 if status(ctrl).get("account") == "deleted_elsewhere" else [])
        items += [ui.label(tr(WIPE_FAILED)),
                  ui.row([ui.button(tr(TRY_AGAIN), lambda: _call(ctrl, "emptied_answer", True), primary=True, h=40)]
                         + later + [ui.stretch()])]
    return [ui.col(items, spacing=14, maxw=560)]


def gone_done_items(ui, ctrl, mem, refresh):
    """After emptying itself (the app restarted): what happened, the copy's way back right here, [OK]."""
    from ui import backupui
    items = [ui.space(40), ui.label(_gone_head(ctrl), px=22, bold=True, rich=True)] + lines(ui, GONE_DONE)
    items += backupui.removed_items(ui, ctrl, mem.setdefault("copy", {}), refresh)
    items.append(ui.row([ui.button(tr(OK), lambda: _call(ctrl, "gone_seen"), primary=True, h=40), ui.stretch()]))
    return [ui.col(items, spacing=14, maxw=560)]


# every new user text, for legal (the list goes out with the pictures)
TEXTS = [TITLE, SUB, *INTRO, CREATE, YOUR_CODE, COPY, COPIED, SHOW, HIDE, *RED, NOTED, QUIET,
         NEW_CODE, NEW_LINE, NEW_DONE, *OWN_DROPPED, OWN_VIEW, STORE, *STORE_LINE, STORE_BTN, STORE_FORGOT, *RENEWED, *NO_CODE, NO_CODE_BTN, WORD, KEY, DEVICES, ME, SYNCS, ONLY_ME, *RM_ASK, RM_YES, CANCEL, LEAVE_LAST, RM_BUSY, RM_DONE,
         DELETE, *DEL_ASK, DEL_YES, DEL_DONE, NO_NET, REMOVED, REMOVED_ASK, REMOVED_YES, REMOVED_NO, *RESET_ASK, RESET, BACK,
         SIGN_IN_AGAIN, GONE, GONE_ANY, *GONE_DONE, TRY_AGAIN, LATER, COPY_STAYS, OK, SIGN_IN, CODE_FIELD, SIGNIN_WRONG,
         SIGNIN_BUSY, "Creating your {acc} …", "Remove {name}", OWN_DATE, "Other ways",
         "First time with Bent°Corner", "I have an account", MOVING, *MOVING_LINES,
         KEY_ONCE_HOUR, CREATE_WAIT, KEY_WAIT, KEY_DUE, RM_KEY_NEW, NEW_DEVICE, KEY_RENEWED_BY, KEY_RENEWED_ANY, ADD_LINE, SIGNIN_LINE,
         SWITCH_LINK, SWITCH_ONLY, SWITCH_OTHERS, SWITCH_MERGE, SWITCH_THEIRS, *SWITCH_SMALL, SWITCH_SAME, SWITCH_FAILED,
         SWITCH_BUSY]


# ---------- D: the hints and times (legal D3, c2, e, f – one line + OK, never a dialog) ----------
def hhmm(t):
    """Unix seconds -> local „hh:mm“ (the UI formats, performance hands over seconds)."""
    import time
    try:
        return time.strftime("%H:%M", time.localtime(float(t)))
    except (TypeError, ValueError, OverflowError, OSError):
        return ""


def future(t):
    import time
    try:
        return float(t or 0) > time.time()
    except (TypeError, ValueError):
        return False


def _renewed_by(ctrl):
    """V2: the name of the device that made the new key ("" = unknown), or None."""
    by = status(ctrl).get("key_renewed_by")
    return None if by is None or by is False else str(by)


def notices_due(ctrl):
    """V1/V2 still waiting for their „OK“ – the dot on „Account and devices“."""
    return bool(status(ctrl).get("new_devices")) or _renewed_by(ctrl) is not None


def notice_items(ui, ctrl, refresh):
    """V1 „New device: <names>“ and V2 „New account key from <name> …“: one line + [OK] each, until OK."""
    ss = status(ctrl)
    out = []
    names = [str(n) for n in ss.get("new_devices") or []]
    if names:
        def seen():
            for n in names:   # performance: one call per name
                _call(ctrl, "new_device_seen", n)
            ss["new_devices"] = []
            refresh()
        bold = ", ".join(f"<b>{html.escape(n)}</b>" for n in names)
        out.append(ui.row([ui.col([ui.label(tr(NEW_DEVICE).format(name=bold), rich=True)], w=5), ui.button(tr(OK), seen), ui.stretch()]))
    by = _renewed_by(ctrl)
    if by is not None:
        def got():
            _call(ctrl, "key_renewed_seen")
            ss.pop("key_renewed_by", None)
            refresh()
        text = tr(KEY_RENEWED_BY).format(name=f"<b>{html.escape(by)}</b>") if by else tr(KEY_RENEWED_ANY)
        out.append(ui.row([ui.col([ui.label(text, rich=True)], w=5), ui.button(tr(OK), got), ui.stretch()]))
    return out


def key_items(ui, ctrl, mem, refresh, renew):
    """[New account key] with its lines: once per hour (D3), „possible again from hh:mm“, after a removal the new key
    coming at hh:mm (c2) or made already."""
    ss = status(ctrl)
    wait = ss.get("code_wait_until")
    due = ss.get("key_due")
    out = []
    if mem.get("removed"):
        out.append(ui.label(tr(RM_DONE).format(name=html.escape(mem["removed"])), rich=True, bold=True))
        if not due and ss.get("remove") == "ok":   # performance: key_due 0 = nothing open (while it runs: due ≤ now)
            out.append(ui.label(tr(RM_KEY_NEW)))
    if future(due):
        out.append(ui.label(tr(KEY_DUE).format(time=hhmm(due)), bold=True))
    blocked = future(wait)
    out.append(ui.row([ui.button(tr(NEW_CODE), renew, blink=bool(mem.get("blink")), enabled=not blocked),
                       ui.stretch()]))
    out.append(ui.note(tr(KEY_WAIT).format(time=hhmm(wait)) if blocked else tr(NEW_LINE) + " " + tr(KEY_ONCE_HOUR)))
    return out
