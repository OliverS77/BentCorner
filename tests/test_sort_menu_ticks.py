"""Column menu with ticks (Oliver 08.12.2026 via Gordon/lead, DEV round A2): a click on the tick box shows/hides a
column, a click on the row's text does nothing any more; a fixed column can't be switched; the dotted grip left of the
tick still sorts. The real SortMenu.qml offscreen, real mouse clicks. The card detail section menu uses the same parts.

    python -m unittest tests/test_sort_menu_ticks.py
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
    width: 420; height: 470; visible: true
    property var hits: []
    property var moves: []
    Rectangle { id: key; x: 360; y: 10; width: 34; height: 34 }
    SortMenu { objectName: "menu"; title: "Columns"
        model: [{text: "Date", shown: true, fixed: true}, {text: "Title", shown: true}, {text: "Tags", shown: false}]
        onToggled: function (i) { hits = hits.concat([i]) }
        onMoved: function (f, t) { moves = moves.concat([[f, t]]) }
        Component.onCompleted: openAt(key) }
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


class TicksTest(unittest.TestCase):
    def setUp(self):
        os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
        import shiboken6
        from PySide6 import QtGui, QtQml, QtQuick, QtWidgets
        from ui import quickui
        self.app = QtWidgets.QApplication.instance() or QtWidgets.QApplication([])
        self.engine = QtQml.QQmlEngine()
        self.shell = _Shell()
        self.engine.rootContext().setContextProperty("T", quickui.palette())
        self.engine.rootContext().setContextProperty("shell", self.shell)
        self.comp = QtQml.QQmlComponent(self.engine)
        self.comp.setData((QML % quickui.qml_dir().joinpath("components").as_posix()).encode("utf-8"), QtCore.QUrl())
        self.obj = self.comp.create()
        self.assertIsNotNone(self.obj, [e.toString() for e in self.comp.errors()])
        QtQml.QQmlEngine.setObjectOwnership(self.obj, QtQml.QQmlEngine.CppOwnership)
        self.addCleanup(self.obj.deleteLater)
        self.win = shiboken6.wrapInstance(shiboken6.getCppPointer(self.obj)[0], QtQuick.QQuickWindow)
        self.settle(200)
        self.rows = sorted((it for it in self.items(self.win.contentItem()) if it.height() == 32 and it.width() > 200
                            and it.parentItem().height() != 32),   # the row, not its background
                           key=lambda it: it.mapToScene(QtCore.QPointF(0, 0)).y())
        self.assertEqual(len(self.rows), 3)

    def js(self, name):
        v = self.obj.property(name)
        return v.toVariant() if hasattr(v, "toVariant") else v

    def items(self, it):
        yield it
        for c in it.childItems():
            yield from self.items(c)

    def settle(self, ms=30):
        t = QtCore.QElapsedTimer()
        t.start()
        while t.elapsed() < ms:
            self.app.processEvents()
            QtCore.QThread.msleep(5)

    def at(self, row, x):
        return row.mapToScene(QtCore.QPointF(x, row.height() / 2)).toPoint()

    def click(self, p):
        from PySide6 import QtTest
        QtTest.QTest.mouseClick(self.win, QtCore.Qt.LeftButton, QtCore.Qt.NoModifier, p)
        self.settle()

    def test_tick_switches_text_does_not(self):
        self.click(self.at(self.rows[2], 120))                  # the row's text
        self.assertEqual(self.js("hits"), [])
        self.click(self.at(self.rows[2], 36))                   # the tick box
        self.assertEqual(self.js("hits"), [2])

    def test_fixed_column_no_switch(self):
        self.click(self.at(self.rows[0], 36))
        self.assertEqual(self.js("hits"), [])

    def test_grip_still_sorts(self):
        from PySide6 import QtTest
        a, b = self.at(self.rows[1], 12), self.at(self.rows[2], 12)
        QtTest.QTest.mousePress(self.win, QtCore.Qt.LeftButton, QtCore.Qt.NoModifier, a)
        for k in range(1, 11):
            QtTest.QTest.mouseMove(self.win, QtCore.QPoint(a.x(), a.y() + (b.y() - a.y() + 4) * k // 10))
            self.settle(10)
        QtTest.QTest.mouseRelease(self.win, QtCore.Qt.LeftButton, QtCore.Qt.NoModifier, b)
        self.settle()
        self.assertEqual(self.js("moves"), [[1, 2]])

    def test_section_menu_uses_the_same_parts(self):
        src = (ROOT / "qml/components/DetailView.qml").read_text("utf-8")
        self.assertIn("TickBox {", src)
        self.assertIn("GripDots {", src)


if __name__ == "__main__":
    unittest.main()
