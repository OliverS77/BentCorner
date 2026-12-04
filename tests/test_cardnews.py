"""Karten aktuell halten (Oliver 16./17.11.2026 über Gordon/lead, docs/entscheidungen/karten-aktuell.md): what's new
for the cards comes from our own data only (pack manifest; Magic: index vs. card database, remembered per index and
database), and loads by itself only with the switch „Karten automatisch aktuell halten“ (PC default off) –
otherwise the hint with „Neue Sets laden“. No network, no Qt event loop.

    python -m unittest tests.test_cardnews
"""
import pathlib
import sqlite3
import tempfile
import unittest
from unittest import mock

import numpy as np

from cards import carddb
from system import cardnews, jobqueue
from tests.test_dbquiet import make_db

JOB = ("carddb", "db-mtg", {"name": "Magic", "label": "DB", "for": "mtg"})


def queue(**settings):
    q = jobqueue.JobQueue.__new__(jobqueue.JobQueue)
    q.settings, q.jobs, q.current = dict(settings), [], None
    q.settings_changed = lambda: None
    q.jobs_changed = lambda: None
    q.enqueued = []
    q.enqueue = lambda kind, code=None, **kw: q.enqueued.append((kind, code))
    return q


class Missing(unittest.TestCase):
    """cardnews.mtg_missing: counted only when the index or the database changed."""

    def count(self, n):
        calls = []

        def fn():
            calls.append(1)
            return n
        return fn, calls

    def test_never_compared_counts(self):
        fn, calls = self.count(998)
        n, rec = cardnews.mtg_missing(None, "idx1", "2026-10-22", fn)
        self.assertEqual((n, len(calls)), (998, 1))
        self.assertEqual(rec, {"idx": "idx1", "bulk": "2026-10-22", "missing": 998})

    def test_same_index_and_database_not_again(self):
        fn, calls = self.count(5)
        rec = {"idx": "idx1", "bulk": "b1", "missing": 998}
        self.assertEqual(cardnews.mtg_missing(rec, "idx1", "b1", fn), (998, rec))
        self.assertEqual(calls, [])

    def test_new_index_counts_again(self):
        fn, calls = self.count(12)
        n, rec = cardnews.mtg_missing({"idx": "idx1", "bulk": "b1", "missing": 998}, "idx2", "b1", fn)
        self.assertEqual((n, len(calls), rec["idx"]), (12, 1, "idx2"))

    def test_new_database_counts_again(self):
        fn, calls = self.count(0)
        n, rec = cardnews.mtg_missing({"idx": "idx1", "bulk": "b1", "missing": 998}, "idx1", "b2", fn)
        self.assertEqual((n, len(calls), rec["bulk"]), (0, 1, "b2"))

    def test_stamp_from_the_recorded_checksum_or_the_file(self):
        tmp = pathlib.Path(tempfile.mkdtemp())
        (tmp / "fp.npz").write_bytes(b"x" * 10)
        self.assertEqual(cardnews.index_stamp(tmp / "fp.npz", "abc"), "abc")
        self.assertTrue(cardnews.index_stamp(tmp / "fp.npz").startswith("10:"))

    def test_pack_size_only_changed_files_gz_first(self):
        entry = {"files": [{"name": "a", "size": 100, "gz": {"size": 40}}, {"name": "b", "size": 7},
                           {"name": "c", "size": 1000}]}
        self.assertEqual(cardnews.pack_size(entry, ["a", "b"]), 47)
        self.assertEqual(cardnews.pack_size(None, ["a"]), 0)


class Switch(unittest.TestCase):
    """The switch decides: off -> hint only, on -> loads (Magic: planned within the hour as since 0.9.10)."""

    def test_default_off_on_the_pc(self):
        import app
        self.assertIs(app.DEFAULTS["cards_auto"], False)

    def test_below_threshold_nothing(self):
        q = queue()
        q.card_news_mtg(jobqueue.MTG_REFRESH_MIN - 1)
        self.assertEqual((q.card_news(), q.enqueued), ({}, []))
        self.assertNotIn("mtg_db_due", q.settings)

    def test_from_threshold_off_hint_only(self):
        q = queue(cards_auto=False)
        q.card_news_mtg(998)
        self.assertEqual(list(q.card_news()), ["db:mtg"])
        self.assertEqual(q.card_news()["db:mtg"]["cards"], 998)
        self.assertEqual(q.card_news()["db:mtg"]["size"], cardnews.MTG_SIZE)
        self.assertEqual(q.enqueued, [])
        self.assertNotIn("mtg_db_due", q.settings)

    def test_from_threshold_on_planned_no_hint(self):
        q = queue(cards_auto=True)
        q.card_news_mtg(998)
        self.assertEqual(q.card_news(), {})
        self.assertIn("mtg_db_due", q.settings)
        self.assertEqual(q.enqueued, [])   # within the hour, not at once

    def test_hint_not_while_the_card_database_loads(self):
        q = queue()
        q.jobs = [{"kind": "carddb", "code": "db"}]
        q.card_news_mtg(998)
        self.assertEqual(q.card_news(), {})

    def test_fewer_later_removes_the_hint(self):
        q = queue()
        q.card_news_mtg(998)
        q.card_news_mtg(3)
        self.assertEqual(q.card_news(), {})

    def test_pack_off_hint_on_queued(self):
        q = queue()
        q.card_news_offer("pack:pokemon", "Pokémon", 14e6, ("pack", "pokemon", {}))
        self.assertEqual(q.enqueued, [])
        self.assertEqual(q.card_news_text(), ["Pokémon: new sets · about 14 MB"])
        q2 = queue(cards_auto=True)
        q2.card_news_offer("pack:pokemon", "Pokémon", 14e6, ("pack", "pokemon", {}))
        self.assertEqual((q2.enqueued, q2.card_news()), ([("pack", "pokemon")], {}))

    def test_load_new_sets_queues_all_and_follow_ups_come_along(self):
        q = queue()
        q.card_news_offer("pack:mtg", "Magic", 102e6, ("pack", "mtg", {}))
        q.card_news_mtg(998)
        q.settings["mtg_db_due"] = 1.0
        q.card_news_load()
        self.assertEqual(sorted(q.enqueued), [("carddb", "db-mtg"), ("pack", "mtg")])
        self.assertEqual(q.card_news(), {})
        self.assertNotIn("mtg_db_due", q.settings)
        q.enqueued.clear()
        q.card_news_offer("pack:yugioh", "Yu-Gi-Oh!", 5e6, ("pack", "yugioh", {}))   # after the click: no 2nd click
        self.assertEqual(q.enqueued, [("pack", "yugioh")])

    def test_switch_on_loads_what_waits_off_turns_a_planned_refresh_into_the_hint(self):
        q = queue()
        q.card_news_mtg(998)
        q.cards_auto_set(True)
        self.assertEqual(q.enqueued, [("carddb", "db-mtg")])
        self.assertTrue(q.settings["cards_auto"])
        q2 = queue(cards_auto=True, mtg_db_due=9e12, mtg_checked_idx={"idx": "i", "bulk": "b", "missing": 640})
        q2.cards_auto_set(False)
        self.assertNotIn("mtg_db_due", q2.settings)
        self.assertEqual(q2.card_news()["db:mtg"]["cards"], 640)
        self.assertEqual(q2.enqueued, [])

    def test_a_refresh_planned_under_0910_becomes_the_hint(self):
        q = queue(mtg_db_due=1.0, mtg_checked_idx={"idx": "i", "bulk": "b", "missing": 998})
        self.assertFalse(q.mtg_db_due_check())
        self.assertEqual((q.enqueued, q.card_news()["db:mtg"]["cards"]), ([], 998))
        self.assertNotIn("mtg_db_due", q.settings)


class AfterJobs(unittest.TestCase):
    """A loaded pack / card database takes its hint along; a new Magic index is remembered and offered."""

    def done(self, q, job):
        class Window(jobqueue.JobQueue):   # the rest of the main window: whatever on_job_done touches besides
            def __getattr__(self, name):
                if name.startswith("_"):
                    raise AttributeError(name)
                return mock.MagicMock()
        q.__class__ = Window
        q.last_msg = ""
        q.cards = []
        q._game_downloading = lambda k: False
        with mock.patch.object(jobqueue.QtGui.QGuiApplication, "palette"), \
                mock.patch.object(jobqueue, "mix", lambda *a: "#888"), \
                mock.patch("ui.onboarding.active", lambda s: False):
            q.on_job_done(job, "", "")

    def test_pack_done_remembers_index_and_offers_cards(self):
        q = queue()
        q.card_news_offer("pack:mtg", "Magic", 102e6, ("pack", "mtg", {}))
        rec = {"idx": "new", "bulk": "b", "missing": 998}
        self.done(q, {"kind": "pack", "code": "mtg", "mtg_missing": 998, "mtg_rec": rec})
        self.assertEqual(q.settings["mtg_checked_idx"], rec)
        self.assertEqual(list(q.card_news()), ["db:mtg"])

    def test_card_database_done_hint_goes(self):
        q = queue()
        q.card_news_mtg(998)
        self.done(q, {"kind": "carddb", "code": "db-mtg", "for": "mtg"})
        self.assertEqual(q.card_news(), {})


class Catchup(unittest.TestCase):
    """mtg_catchup at start: index vs. database, never while a pack/card database job runs, remembered after counting
    (a crash in between: counted again at the next start)."""

    def setUp(self):
        self.tmp = pathlib.Path(tempfile.mkdtemp())
        ref = self.tmp / "ref"
        ref.mkdir()
        make_db(ref / "cards.sqlite", ids=("a",))
        con = sqlite3.connect(ref / "cards.sqlite")
        con.execute("INSERT OR REPLACE INTO meta VALUES ('bulk', '2026-10-22')")
        con.commit()
        con.close()
        self.npz = self.tmp / "fingerprints-all.npz"
        ids = ["a_0"] + [f"n{i}_0" for i in range(150)]
        np.savez(self.npz, ids=np.array(ids), vecs=np.zeros((len(ids), 2)))
        self.ref = ref

    def run_catchup(self, q, crash=False, timers=None):
        def run_async(parent, fn, cb):
            res = fn()
            if not crash:
                cb(res, None)
        timers = [] if timers is None else timers
        with mock.patch("cards.packs.file_of", lambda k, n: self.npz), \
                mock.patch("cards.packs._known", lambda k: {}), \
                mock.patch("games.folders", lambda k, d: {"ref": self.ref}), \
                mock.patch("ui.librarycore.run_async", run_async), \
                mock.patch.object(jobqueue.QtCore.QTimer, "singleShot", lambda ms, fn: timers.append(ms)), \
                mock.patch.object(carddb, "index_missing", wraps=carddb.index_missing) as counted:
            q.mtg_catchup()
        return counted.call_count

    def test_never_compared_counts_hints_and_remembers(self):
        q = queue()
        self.assertEqual(self.run_catchup(q), 1)
        self.assertEqual(q.settings["mtg_checked_idx"]["missing"], 150)
        self.assertEqual(q.card_news()["db:mtg"]["cards"], 150)
        self.assertEqual(q.enqueued, [])   # switch off: nothing loads

    def test_same_index_next_start_not_counted_again(self):
        q = queue()
        self.run_catchup(q)
        q2 = queue(mtg_checked_idx=q.settings["mtg_checked_idx"])
        self.assertEqual(self.run_catchup(q2), 0)
        self.assertEqual(q2.card_news()["db:mtg"]["cards"], 150)   # the hint comes again until loaded

    def test_crash_between_counting_and_remembering_counts_again(self):
        q = queue()
        self.run_catchup(q, crash=True)
        self.assertNotIn("mtg_checked_idx", q.settings)
        self.assertEqual(self.run_catchup(q), 1)
        self.assertIn("mtg_checked_idx", q.settings)

    def test_waits_while_a_pack_or_card_database_job_runs(self):
        q = queue()
        q.current = {"kind": "pack", "code": "mtg"}
        timers = []
        self.assertEqual(self.run_catchup(q, timers=timers), 0)
        self.assertEqual(timers, [60_000])
        self.assertNotIn("mtg_checked_idx", q.settings)

    def test_below_threshold_remembered_no_hint(self):
        np.savez(self.npz, ids=np.array(["a_0", "x_0"]), vecs=np.zeros((2, 2)))
        q = queue()
        self.run_catchup(q)
        self.assertEqual(q.settings["mtg_checked_idx"]["missing"], 1)
        self.assertEqual(q.card_news(), {})

    def test_without_index_or_database_nothing(self):
        q = queue()
        with mock.patch("cards.packs.file_of", lambda k, n: None):
            q.mtg_catchup()
        self.assertEqual((q.settings, q.card_news()), ({}, {}))


if __name__ == "__main__":
    unittest.main()
