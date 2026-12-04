"""Code signing (Certum, Oliver/Gordon 30.11.2026): tools/sign.py with a fake signtool – nothing real is signed, no
certificate, no network. The fake writes down how it was called and answers like signtool (0 / 1).

    python -m unittest tests.test_sign
"""
import os
import pathlib
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import sign  # noqa: E402

THUMB = "0123456789ABCDEF0123456789ABCDEF01234567"
FAKE = r'''import sys, pathlib
log = pathlib.Path(sys.argv[0]).with_name("calls.txt")
with log.open("a", encoding="utf-8") as f:
    f.write(" ".join(sys.argv[1:]) + "\n")
fail = pathlib.Path(sys.argv[0]).with_name("fail-" + sys.argv[1])
sys.exit(1 if fail.exists() else 0)
'''


class FakeTool(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.dir = pathlib.Path(self._tmp.name)
        (self.dir / "fake.py").write_text(FAKE, "utf-8")
        self.tool = self.dir / "signtool.cmd"
        self.tool.write_text(f'@"{sys.executable}" "{self.dir / "fake.py"}" %*\r\n', "ascii")
        self.exe = self.dir / "BentCorner.exe"
        self.exe.write_bytes(b"MZ fake")
        self.env = mock.patch.dict(os.environ, {"BC_SIGN_CERT": THUMB, "BC_SIGNTOOL": str(self.tool)})
        self.env.start()
        os.environ.pop("BC_SIGN_TS", None)

    def tearDown(self):
        self.env.stop()
        self._tmp.cleanup()

    def calls(self):
        f = self.dir / "calls.txt"
        return f.read_text("utf-8").splitlines() if f.exists() else []

    def test_sign_then_verify(self):
        sign.sign(self.exe)
        c = self.calls()
        self.assertEqual(len(c), 2)
        self.assertTrue(c[0].startswith(f"sign /sha1 {THUMB} /fd sha256 /tr http://time.certum.pl /td sha256 /v "))
        self.assertTrue(c[0].endswith(str(self.exe)))
        self.assertTrue(c[1].startswith("verify /pa /v "))

    def test_no_certificate_nothing_runs(self):
        for v in ("", "Oliver Schunn", THUMB[:-1], THUMB + "0"):   # a name or a typo never lets signtool pick one
            with mock.patch.dict(os.environ, {"BC_SIGN_CERT": v}):
                with self.assertRaises(sign.SignError) as e:
                    sign.sign(self.exe)
                self.assertEqual(e.exception.code, sign.NO_CERT)
        self.assertEqual(self.calls(), [])

    def test_thumbprint_with_spaces(self):
        spaced = " ".join(THUMB[i:i + 2] for i in range(0, 40, 2)).lower()   # as Windows shows it
        with mock.patch.dict(os.environ, {"BC_SIGN_CERT": spaced}):
            self.assertEqual(sign.cert(), THUMB)

    def test_no_signtool(self):
        with mock.patch.dict(os.environ, {"BC_SIGNTOOL": str(self.dir / "missing.exe")}):
            self.assertEqual(sign.ready(lookup=lambda t: {}), "signtool.exe not found (Windows SDK)")
            with self.assertRaises(sign.SignError) as e:
                sign.sign(self.exe)
            self.assertEqual(e.exception.code, sign.NO_TOOL)

    def test_signing_fails(self):
        (self.dir / "fail-sign").write_text("")
        with self.assertRaises(sign.SignError) as e:
            sign.sign(self.exe)
        self.assertEqual(e.exception.code, sign.SIGN_FAILED)
        self.assertEqual(len(self.calls()), 1)                     # no verify after a failed sign

    def test_verify_fails(self):
        (self.dir / "fail-verify").write_text("")
        with self.assertRaises(sign.SignError) as e:
            sign.sign(self.exe)
        self.assertEqual(e.exception.code, sign.NOT_VALID)

    def test_own_timestamp_server(self):
        with mock.patch.dict(os.environ, {"BC_SIGN_TS": "http://ts.example"}):
            sign.sign(self.exe)
        self.assertIn("/tr http://ts.example /td sha256", self.calls()[0])

    def test_inno_line(self):
        line = sign.inno_line()
        self.assertTrue(line.startswith(f'$q{self.tool}$q sign /sha1 {THUMB} /fd sha256 /tr http://time.certum.pl'))
        self.assertTrue(line.endswith(" $f"))
        # ISCC gets it as ONE argument: no real quote inside (subprocess would escape it as \" and ISCC split it)
        self.assertNotIn('"', line)
        self.assertEqual(subprocess.list2cmdline(["/Sbcsign=" + line]).count('"'), 2)

    def test_cli_exit_codes(self):
        run = lambda *a, **env: subprocess.run([sys.executable, str(ROOT / "tools" / "sign.py"), *a],
                                               capture_output=True, text=True, env={**os.environ, **env}).returncode
        self.assertEqual(run("--ready"), sign.NOT_IN_STORE)        # the fake thumbprint is in no store (read only)
        self.assertEqual(run("--ready", BC_SIGN_CERT=""), sign.NO_CERT)
        self.assertEqual(run(str(self.exe)), 0)
        self.assertEqual(run(str(self.exe), BC_SIGN_CERT=""), sign.NO_CERT)
        self.assertEqual(run("--check", str(self.exe), BC_SIGN_CERT=""), 0)   # checking needs no certificate


class StoreCheck(unittest.TestCase):
    """--ready reads the certificate store (lead 30.11.): there, private key, code signing, not expired – a fake store."""
    import datetime as _dt
    NOW = _dt.datetime(2026, 11, 30, tzinfo=_dt.timezone.utc)
    GOOD = {"subject": "CN=Open Source Developer, Oliver Schunn", "key": True, "eku": [sign.CODE_SIGNING],
            "until": "2027-11-30T12:00:00Z"}

    def check(self, **change):
        c = {**self.GOOD, **change}
        return sign.store_check(THUMB, lookup=lambda t: c, now=self.NOW)

    def test_good(self):
        code, line = self.check()
        self.assertIsNone(code)
        self.assertEqual(line, "CN=Open Source Developer, Oliver Schunn · valid until 2027-11-30")

    def test_not_in_store(self):
        self.assertEqual(sign.store_check(THUMB, lookup=lambda t: {}, now=self.NOW)[0], sign.NOT_IN_STORE)
        self.assertIn("SimplySign", sign.store_check(THUMB, lookup=lambda t: {}, now=self.NOW)[1])

    def test_no_key(self):
        self.assertEqual(self.check(key=False)[0], sign.NO_KEY)

    def test_not_for_code(self):
        self.assertEqual(self.check(eku=["1.3.6.1.5.5.7.3.1"])[0], sign.NOT_FOR_CODE)   # a TLS certificate
        self.assertEqual(self.check(eku="1.3.6.1.5.5.7.3.1")[0], sign.NOT_FOR_CODE)     # one entry: PowerShell's string
        self.assertIsNone(self.check(eku=[])[0])                                         # no EKU list: every use

    def test_expired(self):
        self.assertEqual(self.check(until="2026-11-29T23:59:59Z")[0], sign.EXPIRED)
        self.assertEqual(self.check(until="")[0], sign.EXPIRED)

    def test_ready_uses_the_store_after_cert_and_tool(self):
        with mock.patch.dict(os.environ, {"BC_SIGN_CERT": THUMB, "BC_SIGNTOOL": sys.executable}):
            seen = []
            code, _ = sign.ready_code(lookup=lambda t: seen.append(t) or {})
            self.assertEqual((code, seen), (sign.NOT_IN_STORE, [THUMB]))
        with mock.patch.dict(os.environ, {"BC_SIGN_CERT": ""}):
            self.assertEqual(sign.ready_code(lookup=lambda t: self.fail("no store read without a thumbprint"))[0],
                             sign.NO_CERT)


class ShipBuild(unittest.TestCase):
    """make_dist: a Ship build without a certificate stops, a work build stays unsigned."""

    def test_ship_without_certificate_stops(self):
        import make_dist
        with mock.patch.dict(os.environ, {"BC_SIGN_CERT": ""}), mock.patch.object(make_dist, "SHIP", True):
            with self.assertRaises(SystemExit) as e:
                make_dist.want_signed()
            self.assertIn("Ship build without signing", str(e.exception))

    def test_work_build_unsigned(self):
        import make_dist
        with mock.patch.dict(os.environ, {"BC_SIGN_CERT": ""}), mock.patch.object(make_dist, "SHIP", False):
            self.assertFalse(make_dist.want_signed())

    def test_build_ps1_signs_before_the_starter(self):
        s = (ROOT / "build.ps1").read_text("utf-8-sig")
        self.assertLess(s.index("tools\\sign.py $Inner"), s.index("tools\\build_launcher.py\n"))
        self.assertLess(s.index("tools\\sign.py --ready"), s.index("-m PyInstaller"))   # a Ship build stops first

    def test_iss_signs_setup_and_uninstaller(self):
        s = (ROOT / "installer" / "bentcorner.iss").read_text("utf-8-sig")
        self.assertIn("SignTool=bcsign", s)
        self.assertIn("SignedUninstaller=yes", s)


if __name__ == "__main__":
    unittest.main()
