"""Share decks with friends (lead/legal 04.12.2026, docs/entscheidungen/deck-teilen.md; format:
labs/_library/deckteilen/FORMAT.md – the same on PC and web).

One post per game on the mailbox: slot "decks" with every deck shared in that game – never one slot per deck (at most
20 slots per address, lists and binders count too). Content: id, name, format, commanders, cards as
[set, number, count, board] – nothing else (no prices, notes, description, tags, cover, tokens, dates, play statistics).

The friend's copy lives only on their device, in its own file per friend (my-data/friend-decks/<code>.json) – never in
the sync/online backup (there only the key travels, "friendboards"). It goes when sharing ends: board_gone "decks",
friend removed/blocked, leaving Full Orbit.
"""
import hashlib
import json
import re
import time

SLOT = "decks"
VERSION = 1
NAME_MAX = 60
BOARDS = ("main", "side", "maybe")


# ---------- Owner: what goes out ----------
def is_shared(deck):
    return deck.get("shared") is True


def shared(deck_list):
    return [d for d in deck_list if is_shared(d)]


def payload(deck_list, rows):
    """The post for one game. rows: {scryfall id: card row} (set_code, number) – cards not in the database are left
    out (they could not be found on the friend's side either)."""
    out = []
    for d in shared(deck_list):
        def pr(sid):
            r = rows.get(sid)
            return [str(r["set_code"]).lower(), str(r["number"])] if r else None
        cards = []
        for c in d.get("cards") or []:
            p = pr(c.get("sid"))
            if p:
                board = c.get("board") if c.get("board") in BOARDS else "main"
                cards.append([*p, max(1, int(c.get("count") or 1)), board])
        out.append({"id": str(d.get("id") or ""), "name": str(d.get("name") or "")[:NAME_MAX],
                    "format": d.get("format") or None,
                    "commanders": [p for p in (pr(s) for s in d.get("commanders") or []) if p],
                    "cards": cards})
    return {"v": VERSION, "kind": "decks", "decks": out}


def all_shared():
    """Every deck I share, all (ready) games: [(game, deck)] – read straight from each game's decks.json."""
    import games
    from collection import decks
    cur, out = games.current().key, []
    for key, _n, ready in games.GAMES:
        if not ready:
            continue
        if key == cur:
            items = decks.load()
        else:
            try:
                f = games.mine(key, "decks.json")
                items = json.loads(f.read_text("utf-8")).get("decks") or [] if f.exists() else []
            except (OSError, ValueError):
                items = []
        out += [(key, d) for d in shared(items)]
    return out


def _game_decks(key):
    import games
    from collection import decks
    if key == games.current().key:
        return decks.load()
    try:
        f = games.mine(key, "decks.json")
        return json.loads(f.read_text("utf-8")).get("decks") or [] if f.exists() else []
    except (OSError, ValueError):
        return []


def game_payload(key):
    """The post of one game (its own card database for the set/number of each card) – None when nothing is shared."""
    import games
    from cards import carddb
    dl = _game_decks(key)
    mine = shared(dl)
    if not mine:
        return None
    ids = {s for d in mine for s in (d.get("commanders") or [])} | {c.get("sid") for d in mine for c in d.get("cards") or []}
    rows = carddb.cards_by_ids(ids, game=None if key == games.current().key else key)
    return payload(dl, rows)


def fingerprint(body):
    return hashlib.sha256(json.dumps(body, sort_keys=True).encode()).hexdigest()[:16]


def auto_share(ctrl, force=False, only=None):
    """Lists tick (every 5 min.), a switch, a saved or deleted deck: post each game's shared decks again if they
    changed or the post is older than a day; a game with no shared deck any more is taken back (board/del +
    board_gone – the friends' copies go). force: post all anew (new key – a friend blocked, removed or switched off).
    only: just this game (a switch at the deck)."""
    import games
    from net import relay
    s = ctrl.settings
    if not relay.enabled(s):
        return
    fps = relay.state(s).setdefault("deck_fp", {})
    for key, _n, ready in games.GAMES:
        if not ready or (only and key != only):
            continue
        post = relay.posted(s, key, SLOT) or {}
        body = game_payload(key)
        if body is None:
            if post:
                fps.pop(key, None)
                ctrl._relay_bg("decks_gone", lambda k=key: relay.withdraw(s, k, SLOT))
            continue
        if not relay.ok_friends(s):
            continue
        fp = fingerprint(body)
        old = time.time() - float(post.get("t") or 0) > 22 * 3600
        if force or not post or old or post.get("stale") or fps.get(key) != fp:   # stale: relay.retire/recut
            fps[key] = fp
            codes = relay.share_codes(s)
            ctrl._relay_bg("decks_put", lambda k=key, b=body, c=codes: relay.board_put(s, k, SLOT, b, c, title=""))


# ---------- Friend: what comes in ----------
def fetch(settings, code, game):
    """Fetch a friend's deck post and keep it as their local copy (never synced or backed up). -> number of decks"""
    from net import relay
    f = relay.friends(settings).get(relay.norm(code)) or {}
    b = (f.get("boards") or {}).get(f"{game}/{SLOT}")
    if not b:
        raise relay.RelayError(relay.tr("This friend hasn't posted anything for you."))
    body, t = relay.board_get(settings, code, game, SLOT, b["key"])
    got = read(body)
    if got is None:
        raise relay.RelayError(relay.tr("Posted content doesn't match this friend"))
    store(relay.norm(code), got, game)
    b["fetched"] = t
    return len(got)


def missing(settings, game):
    """Friends whose deck post for this game is valid but not here (never fetched, or the copy is gone)."""
    from net import relay
    out = []
    for code, f in relay.ok_friends(settings).items():
        b = (f.get("boards") or {}).get(f"{game}/{SLOT}")
        if b and (b.get("until") or 0) >= time.time() and not (b.get("fetched") and _file(code, game).exists()):
            out.append(code)
    return out
def read(body):
    """A post from a friend -> [deck] (clean), or None if it isn't a deck post this program can read. Unknown fields
    are dropped, a newer version ("v" > 1) is not shown."""
    if not isinstance(body, dict) or body.get("kind") != "decks" or not isinstance(body.get("decks"), list):
        return None
    try:
        if int(body.get("v") or 0) > VERSION:
            return None
    except (TypeError, ValueError):
        return None
    out = []
    for d in body["decks"][:200]:
        if not isinstance(d, dict):
            continue

        def pair(x):
            return [str(x[0]).lower()[:12], str(x[1])[:12]] if isinstance(x, list) and len(x) >= 2 else None
        cards = []
        for c in (d.get("cards") or [])[:1000]:
            p = pair(c)
            if not p or len(c) < 3:
                continue
            try:
                n = max(1, min(999, int(c[2])))
            except (TypeError, ValueError):
                continue
            cards.append([*p, n, c[3] if len(c) > 3 and c[3] in BOARDS else "main"])
        out.append({"id": str(d.get("id") or "")[:40], "name": str(d.get("name") or "")[:NAME_MAX],
                    "format": d.get("format") if isinstance(d.get("format"), str) else None,
                    "commanders": [p for p in (pair(x) for x in (d.get("commanders") or [])[:4]) if p],
                    "cards": cards})
    return out


def as_deck(fd, by_print, owner):
    """A friend's deck as a deck the editor can show (view only): cards resolved through the friend's own card
    database. by_print: {(set, number): row}. owner: {"code", "name"}."""
    def sid(p):
        r = by_print.get((p[0], p[1]))
        return r["id"] if r else None
    cards = [{"sid": s, "count": c[2], "board": c[3]} for c in fd["cards"] for s in [sid(c)] if s]
    return {"id": "friend-" + fd["id"], "name": fd["name"], "format": fd.get("format"),
            "commanders": [s for s in (sid(p) for p in fd["commanders"]) if s], "cards": cards, "tokens": {},
            "_friend": dict(owner, deck=fd["id"])}


# ---------- The friend's local copy ----------
def _file(code, game=None):
    import games
    code = str(code or "")
    if not re.fullmatch(r"[A-Za-z0-9]{1,40}", code):   # the address comes over the net: a harmless file name only
        raise ValueError("bad code")
    return games.mine(game or games.current().key, "friend-decks", f"{code}.json")


def load(code, game=None):
    try:
        d = json.loads(_file(code, game).read_text("utf-8"))
    except (OSError, ValueError):
        return []
    if not isinstance(d, dict):
        return []
    return d.get("decks") if isinstance(d.get("decks"), list) else []


def store(code, decks, game=None):
    f = _file(code, game)
    f.parent.mkdir(parents=True, exist_ok=True)
    tmp = f.with_suffix(".tmp")
    tmp.write_text(json.dumps({"decks": decks}, ensure_ascii=False), "utf-8")
    tmp.replace(f)


def drop(code, game=None):
    """Sharing ended: the copy goes (name, list, owner). game None = in every game."""
    import games
    keys = [game] if game else [k for k, _n, _r in games.GAMES]
    for g in keys:
        try:
            _file(code, g).unlink()
        except (OSError, ValueError):
            pass


def drop_all():
    """Every friend's deck copies, all games (a new ID; this device leaves Full Orbit)."""
    import games
    for key, _n, _r in games.GAMES:
        folder = games.mine(key, "friend-decks")
        for f in folder.glob("*.json") if folder.is_dir() else []:
            try:
                f.unlink()
            except OSError:
                pass


def names(code):
    """Titles of the decks a friend shares with me – for the report (legal 30.11.: titles of shared decks go along)."""
    import games
    out = []
    for g, _n, _r in games.GAMES:
        out += [d.get("name") or "" for d in load(code, g)]
    return [n for n in out if n]
