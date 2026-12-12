"""The account code on THIS device (Koppeln neu, Oliver 08.12.2026: the code can be looked at on the device; legal
08.12.: allowed with conditions – docs/web/KOPPELN-NEU.md § 2).

    save(code, info=None)   the code in its normal form (pairing.norm_rescue) + bookkeeping: t (the server's guard.t),
                            by (who made it), pending (envelope not up yet), renewed (made by itself after the update)
    load() -> dict | None   {"code", "t", "by", "pending", "renewed"}; None: none stored, or it can't be read here
    code() -> str           the code or ""
    drop()                  forget it (removed device, a newer code made elsewhere, account deleted)
    next_save(code, after) / next_load() / next_drop()
                            the key about to be sent (legal 09.12., D 1a): kept BEFORE guard/set, so a lost answer
                            never leaves a key on the box that no device knows. after = the box's guard.t before.

Rules (legal 08.12.): the code never leaves the device – no sync, no backup file, no logs, no error or diagnosis
reports. The file sits next to devkey.json (datahome.HOME, not in data/my-data, so backups never see it) and is
sealed for this Windows user with DPAPI (CryptProtectData). Elsewhere: the file only for this user (chmod 600).
Nothing here ever logs the code itself.
"""
import json
import logging
import os
import sys
import threading

log = logging.getLogger("booster")

FILE = "code.bin"
NEXT_FILE = "code-next.bin"
_MAGIC = b"BCC1"          # sealed with DPAPI
_PLAIN = b"BCP1"          # not Windows: plain JSON, file only for this user
_ENTROPY = b"bentcorner-account-code-v1"
_lock = threading.Lock()


def _path(name=FILE):
    from system import datahome
    return datahome.HOME / name


# ---------- DPAPI (Windows) ----------
def _blob(data):
    import ctypes
    from ctypes import wintypes

    class BLOB(ctypes.Structure):
        _fields_ = [("cbData", wintypes.DWORD), ("pbData", ctypes.POINTER(ctypes.c_char))]
    buf = ctypes.create_string_buffer(bytes(data), len(data))
    return BLOB(len(data), ctypes.cast(buf, ctypes.POINTER(ctypes.c_char))), buf, BLOB


def _dpapi(data, protect):
    import ctypes
    blob_in, _keep_in, BLOB = _blob(data)
    ent, _keep_ent, _ = _blob(_ENTROPY)
    out = BLOB()
    crypt = ctypes.windll.crypt32
    fn = crypt.CryptProtectData if protect else crypt.CryptUnprotectData
    CRYPTPROTECT_UI_FORBIDDEN = 0x1
    ok = fn(ctypes.byref(blob_in), None, ctypes.byref(ent), None, None, CRYPTPROTECT_UI_FORBIDDEN, ctypes.byref(out))
    if not ok:
        raise OSError("DPAPI failed")
    try:
        return ctypes.string_at(out.pbData, out.cbData)
    finally:
        ctypes.windll.kernel32.LocalFree(out.pbData)


def _seal(raw):
    if sys.platform == "win32":
        return _MAGIC + _dpapi(raw, True)
    return _PLAIN + raw


def _open(data):
    if data.startswith(_MAGIC):
        if sys.platform != "win32":
            raise OSError("sealed on Windows")
        return _dpapi(data[len(_MAGIC):], False)
    if data.startswith(_PLAIN):
        return data[len(_PLAIN):]
    raise ValueError("not a code file")


# ---------- the store ----------
def save(code, info=None):
    """code: as typed or made – stored in its normal form. info: {"t": seconds, "by": dev_id} (who made it, when)."""
    from net import pairing
    norm = pairing.norm_rescue(code)
    info = info or {}
    rec = {"code": norm, "t": int(info.get("t") or 0), "by": str(info.get("by") or "")}
    if info.get("pending"):   # set on the server, its envelope not up yet (resumed at the next start)
        rec["pending"] = True
    if info.get("renewed"):   # made by itself after the update – the notice stays until seen (legal 08.12.)
        rec["renewed"] = int(info["renewed"])
    _write(_path(), rec)


def _write(p, rec):
    raw = json.dumps(rec, separators=(",", ":")).encode("utf-8")
    with _lock:
        p.parent.mkdir(parents=True, exist_ok=True)
        tmp = p.with_name(p.name + ".tmp")
        tmp.write_bytes(_seal(raw))
        if sys.platform != "win32":
            os.chmod(tmp, 0o600)
        os.replace(tmp, p)


def _read(p):
    with _lock:
        try:
            data = p.read_bytes()
        except FileNotFoundError:
            return None
        except OSError as e:
            log.warning("Account code: %s can't be read now (%s)", p.name, e.__class__.__name__)
            return None
    try:
        rec = json.loads(_open(data).decode("utf-8"))
    except (OSError, ValueError) as e:   # another Windows user / PC (a copied data folder), damaged
        log.warning("Account code: %s can't be opened here (%s)", p.name, e.__class__.__name__)
        return None
    return rec if isinstance(rec, dict) else None


def load():
    rec = _read(_path())
    if not isinstance(rec, dict) or not isinstance(rec.get("code"), str) or not rec["code"]:
        return None
    return {"code": rec["code"], "t": int(rec.get("t") or 0), "by": str(rec.get("by") or ""),
            "pending": bool(rec.get("pending")), "renewed": int(rec.get("renewed") or 0)}


def code():
    rec = load()
    return rec["code"] if rec else ""


def pretty(norm):
    """25 characters of a generated code -> 5 blocks with spaces (as shown); anything else as it is."""
    from net import pairing
    if len(norm) == pairing.RESCUE_LEN + 1 and all(ch in pairing.ALPHABET for ch in norm):
        return " ".join(norm[i:i + 5] for i in range(0, len(norm), 5))
    return norm


def next_save(code, after):
    from net import pairing
    _write(_path(NEXT_FILE), {"code": pairing.norm_rescue(code), "after": int(after or 0)})


def next_load():
    """-> {"code", "after"} | None"""
    rec = _read(_path(NEXT_FILE))
    if not rec or not isinstance(rec.get("code"), str) or not rec["code"]:
        return None
    return {"code": rec["code"], "after": int(rec.get("after") or 0)}


def next_drop():
    return drop(NEXT_FILE)


def drop(name=FILE):
    """name FILE: the key and a key about to be sent (it is obsolete then too)."""
    if name == FILE:
        drop(NEXT_FILE)
    p = _path(name)
    with _lock:
        try:
            p.unlink()
        except FileNotFoundError:
            pass
        except OSError as e:
            log.warning("Account code: %s can't be removed now (%s)", name, e.__class__.__name__)
            return False
    return True
