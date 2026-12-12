"""Polite networking: every request to a third-party service goes through here – with a per-service gap, an honest
User-Agent and a pause when a service reports "too many requests" (HTTP 429).

Where published rules exist, they apply; where not, we deliberately stay slow – better the user waits a
few seconds than a free service blocks the app. Please register new services here.

Read on 2026-10-20 (re-read when the services change):
- Scryfall (scryfall.com/docs/api): User-Agent with app name + version AND Accept header mandatory. Limits:
  /cards/search, /cards/named, /cards/random, /cards/collection 2/s (500 ms), /cards/manifest 10/min, otherwise 10/s;
  *.scryfall.io unlimited. 429 = 30 s block, ignoring it = ban. Large amounts via bulk data, cache the data.
  Data: not behind payment/account/subscription, do not merely redistribute or mirror ("repackage, republish, proxy"),
  the app must add value, no Scryfall logo / no implied endorsement. Images: do not cover or crop copyright and artist,
  do not distort, do not blur/sharpen/desaturate/recolor, no own watermarks;
  for image crops (art_crop) credit artist + copyright elsewhere in the same view.
- Moxfield: no public API, access only on request (support@moxfield.com) → link import OFF.
- Archidekt (archidekt.com/terms): forbids "automated searches, requests, or queries" → link import OFF.
- Commander Spellbook (backend API rules, read by legal 16.11.2026: "a few HTTP calls per user interaction", about
  80 requests/minute, respect 429, name the service in the User-Agent, credit + link): only from Near Orbit on and
  with its switch (orbit.spellbook_on); a deck's list goes once per series of changes (1.5 s pause, deckcore), a 429
  makes the app wait (COOL_429) instead of asking again; UA names Bent°Corner + version; linked in the sources.
- EDHREC (edhrec.com/terms, read 2026-10-26): forbids "automated searches, requests, or queries" – same clause as
  Archidekt → OFF (cards/edhrec.py ALLOWED); only data already in the cache is used. Permission asked (backlog).
- EDHTop16: "robust API", no rules published (questions via their Discord) → 2 s.
- MTGJSON: MIT license, attribution (Zach Halpern) + ship the license text.
- TCGdex: free and open source, running it costs them money → take it easy. TCGCSV: sample code uses a 0.25 s gap.
- Frankfurter: no quotas, abuse gets throttled, local caching explicitly welcome.
- Cardmarket: price files are public daily files – at most once a day per game.
- YGOPRODeck (ygoprodeck.com/api-guide, read 2026-10-23): at most 20 requests/s (otherwise blocked for 1 h), store
  data locally, fetch images only ONCE and host them yourself (do not hotlink continuously) – that is why only
  tools/build_yugioh_db.py downloads there; the app gets Yu-Gi-Oh images from our server.
- New games (read 2026-10-25, see docs/new-games/):
  LorcanaJSON (lorcanajson.org): static files, no limits published – check the small metadata.json first and only
  re-download when it changed, prefer the zipped files ("to save bandwidth"); no license for the data. robots.txt
  has "Disallow: /files/" (against crawlers): we never crawl, only fetch the documented download files by name.
  Lorcast (lorcast.com/docs/api): 50–100 ms between requests, otherwise 429 / ban; cache at least 24 h; English only.
  Lorcana images (api.lorcana.ravensburger.com): official host, no rules published – images once, then cached;
  since 2026-10-26 via our mirror (MIRROR), so Ravensburger sees each image only once.
  RiftHunt (api.rifthunt.com): bulk at most once a day, < 10 requests/s, attribution wanted, no affiliate links.
  Riftcodex (api.riftcodex.com): free, at most 100 requests/min. Riot CDN (cmsassets.rgpub.io): card images.
  Riot API (developer.riotgames.com/policies/riftbound): own registered key, which must NOT be in the app ("may not
  be included in your code, especially if you plan on distributing a binary") → only our tools/server call it;
  only assets from the Riot API, no middle-man, no metagame data.
- After a 429 some services block for longer (TCGCSV 10 min, YGOPRODeck 1 h): COOL_429. Big daily files are only
  fetched when they changed: first the small "changed?" file (Scryfall bulk updated_at, MTGJSON Meta.json, TCGCSV
  last-updated.txt, YGOPRODeck checkDBVer, LorcanaJSON metadata.json), otherwise a conditional request (ETag /
  If-Modified-Since, cond_headers + remember) – 304 = nothing downloaded.
  User (2026-10-25): never strain the big publishers – the new hosts get generous gaps (rather slow than fast), one
  request at a time, everything cached; a server error (5xx) pauses that service for at least 30 s, like a 429.
"""
import contextlib
import logging
import os
import threading
import time
from urllib.parse import urlparse, urlunparse

import requests

import version
from games import extra
from system import contacts

log = logging.getLogger("booster")

# honest and reachable: the project page and the contact address (the GitHub repo is private – a 404 for the services)
UA = f"BentCorner/{version.VERSION} (free fan project; {contacts.SITE}/; {contacts.MAIL})"
# Our own tests don't count in the download statistics (Oliver 03.11.2026): with BC_CHECK=1 or in an isolated test run
# (BC_STARTER_* test folders, system/datahome.ISOLATED) every request to our own server carries "X-BC-Check: 1".
# Normal installations never set either, so they never send it.
CHECK_HEADER = ("X-BC-Check", "1")


def test_run():
    from system import datahome
    return os.environ.get("BC_CHECK", "").strip() == "1" or datahome.ISOLATED

# Minimum gap between two requests to the same service (seconds)
# our own server: its names come from system/contacts.py only (forks set their own there)
_OWN_NAMES = (urlparse(contacts.SERVER).hostname, urlparse(contacts.SERVER_OLD).hostname)
POLICY = {
    "api.scryfall.com": 0.12,                # Scryfall: 50–100 ms – we take a bit more
    "cards.scryfall.io": 0.0,                # images: unlimited according to Scryfall
    "svgs.scryfall.io": 0.0,
    "data.scryfall.io": 0.0,                 # bulk data (one file)
    "json.edhrec.com": 2.0,                  # terms forbid automated requests: off (cards/edhrec.py ALLOWED)
    "backend.commanderspellbook.com": 1.0,   # ~80/min allowed – one call a second is far below
    "edhtop16.com": 2.0,
    "api2.moxfield.com": 2.0,                # only on an explicit import
    "archidekt.com": 1.0,
    "mtgjson.com": 1.0,
    "api.tcgdex.net": 0.35,                  # Pokémon: free, but "expensive to run" – take it easy
    "assets.tcgdex.net": 0.1,
    "images.pokemontcg.io": 1.0,             # Pokémon EN images missing at TCGdex: only tools/fill_pokemon_ptcgio.py, once
    "raw.githubusercontent.com": 1.0,        # pokemontcg.io set and card lists (GitHub), only that tool
    "downloads.s3.cardmarket.com": 0.5,      # Cardmarket daily files (one per game and day, in chunks)
    "tcgcsv.com": 0.3,                       # TCGCSV: sample code uses a 0.25 s gap
    "db.ygoprodeck.com": 0.3,                # YGOPRODeck: max. 20/s allowed – we stay far below
    "images.ygoprodeck.com": 0.1,            # images only once (tool), afterwards from our server
    "lorcanajson.org": 2.0,                  # Lorcana data: static files, no rules – metadata.json first
    "api.lorcast.com": 0.5,                  # Lorcana: 50–100 ms required – we take far more
    "cards.lorcast.io": 0.25,
    "api.lorcana.ravensburger.com": 0.25,    # official Lorcana images: CDN (max-age 1 week), each image once, one at a time
    "rifthunt.com": 0.5,                     # Riftbound: < 10/s, bulk at most once a day
    "api.rifthunt.com": 0.5,                 # RiftHunt API host (the bulk files live here)
    "api.riftcodex.com": 1.0,                # Riftbound: at most 100/min
    "cmsassets.rgpub.io": 0.25,              # Riot CDN (Riftbound card images)
    "americas.api.riotgames.com": 1.5,       # Riot API: only tools/server (the key never goes into the app)
    "europe.api.riotgames.com": 1.5,
    "api.frankfurter.dev": 1.0,              # exchange rates: once a day is enough
    "api.frankfurter.app": 1.0,
    **{h: 0.2 for h in _OWN_NAMES},          # our own mailbox (relay.py), also under its former name (fallback,
                                             # see OLD_HOSTS) – the server sets the limits
    **extra("NET_POLICY", {}),               # private games (games/extras.py) bring their own rules
}
# stricter limits for individual paths (service, path prefix) -> gap
PATHS = {
    ("api.scryfall.com", "/cards/search"): 0.55,
    ("api.scryfall.com", "/cards/named"): 0.55,
    ("api.scryfall.com", "/cards/random"): 0.55,
    ("api.scryfall.com", "/cards/collection"): 0.55,
    ("api.scryfall.com", "/cards/manifest"): 6.5,
    **{(h, p): g for h in _OWN_NAMES for p, g in (
        ("/dl/packs/", 0.02),      # our own card images (Yu-Gi-Oh) – our server
        ("/dl/tcgdex/", 0.05),     # Pokémon images via our mirror (≤ 20/s per IP)
        ("/dl/lorcana/", 0.05))},  # Lorcana images via our mirror
    **extra("NET_PATHS", {}),
}
# Card images of Pokémon and Disney Lorcana come via our mirror (the server fetches each image once from the source
# and keeps it for a year; towards the publishers' hosts one request at a time, ≥ 0.25 s Ravensburger) – the source
# sees each image only once instead of once per user (user decision 2026-10-26). If the mirror fails for one image:
# directly from the source (slowly, see FALLBACK_GAP), never in bulk.
MIRROR = {"assets.tcgdex.net": contacts.SERVER + "/dl/tcgdex",
          "api.lorcana.ravensburger.com": contacts.SERVER + "/dl/lorcana",
          **extra("NET_MIRROR", {})}
# only these paths go through the mirror (a source host that also serves pages our tools read: those never)
MIRROR_PATH = {"api.lorcana.ravensburger.com": "/images/", **extra("NET_MIRROR_PATH", {})}
DEFAULT = 0.5
SERVER_HOST = urlparse(contacts.SERVER).hostname
# Former names of our own server (SERVER_OLD until 0.9.1). URLs with them (built into older data,
# e.g. Yu-Gi-Oh! images in the data pack) are asked under SERVER_HOST first; the old name is only the fallback when
# SERVER_HOST does not answer or reports trouble (FAILOVER) – a 404 or 410 (emergency switch) counts as an answer.
OLD_HOSTS = {urlparse(contacts.SERVER_OLD).hostname}
FAILOVER = (502, 503, 504)
FAILOVER_CONNECT = 5.0   # s: connect timeout of the first try at the new name
FAILOVER_REST = 300.0    # s: after a connection failure of the new name, use the old one directly
_new_down_until = [0.0]
OWN = {SERVER_HOST} | OLD_HOSTS   # our own server: its errors lead to the fallback, not to a pause
# minimum pause after a 429 per service (their own block time) – a Retry-After header takes precedence
COOL_429 = {"tcgcsv.com": 600.0, "db.ygoprodeck.com": 3600.0, "images.ygoprodeck.com": 3600.0,
            "backend.commanderspellbook.com": 120.0, "edhtop16.com": 120.0}   # wait, don't ask again (legal 16.11.)
# Mirror says 404 (it only knows some paths – older servers no capitals, i.e. no Japanese "ja/SV/SV10/…"): then
# directly from the source, but slowly, never for bulk downloads (mirror_only) and never twice for a missing image
FALLBACK_GAP = 1.0
# strictly one request at a time (user rule 2026-10-25 for big publishers' sites): the next one starts only after the
# previous one has finished, plus the gap – several image threads then simply wait their turn
SERIAL = {"api.lorcana.ravensburger.com", "cmsassets.rgpub.io", "images.ygoprodeck.com", "assets.tcgdex.net",
          "cards.lorcast.io", "lorcanajson.org", *extra("NET_SERIAL", ())}   # Scryfall's image host is explicitly unlimited
_serial = {h: threading.Lock() for h in SERIAL}
_local = threading.local()
# The ONE memory for missing images (imgcache.is_missing/mark_missing use it too): URL or image path -> time it was
# found missing. Asked again after an hour at the earliest (new sets fill up) – every repaint would ask otherwise.
_missing_at = {}
MISSING_TTL = 3600.0
# A real 404 from the source lasts longer and survives a restart: images the source doesn't have (Japanese prints,
# new promos) were asked again after every start and every hour while scrolling (tester log 0.9.2: hundreds). Asked
# again only after LASTING_DAYS – the source may still add them.
LASTING_DAYS = 3
LASTING_MAX = 20000          # entries kept at most (the oldest drop out)
_lasting = None              # URL -> time.time() of the 404, loaded on first use
_lasting_save = [None]       # pending threading.Timer
_lasting_lock = threading.Lock()


def _lasting_file():
    from system import datahome
    return datahome.HOME / "data" / "cache" / "missing-images.json"


def _lasting_map():
    global _lasting
    if _lasting is None:
        import json
        gone = {}
        try:
            raw = json.loads(_lasting_file().read_text("utf-8"))
            cut = time.time() - LASTING_DAYS * 86400
            gone = {u: float(t) for u, t in raw.items() if isinstance(t, (int, float)) and t > cut}
        except (OSError, ValueError, AttributeError):
            pass
        _lasting = gone
    return _lasting


def _save_lasting():
    import json
    with _lasting_lock:
        _lasting_save[0] = None
        data = dict(_lasting_map())
    try:
        f = _lasting_file()
        f.parent.mkdir(parents=True, exist_ok=True)
        tmp = f.with_suffix(".tmp")
        tmp.write_text(json.dumps(data, separators=(",", ":")), "utf-8")
        tmp.replace(f)
    except OSError:
        pass


def is_missing(key):
    """Was this image (URL or path) found missing – within the last hour, or (a real 404) within LASTING_DAYS? Then
    don't ask again."""
    t = _missing_at.get(key)
    if t is not None and time.monotonic() - t < MISSING_TTL:
        return True
    with _lasting_lock:
        g = _lasting_map().get(key)
    return g is not None and time.time() - g < LASTING_DAYS * 86400


def mark_missing(key):
    _missing_at[key] = time.monotonic()


def mark_lasting(url):
    """The source answered 404: remember it for LASTING_DAYS, also over restarts (saved a few seconds later, in one go)."""
    mark_missing(url)
    with _lasting_lock:
        gone = _lasting_map()
        gone[url] = time.time()
        while len(gone) > LASTING_MAX:
            gone.pop(next(iter(gone)))
        if _lasting_save[0] is None:
            _lasting_save[0] = threading.Timer(5.0, _save_lasting)
            _lasting_save[0].daemon = True
            _lasting_save[0].start()


def note_missing(url, r):
    """After an image request: remember a 404 – and a 410 (our mirror: the game or its images are switched off; legal
    16.11.2026: remembered, no fallback to the source, not asked again for LASTING_DAYS)."""
    if getattr(r, "status_code", None) in (404, 410):
        mark_lasting(url)


_log = None   # test switch (log_start): every request as {host, path, method, start, end, status}


def log_start():
    """Request log for tests: from now on every request is noted (log_stop returns them)."""
    global _log
    _log = []


def log_stop():
    """End the request log. -> [{"host", "path", "method", "start", "end", "status", "thread"}]"""
    global _log
    out, _log = _log or [], None
    return out


# Test switch for the first-start copy (lead 04.11.2026): BC_LOCAL_DL=<folder> answers every request from files in that
# folder instead of the network – only in an isolated test run (BC_STARTER_* set, system/datahome.ISOLATED), ignored
# otherwise. Everything above stays as it is (mirror, fallback, signature checks of the callers); only the transport is
# local. Missing file = not reachable. Layout: <folder>/<host>/<path>, see local_name. tools/local_dl.py fills it.
LOCAL_RATE = 12 << 20   # bytes/s (~100 Mbit/s, a usual connection): the setup's progress shows like at a user's
_local_root = [None, False]   # (folder or None, decided)


def local_dl():
    """The folder of the test switch, or None (normal installations, or not an isolated test run)."""
    if not _local_root[1]:
        from system import datahome
        v = os.environ.get("BC_LOCAL_DL", "").strip()
        _local_root[0] = os.path.abspath(v) if v and datahome.ISOLATED else None
        _local_root[1] = True
        if _local_root[0]:
            log.info("Test run: downloads from the local copy (BC_LOCAL_DL)")   # never the path
    return _local_root[0]


def local_name(method, url, body=None):
    """Relative file of a request in the local copy: <host>/<path>, a query or a POST body as a hash suffix."""
    import hashlib
    u = urlparse(url)
    parts = [p for p in (u.path or "/").split("/") if p not in ("", ".", "..")] or ["_index"]
    extra = (u.query or "") + ("\0" + (body.decode("utf-8", "replace") if isinstance(body, bytes) else str(body))
                               if method == "POST" else "")
    if extra:
        parts[-1] += "__" + hashlib.sha1(extra.encode("utf-8")).hexdigest()[:12]
    return os.path.join((u.hostname or "").lower(), *parts)


class _Paced:
    """File reader at LOCAL_RATE (the setup's progress bar and time left work as with a real download)."""

    def __init__(self, f, n):
        self.f, self.left, self.t0, self.done = f, n, time.monotonic(), 0

    def read(self, size=-1, **_kw):
        if self.f.closed:
            return b""
        size = self.left if size is None or size < 0 else min(size, self.left)
        b = self.f.read(size)
        self.left -= len(b)
        self.done += len(b)
        if self.left <= 0 or not b:   # read to the end: close now (requests skips raw.close() once consumed)
            self.f.close()
        ahead = self.done / LOCAL_RATE - (time.monotonic() - self.t0)
        if ahead > 0:
            time.sleep(ahead)
        return b

    def close(self):
        self.f.close()


def _local_response(root, method, url, headers=None, data=None, json=None, stream=False, **_kw):
    import json as _json
    import mimetypes
    body = _json.dumps(json) if json is not None else data
    path = os.path.join(root, local_name(method, url, body))
    if not os.path.isfile(path):
        raise requests.ConnectionError("offline test: not in the local copy")
    size = os.path.getsize(path)
    start = 0
    rng = next((v for k, v in (headers or {}).items() if k.lower() == "range"), "")
    r = requests.Response()
    r.url, r.status_code, r.encoding = url, 200, None
    if rng.startswith("bytes="):
        a, _, b = rng[6:].partition("-")
        start = int(a or 0)
        if start >= size:
            r.status_code = 416
            r.headers["Content-Range"] = f"bytes */{size}"
            r._content = b""
            return r
        end = min(int(b), size - 1) if b else size - 1
        r.status_code = 206
        r.headers["Content-Range"] = f"bytes {start}-{end}/{size}"
        size = end + 1
    f = open(path, "rb")
    f.seek(start)
    r.headers["Content-Length"] = str(size - start)
    r.headers["Content-Type"] = mimetypes.guess_type(path)[0] or "application/octet-stream"
    r.raw = _Paced(f, size - start)
    if method == "HEAD":
        r.raw.close()
        r._content = b""
    elif not stream:
        r._content = r.raw.read()
        r.raw.close()
    return r


def _request(method, url, host, **kw):
    """requests.request – noted in the test log if it is on."""
    root = local_dl()
    send = (lambda m, u, **k: _local_response(root, m, u, **k)) if root else requests.request
    if _log is None:
        return send(method, url, **kw)
    t0 = time.monotonic()
    status = None
    try:
        r = send(method, url, **kw)
        status = r.status_code
        return r
    finally:
        _log.append({"host": host, "path": urlparse(url).path or "/", "method": method, "start": t0,
                     "end": time.monotonic(), "status": status, "thread": threading.get_ident()})
_lock = threading.Lock()
_next = {}       # service -> earliest time for the next request
_cool = {}       # service -> blocked until (after 429)


def _host(url):
    return (urlparse(url).hostname or "").lower()


BLOCKED = set()   # hosts the program must not contact at all (images of a game unlocked only locally)


def block_hosts(hosts):
    BLOCKED.update(h.lower() for h in hosts)


def unblock_hosts(hosts):
    """Emergency switch (games/offswitch.py) turned a game back on: its sources may be asked again."""
    BLOCKED.difference_update(h.lower() for h in hosts)


BLOCKED_OWN = set()   # paths on our own server not to be asked at all (the image mirror of a withdrawn game)


def block_own_paths(paths):
    BLOCKED_OWN.update(paths)


def unblock_own_paths(paths):
    """Emergency switch turned a game (or its images) back on: its paths on our server may be asked again."""
    BLOCKED_OWN.difference_update(paths)


def _blocked(url, host):
    if host in BLOCKED:
        return True
    if host in OWN and BLOCKED_OWN:
        path = urlparse(url).path or "/"
        return any(path.startswith(p) for p in BLOCKED_OWN)
    return False


def _gap(url, host):
    path = urlparse(url).path or "/"
    for (h, p), g in PATHS.items():
        if h == host and path.startswith(p):
            return g
    return POLICY.get(host, DEFAULT)


def _wait(host, gap):
    with _lock:
        now = time.monotonic()
        start = max(now, _next.get(host, 0.0), _cool.get(host, 0.0))
        _next[host] = start + gap
    if start > now:
        time.sleep(start - now)


@contextlib.contextmanager
def mirror_only():
    """Bulk downloads (e.g. whole sets in advance): only via the mirror, no direct fallback to the source."""
    old = getattr(_local, "mirror_only", False)
    _local.mirror_only = True
    try:
        yield
    finally:
        _local.mirror_only = old


def _not_found(url):
    r = requests.Response()
    r.status_code, r.url = 404, url
    return r


def retry_after(value):
    """Retry-After header -> seconds: a number ("120") or an HTTP date ("Wed, 21 Oct 2026 07:28:00 GMT"). 0 = none."""
    if not value:
        return 0.0
    try:
        return max(0.0, float(value))
    except ValueError:
        pass
    try:
        from email.utils import parsedate_to_datetime
        return max(0.0, parsedate_to_datetime(value).timestamp() - time.time())
    except (TypeError, ValueError, IndexError, OverflowError):
        return 0.0


def cooling(url):
    """Seconds a service is still paused (after "too many requests") – 0 = free."""
    return max(0.0, _cool.get(_host(url), 0.0) - time.monotonic())


def _with_host(url, host):
    return urlunparse(urlparse(url)._replace(netloc=host))


class BlockedHere(requests.RequestException):
    """Stopped on this device before anything was sent."""


def not_sent(e):
    """True only when a request surely never reached a server (legal 09.12.: only then may the app say „Nothing
    changed“): blocked here, name not found, connection refused, connect timeout. A read timeout or a dropped
    answer may have been carried out -> False."""
    if getattr(e, "bc_maybe_sent", False):
        return False
    if isinstance(e, (BlockedHere, requests.ConnectTimeout)):
        return True
    if isinstance(e, requests.ConnectionError):
        import urllib3.exceptions as ue
        x = e.args[0] if e.args else None
        return isinstance(getattr(x, "reason", x), ue.NewConnectionError)
    return False


def _send(method, url, headers=None, **kw):
    """Our own server: under its current name first, the former name only as a fallback (OLD_HOSTS). The first try
    connects with a short timeout (FAILOVER_CONNECT) – a hanging new name must not cost 30 s per request; after a
    connection failure the old name is used directly for FAILOVER_REST seconds (then the new one is tried again)."""
    host = _host(url)
    if host not in OLD_HOSTS and host != SERVER_HOST:
        return _send_one(method, url, headers=headers, **kw)
    new, old = _with_host(url, SERVER_HOST), (url if host in OLD_HOSTS else _with_host(url, next(iter(OLD_HOSTS))))
    if time.monotonic() < _new_down_until[0]:   # new name failed a moment ago: straight to the old one
        try:
            return _send_one(method, old, headers=headers, **kw)
        except requests.RequestException:
            pass   # old name down too: give the new one its chance again
    t = kw.get("timeout", 30)
    first = dict(kw, timeout=t if isinstance(t, tuple) else (min(FAILOVER_CONNECT, t), t))   # read timeout unchanged
    sent = True   # the first try reached the server (an answer, or it may have): told on with the second try's error
    try:
        r = _send_one(method, new, headers=headers, **first)
        _new_down_until[0] = 0.0
        if r.status_code not in FAILOVER:
            return r
        getattr(r, "close", lambda: None)()
    except requests.RequestException as e:
        if isinstance(e, (requests.ConnectionError, requests.ConnectTimeout)):
            _new_down_until[0] = time.monotonic() + FAILOVER_REST
        sent = not not_sent(e)
        log.info("%s not reachable (%s) – trying %s", SERVER_HOST, e.__class__.__name__, _host(old))
    try:
        return _send_one(method, old, headers=headers, **kw)
    except requests.RequestException as e:
        if sent:
            e.bc_maybe_sent = True
        raise


def _send_one(method, url, headers=None, **kw):
    kw.setdefault("timeout", 30)   # never without: a hanging request would hold a SERIAL host's lock forever
    host = _host(url)
    if _blocked(url, host):
        raise BlockedHere(f"{host}: blocked (game unlocked only locally, switched off or withdrawn)")
    mirror = MIRROR.get(host) if method == "GET" else None
    if mirror and not (urlparse(url).path or "/").startswith(MIRROR_PATH.get(host, "/")):
        mirror = None
    fallback = False
    if mirror:
        if is_missing(url):   # missing at the source too (after the mirror's 404): not asked again for an hour
            return _not_found(url)
        only = getattr(_local, "mirror_only", False)   # bulk loading (whole sets): never at the source itself
        try:
            r = _send(method, mirror + urlparse(url).path, headers=headers, **kw)
            # 429 too (too fast): then the app waits – do not fall back to TCGdex. 404: see FALLBACK_GAP
            if only or (r.status_code < 500 and r.status_code != 404):
                return r
            fallback = r.status_code == 404
        except requests.RequestException:
            if only:
                raise   # mirror down during bulk loading: stop, rather than whole sets from TCGdex directly
            # otherwise (one image the user looks at): directly from the source
    h = {"User-Agent": UA}
    h.update(headers or {})
    h["User-Agent"] = UA  # always honest, with version number
    if host in OWN and test_run():
        h[CHECK_HEADER[0]] = CHECK_HEADER[1]
    if not any(k.lower() == "accept" for k in h):
        h["Accept"] = "application/json;q=0.9,*/*;q=0.8"   # Scryfall requires an Accept header
    gap = max(_gap(url, host), FALLBACK_GAP) if fallback else _gap(url, host)
    serial = _serial.get(host)
    if serial is not None:
        with serial:
            _wait(host, gap)
            r = _request(method, url, host, headers=h, **kw)
            with _lock:
                _next[host] = max(_next.get(host, 0.0), time.monotonic() + gap)   # gap counts from the end
    else:
        _wait(host, gap)
        r = _request(method, url, host, headers=h, **kw)
    if fallback and r.status_code == 404:
        mark_lasting(url)
    if r.status_code == 429:  # too many requests: stay quiet as long as the service says (at least one minute)
        pause = retry_after(r.headers.get("Retry-After"))
        pause = pause if pause > 0 else COOL_429.get(host, 60.0)
        if host in OWN:   # our own server (image limit): wait briefly, do not block the mailbox
            pause = 2.0
        with _lock:
            _cool[host] = time.monotonic() + pause
    elif r.status_code in (500, 502, 503, 504) and host not in OWN:   # service in trouble: leave it alone for a while
        try:
            pause = max(30.0, float(r.headers.get("Retry-After") or 0))
        except ValueError:
            pause = 30.0
        with _lock:
            _cool[host] = time.monotonic() + pause
    return r


def cond_headers(path):
    """Headers for a conditional request: the ETag / Last-Modified remembered for the local copy `path` (remember).
    No copy or nothing remembered: {} (= normal download)."""
    import json
    import pathlib
    path = pathlib.Path(path)
    try:
        if not path.exists():
            return {}
        m = json.loads(path.with_name(path.name + ".http").read_text("utf-8"))
    except (OSError, ValueError):
        return {}
    h = {}
    if m.get("etag"):
        h["If-None-Match"] = m["etag"]
    if m.get("modified"):
        h["If-Modified-Since"] = m["modified"]
    return h


def remember(path, r):
    """After a successful download into `path`: keep its ETag / Last-Modified next to it (<path>.http)."""
    import json
    import pathlib
    path = pathlib.Path(path)
    h = getattr(r, "headers", None) or {}
    m = {"etag": h.get("ETag"), "modified": h.get("Last-Modified")}
    try:
        if m["etag"] or m["modified"]:
            path.with_name(path.name + ".http").write_text(json.dumps(m), "utf-8")
    except OSError:
        pass


def get(url, **kw):
    return _send("GET", url, **kw)


def head(url, **kw):
    """HEAD (e.g. "does this image exist?") – same rules; never through the mirror (only GET is mirrored)."""
    return _send("HEAD", url, **kw)


def post(url, **kw):
    return _send("POST", url, **kw)


def get_large(url, chunk=1_500_000, tries=4, headers=None, progress=None):
    """Download a large file in chunks (Range requests) – some connections/servers cut long downloads after a few
    seconds (e.g. Cardmarket over VPN). Each chunk is retried if it breaks off. -> bytes"""
    out, pos, total = bytearray(), 0, None
    while total is None or pos < total:
        for attempt in range(tries):
            try:
                h = dict(headers or {}, Range=f"bytes={pos}-{pos + chunk - 1}")
                r = _send("GET", url, headers=h, timeout=60)
                if r.status_code == 200:   # server cannot do chunks: then take it all at once
                    return r.content
                r.raise_for_status()
                rng = r.headers.get("Content-Range", "")
                if total is None and "/" in rng:
                    total = int(rng.rsplit("/", 1)[1])
                out += r.content
                pos += len(r.content)
                if not r.content:
                    total = pos
                break
            except requests.RequestException:
                if attempt == tries - 1:
                    raise
                time.sleep(2 * (attempt + 1))
        if progress is not None and total:
            progress(pos, total)
    return bytes(out)


def _block_withdrawn():   # when this module was imported before games/: games' own call at import had to wait
    import games
    games.block_withdrawn()


_block_withdrawn()
