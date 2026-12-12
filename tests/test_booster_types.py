"""A log booked as Booster of any pack type (lead/Gordon 05.12.2026): scan logs of cards and imports get „Cards“ resp.
„Import“ + every pack type of the normal list, with an optional number. The type goes to info["booster_type"] (only
when it isn't Booster); pack_type and the pack's type stay – back to Cards / Import is the log exactly as before.
.105/.107 logs without a type are read as Booster, saving them unchanged writes nothing. A type that doesn't count as a
pack (a Precon …) doesn't count in Ø per pack – like real packs. The sync carries it in info, kind stays.

    python -m unittest tests/test_booster_types.py
"""
import copy
import json
import unittest

from collection import sessions, synclogs
from scanner import core
from tests.test_logsum import scan_log


def cards_log(sid="s_cards"):
    log = scan_log(sid, ["A", "B", "C"], 1793600000.0)
    for e in log["packs"][0]["cards"]:
        e["price"] = 2.0
    log["packs"][0]["type"] = "booster"
    log["info"] = {"title": "Scan", "kind": "cards", "pack_type": "booster"}
    return log


def import_log(sid="import_1"):
    log = cards_log(sid)
    log["packs"][0]["type"] = "import"
    log["info"] = {"title": "Import: Test", "import": True, "kind": "import", "pack_type": "import"}
    return log


def with_stats(log):
    log = dict(log)
    log["stats"] = core.session_stats(log["packs"], log["info"])
    return log


class RoundTripTest(unittest.TestCase):
    def test_scan_log_there_and_back_is_the_same(self):
        log = cards_log()
        before = copy.deepcopy(log)
        self.assertTrue(sessions.set_scan_origin(log["info"], "booster", "4", "collector"))
        self.assertEqual(log["info"]["booster_type"], "collector")
        self.assertEqual(log["info"]["boosters"], 4)
        self.assertEqual(log["info"]["pack_type"], "booster")             # unchanged
        self.assertEqual(log["packs"][0]["type"], "booster")             # unchanged
        self.assertEqual(sessions.booster_type(log["info"]), "collector")
        self.assertTrue(sessions.set_scan_origin(log["info"], "cards"))
        self.assertEqual(log, before)

    def test_import_there_and_back_is_the_same(self):
        log = import_log()
        before = copy.deepcopy(log)
        self.assertTrue(sessions.set_import_origin(log["info"], "booster", "6", "collector"))
        self.assertEqual(sessions.import_origin(log["info"]), "booster")    # still recognised (pack_type "import")
        self.assertEqual(log["info"]["pack_type"], "import")
        self.assertEqual(sessions.booster_type(log["info"]), "collector")
        self.assertTrue(sessions.set_import_origin(log["info"], "import"))
        self.assertEqual(log, before)

    def test_old_logs_read_as_booster_and_stay(self):
        old_import = {"title": "Import: Test", "kind": "cards", "pack_type": "import", "boosters": 6}   # .105
        old_scan = {"title": "Scan", "kind": "cards", "pack_type": "booster", "boosters": 4}           # .107
        for info, fn in ((old_import, sessions.set_import_origin), (old_scan, sessions.set_scan_origin)):
            with self.subTest(info):
                self.assertEqual(sessions.booster_type(info), "booster")
                before = dict(info)
                self.assertFalse(fn(info, "booster", str(info["boosters"]), "booster"))   # saved unchanged
                self.assertEqual(info, before)
                self.assertNotIn("booster_type", info)

    def test_back_to_booster_drops_the_type(self):
        info = cards_log()["info"]
        sessions.set_scan_origin(info, "booster", "2", "collector")
        sessions.set_scan_origin(info, "booster", "2", "booster")
        self.assertNotIn("booster_type", info)


class StatsTest(unittest.TestCase):
    def test_counts_like_real_packs(self):
        log = cards_log()
        sessions.set_scan_origin(log["info"], "booster", "3", "collector")
        log = with_stats(log)
        self.assertTrue(sessions.counts_in_stats(log))
        self.assertFalse(sessions.counts_for_packs(log))                  # best pack / pack by pack: without it
        self.assertEqual(log["stats"]["packs"], 0)
        self.assertEqual(sessions.booster_count(log), 3)
        self.assertEqual(sessions.booster_count(log, {}), 3)              # Collector Booster counts as a pack
        self.assertEqual(sessions.booster_count(log, types={"collector"}), 3)
        self.assertEqual(sessions.booster_count(log, types={"booster"}), 0)   # the stats filter: not chosen

    def test_a_type_that_does_not_count(self):
        """A Precon (counts False) doesn't join Ø per pack – like a real pack of that type."""
        from cards import packtypes
        self.assertFalse(packtypes.counts({}, "commander"))
        for log, fn in ((cards_log(), sessions.set_scan_origin), (import_log(), sessions.set_import_origin)):
            with self.subTest(log["id"]):
                fn(log["info"], "booster", "2", "commander")
                log = with_stats(log)
                self.assertEqual(sessions.booster_count(log, {}), 0)
                default = {t["key"] for t in packtypes.types({}) if t["counts"]}   # the stats filter's default
                self.assertEqual(sessions.booster_count(log, types=default), 0)
                self.assertTrue(sessions.counts_in_stats(log))             # value, cards, hit still count

    def test_back_leaves_the_stats(self):
        log = cards_log()
        sessions.set_scan_origin(log["info"], "booster", "3", "collector")
        sessions.set_scan_origin(log["info"], "cards")
        self.assertEqual(sessions.booster_count(with_stats(log)), 0)
        log = import_log()
        sessions.set_import_origin(log["info"], "booster", "3", "collector")
        sessions.set_import_origin(log["info"], "import")
        self.assertFalse(sessions.counts_in_stats(with_stats(log)))


class SyncTest(unittest.TestCase):
    def arrive(self, log):
        view = synclogs.explode([log], [], [])
        changed, _d, _b = synclogs.implode([], [], [], view)
        return view["logs"][log["id"]], changed[log["id"]]

    def test_scan_log(self):
        log = cards_log()
        sessions.set_scan_origin(log["info"], "booster", "4", "collector")
        head, there = self.arrive(log)
        self.assertEqual(head["kind"], "cards")                           # the web sees a cards log as before
        self.assertEqual(json.loads(head["info"])["booster_type"], "collector")
        self.assertEqual(sessions.booster_type(there["info"]), "collector")
        sessions.set_scan_origin(there["info"], "cards")
        head, here = self.arrive(there)
        self.assertEqual(here["info"], self.arrive(cards_log())[1]["info"])   # as a log never switched

    def test_import(self):
        log = import_log()
        sessions.set_import_origin(log["info"], "booster", "6", "collector")
        head, there = self.arrive(log)
        self.assertEqual(head["kind"], "cards")
        self.assertEqual(sessions.import_origin(there["info"]), "booster")
        self.assertEqual(sessions.booster_count(there), 6)
        sessions.set_import_origin(there["info"], "import")
        head, here = self.arrive(there)
        self.assertEqual(head["kind"], "import")
        self.assertEqual(here["info"], self.arrive(import_log())[1]["info"])

    def test_type_change_is_a_change(self):
        log = cards_log()
        sessions.set_scan_origin(log["info"], "booster", "4")
        before = synclogs.explode([log], [], [])["logs"][log["id"]]
        sessions.set_scan_origin(log["info"], "booster", "4", "collector")
        self.assertFalse(synclogs.same(before, synclogs.explode([log], [], [])["logs"][log["id"]]))


class UiTest(unittest.TestCase):
    """Only reading the code: no „▾“ in the details' dropdowns (the rest of the app keeps it), no ✎ by the date,
    the calendar a layer over the page (the form row keeps its height)."""

    def read(self, rel):
        import pathlib
        return (pathlib.Path(__file__).resolve().parents[1] / rel).read_text("utf-8")

    def test_no_arrow_in_the_details(self):
        src = self.read("ui/qsessions.py")
        self.assertEqual(src.count("arrow=False"), 2)                     # type/origin and pack type
        self.assertIn('d.arrow ? "   ▾" : ""', self.read("qml/components/DropList.qml"))
        self.assertIn("property bool arrow: true", self.read("qml/components/DropList.qml"))

    def test_calendar_layer(self):
        src = self.read("qml/components/DateTimeField.qml")
        self.assertNotIn("✎", src)
        self.assertIn("implicitHeight: 32", src)
        self.assertIn("layerC.createObject(root.Window.window.contentItem)", src)   # made when opened, not at start
        self.assertIn("l.destroy()", src)
        self.assertIn("onPressed: { root.closedAt = Date.now(); root.open = false }", src)   # a click beside closes (A1 08.12.)
        self.assertIn("Keys.onEscapePressed: root.open = false", src)


if __name__ == "__main__":
    unittest.main()
