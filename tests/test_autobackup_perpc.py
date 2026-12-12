"""Automatic backup per PC (Oliver 10.12.2026): two PCs share one backup folder (a cloud folder) – each writes,
counts, prunes and cleans up only its own files; old files without a PC name stay; „latest backup“ is this PC's."""
import datetime
import os
import time
import unittest
from unittest import mock

from system import autobackup, datastore, wipe
from tests.test_autobackup import _Home


def pc(name):
    return mock.patch.dict(os.environ, {"COMPUTERNAME": name})


class PerPC(_Home):
    def folder(self):
        f = self.stick / autobackup.FOLDER
        f.mkdir(exist_ok=True)
        return f

    def plant(self, name, hours, minutes=0):
        """Backups of PC name, one per hour for hours hours (newest first); -> paths."""
        out = []
        now = time.time() - minutes * 60
        with pc(name):
            for h in range(hours):
                ts = now - h * 3600
                f = self.folder() / autobackup.backup_name(ts)
                f.write_bytes(b"x")
                os.utime(f, (ts, ts))
                out.append(f)
        return out

    def test_name_sanitized(self):
        for raw, tag in (("DESKTOP-AB12", "DESKTOP-AB12"), ("Kim's PC", "Kim-s-PC"), ("  ", "PC"), ("", "PC"),
                         ("a" * 50, "a" * 30), ("--x__", "x"), ("2026-12-10 12-00", "2026-12-10-12-00")):
            with pc(raw), mock.patch("platform.node", return_value=""):
                self.assertEqual(autobackup.pc_name(), tag, raw)
                self.assertRegex(autobackup.backup_name(), r"^BentCorner backup \([A-Za-z0-9_-]+\) \d{4}-\d\d-\d\d \d\d-\d\d\.zip$")

    def test_two_pcs_one_folder(self):
        a = self.plant("PC-A", 8)
        b = self.plant("PC-B", 8, minutes=1)
        old = []
        for d in range(3):   # before 10.12.: no PC name
            f = self.folder() / time.strftime("BentCorner backup %Y-%m-%d %H-%M.zip", time.localtime(time.time() - d * 86400))
            f.write_bytes(b"x")
            old.append(f)
        with pc("PC-A"):
            autobackup._prune(self.folder())
        self.assertEqual(set(self.folder().glob("BentCorner backup (PC-A) *.zip")), set(a[:5]))   # A: its last 5
        self.assertTrue(all(f.exists() for f in b + old))                                       # B and old untouched
        with pc("PC-B"):
            autobackup._prune(self.folder())
        self.assertEqual(set(self.folder().glob("BentCorner backup (PC-B) *.zip")), set(b[:5]))
        self.assertEqual(set(self.folder().glob("BentCorner backup (PC-A) *.zip")), set(a[:5]))
        self.assertTrue(all(f.exists() for f in old))                                           # never deleted

    def test_date_like_pc_name_does_not_confuse(self):
        with pc("2026-12-10 12-00"):
            name = autobackup.backup_name(datetime.datetime(2026, 12, 11, 9, 30).timestamp())
            self.assertEqual(name, "BentCorner backup (2026-12-10-12-00) 2026-12-11 09-30.zip")
            self.assertEqual(autobackup.own(name), "2026-12-11 09-30")
            self.assertFalse(autobackup.is_old(name))
        with pc("PC-A"):
            self.assertIsNone(autobackup.own(name))                       # another PC's
            self.assertIsNone(autobackup.own("BentCorner backup 2026-12-11 09-30.zip"))   # old: nobody's
            self.assertIsNone(autobackup.own("BentCorner backup PC A 2026-12-11 09-30.zip"))   # a space: not ours
            self.assertTrue(autobackup.is_old("BentCorner backup 2026-12-11 09-30.zip"))

    def test_partials_only_own_and_old(self):
        f = self.folder()
        stale = time.time() - 7200
        parts = {"own_old": f"BentCorner backup PC 1 (PC-A) 2026-12-10 10-00.zip.{os.getpid()}.partial",
                 "own_fresh": "BentCorner backup (PC-A) 2026-12-10 12-00.zip.77.partial",
                 "other_old": "BentCorner backup PC 1 (PC-B) 2026-12-10 10-00.zip.55.partial",
                 "legacy_old": "BentCorner backup 2026-12-09 10-00.zip.partial"}
        for k, n in parts.items():
            (f / n).write_bytes(b"x")
            if k != "own_fresh":
                os.utime(f / n, (stale, stale))
        with pc("PC-A"):
            autobackup._prune(f)
        left = {k for k, n in parts.items() if (f / n).exists()}
        self.assertEqual(left, {"own_fresh", "other_old"})

    def test_run_writes_own_name_and_keeps_the_others(self):
        self.fill()
        autobackup.add_target(self.s, self.stick)
        with pc("PC-B"):
            self.assertTrue(autobackup.run(self.s, force=True)[0][1])
        with pc("PC-A"):
            out = autobackup.run(self.s, force=True, only_changed=False)
        self.assertTrue(out[0][1])
        names = sorted(p.name for p in self.folder().iterdir())
        self.assertEqual(len(names), 2, names)
        self.assertTrue(any(n.startswith("BentCorner backup (PC-A) ") for n in names))
        self.assertTrue(any(n.startswith("BentCorner backup (PC-B) ") for n in names))
        self.assertFalse(any(n.endswith(".partial") for n in names))
        with pc("PC-A"):   # the restore finds the new name (it takes any ZIP the user picks)
            mine = next(p for p in self.folder().iterdir() if p.name.startswith("BentCorner backup (PC-A) "))
            self.assertTrue(datastore.restore_backup(str(mine)))

    def test_nickname_shown_only(self):
        with pc("DESKTOP-AB12"):
            t = datetime.datetime(2026, 12, 10, 14, 5).timestamp()
            self.assertEqual(autobackup.backup_name(t, "PC 1"), "BentCorner backup PC 1 (DESKTOP-AB12) 2026-12-10 14-05.zip")
            self.assertEqual(autobackup.backup_name(t), "BentCorner backup (DESKTOP-AB12) 2026-12-10 14-05.zip")
            self.assertEqual(autobackup.backup_name(t, "desktop-ab12"), "BentCorner backup (DESKTOP-AB12) 2026-12-10 14-05.zip")
            for nick, shown in (("Kim's (alter) PC", "Kim's alter PC"), ('a/b\\c:d*e?"f<g>h|', "a b c d e f g h"),
                                ("  Büro   Laptop  ", "Büro Laptop"), ("2026-12-10 12-00", "2026-12-10 12-00"),
                                ("x" * 50, "x" * 30), ("...", "")):
                self.assertEqual(autobackup.nick_clean(nick), shown, nick)
                name = autobackup.backup_name(t, nick)
                self.assertEqual(autobackup.own(name), "2026-12-10 14-05", name)   # the nickname never shifts the time
                self.assertFalse(autobackup.is_old(name))

    def test_rename_keeps_files_same_nick_stays_apart(self):
        old_nick = self.plant_nick("PC-A", "PC 1", 4, minutes=200)       # before the rename
        new_nick = self.plant_nick("PC-A", "Büro", 3)                    # after
        other = self.plant_nick("PC-B", "Büro", 8, minutes=1)            # copied data folder: the same nickname
        with pc("PC-A"):
            autobackup._prune(self.folder())
        mine = set(self.folder().glob("BentCorner backup * (PC-A) *.zip"))
        self.assertEqual(mine, set(new_nick + old_nick[:2]))              # one set of 5 across both nicknames
        self.assertTrue(all(f.exists() for f in other))                   # never the other PC's, same nickname or not

    def plant_nick(self, name, nick, hours, minutes=0):
        out = []
        now = time.time() - minutes * 60
        with pc(name):
            for h in range(hours):
                ts = now - h * 3600
                f = self.folder() / autobackup.backup_name(ts, nick)
                f.write_bytes(b"x")
                os.utime(f, (ts, ts))
                out.append(f)
        return out

    def test_run_takes_the_nickname(self):
        self.fill()
        autobackup.add_target(self.s, self.stick)
        with pc("PC-A"):
            autobackup.run(self.s, force=True, nick="PC 1")
            self.s["device_name"] = "Laptop"
            autobackup.run(self.s, force=True, only_changed=False)        # nick None: the settings' name
        names = sorted(p.name for p in self.folder().iterdir())
        # both in the same hour: the newer one replaces the first (one per hour) – though its nickname differs
        self.assertEqual(len(names), 1, names)
        self.assertTrue(names[0].startswith("BentCorner backup Laptop (PC-A) "), names)
        with pc("PC-A"):
            autobackup.cfg(self.s)["targets"][0].pop("sum", None)
            res = autobackup.run(self.s, force=True, nick="PC 1")
        self.assertTrue(res[0][2].startswith("BentCorner backup PC 1 (PC-A) "), res)

    def test_backup_nick_from_the_device_list(self):
        from system import upkeep_ctl
        c = type("C", (), {})()
        c.settings = {"device_name": "Mine"}
        c.sync_devices = lambda: [{"dev": "x", "name": None, "n": 2, "kind": "pc", "me": False},
                                  {"dev": "y", "name": "Büro", "n": 1, "kind": "pc", "me": True}]
        self.assertEqual(upkeep_ctl.UpkeepControl.backup_nick(c), "Büro")
        c.sync_devices = lambda: []                                     # no device list yet: the settings' name
        self.assertEqual(upkeep_ctl.UpkeepControl.backup_nick(c), "Mine")
        del c.sync_devices
        c.settings = {}
        self.assertEqual(upkeep_ctl.UpkeepControl.backup_nick(c), "")

    def test_latest_backup_is_this_pcs(self):
        autobackup.add_target(self.s, self.stick)
        old = self.folder() / "BentCorner backup 2026-12-01 10-00.zip"
        old.write_bytes(b"x")
        os.utime(old, (time.time() - 7200,) * 2)
        mine = self.plant("PC-A", 1, minutes=60)[0]
        theirs = self.plant("PC-B", 1)[0]          # newer, but another PC's
        with pc("PC-A"):
            self.assertEqual(wipe.latest_backup(self.s)[0], str(mine))
        mine.unlink()
        with pc("PC-A"):
            self.assertEqual(wipe.latest_backup(self.s)[0], str(old))    # old ones without a name still count
        with pc("PC-B"):
            self.assertEqual(wipe.latest_backup(self.s)[0], str(theirs))


if __name__ == "__main__":
    unittest.main()
