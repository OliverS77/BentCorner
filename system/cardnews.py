"""Karten aktuell halten (Oliver 16./17.11.2026 über Gordon/lead – docs/entscheidungen/karten-aktuell.md, PLAN in
labs/_performance/karten-aktuell): what's new for the cards comes only from our own data – a newer pack in our signed
manifest, and for Magic the installed index knowing cards the user's Scryfall card database doesn't. Nothing here asks
Scryfall. Whether it then loads by itself is the switch "Keep cards up to date automatically" (settings
"cards_auto", PC default off – docs/FASSUNGEN-UNTERSCHIEDE.md); the pure parts live here so they can be tested."""
import pathlib

MTG_SIZE = 110_000_000   # Magic's card data from Scryfall: the size the card data text already names ("about 110 MB")
#                          – shown in the hint, never asked from Scryfall
MTG_INDEX = "fingerprints-all.npz"


def pack_size(entry, names):
    """Download size of the changed files of a pack (the manifest's sizes, the .gz one where there is one)."""
    total = 0
    for f in (entry or {}).get("files") or []:
        if isinstance(f, dict) and f.get("name") in names:
            total += int((f.get("gz") or f).get("size") or 0)
    return total


def index_stamp(npz_path, known_sha=None):
    """Identity of the installed Magic index: the checksum the pack download recorded, else size + time of the file."""
    if known_sha:
        return str(known_sha)
    st = pathlib.Path(npz_path).stat()
    return f"{st.st_size}:{int(st.st_mtime)}"


def mtg_missing(record, stamp, bulk, count):
    """How many cards of the Magic index the card database doesn't know -> (missing, record to remember).
    record = settings["mtg_checked_idx"] of an earlier start ({"idx", "bulk", "missing"}); the same index and the same
    database (Scryfall's updated_at in its meta): the remembered number, nothing is counted again. Otherwise count()
    runs – the caller remembers the new record only after that, so a crash in between just counts again next start."""
    if isinstance(record, dict) and record.get("idx") == stamp and record.get("bulk") == (bulk or ""):
        return int(record.get("missing") or 0), record
    n = int(count())
    return n, {"idx": stamp, "bulk": bulk or "", "missing": n}
