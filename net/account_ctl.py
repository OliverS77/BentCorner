"""Koppeln neu (Oliver 07./08.12.2026; plan docs/web/KOPPELN-NEU.md, legal's conditions 08.12.): one account = one
generated code. The code is the way back without a device and the sign-in; a registered device may do everything else
without it (Gordon S1–S7, box koppel-neu 1fb3695). Mixin of MainWindow next to SyncControl / DevicesControl.

library's names (PC page) – sync_status:
    account            none | on | removed | deleted_elsewhere  (+ account_by: a device name, may be "")
    create / signin / new_code / store / delete     busy | ok | error (+ wrong for signin/store)
    remove             {dev: busy | ok | error}
    own_code_dropped   True until own_code_seen()
    code_new_on        a device name: a newer code was made there, this device dropped its copy ("" else)
    account_no_code    the account runs without a code (made before 08.12.) – the page offers one
ctrl:
    account_code() -> str            the stored code in blocks, "" (none, or removed)
    account_create()                 a first code: envelope + protection key, stored here
    account_signin(code)             first start „I have an account“: the identity from the envelope, joins
    account_new_code()               any time, no old code; the old one stops working
    account_store_code(code)         after the update: typed once to see it here; an own (not generated) code is
                                     replaced by a new one at once (own_code_dropped)
    device_remove(dev)               without a code; keeps a valid stored code at the new address
    account_delete()                 online backup + envelope, without a code; this device keeps its data
    removed_answer(yes)              removed device: yes = empty, first start; no = sign in with the code again
    emptied_answer(empty)            deleted elsewhere, the copy failed: empty = try again (gone_empty)
    gone_seen()                      „OK“ after this device emptied itself (state deleted_done)
    gone_later()                     „Later“ under a failed copy: no lock for this run (state deleted_later)
    own_code_seen()
Every change of sync_status["account"] goes out in the same step (bridge.sync_state, library 08.12.).
Never logged: a code, a key, a seed.
"""
import logging
import time

from system.i18n import tr


log = logging.getLogger("booster")

TRIES = 3   # a generated code whose envelope id is taken (409): re-rolled silently, at most this often


class GuardChanged(Exception):
    """409 guard_changed (box koppel-neu fcb433d): another device set a code in between – nothing of ours counts."""

    def __init__(self, guard_info):
        super().__init__("guard changed")
        self.guard = guard_info if isinstance(guard_info, dict) else {}


def _changed(e):
    from net import relay, vault
    return (isinstance(e, (vault.VaultError, relay.RelayError)) and getattr(e, "status", 0) == 409
            and bool((e.data or {}).get("guard_changed")))


def _box_guard(settings):
    """The code's state on the server now: {"set", "t", "by", …} (learned on the way)."""
    from net import guard, poll, vault
    from net.sync_ctl import _registered_first
    try:
        g = (_registered_first(settings, lambda: poll.ask(settings)) or {}).get("guard") or {}
    except vault.VaultError as e:
        if e.status != 404:   # 404: no vault yet (a new account) – no code either
            raise
        g = {}
    guard.learn(settings, g if g else {"set": False})
    return g


def _current_t(settings):
    """The code's version on the server now (guard.t; 0 = none) – what if_t says „still that one“."""
    g = _box_guard(settings)
    return int(g.get("t") or 0) if g.get("set") else 0


def _settle_next(settings, g):
    """D 1a (legal 09.12.): a key kept before guard/set whose answer was lost. The box has a newer key set by THIS
    device -> it was ours: stored (pending: its envelope still has to go up) -> the record. Otherwise it never took
    effect (or another device's came after it) -> forgotten. -> codestore record | None"""
    from net import codestore, devkeys
    nx = codestore.next_load()
    if nx is None:
        return None
    me = (devkeys.mine(create=False) or {}).get("dev_id") or ""
    t = int(g.get("t") or 0) if g.get("set") else 0
    if me and t > nx["after"] and str(g.get("by") or "") == me:
        _store(settings, nx["code"], t=t, pending=True)
        codestore.next_drop()
        log.info("Account: the key sent before took effect on the box – kept")
        return codestore.load()
    codestore.next_drop()
    log.info("Account: the key sent before did not take effect – forgotten")
    return None


def _settle_and_resume(settings):
    rec = _settle_next(settings, _box_guard(settings))
    if rec is not None:
        _resume(settings, rec)
    return rec


def _put(settings, code, keys, t):
    from net import vault
    from net.sync_ctl import _registered_first
    put = lambda: vault.rescue_put(settings, code, keys=keys, main=False, if_t=t)  # noqa: E731 – S7: no sig_main
    try:
        return _registered_first(settings, put)
    except vault.VaultError:
        raise
    except Exception:  # noqa: BLE001 – no connection: once more
        time.sleep(1.0)
        return put()


def _enrolled_first(settings):
    """A device that never synced isn't in the box's device list yet (library find 09.12.2026): guard/set still
    passes there while the address has no key, but the envelope right after it then needs the key's signature (no
    device, key set: 403 main_required) – and so would every later try, the sync's registration included. So the
    device enrols itself as the first one BEFORE the key goes up. A key this device already holds signs along – also
    one kept before sending (D 1a): that also heals an address left with a key but no device. Whether a key kept
    before sending took effect stays _settle_next's call. -> None"""
    from net import codestore, devkeys, guard, pairing, vault
    if devkeys.registered(settings):
        return
    rec, nx = codestore.load(), codestore.next_load()
    last = None
    for code in ([rec["code"]] if rec else []) + ([nx["code"]] if nx else []) + [None]:
        keys = pairing.code_keys(code, guard.setup_salt(settings)) if code else None
        try:
            res = devkeys.register(settings, guard_code=code, keys=keys, first=True)
        except vault.VaultError as e:
            if (e.data or {}).get("guard_wrong"):
                last = e
                time.sleep(2.5)   # the box pauses 2 s after a wrong key before the next try
                continue   # not this one – the next known key, then without one
            raise
        if res != "ok":   # devices there already: a join request – the steps below answer as before
            return
        log.info("Account: this device enrolled first%s", " with its key" if code else "")
        return
    raise last


def _make_and_put(settings, if_t=None, renewed=False):
    """A new generated code (Koppeln neu): guard/set if the code is still the one read before (if_t, box fcb433d), then
    its envelope with the t that answer gave. Stored on the device right after guard/set (pending until the envelope
    is up – account_resume finishes it after a crash). 409 on the envelope (its id belongs to another address): a new
    code, silently. 409 guard_changed: GuardChanged (another device made one in between). -> the code."""
    from net import codestore, guard, pairing, vault
    from net.sync_ctl import _registered_first, _taken
    _enrolled_first(settings)
    if if_t is None:
        g = _box_guard(settings)
        done = _settle_next(settings, g)
        if done is not None:   # „Try again“ after an unclear answer: that key did take effect – finish it, no second
            _resume(settings, done)
            return done["code"]
        cur = int(g.get("t") or 0) if g.get("set") else 0
    else:
        cur = int(if_t)
    salt = guard.setup_salt(settings)
    last = None
    for _ in range(TRIES):
        code = pairing.norm_rescue(pairing.new_rescue_code())
        keys = pairing.code_keys(code, salt)
        codestore.next_save(code, cur)   # D 1a: kept BEFORE sending – a lost answer never leaves an unknown key
        try:
            res = _registered_first(settings, lambda: guard.set_code(settings, code, None, keys=keys, if_t=cur))
        except Exception as e:  # noqa: BLE001
            if _changed(e):
                codestore.next_drop()
                raise GuardChanged((e.data or {}).get("guard")) from None
            if vault.maybe_done(e):
                vault.step_mark()
            else:   # the box said no / nothing sent: that key is no key
                codestore.next_drop()
            raise
        t = int((res or {}).get("t") or 0) or None   # an older box answers without t: no condition then
        _store(settings, code, t=t, pending=True, renewed=renewed)
        codestore.next_drop()
        if t:   # E2E 09.12.: the box's t is ours now – else a share of the old key (old t = the stale guard_t) won
            from net import devkeys
            guard.learn(settings, {"set": True, "t": t, "by": (devkeys.mine(create=False) or {}).get("dev_id") or ""})
            _key_wait(settings, t + GUARD_CHANGE_EVERY)   # library/legal 09.12.: „again from hh:mm“ at once, box time
        try:
            _put(settings, code, keys, t)
        except Exception as e:  # noqa: BLE001
            if _changed(e):
                codestore.drop()
                raise GuardChanged((e.data or {}).get("guard")) from None
            if _taken(e):
                last, cur = e, (t if t is not None else cur)
                log.info("Account: envelope id taken – a new code")
                continue
            raise   # stays pending: the next start puts the envelope up
        _store(settings, code, t=t, renewed=renewed)
        return code
    codestore.drop()
    raise last


def _store(settings, code, t=None, pending=False, renewed=False):
    from net import codestore, devkeys
    me = (devkeys.mine(create=False) or {}).get("dev_id") or ""
    codestore.save(code, {"t": t or int(time.time()), "by": me, "pending": pending,
                          "renewed": int(time.time()) if renewed else 0})
    (settings.get("relay") or {}).pop("code_new_by", None)   # the newer code is the one here now


# ---------- D „account key goes along“ (Oliver/legal 09.12.2026; format with ports: syncops SCHEMA codeshared) ----------
def _key_now(settings):
    """The key this device holds AND the box's current one: (norm, t) – or None (none here, still pending, or the box
    has a newer one / none)."""
    from net import codestore
    rec = codestore.load()
    gt = int((settings.get("relay") or {}).get("guard_t") or 0)
    if rec is None or rec.get("pending") or not gt or (settings.get("relay") or {}).get("code_new_by"):
        return None
    return rec["code"], gt


def _share_needed(settings, engine):
    """Our key is current and the entry is missing, older, or lacks a device the vault lists (a device that joined).
    -> (t, the vault's device ids) to remember as tried, or None."""
    now = _key_now(settings)
    if now is None:
        return None
    ent = engine.code_shared() or {}
    rids = frozenset(d.get("rid") for d in engine.devices() if d.get("rid"))
    if int(ent.get("t") or 0) != now[1] or rids - set(ent.get("for") or {}):
        return now[1], rids
    return None


def _share_key(settings, engine):
    """Seal the key for every enrolled device (/v1/dev/list, box keys) and write the entry. -> number of devices."""
    from net import devkeys
    now = _key_now(settings)
    if now is None:
        return 0
    norm, t = now
    rows = (devkeys.listing(settings) or {}).get("list") or []
    me = (devkeys.mine(create=False) or {}).get("dev_id") or ""
    # legal 09.12.: only devices that are ALSO in the vault's own device list (each device writes its entry there,
    # end-to-end encrypted with the account – the box can't add one) – a device slipped into the box's list gets nothing
    ours = {d.get("rid") for d in engine.devices() if d.get("rid")} | {me}
    sealed = {r["dev_id"]: devkeys.seal_for(r["box_pk"], {"k": norm, "t": t}) for r in rows
              if r.get("box_pk") and r["dev_id"] in ours}
    if not sealed or me not in sealed:   # not enrolled (yet): nothing to share from here
        return 0
    ent = engine.code_shared() or {}
    if int(ent.get("t") or 0) == t and set(sealed) <= set(ent.get("for") or {}):
        return 0   # nobody new in the box list yet (ports c090d87e): nothing to write – asked again later
    engine.set_code_shared(t, me, sealed)
    log.info("Account: key shared for %d devices", len(sealed))
    return len(sealed)


RESHARE_S = 1800   # s – a vault device still lacks the key: ask the box list again at most this often (web: RETRY_MS)


def _box_shows_missing(engine, rows):
    """The box list (rows) now has a device the vault lists but the entry lacks -> True (share again at once)."""
    ent = engine.code_shared() or {}
    rids = {d.get("rid") for d in engine.devices() if d.get("rid")}
    box = {r.get("dev_id") for r in rows or [] if r.get("box_pk")}
    return bool((rids & box) - set(ent.get("for") or {}))


def _key_take(settings, engine):
    """A newer key sealed for THIS device -> stored (like „store“). -> the writer's registry id, or None. Only when
    the entry's t is the box's current guard.t (an older entry never wins over V3, legal 09.12.)."""
    from net import codestore, devkeys
    ent = engine.code_shared() or {}
    t = int(ent.get("t") or 0)
    rel = settings.get("relay") or {}
    if not t or t != int(rel.get("guard_t") or 0):
        return None
    me = (devkeys.mine(create=False) or {}).get("dev_id") or ""
    got = devkeys.open_sealed((ent.get("for") or {}).get(me))
    if not isinstance(got, dict) or int(got.get("t") or 0) != t or not isinstance(got.get("k"), str) or not got["k"]:
        return None
    rec = codestore.load()
    if rec is not None and (rec["code"] == got["k"] or rec.get("pending") or int(rec.get("t") or 0) > t):
        return None   # never an older key over the one here (E2E 09.12.: right after our own new key)
    by = str(ent.get("by") or "")
    had = rec is not None or bool(rel.get("code_new_by"))   # an older key was here (or dropped for a newer one)
    codestore.save(got["k"], {"t": t, "by": by})
    rel.pop("code_new_by", None)
    log.info("Account: the account key came along (sealed for this device)")
    return by, had


GUARD_CHANGE_EVERY = 3600   # s – as the box (c1219d8): the account key changes by hand at most once an hour


def _key_wait(settings, until):
    """Until when (unix s, box time) a new key by hand is refused – kept in settings (survives a restart).
    _account_fill shows it as sync_status["code_wait_until"]; a later 429 code_wait overwrites it with its own time."""
    (settings.setdefault("relay", {}))["code_wait_until"] = int(until or 0)


KEY_RETRY_S = 300   # D 3 (legal c1): the new key after removing a device didn't go (offline, unclear) – again then


def _code_wait(err):
    """429 code_wait from guard/set (box: a new key by hand at most once an hour) -> until (unix s) or 0."""
    data = getattr(err, "data", None) or {}
    if getattr(err, "status", None) == 429 and data.get("code_wait"):
        return int(data.get("until") or 0) or int(time.time()) + int(data.get("retry_after") or 0)
    return 0


class AccountControl:
    """Mixin of MainWindow (app.py). self is the MainWindow."""

    # ---------- state ----------
    def account_state(self):
        rel = self.settings.get("relay") or {}
        e = getattr(self, "sync_engine", None)
        meta = getattr(e, "meta", None) or {}
        if rel.get("removed"):
            return "removed", str((rel.get("removed") or {}).get("by") or "")
        wiped = self.settings.get("sync_wiped")
        if isinstance(wiped, dict) and wiped.get("deleted"):   # emptied by itself (gone_empty), until „OK“
            return "deleted_done", str(wiped.get("by") or "")
        if meta.get("deleted_off") and not meta.get("deleted_seen"):
            # „Later“ after a failed copy (lead 10.12.): no lock for this run – nothing deleted; at the next start the
            # copy is tried again (gone_empty from _account_fill, _gone_later is memory only)
            later = getattr(self, "_gone_later", False)
            return "deleted_later" if later else "deleted_elsewhere", self._dev_name(meta.get("deleted_by"))
        if self.settings.get("sync_backup") and rel.get("seed"):
            return "on", ""
        return "none", ""

    def _account_fill(self):
        """sync_status["account"] (+ account_by, account_no_code) – called right before every bridge.sync_state."""
        st = self.sync_status
        state, by = self.account_state()
        st["account"], st["account_by"] = state, by
        if state == "deleted_elsewhere" and not getattr(self, "_gone_tried", False):   # e.g. noted before this version
            self._gone_tried = True
            from PySide6 import QtCore
            QtCore.QTimer.singleShot(0, self.gone_empty)
        st["account_no_code"] = state == "on" and not self.guard_on()
        by = (self.settings.get("relay") or {}).get("code_new_by")
        st["code_new_on"] = self._dev_name(by, "?") if by and state == "on" else ""
        kb = self.settings.get("key_renewed_by")   # V2 (legal f): until „OK“, kept on this device only
        st["key_renewed_by"] = (self._dev_name(kb, "") if kb and state == "on" else None)
        now = int(time.time())
        st["key_due"] = int(self.settings.get("key_due") or 0) if state == "on" else 0   # c2: „comes at hh:mm“
        # „again from hh:mm“: with an account, and before one (lead 10.12.: creating again after a delete, the box allows
        # delete + new once an hour – its answer decides, the wait is kept)
        wait = int((self.settings.get("relay") or {}).get("code_wait_until") or 0) if state in ("on", "none") else 0
        st["code_wait_until"] = wait if wait > now else 0
        st["new_devices"] = self._new_devices() if state == "on" else []
        from net import codestore
        rec = codestore.load() if state == "on" else None
        st["code_renewed"] = int((rec or {}).get("renewed") or 0)   # since when the old code is gone (legal: until seen)
        if state == "on" or codestore.next_load() is not None:   # D 1a: also when the account's creation was unclear
            self._account_upkeep(rec)

    def _account_upkeep(self, rec):
        """Once per run, in the background: an envelope still pending (account_resume), or – the first registered device
        after the update – a new code for an account whose code is from the old way (Oliver 08.12., guard.KOPPEL_SINCE)."""
        from collection import syncrun
        from net import devkeys, guard
        if getattr(self, "_acct_upkeep_done", False) or not syncrun.available():
            return
        rel = self.settings.get("relay") or {}
        from net import codestore
        if codestore.next_load() is not None:   # D 1a: a key whose answer was lost – ask the box what counts
            self._acct_upkeep_done = True
            s = self.settings
            self._sync_bg("acct_resume", lambda: _settle_and_resume(s))
            return
        if rec is not None and rec.get("pending"):
            self._acct_upkeep_done = True
            s = self.settings
            self._sync_bg("acct_resume", lambda: _resume(s, rec))
            return
        gt = int(rel.get("guard_t") or 0)
        if rec is None and 0 < gt < guard.KOPPEL_SINCE and not rel.get("code_new_by") and devkeys.registered(self.settings):
            self._acct_upkeep_done = True
            s = self.settings
            log.info("Account: the code is from the old way – a new one")
            self._sync_bg("acct_renew", lambda: _make_and_put(s, if_t=gt, renewed=True))

    def _key_after_sync(self):
        """After a good sync run (main thread): a newer key sealed for this device is taken; our current key is shared
        when a device lacks it (once at a time, in the background)."""
        e = getattr(self, "sync_engine", None)
        if e is None or not e.on():
            return
        self._key_rotate_due()   # c1: the new key after a removal, when it didn't go before
        me = None
        try:
            by = _key_take(self.settings, e)
            from net import devkeys
            me = (devkeys.mine(create=False) or {}).get("dev_id")
        except Exception:  # noqa: BLE001 – never breaks the sync
            log.exception("Account: taking the shared key")
            by = None
        if by is not None:
            by, had = by
            if had and by and by != me:   # V2: made on another device – the old one no longer works (legal f)
                self.settings["key_renewed_by"] = by
            self.settings_changed()
            self._sync_changed()
            getattr(self, "autobackup_badge", lambda: None)()
            return
        need = None if getattr(self, "_key_sharing", False) else _share_needed(self.settings, e)
        # once per key and device set – and again every RESHARE_S while a vault device still lacks it: the box list at
        # the new address fills only bit by bit (ports' E2E 09.12.: B was never sealed for)
        tried = getattr(self, "_key_share_tried", None)
        at = time.time()
        if need is not None and not (tried and tried[0] == need and at - tried[1] < RESHARE_S):
            self._key_share_tried = (need, at)
            self._key_sharing = True
            s = self.settings
            self._sync_bg("acct_share", lambda: _share_key(s, e))

    def key_renewed_seen(self):
        if self.settings.pop("key_renewed_by", None) is not None:
            self.settings_changed()
            self._sync_changed()
            getattr(self, "autobackup_badge", lambda: None)()

    # ---------- D 3: a new key after removing a device (legal c, c1, c2) ----------
    def key_rotate_after_remove(self):
        """The removed device knew the key: a new one at once (the box lets it through for 10 min after the move).
        Doesn't it go (429 after the window, offline): key_due – tried again by itself (c1), shown with its time (c2)."""
        if self.account_state()[0] != "on":
            return
        self.settings["key_due"] = int(time.time())
        self.settings_changed()
        self._key_rotate()

    def _key_rotate(self):
        from collection import syncrun
        if getattr(self, "_key_rotating", False) or not syncrun.available():
            return
        self._key_rotating = True
        s = self.settings
        self._sync_bg("acct_rotate", _tracked(lambda: _make_and_put(s)))

    def _key_rotate_due(self):
        due = int(self.settings.get("key_due") or 0)
        if due and due <= int(time.time()):
            self._key_rotate()

    def _key_rotate_done(self, res, err):
        self._key_rotating = False
        if err is None:
            self.settings.pop("key_due", None)
            self.settings["code_note"] = "renew"   # accountui.NOTE_KEY: the page with the new key until „I've noted it“
            log.info("Account: new key after removing a device")
            self.sync_now()   # then shared with the remaining devices (_key_after_sync)
        elif isinstance(err, GuardChanged):   # another device made one meanwhile: that one is the new key
            self.settings.pop("key_due", None)
            self._guard_changed(err)
        else:
            until = _code_wait(err)
            self.settings["key_due"] = until or int(time.time()) + KEY_RETRY_S
            log.info("Account: new key after removing a device – later (%s)", _kind(err))
        self.settings_changed()
        self._sync_changed()

    # ---------- V1 (legal e): a device that joined, on the others until „OK“ ----------
    def _new_devices(self):
        """Names of devices in the vault's list this device hasn't confirmed yet (devices_seen, this device only). The
        first time: everything there counts as seen (no notice for devices from before the update)."""
        e = getattr(self, "sync_engine", None)
        try:
            rows = e.devices() if e is not None else []
        except Exception:  # noqa: BLE001
            rows = []
        ids = [d.get("dev") for d in rows if d.get("dev") and not d.get("me")]
        seen = self.settings.get("devices_seen")
        if seen is None:
            if rows:
                self.settings["devices_seen"] = sorted(ids)
            return []
        new = [d for d in rows if d.get("dev") in set(ids) - set(seen)]
        names = [str(d.get("name") or "") or tr("Device {n}").format(n=d.get("n") or "?") for d in new]
        if names != getattr(self, "_new_dev_last", []):
            self._new_dev_last = names
            if names:
                getattr(self, "autobackup_badge", lambda: None)()
        return names

    def new_device_seen(self, name):
        """„OK“ under „New device: <name>“ – every unconfirmed device with that name (or all, name None)."""
        e = getattr(self, "sync_engine", None)
        rows = e.devices() if e is not None else []
        seen = set(self.settings.get("devices_seen") or [])
        for d in rows:
            label = str(d.get("name") or "") or tr("Device {n}").format(n=d.get("n") or "?")
            if d.get("dev") and (name is None or label == name):
                seen.add(d["dev"])
        self.settings["devices_seen"] = sorted(seen)
        self.settings_changed()
        self._sync_changed()
        getattr(self, "autobackup_badge", lambda: None)()

    def code_renewed_seen(self):
        from net import codestore
        rec = codestore.load()
        if rec and rec.get("renewed"):
            codestore.save(rec["code"], dict(rec, renewed=0))
            self._sync_changed()

    def _dev_name(self, rid, unknown=""):
        """A registry id -> the device's name as the list shows it („Device {n}“ without a name); unknown: ""."""
        if not rid:
            return ""
        e = getattr(self, "sync_engine", None)
        try:
            rows = e.devices() if e is not None else []
        except Exception:  # noqa: BLE001 – no device list (yet): no name
            rows = []
        for d in rows:
            if d.get("rid") == rid:
                return str(d.get("name") or "") or tr("Device {n}").format(n=d.get("n") or "?")
        return unknown

    def account_code(self):
        from net import codestore
        if self.account_state()[0] in ("removed", "deleted_elsewhere", "deleted_later"):
            return ""
        c = codestore.code()
        return codestore.pretty(c) if c else ""

    def _code_valid(self):
        """The stored code, if it still opens THIS account: stored after a check (create / sign-in / store) and no
        newer code made elsewhere since. None otherwise."""
        from net import codestore
        if (self.settings.get("relay") or {}).get("code_new_by"):
            return None
        return codestore.code() or None

    def _acct_start(self, key):
        from collection import syncrun
        if not syncrun.available() or self.sync_status.get(key) == "busy":
            return False
        self.sync_status.update({key: "busy", "text": ""})
        self._sync_changed()
        return True

    # ---------- create / new code / sign in / store ----------
    def account_create(self):
        if not self._acct_start("create"):
            return
        self.sync_status.pop("delete", None)   # „Account deleted …“ was a success line – gone with the new account
        s = self.settings
        (s.get("relay") or {}).pop("identity_gone", None)

        def work():
            from net import relay
            relay._signing(s)   # this device's identity – made now if it has none yet
            return _make_and_put(s)   # stored on the device inside
        self._sync_bg("acct_create", _tracked(work))

    def account_new_code(self):
        if not self._acct_start("new_code"):
            return
        s = self.settings

        self._sync_bg("acct_new_code", _tracked(lambda: _make_and_put(s)))   # without the old code (S1); stored inside

    def account_signin(self, code):
        if not self._acct_start("signin"):
            return
        self.sync_status.pop("delete", None)   # the success line goes with signing in to an account too
        s = self.settings
        from net import vault
        self._rescue_typed = code   # memory only: the device registration right after joins with it (sig_main)
        self._sync_bg("acct_signin", lambda: (vault.rescue_fetch(s, code), code))

    # ---------- switch to another account from the running app (Oliver 10.12., docs/entscheidungen/konto-wechseln.md) --
    def account_switch_check(self, code):
        """Step 1, nothing changes: the typed key opens an envelope -> sync_status["switch"] = "ask" (switch_only: this
        device is the only one in its current account – it gets deleted online) | "same" | "wrong" | "error"."""
        if not self._acct_start("switch"):
            return
        s = self.settings
        self._switch = None

        def work():
            from net import devkeys, vault
            seed = vault.rescue_fetch(s, code)
            if seed == (s.get("relay") or {}).get("seed"):
                return {"same": True}
            me = (devkeys.mine(create=False) or {}).get("dev_id")
            rows = (devkeys.listing(s) or {}).get("list")   # offline raises: no switch without knowing what goes
            if not isinstance(rows, list):
                raise OSError("no device list")
            return {"seed": seed, "code": code, "only": not [r for r in rows if r.get("dev_id") != me]}
        self._sync_bg("acct_switch_check", work)

    def account_switch_cancel(self):
        self._switch = None
        for k in ("switch", "switch_only"):
            self.sync_status.pop(k, None)
        self._sync_changed()

    def account_switch(self, kind):
        """Step 2, kind "merge" | "theirs". The copy first (30 days, no keys – legal 10.12.), then the old account: the
        only device -> deleted online like „Delete everything, online too“ (shared things withdrawn with the friends
        told, then /v1/forget); otherwise this device signs out of it (device list + registry) without emptying itself.
        Only after that the new account (_switch_done). Anything failing before it: nothing switched."""
        sw = getattr(self, "_switch", None)
        e = getattr(self, "sync_engine", None)
        if not sw or kind not in ("merge", "theirs") or e is None or self.sync_status.get("busy"):
            return
        from system import datastore
        if datastore.remove_copy() is None:   # on the main thread, like signing out: nothing changes without it
            self.sync_status["switch"] = "copy_failed"
            self._sync_changed()
            return
        if not self._acct_start("switch"):
            return
        s = self.settings
        stored = self._code_valid()
        sw["relay_on"] = bool((s.get("relay") or {}).get("on"))   # forget drops it with the old ID – the new one keeps it

        def work():
            if sw["only"]:
                from net import forget
                kw = {"guard_code": stored} if stored else {}
                r = forget.delete_server(s, notify=True, **kw)
                if not r.ok:
                    return {"ok": False, "old": r.status}
            else:
                from net import devkeys, vault
                if e.on() and e.meta.get("seeded"):
                    e.drop_self()
                    e.push()
                try:
                    devkeys.leave(s)
                except vault.VaultError as ex:   # E2E 10.12.: 403/404/410 = not in that registry (any more) – gone is gone
                    if ex.status not in (403, 404, 410):
                        raise
                    log.info("Account switch: leave – %s, not in the old registry", ex.status)
            return {"ok": True, "kind": kind}
        self._sync_bg("acct_switch", work)

    def _switch_done(self, step, res, err):
        from net import pairing
        from net.vault import VaultError
        st = self.sync_status
        if step == "acct_switch_check":
            if err is not None:
                wrong = isinstance(err, pairing.PairError) or (isinstance(err, VaultError) and err.status == 404)
                st["switch"] = "wrong" if wrong else "failed"
                log.info("Account switch: check – %s", _kind(err))
            elif (res or {}).get("same"):
                st["switch"] = "same"
            else:
                self._switch = res
                st.update(switch="ask", switch_only=bool(res["only"]))
            self._sync_changed()
            return
        if err is not None or not (res or {}).get("ok"):   # legal D: „No connection. Nothing deleted, no switch.“
            st["switch"] = "failed"
            log.info("Account switch: old account – %s", _kind(err) if err is not None else (res or {}).get("old"))
            self._sync_changed()
            return
        sw, self._switch = self._switch, None
        rel = self.settings.setdefault("relay", {})
        rel["seed"] = sw["seed"]
        if sw.get("relay_on"):
            rel["on"] = True
        for k in ("test_registered", "registered", "removed", "identity_gone", "code_new_by"):
            rel.pop(k, None)
        self._rescue_guard = sw["code"]   # E2E 10.12.: the registration right after joins with the typed key (as sign-in)
        _store(self.settings, sw["code"])   # the old account key goes – this one replaces it (legal 10.12.)
        self.settings.update(sync_backup=True, sync_rescue_ok=True, sync_asked=self.settings.get("sync_asked")
                             or time.time())
        self.settings_changed()
        e = self.sync_engine
        e.switch_off()
        e.switch_into(res["kind"])
        for k in ("switch", "switch_only"):
            st.pop(k, None)
        st["switched"] = True
        self.sync_setup()
        self.sync_now(manual=True)
        self._sync_changed()

    def account_store_code(self, code):
        """Typed once after the update (§ 4): it must open THIS account's envelope."""
        if not self._acct_start("store"):
            return
        s = self.settings

        def work():
            from net import pairing, vault
            seed = vault.rescue_fetch(s, code)
            if seed != (s.get("relay") or {}).get("seed"):
                raise pairing.PairError("another account")
            norm = pairing.norm_rescue(code)
            own = not (len(norm) == pairing.RESCUE_LEN + 1 and all(ch in pairing.ALPHABET for ch in norm))
            if own:   # own codes stop (Oliver 08.12.): a generated one at once (stored inside)
                _make_and_put(s)
            else:
                _store(s, norm, t=(s.get("relay") or {}).get("guard_t"))
            return {"own": own}
        self._sync_bg("acct_store", work)

    def _guard_changed(self, err):
        by = str((err.guard or {}).get("by") or "")
        rel = self.settings.setdefault("relay", {})
        if by:
            rel["code_new_by"] = by
        self.settings_changed()

    def own_code_seen(self):
        if self.sync_status.pop("own_code_dropped", None):
            self._sync_changed()

    # ---------- remove a device / delete the account ----------
    def device_remove(self, dev):
        """Without a code (S2). A valid stored code goes along to the new address (rekey.after_change)."""
        self.sync_remove(dev, guard=self._code_valid(), no_code_ok=True)

    def account_delete(self):
        """Online backup + envelope, without a code (S3); this device keeps its data, the account is off."""
        if getattr(self, "sync_engine", None) is None or not self._acct_start("delete"):
            return
        s = self.settings
        from net import vault
        self._sync_bg("acct_delete", _tracked(lambda: vault.clear(s, None)))

    # ---------- answers on the lock screen ----------
    def removed_answer(self, yes):
        from net import codestore
        codestore.drop()
        if yes:   # „Ja, stimmt“: this device starts from scratch (a copy is set aside first)
            self._empty_device(mark={"removed": True})
            (self.settings.get("relay") or {}).pop("removed", None)
            self.settings_changed()
        else:     # „Nein, stimmt nicht“: the code page – account_signin(code) takes the account back
            self.sync_status["signin_offer"] = True
        self._sync_changed()

    def gone_empty(self):
        """Deleted on another device (Oliver 10.12., .142 finding 3): no question any more – this device empties itself
        as soon as it learns it, like a removed device: the 30-day copy first (datastore.remove_copy), then the data
        goes and the app restarts; sync_wiped {"deleted", "by"} lets the page say so. Without the copy nothing is
        deleted (sync_status["wipe"] = "failed") – the lock page offers it again (emptied_answer(True))."""
        self._gone_tried = True
        e = getattr(self, "sync_engine", None)
        meta = getattr(e, "meta", None) or {}
        if not meta.get("deleted_off") or meta.get("deleted_seen"):
            return False
        by = self._dev_name(meta.get("deleted_by"))
        from net import codestore
        codestore.drop()
        self.settings.update(sync_backup=False, sync_rescue_ok=False)
        return bool(self._empty_device(mark={"deleted": True, "by": by}))

    def gone_later(self):
        """„Later“ under a failed copy: only the whole-window screen closes – nothing is deleted, the sync stays off."""
        self._gone_later = True
        self._sync_changed()

    def gone_seen(self):
        """„OK“ under „Your account was deleted on …“ after emptying: the note goes (the copy stays its 30 days)."""
        self.settings.pop("sync_wiped", None)
        self.settings_changed()
        self._sync_changed()

    def emptied_answer(self, empty):
        from net import codestore
        codestore.drop()
        e = getattr(self, "sync_engine", None)
        if empty:   # since .143 only the lock page's „Try again“ after a failed copy (gone_empty) – emptied, it
            self.gone_empty()   # restarts; nothing may write the sync state back
            self._sync_changed()
            return
        if e is not None:
            with e.lock:
                e.meta["deleted_seen"] = True
                e._save()
        self.settings.update(sync_backup=False, sync_rescue_ok=False)
        self.settings_changed()
        self._sync_changed()

    # ---------- answers ----------
    def _acct_done(self, step, res, err):
        from net import pairing
        from net.vault import VaultError
        st = self.sync_status
        if step == "acct_rotate":
            return self._key_rotate_done(res, err)
        if step in ("acct_switch_check", "acct_switch"):
            return self._switch_done(step, res, err)
        if step == "acct_share":   # D: in the background; a failure is tried again after the next sync run
            self._key_sharing = False
            if err is not None:
                self._key_share_tried = None   # tried again after the next sync run
                log.info("Account: sharing the key – %s", _kind(err))
            elif res:
                self.sync_now()   # the entry goes up now
            return
        if step in ("acct_renew", "acct_resume"):   # in the background, no button: only the state changes
            if isinstance(err, GuardChanged):
                self._guard_changed(err)
            elif err is not None:
                log.info("Account: %s – %s", step, _kind(err))
            self._sync_changed()
            return
        key = {"acct_create": "create", "acct_new_code": "new_code", "acct_signin": "signin", "acct_store": "store",
               "acct_delete": "delete"}[step]
        if isinstance(err, GuardChanged):   # lead 08.12.: nothing but „it's on X – type it here or make a new one“
            st.pop(key, None)
            self._guard_changed(err)
            self._sync_changed()
            return
        if err is not None:
            self._rescue_typed = None
            wrong = step in ("acct_signin", "acct_store") and (
                isinstance(err, pairing.PairError) or (isinstance(err, VaultError) and err.status == 404))
            st[key] = "wrong" if wrong else "error"
            st["text"] = "" if wrong else _problem(err)
            st["why"] = "" if wrong else _why(err)
            if _code_wait(err):   # D 4: a new key by hand at most once an hour – „again from hh:mm“ (the box's time wins)
                _key_wait(self.settings, _code_wait(err))
                st["code_wait_until"] = _code_wait(err)
                st["text"] = ""   # lead 09.12.: not „Enough syncing for today“ in the sync line – it's the key's hour
                self.settings_changed()
            if st["why"] == "unclear":
                self._acct_upkeep_done = False   # D 1a: ask the box again at the next chance   # lead/legal 09.12.: the real reason, not always „No connection“
            log.info("Account: %s – %s %s", key, _kind(err), sorted((getattr(err, "data", None) or {}).keys()))
            self._sync_changed()
            return
        st[key] = "ok"
        if step == "acct_delete":   # deleted on the server: off here; this device keeps its data
            from net import codestore
            codestore.drop()
            self.sync_engine.deleted_here()   # a new account right after: a snap first, never its own mark (lead 10.12.)
            self.sync_setup()
            self.settings.update(sync_backup=False, sync_rescue_ok=False)
            self.settings_changed()
            self._sync_changed()
            return
        if step == "acct_signin":
            seed, code = res
            self._rescue_guard = self._rescue_typed
            self._rescue_typed = None
            rel = self.settings.setdefault("relay", {})
            rel["seed"] = seed
            for k in ("test_registered", "registered", "removed", "identity_gone"):
                rel.pop(k, None)
            _store(self.settings, code)
        if step == "acct_store" and (res or {}).get("own"):
            st["own_code_dropped"] = True
        self.settings.update(sync_backup=True, sync_rescue_ok=True, sync_asked=self.settings.get("sync_asked")
                             or time.time())
        self.settings_changed()
        e = getattr(self, "sync_engine", None)
        if e is not None:
            if not e.on():
                e.switch_on()
            self.sync_setup()
            self.sync_now(manual=True)
        self._sync_changed()


def _resume(settings, rec):
    """The envelope of a code set on the server but not up yet (the app ended in between)."""
    from net import codestore, guard, pairing
    _enrolled_first(settings)
    keys = pairing.code_keys(rec["code"], guard.setup_salt(settings))
    try:
        _put(settings, rec["code"], keys, rec.get("t") or None)
    except Exception as e:  # noqa: BLE001
        if _changed(e):
            codestore.drop()
            raise GuardChanged((e.data or {}).get("guard")) from None
        raise
    codestore.save(rec["code"], dict(rec, pending=False))


def _problem(err):
    from net.devices_ctl import problem_text
    return problem_text(err)


def _tracked(fn):
    """An account step that changes the server: remembers on its error whether a change took effect or may have
    (vault.step_maybe) – legal 09.12.: „Nothing changed“ only when sure."""
    from net import vault

    def run():
        vault.step_start()
        try:
            return fn()
        except Exception as e:  # noqa: BLE001
            e.bc_maybe_done = vault.step_maybe()
            raise
    return run


def _why(err):
    """An account step's error -> device | offline | other (the box said no, or nothing was sent: nothing changed)
    | unclear (it may have been carried out). lead 09.12.: Oliver saw „No connection“ for a 403 dev_required;
    legal 09.12.: „Nothing changed“ only when sure."""
    if getattr(err, "bc_maybe_done", False):
        return "unclear"
    status = getattr(err, "status", None)
    data = getattr(err, "data", None) or {}
    if data.get("dev_required") or data.get("pending"):
        return "device"
    if status == 0 or isinstance(err, OSError):   # not sent, or only a read failed: nothing changed
        return "offline"
    return "other"


def _kind(err):
    return f"{err.__class__.__name__} {getattr(err, 'status', '')}"

