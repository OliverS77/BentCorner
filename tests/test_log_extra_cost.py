"""A log's extra costs (DEV round 08.12.2026, B4): shipping, fees – an own field in „Details“, stored only in
log["info"]["extra_cost"] (the web sync keeps info whole), not in the stats for now; 0 = no key at all.

    python -m unittest tests/test_log_extra_cost.py
"""
import json
import types
import unittest

from collection import synclogs
from scanner import core
from tests.test_log_form import FormTest, cards_log
from ui import qform


class FieldTest(unittest.TestCase):
    def setUp(self):
        self.t = FormTest("test_shown_first")
        self.t.setUp()
        self.draft = self.t.me.ctrl.sess_draft

    def test_shown(self):
        self.draft["extra_cost"] = 4.95
        texts = FormTest.texts(self.t.build())
        self.assertIn("Extra costs", texts)
        self.assertIn("4,95 €", texts)

    def test_shown_empty(self):
        texts = FormTest.texts(self.t.build())                              # an old log without the key
        self.assertIn("Extra costs", texts)
        self.assertNotIn("0,00 €", texts[texts.index("Extra costs"):texts.index("Extra costs") + 2])

    def test_edit(self):
        self.t.me._edit_sid = "s1"
        spins = []

        def walk(n):
            if isinstance(n, dict):
                if n.get("t") == "spin":
                    spins.append(n)
                for v in n.values():
                    walk(v)
            elif isinstance(n, list):
                for v in n:
                    walk(v)
        walk(self.t.build())
        self.assertEqual(len(spins), 2)                                     # Einsatz + Extra costs
        self.t.form.act(spins[1]["id"], 2.5)
        self.assertEqual(self.draft["extra_cost"], 2.5)


class SaveTest(unittest.TestCase):
    def save(self, extra, info=None):
        import app
        sess = types.SimpleNamespace(started=0, info=dict(info or {"kind": "cards", "pack_type": "booster"}),
                                     packs=[], rev=0, set_pack_type=lambda *a: None)
        draft = {"sid": "s1", "started": 1793600000.0, "type": "booster", "mixed": False, "title": "T", "paid": 3.0,
                 "extra_cost": extra, "notes": "", "tags": [], "dirty": True}
        me = types.SimpleNamespace(selected_session_id=lambda: "s1", sess_draft=draft,
                                   stats_apply=lambda sid, f: f(sess), load_info_fields=lambda: None,
                                   sess_clean=lambda: None)
        app.MainWindow.save_session_edit(me)
        return sess.info

    def test_stored_in_info(self):
        info = self.save(4.949)
        self.assertEqual(info["extra_cost"], 4.95)
        self.assertEqual(info["paid"], 3.0)                                 # Einsatz stays its own field

    def test_zero_removes_the_key(self):
        self.assertNotIn("extra_cost", self.save(0, {"kind": "cards", "pack_type": "booster", "extra_cost": 2.5}))


class SyncAndStatsTest(unittest.TestCase):
    def test_sync_keeps_it(self):
        log = cards_log()
        log["info"]["extra_cost"] = 4.95
        view = synclogs.explode([log], [], [])
        self.assertEqual(json.loads(view["logs"][log["id"]]["info"])["extra_cost"], 4.95)
        changed, _d, _b = synclogs.implode([], [], [], view)
        self.assertEqual(changed[log["id"]]["info"]["extra_cost"], 4.95)

    def test_not_in_the_stats(self):
        log = cards_log()
        log["info"]["paid"] = 10.0
        before = core.session_stats(log["packs"], log["info"])
        log["info"]["extra_cost"] = 4.95
        self.assertEqual(core.session_stats(log["packs"], log["info"]), before)


if __name__ == "__main__":
    unittest.main()
