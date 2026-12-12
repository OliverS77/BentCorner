"""Deck tile, Magic (Oliver via Gordon 16.11., legal's rules): Scryfall's art crop of the cover card fills the upper
part – ONLY with the credit line „Illus. {name} · © Wizards of the Coast“ (short „© WotC · Ill. {name}“, the name never
cut, more than two artists: the first + „et al.“) in its own band under the art. No artist, another game, no Scryfall
address or the crop does not load: the whole card as before (legal 15.11.). The crop is not card-shaped: no rounded
corners.

    python -m unittest tests/test_deck_artcrop.py
"""
import os
import tempfile
import time
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

from PySide6 import QtCore

from ui import qdecks, quickimages

URL = "https://cards.scryfall.io/normal/front/a/b/ab12.jpg?1700000000"


def _row(**kw):
    r = {"id": "ab12", "artist": "Rebecca Guay", "img_normal": URL, "set_code": "lea", "number": "1"}
    r.update(kw)
    return r


class Credit(unittest.TestCase):
    def test_one_two_many_none(self):
        self.assertEqual(qdecks.art_credit("Rebecca Guay"),
                         {"credit": "Illus. Rebecca Guay · © Wizards of the Coast",
                          "creditShort": "© WotC · Ill. Rebecca Guay"})
        self.assertEqual(qdecks.art_credit("A One & B Two")["credit"], "Illus. A One & B Two · © Wizards of the Coast")
        self.assertEqual(qdecks.art_credit("A & B & C")["creditShort"], "© WotC · Ill. A et al.")
        for none in ("", None, "  "):
            self.assertEqual(qdecks.art_credit(none), {"credit": "", "creditShort": ""})


class Crop(unittest.TestCase):
    def crop(self, row, game="mtg"):
        g = SimpleNamespace(key=game, images_off=False)
        with mock.patch("games.current", lambda: g), \
                mock.patch.object(quickimages, "register", lambda *a, **kw: (a, kw)) as _:
            return qdecks.DecksBackend._crop(row)

    def test_magic_with_artist(self):
        (key, local, url, cache), kw = self.crop(_row())
        self.assertEqual(key, "ab12_art")
        self.assertIsNone(local)
        self.assertEqual(url, "https://cards.scryfall.io/art_crop/front/a/b/ab12.jpg?1700000000")
        self.assertEqual(cache.name, "ab12_art.jpg")
        self.assertEqual(kw, {"flat": True})

    def test_never_without_the_line(self):
        self.assertEqual(self.crop(_row(artist="")), "")
        self.assertEqual(self.crop(_row(artist=None)), "")
        self.assertEqual(self.crop(None), "")

    def test_other_games_and_other_sources(self):
        self.assertEqual(self.crop(_row(), game="pokemon"), "")
        self.assertEqual(self.crop(_row(img_normal="https://example.org/normal/x.jpg")), "")
        self.assertEqual(self.crop(_row(img_normal=None)), "")


class Flat(unittest.TestCase):
    """The art crop keeps its corners (the card images are rounded once while loading)."""

    def test_flat_key_is_not_rounded(self):
        from PySide6 import QtGui, QtWidgets
        _app = QtWidgets.QApplication.instance() or QtWidgets.QApplication([])  # noqa: F841
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "x.png"
            img = QtGui.QImage(200, 140, QtGui.QImage.Format_ARGB32)
            img.fill(QtGui.QColor("red"))
            img.save(str(p))
            g = SimpleNamespace(key="mtg", images_off=False)
            with mock.patch("games.current", lambda: g), mock.patch.object(quickimages, "ROUND_DIR", None),                     mock.patch("games.offswitch.images_locked", lambda key: False):
                quickimages.register("t_flat", p, flat=True)
                quickimages.register("t_round", p)
                self.addCleanup(lambda: [quickimages._sources.pop(k, None) for k in ("t_flat", "t_round")])
                self.addCleanup(quickimages._flat.discard, "t_flat")
                flat, rnd = quickimages._load("t_flat", 0), quickimages._load("t_round", 0)
            self.assertEqual(flat.pixelColor(0, 0).alpha(), 255)
            self.assertEqual(rnd.pixelColor(0, 0).alpha(), 0)


QML = """
import QtQuick
import "file:///%s"
Window {
    width: 700; height: 500; visible: true
    DeckTile { objectName: "tile"; width: 330; height: 330 }
}
"""


class _Shell(QtCore.QObject):
    @QtCore.Slot(str, result=str)
    def text(self, s):
        return s


class Tile(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
        import shiboken6
        from PySide6 import QtGui, QtQml, QtQuick, QtWidgets
        from ui import quickui
        cls.app = QtWidgets.QApplication.instance() or QtWidgets.QApplication([])
        cls.tmp = tempfile.TemporaryDirectory()
        cls.png = Path(cls.tmp.name) / "art.png"
        img = QtGui.QImage(240, 175, QtGui.QImage.Format_RGB32)
        img.fill(QtGui.QColor("#335577"))
        img.save(str(cls.png))
        cls.engine = QtQml.QQmlEngine()
        cls.shell = _Shell()
        cls.engine.rootContext().setContextProperty("T", quickui.palette())
        cls.engine.rootContext().setContextProperty("shell", cls.shell)
        comp = QtQml.QQmlComponent(cls.engine)
        comp.setData((QML % quickui.qml_dir().joinpath("components").as_posix()).encode("utf-8"), QtCore.QUrl())
        cls.obj = comp.create()
        assert cls.obj is not None, [e.toString() for e in comp.errors()]
        cls.win = shiboken6.wrapInstance(shiboken6.getCppPointer(cls.obj)[0], QtQuick.QQuickWindow)
        found, todo = {}, [cls.win.contentItem()]
        while todo:
            it = todo.pop()
            found.setdefault(it.objectName(), it)
            todo.extend(it.childItems())
        cls.tile, cls.band, cls.text = found["tile"], found["creditBand"], found["creditText"]

    @classmethod
    def tearDownClass(cls):
        try:
            cls.win.close()
        except RuntimeError:   # (already gone with its engine)
            pass
        cls.tile = cls.band = cls.text = cls.win = None
        del cls.obj
        cls.tmp.cleanup()

    def show(self, width=330, **d):
        base = {"kind": "deck", "name": "Elves", "art": "", "crop": QtCore.QUrl.fromLocalFile(str(self.png)).toString()}
        base.update(qdecks.art_credit("Rebecca Guay"))
        base.update(d)
        self.tile.setWidth(width)
        self.tile.setProperty("d", base)
        end = time.monotonic() + 0.8
        while time.monotonic() < end:
            self.app.processEvents()
            time.sleep(0.01)

    def test_crop_with_the_long_line(self):
        self.show(width=640)   # (offscreen fonts run wide)
        self.assertTrue(self.band.isVisible())
        self.assertEqual(self.text.property("text"), "Illus. Rebecca Guay · © Wizards of the Coast")
        self.assertGreaterEqual(self.text.property("font").pixelSize(), 10)

    def test_narrow_tile_short_line_name_whole(self):
        self.show(width=170)
        self.assertTrue(self.band.isVisible())
        self.assertEqual(self.text.property("text"), "© WotC · Ill. Rebecca Guay")

    def test_no_line_no_crop(self):
        self.show(credit="", creditShort="")
        self.assertFalse(self.band.isVisible())

    def test_load_error_whole_card(self):
        self.show(crop=QtCore.QUrl.fromLocalFile(str(Path(self.tmp.name) / "missing.png")).toString())
        self.assertFalse(self.band.isVisible())


if __name__ == "__main__":
    unittest.main()
