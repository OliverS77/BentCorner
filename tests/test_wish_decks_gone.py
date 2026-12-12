"""Wishlists (Oliver 08.12.2026 via Gordon/lead, DEV round A6): the switch „Missing cards of my decks count as wishes“
is gone – the deck puts its missing cards on a wishlist itself, so only the lists count as wishes (a stored old
"wish_decks" setting no longer matters). The list tile shows Magic's art crop like the deck tile, only with the
credit line (legal 16.11.).

    python -m unittest tests/test_wish_decks_gone.py
"""
import pathlib
import types
import unittest
from unittest import mock

from ui import tradeview

ROOT = pathlib.Path(__file__).resolve().parents[1]


class SwitchGoneTest(unittest.TestCase):
    def test_no_switch_on_the_page(self):
        src = (ROOT / "qml/pages/TradePage.qml").read_text("utf-8")
        self.assertNotIn("Missing cards of my decks count as wishes", src)
        self.assertNotIn("wishDecks", src)

    def test_deck_cards_no_longer_wanted(self):
        page = types.SimpleNamespace(ctrl=types.SimpleNamespace(settings={"wish_decks": True},
                                                                collection=types.SimpleNamespace(items=[])))
        page.owned_names = lambda: {}
        page.deck_missing = mock.Mock(return_value={"Sol Ring": {"need": 1}})
        with mock.patch.object(tradeview.trade, "wishes", return_value=[{"name": "Opt", "count": 2}]):
            out = tradeview.TradePage.all_wanted(page)
        self.assertEqual(out, {"Opt": 2})
        page.deck_missing.assert_not_called()


class ListTileCropTest(unittest.TestCase):
    def test_tile_like_the_deck_tile(self):
        src = (ROOT / "qml/pages/TradePage.qml").read_text("utf-8")
        self.assertIn('objectName: "listCrop"', src)
        self.assertIn('objectName: "listCreditBand"', src)
        self.assertIn("PreserveAspectCrop", src)
        self.assertIn('(tc.modelData.crop || "") !== "" && (tc.modelData.credit || "") !== ""', src)   # never without credit
        py = (ROOT / "ui/qtrade.py").read_text("utf-8")
        self.assertIn('"crop": DecksBackend._crop(row), **art_credit(', py)


if __name__ == "__main__":
    unittest.main()
