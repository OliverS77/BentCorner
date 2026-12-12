"""Automatic backup: everything personal (all games) silently as a ZIP to up to three places – USB stick, external
drive, cloud folder (OneDrive, Google Drive, Dropbox … – whatever appears as a folder on the PC). Bent°Corner stores
nothing on its side; this makes sure a broken PC does not cost you the collection.

settings["autobackup"] = {"on": True, "every": "change" | "daily" | "weekly",
                          "targets": [{"path", "ok" (time of the last backup), "error", "tried", "sum"}]}
- Runs in the background: at startup, and when something has changed since then (collection, session, import …)
  after the configured interval – "change" (the default for new setups since 0.9.2.99): 2 minutes after the last
  change. Only when the content really differs from the last backup at that target (checksum, "sum"). No window,
  no notice – only the status in Settings → Backup. Never alongside a running camera/scan or the game (the caller
  waits); the worker thread runs in Windows' background mode (CPU and disk at low priority).
- Closing the app: one last backup if something changed, at most 8 s – otherwise caught up at the next start.
- Target not present right now (stick not plugged in): skipped and caught up as soon as it is back.
- Kept per target: the last 5 backups, at most one per hour – a new one within the same hour replaces the last
  (Oliver, 29.10.: enough with a backup after every change; older ones only cost space on the stick).
- Per PC (Oliver 10.12.2026): several PCs may share one target (a cloud folder). Each PC names its files with its
  nickname and its computer name – „BentCorner backup PC 1 (DESKTOP-AB12) 2026-12-10 14-05.zip“ – and keeps, prunes
  and cleans up only its own, recognized by the computer name in brackets. Not the device ID: two PCs can carry the
  same (a copied data folder). Older files without a PC name are never deleted and never counted.
- Each ZIP carries manifest.json (time, checksum, app version; address and vault version for the later sync).
"""
import datetime
import os
import pathlib
import re
import threading
import time

FOLDER = "BentCorner backups"
MAX_TARGETS = 3
QUIET = 120                 # "change": back up once the data has been still this long (seconds)
EVERY = {"change": QUIET, "daily": 20 * 3600, "weekly": 6.5 * 86400}
EVERY_NAMES = (("change", "nach jeder Änderung (2 Minuten danach)"), ("daily", "täglich"), ("weekly", "wöchentlich"))
EXIT_LIMIT = 8.0            # closing the app: at most this long for the last backup
KEEP = 5                    # backups kept per target (at most one per hour)
STALE = 14 * 86400          # this long without a backup at a target: notice on the profile
CLOUD_HINTS = ("onedrive", "dropbox", "google drive", "googledrive", "my drive", "meine ablage", "icloud", "nextcloud",
               "pcloud", "mega", "box")
_lock = threading.Lock()
# a backup was just restored (review 08.11. F10): no automatic backup until the restart – neither of a half-restored
# state nor, on closing, of what came in from the backup
restored = False
RESTORE_WAIT = 120   # seconds the restore waits for a backup that is running right now


def cfg(settings):
    c = settings.setdefault("autobackup", {})
    c.setdefault("on", True)
    c.setdefault("every", "change")   # new setups; existing ones keep what they had (it is stored)
    c.setdefault("targets", [])
    return c


def add_target(settings, path):
    c = cfg(settings)
    path = os.path.normpath(str(path))
    if any(os.path.normcase(t["path"]) == os.path.normcase(path) for t in c["targets"]):
        return False
    if len(c["targets"]) >= MAX_TARGETS:
        return False
    c["targets"].append({"path": path, "ok": 0, "error": "", "tried": 0, "added": time.time()})
    return True


def remove_target(settings, path):
    c = cfg(settings)
    c["targets"] = [t for t in c["targets"] if t["path"] != path]


def kind(path):
    """'cloud', 'other' (different drive: stick, external drive, network drive) or 'same' (same drive as the
    data – does not protect against a broken hard drive)."""
    from scanner import common
    low = str(path).lower()
    if any(h in low for h in CLOUD_HINTS):
        return "cloud"
    drive = os.path.splitdrive(os.path.abspath(path))[0].lower()
    data_drive = os.path.splitdrive(os.path.abspath(common.DATA))[0].lower()
    return "same" if drive and drive == data_drive else "other"


def available(path):
    """Is the target reachable right now? (stick plugged in, network drive present) – creates the subfolder."""
    p = pathlib.Path(path)
    if not p.exists():
        return False
    try:
        (p / FOLDER).mkdir(exist_ok=True)
        return True
    except OSError:
        return False


def due(settings, changed_since):
    """Should a backup run now? changed_since = time of the last change to the data (0 = unknown)."""
    c = cfg(settings)
    if not c["on"] or not c["targets"]:
        return False
    gap = EVERY.get(c["every"], EVERY["daily"])
    now = time.time()
    for t in c["targets"]:
        if not pathlib.Path(t["path"]).exists():   # stick not plugged in: not due, catch up later
            continue
        last = float(t.get("ok") or 0)
        if not last:
            return True
        if c["every"] == "change":   # once the data has been still for QUIET seconds after a change
            if changed_since == 0 or (changed_since > last and now - changed_since >= QUIET):
                return True
            continue
        if now - last >= gap and (changed_since == 0 or changed_since > last):
            return True
    return False


def content_sum():
    """SHA-256 over everything personal that a backup holds – without settings.json (the backup itself writes its
    time there) and without the trash: equal sum = nothing new to back up."""
    import hashlib
    from system import datastore
    h = hashlib.sha256()
    for f, name, rel in datastore.personal_files():
        if name == "settings.json":
            continue
        try:
            data = datastore.backup_data(f, name, rel)   # a friend file counts as its shell (legal 04.12.)
        except OSError:
            continue
        if data is None:
            continue
        h.update(f"{name}/{rel}|{len(data)}|".encode())
        h.update(data)
    return h.hexdigest()


PREFIX = "BentCorner backup"
_STAMP = r"(\d{4}-\d{2}-\d{2} \d{2}-\d{2})"
# „BentCorner backup [<nickname> ](<PC>) <time>.zip“ (Oliver 10.12.): the nickname is only shown – a file is
# recognized by the computer name in brackets alone, so a renamed device keeps its files and two PCs with the same
# nickname (a copied data folder) stay apart. Neither part has brackets, the PC name no spaces: a nickname or PC name
# that looks like a date cannot shift the time stamp; fullmatch anchors both ends.
_OWN = re.compile(PREFIX + r" (?:([^()]+?) )?\(([A-Za-z0-9_-]+)\) " + _STAMP + r"\.zip")
_OLD = re.compile(PREFIX + r" " + _STAMP + r"\.zip")           # before 10.12.2026: no PC name


def pc_name():
    """This computer's name for the file name: letters, digits, - and _ only (the rest becomes -), at most 30.
    Two names that end up the same („Kim's PC“, „Kim-s-PC“) share their last 5 – rare, accepted (lead 10.12.)."""
    import platform
    raw = os.environ.get("COMPUTERNAME") or platform.node() or ""
    tag = re.sub(r"-{2,}", "-", re.sub(r"[^A-Za-z0-9_-]", "-", raw)).strip("-_")[:30].strip("-_")
    return tag or "PC"


def nick_clean(nick):
    """The device's nickname as it may stand in a file name: no brackets, no characters Windows forbids, no control
    characters, one space between words, at most 30; the same as the PC name (or empty) -> ""."""
    t = re.sub(r'[()<>:"/\\|?*\x00-\x1f\x7f]', " ", str(nick or ""))
    t = " ".join(t.split())[:30].strip(" .")
    return "" if t.lower() == pc_name().lower() else t


def backup_name(when=None, nick=""):
    """The name of a new backup of this PC: „BentCorner backup PC 1 (DESKTOP-AB12) 2026-12-10 14-05.zip“; without a
    nickname „BentCorner backup (DESKTOP-AB12) …“."""
    n = nick_clean(nick)
    return f"{PREFIX} {n + ' ' if n else ''}({pc_name()}) {time.strftime('%Y-%m-%d %H-%M', time.localtime(when))}.zip"


def own(name, pc=None):
    """The time stamp in a backup name of this PC (pc: another name), else None – other PCs' and old names: None.
    Only the computer name in brackets counts, never the nickname."""
    m = _OWN.fullmatch(name)
    return m.group(3) if m and m.group(2) == (pc or pc_name()) else None


def is_old(name):
    """A backup from before the PC name (10.12.2026): never deleted, never counted by _prune."""
    return bool(_OLD.fullmatch(name))


def _prune(folder):
    """Keep the last KEEP backups of THIS PC, at most one per hour: within an hour only the newest stays (a new
    backup in the same hour replaces the one before). Other PCs' files and old ones without a PC name stay."""
    # by the time in OUR name, never the file date (review 08.11. F5: five planted files dated 2099 deleted every new
    # backup); names that aren't ours or lie in the future are left alone and never count
    now = datetime.datetime.now() + datetime.timedelta(days=1)
    stamped = []
    for f in folder.glob(PREFIX + " *.zip"):
        stamp = own(f.name)
        try:
            when = datetime.datetime.strptime(stamp, "%Y-%m-%d %H-%M") if stamp else None
        except ValueError:
            when = None
        if when is not None and when <= now:
            stamped.append((when, f))
    stamped.sort(key=lambda x: x[0], reverse=True)
    files = [f for _, f in stamped]
    hours = {}
    for when, f in stamped:   # sorted newest first: the first one per hour is its newest
        hours.setdefault(when.strftime("%Y-%m-%d %H"), f)
    keep = {f for _, f in sorted(hours.items(), reverse=True)[:KEEP]}
    for f in files:
        if f not in keep:
            try:
                f.unlink()
            except OSError:
                pass
    for f in folder.glob("*.partial"):   # leftovers from aborted runs: our own and old ones without a PC name
        base = re.sub(r"(\.\d+)?\.partial$", "", f.name)
        if not (own(base) or is_old(base)):
            continue   # another PC's – it cleans up after itself
        try:
            if time.time() - f.stat().st_mtime > 3600:
                f.unlink()
        except OSError:
            pass


def run(settings, force=False, only_changed=True, nick=None):
    """Back up (call in a background thread). -> [(path, ok?, text)]. force: even if not due. only_changed: skip a
    target whose last backup has exactly this content (checksum) – "Back up now" by hand passes False.
    nick: the device's nickname for the file name („PC 1“, as in Your devices); None = its own name in the settings."""
    from system import datastore
    c = cfg(settings)
    out = []
    if restored or not _lock.acquire(blocking=False):
        return out
    try:
        gap = EVERY.get(c["every"], EVERY["daily"])
        zip_tmp = None
        total = None
        for t in c["targets"]:
            now = time.time()
            if not force and t.get("ok") and now - float(t["ok"]) < gap:
                continue
            if only_changed and t.get("sum"):
                total = total or content_sum()
                if t["sum"] == total:   # nothing new since the last backup there
                    continue
            t["tried"] = now
            if not available(t["path"]):
                t["error"] = "nicht erreichbar"
                out.append((t["path"], False, t["error"]))
                continue
            folder = pathlib.Path(t["path"]) / FOLDER
            name = backup_name(nick=settings.get("device_name") if nick is None else nick)   # each PC its own (10.12.)
            try:
                if zip_tmp is None:   # pack once, then copy to all targets
                    import tempfile
                    total = total or content_sum()
                    zip_tmp = pathlib.Path(tempfile.gettempdir()) / f"bentcorner-backup-{os.getpid()}.zip"
                    datastore.write_zip(zip_tmp, manifest=_manifest(settings, total))
                import shutil
                part = folder / f"{name}.{os.getpid()}.partial"   # own: PC name + process
                shutil.copyfile(zip_tmp, part)
                os.replace(part, folder / name)
                _prune(folder)
                t["ok"], t["error"], t["sum"] = time.time(), "", total
                out.append((t["path"], True, name))
            except OSError as e:
                t["error"] = str(e)[:120]
                out.append((t["path"], False, t["error"]))
        if zip_tmp is not None:
            try:
                zip_tmp.unlink()
            except OSError:
                pass
    finally:
        _lock.release()
    return out


def _manifest(settings, total):
    """What §4 of docs/SYNC-PLAN.md needs to judge a backup later: when, which content, which address/vault version."""
    import version
    address = None
    if (settings.get("relay") or {}).get("seed"):   # only an identity that exists – never create one here
        try:
            from net import relay
            address = relay.my_code(settings)
        except Exception:  # noqa: BLE001 – no PyNaCl …: the backup works without it
            address = None
    return {"v": 1, "time": time.time(), "sum": total, "app": version.VERSION,
            "address": address, "vault_version": settings.get("vault_version")}


def background_thread():
    """The calling thread at low priority (Windows: background mode – CPU and disk I/O), so a scan never feels it."""
    if os.name != "nt":
        return
    try:
        import ctypes
        k = ctypes.windll.kernel32
        k.SetThreadPriority(k.GetCurrentThread(), 0x00010000)   # THREAD_MODE_BACKGROUND_BEGIN
    except (OSError, AttributeError):
        pass


UNSAVED_GRACE = 30 * 60     # new data may stay without a backup this long before the exclamation mark appears


def last_change():
    """Time of the last change to data that cannot be downloaded again (collection, sessions, decks, lists,
    trades …) – taken from the file times so it is still correct after a restart. The trash does not count."""
    from system import undo
    from system import datastore
    newest = float(undo.LAST_WRITE[0] or 0)
    for p, name in datastore.personal_roots():
        if name == "settings.json":
            continue
        try:
            for f in p.rglob("*.json") if p.is_dir() else [p]:
                if "trash" in f.parts:
                    continue
                newest = max(newest, f.stat().st_mtime)
        except OSError:
            pass
    return newest


# The lamp on "Backup" (Settings button + tab) – Oliver, 29.10.: outside Full Orbit it stays on even after you have looked
# at the section; in Full Orbit it goes out once you were there and could read that the online backup is deleted 6 months
# after last use. The online backup comes with the sync plan (docs/SYNC-PLAN.md) – until then Full = Near/Core.
ONLINE_BACKUP = False
# Oliver, 29.10.: the lamp goes out as soon as a backup target is set up – it then runs in the background, "that's it".
# The same drive is allowed (a second disk or an external one that shows up as a local drive is enough for many): only a
# hint, the lamp still goes out. It comes back only if no backup has worked for 14 days (stick gone, folder missing) –
# that is an error, not a missing set-up. False = always on outside Full Orbit (the first reading of the rule).
LOCAL_OK_CLEARS = True


def _failing(c, now):
    """No backup has worked anywhere for 14 days – counted from the last success, or from setting the target up."""
    oks = [float(t.get("ok") or 0) for t in c["targets"] if t.get("ok")]
    since = max(oks) if oks else min(float(t.get("added") or t.get("tried") or now) for t in c["targets"])
    return now - since > STALE


def lamp(settings):
    """Is the lamp on "Backup" lit? (attention() still gives the hint text – e.g. "same drive" – without lighting it)."""
    from system import orbit
    if ONLINE_BACKUP and orbit.level(settings) == "full":
        return not settings.get("backup_online_seen")
    if settings.get("backup_risk_ok"):   # "I know the risk": stop reminding
        return False
    c = cfg(settings)
    if c["on"] and c["targets"]:   # a target set up: off – back only if none has worked for 14 days (an error)
        return _failing(c, time.time()) if LOCAL_OK_CLEARS else True
    # PLAN-EINFACH C (Oliver 07.11.): off as soon as any backup exists – one is enough: a file made by hand (or an
    # automatic one before its target was removed: last_backup) or the online backup on in Full Orbit
    if settings.get("last_backup"):
        return False
    return not (orbit.level(settings) == "full" and settings.get("sync_backup") is True)


def attention(settings):
    """Notice on the profile needed? -> text or "". No target outside this drive, a target not reached for a long
    time, or something new was added since the last backup (e.g. a session) that is not backed up anywhere yet."""
    c = cfg(settings)
    if settings.get("backup_risk_ok"):   # "I know the risk" (Settings → Backup): stop reminding
        return ""
    if not c["on"] or not c["targets"]:
        return "Noch keine automatische Sicherung an einem zweiten Ort (Stick, Platte oder Cloud-Ordner)."
    offsite = [t for t in c["targets"] if kind(t["path"]) != "same"]
    if not offsite:
        return "Dieses Ziel liegt auf derselben Festplatte wie Bent°Corner – fällt sie aus, sind beide weg."
    now = time.time()
    if not any(t.get("ok") for t in offsite):
        return "Am zweiten Ort wurde noch keine Sicherung geschrieben (Stick nicht gesteckt?)."
    if not any(t.get("ok") and now - float(t["ok"]) < STALE for t in offsite):
        return "Seit über 14 Tagen konnte keine Sicherung geschrieben werden (Stick nicht gesteckt?)."
    last_ok = max(float(t.get("ok") or 0) for t in offsite)
    changed = last_change()
    if changed > last_ok + 60 and now - changed > UNSAVED_GRACE:
        return "Seit der letzten Sicherung ist Neues dazugekommen (z. B. ein Log) – noch nirgends gesichert."
    return ""
