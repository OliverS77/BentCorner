"""First-run setup, part 2 – in the program window, while the card database is already loading in the background.

Part 1 (language, storage location, games) runs before the program in the small window (setupui.py, FirstRun.qml) and
sets settings["onboarding"] = "profile". Leaner setup 0.9.8 (Oliver/Gordon/lead 13.11.): one sentence per step, the
rest behind „▸ More“. It continues here, step by step on ONE page:

    profile     The name friends see (the card back behind „▸ Card back“)
    friends     Bent°Corner Orbit: Core · Near Orbit · Full Orbit (slider; Full = the exchange, with terms of use) –
                a consent; the online backup goes on as chosen – the code is a notice later (Fassung A, 30.11.)
    finish      Still loading (progress + time left) or "All set" – plus the game (ui/scalper.py)

Out of the setup since 0.9.8 (lead 13.11.): the anonymous numbers (off until switched on under Settings → Friends &
privacy), keeping running in the background / start with Windows (Settings → General), updates (Settings → Updates,
defaults as before), the backup line and the Fortune Card.

While something loads, a small line at the top right says so, with „Play“: the game (ui/scalper.py) takes the page area
(„Back to setup“ above it), the step stays.

The step is stored in the settings – anyone who closes the program in between lands there again on the next start.
"""
import time

from PySide6 import QtCore, QtGui

from system import contacts
from system.i18n import tr
from ui import textsafe

STEPS = ("have", "restore", "profile", "friends", "code", "finish")   # code: Koppeln neu (Oliver 08.12.); join gone (D)
# „I already have Bent°Corner“ (Oliver 16.11.2026 via Gordon): have → sign in with the key or load a backup → finish.
BACK = {"restore": "have", "friends": "profile"}
# legal 16.11. (web and PC): above the code, visible – the Full Orbit consent comes with it (same line as the Orbit step)
LINK_LINE = "Linking switches this device to Full Orbit – this includes syncing your devices and the online backup."
# Fassung A (Oliver 30.11.2026): „I already have Bent°Corner“ is one page – the code field, the rest folded below
HAVE_CODE = "Code from your other device:"   # the same words as in „Add a device“
NO_OTHER = "No other device to hand?"
TICK_FIRST = "First switch on the switches above."   # legal 04.12.2026 (two switches since Orbit-Wahl B; web the same)


def already_joined(settings):
    """Full Orbit is on and this device has the age answer (Oliver 10.12., legal: then neither the 13+ switch nor a
    second „Understood“ – e.g. the setup's „Sign in“ / online-backup pages after the Orbit step, Settings › Account)."""
    from system import orbit
    return orbit.level(settings) == "full" and orbit.age_ok(settings)


def join_switches(ui, settings, st, on_ready, flash=()):
    """The way into Full Orbit where linking or loading the online backup switches it on (lead 04.12.2026, legal
    04.12.: the same as Orbit-Wahl B and the web's joinHtml): the 13+ block (terms, switch, note) – only if this device
    had no age answer when the page opened – and the „Understood“ block under legal's sentence. Neither is ever on
    beforehand; the age answer is stored as soon as its switch goes on, „Understood“ never. on_ready(True) once both
    are on (only then the code field / code may reach the server), on_ready(False) when one goes off again.
    st: this visit's state (with_age, age_tick, understood)."""
    from system import orbit
    terms = tr(orbit.TERMS_LINE).replace("{url}", contacts.SITE + "/nutzung.html")
    with_age = st.setdefault("with_age", not orbit.age_ok(settings))

    def ready():
        return bool(st.get("understood")) and (bool(st.get("age_tick")) if with_age else orbit.age_ok(settings))

    def age(on):
        st["age_tick"] = bool(on)
        if on:
            orbit.confirm_age(settings)
        on_ready(ready())

    def understood(on):
        st["understood"] = bool(on)
        on_ready(ready())
    out = []
    if with_age:
        out.append(ui.consent(tr(orbit.AGE), bool(st.get("age_tick")), age, head=terms, note=tr(orbit.AGE_NOTE),
                              flash="age" in flash))
    out.append(ui.consent(tr(orbit.OK_KEY), bool(st.get("understood")), understood, lead=tr(orbit.SEE),
                          head="" if with_age else terms, flash="ok" in flash))
    return out
# legal 16.11. late: the same place for loading the online backup (sync_backup stays on afterwards: _rescue_done)
RESTORE_LINE = ("Loading the online backup switches this device to Full Orbit – from then on it syncs with your other "
                "devices and backs up online.")
# The numbers count from the end: „Step n of m“ with m = settings["setup_steps"] (5; 4 without the storage step; 3 for the installer's copy)
FROM_END = {"have": 0, "restore": 0, "profile": 1, "friends": 0}
OLD = ("stats", "background", "wait", "done")   # older setups closed in between: they land on the finish page
GONE = {"join": "have"}   # D (09.12.): the pairing step is gone – a setup closed there starts at „have“ again
LOADING = ("carddb", "pack")   # jobs the setup waits for: card database (Scryfall) and data packs
# Card database (Magic): share of each section in the total duration – for bar and time left
PHASES = (("Scryfall fragen", 0.02), ("Kartendaten: herunterladen", 0.45), ("Kartendaten: einlesen", 0.35),
          ("Sprachen", 0.08), ("Suchindex", 0.10))


def active(settings):
    return settings.get("onboarding") in STEPS + OLD + tuple(GONE)


def fraction(text):
    """Progress (0 … 1) from the card database's text and numbers."""
    if not text:
        return 0.0
    t, done, total = text
    before = 0.0
    for key, w in PHASES:
        if key in t:
            return before + (w * min(1.0, done / total) if total else 0.0)
        before += w
    return 0.0


class Onboarding:
    def __init__(self, ctrl):
        self.ctrl, self.s = ctrl, ctrl.settings
        from system import userprofile
        prof = userprofile.get(self.s) or {}
        start = self._start_back(prof)
        self.st = {"name": prof.get("name") or "", "back": start, "back_start": start,
                   "more": False, "backs": False, "play": False}
        self.dlg = None
        self.t0, self.f0, self.job = None, 0.0, None
        self.had_download, self.sig = False, None
        self.timer = QtCore.QTimer(ctrl, interval=1500, timeout=self._tick)
        bridge = getattr(ctrl, "bridge", None)   # the rescue code's upload reports through the sync row's signal
        if bridge is not None and hasattr(bridge, "sync_state"):   # rescue code upload, linking, online restore
            bridge.sync_state.connect(lambda: self.dlg.refresh() if self.dlg is not None
                                      and self.step in ("restore", "have", "code") else None)

    # ---------- Flow ----------
    @property
    def step(self):
        s = self.s.get("onboarding") or "finish"
        return "finish" if s in OLD else GONE.get(s, s)

    def go(self, step):
        self.st["more"] = False
        # Orbit-Wahl B (legal 30.11.): this visit's switches on the way up – „Understood“ is never kept, every visit of
        # a step starts them off again (web setup.js: show())
        self.st["age_tick"] = self.st["understood"] = False
        self.st.pop("with_age", None)
        if self.st.get("full_ok"):   # the link pages' switches start off on every visit – so does what they switched
            self._full_off()
        self.s["onboarding"] = step
        self.ctrl.settings_changed()
        if self.dlg is not None:
            self.dlg.refresh()

    def back(self):
        step = self.step
        if step == "restore":   # leaving without linking/restoring: the Orbit level of before (legal)
            self._full_off()
        if step in BACK:
            self.go(BACK[step])

    def finish(self):
        self.timer.stop()
        self.s.pop("onboarding", None)
        self.s.pop("setup_backup_later", None)   # (only the setup's own state – the lamp decides by itself)
        self.s["profile_asked"] = True
        from net import anonstats
        if not anonstats.asked(self.s):   # not asked in the setup any more (lead 13.11.): off, never a later question
            self.s["stats_share"] = False
        self.ctrl.settings_changed()
        if self.dlg is not None:
            self.dlg.close(True)
        self.ctrl.recognizer.status = tr("All set – hold a card up to the camera.")
        shell = getattr(self.ctrl, "shell", None)
        if shell is not None and hasattr(shell, "refresh_notice"):   # the code tip (Fassung A) – once
            QtCore.QTimer.singleShot(4000, shell.refresh_notice)
        if self.s.pop("setup_then", None) == "backup":   # "Set up ›" at the backup note: there, its first block pulses
            self.ctrl.stream.show_page("settings", tab="backup")
        else:
            self.ctrl.stream.show_page("library")   # after setup: into the (still empty) library

    def show(self):
        from ui import qdialogs
        self.dlg = qdialogs.show(tr("Setup"), self.build, wait=False, wide=900, on_back=self.back)
        self.timer.start()

    # ---------- Background downloads (card database, data packs) ----------
    def _jobs(self):
        c = self.ctrl
        return [j for j in ([c.current] if c.current else []) + list(c.jobs) if j.get("kind") in LOADING]

    def _loading(self):
        busy = bool(self._jobs())
        self.had_download = self.had_download or busy
        return busy

    def _tick(self):
        """Update the display – only if something really changed (otherwise the rebuild disturbed painting)."""
        f, left = self._progress()
        sig = (self.step, self._loading(), int(f * 100), left, bool(getattr(self.ctrl, "setup_error", "")))
        if sig != self.sig and self.dlg is not None:
            self.sig = sig
            self.dlg.refresh()

    def _progress(self):
        """-> (fraction 0 … 1, time-left text) of the running download."""
        cur = self.ctrl.current or {}
        p = getattr(self.ctrl, "setup_progress", None)
        if cur.get("kind") == "pack":
            f = (p[1] / p[2]) if p and p[2] else 0.0
        else:
            f = fraction(p)
        if cur is not self.job:   # different job: measure the time left anew
            self.job, self.t0, self.f0 = cur, None, 0.0
        now = time.time()
        if self.t0 is None and f > 0:
            self.t0, self.f0 = now, f
        left = ""
        if self.t0 is not None and f - self.f0 > 0.02:
            secs = (now - self.t0) * (1 - f) / (f - self.f0)
            left = tr(f"about {max(1, round(secs / 60))} min left") if secs >= 60 else tr("almost done")
        return f, left

    def _what(self):
        """What is loading right now, in words."""
        cur = self.ctrl.current or {}
        if cur.get("kind") == "pack":
            return cur.get("name") or tr("Data pack")
        return tr("Card data")

    def _indicator(self, ui):
        """Small line at the top right of every page: is something loading in the background?"""
        if getattr(self.ctrl, "setup_error", ""):
            return ui.label("⚠ " + tr("Download interrupted – continue on the last page"), color="gray", fixed=True)
        if self._loading():
            f, _left = self._progress()
            return ui.label("⟳ " + tr("In the background:") + f" {self._what()} · {int(f * 100)} %", color="gray", fixed=True)
        if self.had_download:
            return ui.label("✓ " + tr("Everything downloaded"), color="gray", fixed=True)
        return None

    def _play(self, on):
        self.st["play"] = bool(on)
        if self.dlg is not None:
            self.dlg.refresh()

    # ---------- Pages ----------
    def build(self, ui, d):
        step = self.step
        total = int(self.s.get("setup_steps") or 5)
        head = [ui.label(tr(f"Step {total - FROM_END[step]} of {total}"), color="gray", fixed=True)
                if step in FROM_END else None, ui.stretch(), self._indicator(ui)]
        playing = self.st["play"] and step != "finish"   # the finish page has the game anyway
        if step != "finish" and not playing and self._loading():
            head.append(ui.button(tr("Play"), lambda: self._play(True)))   # no play triangle: not in the symbol font
        if playing:
            body = [ui.row([ui.button(tr("Back to setup"), lambda: self._play(False), primary=True), ui.stretch()]),
                    self._game(ui, 290, on_go=lambda: self._play(False))]   # „let's go“: back to the step
        else:
            body = getattr(self, "_" + step)(ui)
        return ui.col([ui.row([h for h in head if h is not None])] + body, spacing=12)

    def _game(self, ui, fit, on_go=None):
        """The game sized so the page never scrolls (lead 13.11.: 1280x720 the smallest target) – fit = the px
        the rest of the page and the window need around it (MirrorNode cGame). done/on_go (scanner 13.11.): when the
        download finishes WHILE playing, the game shows its own strip „Done – keep playing or let's go“ – the pages
        keep their structure for that (only values change), so the game is never started anew."""
        from ui import scalper
        # on the profile step the ship is the back picked there (a new user: Sternennacht before the profile exists)
        node = scalper.node(ui, self.s, self.ctrl.settings_changed, done=not self._loading(), on_go=on_go,
                            back=self.st["back"] if self.step == "profile" else None)
        node["fit"] = fit
        return node

    def _more(self, ui, items):
        """„▸ More“: the rest of a step folded away (one sentence per step, lead 13.11.)."""
        out = [self._fold(ui, "more", tr("More"))]
        return out + (items if self.st["more"] else [])

    def _fold(self, ui, key, text):
        """„text ▾“ / „text ▴“ – small, on the left (not a full-width button); one arrow everywhere (lead 05.12.)."""
        from ui import moretext
        return ui.row([ui.button(text + " " + moretext.arrow(self.st[key]),
                                 lambda: (self.st.update({key: not self.st[key]}), self.dlg.refresh())), ui.stretch()])

    def _with_rescue(self):
        """The online backup is chosen in this setup: the sync built in, Full Orbit (picked or on) and the switch on."""
        from system import orbit
        from ui import backupui
        if not backupui.built():
            return False
        lv = self.st.get("orbit") or orbit.level(self.s)
        return lv == "full" and self.st.get("backup", True) is not False

    def _start_back(self, prof):
        """The card back the profile step starts with: Sternennacht on a real first install (Oliver 04.12.2026) –
        nobody chose yet (no profile, or only the placeholder ensure() stores: the Magic copy) and the name was never
        asked. Anyone who chose or was asked before keeps their back."""
        from system import userprofile
        back = prof.get("back")
        if self.s.get("profile_asked") or (back and userprofile.normalize(back) != userprofile.normalize(
                userprofile.DEFAULT_BACK)):
            return back or userprofile.DEFAULT_BACK
        return userprofile.NEW_USER_BACK

    def _nav(self, ui, *buttons, back=True):
        row = [ui.button(tr("Back"), self.back)] if back else []
        return ui.row(row + [ui.stretch()] + list(buttons))

    def _profile(self, ui):
        from system import userprofile

        def next_(skip=False):
            # left as preselected on a first install = nobody picked it: marked, gives way to an account's back later
            auto = self.st.get("back_start") is userprofile.NEW_USER_BACK and self.st["back"] == userprofile.NEW_USER_BACK
            userprofile.ensure(self.s, "" if skip else self.st["name"], self.st["back"], auto=auto)
            self.s["profile_asked"] = True
            self.go("friends")
        name = ui.edit(self.st["name"], lambda t: (self.st.update(name=t[:40]), next_()), key="name",
                       live=lambda t: self.st.update(name=t[:40]), placeholder=tr("Your name or nickname"))
        name["focus"] = True
        items = [ui.label(tr("What name should your friends see?"), px=22, bold=True), name,
                 self._fold(ui, "backs", tr("Card back"))]
        if self.st["backs"]:
            items.append(ui.pixel(self.st["back"], lambda b: self.st.update(back=b)))
        return items + [self._nav(ui, ui.button(tr("Later"), lambda: next_(skip=True)),
                                  ui.button(tr("Next"), next_, primary=True), back=False)]

    def _friends(self, ui):
        """Bent°Corner Orbit (Oliver, 2026-10-29) – replaces "Trade with friends? yes/no": one slider, three levels,
        each says exactly what leaves the device. Preselected: Near Orbit (prices on start were the default before) –
        Full Orbit is never preselected (privacy policy §5: off until you turn it on)."""
        from system import orbit

        def web(page):
            QtGui.QDesktopServices.openUrl(QtCore.QUrl(contacts.SITE + "/" + page))

        lv = self.st.setdefault("orbit", orbit.level(self.s))   # the slider only moves – the level applies with "Next"

        def light(*which):   # the waiting block(s) light up for a moment (only the frame – nothing moves)
            self.st["flash"] = set(which)
            self.dlg.refresh()
            QtCore.QTimer.singleShot(1200, lambda: (self.st.update(flash=set()), self.dlg is not None and self.dlg.refresh()))

        def pick(i):
            was = self.st["orbit"]
            self.st["orbit"] = orbit.LEVELS[i]
            if self.st["orbit"] != "full":   # leaving the Full choice: the switches start off again (legal 30.11.)
                self.st["age_tick"] = self.st["understood"] = False
            if self.st["orbit"] == "full" and was != "full" and orbit.level(self.s) != "full":
                return light("age", "ok")    # both blocks appear lit (web: „first“)
            self.dlg.refresh()

        # Orbit-Wahl B (Oliver 30.11., legal 30.11.; PC = web setup.js): the way UP to Full Orbit waits for both
        # switches – 13+ (unless answered on this device) and „Understood“; "Next" does the switching
        joining = lv == "full" and orbit.level(self.s) != "full"

        def ready():
            return orbit.age_ok(self.s) and self.st.get("understood")
        # already in Full Orbit without the age answer (back here, legal 03.11.): the age line alone, as before
        old_age = lv == "full" and not joining and not orbit.age_ok(self.s)
        blocked = (joining and not ready()) or old_age

        def next_():   # Full Orbit only with both switches on (legal 03.11. / 30.11.) – Next stays, the missing ones light up
            if self.st["orbit"] == "full" and orbit.level(self.s) != "full" and not ready():
                return light(*([] if orbit.age_ok(self.s) else ["age"]) + ([] if self.st.get("understood") else ["ok"]))
            if self.st["orbit"] == "full" and not orbit.age_ok(self.s):
                return light("age")
            want = self.st["orbit"]
            orbit.set_level(self.ctrl, want)
            from ui import backupui
            on = want == "full" and self.st.get("backup", True) and backupui.available(self.ctrl) \
                and self.s.get("sync_backup") is not True
            # Koppeln neu (Oliver 08.12.): Full Orbit = an account – made here, its code page with the red hint next
            if on and hasattr(self.ctrl, "account_create"):
                self.ctrl.account_create()
                return self.go("code")
            if on and hasattr(self.ctrl, "sync_backup_set"):   # a build without the new coupling: as before
                self.ctrl.sync_backup_set(True)
            self.go("finish")

        def confirm(on):   # the age answer is stored as soon as its switch goes on (it stays on this device – web the same)
            self.st["age_tick"] = bool(on)
            if on:
                orbit.confirm_age(self.s)
                self.ctrl.settings_changed()
                if not self.st.get("understood"):
                    return light("ok")
            self.dlg.refresh()

        def understood(on):
            self.st["understood"] = bool(on)
            if on and not orbit.age_ok(self.s):
                return light("age")
            self.dlg.refresh()
        # one sentence (lead 13.11.; the consent texts go via Gordon to legal) – the rest behind „▸ More“
        items = [ui.label(tr("How far should your data travel?"), px=22, bold=True),
                 ui.space(6),
                 ui.orbit(orbit.LEVELS.index(lv), pick,   # back here after Full Orbit was set: what leaving does
                          # legal 08.12. (A3): with an account (e.g. after „I have an account“) the backup lines too,
                          # the same as Settings › Orbit; without one only orbit.LEAVE
                          leave=(self._leave_note() if orbit.level(self.s) == "full" else ""),
                          # „Daten online sichern, verschlüsselt“ right under the columns (lead 06.11.)
                          sync=__import__("ui.backupui", fromlist=["x"]).setup_sync(self.st, lv, self.dlg.refresh))]
        # the terms (legal 04.11., § 305 (2) BGB): whenever "Next" would turn Full Orbit on – also with the age
        # confirmed earlier (then without the age line); right above the age line when that is asked
        terms = tr(orbit.TERMS_LINE).replace("{url}", contacts.SITE + "/nutzung.html")
        flash = self.st.get("flash") or set()
        if joining:   # the 13+ block (answer missing or turned on this visit) and the „Understood“ block – no grey line
            with_age = not orbit.age_ok(self.s) or self.st.get("age_tick")
            if with_age:   # Oliver/legal 16.11.: one framed line – switch, age, terms, note
                items += [ui.space(4), ui.consent(tr(orbit.AGE), bool(self.st.get("age_tick")), confirm, head=terms,
                                                  note=tr(orbit.AGE_NOTE), flash="age" in flash)]
            items += [ui.space(4), ui.consent(tr(orbit.OK_KEY), bool(self.st.get("understood")), understood,
                                              lead=tr(orbit.SEE), head="" if with_age else terms, flash="ok" in flash)]
        elif old_age:   # the same as the settings and the old users' window (legal 30.11., lead): sentence on top, no terms
            items += [ui.space(4), ui.consent(tr(orbit.AGE), False, confirm, note=tr(orbit.AGE_NOTE),
                                              flash="age" in flash, lead=tr(orbit.SEE))]
        elif lv == "full" and orbit.level(self.s) != "full":
            items.append(ui.note(terms))
        items += [ui.space(6)] + self._more(ui, [
            ui.label(tr("Orbit is everything around your collection: prices, marketplaces, friends and trading. The rings show how far your data travels.")),
            ui.row([ui.button(tr("Read privacy policy") + textsafe.WEB_ARROW, lambda: web("datenschutz.html")),
                    ui.button(tr("Terms of use") + textsafe.WEB_ARROW, lambda: web("nutzung.html")), ui.stretch()])])
        items.append(self._nav(ui, ui.button(tr("Next"), next_, primary=not blocked, dim=blocked)))
        return items

    def _leave_note(self):
        from system import orbit
        from ui import accountui, qsetpages
        return qsetpages.leave_note(self.ctrl) if accountui.state(self.ctrl) == "on" else tr(orbit.LEAVE)

    # ---------- „I already have Bent°Corner“ ----------
    def _have(self, ui):
        """Fassung A (Oliver 30.11.2026 via Gordon/lead, „sehr gut“): ONE page – legal's line and the Full Orbit line,
        the code field (dimmed until ticked; at 10 letters and digits it goes off by itself), below it folded „No
        other device to hand?“ with the code (online) and the backup file. „I'm new after all“ stays.
        Without the sync built in: only the backup file, as before."""
        from ui import backupui
        if self._arrived():
            QtCore.QTimer.singleShot(0, lambda: self.go("finish"))

        def new_after_all():
            self._full_off()
            self.s["setup_steps"] = int(self.s.get("setup_steps") or 5) + 1   # name + Orbit instead of this one step
            self.go("profile")
        again = ui.row([ui.button(tr("I'm new after all"), new_after_all), ui.stretch()])
        if not backupui.built():
            return [ui.label(tr("Load a backup"), px=22, bold=True)] + self._file_items(ui) + [ui.space(10), again]
        self.st.setdefault("other", False)
        # Koppeln neu (Oliver 08.12.): „I have an account“ = sign in with the code. The 10-minute device code and the
        # backup file stay folded below (until Oliver's word on the second way).
        from ui import accountui
        if accountui.status(self.ctrl).get("signin") == "ok":
            QtCore.QTimer.singleShot(0, lambda: self.go("finish"))
        items = [ui.label(tr("Sign in"), px=22, bold=True), ui.label(tr(LINK_LINE)), *self._consent(ui)]
        items += accountui.signin_items(ui, self.ctrl, self.st.setdefault("signin", {}), lambda: self.dlg.refresh(),
                                        enabled=bool(self.st.get("full_ok")))
        if not self.st.get("full_ok"):
            items.append(ui.note(tr(TICK_FIRST)))
        def flip():
            self.st["other"] = not self.st["other"]
            self.dlg.refresh()
        from ui import moretext
        items += [ui.space(6), ui.row([ui.tag(tr("Other ways") + " " + moretext.arrow(self.st["other"]), flip, plain=True),
                                       ui.stretch()])]
        if self.st["other"]:   # D (Oliver 09.12.): no pairing code any more – only the backup file
            items += [ui.label(f"<b>{tr('From a file')}</b>", rich=True)] + self._file_items(ui)
        return items + [ui.space(10), again]

    def _code(self, ui):
        """The account's code right after the Orbit step (Oliver 08.12.: the red hint in the first start too) – the
        same block as in Settings › Account. Not reachable: a quiet line and „Later“ (Settings › Account offers it)."""
        from ui import accountui
        ss = accountui.status(self.ctrl)
        mem = self.st.setdefault("code_page", {})
        later = ui.row([ui.button(tr("Later"), lambda: self.go("finish")), ui.stretch()])
        if ss.get("create") == "ok" or accountui.code_of(self.ctrl):
            def done():
                ss.pop("create", None)
                self.go("finish")
            return [ui.label(accountui.tr(accountui.YOUR_CODE), px=22, bold=True)] + accountui.setup_items(
                ui, self.ctrl, mem, lambda: self.dlg.refresh(), done)
        if ss.get("create") == "error":
            def again():
                self.ctrl.account_create()
                self.dlg.refresh()
            return [ui.label(accountui.why_text(self.ctrl), color="gray"),
                    ui.row([ui.button(tr("Try again"), again, primary=True), ui.button(tr("Later"), lambda: self.go("finish")),
                            ui.stretch()])]
        return [ui.note(accountui.acc("Creating your {acc} …")), later]

    def _full_on(self, on):
        """Both switches on the link/online-restore pages (legal 16.11. / 04.12.: the same as the Orbit step, never
        silent): on = Full Orbit now – the level of before is kept to go back to; off = back."""
        from system import orbit
        if on == bool(self.st.get("full_ok")):
            self.dlg.refresh()
            return
        if on:
            self.st.setdefault("full_prev", orbit.level(self.s))
            orbit.set_level(self.ctrl, "full")
            self.st["full_ok"] = True
        else:
            self._full_off()
        self.dlg.refresh()

    def _full_off(self):
        """Back without linking/restoring: the level of before stays (legal 16.11.: cancel = the old level)."""
        from system import orbit
        prev = self.st.pop("full_prev", None)
        if prev and prev != "full" and orbit.level(self.s) == "full" and not self._arrived():
            orbit.set_level(self.ctrl, prev)
        self.st["full_ok"] = False

    def _arrived(self):
        """Linked or restored: the sync took over this device."""
        st = getattr(self.ctrl, "sync_status", None) or {}
        if st.get("rescue") == "ok":
            return True
        from ui import joinui
        return st.get("join") == "ok" and joinui.really_coupled(self.ctrl)

    def _consent(self, ui):
        if already_joined(self.s):   # Oliver/legal 10.12.: Full Orbit on and the age answered here – nothing asked again
            self.st["full_ok"] = True   # (no full_prev: leaving the page keeps Full Orbit, as it was before)
            return []
        return join_switches(ui, self.s, self.st, self._full_on)

    def _restore(self, ui):
        """Load a backup: from a file (works in every Orbit level) – asked in place, no pop-up; online with the
        code (Full Orbit: the consent line first, as on the link page)."""
        from ui import backupui
        if self._arrived():
            QtCore.QTimer.singleShot(0, lambda: self.go("finish"))
        items = [ui.label(tr("Load a backup"), px=22, bold=True), ui.label(f"<b>{tr('From a file')}</b>", rich=True)]
        items += self._file_items(ui)
        if backupui.built():
            items += [ui.space(8), ui.label(f"<b>{tr('Online backup')}</b>", rich=True), ui.label(tr(RESTORE_LINE)),
                      *self._consent(ui)]
            if self.st.get("full_ok"):
                items.append(backupui.restore_items(ui, self.ctrl, self.st.setdefault("restore", {}), self.dlg.refresh))
        return items + [self._nav(ui)]

    def _file_items(self, ui):
        """A backup file (ZIP of the automatic backup, or a folder): pick it, see what is in it, [Restore] – the same
        logic as Settings → Backup (datastore.restore_backup: the current state is saved first), then a restart."""
        import pathlib
        from system import datastore
        from ui import qdialogs

        def pick(kind):
            def f():
                path = (qdialogs.open_file(tr("Choose backup (ZIP file)"), "", "*.zip") if kind == "zip"
                        else qdialogs.get_dir(tr("Choose backup"), ""))
                if not path:
                    return
                info = datastore.backup_info(pathlib.Path(path))
                if info is None:
                    datastore.drop_unpacked()
                    self.st["file_err"] = tr("This is not a Bent°Corner backup (the my-data folder is missing).")
                    self.st.pop("file", None)
                else:
                    self.st["file"], self.st["file_err"] = (str(path), info), ""
                self.dlg.refresh()
            return f

        def cancel():
            datastore.drop_unpacked()
            self.st.pop("file", None)
            self.dlg.refresh()

        def restore():
            path, _info = self.st.pop("file")
            try:
                ok = datastore.restore_backup(pathlib.Path(path))
            except datastore.RestoreError:
                self.st["file_err"] = tr("Your current state couldn't be saved first – nothing was restored.")
                ok = False
            except (OSError, ValueError):
                self.st["file_err"] = tr("The backup couldn't be restored – your previous state is back.")
                ok = False
            if ok:
                self.ctrl.restart_after_restore()
            else:
                self.dlg.refresh()
        chosen = self.st.get("file")
        if chosen:
            info = chosen[1]
            out = [ui.label(tr(f"Restore the backup with {info['cards']} cards and {info['sessions']} logs?\n\nYour current state is saved automatically first (data/backups/auto). Bent°Corner restarts afterwards.")),
                   ui.row([ui.button(tr("Restore backup"), restore, primary=True), ui.button(tr("Cancel"), cancel),
                           ui.stretch()])]
        else:
            out = [ui.row([ui.button(tr("ZIP file (automatic backup)"), pick("zip")), ui.button(tr("Folder"), pick("dir")),
                           ui.stretch()])]
        if self.st.get("file_err"):
            out.append(ui.label(self.st["file_err"]))
        return out

    def _finish(self, ui):
        err = getattr(self.ctrl, "setup_error", "")
        loading = self._loading()
        if err:
            def retry():
                job = getattr(self.ctrl, "setup_error_job", None) or {"kind": "carddb", "code": "db"}
                self.ctrl.setup_error = ""
                self.ctrl.enqueue(job["kind"], job.get("code"), front=True,
                                  **{k: v for k, v in job.items() if k in ("name", "label")})
                self.dlg.refresh()
            info = [ui.label(tr("A download got stuck."), px=22, bold=True),
                    ui.label(err, color="gray"),
                    ui.note(tr("Usually the connection just dropped for a moment. What's already downloaded is kept.")),
                    ui.row([ui.button(tr("Try again"), retry, primary=True), ui.stretch()])]
        else:
            # loading and ready: the SAME structure (scanner 13.11.: a new structure restarts the game) – only texts
            # and „hidden“ change; the game gets done=True as a value and shows its strip if it is being played
            f, left = self._progress() if loading else (1.0, "")
            bar = ui.progress(int(f * 1000), 0, 1000, f"{self._what()} · " + (left or f"{int(f * 100)} %"))
            fold = self._fold(ui, "more", tr("More"))
            note = ui.note(tr("If you close Bent°Corner anyway, the download picks up where it left off next time."))
            go = ui.row([ui.button(tr("Let's go"), self.finish, primary=True), ui.stretch()])
            bar["hidden"] = fold["hidden"] = not loading
            note["hidden"] = not loading or not self.st["more"]
            go["hidden"] = loading
            info = [ui.label(tr("Almost done – the data is still loading.") if loading
                             else tr("All set – hold a card up to the camera."), px=22, bold=True), bar, fold, note, go]
        # fit constant (330): the field never jumps while playing
        return [ui.col(info, spacing=10), self._game(ui, 330, on_go=self.finish)]


def start(ctrl):
    ob = Onboarding(ctrl)
    ctrl.onboarding = ob
    ob.show()
    return ob
