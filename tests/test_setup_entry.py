"""Setup entry „New here / I already have Bent°Corner“ (Oliver 16.11.2026 via Gordon, docs/entscheidungen/
setup-einstieg.md) and legal's conditions for the 13+/terms line (16.11.):
- the question comes after the language; a collection found on this PC skips it;
- „I already have“: link a device (legal's line + the Full Orbit consent BEFORE the code; cancel = old level) or load a
  backup (from a file asked in place – no pop-up; online with the protection code after the same consent);
- Full Orbit is never switched on anywhere without the confirmation, the switch is never on beforehand, Near/Core go on
  without a detour; no silent „Near“ any more;
- the Orbit paragraph and the backup line are short, the text of before word for word behind „More ›“;
- no toasts over the setup.

    python -m unittest tests/test_setup_entry.py
"""
import pathlib
import tempfile
import unittest
from unittest import mock

from locales import de
from system import datahome, orbit
from ui import onboarding

ROOT = pathlib.Path(__file__).resolve().parents[1]


def _src(path):
    return (ROOT / path).read_text("utf-8")


class Ui:
    """Just enough of qform's ui: every node a dict with its texts."""
    def __getattr__(self, name):
        def node(*a, **k):
            texts = [x for x in a if isinstance(x, str)]
            items = next((x for x in a if isinstance(x, list)), [])
            n = {"t": name, "texts": texts, "items": [i for i in items if i is not None], "kw": k}
            if name in ("button", "check", "consent"):
                n["fn"] = next((x for x in a if callable(x)), None)
            if name == "consent":
                n["checked"] = a[1]
            return n
        return node


def walk(node):
    if isinstance(node, list):
        for n in node:
            yield from walk(n)
    elif isinstance(node, dict):
        yield node
        yield from walk(node.get("items") or [])


def texts(nodes):
    return [t for n in walk(nodes) for t in n.get("texts", [])]


class FirstWindow(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.p = [mock.patch.object(datahome, "_local_home", lambda: pathlib.Path(self.tmp.name) / "local"),
                  mock.patch.object(datahome, "PORTABLE", None)]
        for x in self.p:
            x.start()

    def tearDown(self):
        for x in self.p:
            x.stop()
        self.tmp.cleanup()

    def backend(self, found=()):
        from ui import setupui
        with mock.patch.object(datahome, "existing", lambda: list(found)):
            return setupui.FirstRunBackend()

    def test_question_after_the_language(self):
        b = self.backend()
        b.next()
        self.assertEqual((b.page, b.entry), (3, ""))
        b.next()                                      # Next isn't shown there – the two keys answer
        self.assertEqual(b.page, 3)
        b.setHave(True)
        self.assertEqual((b.page, b.entry, b.steps), (1, "have", 5))   # one step instead of name + Orbit
        b.back()
        self.assertEqual(b.page, 3)
        b.setHave(False)
        self.assertEqual((b.page, b.steps), (1, 6))

    def test_result_reaches_the_program_window(self):
        b = self.backend()
        b.next()
        b.setHave(True)
        b.next()                                      # storage [OK]
        b.toggleGame("mtg")
        b.next()                                      # „Let's go“
        self.assertTrue(b.accepted)
        self.assertTrue(b.result_have)
        self.assertIn('"onboarding": "have" if getattr(dlg, "result_have", False) else "profile"', _src("system/startup.py"))

    def test_found_collection_skips_the_question(self):
        with tempfile.TemporaryDirectory() as tmp:
            old = pathlib.Path(tmp) / "alt"
            (old / "data" / "my-data").mkdir(parents=True)
            (old / "settings.json").write_text("{}", "utf-8")
            b = self.backend([{"path": old, "cards": 2, "changed": 0, "reachable": True}])
            b.next()
            self.assertEqual(b.page, 1)
            self.assertEqual(b.steps, 5)

    def test_two_keys_one_sentence(self):
        qml = _src("qml/FirstRun.qml")
        self.assertIn('shell.text("Is this your first time with Bent°Corner?")', qml)
        self.assertIn('shell.text("First time with Bent°Corner")', qml)   # Koppeln neu (Oliver 08.12.)
        self.assertIn('shell.text("I have an account")', qml)
        self.assertIn("visible: setup.page !== 3", qml)
        self.assertEqual(de.TEXTS["Is this your first time with Bent°Corner?"], "Nutzt du Bent°Corner zum ersten Mal?")
        self.assertEqual(de.TEXTS["First time with Bent°Corner"], "Zum ersten Mal Bent°Corner")
        self.assertEqual(de.TEXTS["I have an account"], "Ich habe ein Konto")


class FakeCtrl:
    def __init__(self, settings):
        self.settings, self.sync_status, self.levels = settings, {}, []
        self.restarted = False

    def settings_changed(self):
        pass

    def restart_after_restore(self):
        self.restarted = True


def _ob(settings, step):
    ob = onboarding.Onboarding.__new__(onboarding.Onboarding)
    ctrl = FakeCtrl(settings)
    ob.ctrl, ob.s, ob.dlg = ctrl, settings, mock.MagicMock()
    ob.st = {"name": "", "back": "", "more": False, "backs": False, "play": False}
    settings["onboarding"] = step
    return ob


def _levels(ob):
    """orbit.set_level records here instead of touching relay/settings."""
    def fake(ctrl, lv):
        ctrl.levels.append(lv)
        ctrl.settings["orbit"] = lv
    return mock.patch.object(orbit, "set_level", fake), mock.patch.object(
        orbit, "level", lambda s: s.get("orbit") or "near")


class FullOnlyWithConsent(unittest.TestCase):
    """legal 16.11.: Full Orbit never on without the confirmation – setup, link, online restore, settings, the old
    users' window. The switch is never on beforehand; Near/Core go on without a detour."""

    def test_orbit_step_next_is_locked(self):
        ob = _ob({}, "friends")
        ob.st["orbit"] = "full"
        a, b = _levels(ob)
        with a, b, mock.patch.object(onboarding.QtCore.QTimer, "singleShot"), \
                mock.patch("ui.backupui.setup_sync", lambda *x: None):
            items = ob._friends(Ui())
            consent = [n for n in walk(items) if n["t"] == "consent"]
            self.assertEqual(len(consent), 2)                          # 13+ and „Understood“ (Orbit-Wahl B, 30.11.)
            self.assertFalse(any(c["checked"] for c in consent))      # never on beforehand
            nxt = [n for n in walk(items) if n["t"] == "button" and "Next" in n["texts"]][0]
            self.assertTrue(nxt["kw"].get("dim"))                       # visibly locked
            nxt["fn"]()
            self.assertEqual(ob.ctrl.levels, [])                       # nothing set – no silent „Near“ either
            self.assertEqual(ob.st["flash"], {"age", "ok"})            # the missing blocks light up instead

    def test_near_and_core_go_on(self):
        for lv in ("near", "core"):
            with self.subTest(lv=lv):
                ob = _ob({}, "friends")
                ob.st["orbit"] = lv
                a, b = _levels(ob)
                with a, b, mock.patch("ui.backupui.setup_sync", lambda *x: None):
                    items = ob._friends(Ui())
                    self.assertFalse([n for n in walk(items) if n["t"] == "consent"])   # no frame
                    nxt = [n for n in walk(items) if n["t"] == "button" and "Next" in n["texts"]][0]
                    self.assertFalse(nxt["kw"].get("dim"))
                    with mock.patch.object(ob, "go"):
                        nxt["fn"]()
                    self.assertEqual(ob.ctrl.levels, [lv])

    def test_closed_on_the_old_pairing_step_starts_at_have(self):
        # D (09.12.): the „join“ step is gone – a setup closed there is still running and shows „have“
        self.assertNotIn("join", onboarding.STEPS)
        self.assertTrue(onboarding.active({"onboarding": "join"}))
        ob = _ob({"orbit": "near"}, "join")
        self.assertEqual(ob.step, "have")
    def test_no_set_level_full_without_confirmation_in_code(self):
        # every place that switches to Full Orbit: the setup step (Next locked), the link/restore consent
        # (_full_on after confirm_age), the settings (only in confirm), the old users' window (apply blocked)
        ob = _src("ui/onboarding.py")
        # link/restore (lead/legal 04.12.): Full Orbit only from join_switches' on_ready – both switches on, the age
        # stored by its own switch
        self.assertIn('return bool(st.get("understood")) and (bool(st.get("age_tick")) if with_age else '
                      'orbit.age_ok(settings))', ob)
        self.assertIn('self.st.setdefault("full_prev", orbit.level(self.s))\n            orbit.set_level(self.ctrl, "full")', ob)
        self.assertNotIn('want = "near"', ob)
        app = _src("app.py")
        self.assertNotIn('want = "near"', app)
        self.assertIn("if blocked():   # [Done] stays locked", app)
        sp = _src("ui/qsetpages.py")   # Orbit-Wahl B: only join() switches – and only the two switches call it
        self.assertEqual(sp.count('orbit.set_level(ctrl, "full")'), 1)
        self.assertIn('    def join():   # both switches on: Full Orbit – never by itself\n        reset_join()\n'
                      '        orbit.set_level(ctrl, "full")', sp)
        self.assertIn("ui.consent(tr(orbit.AGE), False, confirm", sp)

    def test_legal_line(self):
        self.assertEqual(de.TEXTS[onboarding.LINK_LINE], "Verknüpfen schaltet dieses Gerät in den Ganzen Orbit – dazu "
                         "gehören der Abgleich deiner Geräte und die Online-Sicherung.")


class HaveOnePage(unittest.TestCase):
    """Fassung A (Oliver 30.11.2026 via Gordon/lead): „I already have Bent°Corner“ is ONE page – the code field
    (dimmed until the Full Orbit line is ticked), below it folded „No other device to hand?“ (protection code / file)."""

    def test_sign_in_with_code_dimmed_until_ticked_rest_folded(self):
        """Koppeln neu (Oliver 08.12.): „I have an account“ = sign in with the code; the 10-minute device code and the
        backup file stay folded below under „Other ways“ – since D (09.12.) only the file."""
        from ui import accountui
        ob = _ob({"orbit": "near"}, "have")
        a, b = _levels(ob)
        with a, b, mock.patch("ui.backupui.built", lambda: True), mock.patch.object(ob, "_arrived", lambda: False):
            page = ob._have(Ui())
            t = texts(page)
            self.assertIn(onboarding.LINK_LINE, t)
            self.assertIn(accountui.SIGN_IN, t)
            self.assertIn(onboarding.TICK_FIRST, t)
            sign = [n for n in walk(page) if n["t"] == "button" and accountui.SIGN_IN in n["texts"]][0]
            self.assertFalse(sign["kw"].get("enabled"))                 # no server before the switches (legal 29.11.)
            self.assertFalse([n for n in walk(page) if n["t"] == "consent"][0]["checked"])
            ob.st["other"] = True
            t = texts(ob._have(Ui()))
            self.assertFalse(hasattr(__import__("ui.joinui", fromlist=["x"]), "join_items"))   # D: no pairing code
            self.assertIn("<b>From a file</b>", t)                       # only the backup file stays folded
            ob.st["full_ok"] = True
            page = ob._have(Ui())
            sign = [n for n in walk(page) if n["t"] == "button" and accountui.SIGN_IN in n["texts"]][0]
            self.assertTrue(sign["kw"].get("enabled"))
            self.assertNotIn(onboarding.TICK_FIRST, texts(page))

    def test_no_protection_code_page_in_the_setup(self):
        self.assertNotIn("rescue", onboarding.STEPS)
        src = _src("ui/onboarding.py")
        self.assertIn('self.ctrl.sync_backup_set(True)\n            self.go("finish")', src)


class CodePageInSetup(unittest.TestCase):
    """Koppeln neu (Oliver 08.12.): Full Orbit in the setup makes the account, then its code page with the red hint."""

    def test_code_page_red_hint_then_finish(self):
        from ui import accountui
        ob = _ob({"orbit": "full"}, "code")
        ob.ctrl.account_code = lambda: "K7QM-4RXT-9WHC-2NPA"
        ob.ctrl.sync_status["create"] = "ok"
        page = ob._code(Ui())
        t = texts(page)
        self.assertIn(accountui.acc(accountui.RED[0]), t)
        self.assertEqual([n for n in walk(page) if n["t"] == "edit"], [])     # no last-5 check (legal 08.12.)
        self.assertIn(accountui.RED[2], t)                                     # legal 09.12.: a must
        self.assertEqual(accountui.note_due(ob.ctrl), "create")               # waits until noted, across starts
        done = [n for n in walk(page) if n["t"] == "button" and accountui.NOTED in n["texts"]][0]
        done["fn"]()
        self.assertEqual(ob.s["onboarding"], "finish")
        self.assertEqual(accountui.note_due(ob.ctrl), "")

    def test_not_reachable_later(self):
        ob = _ob({"orbit": "full"}, "code")
        ob.ctrl.account_code = lambda: ""
        ob.ctrl.sync_status["create"] = "error"
        ob.ctrl.account_create = mock.MagicMock()
        page = ob._code(Ui())
        [n for n in walk(page) if n["t"] == "button" and "Try again" in n["texts"]][0]["fn"]()
        ob.ctrl.account_create.assert_called_once()
        [n for n in walk(page) if n["t"] == "button" and "Later" in n["texts"]][0]["fn"]()
        self.assertEqual(ob.s["onboarding"], "finish")


class OnlineRestoreLine(unittest.TestCase):
    """legal 16.11. late: loading the online backup – the sentence visible above the consent line, the code field only
    after it; cancel = the old level. legal's condition: afterwards the device stays in sync and backs up online."""

    def test_line_above_consent_code_after(self):
        ob = _ob({"orbit": "near"}, "restore")
        a, b = _levels(ob)
        with a, b, mock.patch("ui.backupui.built", lambda: True), mock.patch.object(ob, "_arrived", lambda: False), \
                mock.patch("ui.backupui.restore_items", lambda *x: {"t": "label", "texts": ["CODE FIELD"], "items": []}):
            ob.st["full_ok"] = False
            page = ob._restore(Ui())
            t = texts(page)
            self.assertIn(onboarding.RESTORE_LINE, t)
            self.assertNotIn("CODE FIELD", t)
            nodes = list(walk(page))
            line = next(i for i, n in enumerate(nodes) if onboarding.RESTORE_LINE in n.get("texts", []))
            box = next(i for i, n in enumerate(nodes) if n["t"] == "consent")
            self.assertLess(line, box)                                   # the sentence above the 13+ line
            ob.st["full_ok"] = True
            self.assertIn("CODE FIELD", texts(ob._restore(Ui())))
        self.assertEqual(de.TEXTS[onboarding.RESTORE_LINE], "Das Laden der Online-Sicherung schaltet dieses Gerät in den "
                         "Ganzen Orbit – ab dann gleicht es sich mit deinen anderen Geräten ab und sichert online.")

    def test_stays_in_sync_afterwards(self):
        src = _src("net/sync_ctl.py")
        self.assertIn("self.settings.update(sync_backup=True, sync_rescue_ok=True, sync_asked=time.time())", src)
        self.assertIn('if step == "rescue_restore" or not self.sync_engine.on():', src)
        self.assertIn("self.sync_engine.switch_on()", src)


class RestoreFromFile(unittest.TestCase):
    """No pop-up: pick the file, see what is in it in place, [Restore] – then the restart."""

    def test_pick_show_restore(self):
        from system import datastore
        ob = _ob({}, "restore")
        with mock.patch("ui.qdialogs.open_file", lambda *a: "C:/x/backup.zip"), \
                mock.patch("ui.qdialogs.ask", side_effect=AssertionError("pop-up")), \
                mock.patch("ui.qdialogs.question", side_effect=AssertionError("pop-up")), \
                mock.patch.object(datastore, "backup_info", lambda p: {"cards": 12, "sessions": 3}), \
                mock.patch.object(datastore, "restore_backup", lambda p: True) as _r:
            items = ob._file_items(Ui())
            [n for n in walk(items) if n["t"] == "button" and "ZIP file (automatic backup)" in n["texts"]][0]["fn"]()
            items = ob._file_items(Ui())
            self.assertTrue(any("12 cards" in t and "3 logs" in t for t in texts(items)))
            [n for n in walk(items) if n["t"] == "button" and "Restore backup" in n["texts"]][0]["fn"]()
        self.assertTrue(ob.ctrl.restarted)

    def test_not_a_backup(self):
        from system import datastore
        ob = _ob({}, "restore")
        with mock.patch("ui.qdialogs.get_dir", lambda *a: "C:/x/folder"), \
                mock.patch.object(datastore, "backup_info", lambda p: None), \
                mock.patch.object(datastore, "drop_unpacked", lambda: None):
            items = ob._file_items(Ui())
            [n for n in walk(items) if n["t"] == "button" and "Folder" in n["texts"]][0]["fn"]()
        self.assertIn("my-data", ob.st["file_err"])
        self.assertFalse(ob.ctrl.restarted)


class ShortTexts(unittest.TestCase):
    """legal 16.11.: two short sentences at most; the text of before word for word behind „More ›“."""

    def test_orbit_paragraph(self):
        short = "For Magic, your device loads cards and images straight from Scryfall, otherwise mostly through our server."
        self.assertEqual(orbit.FOOTS["core"], short)
        self.assertEqual(orbit.FOOTS["near"], short)
        self.assertEqual(orbit.FOOTS["full"], "What you share with friends is encrypted so that only you and they can "
                                              "read it. " + short)
        self.assertEqual(de.TEXTS[orbit.FOOTS["full"]], "Was du mit Freunden teilst, ist so verschlüsselt, dass nur ihr "
                         "es lesen könnt. Karten und Bilder lädt dein Gerät bei Magic direkt von Scryfall, sonst meist über "
                         "unseren Server.")
        self.assertIn("whoever delivers them sees your IP address", orbit.FOOTS_LONG["core"])   # behind „More ›“

    def test_backup_line(self):
        from ui import backupui
        with mock.patch.object(backupui, "built", lambda: True):
            sync = backupui.setup_sync({}, "full", lambda: None)
        self.assertEqual(sync["notes"], ["Backs up your collection, lists and friends encrypted on our server and "
                                         "syncs them between your devices."])   # SETUP_NOCODE gone (lead 08.12.)
        self.assertEqual(sync["more"], [backupui.SETUP_LINE, backupui.BACKUP_HINT])
        self.assertEqual(de.TEXTS[sync["notes"][0]], "Sichert Sammlung, Listen und Freunde verschlüsselt auf unserem "
                         "Server und gleicht sie zwischen deinen Geräten ab.")

    def test_more_by_keyboard(self):
        qml = _src("qml/components/OrbitSlider.qml")
        # since 05.12. a framed Btn (one fold key, lead): Tab reaches it, Enter/Space press it (Btn.qml)
        self.assertIn("onClicked: o.more = !o.more", qml)
        self.assertIn("onClicked: o.syncOpen = !o.syncOpen", qml)
        self.assertIn("activeFocusOnTab: enabled && visible", _src("qml/components/Btn.qml"))
        self.assertIn("activeFocusOnTab: true   // by keyboard too", _src("qml/components/MirrorNode.qml"))


class NoToastsInSetup(unittest.TestCase):
    def test_held_back(self):
        import app
        mw = mock.MagicMock()
        mw.settings = {"onboarding": "friends"}
        app.MainWindow.stream_toast(mw, "1 price alert triggered")
        mw.shell.show_toast.assert_not_called()
        mw.settings = {}
        app.MainWindow.stream_toast(mw, "hello")
        mw.shell.show_toast.assert_called_once_with("hello")


if __name__ == "__main__":
    unittest.main()
