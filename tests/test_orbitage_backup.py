"""The age answer stays on the device (lead/legal 30.11.2026): settings["orbit_age"] never goes into a backup (the ZIP,
the silent safety copies), never comes in from one (also not from an old backup that still holds it), and the answer
this device already has stays – also when our own safety copy is put back. Throwaway folders only.

    python -m unittest tests/test_orbitage_backup.py
"""
import json
import zipfile
from unittest import mock

from system import autobackup, datastore
from tests.test_autobackup import _Home

AGE = {"ok": True, "t": 1795000000}
OLD = {"ok": True, "t": 1700000000}


class OrbitAgeBackupTest(_Home):
    def settings(self):
        return json.loads(self.settings_file.read_text("utf-8"))

    def fill_age(self, age=AGE):
        self.fill()
        s = self.settings()
        s["orbit_age"] = age
        self.write("settings.json", json.dumps(s))

    def zip_backup(self):
        autobackup.add_target(self.s, self.stick)
        (path, ok, name), = autobackup.run(self.s)
        self.assertTrue(ok)
        return self.stick / autobackup.FOLDER / name

    def test_not_in_the_zip(self):
        self.fill_age()
        z = self.zip_backup()
        with zipfile.ZipFile(z) as zf:
            s = json.loads(zf.read("settings.json"))
        self.assertNotIn("orbit_age", s)
        self.assertEqual(s["game"], "mtg")                     # the rest of the settings still goes along
        self.assertEqual(self.settings()["orbit_age"], AGE)    # and the device's own file is untouched

    def test_not_in_the_safety_copy(self):
        self.fill_age()
        snap = datastore.snapshot("test")
        s = json.loads((snap / "settings.json").read_text("utf-8"))
        self.assertNotIn("orbit_age", s)
        self.assertEqual(s["lang"], "en")

    def test_old_backup_brings_nothing_device_keeps_its_answer(self):
        self.fill()
        z = self.zip_backup()
        with zipfile.ZipFile(z) as zf:                         # an old backup that still holds an answer
            raw = json.loads(zf.read("settings.json"))
        old = self.root / "old.zip"
        with zipfile.ZipFile(z) as src, zipfile.ZipFile(old, "w") as dst:
            for n in src.namelist():
                data = src.read(n)
                if n == "settings.json":
                    data = json.dumps({**raw, "orbit_age": OLD}).encode()
                dst.writestr(n, data)
        s = self.settings()                                    # this device: no answer yet
        self.assertNotIn("orbit_age", s)
        self.assertTrue(datastore.restore_backup(str(old)))
        self.assertNotIn("orbit_age", self.settings())         # nothing came in
        s = self.settings()
        s["orbit_age"] = AGE                                   # now with an answer of its own
        self.write("settings.json", json.dumps(s))
        self.assertTrue(datastore.restore_backup(str(old)))
        self.assertEqual(self.settings()["orbit_age"], AGE)    # it stays

    def test_restorable_settings(self):
        new = datastore.restorable_settings(json.dumps({"orbit_age": OLD, "game": "mtg"}), {"orbit_age": AGE})
        self.assertEqual(new["orbit_age"], AGE)
        new = datastore.restorable_settings(json.dumps({"orbit_age": OLD}), {})
        self.assertNotIn("orbit_age", new)

    def test_own_safety_copy_keeps_the_answer(self):
        """Restoring fails halfway: our own copy (own=True, „as they were“) comes back – it holds no answer, but the
        device keeps the one it has."""
        self.fill_age()
        z = self.zip_backup()
        real, n = datastore._apply, []

        def flaky(info, own):
            n.append(own)
            real(info, own)
            if not own:
                raise OSError("disk full")
        with mock.patch.object(datastore, "_apply", flaky):
            with self.assertRaises(OSError):
                datastore.restore_backup(str(z))
        self.assertEqual(n, [False, True])
        self.assertEqual(self.settings()["orbit_age"], AGE)

    def test_own_copy_direct(self):
        self.fill_age()
        snap = datastore.snapshot("test")
        info = datastore.backup_info(snap)
        datastore._apply(info, own=True)
        self.assertEqual(self.settings()["orbit_age"], AGE)
        s = self.settings()                                    # without an answer here, none comes from the copy
        s.pop("orbit_age")
        self.write("settings.json", json.dumps(s))
        (snap / "settings.json").write_text(json.dumps({**s, "orbit_age": OLD}), "utf-8")
        datastore._apply(datastore.backup_info(snap), own=True)
        self.assertNotIn("orbit_age", self.settings())


if __name__ == "__main__":
    unittest.main()
