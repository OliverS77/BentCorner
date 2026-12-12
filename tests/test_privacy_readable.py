"""Friends & privacy: texts bigger and brighter (Oliver 08.12.2026 via Gordon/lead, DEV round A9). Every plain label of
the page gets 15 px and one step brighter (grey -> "soft", normal -> "bright"); titles, bold and sized texts stay.

    python -m unittest tests/test_privacy_readable.py
"""
import inspect
import pathlib
import unittest

from ui import qsetpages

ROOT = pathlib.Path(__file__).resolve().parents[1]


def label(**kw):
    n = {"t": "label", "html": "x", "color": "", "bold": False, "big": False, "px": 0}
    n.update(kw)
    return n


class ReadableTest(unittest.TestCase):
    def test_plain_labels_bigger_and_brighter(self):
        tree = {"t": "col", "items": [label(color="gray"), {"t": "group", "items": [label(), label(color="#ff0000")]},
                                      label(bold=True), label(big=True), label(px=11, color="gray")]}
        qsetpages._readable(tree)
        grey, (plain, red), bold, big, small = tree["items"][0], tree["items"][1]["items"], *tree["items"][2:]
        self.assertEqual((grey["px"], grey["color"]), (qsetpages.READ_PX, "soft"))
        self.assertEqual((plain["px"], plain["color"]), (qsetpages.READ_PX, "bright"))
        self.assertEqual(red["color"], "#ff0000")                  # an own colour stays
        self.assertEqual((bold["px"], big["px"], small["px"]), (0, 0, 11))
        self.assertEqual(small["color"], "gray")
        self.assertEqual(qsetpages.READ_PX, 15)

    def test_only_this_page(self):
        self.assertIn("return _readable(ui.col(", inspect.getsource(qsetpages.page_privacy))
        self.assertEqual(inspect.getsource(qsetpages).count("_readable(ui."), 1)

    def test_mirror_knows_the_colours(self):
        src = (ROOT / "qml/components/MirrorNode.qml").read_text("utf-8")
        self.assertIn('n.nv.color === "soft" ? T.text2', src)
        self.assertIn('n.nv.color === "bright" ? T.text', src)


if __name__ == "__main__":
    unittest.main()
