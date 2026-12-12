"""Menus end 8 px below the last entry (Oliver 08.12.2026 via Gordon/lead, DEV round A5): with or without a title,
with descriptions – no extra gap (without a title it was 18 px). The real MenuCard.qml offscreen; every dropdown
(DropList, also the game choice) and context menu shows in it.

    python -m unittest tests/test_menu_card_bottom.py
"""
import os
import unittest

from PySide6 import QtCore

QML = """
import QtQuick
import "file:///%s"
Window {
    width: 800; height: 400; visible: true
    MenuCard { objectName: "plain"; x: 10; y: 10
               items: [{text: "private", on: true}, {text: "shared", desc: "shared with friends – encrypted"}] }
    MenuCard { objectName: "titled"; x: 400; y: 10; title: "Game"
               items: [{text: "Magic", on: true}, {text: "Pokémon"}, {text: "Lorcana"}] }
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


class BottomTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
        from PySide6 import QtGui, QtQml, QtQuick, QtWidgets
        from ui import quickui
        cls.QtQuick = QtQuick
        cls.app = QtWidgets.QApplication.instance() or QtWidgets.QApplication([])
        cls.engine = QtQml.QQmlEngine()
        cls.shell = _Shell()
        cls.engine.rootContext().setContextProperty("T", quickui.palette())
        cls.engine.rootContext().setContextProperty("shell", cls.shell)
        cls.comp = QtQml.QQmlComponent(cls.engine)
        cls.comp.setData((QML % quickui.qml_dir().joinpath("components").as_posix()).encode("utf-8"), QtCore.QUrl())
        cls.obj = cls.comp.create()
        assert cls.obj is not None, [e.toString() for e in cls.comp.errors()]
        QtQml.QQmlEngine.setObjectOwnership(cls.obj, QtQml.QQmlEngine.CppOwnership)
        t = QtCore.QElapsedTimer()
        t.start()
        while t.elapsed() < 200:
            cls.app.processEvents()
            QtCore.QThread.msleep(5)

    @classmethod
    def tearDownClass(cls):
        cls.obj.deleteLater()
        cls.app.processEvents()

    def gap(self, name):
        card = self.obj.findChild(self.QtQuick.QQuickItem, name)
        lst = next(c for c in card.childItems() if c.metaObject().className().startswith("QQuickListView"))
        return card.height() - (lst.y() + lst.property("contentHeight")), lst.y()

    def test_no_title_8px(self):
        gap, top = self.gap("plain")
        self.assertEqual(gap, 8)
        self.assertEqual(top, 8)                       # the same above the first entry

    def test_title_8px(self):
        self.assertEqual(self.gap("titled")[0], 8)


if __name__ == "__main__":
    unittest.main()
