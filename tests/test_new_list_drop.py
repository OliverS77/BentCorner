"""„Name of the new list“ (Oliver 05.12.2026 via Gordon): the game and private/shared are two dropdowns (DropList,
like „Commander ▾“ in the deck) – no rows of keys that get cut off. The same for a new binder's game and the new
list in the library's list panel. Defaults stay: the open game, private. Reads the QML only.

    python -m unittest tests/test_new_list_drop.py
"""
import pathlib
import re
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]


def block(src, name):
    """The DropList block that carries objectName `name` (up to its closing brace at the same indent)."""
    i = src.index(f'objectName: "{name}"')
    start = src.rindex("DropList {", 0, i)
    indent = src.rindex("\n", 0, start) + 1
    pad = start - indent
    end = re.search(r"\n" + " " * pad + r"\}", src[start:]).end() + start
    return src[start:end]


class NewListDropTest(unittest.TestCase):
    def test_new_list_tile(self):
        src = (ROOT / "qml/pages/TradePage.qml").read_text("utf-8")
        game = block(src, "newListGame")
        self.assertIn("current: tc.newGame", game)
        self.assertIn("tl.listGames.length > 1", game)                   # one game: no choice
        self.assertIn("g.tip || g.text", game)                           # the full game name, not MTG/PKM
        self.assertIn("width: Math.min(implicitWidth, tAsk.width - 28)", game)   # never wider than the tile
        share = block(src, "newListShare")
        self.assertIn('current: tc.newShared ? "s" : "p"', share)
        self.assertIn("tc.newGame = tp.gameKey; tc.newShared = false", src)   # defaults: open game, private
        self.assertNotIn("items: tl.listGames; current: tc.newGame", src)     # the old key row is gone

    def test_new_binder_and_list_panel(self):
        binder = (ROOT / "qml/components/BinderGrid.qml").read_text("utf-8")
        self.assertIn("current: nask.game", block(binder, "newBinderGame"))
        self.assertNotIn("items: g.pp.binderGames; current: nask.game", binder)
        panel = (ROOT / "qml/components/ListsPanel.qml").read_text("utf-8")
        self.assertIn('current: rowAsk.shared ? "s" : "p"', block(panel, "newListShare"))


if __name__ == "__main__":
    unittest.main()
