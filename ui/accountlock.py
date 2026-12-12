"""The whole-window screens of the new coupling (Oliver 08.12., lead 08.12.): „This device was removed.“ and „Your
account was deleted on …“ – over everything, no navigation, shown at the next start too (the state is performance's
sync_status["account"], kept across starts). The content is accountui's; this module only puts it in front.

QML: Main.qml reads accountLock.shown and mirrors accountLock.form. performance emits ctrl.bridge.sync_state in the
same step that changes sync_status["account"] (agreed 08.12.) – no polling; checked once at start too."""
from PySide6 import QtCore

from ui import qform, qstate

LOCKED = ("removed", "deleted_elsewhere", "deleted_done")


def locked(ctrl):
    """The whole-window screen is up: nothing but its own buttons may work (lead 08.12.) – the tray asks this too."""
    from ui import accountui
    return accountui.state(ctrl) in LOCKED


class ShortcutEater(QtCore.QObject):
    """Installed on the application while locked: every shortcut (Ctrl+F, Ctrl+Tab, Back, F11, the sheets' keys …)
    is swallowed before it reaches its QML Shortcut or QAction. Plain typing still reaches the code field."""

    def eventFilter(self, obj, ev):
        return ev.type() == QtCore.QEvent.Type.Shortcut


class LockBackend(QtCore.QObject):
    changed = QtCore.Signal()

    def __init__(self, ctrl, parent=None):
        super().__init__(parent)
        self.ctrl = ctrl
        self.mem = {}
        self._state = ""
        self._eater = ShortcutEater(self)
        self.form = qform.Form(self._build, self)
        bridge = getattr(ctrl, "bridge", None)
        if bridge is not None and hasattr(bridge, "sync_state"):
            bridge.sync_state.connect(self.check)
        qstate.watch(self.check)
        self.check()

    def _now(self):
        from ui import accountui
        st = accountui.state(self.ctrl)
        return st if st in LOCKED else ""

    @QtCore.Slot()
    def check(self):
        st = self._now()
        if st != self._state:
            self._state = st
            app = QtCore.QCoreApplication.instance()
            if app is not None:
                (app.installEventFilter if st else app.removeEventFilter)(self._eater)
            self.mem.clear()   # a new state: no half answer from before
            self.form.refresh()
            self.changed.emit()

    def _build(self, ui):
        from ui import accountui
        if self._state == "removed":
            return ui.col(accountui.removed_items(ui, self.ctrl, self.mem, self.form.refresh))
        if self._state == "deleted_elsewhere":
            return ui.col(accountui.gone_items(ui, self.ctrl, self.mem, self.form.refresh))
        if self._state == "deleted_done":
            return ui.col(accountui.gone_done_items(ui, self.ctrl, self.mem, self.form.refresh))
        return ui.col([])

    @QtCore.Property(bool, notify=changed)
    def shown(self):
        return bool(self._state)

    @QtCore.Property(QtCore.QObject, constant=True)
    def mirror(self):
        return self.form
