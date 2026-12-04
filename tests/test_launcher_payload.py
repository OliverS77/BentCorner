"""The starter finds its payload also when signed (Certum, 0.9.12; lead 30.11. „Starter Weg A“): launcher\\Launcher.cs
PayloadRange is compiled with tests\\launcher_probe.cs (csc from Windows, like tools\\build_launcher.py) and asked where
the zip lies – in the new layout (aligned to 8 bytes), the old one (0.9.11 and before, no filling), with a fake
signature (a WIN_CERTIFICATE block at the end + PE data directory 4, as signtool writes it) and with a few bytes a tool
added in front of it. Nothing is signed for real, nothing is started but the probe. Throwaway folders only.

    python -m unittest tests.test_launcher_payload
"""
import io
import pathlib
import struct
import subprocess
import sys
import tempfile
import unittest
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import build_launcher  # noqa: E402
import check_package  # noqa: E402
import starter_payload  # noqa: E402

CSC = build_launcher.CSC


def _zip():
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        z.writestr("BentCorner.exe", b"inner")
        z.writestr("0.0.0-probe/x.txt", "x" * 1000)
    return b.getvalue()


def fake_sign(path, extra_pad=0):
    """Like signtool: (pad,) then a WIN_CERTIFICATE (dwLength, wRevision 0x0200, wCertificateType PKCS_SIGNED_DATA) at
    the end, its file offset and size in the PE optional header's data directory 4."""
    data = bytearray(pathlib.Path(path).read_bytes())
    data += b"\0" * extra_pad
    off = len(data)
    body = b"\x30\x82fake-pkcs7" + b"\0" * 5
    cert = struct.pack("<IHH", 8 + len(body), 0x0200, 0x0002) + body
    cert += b"\0" * (-len(cert) % 8)
    data += cert
    pe = struct.unpack_from("<I", data, 0x3C)[0]
    magic = struct.unpack_from("<H", data, pe + 24)[0]
    dirs = pe + 24 + (112 if magic == 0x20B else 96)
    struct.pack_into("<II", data, dirs + 4 * 8, off, len(cert))
    pathlib.Path(path).write_bytes(bytes(data))


@unittest.skipUnless(CSC.exists(), "csc.exe from Windows (.NET Framework 4)")
class PayloadRangeTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls._tmp = tempfile.TemporaryDirectory()
        cls.dir = pathlib.Path(cls._tmp.name)
        cls.probe = cls.dir / "probe.exe"
        fw = CSC.parent
        r = subprocess.run([str(CSC), "/nologo", "/target:exe", "/platform:x64", "/main:PayloadProbe",
                            f"/out:{cls.probe}", f"/r:{fw / 'System.IO.Compression.dll'}", "/r:System.Windows.Forms.dll",
                            "/r:System.Drawing.dll", str(ROOT / "launcher" / "Launcher.cs"),
                            str(ROOT / "tests" / "launcher_probe.cs")],
                           capture_output=True, text=True, encoding="oem", errors="replace")
        if r.returncode != 0:
            raise AssertionError("csc: " + r.stdout[-3000:])
        cls.zip = _zip()
        (cls.dir / "payload.zip").write_bytes(cls.zip)

    @classmethod
    def tearDownClass(cls):
        cls._tmp.cleanup()

    def where(self, path):
        r = subprocess.run([str(self.probe), str(path)], capture_output=True, text=True)
        return r.returncode, r.stdout.strip()

    def starter(self, name, old=False):
        """The probe itself as the starter part (a real PE file), the zip and the trailer behind it."""
        out = self.dir / name
        if old:   # 0.9.11 and before: no filling
            out.write_bytes(self.probe.read_bytes() + self.zip + struct.pack("<q", len(self.zip)) + b"BCPAYLD1")
            return out, self.probe.stat().st_size
        pad = build_launcher.assemble(self.probe, self.dir / "payload.zip", out)
        return out, self.probe.stat().st_size + pad

    def check(self, path, start):
        code, text = self.where(path)
        self.assertEqual((code, text), (0, f"{start} {len(self.zip)}"))
        with open(path, "rb") as f:   # the Python twin (check_package, compare_builds) finds the same place
            self.assertEqual(starter_payload.payload_range(f), (start, len(self.zip)))
        data = path.read_bytes()[start:start + len(self.zip)]
        self.assertEqual(zipfile.ZipFile(io.BytesIO(data)).read("BentCorner.exe"), b"inner")

    def test_new_layout_aligned(self):
        p, start = self.starter("new.exe")
        self.assertEqual(p.stat().st_size % 8, 0)
        self.check(p, start)

    def test_old_unsigned_starter_still_works(self):
        p, start = self.starter("old.exe", old=True)
        self.check(p, start)

    def test_signed_starter_finds_its_payload(self):
        p, start = self.starter("signed.exe")
        fake_sign(p)
        self.check(p, start)

    def test_signed_with_filling_before_the_signature(self):
        p, start = self.starter("signed-pad.exe")
        fake_sign(p, extra_pad=3)
        self.check(p, start)

    def test_signed_old_layout(self):
        p, start = self.starter("signed-old.exe", old=True)
        fake_sign(p, extra_pad=-(p.stat().st_size) % 8)   # signtool aligns an unaligned file itself
        self.check(p, start)

    def test_no_payload_clear_error(self):
        code, text = self.where(self.probe)
        self.assertEqual(code, 1)
        self.assertIn("Programmdaten fehlen", text)
        with self.assertRaises(ValueError):
            check_package.program_zip(self.probe)

    def test_check_package_reads_a_signed_starter(self):
        p, _ = self.starter("signed-check.exe")
        fake_sign(p)
        self.assertEqual(sorted(n for n, _ in check_package.entries(p)), ["0.0.0-probe/x.txt", "BentCorner.exe"])

    def test_broken_signature_entry_falls_back_to_the_end(self):
        p, start = self.starter("bad-dir.exe")
        data = bytearray(p.read_bytes())
        pe = struct.unpack_from("<I", data, 0x3C)[0]
        struct.pack_into("<II", data, pe + 24 + 112 + 4 * 8, len(data) + 100, 50)   # points past the end
        p.write_bytes(bytes(data))
        self.check(p, start)


class AssembleTest(unittest.TestCase):
    def test_padding_before_the_zip(self):
        with tempfile.TemporaryDirectory() as t:
            t = pathlib.Path(t)
            for n in range(9):
                (t / "stub").write_bytes(b"S" * (100 + n))
                (t / "p.zip").write_bytes(b"Z" * 37)
                pad = build_launcher.assemble(t / "stub", t / "p.zip", t / "out")
                data = (t / "out").read_bytes()
                self.assertEqual(len(data) % 8, 0)
                self.assertEqual(data[-8:], b"BCPAYLD1")
                size = struct.unpack("<q", data[-16:-8])[0]
                self.assertEqual(data[len(data) - 16 - size:len(data) - 16], b"Z" * 37)
                self.assertEqual(data[100 + n:100 + n + pad], b"\0" * pad)


if __name__ == "__main__":
    unittest.main()
