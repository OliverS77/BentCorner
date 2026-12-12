"""Where a file browser should offer to go (Oliver 10.12.2026, DEV .138: his Proton Drive was not to be found):
cloud folders this PC syncs and the drives with what they are (USB stick, network …).

- cloud(): the folders Windows' sync engines have registered (SyncRootManager in the registry – OneDrive, Proton
  Drive, Dropbox, Google Drive, iCloud announce themselves there), the OneDrive variables and well-known folder names in
  the home folder. Only read, never written. [(name, path)], each path once.
- drives(): [(name, path, kind)] – „USB stick (E:)“, „Data (D:)“, „Network drive (Z:)“; a card reader without a card
  is left out.
- alive(paths, timeout): which of them answer within timeout seconds – a disconnected network drive or a cloud folder
  without its connection can hang a plain is_dir(); the checks run in daemon threads, the caller never waits longer.
Nothing here ever raises: a missing key or a strange value just leaves that entry out.
"""
import os
import re
import threading
from pathlib import Path

SYNC_ROOTS = r"SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\SyncRootManager"
# provider part of a SyncRootManager key („ProtonDrive!S-1-5-…!…“) -> the name to show
PROVIDERS = {"protondrive": "Proton Drive", "onedrive": "OneDrive", "dropbox": "Dropbox", "googledrive": "Google Drive",
             "drivefs": "Google Drive", "icloud": "iCloud Drive", "iclouddrive": "iCloud Drive", "nextcloud": "Nextcloud",
             "pcloud": "pCloud", "mega": "MEGA", "box": "Box"}
# folders in the home folder that are cloud folders by their name (lower case) -> the name to show
HOME_NAMES = {"dropbox": "Dropbox", "google drive": "Google Drive", "my drive": "Google Drive",
              "iclouddrive": "iCloud Drive", "icloud drive": "iCloud Drive", "proton drive": "Proton Drive",
              "nextcloud": "Nextcloud", "pcloud drive": "pCloud", "mega": "MEGA", "box": "Box", "box sync": "Box"}
TIMEOUT = 1.0


def _short(display, key, path):
    """„Proton Drive - My files“ -> „Proton Drive“ (lead 10.12.: short); a resource string („@C:\\…dll,-101“) or
    nothing -> the provider from the key, else the folder's name."""
    d = str(display or "").strip()
    if d and not d.startswith("@"):
        return re.split(r"\s+[-–]\s+", d, maxsplit=1)[0].strip() or d
    prov = re.sub(r"[^a-z]", "", str(key or "").split("!", 1)[0].lower())
    for k, name in PROVIDERS.items():
        if prov.startswith(k):
            return name
    return Path(path).name or str(path)


def _sync_roots():
    """[(display name, key name, path)] from SyncRootManager – only read (HKLM, KEY_READ)."""
    out = []
    try:
        import winreg
    except ImportError:
        return out
    try:
        base = winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, SYNC_ROOTS, 0, winreg.KEY_READ)
    except OSError:
        return out
    with base:
        i = 0
        while True:
            try:
                name = winreg.EnumKey(base, i)
            except OSError:
                break
            i += 1
            try:
                with winreg.OpenKey(base, name, 0, winreg.KEY_READ) as k:
                    try:
                        display = winreg.QueryValueEx(k, "DisplayNameResource")[0]
                    except OSError:
                        display = ""
                    with winreg.OpenKey(k, "UserSyncRoots", 0, winreg.KEY_READ) as roots:
                        j = 0
                        while True:
                            try:
                                _sid, path, _t = winreg.EnumValue(roots, j)
                            except OSError:
                                break
                            j += 1
                            if isinstance(path, str) and path.strip():
                                out.append((display, name, path.strip()))
            except OSError:
                continue
    return out


def _norm(p):
    return os.path.normcase(os.path.normpath(str(p)))


def _inside(child, parent):
    c, p = _norm(child), _norm(parent)
    return c == p or c.startswith(p.rstrip("\\/") + os.sep)


def cloud(home=None, roots=None, env=None):
    """[(name, path)] of the cloud folders, each once; for tests: home, roots (as _sync_roots), env."""
    from system.i18n import tr
    home = Path(home or Path.home())
    env = os.environ if env is None else env
    found = []
    users = home.parent
    for display, key, path in (_sync_roots() if roots is None else roots):
        if _inside(path, users) and not _inside(path, home):
            continue   # another user's folder on this PC
        found.append((_short(display, key, path), path))
    for var in ("OneDrive", "OneDriveConsumer", "OneDriveCommercial"):
        if env.get(var):
            found.append(("OneDrive" if var != "OneDriveCommercial" else tr("OneDrive (work)"), env[var]))
    try:
        kids = [k for k in home.iterdir() if k.is_dir()]
    except OSError:
        kids = []
    for k in kids:
        low = k.name.lower()
        if low in HOME_NAMES:
            found.append((HOME_NAMES[low], str(k)))
        elif low.startswith("onedrive"):
            found.append(("OneDrive" if low == "onedrive" else k.name, str(k)))
    out, seen = [], set()
    for name, path in found:   # each path once – the first name wins (the registry's before the folder name)
        if _norm(path) not in seen:
            seen.add(_norm(path))
            out.append((name, path))
    # a folder that holds another entry goes: Proton Drive\<account>\My files (registered) beats Proton Drive (by name)
    return [(n, p) for n, p in out if not any(_norm(q) != _norm(p) and _inside(q, p) for _, q in out)]


# GetDriveTypeW
_REMOVABLE, _FIXED, _REMOTE, _CDROM, _RAMDISK = 2, 3, 4, 5, 6


def _drive_letters():
    """Letters Windows knows (GetLogicalDrives – a bitmask, no disk is touched)."""
    try:
        import ctypes
        mask = ctypes.windll.kernel32.GetLogicalDrives()
    except Exception:  # noqa: BLE001 – not Windows
        return []
    return [chr(65 + i) for i in range(26) if mask & (1 << i)]


def _drive_type(letter):
    try:
        import ctypes
        return int(ctypes.windll.kernel32.GetDriveTypeW(f"{letter}:\\"))
    except Exception:  # noqa: BLE001
        return 0


def _label(letter):
    """The volume's name; None = no medium / no answer (touches the disk – only through alive-like threads)."""
    try:
        import ctypes
        buf = ctypes.create_unicode_buffer(261)
        old = ctypes.windll.kernel32.SetErrorMode(1)   # SEM_FAILCRITICALERRORS: no „insert a disk“ box
        try:
            ok = ctypes.windll.kernel32.GetVolumeInformationW(f"{letter}:\\", buf, 261, None, None, None, None, 0)
        finally:
            ctypes.windll.kernel32.SetErrorMode(old)
        return buf.value if ok else None
    except Exception:  # noqa: BLE001
        return None


def _within(fn, items, timeout):
    """{item: fn(item)} for the items whose call finished within timeout (daemon threads, never waited for longer)."""
    res, lock = {}, threading.Lock()

    def one(x):
        try:
            v = fn(x)
        except Exception:  # noqa: BLE001
            return
        with lock:
            res[x] = v
    threads = [threading.Thread(target=one, args=(x,), daemon=True) for x in items]
    for t in threads:
        t.start()
    import time
    end = time.monotonic() + timeout
    for t in threads:
        t.join(max(0.0, end - time.monotonic()))
    with lock:
        return dict(res)


def alive(paths, timeout=TIMEOUT):
    """The paths that are folders and answer within timeout seconds (in their order)."""
    ok = _within(lambda p: Path(p).is_dir(), list(dict.fromkeys(paths)), timeout)
    return [p for p in paths if ok.get(p)]


def drives(timeout=TIMEOUT, letters=None, kind_of=None, label_of=None):
    """[(name, path, kind)] – kind: usb | net | disk | cd; a drive without a medium or without an answer stays out."""
    from system.i18n import tr
    letters = _drive_letters() if letters is None else letters
    kind_of = kind_of or _drive_type
    labels = _within(label_of or _label, letters, timeout)
    out = []
    for L in letters:
        lab = labels.get(L)
        if lab is None:
            continue   # no medium (card reader), disconnected network drive, or no answer in time
        t = kind_of(L)
        kind = {_REMOVABLE: "usb", _REMOTE: "net", _CDROM: "cd"}.get(t, "disk")
        name = lab.strip() or {"usb": tr("USB stick"), "net": tr("Network drive"), "cd": "CD/DVD"}.get(kind, tr("Local disk"))
        out.append((f"{name} ({L}:)", f"{L}:\\", kind))
    return out
