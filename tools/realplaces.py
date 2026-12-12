"""The real places of this PC that test runs must never write to (lead 22.11.2026: run scripts only in a given test folder,
refused when it points at real data).

    from tools import realplaces
    realplaces.refuse(path, "--out")   # exits when path is, contains or lies inside a real place

Real places: the data folders of an installed Bent°Corner (%LOCALAPPDATA%, %APPDATA%, Documents, OneDrive documents),
the autostart folder and the portable app\\ next to dev\\ (the project's own copy in use). Only looked up, never written."""
import os
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]


def _env(name):
    v = os.environ.get(name, "").strip()
    return pathlib.Path(v) if v else None


def project_app():
    """The portable app in use:\\ – the folder next to the repo (dev\\ or work\\<topic>\\), if there is one."""
    for up in ROOT.parents:
        if (up / "app").is_dir() and (up / "dev").is_dir():
            return up / "app"
    return None


def places():
    home = pathlib.Path.home()
    out = []
    for base in (_env("LOCALAPPDATA"), _env("APPDATA")):
        if base:
            out.append(base / "BentCorner")
    out += [home / "Documents" / "BentCorner", home / "OneDrive" / "Documents" / "BentCorner",
            home / "OneDrive" / "Dokumente" / "BentCorner"]
    if _env("APPDATA"):
        out.append(_env("APPDATA") / "Microsoft" / "Windows" / "Start Menu" / "Programs" / "Startup")
    app = project_app()
    if app:
        out.append(app)
    return out


def _norm(p):
    return os.path.normcase(str(pathlib.Path(p).resolve()))


def is_real(path):
    """True when `path` is a real place, lies inside one or contains one (a parent folder would take it along)."""
    p = _norm(path)
    for r in places():
        r = _norm(r)
        if p == r or p.startswith(r + os.sep) or r.startswith(p.rstrip(os.sep) + os.sep):
            return True
    return False


def refuse(path, what="folder"):
    if is_real(path):
        sys.exit(f"refused: {what} {path} is or touches real Bent°Corner data (tools/realplaces.py)")
    return pathlib.Path(path).resolve()
