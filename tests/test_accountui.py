"""Koppeln neu – Settings › Account (Oliver via Gordon 08.12.2026, legal's conditions 08.12., lead's points 08.12.):
the page in every state against a stand-in ctrl (performance' names: account_* / sync_status). In memory only.

    python -m unittest tests/test_accountui.py
"""
import types
import unittest
from unittest import mock

from tests.test_device_switch import UI, find
from ui import accountui as A

DEVS = [{"dev": "a", "name": "PC 1", "me": True, "os": "windows"},
        {"dev": "b", "name": "Phone 1", "os": "web", "dos": "android"}]


def setup(account="on", code="K7QMR 4RXTW 9WHCB 2NPAF 6JDLE", settings=None, **status):
    settings = {"device_name": "PC 1", **(settings or {})}
    calls = []
    st = {"account": account, **status}

    def rec(name):
        return lambda *a: calls.append((name,) + a)
    ctrl = types.SimpleNamespace(sync_status=st, settings=dict(settings or {}), account_code=lambda: code,
                                 sync_devices=lambda: DEVS)
    for n in ("account_create", "account_signin", "account_new_code", "device_remove", "account_delete",
              "removed_answer", "emptied_answer", "own_code_seen", "account_store_code", "code_renewed_seen",
              "new_device_seen", "key_renewed_seen", "gone_seen", "gone_later"):
        setattr(ctrl, n, rec(n))
    b = types.SimpleNamespace(ctrl=ctrl, form=types.SimpleNamespace(refresh=lambda: None))
    return b, calls


def page(b):
    return A.page(UI(), b)


def labels(p):
    return [x[1][0] for x in find(p, "label")] + [x[1][0] for x in find(p, "note")]


def buttons(p):
    return {x[1][0]: x for x in find(p, "button")}


class AccountPageTest(unittest.TestCase):
    def setUp(self):   # 0.9.14 way B: these tests stand in Full Orbit with the age answered (WayBTest: outside it)
        p = mock.patch.object(A, "joined", lambda ctrl: True)
        p.start()
        self.addCleanup(p.stop)

    def test_none_offers_create(self):
        b, calls = setup("none", code="")
        p = page(b)
        buttons(p)[A.acc(A.CREATE)][1][1]()
        self.assertEqual(calls, [("account_create",)])

    def test_code_hidden_until_show(self):   # 0.9.14 (lead 10.12.): [Show] [Copy] instead of „Click to show“
        b, _ = setup()
        p = page(b)
        code = find(p, "code")[0]
        self.assertTrue(code[2]["blurred"])
        self.assertFalse(code[2].get("hint"))                   # no words and no dots on it (Oliver 10.12.)
        key = "K7QMR 4RXTW 9WHCB 2NPAF 6JDLE"                       # setup()'s code
        self.assertNotEqual(code[1][0], key)                # blurred: a stand-in, never the key itself
        self.assertEqual(len(code[1][0]), len(key))
        self.assertEqual([i for i, c in enumerate(code[1][0]) if c == " "], [i for i, c in enumerate(key) if c == " "])
        keys = buttons(p)
        self.assertIn(A.SHOW, keys)
        self.assertIn(A.COPY, keys)
        keys[A.SHOW][1][1]()
        p = page(b)
        self.assertFalse(find(p, "code")[0][2]["blurred"])
        buttons(p)[A.HIDE][1][1]()                            # and back
        self.assertTrue(find(page(b), "code")[0][2]["blurred"])

    def test_copy_then_copied_briefly(self):
        b, _ = setup()
        clip, timers = [], []
        fake_gui = types.SimpleNamespace(QGuiApplication=types.SimpleNamespace(
            clipboard=lambda: types.SimpleNamespace(setText=clip.append)))
        fake_core = types.SimpleNamespace(QTimer=types.SimpleNamespace(singleShot=lambda ms, f: timers.append((ms, f))))
        with mock.patch.dict("sys.modules", {"PySide6.QtGui": fake_gui, "PySide6.QtCore": fake_core}), \
                mock.patch("PySide6.QtGui", fake_gui, create=True), mock.patch("PySide6.QtCore", fake_core, create=True):
            buttons(page(b))[A.COPY][1][1]()
        self.assertEqual(clip, ["K7QMR 4RXTW 9WHCB 2NPAF 6JDLE"])   # the real key, though the field is hidden (lead 10.12.)
        self.assertTrue(find(page(b), "code")[0][2]["blurred"])
        self.assertNotEqual(clip[0], A.stand_in(clip[0]))
        self.assertIn(A.COPIED, buttons(page(b)))
        self.assertEqual(timers[0][0], A.COPIED_MS)
        timers[0][1]()
        self.assertIn(A.COPY, buttons(page(b)))

    def test_rename_in_every_row(self):   # 0.9.14 (Oliver 10.12.): „Rename“ was gone with „Your devices“
        b, calls = setup()
        b.ctrl.device_rename = lambda name, dev=None: calls.append(("device_rename", name, dev))
        p = page(b)
        renames = [x for x in find(p, "button") if x[1][0] == "Rename"]
        self.assertEqual(len(renames), 2)                     # this device and the phone
        renames[1][1][1]()                                    # the phone
        p = page(b)
        field = find(p, "edit")[0]
        self.assertEqual(field[1][0], "Phone 1")
        field[1][1]("Tablet")
        buttons(p)["Save"][1][1]()
        self.assertEqual(calls[-1], ("device_rename", "Tablet", "b"))
        self.assertEqual(find(page(b), "edit"), [])

    def test_rename_empty_shows_nickname_as_placeholder(self):   # lead 10.12.: empty = the nickname again
        b, calls = setup()
        b.ctrl.device_rename = lambda name, dev=None: calls.append(("device_rename", name, dev))
        [x for x in find(page(b), "button") if x[1][0] == "Rename"][0][1][1]()   # this device
        p = page(b)
        ph = find(p, "edit")[0][2].get("placeholder")
        self.assertTrue(ph and ph != "PC 1")                 # its three-word nickname, not its typed name
        find(p, "edit")[0][1][1]("")
        buttons(p)["Save"][1][1]()
        self.assertEqual(calls[-1], ("device_rename", "", None))

    def test_new_code_page_red_hint_no_last5(self):
        b, _ = setup()
        buttons(page(b))[A.tr(A.NEW_CODE)][1][1]()
        b.ctrl.sync_status["new_code"] = "ok"
        p = page(b)
        self.assertFalse(find(p, "code")[0][2]["blurred"])
        self.assertIn(A.acc(A.RED[0]), labels(p))
        self.assertEqual(find(p, "edit"), [])                # legal 08.12.: no last-5 check
        self.assertIn(A.NOTED, buttons(p))
        self.assertEqual(find(p, "group")[0][1], A.tr(A.NEW_CODE))  # not the page's word twice (lead 08.12.)

    def test_code_page_stays_until_noted_across_starts(self):   # lead/legal 09.12.
        for make, head in (("account_create", A.tr(A.YOUR_CODE)), ("account_new_code", A.tr(A.NEW_CODE))):
            b, calls = setup("none" if make == "account_create" else "on")
            p = page(b)
            buttons(p)[A.acc(A.CREATE) if make == "account_create" else A.tr(A.NEW_CODE)][1][1]()
            b.ctrl.sync_status.update(account="on", create="ok", new_code="ok")
            p = page(b)
            self.assertFalse(find(p, "code")[0][2]["blurred"])                 # fresh: open
            self.assertEqual(A.note_due(b.ctrl), "create" if head == A.tr(A.YOUR_CODE) else "renew")
            b.form = types.SimpleNamespace(refresh=lambda: None)
            b.__dict__.pop("account_ui")                                        # a new start: the page's memory is gone
            for k in ("create", "new_code"):
                b.ctrl.sync_status.pop(k)
            p = page(b)
            self.assertEqual(find(p, "group")[0][1], head)                     # still there …
            self.assertTrue(find(p, "code")[0][2]["blurred"])                  # … the code blurred behind [Show]
            self.assertIn(A.RED[2], labels(p))
            buttons(p)[A.NOTED][1][1]()
            self.assertEqual(A.note_due(b.ctrl), "")
            self.assertNotIn(A.NOTED, buttons(page(b)))                        # the normal page again

    def test_note_dot_on_gear_while_waiting(self):   # lead 09.12. (PC = web): a dot until „I've noted it“
        from system.upkeep_ctl import UpkeepControl
        b, _ = setup("none")
        dots = {}
        c = b.ctrl
        c.stream = types.SimpleNamespace(set_badge=lambda k, v: dots.__setitem__(k, v))
        c.shell = types.SimpleNamespace(backends={})
        c.autobackup_badge = lambda: UpkeepControl.autobackup_badge(c)
        c.settings["backup_risk_ok"] = True                                 # no backup lamp in the way
        c.autobackup_badge()
        self.assertFalse(dots["settings"])
        buttons(page(b))[A.acc(A.CREATE)][1][1]()
        c.sync_status.update(account="on", create="ok")
        page(b)                                                              # the fresh code page
        self.assertTrue(dots["settings"])
        buttons(page(b))[A.NOTED][1][1]()
        self.assertFalse(dots["settings"])

    def test_legal_0912_texts(self):
        from locales import de
        # the name „account key“ (lead/legal 09.12.): only the word swapped, line 3 stays
        self.assertEqual(tuple(A.tr(x) for x in A.RED[:3]), (
            "Keep this account key outside this device – on paper or in a password manager.",
            "If no device is left, only this account key gets your online backup back.",
            "We don't know it and can't send it to you."))
        self.assertEqual(de.TEXTS[A.RED[1]], "Ist kein Gerät mehr da, holt nur dieser {key} deine Online-Sicherung zurück.")
        self.assertEqual(de.TEXTS[A.NOTED], "Ich habe ihn notiert")

    def test_remove_asks_never_at_once_then_the_key_by_itself(self):
        b, calls = setup()
        next(x for x in find(page(b), "button") if x[1][0] == "✕")[1][1]()
        p = page(b)
        self.assertTrue(any(A.RM_ASK[1] in t for t in labels(p)))
        self.assertNotIn("at once", " ".join(A.RM_ASK))      # legal 08.12.
        self.assertNotIn("right away", " ".join(A.RM_ASK))
        buttons(p)[A.RM_YES][1][1]()
        self.assertEqual(calls, [("device_remove", "b")])
        # D (legal c, D2): the new key comes by itself – no question, nothing blinks
        self.assertFalse(buttons(page(b))[A.tr(A.NEW_CODE)][2].get("blink"))
        b.ctrl.sync_status["remove"] = "ok"
        self.assertIn(A.tr(A.RM_KEY_NEW), labels(page(b)))
        self.assertFalse(hasattr(A, "RM_NEW"))
        b.ctrl.sync_status["key_due"] = int(__import__("time").time()) - 1   # the new key is still being made
        text = labels(page(b))
        self.assertNotIn(A.tr(A.RM_KEY_NEW), text)
        self.assertFalse(any(t.startswith(A.tr(A.KEY_DUE)[:12]) for t in text))
        b.ctrl.sync_status["key_due"] = 0
        # lead 09.12.: the removed device leaves the list at once (only one ✕ left)
        self.assertEqual(sum(1 for x in find(page(b), "button") if x[1][0] == "✕"), len(DEVS) - 2)

    def test_delete_names_devices_server_weeks_friends(self):
        b, calls = setup()
        buttons(page(b))[A.acc(A.DELETE)][1][1]()
        text = " ".join(labels(page(b)))
        for part in ("other devices are emptied", "copy stays there", "at once", "4 weeks", "friends"):
            self.assertIn(part, text)
        buttons(page(b))[A.acc(A.DEL_YES)][1][1]()
        self.assertEqual(calls, [("account_delete",)])

    def test_removed_asks_was_that_you(self):
        b, calls = setup("removed", code="")
        p = A.removed_items(UI(), b.ctrl, {}, lambda: None)
        self.assertIn(A.REMOVED_ASK, labels(p))
        self.assertIn(A.REMOVED_YES, buttons(p))

    def test_gone_asks_nothing(self):
        # Oliver 10.12. (.143): no „empty or keep“ – it empties itself; a button only when the copy failed
        b, calls = setup("deleted_elsewhere", code="", account_by="PC 1")
        p = A.gone_items(UI(), b.ctrl, {}, lambda: None)
        self.assertEqual(buttons(p), {})
        b, calls = setup("deleted_elsewhere", code="", account_by="PC 1", wipe="failed")
        bs = buttons(A.gone_items(UI(), b.ctrl, {}, lambda: None))
        bs[A.TRY_AGAIN][1][1]()
        bs[A.LATER][1][1]()   # lead 10.12.: only closes the screen
        self.assertEqual(calls, [("emptied_answer", True), ("gone_later",)])
        b, calls = setup("deleted_later", code="", account_by="PC 1", wipe="failed")
        p = page(b)   # the settings page shows the same lines, without „Later“
        self.assertIn(A.TRY_AGAIN, buttons(p))
        self.assertNotIn(A.LATER, buttons(p))

    def test_gone_done_says_it_and_where_the_copy_is(self):
        b, calls = setup("deleted_done", code="", account_by="PC 1")
        with mock.patch("system.datastore.removed_copies", lambda: [{"until": 1799999999, "folder": "x"}]):
            p = A.gone_done_items(UI(), b.ctrl, {}, lambda: None)
        text = " ".join(labels(p))
        self.assertIn("PC 1", text)
        for line in A.GONE_DONE:
            self.assertIn(line, text)
        bs = buttons(p)
        self.assertTrue(any(k.startswith("Restore data (until ") for k in bs))   # the way back, right here
        bs[A.OK][1][1]()
        self.assertEqual(calls, [("gone_seen",)])
        b, _ = setup("deleted_done", code="")
        self.assertIn("another device", " ".join(labels(A.gone_done_items(UI(), b.ctrl, {}, lambda: None))))

    def test_own_code_dropped_seen(self):
        b, calls = setup(own_code_dropped=True)
        p = page(b)
        self.assertIn("New account key (formerly: code).", labels(p))   # D (legal D1): it goes to all devices
        self.assertIn(A.OWN_DROPPED[1], labels(p))                           # legal: also the password manager
        self.assertEqual(find(p, "code"), [])                                # hidden until „View code“
        buttons(p)[A.tr(A.OWN_VIEW)][1][1]()
        p = page(b)
        self.assertFalse(find(p, "code")[0][2]["blurred"])
        self.assertIn(A.RED[2], labels(p))                                   # lead 09.12.: the red lines here too
        self.assertEqual(calls, [])                                          # stays until „I've noted it“
        buttons(p)[A.NOTED][1][1]()
        self.assertIn(("own_code_seen",), calls)

    def test_store_once_and_switch_off(self):
        b, calls = setup(code="")
        p = page(b)
        self.assertEqual(find(p, "group")[0][1], A.tr(A.STORE))
        buttons(p)[A.STORE_BTN]   # the field's key
        b2, _ = setup(code="", settings={"code_store_once": False})
        self.assertNotIn(A.tr(A.STORE), [g[1] for g in find(page(b2), "group")])

    def test_code_renewed_after_update_stays_until_got_it(self):   # performance § 4: the first device after the update
        b, calls = setup(code_renewed=1765200000)
        p = page(b)
        self.assertIn(A.OWN_DROPPED[1], labels(p))
        page(b)                                                         # a second build: still there
        self.assertEqual(calls, [])
        buttons(page(b))[A.NOTED][1][1]()
        self.assertEqual(calls, [("code_renewed_seen",)])
        self.assertNotIn(A.NOTED, buttons(page(b)))

    def test_new_code_made_elsewhere(self):
        b, _ = setup(code="", settings={"code_store_once": False}, code_new_on="Phone 1")
        p = page(b)
        self.assertTrue(any("Phone 1" in t and "new account key is on" in t for t in labels(p)))
        self.assertIn(A.RENEWED[1], labels(p))
        self.assertIn(A.STORE_BTN, buttons(p))

    def test_no_code_yet(self):
        b, calls = setup(code="", account_no_code=True)
        buttons(page(b))[A.tr(A.NO_CODE_BTN)][1][1]()
        self.assertEqual(calls, [("account_new_code",)])

    def test_last_device_sign_out_offers_delete(self):
        b, calls = setup(leave_last=True)
        p = page(b)
        self.assertIn(A.acc(A.LEAVE_LAST), labels(p))
        [x for x in find(p, "button") if x[1][0] == A.acc(A.DELETE)][0][1][1]()   # the offer under this device's row
        self.assertIn(A.acc(A.DEL_ASK[0]), labels(page(b)))
        self.assertEqual(calls, [])                                         # only asked, nothing deleted

    def test_delete_reachable_in_core_and_near_orbit(self):   # legal 08.12.: not tied to the Orbit level
        for lv in ("core", "near"):
            b, _ = setup(settings={"orbit": lv})
            b.ctrl.sync_orbit_ok = lambda: False
            self.assertIn(A.acc(A.DELETE), buttons(page(b)))

    def test_orbit_leave_names_backup_and_way(self):   # legal 08.12.: leaving Full Orbit keeps the backup
        from ui import qsetpages
        with mock.patch("ui.backupui.built", return_value=True):
            note = qsetpages.leave_note(None)
        self.assertIn("6 months (183 days)", note)
        self.assertIn("Settings → Account", note)
        from locales import de
        for x in qsetpages.LEAVE_BACKUP:
            self.assertIn(x, de.TEXTS)

    def test_word_in_one_place(self):
        with mock.patch.object(A, "WORD", "code"):
            self.assertEqual(A.acc(A.DELETE), "Delete code online")
            self.assertEqual(A.acc(A.TITLE), "Code")

    def test_legal_0812_texts(self):
        # legal 08.12. (Koppeln neu): one number for the backup (183 days, „access“); the 30-day copy line (A1)
        from locales import de
        self.assertEqual(A.RED[3], "Without access we delete the data after 6 months (183 days).")
        self.assertEqual(de.TEXTS[A.RED[3]], "Ohne Zugriff löschen wir die Daten nach 6 Monaten (183 Tagen).")
        self.assertEqual(de.TEXTS[A.COPY_STAYS], "Eine Kopie bleibt 30 Tage auf diesem Gerät – ohne deinen {key}.")

    def test_copy_line_under_reset_and_empty(self):
        # legal 08.12. (A1): both make the 30-day copy first (datastore.remove_copy) – the line says so
        b, _ = setup("removed", code="")
        self.assertIn(A.tr(A.COPY_STAYS), labels(A.removed_items(UI(), b.ctrl, {"ans": "yes"}, lambda: None)))
        self.assertNotIn(A.tr(A.COPY_STAYS), labels(A.removed_items(UI(), b.ctrl, {}, lambda: None)))   # only with „Reset“

    def test_server_texts_name_the_account(self):
        # legal 08.12.: „What is on the server“ and the Full Orbit line speak of the account, not the old switch
        from locales import de
        from system import orbit
        from ui import qsetpages, qsync
        for en in (qsetpages.SERVER_OFF, qsetpages.SERVER_ON, orbit.OUT["full"]):
            self.assertNotIn("Online backup and sync", en)
            self.assertNotIn("Online-Sicherung und Abgleich", de.TEXTS[en])
        self.assertTrue(qsetpages.SERVER_OFF.startswith("Without an account,"))
        self.assertTrue(qsetpages.SERVER_ON.startswith("With an account, your online backup is stored there too:"))
        self.assertIn("If you delete your account online, we delete the online backup at once (our server's backup "
                      "copies: up to 4 weeks)", qsetpages.SERVER_ON)
        self.assertTrue(de.TEXTS[qsetpages.SERVER_ON].startswith("Mit Konto liegt dort zusätzlich deine Online-Sicherung:"))

    def test_server_lines_legal_0912(self):
        # legal 09.12. (2026-12-09-server-text-ein-code.md, first lines corrected the same day): word for word, the
        # „Besides that …“ line must stay; the code's name only through accountui.KEY
        from locales import de
        from ui import qsetpages
        # Oliver/legal 10.12.: two columns; the bold line says „Content“, then the technical line may go
        self.assertEqual(qsetpages.SERVER_ROWS[:2], (("In Core and Near Orbit", "nothing of yours"),
                                                     ("In Full Orbit", "a random ID, no name, no cards")))
        self.assertEqual(A.acc(qsetpages.SERVER_ROWS[-1][0]), "With an account")
        self.assertEqual(de.TEXTS[qsetpages.SERVER_E2E],
                         "Inhalte sind Ende-zu-Ende verschlüsselt. Wir können sie nicht lesen.")
        for left, right in qsetpages.SERVER_ROWS:
            self.assertIn(left, de.TEXTS)
            self.assertIn(right, de.TEXTS)
        self.assertEqual(A.acc(qsetpages.SERVER_KEY),
                         "With your account key you get your backup back or sign in more devices.")

    def test_account_box_two_lines(self):
        # Oliver via lead 09.12.: at most two lines – one that sells, legal's line (a must) in bold
        self.assertEqual(len(A.INTRO), 2)
        self.assertEqual(A.acc(A.INTRO[1]),
                         "Without your account key and without a device nobody gets to your backup – not even us.")
        b, _ = setup("none", code="")
        texts = labels(A.page(UI(), b))
        self.assertIn(A.acc(A.INTRO[0]), texts)
        self.assertIn(A.acc(A.INTRO[1]), texts)

    def test_moving_on_account_page(self):
        # Oliver via lead 09.12.: „Moving to another device“ moved here from Backup, in both states
        for st, code in (("none", ""), ("on", "K7QMR 4RXTW 9WHCB 2NPAF 6JDLE")):
            b, _ = setup(st, code=code)
            self.assertTrue([t for t in buttons(page(b)) if t.startswith(A.MOVING)], st)

    # ---------- D: one account key for everything (legal D1–D6, performance' sync_status names) ----------
    def test_key_once_per_hour_and_wait(self):
        import time
        b, _ = setup()
        self.assertIn(A.tr(A.NEW_LINE) + " " + A.tr(A.KEY_ONCE_HOUR), labels(page(b)))   # D3
        t = time.time() + 1800
        b.ctrl.sync_status["code_wait_until"] = t
        p = page(b)
        self.assertIs(buttons(p)[A.tr(A.NEW_CODE)][2].get("enabled"), False)
        self.assertIn(A.tr(A.KEY_WAIT).format(time=A.hhmm(t)), labels(p))
        b.ctrl.sync_status["code_wait_until"] = time.time() - 5   # over: free again
        self.assertIsNot(buttons(page(b))[A.tr(A.NEW_CODE)][2].get("enabled"), False)

    def test_key_due_after_removal(self):
        import time
        t = time.time() + 600
        b, _ = setup(key_due=t)
        self.assertIn("New account key comes at " + A.hhmm(t) + ". Until then the old one is valid.", labels(page(b)))

    def test_new_device_and_key_renewed_one_line_ok_each(self):
        b, calls = setup(new_devices=["Phone 2", "Laptop"], key_renewed_by="Phone 2")
        self.assertTrue(A.notices_due(b.ctrl))
        p = page(b)
        text = labels(p)
        self.assertIn("New device: <b>Phone 2</b>, <b>Laptop</b>. Don't know it? Remove it with ✕.", text)   # legal P1
        self.assertIn("New account key from <b>Phone 2</b> – the old one no longer works.", text)
        oks = [x for x in find(p, "button") if x[1][0] == A.tr(A.OK)]
        self.assertEqual(len(oks), 2)
        oks[0][1][1]()
        self.assertEqual(calls, [("new_device_seen", "Phone 2"), ("new_device_seen", "Laptop")])
        oks[1][1][1]()
        self.assertIn(("key_renewed_seen",), calls)
        self.assertFalse(A.notices_due(b.ctrl))
        self.assertEqual([x for x in find(page(b), "button") if x[1][0] == A.tr(A.OK)], [])

    def test_key_renewed_by_unknown_device(self):
        b, _ = setup(key_renewed_by="")
        self.assertIn(A.tr(A.KEY_RENEWED_ANY), labels(page(b)))

    def test_own_dropped_no_longer_only_this_device(self):   # legal D1
        self.assertNotIn("only on this device", A.OWN_DROPPED[0])
        self.assertIn("(formerly: code)", A.OWN_DROPPED[0])

    def test_all_texts_in_german(self):
        from locales import de
        self.assertEqual([t for t in A.TEXTS if t not in de.TEXTS], [])




class NoCodeHintsTest(unittest.TestCase):
    def test_new_device_hint_also_without_a_code(self):
        # the dot on „Account and devices“ counts V1/V2 – the no-code page must show them too
        b, calls = setup(account_no_code=True, new_devices=["Phone 2"])
        self.assertTrue(A.notices_due(b.ctrl))
        p = page(b)
        self.assertTrue(any(t.startswith("New device: <b>Phone 2</b>") for t in labels(p)))
        self.assertIn(A.tr(A.NO_CODE[0]), labels(p))
        buttons(p)[A.tr(A.OK)][1][1]()
        self.assertEqual(calls, [("new_device_seen", "Phone 2")])
        self.assertFalse(A.notices_due(b.ctrl))


class WaitNoErrorLineTest(unittest.TestCase):
    def test_429_only_the_time_line(self):
        # real box c1219d8: a new key right after creating -> 429; only „Possible again from hh:mm“, not the error line
        import time
        b, _ = setup(new_code="error", code_wait_until=int(time.time()) + 600)
        text = labels(page(b))
        self.assertTrue(any(t.startswith(A.tr(A.KEY_WAIT).split("{")[0]) for t in text))
        self.assertNotIn(A.why_text(b.ctrl), text)
        b.ctrl.sync_status["code_wait_until"] = 0                 # another error: the why line as before
        self.assertIn(A.why_text(b.ctrl), labels(page(b)))


class WayBTest(unittest.TestCase):
    """0.9.14 way B (Oliver 12.12.2026, legal 12.12.): outside Full Orbit „Create“ leads to the view „Full Orbit“ –
    nothing reaches the box before both switches are on, coming back makes nothing by itself."""

    def run_page(self, settings=None, level="near"):
        b, calls = setup("none", code="", settings=settings)
        lv = {"v": level}
        for p in (mock.patch("system.orbit.level", lambda s: lv["v"]),
                  mock.patch("system.orbit.set_level", lambda ctrl, v: lv.update(v=v) or True)):
            p.start()
            self.addCleanup(p.stop)
        return b, calls, lv

    def consents(self, p):
        return {x[1][0]: x for x in find(p, "consent")}

    def test_clean_page_then_orbit_view_no_call_before_both_switches(self):
        b, calls, lv = self.run_page()
        p = page(b)
        self.assertEqual(find(p, "consent"), [])                       # the clean page: no switch
        buttons(p)[A.acc(A.CREATE)][1][1]()
        self.assertEqual(calls, [])                                    # nothing to the box
        self.assertNotIn("setup", b.account_ui)
        p = page(b)
        self.assertEqual(labels(p)[:2], [A.tr(A.ORBIT_NEED), A.tr(A.ORBIT_LINE)])
        self.assertNotIn(A.tr(A.ORBIT_ON), labels(p))
        c = self.consents(p)
        self.assertEqual([x[1][1] for x in c.values()], [False, False])   # never on beforehand
        self.assertNotIn(A.acc(A.CREATE), buttons(p))                  # the view has no „Create“
        from system import orbit
        c[A.tr(orbit.OK_KEY)][1][2](True)                              # one switch alone: still nothing
        self.assertEqual((calls, lv["v"]), ([], "near"))
        self.consents(page(b))[A.tr(orbit.AGE)][1][2](True)            # both: Full Orbit, the age stored
        self.assertEqual(lv["v"], "full")
        self.assertTrue(orbit.age_ok(b.ctrl.settings))
        p = page(b)
        self.assertIn(A.tr(A.ORBIT_ON), labels(p))
        buttons(p)[A.tr(A.ORBIT_BACK)][1][1]()                         # back: the account page, nothing made
        self.assertEqual(calls, [])
        p = page(b)
        self.assertNotIn(A.tr(A.ORBIT_NEED), labels(p))
        buttons(p)[A.acc(A.CREATE)][1][1]()                            # only „Create“ makes it
        self.assertEqual(calls, [("account_create",)])

    def test_back_without_switches_and_create_leads_there_again(self):
        b, calls, lv = self.run_page()
        buttons(page(b))[A.acc(A.CREATE)][1][1]()
        buttons(page(b))[A.tr(A.ORBIT_BACK)][1][1]()
        self.assertEqual((calls, lv["v"]), ([], "near"))
        buttons(page(b))[A.acc(A.CREATE)][1][1]()
        self.assertEqual(calls, [])
        self.assertIn(A.tr(A.ORBIT_NEED), labels(page(b)))
        self.assertEqual([x[1][1] for x in find(page(b), "consent")], [False, False])   # a fresh visit: off again

    def test_one_switch_off_again_the_level_of_before(self):
        from system import orbit
        b, calls, lv = self.run_page()
        buttons(page(b))[A.acc(A.CREATE)][1][1]()
        self.consents(page(b))[A.tr(orbit.AGE)][1][2](True)
        self.consents(page(b))[A.tr(orbit.OK_KEY)][1][2](True)
        self.assertEqual(lv["v"], "full")
        self.consents(page(b))[A.tr(orbit.OK_KEY)][1][2](False)
        self.assertEqual(lv["v"], "near")
        self.assertNotIn(A.tr(A.ORBIT_ON), labels(page(b)))

    def test_full_orbit_without_age_asks_13_alone(self):
        from system import orbit
        b, calls, lv = self.run_page(level="full")
        buttons(page(b))[A.acc(A.CREATE)][1][1]()
        self.assertEqual(calls, [])
        c = self.consents(page(b))
        self.assertEqual(list(c), [A.tr(orbit.AGE)])                   # no „Understood“
        c[A.tr(orbit.AGE)][1][2](True)
        self.assertIn(A.tr(A.ORBIT_ON), labels(page(b)))
        buttons(page(b))[A.tr(A.ORBIT_BACK)][1][1]()
        buttons(page(b))[A.acc(A.CREATE)][1][1]()
        self.assertEqual(calls, [("account_create",)])

    def test_full_orbit_with_age_creates_at_once(self):
        b, calls, lv = self.run_page(settings={"orbit_age": {"ok": True, "t": 1}}, level="full")
        buttons(page(b))[A.acc(A.CREATE)][1][1]()
        self.assertEqual(calls, [("account_create",)])

    def test_legal_1212_texts(self):
        from locales import de
        for en, ger in ((A.ORBIT_NEED, "Ein Konto gibt es nur im Ganzen Orbit."),
                        (A.ORBIT_LINE, "Zum Ganzen Orbit gehören der Abgleich deiner Geräte und die Online-Sicherung."),
                        (A.ORBIT_ON, "Ganzer Orbit ist an."), (A.ORBIT_BACK, "Zurück zum Konto")):
            self.assertEqual(de.TEXTS[en], ger)
        self.assertEqual(A.ORBIT_NEED, "An account needs Full Orbit.")
        self.assertEqual(A.ORBIT_LINE, "Full Orbit includes syncing your devices and the online backup.")


if __name__ == "__main__":
    unittest.main()


class DayFormatTest(unittest.TestCase):
    def test_restore_date_per_language(self):
        # legal 10.12.: „09.01.2027“ in German, „9 Jan 2027“ in English
        import time
        from system import i18n
        from ui import backupui
        t = time.mktime((2027, 1, 9, 12, 0, 0, 0, 0, -1))
        with mock.patch.object(i18n, "LANG", "de"):
            self.assertEqual(backupui.fmt_day(t), "09.01.2027")
        with mock.patch.object(i18n, "LANG", "en"):
            self.assertEqual(backupui.fmt_day(t), "9 Jan 2027")


class CreateWaitTest(unittest.TestCase):
    def test_create_refused_shows_when_again(self):
        # legal 10.12. (.145): delete + new once an hour – 429 code_wait on create says when, nothing else changes
        import time
        b, _ = setup("none", code="", create="error", why="other", code_wait_until=int(time.time()) + 1800)
        text = " ".join(labels(page(b)))
        self.assertIn("You can create a new account again from", text)
        self.assertNotIn(A.tr(A.WHY_OTHER), text)
        b, _ = setup("none", code="", create="error", why="other")   # no wait: the reason as before
        self.assertIn(A.tr(A.WHY_OTHER), " ".join(labels(page(b))))


class AgeAskedOnceTest(unittest.TestCase):
    """Oliver/legal 10.12. (round 2): the 13+ answer and „Understood“ are asked once per device. Full Orbit on + the
    answer on this device: neither switch anywhere (Settings › Account „I have an account“, the setup's „Sign in“ and
    online-backup pages – e.g. after the device was emptied); without the answer, or outside Full Orbit: as before."""

    def account_box(self, on, age):
        from system import orbit
        from ui import qsync
        s = {"orbit_age": {"ok": True, "t": 1}} if age else {}
        ctrl = types.SimpleNamespace(settings=s, sync_orbit_ok=lambda: on)
        with mock.patch("net.relay.enabled", lambda settings: on), mock.patch.object(orbit, "set_level", lambda c, lvl: None):
            return [x[1][0] for x in find(qsync.consent_items(UI(), ctrl, {}, lambda: None), "consent")]

    def setup_page(self, on, age):
        from ui import onboarding
        s = {"orbit_age": {"ok": True, "t": 1}} if age else {}
        ob = onboarding.Onboarding.__new__(onboarding.Onboarding)
        ob.ctrl, ob.s, ob.st, ob.dlg = types.SimpleNamespace(settings=s), s, {}, None
        with mock.patch("net.relay.enabled", lambda settings: on):
            got = [x[1][0] for x in find(ob._consent(UI()), "consent")]
        return got, ob.st.get("full_ok")

    def test_full_orbit_and_age_confirmed_asks_nothing(self):
        self.assertEqual(self.account_box(True, True), [])
        self.assertEqual(self.setup_page(True, True), ([], True))   # the page goes on (sign in / restore allowed)

    def test_full_orbit_without_the_age_here_asks_both(self):
        from system import orbit
        self.assertEqual(self.setup_page(True, False)[0], [A.tr(orbit.AGE), A.tr(orbit.OK_KEY)])

    def test_outside_full_orbit_as_before(self):
        from system import orbit
        self.assertEqual(self.account_box(False, True), [A.tr(orbit.OK_KEY)])
        self.assertEqual(self.account_box(False, False), [A.tr(orbit.AGE), A.tr(orbit.OK_KEY)])
        self.assertEqual(self.setup_page(False, True)[0], [A.tr(orbit.OK_KEY)])

    def test_the_answer_stays_on_this_device(self):
        # never synced, never in a backup or taken from one, kept when the device is emptied
        import pathlib
        import tempfile
        from collection import syncops
        from system import datastore
        self.assertIn("orbit_age", syncops.LOCAL_SETTINGS)
        self.assertIn("orbit_age", datastore.NOT_IN_BACKUP)
        self.assertIn("orbit_age", datastore.DEVICE_SETTINGS)
        s = {"orbit_age": {"ok": True, "t": 1}, "profile": {"name": "x"}}
        with tempfile.TemporaryDirectory() as tmp, mock.patch.object(datastore, "personal_roots", lambda: []),                 mock.patch.object(datastore, "DATA", pathlib.Path(tmp)):
            datastore.wipe_personal(s)
        self.assertEqual(s.get("orbit_age"), {"ok": True, "t": 1})


class DeleteLinesTest(unittest.TestCase):
    """Oliver 10.12. (round 2): A „Account deleted. This device keeps everything.“ once, as a success line – never on a
    new account; B before deleting, „This device keeps everything.“ in bold (the same words)."""

    def test_keeps_everything_bold_in_the_question(self):
        b, _ = setup("on")
        b.__dict__["account_ui"] = {"ask_delete": True}
        bold = [x[1][0] for x in find(page(b), "label") if x[2].get("bold")]
        self.assertIn(A.tr(A.DEL_ASK[-1]), bold)

    def test_deleted_line_once_without_an_account_never_with_a_new_one(self):
        b, _ = setup("none", code="", delete="ok")
        self.assertIn(A.acc(A.DEL_DONE), labels(page(b)))
        b, _ = setup("on", delete="ok")   # a new account before the line was dropped: never shown there
        self.assertNotIn(A.acc(A.DEL_DONE), labels(page(b)))
