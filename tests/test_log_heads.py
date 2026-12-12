"""Log heads (perf 05.12.2026, Oliver via Gordon „damit es nicht lagt"): the log list and the trash read only the light
part of every log (collection/sessions.load_heads), kept per file and checked by change time and size – so a save, the
background write and the logs sync (a file written by someone else) all show at the next read; „≈" stays asked now.

    python -m unittest tests/test_log_heads.py
"""
import json
import pathlib
import tempfile
import time
import unittest
from unittest import mock

from collection import sessions
from scanner import core


def log(sid, when, n=3, hidden=None, price=1.0, title=None):
    cards = [{"id": f"{sid}-{i}_0", "name": f"C{i}", "price": price if i else None, "rarity": "rare"} for i in range(n)]
    d = {"id": sid, "started": when, "ended": when + 10, "info": {"title": title or sid, "kind": "cards", "tags": ["t"]},
         "packs": [{"opened": when, "type": None, "cards": cards}]}
    if hidden:
        d["hidden"] = hidden
    d["stats"] = {"cards": n, "total": price * (n - 1), "packs": 0, "profit": None}
    return d


class HeadsTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = pathlib.Path(self.tmp.name) / "sessions"
        self.patch = mock.patch.object(sessions, "SESSIONS", self.dir)
        self.patch.start()
        sessions._heads.clear()

    def tearDown(self):
        with sessions._lock:
            sessions._pending.clear()
        sessions._heads.clear()
        self.patch.stop()
        self.tmp.cleanup()

    def test_heads_like_load_all_without_cards(self):
        for i in range(5):
            sessions.save(log(f"s{i}", 1000.0 + i, n=i + 1))
        sessions.save(log("gone", 2000.0, hidden={"at": 2100.0, "kept": False}))
        whole, heads = sessions.load_all(), sessions.load_heads()
        self.assertEqual([d["id"] for d in heads], [d["id"] for d in whole])          # same logs, same order
        for d, h in zip(whole, heads):
            for k in ("id", "started", "ended", "info", "stats"):
                self.assertEqual(h[k], d[k])
            self.assertEqual([p["n"] for p in h["packs"]], [len(p["cards"]) for p in d["packs"]])
            self.assertNotIn("cards", h["packs"][0])
        self.assertEqual(len(sessions.load_heads(include_hidden=True)), 6)

    def test_read_once_then_only_on_change(self):
        for i in range(3):
            sessions.save(log(f"s{i}", 1000.0 + i))
        sessions.load_heads()
        reads = []
        orig = pathlib.Path.read_text
        with mock.patch.object(pathlib.Path, "read_text", lambda p, *a, **k: (reads.append(p.name), orig(p, *a, **k))[1]):
            sessions.load_heads()
            self.assertEqual(reads, [])                                             # nothing changed: no file read
            time.sleep(0.01)
            d = log("s1", 1001.0, n=7, title="renamed")
            (self.dir / "s1.json").write_text(json.dumps(d), "utf-8")               # written by someone else (sync)
            h = {x["id"]: x for x in sessions.load_heads()}
        self.assertEqual(reads, ["s1.json"])
        self.assertEqual(h["s1"]["info"]["title"], "renamed")
        self.assertEqual(h["s1"]["packs"][0]["n"], 7)
        (self.dir / "s2.json").unlink()                                              # deleted (sync, trash for good)
        self.assertEqual([x["id"] for x in sessions.load_heads()], ["s1", "s0"])

    def test_pending_save_shows_at_once(self):
        sessions.save(log("s0", 1000.0))
        sessions.load_heads()
        with mock.patch.object(sessions.threading, "Timer"):                        # keep it pending
            sessions.save_later(log("s0", 1000.0, n=9, title="later"))
            h = sessions.load_heads()[0]
        self.assertEqual((h["info"]["title"], h["packs"][0]["n"]), ("later", 9))

    def test_est_same_for_head_and_whole_log(self):
        d = log("s0", 1000.0, n=4)
        sessions.save(d)
        h = sessions.load_heads()[0]
        self.assertEqual(h["packs"][0]["priced"], ["s0-1_0", "s0-2_0", "s0-3_0"])   # the line without a price: not asked
        for est in (set(), {"s0-2"}, {"s0-1", "s0-3"}):
            with mock.patch("cards.currency.estimated", lambda sid, game=None: sid in est), \
                    mock.patch("cards.currency.rate_day_of", lambda sid, game=None: "2026-12-0" + sid[-1]):
                self.assertEqual(core.session_est(h), core.session_est(d), est)

    def test_trash_reads_only_the_hidden_logs_whole(self):
        sessions.save(log("a", 1000.0))
        sessions.save(log("b", 1001.0, hidden={"at": 5.0, "kept": True}))
        sessions.save(log("c", 1002.0, hidden={"at": 9.0, "kept": False}))
        sessions.load_heads(include_hidden=True)
        reads = []
        orig = pathlib.Path.read_text
        with mock.patch.object(pathlib.Path, "read_text", lambda p, *a, **k: (reads.append(p.name), orig(p, *a, **k))[1]):
            out = sessions.hidden_all()
        self.assertEqual([d["id"] for d in out], ["c", "b"])                         # newest hidden first
        self.assertEqual(len(out[0]["packs"][0]["cards"]), 3)                        # whole logs
        self.assertEqual(sorted(reads), ["b.json", "c.json"])


if __name__ == "__main__":
    unittest.main()
