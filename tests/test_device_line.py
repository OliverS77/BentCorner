"""„Spitzname + Art“ (Oliver 30.11.2026, lead): under each device's name in „Your devices“ what we know for sure – the
system with its version and the kind of device, nothing guessed. The PC writes osv (syncrun.os_version) into its
sealed device entry; the grey line (qsync.kind_line) and the web's reading of the browser (dos) are fixed in
docs/web/device-line-vectors.json, which the web checks too (ports).

    python -m unittest tests.test_device_line
"""
import json
import pathlib
import sys
import tempfile
import unittest
from unittest import mock

from collection import syncrun
from system import i18n
from ui import qsync

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import make_device_line_vectors as vec  # noqa: E402

VECTORS = json.loads((ROOT / "docs" / "web" / "device-line-vectors.json").read_text("utf-8"))


class Vectors(unittest.TestCase):
    def tearDown(self):
        i18n.set_language("en")

    def test_file_is_up_to_date(self):
        self.assertEqual(VECTORS, json.loads(json.dumps(vec.build(), ensure_ascii=False)),
                         "run tools/make_device_line_vectors.py")

    def test_lines(self):
        for c in VECTORS["line"]:
            i18n.set_language(c["lang"])
            self.assertEqual(qsync.kind_line(c["entry"]), c["line"], c)

    def test_the_lines_oliver_named(self):
        i18n.set_language("de")
        self.assertEqual(qsync.kind_line({"os": "windows", "osv": "11", "ver": "0.9.11.156"}), "Windows 11 · PC · 0.9.11.156")
        self.assertEqual(qsync.kind_line({"os": "web", "kind": "phone", "dos": "android-phone", "ver": "0.9.11.152"}),
                         "Android-Handy · Web-App · 0.9.11.152")

    def test_dos_from_the_browser(self):
        for c in VECTORS["dos"]:
            self.assertEqual(vec.dos_of(c["ua"], c["touch_points"]), c["dos"], c["ua"])

    def test_nothing_guessed(self):
        ipad_as_mac = [c for c in VECTORS["dos"] if "Macintosh" in c["ua"] and c["touch_points"] > 1]
        self.assertTrue(ipad_as_mac and all(c["dos"] is None for c in ipad_as_mac))
        i18n.set_language("en")
        self.assertEqual(qsync.kind_line({"os": "web", "dos": "<b>x</b>", "ver": "1"}), "Web app · 1")   # unknown: out
        self.assertEqual(qsync.kind_line({"os": "web"}), "Web app")
        self.assertEqual(qsync.kind_line({"os": "linux", "osv": "x" * 80}), "x" * 30 + " · PC")             # capped


class OsVersion(unittest.TestCase):
    def test_windows_by_build(self):
        for build, want in ((22631, "11"), (22000, "11"), (19045, "10"), (10240, "10"), (9600, None)):
            with mock.patch.object(sys, "getwindowsversion", lambda b=build: mock.Mock(build=b), create=True):
                self.assertEqual(syncrun.os_version("win32"), want, build)

    def test_mac_major(self):
        import platform
        with mock.patch.object(platform, "mac_ver", lambda: ("15.1.1", ("", "", ""), "arm64")):
            self.assertEqual(syncrun.os_version("darwin"), "15")
        with mock.patch.object(platform, "mac_ver", lambda: ("", ("", "", ""), "")):
            self.assertIsNone(syncrun.os_version("darwin"))

    def test_linux_os_release(self):
        """Only syncrun's open is replaced – a global one hung another test's thread in a retry loop (suite 30.11.)."""
        cases = (('NAME="Ubuntu"\nVERSION="24.04"\n', "Ubuntu"), ("NAME=Fedora Linux\n", "Fedora Linux"),
                 ("VERSION=1\n", None))
        for text, want in cases:
            with mock.patch.object(syncrun, "open", mock.mock_open(read_data=text), create=True):
                self.assertEqual(syncrun.os_version("linux"), want, text)
        with mock.patch.object(syncrun, "open", side_effect=OSError, create=True):
            self.assertIsNone(syncrun.os_version("linux"))

    @unittest.skipUnless(sys.platform.startswith("win"), "Windows only")
    def test_this_pc(self):
        self.assertEqual(syncrun.os_version(), "11" if sys.getwindowsversion().build >= 22000 else "10")


class Written(unittest.TestCase):
    """The device entry carries osv – sealed in the sync like the rest of the list, nothing new in the clear."""

    def setUp(self):
        from tests import test_syncrun as ts
        self.tmp = tempfile.TemporaryDirectory()
        self.vault = ts.FakeVault()
        self.clock = [1_780_000_000_000]
        self.a = ts.Device(self.tmp.name, "a", self.vault, lambda: self.clock[0])

    def tearDown(self):
        self.tmp.cleanup()

    def test_osv_in_the_entry_and_updated_once(self):
        with mock.patch.object(syncrun, "os_version", lambda: "10"):
            self.a.eng.switch_on()
            self.a.sync()
            self.assertEqual(self.a.eng.devices()[0].get("osv"), "10")
        with mock.patch.object(syncrun, "os_version", lambda: "11"):   # upgraded to Windows 11: written the same day
            self.a.sync()
            self.assertEqual(self.a.eng.devices()[0].get("osv"), "11")
            self.assertEqual(self.a.eng._record_device(), 0, "nothing new: nothing written")

    def test_only_known_fields_no_user_agent(self):
        """legal 30.11.: no model, no device id, no user agent – the entry holds only the known fields, dos (web) only
        one of the derived values, never the browser's text."""
        with mock.patch.object(syncrun, "os_version", lambda: "11"):
            self.a.eng.switch_on()
            self.a.sync()
        me = self.a.eng.state.view("*/devices")[self.a.eng.meta["dev"]]   # the stored entry itself
        self.assertLessEqual(set(me), {"name", "kind", "os", "osv", "ver", "seen", "rid", "n", "added", "nick"})
        self.assertFalse(any("Mozilla" in str(v) or "AppleWebKit" in str(v) for v in me.values()))
        allowed = set(qsync.DOS_NAMES)
        for c in VECTORS["dos"]:
            self.assertTrue(c["dos"] is None or c["dos"] in allowed, c)    # a derived word, never the UA itself
        i18n.set_language("en")
        ua = VECTORS["dos"][0]["ua"]
        self.assertEqual(qsync.kind_line({"os": "web", "dos": ua}), "Web app")   # a UA where dos belongs: never shown

    def test_in_the_clear_nothing_new(self):
        with mock.patch.object(syncrun, "os_version", lambda: "11"):
            self.a.eng.switch_on()
            self.a.sync()
        blob = json.dumps(self.vault.__dict__, default=str)
        self.assertNotIn('"osv"', blob)                                  # only sealed packages lie in the vault


if __name__ == "__main__":
    unittest.main()
