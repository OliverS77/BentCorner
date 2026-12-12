"""Friend page tabs (Oliver 08.12.2026 via Gordon/lead, DEV round A7): the tabs don't wrap and never lie over the
text. Cause: the hidden row that measures their one-line width used plain keys, the real tabs are checkable (their
lamp takes room) – so „it fits" was wrong and „Note" wrapped onto the note. The real Btn.qml offscreen.

    python -m unittest tests/test_friend_tabs_fit.py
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
    width: 400; height: 100; visible: true
    Btn { objectName: "plain"; height: 36; text: "Note" }
    Btn { objectName: "tab"; y: 40; height: 36; text: "Note"; checkable: true }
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


class TabsFitTest(unittest.TestCase):
    def test_measured_like_the_real_tabs(self):
        src = (ROOT / "qml/pages/TradePage.qml").read_text("utf-8")
        nat = src[src.index("id: ftabsNat"):src.index("id: ftabs\n")]
        self.assertIn("checkable: true", nat)
        tabs = src[src.index("id: ftabs\n"):src.index("id: fgames")]
        self.assertIn("checkable: true", tabs)
        self.assertIn("friend.width - x", tabs)             # beside the name: all the room to the right
        self.assertIn("top2: fits ? Math.max(44, ftabs.height + 8)", src)   # a wrap would push the content down

    def test_checkable_key_is_wider(self):
        os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
        from PySide6 import QtGui, QtQml, QtQuick, QtWidgets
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
        self.keep = (eng, sh, comp, obj)                      # alive until the test ends
        app.processEvents()
        plain = obj.findChild(QtQuick.QQuickItem, "plain").property("implicitWidth")
        tab = obj.findChild(QtQuick.QQuickItem, "tab").property("implicitWidth")
        self.assertGreater(tab, plain)                       # why the measuring row must be checkable too


if __name__ == "__main__":
    unittest.main()
