"""„Counts as pack“ in the stats (DEV round 2, D5 – Oliver 08.12.2026 via Gordon/lead): out of „Pack types …“ (every
log), into one line at the top of the stats with the pack types to tick. The setting stays per type; the figures
follow at once – also with a filter picked by hand.

    python -m unittest tests/test_counts_as_pack.py
"""
import os
import pathlib
import types
import unittest

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

from tests.test_stats_packs import session  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[1]


def page(all_sessions, settings=None):
    from ui import statsview
    sp = statsview.StatsPage(settings=settings if settings is not None else {"hit": 10})
    sp.set_sessions(all_sessions)
    return sp


class CountsAsPack(unittest.TestCase):
    def setUp(self):
        self.boost = session([1.0, 3.0], [2.0, 14.0], kind="packs", started=1.0, pack_type="booster")
        self.deck = session([40.0], kind="packs", started=2.0, pack_type="commander")

    def test_ticking_a_type_counts_it(self):
        from cards import packtypes
        sp = page([self.boost, self.deck])
        self.assertFalse(packtypes.counts(sp.settings, "commander"))
        self.assertEqual(sp.selection()[0] & {"booster", "commander"}, {"booster"})
        sp.counts_toggled("commander", True)
        self.assertTrue(packtypes.counts(sp.settings, "commander"))
        self.assertIn("commander", sp.selection()[0])                 # the default filter follows
        sp.counts_toggled("booster", False)
        self.assertFalse(packtypes.counts(sp.settings, "booster"))
        self.assertNotIn("booster", sp.selection()[0])

    def test_a_filter_picked_by_hand_follows(self):
        sp = page([self.boost, self.deck], {"hit": 10, "stats_filter": {"types": ["booster"], "tags": []}})
        sp.counts_toggled("commander", True)
        self.assertEqual(sp.settings["stats_filter"]["types"], ["booster", "commander"])
        sp.counts_toggled("booster", False)
        self.assertEqual(sp.settings["stats_filter"]["types"], ["commander"])

    def test_the_line_lists_the_types_of_the_logs(self):
        from ui import qstats
        sp = page([self.boost, self.deck])
        back = qstats.StatsBackend(types.SimpleNamespace(stats_page=sp))
        line = back.countTypes
        self.assertEqual([(t["key"], t["on"]) for t in line], [("booster", True), ("commander", False)])
        back.setCounts("commander", True)
        self.assertEqual([t["on"] for t in back.countTypes], [True, True])

    def test_the_line_only_signals_real_changes(self):
        # a new list on every `changed` rebuilt the keys each time – offscreen runs hung in the incubator (08.12.)
        from ui import qstats
        sp = page([self.boost, self.deck])
        back = qstats.StatsBackend(types.SimpleNamespace(stats_page=sp))
        back.countTypes
        seen = []
        back.countsChanged.connect(lambda: seen.append(1))
        back._data()
        back._data()
        self.assertEqual(seen, [])
        back.setCounts("commander", True)
        self.assertEqual(len(seen), 1)

    def test_gone_from_pack_types_and_at_the_top_of_the_stats(self):
        dialogs = (ROOT / "ui/dialogs.py").read_text("utf-8")
        self.assertNotIn('ui.check(tr("counts as pack")', dialogs)
        qml = (ROOT / "qml/pages/StatsPage.qml").read_text("utf-8")
        self.assertIn('shell.text("Counts as pack:")', qml)
        self.assertIn("y: countRow.y + countRow.height", qml)            # the filter sits below the line
        from locales import de
        self.assertEqual(de.TEXTS["Counts as pack:"], "Zählt als Pack:")


if __name__ == "__main__":
    unittest.main()
