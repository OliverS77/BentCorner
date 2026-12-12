"""The log's „Details“ (Oliver 05.12.2026 via Gordon/lead): first only shown with „Edit log“, after the click editable
with „Save changes“ / „Cancel“; one field width, one edge, one line spacing. DEV round 08.12. B5: every log the same
keys – no greyed „Edit cards“, „Types …“ under every type choice, „By hand“ with Details (date shown, no costs).
A scan log of cards gets a Type dropdown „Cards · Booster“ (lead 05.12.): kind stays "cards", only info["boosters"]
(0 = no number) – the stats and the sync before and after, real pack logs unchanged.

    python -m unittest tests/test_log_form.py
"""
import json
import types
import unittest

from collection import sessions, synclogs
from scanner import core
from tests.test_logsum import scan_log
from ui import qform


def cards_log(sid="s_cards", names=("A", "B", "C"), price=2.0):
    log = scan_log(sid, list(names), 1793600000.0)
    for e in log["packs"][0]["cards"]:
        e["price"] = price
    log["info"] = {"title": "Scan", "kind": "cards", "pack_type": "booster"}
    return log


def with_stats(log):
    log = dict(log)
    log["stats"] = core.session_stats(log["packs"], log["info"])
    return log


class ScanOriginTest(unittest.TestCase):
    def test_cards_booster_and_back(self):
        info = cards_log()["info"]
        self.assertEqual(sessions.scan_origin(info), "cards")
        self.assertTrue(sessions.set_scan_origin(info, "booster", "5"))
        self.assertEqual(info, {"title": "Scan", "kind": "cards", "pack_type": "booster", "boosters": 5})
        self.assertEqual(sessions.scan_origin(info), "booster")
        self.assertTrue(sessions.set_scan_origin(info, "booster", ""))       # Booster without a number
        self.assertEqual(info["boosters"], 0)
        self.assertEqual(sessions.scan_origin(info), "booster")
        self.assertTrue(sessions.set_scan_origin(info, "cards"))             # back: boosters goes
        self.assertEqual(info, {"title": "Scan", "kind": "cards", "pack_type": "booster"})

    def test_other_logs_stay(self):
        for info in ({"kind": "packs", "pack_type": "booster"}, {}, {"kind": "singles"}, {"kind": "manual"},
                     {"kind": "import", "import": True, "pack_type": "import"},
                     {"kind": "cards", "pack_type": "import"}):          # an import booked as Booster: its own switch
            with self.subTest(info):
                before = dict(info)
                self.assertEqual(sessions.scan_origin(info), "")
                self.assertFalse(sessions.set_scan_origin(info, "booster", "3"))
                self.assertEqual(info, before)


class StatsTest(unittest.TestCase):
    """3 cards × 2 € = 6 € – before and after switching."""

    def test_before(self):
        log = with_stats(cards_log())
        self.assertTrue(sessions.counts_in_stats(log))
        self.assertFalse(sessions.counts_for_packs(log))
        self.assertEqual(sessions.booster_count(log), 0)
        self.assertFalse(sessions.is_booster(log["info"]))

    def test_booster_without_number(self):
        log = cards_log()
        sessions.set_scan_origin(log["info"], "booster", "")
        log = with_stats(log)
        self.assertTrue(sessions.is_booster(log["info"]))
        self.assertTrue(sessions.counts_in_stats(log))
        self.assertFalse(sessions.counts_for_packs(log))
        self.assertEqual((log["stats"]["packs"], log["stats"]["total"]), (0, 6.0))
        self.assertEqual(sessions.booster_count(log), 0)                    # not in Ø per pack

    def test_booster_with_number(self):
        log = cards_log()
        sessions.set_scan_origin(log["info"], "booster", "3")
        log = with_stats(log)
        self.assertEqual(sessions.booster_count(log), 3)                    # Ø per pack: 6 € / 3
        self.assertFalse(sessions.counts_for_packs(log))                    # best pack, pack by pack: without it
        self.assertEqual(log["stats"]["packs"], 0)
        sessions.set_scan_origin(log["info"], "cards")
        self.assertEqual(sessions.booster_count(with_stats(log)), 0)

    def test_pack_log_unchanged(self):
        log = cards_log()
        log["info"] = {"kind": "packs", "pack_type": "booster"}
        before = with_stats(log)
        self.assertFalse(sessions.set_scan_origin(log["info"], "booster", "4"))
        after = with_stats(log)
        self.assertEqual(before["stats"], after["stats"])
        self.assertTrue(sessions.counts_for_packs(after))
        self.assertEqual(sessions.booster_count(after), 0)


class SyncTest(unittest.TestCase):
    def arrive(self, log):
        view = synclogs.explode([log], [], [])
        changed, _d, _b = synclogs.implode([], [], [], view)
        return view["logs"][log["id"]], changed[log["id"]]

    def test_there_and_back(self):
        log = cards_log()
        sessions.set_scan_origin(log["info"], "booster", "4")
        head, there = self.arrive(log)
        self.assertEqual(head["kind"], "cards")                             # the web sees the same kind as before
        self.assertEqual(json.loads(head["info"])["boosters"], 4)
        self.assertEqual(sessions.scan_origin(there["info"]), "booster")
        self.assertEqual(sessions.booster_count(there), 4)
        sessions.set_scan_origin(there["info"], "cards")                    # back on the other device
        head, here = self.arrive(there)
        self.assertEqual(head["kind"], "cards")
        self.assertNotIn("boosters", here["info"])
        self.assertEqual(sessions.scan_origin(here["info"]), "cards")

    def test_switch_is_a_change(self):
        log = cards_log()
        before = synclogs.explode([log], [], [])["logs"][log["id"]]
        sessions.set_scan_origin(log["info"], "booster", "")
        after = synclogs.explode([log], [], [])["logs"][log["id"]]
        self.assertFalse(synclogs.same(before, after))

    def test_pack_log_unchanged(self):
        log = cards_log()
        log["info"] = {"kind": "packs", "pack_type": "booster"}
        before = synclogs.explode([log], [], [])["logs"][log["id"]]
        sessions.set_scan_origin(log["info"], "booster", "2")
        self.assertTrue(synclogs.same(before, synclogs.explode([log], [], [])["logs"][log["id"]]))


class FormTest(unittest.TestCase):
    """The form as the page builds it: shown first, editable after „Edit log“, Cancel throws the draft away."""

    def setUp(self):
        from ui.qsessions import SessionsBackend
        self.B = SessionsBackend
        self.calls = []
        draft = {"sid": "s1", "started": 1793600000.0, "type": "booster", "mixed": False, "title": "T", "paid": 0.0,
                 "notes": "", "tags": [], "dirty": False, "kind": "cards", "origin": "", "scan": "cards",
                 "boosters": ""}
        ctrl = types.SimpleNamespace(sess_draft=draft, settings={}, stats_sessions=[], edit_pack_types=lambda: None,
                                     sess_set=lambda **kw: draft.update(kw),
                                     save_session_edit=lambda: self.calls.append("save"),
                                     show_session_detail=lambda: self.calls.append("reload"))
        self.form = qform.Form(None)
        self.me = types.SimpleNamespace(ctrl=ctrl, form=self.form, ROW_H=SessionsBackend.ROW_H,
                                        FIELD_W=SessionsBackend.FIELD_W)
        for name in ("_shown_fields", "edit_log", "cancel_edit", "save_edit"):
            setattr(self.me, name, getattr(SessionsBackend, name).__get__(self.me))

    def build(self):
        return self.B._build_form(self.me, qform.UI(self.form))

    @staticmethod
    def kinds(node, out=None):
        out = [] if out is None else out
        if isinstance(node, dict):
            out.append(node.get("t"))
            for v in node.values():
                FormTest.kinds(v, out)
        elif isinstance(node, list):
            for v in node:
                FormTest.kinds(v, out)
        return out

    @staticmethod
    def texts(node):
        out = []

        def walk(n):
            if isinstance(n, dict):
                if n.get("t") in ("label", "button"):
                    out.append(n.get("html") or n.get("text"))
                for v in n.values():
                    walk(v)
            elif isinstance(n, list):
                for v in n:
                    walk(v)
        walk(node)
        return out

    def test_shown_first(self):
        tree = self.build()
        self.assertEqual(tree["items"][0]["html"], "Details")
        form = tree["items"][1]
        self.assertEqual((form["fw"], form["rowh"]), (340, 32))             # one width, one line spacing
        k = self.kinds(tree)
        for t in ("edit", "combo", "datetime", "spin", "tags"):
            self.assertNotIn(t, k)
        self.assertIn("Edit log", self.texts(tree))
        self.assertNotIn("Cancel", self.texts(tree))

    def test_one_field_height(self):
        """Edits and dropdowns (also inside a row) report the row's 32 px – not their own 36."""
        self.me._edit_sid = "s1"
        self.me.ctrl.sess_draft.update(scan="", origin="import", kind="import")
        hs = []

        def walk(n):
            if isinstance(n, dict):
                if n.get("t") in ("edit", "combo"):
                    hs.append(n.get("h"))
                for v in n.values():
                    walk(v)
            elif isinstance(n, list):
                for v in n:
                    walk(v)
        walk(self.build())
        self.assertGreaterEqual(len(hs), 3)                                 # origin, title, notes
        self.assertEqual(set(hs), {32})

    def test_edit_then_cancel(self):
        self.me._edit_sid = "s1"
        tree = self.build()
        k = self.kinds(tree)
        for t in ("edit", "combo", "datetime", "spin", "tags"):
            self.assertIn(t, k)
        self.assertIn("Save changes", self.texts(tree))
        self.assertIn("Cancel", self.texts(tree))
        self.me.cancel_edit()
        self.assertEqual(self.calls, ["reload"])                            # the saved fields again
        self.assertNotIn("edit", self.kinds(self.build()))

    def test_other_log_is_shown_again(self):
        self.me._edit_sid = "s0"
        self.assertNotIn("edit", self.kinds(self.build()))

    def test_save_closes(self):
        self.me._edit_sid = "s1"
        self.me.save_edit()
        self.assertEqual(self.calls, ["save"])
        self.assertIsNone(self.me._edit_sid)

    def test_scan_log_type_and_number(self):
        self.me._edit_sid = "s1"
        self.me.ctrl.sess_draft.update(scan="booster", boosters="4")
        tree = self.build()
        self.assertIn("Number of boosters", self.texts(tree))
        self.me._edit_sid = None
        self.assertIn("4", self.texts(self.build()))

    def test_same_keys_for_every_log(self):
        for kind in ({"scan": "", "origin": "import", "kind": "import"}, {"scan": "cards"},
                     {"scan": "", "origin": "", "kind": "packs"}):
            self.me.ctrl.sess_draft.update(kind)
            texts = self.texts(self.build())
            self.assertNotIn("Edit cards", texts)                           # B5: no greyed key
            self.assertEqual(texts.count("Types …"), 1, kind)               # under the type choice, every log
            self.assertEqual(texts.count("Edit log"), 1)

    def test_by_hand_has_details(self):
        self.me.ctrl.sess_draft.update(kind="manual", scan="", type="", title="Cleanup")
        texts = self.texts(self.build())
        from system.i18n import tr
        for t in ("Details", "Date", "Title", "Cleanup", tr("Notizen"), "Tags", "Edit log"):
            self.assertIn(t, texts)
        for t in (tr("Einsatz"), "Extra costs", "Types …", "Type"):
            self.assertNotIn(t, texts)
        self.me._edit_sid = "s1"
        tree = self.build()
        k = self.kinds(tree)
        self.assertIn("edit", k)                                            # title, notes
        self.assertIn("tags", k)
        self.assertNotIn("datetime", k)                                     # the day is the log: date only shown
        self.assertNotIn("spin", k)

    def test_by_hand_no_library_key(self):
        from ui.qsessions import SessionsBackend
        self.me.ctrl.sess_draft.update(kind="manual")
        self.assertFalse(SessionsBackend.libShown.fget(self.me))           # B5: gone, not grey
        self.me.ctrl.sess_draft.update(kind="cards")
        self.assertTrue(SessionsBackend.libShown.fget(self.me))


if __name__ == "__main__":
    unittest.main()
