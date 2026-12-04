"""Code signing of the Windows release files (Certum, Oliver/Gordon 30.11.2026) – one place for the command.

    .venv\\Scripts\\python tools\\sign.py <file> [<file> …]     sign + check each file (a release is never half signed)
    .venv\\Scripts\\python tools\\sign.py --check <file> …      only check (signtool verify /pa /v)
    .venv\\Scripts\\python tools\\sign.py --inno                the command line for Inno Setup's SignTool ($f = file)

The certificate is never in the repo and never on the server: it lives in Certum's cloud (SimplySign) and shows up in
Windows' certificate store while SimplySign Desktop is logged in. This script only names it:
    BC_SIGN_CERT   SHA-1 thumbprint of the code-signing certificate (signtool /sha1) – required for signing
    BC_SIGNTOOL    optional: full path of signtool.exe (else the PATH, else the newest Windows SDK)
    BC_SIGN_TS     optional: RFC 3161 time-stamp server, default Certum's http://time.certum.pl (Certum's signtool
                   guide „Code Signing – signing the code using tools like Signtool and Jarsigner“: /tr http://time.certum.pl
                   /td sha256 /fd sha256)

Exit codes: 0 ok · 2 no certificate named (BC_SIGN_CERT unset) · 3 signtool not found · 4 signing failed · 5 signature
not valid · --ready also reads the certificate store (Cert:\\CurrentUser\\My, nothing signed): 6 not there (SimplySign not
signed in?) · 7 no private key · 8 not for code signing · 9 expired; it prints only the subject and the end date.
A Ship build stops on anything but 0 (build.ps1 -Ship, tools/make_dist.py); a work build stays unsigned with the red
DEV mark as before.
"""
import os
import pathlib
import re
import shutil
import subprocess
import sys

TS_DEFAULT = "http://time.certum.pl"
NO_CERT, NO_TOOL, SIGN_FAILED, NOT_VALID = 2, 3, 4, 5


class SignError(Exception):
    def __init__(self, code, text):
        super().__init__(text)
        self.code = code


def cert():
    """The thumbprint from BC_SIGN_CERT (spaces removed), or None. Only 40 hex digits count – a name or a typo would
    let signtool pick some other certificate (/a) or fail late."""
    v = re.sub(r"\s+", "", os.environ.get("BC_SIGN_CERT", ""))
    return v.upper() if re.fullmatch(r"[0-9A-Fa-f]{40}", v) else None


def tool():
    """signtool.exe: BC_SIGNTOOL, the PATH or the newest Windows SDK (x64). -> path or None"""
    own = os.environ.get("BC_SIGNTOOL", "").strip().strip('"')
    if own:
        return own if pathlib.Path(own).is_file() else None
    found = shutil.which("signtool")
    if found:
        return found
    kits = sorted(pathlib.Path(os.environ.get("ProgramFiles(x86)", "")).glob("Windows Kits/10/bin/*/x64/signtool.exe"))
    return str(kits[-1]) if kits else None


def timestamp():
    return os.environ.get("BC_SIGN_TS", "").strip() or TS_DEFAULT


def sign_args(path, thumb=None):
    """The signtool line for one file (a list – no shell, no quoting trouble)."""
    return [tool() or "signtool", "sign", "/sha1", thumb or cert() or "<BC_SIGN_CERT>", "/fd", "sha256",
            "/tr", timestamp(), "/td", "sha256", "/v", str(path)]


def inno_line():
    """For ISCC /Sbcsign=…: the same command with $f for the file (Inno puts the file name in, quoted). The path of
    signtool is quoted with Inno's $q, never a real quote: subprocess passes a real one on as \" and ISCC then splits
    the argument („You may not specify more than one script filename“ – first signed Ship build 04.12.2026)."""
    t = tool() or "signtool"
    return f'$q{t}$q sign /sha1 {cert() or "<BC_SIGN_CERT>"} /fd sha256 /tr {timestamp()} /td sha256 /v $f'


def _run(args):
    return subprocess.run(args, capture_output=True, text=True, errors="replace")


def check(path):
    """signtool verify /pa /v – the Authenticode policy, chain up to a trusted root, time stamp included."""
    t = tool()
    if t is None:
        raise SignError(NO_TOOL, "signtool.exe not found (Windows SDK) – cannot check the signature")
    r = _run([t, "verify", "/pa", "/v", str(path)])
    if r.returncode != 0:
        raise SignError(NOT_VALID, f"signature not valid: {path}\n{r.stdout[-1500:]}{r.stderr[-1500:]}")
    return r.stdout


def sign(path):
    """Sign one file and check it."""
    thumb = cert()
    if thumb is None:
        raise SignError(NO_CERT, "BC_SIGN_CERT not set (SHA-1 thumbprint of the Certum certificate) – nothing signed")
    if tool() is None:
        raise SignError(NO_TOOL, "signtool.exe not found (Windows SDK) – nothing signed")
    if not pathlib.Path(path).is_file():
        raise SignError(SIGN_FAILED, f"no such file: {path}")
    r = _run(sign_args(path, thumb))
    if r.returncode != 0:
        raise SignError(SIGN_FAILED, f"signing failed: {path}\n{r.stdout[-1500:]}{r.stderr[-1500:]}")
    return check(path)


CODE_SIGNING = "1.3.6.1.5.5.7.3.3"
NOT_IN_STORE, NO_KEY, NOT_FOR_CODE, EXPIRED = 6, 7, 8, 9
# Only reads the certificate store (no signtool, no key use): is it there (SimplySign Desktop signed in), with a private
# key, for code signing, still valid? -> one JSON line; nothing about the key itself.
STORE_PS = (r"$c = Get-Item -LiteralPath ('Cert:\CurrentUser\My\' + $env:BC_SIGN_CERT_Q) -ErrorAction SilentlyContinue; "
            r"if (-not $c) { '{}' } else { [pscustomobject]@{ subject = $c.Subject; key = [bool]$c.HasPrivateKey; "
            r"eku = @($c.EnhancedKeyUsageList | ForEach-Object { $_.ObjectId }); "
            r"until = $c.NotAfter.ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ') } | ConvertTo-Json -Compress }")


def _store_lookup(thumb):
    """The certificate with this thumbprint in Cert:\\CurrentUser\\My -> {subject, key, eku, until} or {} (not there)."""
    import json
    r = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", STORE_PS], capture_output=True,
                       text=True, errors="replace", env={**os.environ, "BC_SIGN_CERT_Q": thumb})
    try:
        return json.loads(r.stdout.strip() or "{}")
    except ValueError:
        return {}


def store_check(thumb, lookup=None, now=None):
    """(None, "<subject> · valid until <date>") if the certificate can sign code now, else (exit code, reason)."""
    import datetime
    c = (lookup or _store_lookup)(thumb) or {}
    if not c.get("subject"):
        return NOT_IN_STORE, "certificate not in store – SimplySign signed in?"
    if not c.get("key"):
        return NO_KEY, f"certificate has no private key here – SimplySign signed in? ({c['subject']})"
    eku = c.get("eku") or []
    if isinstance(eku, str):
        eku = [eku]
    if eku and CODE_SIGNING not in eku:   # no EKU list at all = valid for every use (RFC 5280)
        return NOT_FOR_CODE, f"certificate is not for code signing ({c['subject']})"
    try:
        until = datetime.datetime.strptime(c.get("until") or "", "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=datetime.timezone.utc)
    except ValueError:
        return EXPIRED, f"certificate without a valid end date ({c['subject']})"
    if until <= (now or datetime.datetime.now(datetime.timezone.utc)):
        return EXPIRED, f"certificate expired on {until:%Y-%m-%d} ({c['subject']})"
    return None, f"{c['subject']} · valid until {until:%Y-%m-%d}"


def ready(lookup=None):
    """None if signing can start, else the reason (for the Ship build's first check, before anything is built)."""
    code, why = ready_code(lookup)
    return None if code is None else why


def ready_code(lookup=None):
    """(None, certificate line) or (exit code, reason): thumbprint named, signtool there, certificate usable."""
    if cert() is None:
        return NO_CERT, "BC_SIGN_CERT not set (SHA-1 thumbprint of the Certum certificate)"
    if tool() is None:
        return NO_TOOL, "signtool.exe not found (Windows SDK)"
    return store_check(cert(), lookup)


def main(argv):
    if argv[:1] == ["--inno"]:
        print(inno_line())
        return 0
    if argv[:1] == ["--ready"]:
        code, line = ready_code()
        print(line)
        return code or 0
    only_check = argv[:1] == ["--check"]
    files = argv[1:] if only_check else argv
    if not files:
        print(__doc__)
        return 1
    try:
        for f in files:
            (check if only_check else sign)(f)
            print(("valid: " if only_check else "signed: ") + str(f))
    except SignError as e:
        print(e, file=sys.stderr)
        return e.code
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
