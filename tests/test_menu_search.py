"""The search field in the dropdown (DEV round 2, D3 – Oliver 08.12.2026 via Gordon/lead): instead of „Type to filter“ a
real field – clickable, cursor visible, ✕ clears. Typing in the list goes on in the field; ↑/↓ move in the list, Enter
chooses, Esc clears and then goes back. The real MenuCard.qml offscreen (every dropdown shows in it, also in the scan
window), real key presses.

    python -m unittest tests/test_menu_search.py
"""
import os
import unittest

from PySide6 import QtCore

QML = """
import QtQuick
import "file:///%s"
Window {
    width: 500; height: 700; visible: true
    property var got: []
    property int backs: 0
    MenuCard { objectName: "card"; x: 10; y: 10; title: "Set"
               items: %s
               onPicked: function (i) { got = got.concat([i]) }
               onBack: backs += 1 }
}
"""
NAMES = ["Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta", "Eta", "Theta", "Iota", "Kappa", "Lambda", "Mu",
         "Nu", "Xi", "Omikron"]


class _Shell(QtCore.QObject):
    @QtCore.Slot(str, result=str)
    def text(self, s):
        return s

    @QtCore.Slot(str, float, float)
    def tip(self, text, x, y):
        pass

    animate = QtCore.Property(bool, lambda self: False, constant=True)


def _find(item, name):
    if item.objectName() == name:
        return item
    for c in item.childItems():
        hit = _find(c, name)
        if hit is not None:
            return hit
    return None


class MenuSearchTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
        import json
        import shiboken6
        from PySide6 import QtGui, QtQml, QtQuick
        from ui import quickui
        cls.QtQuick = QtQuick
        # QApplication, not QGuiApplication: a widget test later in the same process would abort (lead 08.12.)
        from PySide6 import QtWidgets
        cls.app = QtWidgets.QApplication.instance() or QtWidgets.QApplication([])
        cls.engine = QtQml.QQmlEngine()
        cls.shell = _Shell()
        cls.engine.rootContext().setContextProperty("T", quickui.palette())
        cls.engine.rootContext().setContextProperty("shell", cls.shell)
        cls.comp = QtQml.QQmlComponent(cls.engine)
        items = json.dumps([{"text": n} for n in NAMES])
        cls.comp.setData((QML % (quickui.qml_dir().joinpath("components").as_posix(), items)).encode("utf-8"),
                         QtCore.QUrl())
        cls.obj = cls.comp.create()
        assert cls.obj is not None, [e.toString() for e in cls.comp.errors()]
        QtQml.QQmlEngine.setObjectOwnership(cls.obj, QtQml.QQmlEngine.CppOwnership)
        cls.win = shiboken6.wrapInstance(shiboken6.getCppPointer(cls.obj)[0], QtQuick.QQuickWindow)
        cls.card = cls.obj.findChild(QtQuick.QQuickItem, "card")
        cls.field = _find(cls.card, "menuSearch")
        cls.input = next(c for c in cls.field.childItems() if c.metaObject().className().startswith("QQuickTextInput"))
        cls.list = next(c for c in cls.card.childItems() if c.metaObject().className().startswith("QQuickListView"))
        cls.wait(150)

    @classmethod
    def wait(cls, ms=40):
        t = QtCore.QElapsedTimer()
        t.start()
        while t.elapsed() < ms:
            cls.app.processEvents()
            QtCore.QThread.msleep(5)

    @classmethod
    def tearDownClass(cls):
        cls.obj.deleteLater()
        cls.app.processEvents()

    def setUp(self):
        self.card.setProperty("filter", "")
        self.obj.setProperty("got", [])
        self.obj.setProperty("backs", 0)
        self.wait()
        self.list.forceActiveFocus()
        self.wait()

    def key(self, k, text=""):
        from PySide6 import QtGui
        for t in (QtCore.QEvent.KeyPress, QtCore.QEvent.KeyRelease):
            self.app.sendEvent(self.win, QtGui.QKeyEvent(t, k, QtCore.Qt.NoModifier, text))
        self.wait()

    def type(self, s):
        for ch in s:
            self.key(QtCore.Qt.Key_unknown, ch)

    def got(self):
        g = self.obj.property("got")
        return list(g.toVariant() if hasattr(g, "toVariant") else g)

    def test_a_real_field(self):
        self.assertTrue(self.field.isVisible())
        self.assertEqual(self.field.property("placeholder"), "Search …")
        self.assertGreater(self.list.y(), self.field.y() + self.field.height())   # the list below the field

    def test_typing_in_the_list_goes_on_in_the_field(self):
        self.type("et")
        self.assertTrue(self.input.hasActiveFocus())                         # the cursor is in the field
        self.assertEqual(self.input.property("text"), "et")
        self.assertEqual(self.input.property("cursorPosition"), 2)           # at the end, nothing selected
        self.assertEqual(self.input.property("selectedText"), "")
        self.assertEqual(len(self.card.property("shown").toVariant() if hasattr(self.card.property("shown"), "toVariant")
                             else self.card.property("shown")), 4)           # Beta, Zeta, Eta, Theta

    def test_arrows_and_enter_from_the_field(self):
        self.type("eta")                                                     # Beta, Zeta, Eta, Theta
        self.key(QtCore.Qt.Key_Down)
        self.assertTrue(self.input.hasActiveFocus())
        self.key(QtCore.Qt.Key_Return)
        self.assertEqual(self.got(), [NAMES.index("Zeta")])

    def test_esc_clears_then_goes_back(self):
        self.type("mu")
        self.key(QtCore.Qt.Key_Escape)
        self.assertEqual(self.card.property("filter"), "")
        self.assertEqual(self.input.property("text"), "")
        self.assertEqual(self.obj.property("backs"), 0)
        self.key(QtCore.Qt.Key_Escape)
        self.assertEqual(self.obj.property("backs"), 1)

    def test_clear_from_outside_empties_the_field(self):
        self.type("xi")
        self.card.setProperty("filter", "")                                  # e.g. the ✕ (edited("") -> filter)
        self.wait()
        self.assertEqual(self.input.property("text"), "")


if __name__ == "__main__":
    unittest.main()
