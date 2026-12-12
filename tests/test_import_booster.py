"""An import booked as Booster (Oliver 05.12.2026 via Gordon/lead): „Origin: Import · Booster“ in the import window and
the log detail, with Booster an optional „Number of boosters“. No new data format: Booster = kind "cards" + the
import's own pack_type "import" + info "boosters". Import: not in the stats (as before). Booster: counts like scanning
cards (value, cards, biggest hit), not in the pack figures; with a number also Ø per pack (value / number).
The switch travels with the logs sync (synclogs explode → implode) and goes back to Import as well.

    python -m unittest tests/test_import_booster.py
"""
import json
import unittest

from collection import sessions, synclogs
from scanner import core
from tests.test_logsum import scan_log


def imported(sid="import_1", names=("A", "B", "C"), when=1793600000.0, price=2.0):
    log = scan_log(sid, list(names), when)
    for e in log["packs"][0]["cards"]:
        e["price"] = price
    log["packs"][0]["type"] = "import"
    log["info"] = {"title": "Import: Test", "import": True, "kind": "import", "pack_type": "import"}
    return log


def with_stats(log):
    log = dict(log)
    log["stats"] = core.session_stats(log["packs"], log["info"])
    return log


class OriginTest(unittest.TestCase):
    def test_import_booster_and_back(self):
        info = imported()["info"]
        self.assertEqual(sessions.import_origin(info), "import")
        self.assertTrue(sessions.set_import_origin(info, "booster", "6"))
        self.assertEqual(info, {"title": "Import: Test", "kind": "cards", "pack_type": "import", "boosters": 6})
        self.assertEqual(sessions.import_origin(info), "booster")
        self.assertTrue(sessions.set_import_origin(info, "booster", ""))      # the number may stay empty
        self.assertNotIn("boosters", info)
        self.assertTrue(sessions.set_import_origin(info, "import"))           # back to Import
        self.assertEqual(info, {"title": "Import: Test", "kind": "import", "pack_type": "import", "import": True})

    def test_only_imports_switch(self):
        for info in ({"kind": "cards"}, {"kind": "packs", "pack_type": "booster"}, {}, {"kind": "manual"},
                     {"kind": "singles", "pack_type": "trade"}):
            with self.subTest(info):
                before = dict(info)
                self.assertEqual(sessions.import_origin(info), "")
                self.assertFalse(sessions.set_import_origin(info, "booster", "3"))
                self.assertEqual(info, before)

    def test_number_field(self):
        for text, n in (("6", 6), (" 12 ", 12), ("", None), ("0", None), ("abc", None), (None, None), ("3 Packs", 3)):
            self.assertEqual(sessions.boosters_of(text), n, text)


class StatsTest(unittest.TestCase):
    """The figures before and after switching (3 cards × 2 € = 6 €)."""

    def test_import_not_in_the_stats(self):
        log = with_stats(imported())
        self.assertFalse(sessions.counts_in_stats(log))
        self.assertFalse(sessions.counts_for_packs(log))
        self.assertEqual(sessions.booster_count(log), 0)

    def test_booster_without_number(self):
        log = imported()
        sessions.set_import_origin(log["info"], "booster", "")
        log = with_stats(log)
        self.assertTrue(sessions.counts_in_stats(log))       # value, cards, biggest hit
        self.assertFalse(sessions.counts_for_packs(log))     # not in pack by pack / best pack
        self.assertEqual(log["stats"]["packs"], 0)
        self.assertEqual(log["stats"]["total"], 6.0)
        self.assertEqual(log["stats"]["biggest_hit"]["price"], 2.0)
        self.assertEqual(sessions.booster_count(log), 0)     # no Ø per pack from it

    def test_booster_with_number_joins_per_pack(self):
        log = imported()
        sessions.set_import_origin(log["info"], "booster", "3")
        log = with_stats(log)
        self.assertTrue(sessions.counts_in_stats(log))
        self.assertFalse(sessions.counts_for_packs(log))
        self.assertEqual(log["stats"]["packs"], 0)           # pack figures: still without it
        self.assertEqual(sessions.booster_count(log), 3)
        # Ø per pack as the stats page counts it: (packs' value + booster value) / (packs + boosters)
        pk = scan_log("s1", ["X", "Y"], 1793600500.0)
        pk["info"] = {"kind": "packs"}
        pk = with_stats(pk)                                  # 1 pack, 2 €
        logs = [pk, log]
        pk_s = [s for s in logs if sessions.counts_for_packs(s)]
        n = sum(s["stats"]["packs"] for s in pk_s) + sum(sessions.booster_count(s) for s in logs)
        t = sum(s["stats"]["total"] for s in pk_s) + sum(s["stats"]["total"] for s in logs if sessions.booster_count(s))
        self.assertEqual((n, t), (4, 8.0))
        self.assertEqual(t / n, 2.0)

    def test_back_to_import_leaves_the_stats(self):
        log = imported()
        sessions.set_import_origin(log["info"], "booster", "3")
        sessions.set_import_origin(log["info"], "import")
        log = with_stats(log)
        self.assertFalse(sessions.counts_in_stats(log))
        self.assertEqual(sessions.booster_count(log), 0)


class SyncTest(unittest.TestCase):
    """A switched log arrives with the right kind on the other device (synclogs explode → implode)."""

    def arrive(self, log):
        view = synclogs.explode([log], [], [])
        changed, _d, _b = synclogs.implode([], [], [], view)
        return view["logs"][log["id"]], changed[log["id"]]

    def test_booster_arrives(self):
        log = imported()
        sessions.set_import_origin(log["info"], "booster", "4")
        head, there = self.arrive(log)
        self.assertEqual(head["kind"], "cards")                   # what the web gets as the log's kind
        self.assertEqual(json.loads(head["info"])["boosters"], 4)
        self.assertEqual(json.loads(head["info"])["pack_type"], "import")
        self.assertEqual(sessions.import_origin(there["info"]), "booster")
        self.assertEqual(sessions.booster_count(there), 4)
        self.assertTrue(sessions.counts_in_stats(with_stats(there)))

    def test_switch_back_arrives_as_import(self):
        log = imported()
        sessions.set_import_origin(log["info"], "booster", "4")
        _head, there = self.arrive(log)
        sessions.set_import_origin(there["info"], "import")       # switched back on the other device
        head, here = self.arrive(there)
        self.assertEqual(head["kind"], "import")
        self.assertEqual(sessions.import_origin(here["info"]), "import")
        self.assertNotIn("boosters", here["info"])
        self.assertFalse(sessions.counts_in_stats(with_stats(here)))

    def test_switching_changes_the_synced_log(self):
        log = imported()
        before = synclogs.explode([log], [], [])["logs"][log["id"]]
        sessions.set_import_origin(log["info"], "booster", "2")
        after = synclogs.explode([log], [], [])["logs"][log["id"]]
        self.assertFalse(synclogs.same(before, after))            # the other device sees the change


class ListRowTest(unittest.TestCase):
    """The log list (lead 05.12.): such a log is listed as „Booster“, Packs shows N if given – display only."""

    def test_kind_booster(self):
        from ui import qsessions
        cat = qsessions.SessionsBackend._cat
        self.assertEqual(cat({"kind": "cards", "booster": True}), "scan")      # the „Booster“ filter and text
        self.assertEqual(cat({"kind": "cards"}), "cards")
        self.assertEqual(cat({"kind": "import", "imp": True}), "import")

    def test_packs_column(self):
        import pathlib
        src = (pathlib.Path(__file__).resolve().parents[1] / "app.py").read_text("utf-8")
        self.assertIn('str(sessions.booster_count(s)) if booster and sessions.booster_count(s) else "–"', src)


class EditLogKeyTest(unittest.TestCase):
    def test_no_greyed_key(self):
        """Oliver 05.12. had a greyed „Edit cards“ beside the origin; DEV round 08.12. B5 (lead): gone – every log the
        same keys, nothing greyed; real card editing is in the BACKLOG."""
        import pathlib
        src = (pathlib.Path(__file__).resolve().parents[1] / "ui/qsessions.py").read_text("utf-8")
        self.assertNotIn('ui.button(tr("Edit cards")', src)
        self.assertNotIn('tip=tr("Coming later")', src)


if __name__ == "__main__":
    unittest.main()
