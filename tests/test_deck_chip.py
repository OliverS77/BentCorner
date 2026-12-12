"""Deck teilen, chip instead of a switch (Oliver/lead/legal 05.12.2026, docs/entscheidungen/deck-teilen.md): beside the
deck name and on EVERY deck tile – grey „Share with friends“ / lit „Shared with friends“, the same tap takes it back;
outside Full Orbit no chip at all; a tap on the tile's chip switches at once and never opens the deck. A friend's deck
has no chip. Logic on stand-ins plus the real DeckTile.qml offscreen – no data, no network.

    python -m unittest tests/test_deck_chip.py
"""
import os
import pathlib
import types
import unittest
from unittest import mock

from PySide6 import QtCore

from ui import qdeckedit, qdecks

ROOT = pathlib.Path(__file__).resolve().parents[1]
B = qdeckedit.DeckEditorBackend


def stub(deck, full=True, readonly=False):
    s = types.SimpleNamespace()
    s.ed = types.SimpleNamespace(deck=deck, orig=deck, readonly=readonly)
    s.ctrl = types.SimpleNamespace(settings={})
    s.page = mock.Mock()
    s.changed = mock.Mock()
    s._share_full = lambda: full
    s._share_on = lambda: B._share_on(s)
    s.SHARE_TIP = B.SHARE_TIP
    return s


def prop(name, s):
    return getattr(B, name).fget(s)


class HeaderChipTest(unittest.TestCase):
    def setUp(self):
        p = mock.patch.object(qdeckedit, "tr", lambda t: t)
        p.start()
        self.addCleanup(p.stop)

    def test_off_by_default(self):
        s = stub({"id": "d", "name": "Deck"})
        self.assertTrue(prop("shareShown", s))
        self.assertFalse(prop("shareOn", s))
        self.assertEqual(prop("shareText", s), "Share with friends")   # says what a tap does (legal 05.12.)

    def test_shared_says_so(self):
        s = stub({"id": "d", "name": "Deck", "shared": True})
        self.assertTrue(prop("shareOn", s))
        self.assertEqual(prop("shareText", s), "Shared with friends")

    def test_tap_switches_and_takes_back(self):
        d = {"id": "d", "name": "Deck"}
        s = stub(d)
        B.toggleShare(s)
        s.page.set_shared.assert_called_once_with(d, True)
        d["shared"] = True
        s.page.set_shared.reset_mock()
        B.toggleShare(s)
        s.page.set_shared.assert_called_once_with(d, False)

    def test_outside_full_orbit_no_chip(self):
        s = stub({"id": "d", "name": "Deck", "shared": True}, full=False)
        self.assertFalse(prop("shareShown", s))                    # no chip, no hint (Oliver 05.12. 02:58)
        self.assertFalse(prop("shareOn", s))
        B.toggleShare(s)
        s.page.set_shared.assert_not_called()
        for gone in ("shareWhy", "shareFull", "ONLY_FULL"):
            self.assertFalse(hasattr(B, gone), gone)

    def test_friends_deck_has_no_chip(self):
        s = stub({"id": "d", "name": "Deck", "_friend": {"name": "Alex"}}, readonly=True)
        self.assertFalse(prop("shareShown", s))
        B.toggleShare(s)
        s.page.set_shared.assert_not_called()

    def test_tooltip_is_the_short_line(self):
        self.assertEqual(prop("shareTip", stub({"id": "d"})),
                         "Only your friends see it – name, format and cards. No prices, no notes.")


class TileLogicTest(unittest.TestCase):
    def deck_b(self, decks, full=True):
        b = types.SimpleNamespace(page=mock.Mock())
        b._deck = lambda i: decks[i] if 0 <= i < len(decks) else None
        b._share_full = lambda: full
        return b

    def test_tile_chip_switches(self):
        d = {"id": "a", "name": "A"}
        b = self.deck_b([d])
        qdecks.DecksBackend.toggleShared(b, 0)
        b.page.set_shared.assert_called_once_with(d, True)
        d["shared"] = True
        b.page.reset_mock()
        qdecks.DecksBackend.toggleShared(b, 0)
        b.page.set_shared.assert_called_once_with(d, False)

    def test_tile_chip_does_nothing_outside_full_orbit(self):
        b = self.deck_b([{"id": "a"}], full=False)
        qdecks.DecksBackend.toggleShared(b, 0)
        b.page.set_shared.assert_not_called()


class PlaceTest(unittest.TestCase):
    def test_no_switch_in_deck_info_any_more(self):
        for gone in ("_share_block", "SHARE_LINE", "SHARE_MORE"):
            self.assertFalse(hasattr(B, gone), gone)
        self.assertNotIn('"deckshare"', (ROOT / "ui/qdeckedit.py").read_text("utf-8"))

    def test_chip_beside_the_name(self):
        ed = (ROOT / "qml/components/DeckEditor.qml").read_text("utf-8")
        self.assertIn('objectName: "shareChip"', ed)
        self.assertIn("x: nameF.x + nameF.width + 12", ed)          # right after the name
        src = (ROOT / "ui/qdecks.py").read_text("utf-8")
        self.assertIn('"shareable": self._share_full()', src)
        self.assertIn('"shared": deck.get("shared") is True and self._share_full()', src)

    def test_tiles_stay_put_and_chips_alike(self):
        """Oliver 05.12. (DEV 0.9.13.102): tiles with small chips never move on hover; list chips in the bottom row
        like the decks; every tile chip 13 px / 26 high."""
        tile = (ROOT / "qml/components/DeckTile.qml").read_text("utf-8")
        self.assertNotIn("- 6 * t.hv", tile)                        # no lift
        self.assertIn("x: 10; y: 12 ", tile)
        self.assertIn("font.pixelSize: 13; font.bold: true; font.letterSpacing: 1.2", tile)
        self.assertIn("px: 13; height: 26; lit: !!t.d.shared", tile)
        trade = (ROOT / "qml/pages/TradePage.qml").read_text("utf-8")
        self.assertIn("y: tile.height - height - 12; height: 26", trade)   # bottom row
        self.assertNotIn("x: 10; y: 10; spacing: 6", trade)               # not on the picture any more
        self.assertEqual(trade.count("px: 13; height: 26"), 3)
        self.assertIn("px: 13; height: 26", (ROOT / "qml/components/BinderGrid.qml").read_text("utf-8"))

    def test_chip_reads_aloud_and_follows_the_look(self):
        chip = (ROOT / "qml/components/Chip.qml").read_text("utf-8")
        self.assertIn("Accessible.name: c.text", chip)
        self.assertNotIn("#ececec", chip)                          # was white on white in the light look
        self.assertNotIn("#dedede", chip)


QML = """
import QtQuick
import "file:///%s"
Window {
    width: 700; height: 500; visible: true
    DeckTile { objectName: "tile"; x: 10; y: 10; width: 330; height: 330 }
}
"""


class _Shell(QtCore.QObject):
    @QtCore.Slot(str, result=str)
    def text(self, s):
        return s

    @QtCore.Slot(str, float, float)
    def tip(self, text, x, y):
        pass


class TileTapTest(unittest.TestCase):
    """The real DeckTile.qml: a tap on the share chip switches and does NOT open the deck (Oliver 05.12. 02:59)."""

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
        QtQml.QQmlEngine.setObjectOwnership(cls.obj, QtQml.QQmlEngine.CppOwnership)   # no GC under the tests
        cls.win = shiboken6.wrapInstance(shiboken6.getCppPointer(cls.obj)[0], QtQuick.QQuickWindow)
        found, todo = {}, [cls.win.contentItem()]
        while todo:
            it = todo.pop()
            found.setdefault(it.objectName(), it)
            todo.extend(it.childItems())
        cls.tile, cls.chip = found["tile"], found["tileShare"]

    @classmethod
    def tearDownClass(cls):
        cls.obj.deleteLater()
        cls.app.processEvents()

    def setUp(self):
        self.opened, self.toggled = [], []
        on_open, on_share = (lambda half: self.opened.append(half)), (lambda: self.toggled.append(1))
        self.tile.open.connect(on_open)
        self.tile.shareToggled.connect(on_share)
        self.addCleanup(self.tile.open.disconnect, on_open)
        self.addCleanup(self.tile.shareToggled.disconnect, on_share)

    def deck(self, **kw):
        d = {"kind": "deck", "i": 1, "id": "a", "name": "Deck", "built": False, "fmt": "Commander", "count": "100",
             "price": "", "identity": "", "bracket": 0, "art": "", "crop": "", "folder": ""}
        d.update(kw)
        self.tile.setProperty("d", d)
        self.app.processEvents()

    def click(self, item):
        from PySide6 import QtTest
        p = item.mapToScene(QtCore.QPointF(item.width() / 2, item.height() / 2)).toPoint()
        QtTest.QTest.mouseClick(self.win, QtCore.Qt.LeftButton, QtCore.Qt.NoModifier, p)
        self.app.processEvents()

    def test_tap_on_chip_switches_and_does_not_open(self):
        self.deck(shareable=True, shared=False)
        self.assertTrue(self.chip.isVisible())
        self.assertEqual(self.chip.property("text"), "Share with friends")
        self.click(self.chip)
        self.assertEqual(self.toggled, [1])
        self.assertEqual(self.opened, [])

    def test_shared_reads_shared(self):
        self.deck(shareable=True, shared=True)
        self.assertEqual(self.chip.property("text"), "Shared with friends")
        self.assertTrue(self.chip.property("lit"))
        self.assertTrue(self.chip.property("fill"))                    # filled like BUILT (A3, Oliver 08.12.)
        self.assertEqual(self.chip.property("color").name(), self.chip.property("ink").name())

    def test_tap_on_the_tile_still_opens(self):
        self.deck(shareable=True, shared=False)
        p = self.tile.mapToScene(QtCore.QPointF(self.tile.width() / 2, 80)).toPoint()
        from PySide6 import QtTest
        QtTest.QTest.mouseClick(self.win, QtCore.Qt.LeftButton, QtCore.Qt.NoModifier, p)
        self.app.processEvents()
        self.assertEqual(self.opened, [-1])
        self.assertEqual(self.toggled, [])

    def test_outside_full_orbit_no_chip(self):
        self.deck(shareable=False, shared=False)
        self.assertFalse(self.chip.isVisible())


class GermanTest(unittest.TestCase):
    def test_words(self):
        from locales import de
        self.assertEqual(de.TEXTS["Share with friends"], "Mit Freunden teilen")
        self.assertEqual(de.TEXTS["Shared with friends"], "Mit Freunden geteilt")
        self.assertEqual(de.TEXTS[B.SHARE_TIP], "Nur deine Freunde sehen es – Name, Format und Karten. Keine Preise, keine Notizen.")
        self.assertEqual(de.TEXTS["Search decks …"], "Decks suchen …")
        self.assertEqual(de.TEXTS["Not built"], "Nicht gebaut")


if __name__ == "__main__":
    unittest.main()
