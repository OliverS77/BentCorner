"""Forms for Qt Quick – without widgets.

A Form describes its appearance anew from the data on every refresh: build(ui) uses the building blocks of UI
(text, button, checkbox, selection, number, input, list, table, chart …, plus row/column/form/group) to build a
tree; inputs from QML call the given Python function directly. Drawing is done with the same QML building blocks
by qml/components/Mirror.qml / MirrorNode.qml (interface: tree, rev, val, act).

    def build(ui):
        return ui.col([
            ui.label(tr("Hello")),
            ui.check(tr("Show prices"), s["prices"], lambda on: s.update(prices=on)),
            ui.row([ui.button(tr("OK"), ok, primary=True), ui.stretch()]),
        ])
    form = Form(build)            # form.refresh() after data changes from outside (otherwise: after every input)

Typed text survives a refresh (draft per input field, key key=…) until Enter/focus lost.
"""
import logging

from PySide6 import QtCore, QtQml

log = logging.getLogger(__name__)

CONTAINERS = {"row", "col", "form", "grid", "group", "formrow", "tabs", "scroll"}


def _split(nodes, path, vals):
    """Tree -> (structure, values). Structure = only kind + key + children (rarely changes); values per key =
    everything else (texts, checkboxes, numbers, images …). That way QML only rebuilds on a new structure – values
    change in place (focus, mouse grab and scrolling text stay)."""
    out = []
    for i, nd in enumerate(nodes):
        if not isinstance(nd, dict):
            out.append(nd)
            continue
        k = f"{path}/{i}"
        t = nd.get("t", "")
        shape = {"t": t, "k": k}
        val = {key: v for key, v in nd.items() if not (t in CONTAINERS and key in ("items", "cells", "label", "field"))}
        val["k"] = k
        if t in CONTAINERS:
            if "items" in nd:
                shape["items"] = _split(nd["items"], k, vals)
            if "cells" in nd:
                shape["cells"] = [{"r": c["r"], "c": c["c"], "node": _split([c["node"]], f"{k}c{j}", vals)[0]}
                                  for j, c in enumerate(nd["cells"])]
                shape["cols"] = nd.get("cols", 1)
            for side in ("label", "field"):
                if nd.get(side):
                    shape[side] = _split([nd[side]], f"{k}{side[0]}", vals)[0]
        vals[k] = val
        out.append(shape)
    return out


class _Tree(QtCore.QObject):
    """Tree for QML: tree = structure (new only on a different structure), val(k) = values of a building block (rev
    counts value changes). Subclasses provide the tree in _read()."""
    changed = QtCore.Signal()
    valuesChanged = QtCore.Signal()
    valsChanged = QtCore.Signal("QVariantMap")   # {key: True} – only these building blocks re-read their values

    def __init__(self, parent=None):
        super().__init__(parent)
        self._tree, self._vals, self._rev, self._vjson = [], {}, 0, {}

    @QtCore.Slot()
    def refresh(self):
        import json
        tree = self._read()
        vals = {}
        shape = _split(tree, "", vals)
        skey = json.dumps(shape, sort_keys=True, default=str)
        vjson = {k: json.dumps(v, sort_keys=True, default=str) for k, v in vals.items()}
        keys = {k: True for k, j in vjson.items() if self._vjson.get(k) != j}
        if keys or len(vjson) != len(self._vjson):
            # per key: a slider step re-reads one building block in QML, not all of them (review of a tester log:
            # 250–300 ms per step in the camera dialog, every node of the form re-read and re-laid out)
            self._vjson, self._vals = vjson, vals
            self._rev += 1
            self.valuesChanged.emit()
            if keys:
                self.valsChanged.emit(keys)
        if skey != getattr(self, "_skey", None):  # QML only rebuilds on a new structure
            self._skey, self._tree = skey, shape
            self.changed.emit()

    def _read(self):
        return []

    @QtCore.Property("QVariantList", notify=changed)
    def tree(self):
        return self._tree

    @QtCore.Property(int, notify=valuesChanged)
    def rev(self):
        return self._rev

    @QtCore.Slot(str, result="QVariantMap")
    def val(self, k):
        return self._vals.get(k) or {}


class UI:
    """Building blocks. Every method returns a node (dict); the Form remembers the callback functions."""

    def __init__(self, form):
        self._f = form
        self._n = 0

    def _id(self, fn=None, key=None):
        self._n += 1
        wid = f"f{self._n}"
        if fn is not None:
            self._f._cb[wid] = fn
        if key is not None:
            self._f._keys[wid] = key
        return wid

    # ---------- Texts ----------
    def label(self, html, *, color="", wrap=True, bold=False, big=False, px=0, tip="", rich=None, fixed=False, font="",
              maxw=0, link=None):
        """color: color value, "gray" (muted) or "" (normal). fixed: in a row only as wide as the text.
        font: own font family (e.g. for a preview). maxw: at most this wide in px (0 = the full width).
        link: fn(href) for in-app links (<a href='bc:…'>, a page of the app – Oliver 10.12.: „backup“ underlined);
        web and mail links still open outside."""
        from ui import textsafe
        html = "" if html is None else str(html)
        if rich is None:   # only our own tags or an entity make it rich text ("x <3 y", "<script>" stay text)
            rich = textsafe.looks_rich(html)
        if rich:   # the safety net: only our own tags, no remote image, no on…= (review T3/H2-3, lead 10.11.)
            html = textsafe.web_arrows(textsafe.rich(html))   # links into the browser end in ↗ (Oliver 10.12.)
            from ui import look   # fixed dark-look colors in the html -> the look's (light look, library 04.12.)
            html = look.themed_html(html)
        node = {"t": "label", "html": html, "rich": bool(rich), "wrap": wrap, "tip": tip, "color": color,
                "bold": bold, "big": big, "px": px, "fixed": fixed, "font": font}
        if maxw:
            node["maxw"] = maxw
        if link is not None:
            node["id"] = self._id(lambda href: link(str(href)))
        return node

    def title(self, text):
        return self.label(text, bold=True, big=True)

    def note(self, text, maxw=0):
        return self.label(text, color="gray", maxw=maxw)

    def slot_note(self, text):
        """Hint that comes and goes without changing the structure (empty = invisible). For hints below
        input fields: a new structure would rebuild the field and take away the focus mid-typing."""
        nd = self.note(text or "")
        nd["hidden"] = not text
        return nd

    # ---------- Inputs ----------
    def button(self, text, fn, *, tip="", danger=False, active=False, enabled=True, checkable=False, checked=False,
               glyph="", primary=False, alert="", dim=False, hover=False, h=0, blink=False):
        """active = selected/on (sunken, e.g. segments); primary = main action (raised, light border); alert: the text
        in a warning colour (e.g. "#ff5252" – "Delete Bent°Corner"); dim: a choice not taken – darker, almost normal
        on hover (selection = brightness); hover: only visible while the mouse is over its row (or it has the keyboard
        focus) – e.g. the ✕ on a device (Oliver 07.11.). h: own height in px (0 = the usual 30; 32 = a field's height).
        blink: the frame pulses softly – „look here“ without moving anything (Account: „New code“ after a removal)."""
        node = {"t": "button", "id": self._id(lambda _v: fn()), "text": text, "enabled": enabled, "tip": tip,
                "checkable": checkable, "checked": checked, "danger": danger, "glyph": glyph, "active": active,
                "primary": primary, "alert": alert, "dim": bool(dim), "hover": bool(hover)}
        if h:
            node["h"] = h
        if blink:
            node["blink"] = True
        return node

    def code(self, text, *, blurred=True, hint=""):
        """A secret shown on the page (Account: the code) – big, spaced, in a frame; blurred while `blurred` (the
        caller's keys switch it – a click on the field does nothing, Oliver 10.12.). hint: a line over the blur."""
        return {"t": "code", "text": "" if text is None else str(text), "blurred": bool(blurred), "hint": hint}

    def seg(self, options, current, fn, *, tip=""):
        """Short choice (≤ 4 values) as a row of buttons, the chosen one bright (instead of a dropdown).
        options: [(value, text)] or [text]; fn(value)."""
        opts = [o if isinstance(o, (list, tuple)) else (o, o) for o in options]
        # the lamp in front like the top bar's tabs (lead/Oliver 07.11., PLAN-EINFACH C): the chosen one with a dot
        # wraps when the box is too narrow (lead 07.11.: the game row ran past the edge)
        return dict(self.row([dict(self.button(str(label), lambda v=value: fn(v), active=value == current, tip=tip),
                                   led=True) for value, label in opts], spacing=6), wrap=True)

    def tag(self, text, fn=None, *, tip="", on=True, plain=False):
        """Outlined, transparent box with text (like the condition tags in the scan); with fn: click toggles.
        plain: without border – text only (e.g. the finish, so it doesn't look like the condition)."""
        return {"t": "tag", "id": self._id((lambda _v: fn()) if fn else None), "text": text, "tip": tip,
                "on": bool(on), "click": fn is not None, "plain": bool(plain)}

    def check(self, text, checked, fn, *, tip="", enabled=True):
        return {"t": "check", "id": self._id(lambda v: fn(bool(v))), "text": text, "checked": bool(checked),
                "enabled": enabled, "tip": tip}

    def consent(self, text, checked, fn, *, head="", note="", flash=False, lead=""):
        """Oliver 16.11. (the 13+/terms line was too easy to miss): its own framed line with the app's switch, the
        terms line (head, rich) above and the note below; flash = the frame lights up (Next was clicked without it).
        lead: a sentence over the whole frame, above the switch (Orbit-Wahl B, legal 30.11.: „Keep in mind: …“)."""
        from ui import textsafe   # the terms line's link ends in ↗ (Oliver 10.12.)
        return {"t": "consent", "id": self._id(lambda v: fn(bool(v))), "text": text, "checked": bool(checked),
                "head": textsafe.web_arrows(head), "note": textsafe.web_arrows(note), "flash": bool(flash),
                "lead": textsafe.web_arrows(lead)}

    def combo(self, options, current, fn, *, tip="", enabled=True, arrow=True):
        """options: [(value, text)] or [text]; fn(value). arrow=False: no „▾“ on the key (where it is plain that
        it is a choice – the log's details while editing, Oliver 05.12.)."""
        opts = [o if isinstance(o, (list, tuple)) else (o, o) for o in options]
        values = [v for v, _ in opts]
        index = values.index(current) if current in values else (0 if opts else -1)
        return {"t": "combo", "id": self._id(lambda i: fn(values[int(i)]) if 0 <= int(i) < len(values) else None),
                "items": [str(t) for _, t in opts], "index": index, "enabled": enabled, "tip": tip,
                **({} if arrow else {"arrow": False})}

    def spin(self, value, lo, hi, fn, *, step=1, suffix="", prefix="", decimals=0, tip="", enabled=True):
        cast = float if decimals else int
        return {"t": "spin", "id": self._id(lambda v: fn(cast(v))), "value": value, "min": lo, "max": hi,
                "step": step, "suffix": suffix, "prefix": prefix, "decimals": decimals, "enabled": enabled,
                "tip": tip}

    def edit(self, text, fn, *, key=None, live=None, placeholder="", tip="", enabled=True, secret=False, nopaste=False,
             enter=None, reveal=False, focus=False):
        """fn(text) on Enter/focus lost; live(text) on every keystroke (optional). secret: dots instead of the text.
        nopaste: Ctrl+V / Shift+Insert do nothing (the rescue code's confirmation – typing it proves it was written down).
        enter: enter(text) on Enter only (not on focus loss) – e.g. Enter sends a protection code like its key (lead
        11.11.). reveal: a secret field gets „Show“/„Hide“ at its end. focus: the field takes the keyboard focus when it
        appears (bug 2, Oliver 12.11.: after „Choose your own code“ the key kept it – typing went nowhere)."""
        wid = self._id(None, key)
        k = key or wid
        self._f._cb[wid] = lambda v, k=k: self._f._text(k, v, fn, live, enter)
        shown = self._f._drafts.get(k, text)
        node = {"t": "edit", "id": wid, "text": "" if shown is None else str(shown), "placeholder": placeholder,
                "enabled": enabled, "tip": tip, "secret": bool(secret), "nopaste": bool(nopaste)}
        if enter is not None:
            node["enter"] = True
        if focus:
            node["focus"] = True
        if reveal:
            from system.i18n import tr
            node.update(reveal=True, show_text=tr("Show"), hide_text=tr("Hide"))
        return node

    def textarea(self, text, fn, *, key=None, live=None, placeholder="", h=120, read_only=False, enabled=True):
        wid = self._id(None, key)
        k = key or wid
        self._f._cb[wid] = lambda v, k=k: self._f._text(k, v, fn, live)
        shown = self._f._drafts.get(k, text)
        return {"t": "textarea", "id": wid, "text": "" if shown is None else str(shown), "placeholder": placeholder,
                "readOnly": read_only, "h": h, "enabled": enabled}

    def slider(self, value, lo, hi, fn, *, tip="", enabled=True):
        return {"t": "slider", "id": self._id(lambda v: fn(int(v))), "value": value, "min": lo, "max": hi,
                "enabled": enabled, "tip": tip}

    def progress(self, value, lo=0, hi=100, text=""):
        return {"t": "progress", "value": value, "min": lo, "max": hi, "text": text}

    def list(self, items, *, on_click=None, on_double=None, on_check=None, h=200, multi=False):
        """items: [{"text", "sel", "checkable", "checked", "enabled", "tip"}]; callbacks receive the row."""
        rows = []
        for r, it in enumerate(items):
            rows.append({"row": r, "text": it.get("text", ""), "sel": bool(it.get("sel")),
                         "checkable": bool(it.get("checkable")), "checked": bool(it.get("checked")),
                         "enabled": it.get("enabled", True), "tip": it.get("tip", "")})

        def act(v):
            kind, row = v[0], int(v[1])
            if kind == "check" and on_check:
                on_check(row, bool(v[2]))
            elif kind == "double" and on_double:
                on_double(row)
            elif on_click:
                on_click(row)
        return {"t": "list", "id": self._id(act), "items": rows, "h": h, "multi": multi}

    def table(self, cols, rows, *, sel=-1, on_click=None, on_double=None, empty="", h=220):
        """cols: [title] or [(title, stretch)]; rows: [[text, …]]."""
        cs = [{"title": c[0], "stretch": bool(c[1])} if isinstance(c, (list, tuple)) else {"title": c, "stretch": False}
              for c in cols]
        if cs and not any(c["stretch"] for c in cs):
            cs[0]["stretch"] = True

        def act(v):
            kind, row = v[0], int(v[1])
            if kind == "double" and on_double:
                on_double(row)
            elif on_click:
                on_click(row)
        return {"t": "table", "id": self._id(act), "cols": cs, "rows": [[str(x) for x in r] for r in rows],
                "sel": sel, "empty": empty, "h": h}

    def chart(self, spec, fn=None):
        """spec: see qcharts; fn(["mode"|"pick", i])."""
        return {"t": "chart", "id": self._id((lambda v: fn(list(v))) if fn else None), "h": spec.get("h", 220),
                "spec": spec}

    def cards(self, items, fn, tile_h=230, current=-1):
        """Horizontal card strip: items [{"img", "text", "sub", "tip", "hi", "head"}] (head: small heading above the
        tile, e.g. the set where a new one starts); current: the marked tile, scrolled into view; fn(index)."""
        return {"t": "cards", "id": self._id(lambda v: fn(int(v))), "items": items, "th": tile_h, "cur": current}

    def swatch(self, color, fn, tip=""):
        """Clickable color swatch."""
        return {"t": "swatch", "id": self._id(lambda _v: fn()), "color": color, "tip": tip or color}

    def image(self, url, w, h, tip="", link=""):
        """link: click opens the address in the browser (e.g. the Buy-me-a-coffee sticker)."""
        return {"t": "image", "url": url, "w": w, "h": h, "tip": tip, "link": link}

    def frames(self, prefix, count, w, h, fps=30):
        """A turning picture: image://cards/<prefix><0…count-1>, all loaded once, shown in a loop at fps (the pairing
        sphere; the frame follows the clock, so a rebuilt page keeps the turn going)."""
        return {"t": "frames", "prefix": prefix, "count": int(count), "w": w, "h": h, "fps": fps}

    def live(self, key, w, h, ms=125):
        """A picture that reloads itself every ms while shown (image://cards/<key>?<n>, no cache) – the webcam preview
        of the sphere reading (performance: ~8 frames/s, only in memory). The form is not rebuilt for it."""
        return {"t": "live", "key": key, "w": w, "h": h, "ms": int(ms)}

    def camera(self, which="preview", h=0):
        """which: "preview" (camera + scan frame) or "overlay" (stream overlay, scaled down, clickable)."""
        return {"t": "camera", "lv": which, "h": h}

    def fortune(self, quote=""):
        """Fortune Card (FortuneCard.qml): a card to flip over, with a saying on it."""
        return {"t": "fortune", "quote": quote}

    def pixel(self, back, fn):
        """Paint the card back (always 28 × 40, free colors). Uploading an image isn't available for now
        (userprofile.from_image stays)."""
        from system import userprofile
        from system.i18n import tr
        return {"t": "pixel", "id": self._id(lambda v: fn(str(v[1]))), "back": userprofile.normalize(back),
                "presets": [{"key": k, "name": tr(n), "data": d} for k, n, d in userprofile.PRESETS]}

    def orbit(self, level, fn, *, compact=False, leave="", decide=None, sync=None):
        """Bent°Corner Orbit slider (OrbitSlider.qml): three stops Core · Near Orbit · Full Orbit with the picture and
        three columns (name, short sentence, what you get / what goes out); fn(level index 0–2). leave: what leaving
        Full Orbit does – pass it while Full Orbit is on (a reserved place, fades in below Full). decide(leave: bool):
        the settings' "Leave Full Orbit? [Stay] [Leave]" in that same place."""
        from system import contacts, orbit
        from system.i18n import tr
        from ui import textsafe   # the terms and privacy links end in ↗ (Oliver 10.12.)

        def act(v):
            if v[0] in ("stay", "leave"):
                if decide is not None:
                    decide(v[0] == "leave")
            elif v[0] == "sync":   # the setup's online backup switch (sync={"text","on","enabled","notes","fn"})
                if sync is not None:
                    sync["fn"](bool(v[1]))
            else:
                fn(int(v[0]))
        return {"t": "orbit", "id": self._id(act), "level": int(level), "compact": compact, "leave": leave,
                "sync": {k: v for k, v in (sync or {}).items() if k != "fn"},
                "confirm": decide is not None, "leaveAsk": tr("Leave Full Orbit?"), "stay": tr("Stay"), "leaveBtn": tr("Leave"),
                "names": [tr(orbit.NAMES[k]) for k in orbit.LEVELS], "lines": [tr(orbit.SHORT[k]) for k in orbit.LEVELS],
                "points": [[tr(p) for p in orbit.POINTS[k]] for k in orbit.LEVELS],
                "outs": [tr(orbit.OUT[k]) for k in orbit.LEVELS], "foots": [tr(orbit.FOOTS[k]) for k in orbit.LEVELS],
                "footsLong": [tr(orbit.FOOTS_LONG[k]) for k in orbit.LEVELS],
                "more": tr("More about it"), "less": tr("Less"),
                # Full Orbit: the terms (exchange) and the age – visible in its column before you choose it
                "terms": textsafe.web_arrows(tr("<a href='{url}'>Terms of use</a> · age 13+").replace("{url}", contacts.SITE + "/nutzung.html")),
                "privacy": textsafe.web_arrows(tr("All details: <a href='{url}'>privacy policy</a>").replace("{url}", contacts.SITE + "/datenschutz.html"))}

    def picker(self, items, fn, *, placeholder="", tile_w=96, h=360):
        """Selection as tiles with search: items [{id, name, sub, img, icon, on}]; fn(id, on)."""
        def act(v):
            if v[0] == "*":   # "All" / "None"
                for it in items:
                    if bool(it.get("on")) != bool(v[1]):
                        fn(str(it["id"]), bool(v[1]))
                return
            fn(str(v[0]), bool(v[1]))
        return {"t": "picker", "id": self._id(act), "items": items,
                "placeholder": placeholder, "tileW": tile_w, "h": h}

    def checklist(self, items, fn, contents=None, *, key="ck", placeholder="", h=420):
        """Selection as a list: a check mark in front, clicking the row expands it and shows the content
        (contents(id) -> [{"text", "sub"}]). items [{id, name, sub, img, on}]; fn(id, on). Search at the top (from 7
        entries) and All/None. The form remembers what is expanded (per key)."""
        opened = self._f.__dict__.setdefault("_ck_open", {}).setdefault(key, set())

        def act(v):
            if v[0] == "*":   # "All" / "None"
                for it in items:
                    if bool(it.get("on")) != bool(v[1]):
                        fn(str(it["id"]), bool(v[1]))
                return
            if v[0] == "open":
                i = str(v[1])
                (opened.discard if i in opened else opened.add)(i)
                return
            fn(str(v[0]), bool(v[1]))
        out = []
        for it in items:
            i = str(it["id"])
            row = dict(it, id=i, open=i in opened)
            if i in opened and contents is not None:
                try:
                    row["lines"] = list(contents(i) or [])[:300]
                except Exception:  # noqa: BLE001 – the content is only for viewing
                    log.exception("Content of a list")
                    row["lines"] = []
            out.append(row)
        return {"t": "checklist", "id": self._id(act), "items": out, "placeholder": placeholder, "h": h}

    def datetime(self, value, fn):
        """value/fn: QDateTime."""
        from system import i18n

        def act(v):
            dt = QtCore.QDateTime.fromString(str(v), "yyyy-MM-ddTHH:mm")
            if dt.isValid():
                fn(dt)
        return {"t": "datetime", "id": self._id(act), "value": value.toString("yyyy-MM-ddTHH:mm"),
                "loc": "en_US" if i18n.LANG == "en" else "de_DE"}

    def tags(self, tags, suggestions, fn, placeholder=""):
        """fn(new list)."""
        cur = list(tags)

        def act(v):
            kind, tag = v[0], str(v[1]).strip()
            if kind == "add" and tag and tag not in cur:
                fn(cur + [tag])
            elif kind == "remove":
                fn([t for t in cur if t != tag])
        return {"t": "tags", "id": self._id(act), "tags": cur, "suggestions": [s for s in suggestions if s not in cur],
                "placeholder": placeholder}

    # ---------- Layout ----------
    @staticmethod
    def _clean(items):
        return [i for i in items if i]

    def row(self, items, spacing=8):
        return {"t": "row", "items": self._clean(items), "spacing": spacing, "ml": 0}

    def col(self, items, spacing=6, w=1, maxw=0):
        """w: share of the width when the column sits in a row next to others (default 1 = equal width).
        maxw: at most this wide in px (0 = the full width)."""
        node = {"t": "col", "items": self._clean(items), "spacing": spacing, "ml": 0, "w": w}
        if maxw:
            node["maxw"] = maxw
        return node

    def scroll(self, items, h=300, spacing=6):
        """Column in an area of fixed height – longer content scrolls (with scrollbar)."""
        return {"t": "scroll", "items": self._clean(items), "spacing": spacing, "h": h, "ml": 0}

    def form(self, rows, *, fw=0, rowh=0):
        """rows: [(label or node or None, field node)] – None rows are dropped. fw: every field this wide (px, at most
        the room there is) – one width, one edge; rowh: every row at least this high – one line spacing (log form,
        Oliver 05.12.)."""
        out = []
        for r in rows:
            if not r:
                continue
            lab, field = r
            if isinstance(lab, str):
                lab = self.label(lab, wrap=False)
            if rowh:
                _row_height(field, rowh)
            out.append({"t": "formrow", "label": lab, "field": field})
        node = {"t": "form", "items": out, "spacing": 8, "ml": 0}
        if fw:
            node["fw"] = fw
        if rowh:
            node["rowh"] = rowh
        return node

    def grid(self, cells, cols):
        """cells: nodes row by row (cols per row)."""
        cl = [c for c in cells]
        return {"t": "grid", "cells": [{"r": i // cols, "c": i % cols, "node": n} for i, n in enumerate(cl) if n],
                "cols": cols, "spacing": 8, "ml": 0}

    def group(self, title, items, *, checked=None, fn=None, lamp=False, flat=False, fold=False, air=0, textw=0):
        """flat: no box – section with a divider line above (for columns that are already a window themselves).
        fold: the small frame of a text a fold opened (ui/moretext.py) – no title.
        air: px between the items (default 8) – more air (Oliver via lead 09.12.); textw: the items at most this wide
        (lines never across the full width), the box itself keeps the page's width (not „maxw“: that one narrows the
        node itself)."""
        node = {"t": "group", "title": title, "items": self._clean(items)}
        if air:
            node["air"] = int(air)
        if textw:
            node["textw"] = int(textw)
        if flat:
            node["flat"] = True
        if fold:
            node["fold"] = True
        if lamp:
            node["lamp"] = True   # orange hint light next to the heading (what triggers the glow)
        if checked is not None:
            node["id"] = self._id(lambda v: fn(bool(v)))
            node["checked"] = bool(checked)
        return node

    def tabs(self, names, index, fn, content):
        return {"t": "tabs", "id": self._id(lambda v: fn(int(v))), "tabs": list(names), "index": index,
                "items": self._clean([content])}

    def line(self):
        return {"t": "line"}

    def stretch(self):
        return {"t": "stretch"}

    def space(self, h=8):
        return {"t": "space", "h": h}


def _row_height(node, h):
    """A form with one line spacing: edits and dropdowns (also in a row) report that height – they report 36 px
    for the 32 they draw, which made their rows taller (log details, Oliver 05.12.)."""
    if not isinstance(node, dict):
        return
    if node.get("t") in ("edit", "combo"):
        node["h"] = h
    elif node.get("t") == "row":
        for k in node.get("items") or []:
            _row_height(k, h)


class Form(_Tree):
    """Form from build(ui)."""

    def __init__(self, build=None, parent=None):
        super().__init__(parent)
        self.build = build
        self._cb, self._keys, self._drafts = {}, {}, {}
        self._soon = QtCore.QTimer(self, singleShot=True, interval=0, timeout=self.refresh)
        if build is not None:
            self.refresh()

    def set_build(self, build):
        self.build = build
        self._drafts = {}
        self.refresh()

    def soon(self):
        """Refresh soon (several calls in a row = once)."""
        self._soon.start()

    def forget(self, key):
        """Drop what was typed into the field with this key (a protection code: nothing of it stays after sending)."""
        self._drafts.pop(key, None)

    def _read(self):
        self._cb, self._keys = {}, {}
        if self.build is None:
            return []
        try:
            node = self.build(UI(self))
        except Exception:  # noqa: BLE001 – an error while building must not empty the whole page
            log.exception("Building form")
            return getattr(self, "_last_good", [])
        tree = [n for n in (node if isinstance(node, list) else [node]) if n]
        self._last_good = tree
        return tree

    def _text(self, k, v, fn, live, enter=None):
        if isinstance(v, (list, tuple)) and v and v[0] == "live":
            text = str(v[1])
            self._drafts[k] = text
            if live is not None:
                live(text)
                self.soon()
            return
        if isinstance(v, (list, tuple)) and v and v[0] == "enter":   # Enter in a field with enter=…: its action
            text = str(v[1])
            if live is not None:
                live(text)
            if enter is not None:
                enter(text)
            return
        self._drafts.pop(k, None)
        if fn is not None:
            fn(str(v))

    @QtCore.Slot(str, "QVariant")
    def act(self, wid, value=None):
        fn = self._cb.get(wid)
        if fn is None:
            return
        if isinstance(value, QtQml.QJSValue):  # JS arrays ([kind, row, …]) arrive as QJSValue depending on the path
            value = value.toVariant()
        try:
            fn(value)
        except Exception:  # noqa: BLE001
            log.exception("Input in form")
        if not (isinstance(value, (list, tuple)) and value and value[0] == "live"):
            self.soon()
