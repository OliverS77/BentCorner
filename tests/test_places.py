"""Places in the file browser (Oliver 10.12.2026, DEV .138: his Proton Drive was missing): cloud folders from the
registry (only read), the OneDrive variables and home folder names; drives with what they are; nothing may hang."""
import os
import pathlib
import tempfile
import time
import unittest
from unittest import mock

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

from system import places  # noqa: E402


class Short(unittest.TestCase):
    def test_names(self):
        self.assertEqual(places._short("Proton Drive - My files", "ProtonDrive!S-1!x", "C:/x"), "Proton Drive")
        self.assertEqual(places._short("OneDrive - Personal", "OneDrive!S-1!Personal", "C:/x"), "OneDrive")
        self.assertEqual(places._short("@C:\\x\\cloud.dll,-101", "ProtonDrive!S-1!x", "C:/x"), "Proton Drive")
        self.assertEqual(places._short("", "GoogleDriveFS!S-1!x", "G:/My Drive"), "Google Drive")
        self.assertEqual(places._short("", "SomeSync!S-1!x", "C:/Users/a/Stuff"), "Stuff")
        self.assertEqual(places._short("Dropbox", "Dropbox!S-1!x", "C:/x"), "Dropbox")


class Cloud(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.users = pathlib.Path(self.tmp.name) / "Users"
        self.home = self.users / "kim"
        for d in ("Proton Drive/kim.acc/My files", "Dropbox", "OneDrive", "Pictures", "bob"):
            (self.home / d).mkdir(parents=True)
        (self.users / "bob" / "Dropbox").mkdir(parents=True)

    def test_found_once_short_own_user_only(self):
        roots = [("Proton Drive - My files", "ProtonDrive!S-1-5-21!x", str(self.home / "Proton Drive/kim.acc/My files")),
                 ("OneDrive - Personal", "OneDrive!S-1-5-21!Personal", str(self.home / "OneDrive")),
                 ("Dropbox", "Dropbox!S-1-5-22!1", str(self.users / "bob" / "Dropbox"))]   # another user's
        got = places.cloud(home=self.home, roots=roots, env={"OneDrive": str(self.home / "OneDrive")})
        self.assertEqual([n for n, _ in got], ["Proton Drive", "OneDrive", "Dropbox"])
        paths = [pathlib.Path(p) for _, p in got]
        self.assertEqual(paths[0], self.home / "Proton Drive/kim.acc/My files")   # the registered root, not its parent
        self.assertEqual(paths[2], self.home / "Dropbox")                           # kim's, by its name
        self.assertNotIn(self.users / "bob" / "Dropbox", paths)

    def test_nothing_found_is_empty(self):
        empty = pathlib.Path(self.tmp.name) / "Users" / "jo"
        empty.mkdir()
        self.assertEqual(places.cloud(home=empty, roots=[], env={}), [])

    def test_registry_missing_or_broken_never_raises(self):
        fake = mock.MagicMock()
        fake.OpenKey.side_effect = OSError("missing")
        with mock.patch.dict("sys.modules", {"winreg": fake}):
            self.assertEqual(places._sync_roots(), [])

    def test_registry_only_read(self):
        src = pathlib.Path(places.__file__).read_text("utf-8")
        for w in ("SetValue", "CreateKey", "DeleteKey", "DeleteValue", "KEY_WRITE", "KEY_ALL_ACCESS"):
            self.assertNotIn(w, src)
        self.assertIn("KEY_READ", src)


class NoHang(unittest.TestCase):
    def test_slow_checks_are_left_out_in_time(self):
        t = time.monotonic()
        got = places._within(lambda x: time.sleep(5) if x == "dead" else x, ["a", "dead", "b"], 0.3)
        self.assertLess(time.monotonic() - t, 1.5)
        self.assertEqual(got, {"a": "a", "b": "b"})

    def test_alive_keeps_order_drops_missing(self):
        with tempfile.TemporaryDirectory() as d:
            a, b = os.path.join(d, "a"), os.path.join(d, "b")
            os.mkdir(a)
            os.mkdir(b)
            self.assertEqual(places.alive([b, os.path.join(d, "gone"), a]), [b, a])

    def test_drives_kinds_names_and_dead_ones(self):
        kinds = {"C": 3, "E": 2, "G": 2, "F": 2, "Z": 4, "Y": 4}
        labels = {"C": "", "E": "", "G": "Backup", "F": None, "Y": "Share"}   # F: card reader without a card

        def label(L):
            if L == "Z":
                time.sleep(5)          # a disconnected network drive
            return labels[L]
        t = time.monotonic()
        got = places.drives(timeout=0.3, letters=list("CEFGYZ"), kind_of=kinds.get, label_of=label)
        self.assertLess(time.monotonic() - t, 1.5)
        self.assertEqual(got, [("Local disk (C:)", "C:\\", "disk"), ("USB stick (E:)", "E:\\", "usb"),
                               ("Backup (G:)", "G:\\", "usb"), ("Share (Y:)", "Y:\\", "net")])


class Column(unittest.TestCase):
    def test_cloud_first_with_captions(self):
        from ui import qfiles
        with tempfile.TemporaryDirectory() as d:
            with mock.patch.object(places, "cloud", return_value=[("Proton Drive", d)]), \
                    mock.patch.object(places, "drives", return_value=[("USB stick (E:)", "E:\\", "usb")]):
                col = qfiles._places()
        self.assertEqual([(x["name"], bool(x.get("head"))) for x in col[:3]],
                         [("Cloud", True), ("Proton Drive", False), ("This PC", True)])
        self.assertEqual(col[-1], {"name": "USB stick (E:)", "path": "E:\\", "drive": True, "kind": "usb"})

    def test_no_cloud_no_captions(self):
        from ui import qfiles
        with mock.patch.object(places, "cloud", return_value=[]), mock.patch.object(places, "drives", return_value=[]):
            col = qfiles._places()
        self.assertFalse(any(x.get("head") for x in col))


if __name__ == "__main__":
    unittest.main()
