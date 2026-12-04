"""Light look: rich text with fixed dark-look colors (Deck info: bracket, reasons, value line) got almost white on white
(library 04.12.2026, labs/_library/hellfix/PUNKT.md). In the light look the html gets the same redirection drawing gets
(ui/look._color_map); Gray and Neon stay exactly as they were; content colors (mana, rarities) never change.

    python -m unittest tests/test_light_html.py
"""
import unittest
from unittest import mock

from ui import look

HTML = ("<span style='color:#62f2ff'>Bracket</span><span style='color:#ffb347'>4</span>"
        "<span style='color:#eef1ff'>Optimized</span><ul style='color:#aab1c8'><li>x</li></ul>"
        "<span style='color:#ff0000'>mana</span><span style='color:#EEF1FF'>upper</span><b style='color:#eef1ffaa'>")


class LightHtml(unittest.TestCase):
    def with_look(self, name):
        cfg = dict(look.cfg, look=name, colors={})
        p = mock.patch.object(look, "cfg", cfg)
        p.start()
        self.addCleanup(p.stop)
        self.addCleanup(look._build_color_map)   # back to whatever the module had
        look._build_color_map()

    def test_light_uses_the_looks_colors(self):
        self.with_look("hell")
        out = look.themed_html(HTML)
        self.assertIn("color:" + look.LIGHT["text"], out)            # #eef1ff -> dark text
        self.assertIn("color:" + look.LIGHT["text2"], out)           # the reasons
        self.assertIn("color:" + look.LIGHT["accent"], out)          # the heading
        self.assertIn("color:" + look.LIGHT["amber"], out)           # the bracket number
        self.assertIn("color:#ff0000", out)                           # content colors stay
        self.assertNotIn("#eef1ff'", out.lower())                     # upper case too
        self.assertIn("#eef1ffaa", out)                               # not a 6-digit color: untouched

    def test_gray_and_neon_unchanged(self):
        for name in ("grau", "neon"):
            self.with_look(name)
            self.assertEqual(look.themed_html(HTML), HTML, name)

    def test_form_labels_get_it(self):
        from ui import qform
        self.with_look("hell")
        node = qform.Form.__new__(qform.Form)
        lab = qform.Form.label(node, "<span style='color:#eef1ff'>x</span>") if hasattr(qform.Form, "label") else None
        if lab is None:   # the ui object of qform
            ui = next(v for v in vars(qform).values() if isinstance(v, type) and hasattr(v, "consent"))
            lab = ui.label(ui.__new__(ui), "<span style='color:#eef1ff'>x</span>")
        self.assertIn(look.LIGHT["text"], lab["html"])
        self.with_look("grau")
        ui = next(v for v in vars(qform).values() if isinstance(v, type) and hasattr(v, "consent"))
        lab = ui.label(ui.__new__(ui), "<span style='color:#eef1ff'>x</span>")
        self.assertIn("#eef1ff", lab["html"])
