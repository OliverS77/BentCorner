"""Orbit-Wahl B am PC (Oliver 30.11.2026 über Gordon, legal 30.11.; PC = web: web/scan/pages/orbitslider.js joinHtml,
profile.js, setup.js, test/orbitjoin.test.js – docs/entscheidungen/orbit-wahl-pc.md): the way up to Full Orbit waits for
two switches – 13+ (unless answered on this device) and „Understood“ under legal's sentence. Both never on beforehand,
„Understood“ never stored; the age answer is stored as soon as its switch goes on. Settings: the last switch switches
(grey line says so); setup: „Next“ does it, no line.

    python -m unittest tests/test_orbit_wahl.py
"""
import types
import unittest
from unittest import mock

from locales import de
from system import orbit
from tests.test_setup_entry import Ui as _Ui, _levels, _ob, texts, walk
from ui import onboarding


class Ui(_Ui):
    """test_setup_entry's ui – plus the slider's callback (ui.orbit(index, pick, ...))."""
    def __getattr__(self, name):
        make = super().__getattr__(name)

        def node(*a, **k):
            n = make(*a, **k)
            if name == "orbit":
                n["fn"] = next((x for x in a if callable(x)), None)
            return n
        return node

SEE_DE = "Freunde sehen deinen Namen, deine Kartenrückseite und die Namen deiner Listen, Binder und Decks – und können sie uns melden."


def consents(items):
    return [n for n in walk(items) if n["t"] == "consent"]


def kinds(items):
    """[(which, checked, flash)] – „age“ = the 13+ block, „ok“ = the „Understood“ block."""
    return [("age" if orbit.AGE in n["texts"] else "ok", n["checked"], n["kw"].get("flash", False)) for n in consents(items)]


class Texts(unittest.TestCase):
    def test_legal_wording(self):
        self.assertEqual(orbit.SEE, "Friends see your name, your card back and the names of your lists, "
                                    "binders and decks – and can report them to us.")   # with decks (legal 04.12.), short (05.12.)
        self.assertEqual(de.TEXTS[orbit.SEE], SEE_DE)
        self.assertEqual(de.TEXTS[orbit.OK_KEY], "Verstanden")                  # not „Einverstanden“
        self.assertEqual(de.TEXTS[orbit.JOIN_HINT], "Damit schaltest du den Ganzen Orbit ein.")


# ------------------------------------------------------------------------------------------------------------- setup
class Setup(unittest.TestCase):
    def step(self, settings=None):
        ob = _ob(dict(settings or {}), "friends")
        ob.st["orbit"] = "near"
        return ob

    def build(self, ob):
        with mock.patch("ui.backupui.setup_sync", lambda *x: None):
            return ob._friends(Ui())

    def run_(self, ob, fn):
        a, b = _levels(ob)
        with a, b, mock.patch.object(onboarding.QtCore.QTimer, "singleShot"), \
                mock.patch("ui.backupui.setup_sync", lambda *x: None), mock.patch.object(ob, "go"):
            return fn()

    def pick_full(self, ob):
        items = self.build(ob)
        node = [n for n in walk(items) if n["t"] == "orbit"][0]
        node["fn"](2)

    def leave_of(self, account):
        from ui import accountui, qsetpages
        ob = self.step({"orbit": "full", "age_ok": True})
        ob.ctrl.sync_status = {"account": account}
        a, b = _levels(ob)
        with a, b, mock.patch("ui.backupui.built", lambda: True):
            node = [n for n in walk(self.build(ob)) if n["t"] == "orbit"][0]
        return node["kw"]["leave"], [accountui.acc(x) for x in qsetpages.LEAVE_BACKUP]

    def test_leaving_full_with_an_account_names_the_backup(self):
        # legal 08.12. (A3): after „I have an account“ the backup lines come too (Settings › Orbit the same)
        leave, backup = self.leave_of("on")
        self.assertTrue(leave.startswith(orbit.LEAVE))
        for line in backup:
            self.assertIn(line, leave)
        leave, backup = self.leave_of("none")   # without an account: only orbit.LEAVE
        self.assertEqual(leave, orbit.LEAVE)

    def test_two_blocks_off_both_lit_no_grey_line(self):
        ob = self.step()

        def go():
            self.pick_full(ob)
            items = self.build(ob)
            self.assertEqual(kinds(items), [("age", False, True), ("ok", False, True)])   # both appear lit
            self.assertIn(orbit.SEE, [c["kw"].get("lead") for c in consents(items)])
            self.assertNotIn(orbit.JOIN_HINT, [c["kw"].get("note") for c in consents(items)])   # setup: no line
            self.assertEqual(ob.ctrl.levels, [])                                  # picking alone sets nothing
        self.run_(ob, go)

    def test_next_needs_both_and_lights_the_missing(self):
        ob = self.step()

        def go():
            self.pick_full(ob)
            items = self.build(ob)
            age, ok = consents(items)
            age["fn"](True)                                     # 13+ on: stored at once, „Understood“ lights up
            self.assertTrue(orbit.age_ok(ob.s))
            self.assertEqual(ob.st["flash"], {"ok"})
            nxt = [n for n in walk(self.build(ob)) if n["t"] == "button" and "Next" in n["texts"]][0]
            self.assertTrue(nxt["kw"].get("dim"))
            nxt["fn"]()
            self.assertEqual(ob.ctrl.levels, [])                 # still waits
            self.assertEqual(ob.st["flash"], {"ok"})
            ok = consents(self.build(ob))[1]
            ok["fn"](True)
            nxt = [n for n in walk(self.build(ob)) if n["t"] == "button" and "Next" in n["texts"]][0]
            self.assertFalse(nxt["kw"].get("dim"))
            nxt["fn"]()
            self.assertEqual(ob.ctrl.levels, ["full"])           # only „Next“ switches, with both on
        self.run_(ob, go)

    def test_understood_first_lights_the_age(self):
        ob = self.step()

        def go():
            self.pick_full(ob)
            consents(self.build(ob))[1]["fn"](True)
            self.assertEqual(ob.st["flash"], {"age"})
            self.assertFalse(orbit.age_ok(ob.s))
            self.assertEqual(ob.ctrl.levels, [])
        self.run_(ob, go)

    def test_age_answered_only_understood_with_terms(self):
        ob = self.step({"orbit_age": {"ok": True, "t": 1}})

        def go():
            self.pick_full(ob)
            items = self.build(ob)
            self.assertEqual([k[0] for k in kinds(items)], ["ok"])
            self.assertTrue(consents(items)[0]["kw"].get("head"))   # the terms line moved into it
            self.assertNotIn(orbit.AGE_NOTE, texts(items))
        self.run_(ob, go)

    def test_understood_never_kept(self):
        ob = self.step()

        def go():
            self.pick_full(ob)
            consents(self.build(ob))[1]["fn"](True)
            node = [n for n in walk(self.build(ob)) if n["t"] == "orbit"][0]
            node["fn"](1)                                        # leaving the Full choice
            self.assertFalse(ob.st["understood"])
            ob.st["understood"] = True
        self.run_(ob, go)
        onboarding.Onboarding.go(ob, "friends")                  # a new visit of the step
        self.assertFalse(ob.st["understood"])
        self.assertFalse(ob.st["age_tick"])


# ---------------------------------------------------------------------------------------------------------- settings
class FakeCtrl:
    def __init__(self, settings):
        self.settings = settings
        self.levels = []

    def settings_changed(self):
        pass


class Settings(unittest.TestCase):
    def setUp(self):
        self.s = {"orbit": "near"}
        self.b = types.SimpleNamespace(ctrl=FakeCtrl(self.s), visit=1, state={}, form=types.SimpleNamespace(soon=lambda: None))

    def page(self):
        from ui import qsetpages
        with mock.patch("net.relay.enabled", lambda s: s.get("orbit") == "full"), \
                mock.patch.object(qsetpages, "_scan_data_group", lambda ui, ctrl: None):
            return qsetpages.page_privacy(Ui(), self.b)

    def run_(self, fn):
        def fake(ctrl, lv):
            ctrl.levels.append(lv)
            ctrl.settings["orbit"] = lv
        with mock.patch.object(orbit, "set_level", fake), mock.patch.object(orbit, "level", lambda s: s.get("orbit") or "near"), \
                mock.patch("ui.qsetpages.QtCore.QTimer.singleShot"):
            return fn()

    def pick_full(self):
        [n for n in walk(self.page()) if n["t"] == "orbit"][0]["fn"](2)

    def test_picking_full_waits_and_shows_both_blocks_with_the_grey_line(self):
        def go():
            self.pick_full()
            self.assertEqual(self.b.ctrl.levels, [])
            items = self.page()
            self.assertEqual(kinds(items), [("age", False, True), ("ok", False, True)])
            ok = consents(items)[1]
            self.assertEqual((ok["kw"].get("lead"), ok["kw"].get("note")), (orbit.SEE, orbit.JOIN_HINT))
        self.run_(go)

    def test_the_last_switch_switches(self):
        def go():
            self.pick_full()
            consents(self.page())[0]["fn"](True)                 # 13+: stored, not yet Full
            self.assertTrue(orbit.age_ok(self.s))
            self.assertEqual(self.b.ctrl.levels, [])
            self.assertEqual(self.b.orbit_flash, {"ok"})
            consents(self.page())[1]["fn"](True)                 # „Understood“: now Full Orbit
            self.assertEqual(self.b.ctrl.levels, ["full"])
            self.assertFalse(self.b.orbit_ok)                    # never kept after saving
        self.run_(go)

    def test_understood_alone_waits_for_the_age(self):
        def go():
            self.pick_full()
            consents(self.page())[1]["fn"](True)
            self.assertEqual(self.b.ctrl.levels, [])
            self.assertEqual(self.b.orbit_flash, {"age"})
        self.run_(go)

    def test_age_answered_only_understood(self):
        self.s["orbit_age"] = {"ok": True, "t": 1}

        def go():
            self.pick_full()
            items = self.page()
            self.assertEqual([k[0] for k in kinds(items)], ["ok"])
            self.assertTrue(consents(items)[0]["kw"].get("head"))
            consents(items)[0]["fn"](True)
            self.assertEqual(self.b.ctrl.levels, ["full"])
        self.run_(go)

    def test_understood_reset_on_leaving_and_new_visit(self):
        def go():
            self.pick_full()
            consents(self.page())[1]["fn"](True)
            [n for n in walk(self.page()) if n["t"] == "orbit"][0]["fn"](1)   # leaving the Full choice: Near at once
            self.assertFalse(self.b.orbit_ok)
            self.assertEqual(self.b.ctrl.levels, ["near"])
            self.pick_full()
            consents(self.page())[1]["fn"](True)
            self.b.visit += 1                                     # another section and back
            self.page()
            self.assertFalse(self.b.orbit_ok)
            self.assertFalse(self.b.orbit_join)
        self.run_(go)

    def test_never_stored(self):
        import pathlib
        root = pathlib.Path(__file__).resolve().parents[1]
        for f in ("ui/qsetpages.py", "ui/onboarding.py"):
            src = (root / f).read_text("utf-8")
            self.assertNotIn('s["orbit_ok"]', src)
            self.assertNotIn('settings["understood"]', src)
            self.assertNotIn('self.s["understood"]', src)


if __name__ == "__main__":
    unittest.main()


# ------------------------------------------------------------------------------------------------- old users' window
class OldUsersWindow(unittest.TestCase):
    """legal 30.11.: the one-time window for users from before without an age answer gets legal's sentence when Full
    Orbit is chosen – but no „Understood“ switch (app.MainWindow.orbit_once)."""

    def open(self, settings):
        import app
        shown = {}
        mw = types.SimpleNamespace(settings=settings, settings_changed=lambda: None)
        d = types.SimpleNamespace(form=types.SimpleNamespace(soon=lambda: None), close=lambda r: None)
        with mock.patch("ui.qdialogs.show", lambda title, build, **k: shown.update(build=build)), \
                mock.patch.object(orbit, "asked", lambda s: False), mock.patch("ui.onboarding.active", lambda s: False):
            app.MainWindow.orbit_once(mw)
        return lambda: shown["build"](Ui(), d)

    def leads(self, items):
        return [c["kw"].get("lead") for c in consents(items)]

    def test_sentence_on_the_13plus_block_without_switch(self):
        s = {"orbit": "near"}
        with mock.patch.object(orbit, "level", lambda st: st.get("orbit") or "near"):
            build = self.open(s)
            self.assertEqual(consents(build()), [])                         # Near: nothing new
            [n for n in walk(build()) if n["t"] == "orbit"][0]["fn"](2)
            items = build()
            self.assertEqual([k[0] for k in kinds(items)], ["age"])         # only the 13+ block – no „Understood“
            self.assertEqual(self.leads(items), [orbit.SEE])                 # legal's sentence on top of it
            self.assertFalse(consents(items)[0]["checked"])                 # never on beforehand
            done = [n for n in walk(items) if n["t"] == "button" and "Done" in n["texts"]][0]
            self.assertTrue(done["kw"].get("dim"))                          # coming from Near: locked until 13+
            consents(items)[0]["fn"](True)
            self.assertTrue(orbit.age_ok(s))                                # only the yes is stored
            self.assertEqual(self.leads(build()), [orbit.SEE])               # stays while the window is open

    def test_already_full_sees_the_block_and_keeps_running(self):
        s = {"orbit": "full"}
        with mock.patch.object(orbit, "level", lambda st: st.get("orbit") or "near"):
            items = self.open(s)()
            self.assertEqual(self.leads(items), [orbit.SEE])
            done = [n for n in walk(items) if n["t"] == "button" and "Done" in n["texts"]][0]
            self.assertFalse(done["kw"].get("dim"))                         # not locked: it keeps running

    def test_no_sentence_with_the_age_answered(self):
        s = {"orbit": "near", "orbit_age": {"ok": True, "t": 1}}
        with mock.patch.object(orbit, "level", lambda st: st.get("orbit") or "near"):
            build = self.open(s)
            [n for n in walk(build()) if n["t"] == "orbit"][0]["fn"](2)
            self.assertEqual(consents(build()), [])


class SettingsAlreadyFull(Settings):
    """legal 30.11. (lead; web the same): already in Full Orbit without the age answer – the 13+ line with legal's
    sentence on top, no „Understood“, never on beforehand; switching it on stores only the yes."""

    def test_sentence_on_the_13plus_line(self):
        self.s["orbit"] = "full"

        def go():
            items = self.page()
            self.assertEqual([k[0] for k in kinds(items)], ["age"])
            c = consents(items)[0]
            self.assertEqual((c["kw"].get("lead"), c["checked"]), (orbit.SEE, False))
            c["fn"](True)
            self.assertTrue(orbit.age_ok(self.s))
            self.assertEqual(self.b.ctrl.levels, [])                         # nothing else changes
        self.run_(go)
