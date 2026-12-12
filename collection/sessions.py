"""Saved sessions: data/sessions/<id>.json, one file per stream session.

Contains all packs with cards (price at the time of opening), stream info (paid, title …) and
the key figures (stats). Saved on every change so nothing is lost after a crash.

save_later(): a change made on the Log page – the log is written a moment later in the background (a log of 3000
cards took ~0.2 s of the click). Until then load()/load_all() hand out the pending state, so nothing reads an old
file; every write goes through a .tmp file and a replace (a crash mid-write leaves the old log whole); flush() writes
what is pending at once – the app calls it when it quits, and at the interpreter's exit it runs as well.
"""
import atexit
import json
import logging
import threading
import time

from scanner.common import MINE

SESSIONS = MINE / "sessions"


def _path(sid):
    return SESSIONS / f"{sid}.json"


def save(data):
    """Write now (replaces a pending save_later of the same log)."""
    from system import undo
    undo.LAST_WRITE[0] = time.time()   # for the automatic backup
    with _writing:
        with _lock:
            _pending.pop(data["id"], None)
        _write_file(data)


def _write_file(data):
    SESSIONS.mkdir(parents=True, exist_ok=True)
    tmp = _path(data["id"]).with_suffix(".tmp")
    # compact: Python's fast (C) encoder only works without indent – with indent=1 a log of 3000 cards took ~0.2 s of
    # pure-Python encoding, holding the interpreter (also from the background write) so the window stuttered
    tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), "utf-8")
    for _ in range(5):  # Windows: the file may briefly be held by a virus scanner
        try:
            tmp.replace(_path(data["id"]))
            return
        except PermissionError:
            time.sleep(0.05)


SAVE_LATER_MS = 400   # quiet time after the last change before the background write
_pending = {}   # sid -> the log's dict, written soon (newest state)
_lock = threading.Lock()
_timer = None
_writing = threading.RLock()   # one write at a time (a flush or save waits for a running background write)


def _copy(d):
    """A copy the caller may change (a Session takes the packs and cards lists over) – the pending state stays as it
    was handed in; the same depth as Session.to_dict makes."""
    out = dict(d)
    for k in ("info", "stats"):
        if isinstance(out.get(k), dict):
            out[k] = dict(out[k])
    if isinstance(out.get("packs"), list):
        out["packs"] = [{**p, "cards": [dict(e) for e in p.get("cards") or []]} if isinstance(p, dict) else p
                        for p in out["packs"]]
    return out


def save_later(data):
    """Like save(), a moment later in the background (see the module text). data must not change afterwards (a fresh
    to_dict())."""
    global _timer
    from system import undo
    undo.LAST_WRITE[0] = time.time()   # for the automatic backup
    with _lock:
        _pending[data["id"]] = data
        if _timer is not None:
            _timer.cancel()
        _timer = threading.Timer(SAVE_LATER_MS / 1000, _write_pending)
        _timer.daemon = True
        _timer.start()


def _write_pending():
    with _writing:
        with _lock:
            todo = list(_pending.items())
        for sid, d in todo:
            try:
                _write_file(d)
            except OSError:
                logging.getLogger(__name__).exception("Log %s could not be saved", sid)
                continue
            with _lock:   # written – unless a newer state came meanwhile (that one is written by its own timer)
                if _pending.get(sid) is d:
                    del _pending[sid]


def flush():
    """Write everything pending now (quitting the program)."""
    global _timer
    with _lock:
        if _timer is not None:
            _timer.cancel()
            _timer = None
    _write_pending()


atexit.register(flush)


def load(sid):
    with _lock:
        d = _pending.get(sid)
    if d is not None:
        return _copy(d)
    return json.loads(_path(sid).read_text("utf-8"))


def is_import(d):
    """Own import (Import/Export → Collection): one session per import run (kind "import"; older ones only carry
    info "import")."""
    info = d.get("info") or {}
    return bool(info.get("import")) or info.get("kind") == "import"


BOOSTERS = "boosters"   # info: how many boosters a log booked as Booster held (Oliver 05.12.) – may be missing (import) or 0


def import_origin(info):
    """An import's origin: "import" (as imported – not in the stats), "booster" (booked as Booster: counts like
    scanning cards) – "" for every other log. Recognised by the import's own pack_type "import"."""
    info = info or {}
    if info.get("import") or info.get("kind") == "import":
        return "import"
    if info.get("pack_type") == "import" and info.get("kind") == "cards":
        return "booster"
    return ""


def boosters_of(text):
    """The „Number of boosters“ field -> a count > 0 or None (empty, 0, not a number: none)."""
    digits = "".join(ch for ch in str(text if text is not None else "") if ch.isdigit())[:6]
    return int(digits) if digits and int(digits) > 0 else None


BOOSTER_TYPE = "booster_type"   # info: the pack type a log booked as Booster holds (05.12.) – missing = "booster"
DEFAULT_BOOSTER = "booster"      # cards.packtypes.DEFAULT: logs booked before the type (.105/.107) are Booster


def _set_booster(info, boosters, btype, keep_zero):
    """The number and the type of a log booked as Booster – only what differs from the default is written, so saving
    without a change adds nothing (no needless sync, lead 05.12.)."""
    n = boosters_of(boosters)
    if n or keep_zero:
        info[BOOSTERS] = n or 0
    else:
        info.pop(BOOSTERS, None)
    if btype and btype != DEFAULT_BOOSTER:
        info[BOOSTER_TYPE] = btype
    else:
        info.pop(BOOSTER_TYPE, None)


def set_import_origin(info, origin, boosters=None, btype=None):
    """Switch an import between Import and Booster of a pack type (also back) – only kind / import / pack_type and
    info["boosters"] / info["booster_type"]. pack_type stays "import": that is how an import is recognised (also the
    .105 logs). A log that is no import stays as it is. -> True if it changed something."""
    if not import_origin(info) or origin not in ("import", "booster"):
        return False
    before = dict(info)
    info["pack_type"] = "import"
    if origin == "import":
        info.update(kind="import", **{"import": True})
        info.pop(BOOSTERS, None)
        info.pop(BOOSTER_TYPE, None)
    else:
        info["kind"] = "cards"
        info.pop("import", None)
        _set_booster(info, boosters, btype, keep_zero=False)
    return info != before


def scan_origin(info):
    """A scan log of cards (kind "cards", no import): "cards", or "booster" when booked as Booster (lead 05.12.:
    the key info["boosters"] is there – 0 = no number given) – "" for every other log. The cards stay one list: which
    card came from which pack is not known, so it never becomes a pack log."""
    info = info or {}
    if import_origin(info) or info.get("kind") != "cards":
        return ""
    return "booster" if BOOSTERS in info else "cards"


def set_scan_origin(info, origin, boosters=None, btype=None):
    """Switch a scan log between Cards and Booster of a pack type (also back) – only info["boosters"] (0 = no number)
    and info["booster_type"]; kind, pack_type and the pack's type stay, so back to Cards is the log as before.
    -> True if it changed something."""
    if not scan_origin(info) or origin not in ("cards", "booster"):
        return False
    before = dict(info)
    if origin == "booster":
        _set_booster(info, boosters, btype, keep_zero=True)
    else:
        info.pop(BOOSTERS, None)
        info.pop(BOOSTER_TYPE, None)
    return info != before


def is_booster(info):
    """Booked as Booster – an import or a scan log of cards: listed as „Booster“, its number joins Ø per pack."""
    return import_origin(info) == "booster" or scan_origin(info) == "booster"


def booster_type(info):
    """The pack type of a log booked as Booster ("" for every other log) – without one: Booster (.105/.107)."""
    return ((info or {}).get(BOOSTER_TYPE) or DEFAULT_BOOSTER) if is_booster(info) else ""


def booster_count(d, settings=None, types=None):
    """Boosters of a log booked as Booster (for Ø per pack: its value / this many) – 0 if none are given. Like real
    packs: with settings a type that doesn't count as a pack (a Display …) gives 0; with types (the stats filter) only
    those types count."""
    info = d.get("info") or {}
    if not is_booster(info):
        return 0
    k = booster_type(info)
    if types is not None and k not in types:
        return 0
    if settings is not None:
        from cards import packtypes
        if not packtypes.counts(settings, k):
            return 0
    return boosters_of(info.get(BOOSTERS)) or 0


def is_manual(d):
    """The day's changes by hand (collection/manual.py)."""
    return (d.get("info") or {}).get("kind") == "manual"


def is_singles(d):
    """Singles session (trade, purchase): every card counts individually, no packs – not in the pack statistics."""
    return (d.get("info") or {}).get("kind") == "singles"


def counts_in_stats(d):
    """Counts in the value statistics (value, cards, biggest hit …)? Scanning cards, opening packs, changes by hand –
    not trades and purchases (singles: booked, not gained), not imports (a whole collection at once would swamp the
    session figures; as before). An import booked as Booster counts – like scanning cards (Oliver 05.12.)."""
    return not is_import(d) and not is_singles(d)


def counts_for_packs(d):
    """Counts in the pack figures (Ø per pack, best pack, pack by pack, by pack type)? Only opening boosters (saved
    sessions without a kind are packs, as they always were)."""
    from scanner import core
    return counts_in_stats(d) and core.has_packs(d.get("info"))


HIDE_DAYS = 60   # a log "in the trash" (hidden) this long, then it goes for good – oldest first


def is_hidden(d):
    """In the trash: hidden, not deleted (docs/SYNC-PLAN.md §3b – the logs are the library's source, so a log never
    just disappears). {"at": time, "kept": the cards stay in the library}"""
    return bool(d.get("hidden"))


def hide(sid, kept):
    """Put a log into the trash (it stays on disk, hidden). kept: its cards stay in the library (the log keeps
    counting for it) – else it is taken out of the library ("collection": False). -> the log dict or None."""
    try:
        d = load(sid)
    except (OSError, ValueError):
        return None
    d["hidden"] = {"at": time.time(), "kept": bool(kept)}
    if not kept:
        d["collection"] = False
    save(d)
    return d


def unhide(sid):
    """Back out of the trash. -> the log dict or None."""
    try:
        d = load(sid)
    except (OSError, ValueError):
        return None
    d.pop("hidden", None)
    save(d)
    return d


def hidden_all():
    """The logs in the trash, newest hidden first – found by their heads, only these read whole."""
    out = []
    for h in load_heads(include_hidden=True):
        if is_hidden(h):
            try:
                out.append(load(h["id"]))
            except (OSError, ValueError):
                continue
    out.sort(key=lambda d: (d.get("hidden") or {}).get("at", 0), reverse=True)
    return out


def due_for_good(now=None):
    """Hidden longer than HIDE_DAYS: [log] – oldest first (the caller turns their cards into lines, then deletes)."""
    now = now or time.time()
    old = [d for d in hidden_all() if now - (d.get("hidden") or {}).get("at", now) > HIDE_DAYS * 86400]
    return sorted(old, key=lambda d: d["hidden"]["at"])


def load_all(include_hidden=False):
    """All sessions, newest first – without the ones in the trash (hidden), unless include_hidden (the library's sum
    counts them too: a hidden log with kept cards still holds them)."""
    out = []
    with _lock:
        pending = dict(_pending)
    for f in SESSIONS.glob("*.json") if SESSIONS.exists() else []:
        if f.stem in pending:
            continue
        try:
            out.append(json.loads(f.read_text("utf-8")))
        except (OSError, ValueError):
            continue
    out += [_copy(d) for d in pending.values()]   # changed a moment ago, not written yet
    if not include_hidden:
        out = [d for d in out if not is_hidden(d)]
    out.sort(key=lambda s: s.get("started", 0), reverse=True)
    return out


# ---------- heads: the light part of every log (perf 05.12.2026, Oliver via Gordon „damit es nicht lagt") ----------
# The log list and the trash read every log whole on each change (400 logs, 40 MB: ~0.3 s, twice per click). A head
# is all they need: id, times, info, stats, hidden – and per pack its type, its number of lines and the ids of its
# priced lines („≈" is asked now from the price data, legal 14.11.). Kept in memory per file and checked by the
# file's change time and size: whatever writes a log (save, the background write, the logs sync, a restore) changes
# them, so the next read takes the new head. Changes not written yet come from _pending, like in load_all.
HEAD_KEYS = ("id", "started", "ended", "collection", "info", "stats", "hidden")
_heads = {}                     # file name -> ((mtime_ns, size), head)
_heads_lock = threading.Lock()


def head_of(d):
    h = {k: d[k] for k in HEAD_KEYS if k in d}
    h["packs"] = [{"type": p.get("type"), "n": len(p.get("cards") or []),
                   "priced": sorted({str(e.get("id") or "") for e in p.get("cards") or [] if e.get("price") is not None})}
                  for p in d.get("packs") or []]
    h["head"] = True   # not a whole log: no card lines (scanner.core.session_est knows both)
    return h


def load_heads(include_hidden=False):
    """The heads of all logs, newest first – like load_all, without the card lines."""
    out = []
    with _lock:
        pending = dict(_pending)
    seen = set()
    for f in SESSIONS.glob("*.json") if SESSIONS.exists() else []:
        if f.stem in pending:
            continue
        seen.add(f.name)
        try:
            st = f.stat()
            key = (st.st_mtime_ns, st.st_size)
            with _heads_lock:
                c = _heads.get(f.name)
            if c is None or c[0] != key:
                c = (key, head_of(json.loads(f.read_text("utf-8"))))
                with _heads_lock:
                    _heads[f.name] = c
        except (OSError, ValueError):
            continue
        out.append(dict(c[1]))
    with _heads_lock:
        for name in [n for n in _heads if n not in seen]:   # deleted (or pending: read again once written)
            _heads.pop(name, None)
    out += [head_of(d) for d in pending.values()]
    if not include_hidden:
        out = [d for d in out if not is_hidden(d)]
    out.sort(key=lambda s: s.get("started", 0), reverse=True)
    return out


def exists(sid):
    with _lock:
        if sid in _pending:
            return True
    return _path(sid).exists()


def delete(sid):
    with _writing:
        with _lock:
            _pending.pop(sid, None)
        _path(sid).unlink(missing_ok=True)


def latest_open():
    """The most recently started, unfinished session with cards (to resume after restart/crash). Open
    sessions without any cards (started, never used) are silently ended – otherwise an empty one "runs" forever."""
    for s in load_all():
        if s.get("ended"):
            continue
        if any(p.get("cards") for p in s.get("packs") or []):
            return s
        s["ended"] = s.get("started") or time.time()
        save(s)
    return None
