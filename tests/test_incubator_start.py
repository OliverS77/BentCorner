"""Start hang (12.12.2026): our own incubation controller only once the start page is ready.

Until startReady, Qt Quick's own controller builds the asynchronous QML outside Python. Our Incubator calls
incubateFor from Python and holds the GIL meanwhile; Qt's image loader thread could hold a pixmap lock and wait for
the GIL inside our image provider – both waited for each other (11-15 % of short starts, native stacks).

    python -m unittest tests/test_incubator_start.py
"""
import pathlib
import types
import unittest

from PySide6 import QtQml, QtWidgets

from ui import quickshell

ROOT = pathlib.Path(__file__).resolve().parents[1]


class Source(unittest.TestCase):
    def test_not_set_when_the_shell_is_built(self):
        src = (ROOT / "ui/quickshell.py").read_text("utf-8")
        init = src[src.index("    def __init__(self, ctrl):"):src.index("        ctx = self.engine.rootContext()")]
        self.assertIn("self._incubator = Incubator()", init)
        self.assertNotIn("setIncubationController", init)

    def test_main_hands_over_once_the_start_page_stands(self):
        main = (ROOT / "qml/Main.qml").read_text("utf-8")
        self.assertIn("onStartReadyChanged: if (startReady) shell.ownIncubation()", main)


class Handover(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = QtWidgets.QApplication.instance() or QtWidgets.QApplication([])

    def test_sets_ours_once(self):
        engine = QtQml.QQmlEngine()
        inc = quickshell.Incubator()
        fake = types.SimpleNamespace(engine=engine, _incubator=inc)
        self.assertIsNot(engine.incubationController(), inc)
        quickshell.Shell.ownIncubation(fake)
        self.assertIs(engine.incubationController(), inc)
        quickshell.Shell.ownIncubation(fake)   # a second startReady (restored after minimizing) changes nothing
        self.assertIs(engine.incubationController(), inc)
        engine.deleteLater()


if __name__ == "__main__":
    unittest.main()
