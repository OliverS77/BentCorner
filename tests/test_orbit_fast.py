"""Orbit page faster (performance 30.11.2026, lead): the rail's folderInfo("offers") computes that one folder only, and
the binder count in the folder list comes without building the tiles (no card database in the main thread). The count
must equal the old one in every case (lead): empty, „+ New binder“, more than MAX_BINDERS, several games, empty or
broken binder files. The old count = the binderTiles without „new“, computed here with the real property.

    python -m unittest tests.test_orbit_fast
"""
import json
import pathlib
import tempfile
import types
import unittest
from unittest import mock

import games
from ui import qprofile, qtrade


def _b(i, slots=(), **kw):
    return {"id": f"b{i}", "name": f"B{i}", "slots": list(slots), "updated": i, **kw}


def backend(rows=None):
    pb = qprofile.ProfileBackend.__new__(qprofile.ProfileBackend)
    pb.ctrl = types.SimpleNamespace(settings={"binder_order": []})
    if rows is not None:
        pb._binder_files = lambda: list(rows)
    return pb


def old_count(pb):
    """The count before 30.11.: sum(1 for t in binderTiles if not new) – the real property, card database stubbed."""
    from cards import carddb, packs
    from net import relay
    with mock.patch.object(carddb, "cards_by_ids", lambda ids, game=None: {}), \
            mock.patch.object(qprofile.ProfileBackend, "_owned", lambda self, g, cur: {}), \
            mock.patch.object(qprofile.ProfileBackend, "_game_icon", staticmethod(lambda k: "")), \
            mock.patch.object(packs, "game_ready", lambda g: True), \
            mock.patch.object(relay, "posted", lambda *a: False):
        tiles = qprofile.ProfileBackend.binderTiles.fget(pb)
    return sum(1 for t in tiles if not t.get("new"))


class SameCount(unittest.TestCase):
    CASES = {
        "none": [],
        "one": [("mtg", _b(1))],
        "with cards and empty slots": [("mtg", _b(1, [None, {"sid": "x"}, {}, {"sid": "y"}])), ("mtg", _b(2))],
        "seven (+ New binder)": [("mtg", _b(i)) for i in range(7)],
        "exactly eight (no + New)": [("mtg", _b(i)) for i in range(8)],
        "more than eight": [("mtg", _b(i)) for i in range(13)],
        "several games": [("mtg", _b(1)), ("pokemon", _b(2)), ("lorcana", _b(3, shared=True)), ("yugioh", _b(4))],
        "several games, more than eight": [(g, _b(i)) for i in range(5) for g in ("mtg", "pokemon")],
    }

    def test_equal_to_the_old_count(self):
        for name, rows in self.CASES.items():
            with self.subTest(name):
                pb = backend(rows)
                self.assertEqual(pb.binder_count(), old_count(pb))

    def test_broken_entries_old_failed_new_counts_the_good_ones(self):
        rows = [("mtg", _b(1)), ("mtg", {"name": "no id"}), ("mtg", "not an object"), ("mtg", _b(2))]
        pb = backend(rows)
        with self.assertRaises(Exception):
            old_count(pb)                       # the whole list failed before
        self.assertEqual(pb.binder_count(), 2)

    def test_count_never_touches_the_card_database(self):
        from cards import carddb
        pb = backend([("mtg", _b(i, [{"sid": "x"}])) for i in range(3)])
        with mock.patch.object(carddb, "cards_by_ids", side_effect=AssertionError("no card database")):
            self.assertEqual(pb.binder_count(), 3)


class Files(unittest.TestCase):
    """The real _binder_files: empty or broken files of other games count nothing – also a file without an object."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = pathlib.Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def test_broken_files(self):
        # one case per other game, in order – no game named, so the public source (fewer games) runs it too
        cases = [json.dumps({"binders": [_b(9)]}), "{not json", "[1, 2]", json.dumps({"binders": {"a": 1}}), ""]
        texts = dict(zip([k for k, _n, _r in games.GAMES if k != "mtg"], cases))
        for g, t in texts.items():
            (self.root / g).mkdir()
            (self.root / g / "binders.json").write_text(t, "utf-8")
        ready = [(k, n, True) for k, n, _r in games.GAMES]
        from collection import binders
        with mock.patch.object(games, "GAMES", ready), mock.patch.object(games, "mine", lambda g: self.root / g), \
                mock.patch.object(games, "current", lambda: types.SimpleNamespace(key="mtg")), \
                mock.patch.object(binders, "load", lambda: [_b(1), _b(2)]):
            pb = backend()
            rows = pb._binder_files()
            self.assertEqual(sorted(b["id"] for _g, b in rows), ["b1", "b2", "b9"])
            self.assertEqual(pb.binder_count(), 3)
            self.assertEqual(pb.binder_count(), old_count(pb))


class FolderInfo(unittest.TestCase):
    """The rail's folderInfo("offers") computes only that folder – never the binder tiles."""

    def tp(self, pb):
        t = qtrade.TradeBackend.__new__(qtrade.TradeBackend)
        t.ctrl = types.SimpleNamespace(settings={}, shell=types.SimpleNamespace(backends={"profile": pb}))
        return t

    def test_offers_alone(self):
        from collection import offers
        pb = backend([("mtg", _b(1))])
        pb.binder_count = mock.Mock(side_effect=AssertionError("no binders for the offers count"))
        with mock.patch.object(offers, "load", lambda: [{"status": s} for s in ("sent", "done", "received")]), \
                mock.patch.object(qprofile.ProfileBackend, "binderTiles", property(lambda s: self.fail("tiles"))):
            info = self.tp(pb).folderInfo("offers")
        self.assertEqual(info["key"], "offers")
        self.assertEqual(info["count"], sum(1 for s in ("sent", "done", "received") if s in offers.OPEN))
        self.assertEqual(self.tp(pb).folderInfo("nope"), {})

    def test_same_dict_as_in_the_list(self):
        from collection import offers
        pb = backend([("mtg", _b(i)) for i in range(4)])
        t = self.tp(pb)
        with mock.patch.object(offers, "load", lambda: []), mock.patch.object(qtrade.trade, "lists", lambda k: [1, 2]):
            whole = {f["key"]: f for f in qtrade.TradeBackend.folders.fget(t) if f["key"] not in ("shared", "alarms")}
            for key, f in whole.items():
                self.assertEqual(t.folderInfo(key), f, key)
        self.assertEqual(whole["binders"]["count"], 4)


if __name__ == "__main__":
    unittest.main()
