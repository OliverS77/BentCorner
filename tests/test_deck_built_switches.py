"""Decks overview, Built / Not built as two switches (Oliver 08.12.2026 via Gordon/lead, DEV round A4): both on from
the start (= all decks), each can be switched off on its own; both off shows no deck. Logic only (stand-in page).

    python -m unittest tests/test_deck_built_switches.py
"""
import types
import unittest

from collection import deckcore
from ui import qdecks

DECKS = [{"id": "a", "name": "Alpha", "built": True}, {"id": "b", "name": "Beta", "built": False}]


class SwitchTest(unittest.TestCase):
    def setUp(self):
        self.page = types.SimpleNamespace(built_filter="", query="")

        def set_filter(query=None, built=None):
            if built is not None:
                self.page.built_filter = built if built in ("built", "not", "none") else ""
        self.page.set_overview_filter = set_filter
        self.b = types.SimpleNamespace(page=self.page)

    def tap(self, k):
        qdecks.DecksBackend.setBuiltFilter(self.b, k)

    def shown(self):
        return [d["id"] for d in deckcore.filter_decks(DECKS, "", self.page.built_filter)]

    def test_both_on_at_start(self):
        self.assertEqual(self.page.built_filter, "")
        self.assertEqual(self.shown(), ["a", "b"])

    def test_each_off_on_its_own(self):
        self.tap("not")
        self.assertEqual(self.shown(), ["a"])          # only built
        self.tap("not")
        self.assertEqual(self.shown(), ["a", "b"])     # back on
        self.tap("built")
        self.assertEqual(self.shown(), ["b"])          # only not built

    def test_both_off_shows_none(self):
        self.tap("built")
        self.tap("not")
        self.assertEqual(self.page.built_filter, "none")
        self.assertEqual(self.shown(), [])
        self.tap("built")
        self.assertEqual(self.shown(), ["a"])

    def test_filter_kept_by_the_real_page(self):
        self.assertEqual(deckcore.filter_decks(DECKS, "alp", ""), DECKS[:1])
        self.assertEqual(deckcore.filter_decks(DECKS, "", "none"), [])


if __name__ == "__main__":
    unittest.main()
