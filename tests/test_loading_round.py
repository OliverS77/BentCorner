"""The loading sign runs one full round (DEV round 2, D1 – Oliver 08.12.2026 via Gordon/lead): when it appears, the card
comes, folds open and glints (1.6 s) – only then it sinks away (0.3 s) and goes, even if the loading was done long
before. The real Loading.qml offscreen; with animations off nothing is held.

    python -m unittest tests/test_loading_round.py
"""
import os
import pathlib
import unittest

from PySide6 import QtCore

ROOT = pathlib.Path(__file__).resolve().parents[1]
QML = """
import QtQuick
import "file:///%s"
Window {
    width: 300; height: 300; visible: true
    Loading { objectName: "ld"; want: false; visible: shown }
    Item {   // like Main.qml's busy box: the box shows while its card is shown, nothing is loading at the start
        objectName: "box"; anchors.fill: parent; visible: busyCard.shown
        Loading { id: busyCard; objectName: "busyCard"; small: true; want: false }
    }
}
"""


class _Shell(QtCore.QObject):
    @QtCore.Property(bool, constant=True)
    def animate(self):
        return True

    @QtCore.Slot(str, result=str)
    def text(self, s):
        return s


class LoadingRoundTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
        from PySide6 import QtGui, QtQml, QtQuick
        from ui import quickui
        # QApplication, not QGuiApplication: a widget test later in the same process would abort (lead 08.12.)
        from PySide6 import QtWidgets
        cls.app = QtWidgets.QApplication.instance() or QtWidgets.QApplication([])
        if not isinstance(cls.app, QtGui.QGuiApplication):
            # an earlier test made only a QCoreApplication (test_geraete): Qt Quick on it crashes the whole process
            # natively (D-DEV7 area run 10.12.) – one app per process, so skip instead
            raise unittest.SkipTest("only a QCoreApplication in this process – run this file on its own")
        cls.engine = QtQml.QQmlEngine()
        cls.shell = _Shell()
        cls.engine.rootContext().setContextProperty("T", quickui.palette())
        cls.engine.rootContext().setContextProperty("shell", cls.shell)
        cls.comp = QtQml.QQmlComponent(cls.engine)
        cls.comp.setData((QML % quickui.qml_dir().joinpath("components").as_posix()).encode("utf-8"), QtCore.QUrl())
        cls.obj = cls.comp.create()
        assert cls.obj is not None, [e.toString() for e in cls.comp.errors()]
        QtQml.QQmlEngine.setObjectOwnership(cls.obj, QtQml.QQmlEngine.CppOwnership)
        cls.ld = cls.obj.findChild(QtQuick.QQuickItem, "ld")
        cls.wait(100)

    @classmethod
    def wait(cls, ms):
        t = QtCore.QElapsedTimer()
        t.start()
        while t.elapsed() < ms:
            cls.app.processEvents()
            QtCore.QThread.msleep(5)

    @classmethod
    def tearDownClass(cls):
        cls.obj.deleteLater()
        cls.app.processEvents()

    def tearDown(self):
        self.ld.setProperty("want", False)
        self.ld.setProperty("still", False)
        self.wait(2100)

    def test_short_loading_still_runs_a_full_round(self):
        if not self.ld.property("fx"):
            self.skipTest("no shaders here (software rendering): the floating still picture, nothing held")
        self.ld.setProperty("want", True)
        self.wait(100)
        self.assertTrue(self.ld.property("moving"))
        self.ld.setProperty("want", False)                     # done after 0.1 s
        self.wait(1000)
        self.assertTrue(self.ld.property("shown"))              # the card is still folding open / glinting
        self.assertTrue(self.ld.property("holding"))
        self.wait(700)                                          # 1.8 s: the round is over, it sinks away
        self.assertFalse(self.ld.property("holding"))
        self.assertTrue(self.ld.property("shown"))
        self.wait(400)                                          # 2.2 s: gone
        self.assertFalse(self.ld.property("shown"))
        self.assertFalse(self.ld.isVisible())

    def test_long_loading_goes_when_done(self):
        if not self.ld.property("fx"):
            self.skipTest("no shaders here")
        self.ld.setProperty("want", True)
        self.wait(2200)                                         # longer than a round: no extra wait
        self.ld.setProperty("want", False)
        self.wait(450)                                          # only the sink (0.3 s)
        self.assertFalse(self.ld.property("shown"))

    def test_still_holds_nothing(self):
        self.ld.setProperty("still", True)                      # animations off / tiny places: a still picture
        self.ld.setProperty("want", True)
        self.wait(100)
        self.ld.setProperty("want", False)
        self.wait(50)
        self.assertFalse(self.ld.property("shown"))

    def test_a_card_that_loads_nothing_never_shows(self):
        # Oliver 10.12. (DEV .136, start screen): the busy box with its own card stood over the start screen's card –
        # nothing was busy, but the card's first round started anyway and held the box for 1.6 s and longer
        from PySide6 import QtQuick
        box = self.obj.findChild(QtQuick.QQuickItem, "box")
        card = self.obj.findChild(QtQuick.QQuickItem, "busyCard")
        self.assertFalse(card.property("holding"))
        self.assertFalse(card.property("shown"))
        self.assertFalse(box.isVisible())

    def test_owners_use_it(self):
        main = (ROOT / "qml/Main.qml").read_text("utf-8")
        self.assertIn("want: win.pageBuilding && buildShow.done", main)
        self.assertIn("visible: busyDeck.shown && !startScreen.visible", main)   # never over the start screen (10.12.)
        boot = (ROOT / "qml/components/BootShuffle.qml").read_text("utf-8")
        self.assertIn("readonly property bool gone: finished && !arriving && !deck.holding", boot)

    def test_round_only_while_loading(self):
        # 10.12. (two cards at the start): only a card that loads something starts its round – offscreen has no
        # shaders, so the round itself is checked here in the source
        src = (ROOT / "qml/components/Loading.qml").read_text("utf-8")
        self.assertIn("onMovingChanged: if (moving && want)", src)

    def test_no_id_hides_still(self):
        # an id „still“ (the logo picture) hid the property still in moving – the card stood still from 03.11. on
        import re
        src = (ROOT / "qml/components/Loading.qml").read_text("utf-8")
        self.assertIsNone(re.search(r"\bid:\s*still\b", src))

    def test_boot_never_writes_arriving_in_running(self):
        # crash 117 (08.12.): writing arriving straight from deck.onRunningChanged restarted the OpacityAnimator
        # inside its own end - offscreen starts crashed natively; it must go through Qt.callLater
        boot = (ROOT / "qml/components/BootShuffle.qml").read_text("utf-8")
        self.assertIn("onRunningChanged: if (running) Qt.callLater(boot.arrived)", boot)
        self.assertNotIn("boot.arriving = false", boot)


if __name__ == "__main__":
    unittest.main()
