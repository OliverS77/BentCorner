"""Settings › Backup – the online state and the code at a glance (lead 09.12.2026, legal 09.12.: green „Backed up
online“ only after a proven sync, else „Online backup is on“ + what is missing). Stand-in ctrl, in memory only.

    python -m unittest tests/test_backup_glance.py
"""
import types
import unittest
from unittest import mock

from tests.test_device_switch import UI, find
from ui import accountui as A
from ui import qsetpages as Q

CODE = "K7QMR 4RXTW 9WHCB 2NPAF 6JDLE"
NOW_MS = 1_796_000_000_000


def ctrl(account="on", code=CODE, meta=None, orbit_ok=True, **status):
    calls = []
    c = types.SimpleNamespace(settings={}, sync_status={"account": account, **status}, account_code=lambda: code,
                              sync_engine=types.SimpleNamespace(meta=dict(meta or {})),
                              sync_orbit_ok=lambda: orbit_ok)
    for n in ("account_create", "account_new_code", "show_settings"):
        setattr(c, n, lambda *a, _n=n: calls.append((_n,) + a))
    b = types.SimpleNamespace(ctrl=c)
    return c, b, calls


def glance(c, b):
    return Q.glance_items(UI(), c, b, lambda: None)


def texts(p):
    return [x[1][0] for x in find(p, "label")] + [x[1][0] for x in find(p, "note")]


def head(p):
    return texts(p)[0]


SYNCED = {"seeded": True, "vault_seen": NOW_MS}


class GlanceTest(unittest.TestCase):
    def test_no_account_says_so_and_offers_create(self):
        c, b, calls = ctrl("none", code="")
        p = glance(c, b)
        self.assertIn(Q.GLANCE_OFF, head(p))
        self.assertIn(A.acc(Q.GLANCE_OFF_LINE), texts(p))
        self.assertTrue(any(A.acc(Q.GLANCE_SYNC[0]) in t for t in texts(p)))   # sync needs the account (d)
        next(x for x in find(p, "button") if x[1][0] == A.acc(A.CREATE))[1][1]()
        self.assertEqual(calls, [("show_settings", "account")])                # 0.9.14 way B (legal 12.12.): outside Full
        self.assertEqual(b.account_ui, {"orbit_page": {}})                     # Orbit nothing to the box – the view first
        c.settings["orbit_age"] = {"ok": True, "t": 1}
        del calls[:]
        b.account_ui.clear()
        with mock.patch("system.orbit.level", lambda s: "full"):
            next(x for x in find(glance(c, b), "button") if x[1][0] == A.acc(A.CREATE))[1][1]()
        self.assertEqual(calls, [("account_create",), ("show_settings", "account")])
        self.assertEqual(b.account_ui, {"setup": {}})                          # the account page opens on the code

    def test_green_only_after_a_proven_sync(self):
        c, b, _ = ctrl(meta=SYNCED, ok=True)
        p = glance(c, b)
        self.assertIn(Q.GLANCE_ON, head(p))
        self.assertIn(Q.GLANCE_GREEN, head(p))
        self.assertTrue(any(t.startswith(Q.GLANCE_LAST.split("{")[0]) for t in texts(p)))

    def test_not_green_while_something_is_missing(self):
        cases = {"just made, nothing up": ({"seeded": True}, {}, True, Q.GLANCE_NOTHING),
                 "not seeded": ({"vault_seen": NOW_MS}, {}, True, Q.GLANCE_NOTHING),
                 "paused outside Full Orbit": (SYNCED, {}, False, Q.GLANCE_PAUSED),
                 "paused flag": (SYNCED, {"paused": "orbit"}, True, Q.GLANCE_PAUSED),
                 "last run failed": (SYNCED, {"ok": False}, True, None),
                 "expiry warning": (SYNCED, {"expiry": {"until": 1}}, True, None)}
        for name, (meta, st, orbit_ok, why) in cases.items():
            with self.subTest(name):
                c, b, _ = ctrl(meta=meta, orbit_ok=orbit_ok, **st)
                p = glance(c, b)
                self.assertIn(Q.GLANCE_IS_ON, head(p))
                self.assertNotIn(Q.GLANCE_GREEN, head(p))
                if why:
                    self.assertIn(why, texts(p))
                else:   # what is known: the last proven sync with its time
                    self.assertTrue(any(t.startswith(Q.GLANCE_LAST.split("{")[0]) for t in texts(p)))

    def test_without_code(self):
        c, b, calls = ctrl(meta=SYNCED, account_no_code=True)
        p = glance(c, b)
        self.assertIn(A.tr(Q.GLANCE_NO_CODE), head(p))
        self.assertNotIn(Q.GLANCE_GREEN, head(p))
        next(x for x in find(p, "button") if x[1][0] == A.tr(A.NO_CODE_BTN))[1][1]()
        self.assertEqual(calls, [("account_new_code",), ("show_settings", "account")])

    def test_no_key_field_here(self):
        # Oliver 10.12. (DEV .136): only the state and the last sync – the key is on the Account page
        for code in (CODE, ""):
            p = glance(*ctrl(code=code, meta=SYNCED)[:2])
            self.assertEqual(find(p, "code"), [])

    def test_hand_line(self):
        c, _, _ = ctrl()
        self.assertEqual(Q.hand_line(c), "Last manual backup: none yet")
        c.settings["last_backup"] = NOW_MS / 1000
        self.assertNotIn("none yet", Q.hand_line(c))

    def test_legal_0912_wording(self):
        from locales import de
        self.assertEqual(de.TEXTS[Q.GLANCE_NO_CODE], "Online-Sicherung ohne {key}")   # the name: lead 09.12.
        self.assertEqual(de.TEXTS[Q.GLANCE_IS_ON], "Online-Sicherung ist an")
        self.assertEqual(de.TEXTS[Q.GLANCE_LAST], "Zuletzt abgeglichen: {when}")
        self.assertEqual(de.TEXTS[Q.AUTO_NO_PLACE], "Noch kein Ziel gewählt – es wird nichts automatisch gesichert.")
        for t in (Q.GLANCE_OFF, Q.GLANCE_ON, Q.GLANCE_NOTHING, Q.GLANCE_PAUSED,
                  *Q.GLANCE_OFF_KEY, *Q.GLANCE_SYNC, *Q.NO_SYNC_BUILD, Q.HAND_LAST, Q.HAND_NEVER, Q.GLANCE_OFF_LINE):
            self.assertIn(t, de.TEXTS)


class P4Test(unittest.TestCase):
    """Settings › Backup after P4 (Oliver/legal 10.12.): destinations first, the row usable only with one."""

    def items(self, **cfg):
        from system import autobackup
        c, _, _ = ctrl()
        c.settings_changed = c.autobackup_badge = c.autobackup_check = lambda *a, **k: None
        autobackup.cfg(c.settings).update(cfg)
        return Q.auto_dest_items(UI(), c, lambda: None)

    def test_no_destination(self):
        p = self.items()
        self.assertFalse(find(p, "check")[0][1][1])
        self.assertFalse(find(p, "check")[0][2]["enabled"])
        self.assertFalse(find(p, "combo")[0][2]["enabled"])
        add = next(x for x in find(p, "button") if x[1][0] == "Add destination – up to 3 different")
        self.assertTrue(add[2]["primary"])
        self.assertIn("Choose a destination first.", texts(p))

    def test_on_but_destination_removed(self):
        self.assertIn(Q.tr(Q.AUTO_NO_PLACE), texts(self.items(on=True, lost=True)))
        self.assertNotIn(Q.tr(Q.AUTO_NO_PLACE), texts(self.items(on=False, lost=True)))

    def test_narrow_dropdown(self):
        names = [n for _, n in find(self.items(), "combo")[0][1][0]]
        self.assertTrue(all(" (" not in n for n in names))

    def test_server_two_columns(self):
        p = Q.server_items(UI())
        grid = find(p, "grid")[0]   # inside a narrow col: the columns close together
        self.assertEqual(grid[1][1], 2)
        self.assertTrue(grid[1][0][0][2]["bold"])
        self.assertTrue(any(x[1][0].endswith(" ↗") for x in find(p, "tag")))

    def test_german_p4(self):
        from locales import de
        for t in (*Q.BACKUP_INTRO, Q.ADD_DEST, Q.DEST_FIRST, Q.MANUAL, Q.MANUAL_LAST, Q.SERVER_E2E, Q.SERVER_MORE,
                  "Online and offline backups", "Continue without {acc}"):
            self.assertIn(t, de.TEXTS)
        self.assertEqual(de.TEXTS[Q.BACKUP_INTRO[2]], "Die Online-Sicherung hilft, ist aber keine Garantie.")


if __name__ == "__main__":
    unittest.main()
