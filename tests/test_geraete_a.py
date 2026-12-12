"""Geräte verbinden, Fassung A (Oliver 30.11.2026 via Gordon/lead, docs/entscheidungen/geraete-verbinden.md) – the
logic under the PC pages: [Merge] sets this device's state aside FIRST (why "merge", only a copy – the merge goes on as
before), never merges without that copy, and the page then offers [Undo].

    python -m unittest tests.test_geraete_a
"""
import json
import pathlib
import tempfile
import unittest

from collection import syncaside, syncrun
from tests.test_take_all_guard import Docs, EmptyVault


class MergeAsideTest(unittest.TestCase):
    def engine(self, tmp, aside):
        settings = {"relay": {"seed": None}}
        docs = Docs(settings, tmp)
        docs.aside = aside
        f = tmp / "data" / "mtg" / "decks.json"
        f.parent.mkdir(parents=True)
        f.write_text(json.dumps({"decks": [{"id": "d1", "name": "My deck", "cards": []}]}), "utf-8")
        e = syncrun.Engine(tmp, settings, docs=docs, client=EmptyVault(), now=lambda: 1_800_000_000_000)
        e.meta.update(on=True, dev="abcd", seeded=True)
        e._save()
        return e, f

    def test_merge_answer_asks_for_the_copy(self):
        with tempfile.TemporaryDirectory() as tmp:
            e, _ = self.engine(pathlib.Path(tmp), lambda *a: "x")
            e.meta["join_hold"] = {"other": "phone", "here": {"cards": 1}, "there": {"cards": 2}}
            e.join_answer("merge")
            self.assertTrue(e.meta.get("join_merge"))
            self.assertEqual(e.meta.get("aside_next"), {"why": "merge", "other": "phone"})

    def test_copy_first_then_written_seeding_untouched(self):
        calls = []
        with tempfile.TemporaryDirectory() as tmp:
            e, _ = self.engine(pathlib.Path(tmp), lambda keys, why, other="": calls.append((why, other)) or "m1")
            e.meta["aside_next"] = {"why": "merge", "other": "phone"}
            e.write_back()
            self.assertEqual(calls, [("merge", "phone")])
            self.assertEqual(e.meta.get("aside_last"), "m1")
            self.assertEqual(e.meta.get("aside_last_why"), "merge")
            self.assertNotIn("aside_next", e.meta)
            self.assertNotIn("join_theirs", e.meta)                          # a copy only – not „keep theirs“

    def test_no_copy_nothing_written_next_run_again(self):
        def broken(*a, **k):
            raise OSError("disk full")
        with tempfile.TemporaryDirectory() as tmp:
            e, f = self.engine(pathlib.Path(tmp), broken)
            before = f.read_text("utf-8")
            e.meta["aside_next"] = {"why": "merge", "other": "pc"}
            with self.assertRaises(OSError):
                e.write_back()
            self.assertEqual(f.read_text("utf-8"), before)
            self.assertEqual(e.meta.get("aside_next"), {"why": "merge", "other": "pc"})

    def test_merge_is_a_known_reason(self):
        self.assertIn("merge", syncaside.WHY)




class NoCodeNoticeTest(unittest.TestCase):
    """A-10 (Oliver 30.11.): out of the setup – ONCE the notice at the top; it stays until a code is set up or the tip
    is closed (legal 29.11.), and shares its „once“ with the line under the Backup switch (sync_nocode_hint)."""

    def ctrl(self, **s):
        import types
        settings = dict({"orbit": "near", "relay": {"on": True}, "sync_backup": True}, **s)
        c = types.SimpleNamespace(settings=settings, sync_status={}, guard_on=lambda: False,
                                  settings_changed=lambda: None)
        return c

    def due(self, c):
        from unittest import mock
        from system import orbit
        from ui import backupui
        with mock.patch.object(backupui, "built", lambda: True), mock.patch.object(orbit, "level", lambda s: "full"):
            return backupui.nocode_notice_due(c)

    def test_due_once_then_closed_for_good(self):
        from ui import backupui
        c = self.ctrl()
        n = self.due(c)
        self.assertEqual((n["kind"], n["text"], n["key"]), ("nocode", __import__("ui.accountui", fromlist=["x"]).tr(backupui.NOCODE_HINT), "Set up account key"))
        backupui.nocode_notice_closed(c)
        self.assertIsNone(self.due(c))
        self.assertEqual(c.settings["sync_nocode_hint"], 1)

    def test_not_with_a_code_without_backup_or_unknown_server(self):
        c = self.ctrl()
        c.guard_on = lambda: True
        self.assertIsNone(self.due(c))
        self.assertIsNone(self.due(self.ctrl(sync_backup=False)))
        c = self.ctrl()
        c.sync_status["reached"] = False
        self.assertIsNone(self.due(c))

    def test_setup_line_where_the_backup_goes_on(self):
        from unittest import mock
        from locales import de
        from ui import backupui
        with mock.patch.object(backupui, "built", lambda: True):
            sw = backupui.setup_sync({}, "full", lambda: None)
        # lead 08.12.: no „without a code“ line any more – the setup makes the code right after (Koppeln neu)
        self.assertFalse(hasattr(backupui, "SETUP_NOCODE"))
        self.assertFalse(any("Without a code" in n for n in sw["notes"]))
        self.assertNotIn("Without a code you need another of your devices or a backup file to restore.", de.TEXTS)


if __name__ == "__main__":
    unittest.main()
