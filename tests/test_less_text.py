"""Weniger Text am PC (Oliver 16.11.2026, docs/entscheidungen/weniger-text.md): one short line, the full text of before
behind „More about it ›“ (ui/moretext.py) – and legal's three conditions (16.11.): the program log keeps „card names“
visible, coupling has no „jederzeit“, the full text stays word for word behind the fold.

    python -m unittest tests/test_less_text.py
"""
import pathlib
import unittest

from locales import de
from ui import moretext


class _UI:
    """Just enough of qform's ui to see what more() builds."""
    def note(self, t):
        return {"t": "note", "text": t}

    def label(self, t, **kw):
        return {"t": "label", "text": t}

    def button(self, text, fn, **kw):
        return {"t": "button", "text": text, "fn": fn}

    def stretch(self):
        return {"t": "stretch"}

    def row(self, items, **kw):
        return {"t": "row", "items": items}

    def col(self, items, **kw):
        return {"t": "col", "items": items}


def _texts(node):
    out = []
    if isinstance(node, dict):
        if node.get("t") in ("note", "label", "button"):
            out.append(node["text"])
        for c in node.get("items") or []:
            out += _texts(c)
    return out


def _src(path):
    return pathlib.Path(path).read_text("utf-8")


class MoreText(unittest.TestCase):
    def test_folds_open_in_place(self):
        ui, mem, calls = _UI(), {}, []
        node = moretext.more(ui, mem, "k", "short", "the full text", lambda: calls.append(1))
        self.assertEqual(_texts(node), ["short", "More about it ▾"])
        key = next(i for row in node["items"] if row["t"] == "row" for i in row["items"] if i["t"] == "button")
        key["fn"]()                                   # the key folds open – the page rebuilds, no pop-up
        self.assertEqual(calls, [1])
        self.assertTrue(moretext.is_open(mem, "k"))
        node = moretext.more(ui, mem, "k", "short", "the full text", lambda: None)
        self.assertEqual(_texts(node), ["short", "More about it ▴", "the full text"])

    def test_german_key(self):
        self.assertEqual(de.TEXTS["More about it"], "Mehr dazu")


class LegalWording(unittest.TestCase):
    LOG_EN = ("Helps with errors: send both files along. They contain folder paths, card names and device details – "
              "feel free to look first.")
    LOG_DE = ("Hilft bei Fehlern: beide Dateien mitschicken. Darin stehen Ordnerpfade, Kartennamen und Geräteangaben – "
              "schau gern vorher rein.")

    def test_program_log(self):
        src = _src("ui/qsetpages.py")
        self.assertIn(self.LOG_EN, src)
        self.assertEqual(de.TEXTS[self.LOG_EN], self.LOG_DE)
        # the full text of before, word for word, behind the fold
        self.assertIn("no keys, passwords or names of your friends. Have a look first if you like.", src)

    def test_updates(self):
        en = "Updates come signed from {host} – nothing is installed without your OK."
        self.assertIn(en, _src("ui/qsetpages.py"))
        self.assertEqual(de.TEXTS[en], "Updates kommen unterschrieben von {host} – installiert wird erst nach deinem OK.")
        self.assertIn("Nothing is installed without your consent.", _src("ui/qsetpages.py"))   # full text kept

    def test_coupling(self):
        from ui import joinui
        for (kind, other), en in joinui.SHORT.items():
            self.assertIn(en, de.TEXTS, en)
            self.assertNotIn("jederzeit", de.TEXTS[en])
            self.assertIn("zurückholen", de.TEXTS[en])
            self.assertNotIn("löschen", de.TEXTS[en])          # „delete“ only behind the fold
        self.assertEqual(de.TEXTS[joinui.SHORT[("took", "phone")]],
                         "Das Handy hat seinen Stand übernommen. Was hier war, liegt beiseite – du kannst es zurückholen.")
        self.assertEqual(de.TEXTS[joinui.SHORT[("here", "phone")]],
                         "Dieses Gerät übernimmt den Stand vom Handy. Was hier war, kannst du zurückholen.")
        # the full sentences of before stay (behind the fold)
        self.assertIn("set aside on this device only", _src("ui/joinui.py"))

    def test_profile(self):
        # legal 16.11. evening: one text for both places – tests/test_profile_text.py checks it word for word
        from system import userprofile
        self.assertIn("Others see your name and card back as soon as you send or accept a friend request.",
                      userprofile.WHO_SHORT)


class SameAsWeb(unittest.TestCase):
    def test_minigame_tab(self):
        import app
        row = next(r for r in app.SETTINGS_PAGES if r[0] == "game")
        self.assertEqual(row[2], "Minigame")
        self.assertEqual(de.TEXTS["Minigame"], "Minispiel")

    def test_import_first_line(self):
        from ui import importview
        self.assertEqual(importview.TABS[1][2], "Sammlung importieren")

    def test_every_new_line_translated(self):
        for path in ("ui/qsetpages.py", "ui/qimport.py", "ui/joinui.py", "ui/qtrade.py", "ui/statsview.py",
                     "ui/qlibrary.py", "ui/qstudio.py"):
            for line in _src(path).splitlines():
                for en in ("Higher = fewer mistakes, but slower.", "Each game has its own data.",
                           "Ideally two places: a USB stick and a cloud folder.",
                           "Card names in the color of their rarity.", "Your friend's file or a CSV."):
                    if en in line:
                        self.assertIn(en, de.TEXTS, en)


class BuildBeforeForm(unittest.TestCase):
    """performance 29.11.: the first build runs inside qform.Form(...) in the constructor, before .form exists –
    „More about it ›“ must not touch .form while building, only when pressed."""
    def _press(self, node):
        next(i for row in node["items"] if row["t"] == "row" for i in row["items"] if i["t"] == "button")["fn"]()

    def test_settings_page(self):
        from ui import qsetpages

        class B:
            state = {}
        b, calls = B(), []
        node = qsetpages._more(_UI(), b, "k", "short", "the full text")   # no b.form yet: must not raise
        b.form = type("F", (), {"soon": lambda self: calls.append(1)})()
        self._press(node)
        self.assertEqual(calls, [1])

    def test_import_page(self):
        from ui import qimport
        obj, calls = type("P", (), {})(), []
        node = qimport.ImportBackend._more(obj, _UI(), "k", "short", "the full text")
        obj.form = type("F", (), {"soon": lambda self: calls.append(1)})()
        self._press(node)
        self.assertEqual(calls, [1])


if __name__ == "__main__":
    unittest.main()
