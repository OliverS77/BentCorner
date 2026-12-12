"""Date/time key toggles (Oliver 08.12.2026 via Gordon/lead, DEV round A1): a second click on the key closes the
calendar layer – like the booster list – and does not open it again. A click beside it still closes. The real
DateTimeField.qml offscreen, real mouse clicks.

    python -m unittest tests/test_datetime_toggle.py
"""
import os
import unittest

from PySide6 import QtCore

QML = """
import QtQuick
import "file:///%s"
Window {
    width: 500; height: 520; visible: true
    DateTimeField { objectName: "field"; x: 20; y: 20; width: 340; value: "2026-12-08T14:00" }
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


class ToggleTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
        import shiboken6
        from PySide6 import QtGui, QtQml, QtQuick, QtWidgets
        from ui import quickui
        cls.app = QtWidgets.QApplication.instance() or QtWidgets.QApplication([])
        cls.engine = QtQml.QQmlEngine()
        cls.shell = _Shell()
        cls.engine.rootContext().setContextProperty("T", quickui.palette())
        cls.engine.rootContext().setContextProperty("shell", cls.shell)
        comp = QtQml.QQmlComponent(cls.engine)
        comp.setData((QML % quickui.qml_dir().joinpath("components").as_posix()).encode("utf-8"), QtCore.QUrl())
        cls.comp = comp
        cls.obj = comp.create()
        assert cls.obj is not None, [e.toString() for e in comp.errors()]
        QtQml.QQmlEngine.setObjectOwnership(cls.obj, QtQml.QQmlEngine.CppOwnership)
        cls.win = shiboken6.wrapInstance(shiboken6.getCppPointer(cls.obj)[0], QtQuick.QQuickWindow)
        cls.field = cls.obj.findChild(QtQuick.QQuickItem, "field")

    @classmethod
    def tearDownClass(cls):
        cls.obj.deleteLater()
        cls.app.processEvents()

    def setUp(self):
        self.field.setProperty("open", False)
        self.field.setProperty("closedAt", 0)
        self.settle()

    def settle(self, ms=0):
        end = QtCore.QDeadlineTimer(ms)
        self.app.processEvents()
        while not end.hasExpired():
            self.app.processEvents()
            QtCore.QThread.msleep(5)

    def click(self, x, y):
        from PySide6 import QtTest
        QtTest.QTest.mouseClick(self.win, QtCore.Qt.LeftButton, QtCore.Qt.NoModifier, QtCore.QPoint(x, y))
        self.settle(30)

    def test_second_click_on_the_key_closes(self):
        self.click(190, 36)                                    # the key
        self.assertTrue(self.field.property("open"))
        self.click(190, 36)                                    # the key again
        self.assertFalse(self.field.property("open"))
        self.settle(500)
        self.assertFalse(self.field.property("open"))          # and stays closed

    def test_click_beside_closes(self):
        self.click(190, 36)
        self.assertTrue(self.field.property("open"))
        self.click(470, 500)                                   # beside the key and the frame
        self.assertFalse(self.field.property("open"))

    def test_open_again_later(self):
        self.click(190, 36)
        self.click(190, 36)
        self.settle(450)
        self.click(190, 36)                                    # a new click after a pause opens again
        self.assertTrue(self.field.property("open"))


if __name__ == "__main__":
    unittest.main()
