"""Koppeln neu – the whole-window lock (lead 08.12.): while „removed“ / „deleted on …“ is up, nothing else is
reachable – no shortcut (Ctrl+F, Ctrl+Tab, Back, Escape …), no tray entry but Open and Quit; only the screen's own
buttons work. A real offscreen QML window, in memory only.

    python -m unittest tests/test_accountlock.py

The window tests run in their OWN process (lead 08.12.): a real QML window in the same process as other Qt tests
ended the whole run (exit 0xC0000409, already on qtquick b973d806). The normal run only starts this file again as a
child (BC_LOCK_CHILD=1) and checks that it passed; the child holds the real tests.
"""
import os
import subprocess
import sys
import types
import unittest

CHILD = os.environ.get("BC_LOCK_CHILD") == "1"


class InOwnProcess(unittest.TestCase):
    @unittest.skipIf(CHILD, "the child runs the window tests themselves")
    def test_window_tests_pass_in_own_process(self):
        root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        env = dict(os.environ, BC_LOCK_CHILD="1", QT_QPA_PLATFORM="offscreen")
        r = subprocess.run([sys.executable, "-m", "unittest", "-v", "tests.test_accountlock"], cwd=root, env=env,
                           capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=300)
        out = r.stdout + r.stderr
        self.assertEqual(r.returncode, 0, out[-3000:])
        for name in ("test_unlocked_shortcuts_work", "test_locked_no_shortcut_but_typing",
                     "test_tray_only_open_and_quit"):
            line = next((x for x in out.splitlines() if x.startswith(name + " (")), "")
            self.assertTrue(line.rstrip().endswith("... ok"), line or out[-3000:])   # really ran – not skipped (lead)


if CHILD:
    os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
    from PySide6 import QtCore, QtGui, QtQml, QtWidgets  # noqa: E402
    from PySide6.QtTest import QTest  # noqa: E402

    from ui import accountlock  # noqa: E402

    _app = QtWidgets.QApplication.instance() or QtWidgets.QApplication([])

    QML = b"""
    import QtQuick
    import QtQuick.Window
    Window {
        width: 300; height: 200; visible: true
        property int hits: 0
        property alias typed: field.text
        Shortcut { sequences: [StandardKey.Find]; onActivated: hits++ }
        Shortcut { sequence: "Ctrl+Tab"; onActivated: hits++ }
        Shortcut { sequences: [StandardKey.Back]; onActivated: hits++ }
        Shortcut { sequence: "Escape"; onActivated: hits++ }
        Shortcut { sequence: "F11"; onActivated: hits++ }
        TextInput { id: field; anchors.fill: parent; focus: true }
    }
    """

    KEYS = [(QtCore.Qt.Key_F, QtCore.Qt.ControlModifier), (QtCore.Qt.Key_Tab, QtCore.Qt.ControlModifier),
            (QtCore.Qt.Key_Left, QtCore.Qt.AltModifier), (QtCore.Qt.Key_Escape, QtCore.Qt.NoModifier),
            (QtCore.Qt.Key_F11, QtCore.Qt.NoModifier)]

    def ctrl(account):
        return types.SimpleNamespace(sync_status={"account": account}, settings={})

    class LockTest(unittest.TestCase):
        def window(self):
            engine = QtQml.QQmlApplicationEngine()
            comp = QtQml.QQmlComponent(engine)
            comp.setData(QML, QtCore.QUrl())
            win = comp.create()
            self.assertIsNotNone(win, comp.errorString())
            QtQml.QQmlEngine.setObjectOwnership(win, QtQml.QQmlEngine.CppOwnership)
            self._keep = (engine, comp, win)   # nothing collected while the test runs
            win.requestActivate()
            QTest.qWaitForWindowExposed(win)
            return engine, win

        def press_all(self, win):
            for key, mod in KEYS:
                QTest.keyClick(win, key, mod)
            for ch in "ab12":   # keyClicks only takes widgets
                QTest.keyClick(win, getattr(QtCore.Qt, "Key_" + ch.upper()))

        def test_unlocked_shortcuts_work(self):   # the check itself: the keys do reach the shortcuts
            engine, win = self.window()
            c = ctrl("on")
            lock = accountlock.LockBackend(c)
            self.addCleanup(lock.deleteLater)
            self.press_all(win)
            self.assertEqual(win.property("hits"), len(KEYS))

        def test_locked_no_shortcut_but_typing(self):
            engine, win = self.window()
            for state in accountlock.LOCKED:
                c = ctrl(state)
                lock = accountlock.LockBackend(c)
                self.assertTrue(lock.shown)
                win.setProperty("hits", 0)
                win.setProperty("typed", "")
                self.press_all(win)
                self.assertEqual(win.property("hits"), 0, state)
                self.assertEqual(win.property("typed"), "ab12", state)   # the code field still takes typing
                c.sync_status["account"] = "on"                          # answered: the lock goes, keys work again
                lock.check()
                self.assertFalse(lock.shown)
                QTest.keyClick(win, QtCore.Qt.Key_F, QtCore.Qt.ControlModifier)
                self.assertEqual(win.property("hits"), 1, state)
                lock.deleteLater()

        def test_tray_only_open_and_quit(self):
            from ui import tray
            menu = QtWidgets.QMenu()
            acts = [menu.addAction("Update prices now"), menu.addAction("Price alerts …")]
            tray.lock_menu(ctrl("deleted_elsewhere"), acts)
            self.assertEqual([a.isEnabled() for a in acts], [False, False])
            tray.lock_menu(ctrl("on"), acts)
            self.assertEqual([a.isEnabled() for a in acts], [True, True])
            with open(tray.__file__, encoding="utf-8") as f:
                self.assertIn("lock_menu(self.ctrl, acts)", f.read())   # wired to the menu


if __name__ == "__main__":
    unittest.main()
