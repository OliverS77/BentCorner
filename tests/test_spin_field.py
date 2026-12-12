"""Number fields (DEV round 2, D4 – Oliver 08.12.2026 via Gordon/lead): the value is taken while typing (a click on
„Save changes“ or a tab right after typing does its action at once), Enter ends the input, ↑/↓ change it by one
step; a click beside the field ends the input (Main.qml, passive – the click still does its own action). The real
SpinField.qml offscreen, real key presses.

    python -m unittest tests/test_spin_field.py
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
    width: 400; height: 200; visible: true
    property var got: []
    SpinField { objectName: "spin"; x: 20; y: 20; width: 160; value: 2; from: 0; to: 1000; step: 1; decimals: 2
                suffix: " €"; onCommitted: function (v) { got = got.concat([v]) } }
}
"""


class SpinFieldTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
        import shiboken6
        from PySide6 import QtGui, QtQml, QtQuick, QtWidgets
        from ui import quickui
        cls.app = QtWidgets.QApplication.instance() or QtWidgets.QApplication([])
        cls.engine = QtQml.QQmlEngine()
        cls.engine.rootContext().setContextProperty("T", quickui.palette())
        comp = QtQml.QQmlComponent(cls.engine)
        comp.setData((QML % quickui.qml_dir().joinpath("components").as_posix()).encode("utf-8"), QtCore.QUrl())
        cls.comp = comp
        cls.obj = comp.create()
        assert cls.obj is not None, [e.toString() for e in comp.errors()]
        QtQml.QQmlEngine.setObjectOwnership(cls.obj, QtQml.QQmlEngine.CppOwnership)
        cls.win = shiboken6.wrapInstance(shiboken6.getCppPointer(cls.obj)[0], QtQuick.QQuickWindow)
        cls.spin = cls.obj.findChild(QtQuick.QQuickItem, "spin")
        cls.input = cls.obj.findChild(QtQuick.QQuickItem, "spinInput")

    @classmethod
    def tearDownClass(cls):
        cls.obj.deleteLater()
        cls.app.processEvents()

    def setUp(self):
        self.spin.setProperty("value", 2)
        self.obj.setProperty("got", [])
        self.input.forceActiveFocus()
        self.app.processEvents()

    def key(self, k, text=""):
        from PySide6 import QtGui, QtWidgets
        for t in (QtCore.QEvent.KeyPress, QtCore.QEvent.KeyRelease):
            self.app.sendEvent(self.win, QtGui.QKeyEvent(t, k, QtCore.Qt.NoModifier, text))
        self.app.processEvents()

    def type(self, s):
        self.input.setProperty("text", "")
        for ch in s:
            self.key(QtCore.Qt.Key_unknown, ch)

    def got(self):
        return [round(v, 2) for v in self.obj.property("got").toVariant()] if hasattr(self.obj.property("got"), "toVariant") \
            else [round(v, 2) for v in self.obj.property("got")]

    def test_taken_while_typing(self):
        self.type("4,95")
        self.assertAlmostEqual(self.spin.property("value"), 4.95)
        self.assertEqual(self.got()[-1], 4.95)
        self.assertTrue(self.input.hasActiveFocus())                      # still typing: no reformat, focus stays
        self.assertEqual(self.input.property("text"), "4,95")

    def test_enter_ends_the_input(self):
        self.type("7")
        self.key(QtCore.Qt.Key_Return)
        self.assertFalse(self.input.hasActiveFocus())
        self.assertEqual(self.input.property("text"), "7,00 €")
        self.assertAlmostEqual(self.spin.property("value"), 7)

    def test_arrow_keys_step(self):
        self.key(QtCore.Qt.Key_Up)
        self.assertAlmostEqual(self.spin.property("value"), 3)
        self.key(QtCore.Qt.Key_Down)
        self.key(QtCore.Qt.Key_Down)
        self.assertAlmostEqual(self.spin.property("value"), 1)
        self.assertEqual(self.got(), [3, 2, 1])

    def test_click_beside_ends_the_input(self):
        main = (ROOT / "qml/Main.qml").read_text("utf-8")
        self.assertIn('f.objectName !== "spinInput"', main)
        self.assertIn("grabPermissions: PointerHandler.ApprovesTakeOverByAnything", main)   # passive: the click acts


if __name__ == "__main__":
    unittest.main()
