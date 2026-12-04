"""Where the program zip lies in a starter exe – the same rule as launcher\\Launcher.cs PayloadRange (0.9.12 signing):
the trailer [8 byte length]["BCPAYLD1"] at the end of the file, or – signed – right before the certificate table (PE
data directory 4), skipping up to 7 filling bytes. For tools/check_package.py and tools/public/compare_builds.py.

    payload_range(f)  -> (start, length)   f: a binary file object (seekable)
    program_zip(path) -> zipfile.ZipFile   read into memory
"""
import io
import struct
import zipfile

MAGIC = b"BCPAYLD1"


def cert_table_offset(f):
    """File offset of the certificate table, or 0 (unsigned / not a PE file)."""
    try:
        size = f.seek(0, 2)
        f.seek(0x3C)
        (pe,) = struct.unpack("<I", f.read(4))
        if pe <= 0 or pe + 26 > size:
            return 0
        f.seek(pe)
        if f.read(4) != b"PE\0\0":
            return 0
        f.seek(pe + 24)
        (magic,) = struct.unpack("<H", f.read(2))
        dirs = pe + 24 + {0x20B: 112, 0x10B: 96}.get(magic, -10 ** 9)
        if dirs < 0 or dirs + 40 > size:
            return 0
        f.seek(dirs + 4 * 8)
        off, n = struct.unpack("<II", f.read(8))
        return off if off > 0 and n > 0 and off + n <= size else 0
    except (OSError, struct.error):
        return 0


def payload_range(f):
    size = f.seek(0, 2)
    cert = cert_table_offset(f)
    end = cert if 0 < cert <= size else size
    for pad in range(8):
        at = end - pad - 16
        if at < 0:
            break
        f.seek(at)
        tail = f.read(16)
        if tail[8:] != MAGIC:
            continue
        (n,) = struct.unpack("<q", tail[:8])
        if n <= 0 or at - n < 0:
            break
        return at - n, n
    raise ValueError("no program zip behind the starter")


def program_zip(path):
    with open(path, "rb") as f:
        try:
            start, n = payload_range(f)
        except ValueError:
            raise ValueError(f"{path}: no program zip behind the starter") from None
        f.seek(start)
        return zipfile.ZipFile(io.BytesIO(f.read(n)))
