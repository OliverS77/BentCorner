"""Side bars fold in from their own header row (Oliver 08.12.2026 via Gordon/lead, DEV round A8): the whole row is
clickable, not only « / »; „Trade offers“ is its own entry below; the same for Decks > Folder. The real
CollapseHead.qml offscreen, real clicks.

    python -m unittest tests/test_collapse_head.py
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
    width: 300; height: 80; visible: true
    property int taps: 0
    CollapseHead { x: 10; y: 10; width: 260; title: "Folder"; open: true; onToggled: taps++ }
}
"""


class _Shell(QtCore.QObject):
    @QtCore.Slot(str, result=str)
    def text(self, s):
        return s

    @QtCore.Slot(str, float, float)
    def tip(self, text, x, y):
        pass

    animate = QtCore.Property(bool, lambda self: False, constant=True)


class HeadTest(unittest.TestCase):
    def test_whole_row_clickable(self):
        os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
        import shiboken6
        from PySide6 import QtGui, QtQml, QtQuick, QtTest, QtWidgets
        from ui import quickui
        app = QtWidgets.QApplication.instance() or QtWidgets.QApplication([])
        eng = QtQml.QQmlEngine()
        sh = _Shell()
        eng.rootContext().setContextProperty("T", quickui.palette())
        eng.rootContext().setContextProperty("shell", sh)
        comp = QtQml.QQmlComponent(eng)
        comp.setData((QML % quickui.qml_dir().joinpath("components").as_posix()).encode("utf-8"), QtCore.QUrl())
        obj = comp.create()
        self.assertIsNotNone(obj, [e.toString() for e in comp.errors()])
        QtQml.QQmlEngine.setObjectOwnership(obj, QtQml.QQmlEngine.CppOwnership)
        self.keep = (eng, sh, comp, obj)
        win = shiboken6.wrapInstance(shiboken6.getCppPointer(obj)[0], QtQuick.QQuickWindow)
        app.processEvents()
        for x in (20, 140, 262):                                    # on the title, in the middle, on «
            QtTest.QTest.mouseClick(win, QtCore.Qt.LeftButton, QtCore.Qt.NoModifier, QtCore.QPoint(x, 25))
            app.processEvents()
        self.assertEqual(obj.property("taps"), 3)

    def test_used_in_both_bars(self):
        rail = (ROOT / "qml/components/FriendRail.qml").read_text("utf-8")
        self.assertEqual(rail.count("CollapseHead {"), 2)          # box „you“ (Lists) and Orbit's box
        self.assertNotIn('text: "«"', rail)                         # no « inside an entry any more
        decks = (ROOT / "qml/pages/DecksPage.qml").read_text("utf-8")
        self.assertIn("CollapseHead {", decks)


if __name__ == "__main__":
    unittest.main()
