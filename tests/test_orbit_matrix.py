"""Orbit-Wahl B – the state matrix at the PC (Gordon/lead 30.11.2026, PC = web: web/scan/test/orbitjoin.test.js):
level {core, near, full} × age answer {none, yes} × „choosing Full right now“, on all three places – Settings → Friends &
privacy, the setup's Orbit step, the old users' window (app.MainWindow.orbit_once). Per case: which blocks appear (13+,
„Understood“, the grey sentence), what carries legal's sentence and the terms line, that nothing is on beforehand, and
what a switch stores (only the age answer – „Understood“ never).

    python -m unittest tests/test_orbit_matrix.py
"""
import types
import unittest
from unittest import mock

from system import orbit
from tests.test_orbit_wahl import OldUsersWindow, Settings, Setup, Ui, consents, walk

LEVELS = ("core", "near", "full")
TERMS = "terms"   # the expected head: the terms line


def shape(items):
    """[(block, lead is legal's sentence, has the terms line, grey hint)] + whether the grey sentence stands alone."""
    blocks = [("age" if orbit.AGE in c["texts"] else "ok", c["kw"].get("lead") == orbit.SEE,
               TERMS if c["kw"].get("head") else "", c["kw"].get("note") == orbit.JOIN_HINT) for c in consents(items)]
    grey = any(n["t"] == "note" and orbit.SEE in n.get("texts", []) for n in walk(items))
    return blocks, grey


def expected(place, level, age, choosing):
    """The matrix (lead/legal 30.11.): what each place shows."""
    if level == "full":
        if age:   # Full Orbit with the yes: only the settings keep the sentence, grey, no switch
            return [], place == "settings"
        return [("age", True, "", False)], False   # sentence on the 13+ block, no terms line, no „Understood“
    if not choosing:
        return [], False
    if place == "window":   # the old users' window: no „Understood“ (legal 30.11.)
        return ([] if age else [("age", True, TERMS, False)]), False
    hint = place == "settings"   # the grey line under „Understood“ only where the switch itself switches
    if age:
        return [("ok", True, TERMS, hint)], False
    return [("age", False, TERMS, False), ("ok", True, "", hint)], False


def _level(st):
    return st.get("orbit") or "near"


class Matrix(unittest.TestCase):
    def cases(self):
        for level in LEVELS:
            for age in (False, True):
                for choosing in ((False, True) if level != "full" else (False,)):
                    yield level, age, choosing

    def settings(self, level, age, choosing):
        t = Settings()
        t.setUp()
        t.s["orbit"] = level
        if age:
            t.s["orbit_age"] = {"ok": True, "t": 1}
        if choosing:
            t.pick_full()
        return t.page(), t

    def setup_step(self, level, age, choosing):
        t = Setup()
        ob = t.step({"orbit": level, **({"orbit_age": {"ok": True, "t": 1}} if age else {})})
        ob.st["orbit"] = "full" if (choosing or level == "full") else level
        return t.build(ob), ob

    def window(self, level, age, choosing):
        s = {"orbit": level, **({"orbit_age": {"ok": True, "t": 1}} if age else {})}
        build = OldUsersWindow().open(s)
        if choosing:
            [n for n in walk(build()) if n["t"] == "orbit"][0]["fn"](2)
        return build(), s

    def check(self, place, items, level, age, choosing):
        with self.subTest(place=place, level=level, age=age, choosing=choosing):
            self.assertEqual(shape(items), expected(place, level, age, choosing))
            self.assertFalse(any(c["checked"] for c in consents(items)))     # nothing on beforehand

    def patched(self, fn):
        def fake(ctrl, lv):
            ctrl.levels.append(lv)
            ctrl.settings["orbit"] = lv
        with mock.patch.object(orbit, "set_level", fake), mock.patch.object(orbit, "level", _level), \
                mock.patch("net.relay.enabled", lambda s: s.get("orbit") == "full"), \
                mock.patch("ui.qsetpages.QtCore.QTimer.singleShot"), mock.patch("ui.onboarding.QtCore.QTimer.singleShot"), \
                mock.patch("ui.backupui.setup_sync", lambda *x: None):
            return fn()

    def test_settings(self):
        def go():
            for level, age, choosing in self.cases():
                items, _t = self.settings(level, age, choosing)
                self.check("settings", items, level, age, choosing)
        self.patched(go)

    def test_setup(self):
        def go():
            for level, age, choosing in self.cases():
                items, _ob = self.setup_step(level, age, choosing)
                self.check("setup", items, level, age, choosing)
        self.patched(go)

    def test_window(self):
        def go():
            for level, age, choosing in self.cases():
                items, _s = self.window(level, age, choosing)
                self.check("window", items, level, age, choosing)
        self.patched(go)

    def test_what_a_switch_stores(self):
        """13+ stores only the age answer; „Understood“ stores nothing (only the level, once both are on)."""
        def go():
            for place in ("settings", "setup"):
                items, t = (self.settings if place == "settings" else self.setup_step)("near", False, True)
                s = t.s if place == "settings" else t.s
                before = dict(s)
                ok = [c for c in consents(items) if orbit.AGE not in c["texts"]][0]
                ok["fn"](True)
                self.assertEqual({k: v for k, v in s.items() if k != "onboarding"},
                                 {k: v for k, v in before.items() if k != "onboarding"}, place)   # „Understood“: nothing
                age = [c for c in consents((self.settings if place == "settings" else self.setup_step)("near", False, True)[0])
                       if orbit.AGE in c["texts"]][0]
                age["fn"](True)
            items, s = self.window("near", False, True)
            before = set(s)
            consents(items)[0]["fn"](True)
            self.assertEqual(set(s) - before, {"orbit_age"})                  # the window: only the yes
        self.patched(go)


if __name__ == "__main__":
    unittest.main()
