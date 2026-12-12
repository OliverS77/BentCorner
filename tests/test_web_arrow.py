"""↗ rule (Oliver 10.12.2026 via Gordon/lead): every link out of the app (http/https, mailto) ends in " ↗"; never › or →.
Links inside the app stay without. Checks the central helper, the labels and consent lines, and every button in the
source that opens the browser."""
import os
import pathlib
import re
import unittest

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

from PySide6 import QtCore  # noqa: E402

from system import orbit  # noqa: E402
from ui import qform, textsafe  # noqa: E402

_app = QtCore.QCoreApplication.instance() or QtCore.QCoreApplication([])
ROOT = pathlib.Path(__file__).resolve().parents[1]
ARROW = " ↗"
# Buttons that open the browser and are someone else's open work – remove the entry when it has its ↗.
OPEN = {"SERVER_MORE"}   # Settings › Backup „What is on the server“: library sets ↗ in its rebuild (lead 10.12.)


def links(h):
    """[(href, inner)] of every <a> in h."""
    return re.findall(r"""<a\b[^<>]*\bhref\s*=\s*["']?([^"' >]+)[^<>]*>(.*?)</a\s*>""", h, re.I | re.S)


def check_out(test, h):
    for href, inner in links(h):
        if re.match(r"(?i)https?://|mailto:", href):
            test.assertTrue(inner.endswith(ARROW) or inner.endswith("&nbsp;↗"), (href, inner))
            test.assertNotRegex(inner, "[›→]", (href, inner))


class WebArrowsTest(unittest.TestCase):
    def test_helper(self):
        w = textsafe.web_arrows
        self.assertEqual(w("<a href='https://x'>terms ›</a>"), "<a href='https://x'>terms" + ARROW + "</a>")
        self.assertEqual(w('<a href="mailto:a@b">a@b</a>'), '<a href="mailto:a@b">a@b' + ARROW + "</a>")
        self.assertEqual(w("<a href='http://x'>X&nbsp;↗</a>"), "<a href='http://x'>X&nbsp;↗</a>")  # once
        self.assertEqual(w("<a href='https://x'>A →</a>"), "<a href='https://x'>A" + ARROW + "</a>")
        for inside in ("<a href='approx:3'>~</a>", "<a href='bc-artist:x'>X</a>", "<a href='value1'>5 €</a>"):
            self.assertEqual(w(inside), inside)
        self.assertEqual(w(w("<a href='https://x'>X</a>")), w("<a href='https://x'>X</a>"))

    def test_labels_and_consent(self):
        terms = orbit.TERMS_LINE.replace("{url}", "https://bentcorner.app/nutzung.html")
        mail = 'Write to <a href="mailto:a@b">a@b</a>.'
        src = "Data from <a href='https://scryfall.com'>Scryfall</a> and <a href='https://tcgdex.dev'>TCGdex</a>."
        f = qform.Form(lambda ui: ui.col([ui.label(terms), ui.label(mail), ui.label(src, rich=True),
                                          ui.consent("13+", False, lambda on: None, head=terms)]))
        f.refresh()
        seen = 0
        for v in f._vals.values():
            for key in ("html", "head"):
                if isinstance(v.get(key), str) and "<a" in v[key]:
                    check_out(self, v[key])
                    seen += 1
        self.assertEqual(seen, 4)

    def test_orbit_slider_links(self):
        """The Orbit slider (Settings › Friends & privacy) builds – a NameError here left that page showing the
        section before it (lead 10.12., DEV .147) – and its terms / privacy links end in ↗."""
        f = qform.Form(lambda ui: ui.col([ui.orbit(1, lambda i: None, compact=True)]))
        f.refresh()
        nodes = [v for v in f._vals.values() if isinstance(v, dict) and "terms" in v]
        self.assertEqual(len(nodes), 1)
        for key in ("terms", "privacy"):
            self.assertIn("<a", nodes[0][key])
            check_out(self, nodes[0][key])

    def test_privacy_page_builds_with_the_real_form(self):
        """Settings › Friends & privacy through the real qform (the page tests use a stub ui, so they never ran
        qform.orbit), with the account on and in Full Orbit: no error, the slider is there."""
        import types
        from unittest import mock
        from ui import qsetpages

        class Ctrl:
            settings = {"orbit": "full", "relay": {"on": True}, "sync_backup": True}

            def settings_changed(self):
                pass
        b = types.SimpleNamespace(ctrl=Ctrl(), visit=1, state={}, form=types.SimpleNamespace(soon=lambda: None))
        built = []

        def build(ui):
            node = qsetpages.page_privacy(ui, b)
            built.append(node)
            return node
        with mock.patch("collection.syncrun.available", lambda: True),                 mock.patch("net.relay.enabled", lambda s: True),                 mock.patch.object(qsetpages, "_scan_data_group", lambda ui, ctrl: ui.col([])),                 self.assertNoLogs("ui.qform", level="ERROR"):
            f = qform.Form(build)
            f.refresh()
        self.assertTrue(built)   # the page came back (a Form may build more than once)
        self.assertTrue(any(isinstance(v, dict) and "terms" in v for v in f._vals.values()))

    def test_every_browser_button_says_so(self):
        """ui.button / ui.tag whose action opens the web (_web, web(…), openUrl with a URL) carry WEB_ARROW."""
        bad = []
        for p in list((ROOT / "ui").glob("*.py")) + list((ROOT / "net").glob("*.py")):
            for n, line in enumerate(p.read_text("utf-8").splitlines(), 1):
                if re.search(r"ui\.(button|tag)\(", line) and re.search(r"\b_?web\(|openUrl\(QtCore\.QUrl\((?!\.fromLocal)", line):
                    if "WEB_ARROW" not in line and not any(o in line for o in OPEN):
                        bad.append(f"{p.name}:{n}: {line.strip()[:100]}")
        self.assertEqual(bad, [])

    def test_ask_buttons_to_the_web(self):
        """The Full Orbit question's privacy/terms buttons open the website."""
        src = (ROOT / "net" / "relay_ctl.py").read_text("utf-8")
        for key in ("privacy", "terms"):
            m = re.search(r'\("%s", (tr\([^)]*\)[^,]*),' % key, src)
            self.assertIsNotNone(m, key)
            self.assertIn("WEB_ARROW", m.group(1))


if __name__ == "__main__":
    unittest.main()
