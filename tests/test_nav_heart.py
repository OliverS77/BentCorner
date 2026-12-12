"""The heart of "About Bent°Corner" is filled red (Oliver via Gordon 07.12.2026): NavIcon.heartRed (#ff4d5e) in every
look and state – not the icon's colour, not only the outline. The real NavIcon.qml painted offscreen.

    python -m unittest tests/test_nav_heart.py
"""
import os
import unittest

from PySide6 import QtCore

QML = """
import QtQuick
import "file:///%s"
Window {
    width: 60; height: 60; visible: true; color: "#000000"
    NavIcon { objectName: "icon"; anchors.centerIn: parent; width: 44; height: 44; s: 2; key: "%s"; color: "#808080" }
}
"""


class HeartTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
        from PySide6 import QtGui, QtQml, QtWidgets
        from ui import quickui
        cls.QtQml, cls.quickui = QtQml, quickui
        cls.app = QtWidgets.QApplication.instance() or QtWidgets.QApplication([])
        cls.engine = QtQml.QQmlEngine()
        cls.engine.rootContext().setContextProperty("T", quickui.palette())

    def paint(self, key):
        import shiboken6
        from PySide6 import QtQuick
        comp = self.QtQml.QQmlComponent(self.engine)
        comp.setData((QML % (self.quickui.qml_dir().joinpath("components").as_posix(), key)).encode("utf-8"), QtCore.QUrl())
        obj = comp.create()
        self.assertIsNotNone(obj, [e.toString() for e in comp.errors()])
        self.QtQml.QQmlEngine.setObjectOwnership(obj, self.QtQml.QQmlEngine.CppOwnership)   # no GC under the test
        self.comp = comp
        self.addCleanup(obj.deleteLater)
        win = shiboken6.wrapInstance(shiboken6.getCppPointer(obj)[0], QtQuick.QQuickWindow)
        icon = obj.findChild(QtCore.QObject, "icon")
        for _ in range(40):
            self.app.processEvents()
            QtCore.QThread.msleep(5)
        return icon, win.grabWindow()

    def test_heart_filled_red(self):
        icon, img = self.paint("heart")
        self.assertEqual(icon.property("heartRed").name(), "#ff4d5e")
        mid = img.pixelColor(30, 30)                      # inside the heart: filled, not the black background
        self.assertGreater(mid.red(), 200)
        self.assertLess(mid.green(), 120)

    def test_other_icons_keep_their_colour(self):
        _, img = self.paint("game")
        reds = [img.pixelColor(x, y) for x in range(60) for y in range(60)]
        self.assertFalse(any(c.red() > 200 and c.green() < 120 for c in reds))


if __name__ == "__main__":
    unittest.main()
