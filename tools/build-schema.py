#!/usr/bin/env python3
"""Generates schema.js: every debconf question of the Debian installer.

Downloads the debian-installer udebs from the official mirror, extracts the
DEBIAN/templates file of each one and builds an index
  question -> {t: type, c: [choices] | null, p: package}
used by the page's validator (no server-side execution).

Usage: python3 -I tools/build-schema.py [suite] [arch]  (default: trixie amd64)
"""
import io
import json
import lzma
import os
import sys
import tarfile
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor

SUITE = sys.argv[1] if len(sys.argv) > 1 else "trixie"
ARCH = sys.argv[2] if len(sys.argv) > 2 else "amd64"
MIRROR = "https://deb.debian.org/debian"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "schema.js")

# Preseedable questions owned by .deb packages (outside the installer).
EXTRA = {
    "tasksel/first": {"t": "multiselect", "c": None, "p": "tasksel", "o": "tasksel"},
    "popularity-contest/participate": {"t": "boolean", "c": None, "p": "popularity-contest", "o": "popularity-contest"},
}


# Questions that must be in the schema (completeness check).
SENTINELS = [
    "debian-installer/locale", "keyboard-configuration/xkb-keymap", "netcfg/get_hostname",
    "mirror/country", "mirror/http/hostname", "passwd/username", "time/zone",
    "partman-auto/method", "partman-auto/choose_recipe", "partman/confirm",
    "partman-lvm/confirm", "grub-installer/bootdev", "pkgsel/include",
    "finish-install/reboot_in_progress", "partman-lvm/confirm_nooverwrite",
]


def fetch(url):
    """Downloads with curl: on some networks urllib gets reset on files
    that curl fetches without trouble."""
    return subprocess.run(["curl", "-fsSL", "--retry", "5", "--retry-all-errors", url],
                          check=True, capture_output=True).stdout


def packages():
    raw = lzma.decompress(fetch(f"{MIRROR}/dists/{SUITE}/main/debian-installer/binary-{ARCH}/Packages.xz"))
    for block in raw.decode().split("\n\n"):
        fields = dict(l.split(": ", 1) for l in block.splitlines() if ": " in l and not l.startswith(" "))
        name = fields.get("Package", "")
        if name and "-modules-" not in name and not name.startswith("kernel-image"):
            yield name, fields["Filename"]


def control_templates(deb):
    """Reads the ar archive of a .udeb and returns the content of ./templates, or None."""
    pos = 8  # magie "!<arch>\n"
    while pos < len(deb):
        name = deb[pos:pos + 16].decode().strip().rstrip("/")
        size = int(deb[pos + 48:pos + 58])
        data = deb[pos + 60:pos + 60 + size]
        pos += 60 + size + (size % 2)
        if name.startswith("control.tar"):
            with tarfile.open(fileobj=io.BytesIO(data)) as tar:
                for m in tar.getmembers():
                    if m.name.lstrip("./") == "templates":
                        return tar.extractfile(m).read().decode("utf-8", "replace")
    return None


def split_choices(s):
    """Splits a debconf list "a, b\\, c", honouring escaped commas."""
    out, cur, esc = [], "", False
    for ch in s:
        if esc:
            cur += ch
            esc = False
        elif ch == "\\":
            esc = True
        elif ch == ",":
            out.append(cur.strip())
            cur = ""
        else:
            cur += ch
    out.append(cur.strip())
    return [c for c in out if c]


def parse_templates(text, pkg):
    for block in text.split("\n\n"):
        f = {}
        for line in block.splitlines():
            if line and not line[0].isspace() and ":" in line:
                k, v = line.split(":", 1)
                f[k] = v.strip()
        q, t = f.get("Template"), f.get("Type")
        if not q or not t:
            continue
        raw = f.get("Choices-C") or f.get("Choices")
        # Lists computed at run time (${CHOICES}) cannot be checked.
        choices = split_choices(raw) if raw and "${" not in raw else None
        yield q, {"t": t, "c": choices, "p": pkg}


def main():
    pkgs = list(packages())
    print(f"{len(pkgs)} udebs to scan", file=sys.stderr)

    def work(item):
        name, path = item
        try:
            text = control_templates(fetch(f"{MIRROR}/{path}"))
        except Exception as e:
            failed.append(name)
            print(f"  ! {name}: {e}", file=sys.stderr)
            return []
        return list(parse_templates(text, name)) if text else []

    schema, failed = {}, []
    with ThreadPoolExecutor(4) as pool:
        for result in pool.map(work, pkgs):
            schema.update(result)
    schema.update(EXTRA)

    # Second source: the official example. Some questions (e.g.
    # partman-lvm/confirm_nooverwrite) are created by partman's code and
    # exist in no templates file, but are documented there.
    example = fetch(f"https://www.debian.org/releases/{SUITE}/example-preseed.txt").decode()
    documented = 0
    for m in re.finditer(r"^#?\s*(\S+)\s+(\S+/\S+)\s+(string|boolean|select|multiselect|password|note)\b", example, re.M):
        owner, q, t = m.groups()
        if q not in schema:
            schema[q] = {"t": t, "c": None, "p": "example-preseed", "o": owner}
            documented += 1
    print(f"{documented} questions added from example-preseed.txt", file=sys.stderr)

    # A schema with holes would pass typos off as "unknown questions": refuse it.
    missing = [q for q in SENTINELS if q not in schema]
    if failed or missing:
        sys.exit(f"Failed: unread packages {failed}, missing key questions {missing}")

    with open(OUT, "w") as out:
        out.write(f"// Generated by tools/build-schema.py ({SUITE}/{ARCH}), do not edit.\n")
        out.write("window.PRESEED_SCHEMA = ")
        json.dump({"suite": SUITE, "arch": ARCH, "questions": dict(sorted(schema.items()))},
                  out, ensure_ascii=False, separators=(",", ":"))
        out.write(";\n")
    print(f"{len(schema)} questions -> {os.path.normpath(OUT)}", file=sys.stderr)


if __name__ == "__main__":
    main()
