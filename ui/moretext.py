"""„Weniger Text“ (Oliver 16.11.2026, docs/entscheidungen/weniger-text.md): one short grey line, the full text of
before behind a small key „More about it ›“ that folds it open in place – no pop-up, the page just grows (like the
folds in Settings → Backup). Used by the settings pages, Import/Export and the other forms (qform).

    more(ui, mem, key, short, full, refresh)
      mem      the page's memory (a dict) – which folds are open lives there, per key
      short    the one line that is always visible ("" = only the key)
      full     the full text of before (word for word where legal asked for it)
      refresh  rebuilds the page (b.form.soon / refresh)
"""
from system.i18n import tr

KEY = "More about it"   # de: „Mehr dazu“
# one arrow everywhere, PC = web (lead 05.12., docs/entscheidungen/einstellungen-freunde.md): closed ▾, open ▴ – never „‹“
CLOSED, OPEN = "▾", "▴"
# the measure for text lines (lead 05.12.): about as wide as the switch rows – a line, a key and its framed text never wider
TEXT_W = 600


def arrow(on):
    return OPEN if on else CLOSED


def is_open(mem, key):
    return bool((mem or {}).get("more:" + key))


def more(ui, mem, key, short, full, refresh, *, rich=False, label=KEY):
    """One line + one key (label: „More about it“ or another key of Weniger Text Runde 2, EN.md)."""
    return folds(ui, mem, key, short, [(label, full)], refresh, rich=rich)


# the other keys of Weniger Text Runde 2 (scanner/legal 30.11., labs/_scanner/textliste-en/EN.md) – web the same
FIRST = "The first time"     # de: „Beim ersten Mal“
STUCK = "Not working?"       # de: „Klappt nicht?“
HOW = "How it works"         # de: „So geht's“
INFO = "ⓘ "                  # an ⓘ key: „ⓘ <word>“ – the word after it is translated, the ⓘ stays


def folds(ui, mem, key, short, parts, refresh, *, rich=False):
    """One line, then the keys side by side [(label, full)] – each folds its full text open below, in place.
    A part (INFO, full, word) is a bare ⓘ: the word is only its label (tooltip / screen readers)."""
    keys, texts = [], []
    for i, part in enumerate(parts):
        label, full, word = (tuple(part) + ("",))[:3]
        k = key if i == 0 else f"{key}:{i}"
        on = is_open(mem, k)

        def flip(k=k, on=on):
            mem["more:" + k] = not on
            refresh()
        # the key right under the line, on the left (next to it the line got squeezed – pictures 16.11.)
        if word:
            keys.append(ui.button(label.strip(), flip, tip=tr(word)))
        else:
            keys.append(ui.button(INFO + tr(label[len(INFO):]) if label.startswith(INFO)
                                  else tr(label) + " " + arrow(on), flip))
        if on:   # framed, right under its key – visibly the text the key opened (lead 05.12.)
            text = ui.label(full, color="gray", rich=True) if rich else ui.note(full)
            texts.append(ui.group("", [text], fold=True) if hasattr(ui, "group") else text)   # a builder without boxes: bare
    items = ([ui.note(short)] if short else []) + [ui.row(keys + [ui.stretch()])] + texts
    return ui.col(items, spacing=4, maxw=TEXT_W)
