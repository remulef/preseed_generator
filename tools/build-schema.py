#!/usr/bin/env python3
"""Generates schema.js: every debconf question of the Debian installer.

Downloads the debian-installer udebs from the official mirror, extracts the
DEBIAN/templates file of each one and builds an index
  question -> {t: type, c: [choices] | null, p: package}
used by the page's validator (no server-side execution), plus the value lists
of the form menus: supported locales (localechooser), time zones (tzdata) and
mirrors (choose-mirror's Mirrors.masterlist) and tasksel tasks (tasksel-data).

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
# Names apt can install, for the "unknown package" check: loaded by the page only when needed.
PKG_OUT = os.path.join(os.path.dirname(OUT), "packages.js")
# Library families nobody adds by hand (Rust crates and their features alone are half the archive):
# left out of the list, and the validator does not judge names that match.
PKG_SKIP = r"^(librust-|golang-github-|golang-gopkg-|golang-golang-x-|libghc-|r-cran-|r-bioc-|node-)|\+"

# Preseedable questions owned by .deb packages (outside the installer).
EXTRA = {
    "tasksel/first": {"t": "multiselect", "c": None, "p": "tasksel", "o": "tasksel"},
    "popularity-contest/participate": {"t": "boolean", "c": None, "p": "popularity-contest", "o": "popularity-contest"},
}


# Most-used zone of the countries where zone.tab's first zone is not.
MAIN_ZONE = {"BR": "America/Sao_Paulo", "CA": "America/Toronto", "AU": "Australia/Sydney", "RU": "Europe/Moscow"}


# Questions whose choice labels are kept (the form shows them as a menu).
LABELLED = {"keyboard-configuration/xkb-keymap"}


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


def index(component):
    """Parses a Packages.xz index: yields (name, Filename)."""
    raw = lzma.decompress(fetch(f"{MIRROR}/dists/{SUITE}/main/{component}/Packages.xz"))
    for block in raw.decode().split("\n\n"):
        fields = dict(l.split(": ", 1) for l in block.splitlines() if ": " in l and not l.startswith(" "))
        if fields.get("Package"):
            yield fields["Package"], fields["Filename"]


def archive_names():
    """Every package name of the archive (all components) plus the virtual names they provide."""
    names = set()
    for comp in ("main", "contrib", "non-free-firmware", "non-free"):
        raw = lzma.decompress(fetch(f"{MIRROR}/dists/{SUITE}/{comp}/binary-{ARCH}/Packages.xz")).decode()
        names.update(re.findall(r"^Package: (\S+)", raw, re.M))
        for line in re.findall(r"^Provides: (.+)", raw, re.M):
            names.update(p.split()[0] for p in line.split(","))
    names = {n for n in names if not re.search(PKG_SKIP, n)}
    if len(names) < 40000:
        sys.exit(f"Package list too short: {len(names)}")
    return sorted(names)


def packages():
    for name, path in index(f"debian-installer/binary-{ARCH}"):
        if "-modules-" not in name and not name.startswith("kernel-image"):
            yield name, path


def ar_member(deb, prefix):
    """Returns the tar archive of a .deb/.udeb member (control.tar*, data.tar*), or None."""
    pos = 8  # magic "!<arch>\n"
    while pos < len(deb):
        name = deb[pos:pos + 16].decode().strip().rstrip("/")
        size = int(deb[pos + 48:pos + 58])
        data = deb[pos + 60:pos + 60 + size]
        pos += 60 + size + (size % 2)
        if name.startswith(prefix):
            return tarfile.open(fileobj=io.BytesIO(data))
    return None


def read_file(deb, member, path):
    """Content of one file of a .deb, or None."""
    with ar_member(deb, member) as tar:
        for m in tar.getmembers():
            if m.name.lstrip("./") == path:
                return tar.extractfile(m).read().decode("utf-8", "replace")
    return None


def control_templates(deb):
    return read_file(deb, "control.tar", "templates")


def lists(udebs):
    """Value lists for the form's menus and the validator, taken from the very files
    the installer reads: localechooser ignores a preseeded locale missing from
    /etc/SUPPORTED-short, tzsetup offers the tzdata zones."""
    sup = read_file(fetch(f"{MIRROR}/{udebs['localechooser']}"), "data.tar", "etc/SUPPORTED-short")
    locales = sorted(l for l in sup.split() if l.endswith(".UTF-8"))
    debs = dict(index("binary-all"))
    tz = fetch(f"{MIRROR}/{debs['tzdata']}")
    zones, main = {}, {}
    for tab in ("usr/share/zoneinfo/zone1970.tab", "usr/share/zoneinfo/zone.tab"):
        for line in read_file(tz, "data.tar", tab).splitlines():
            if line and not line.startswith("#"):
                cc, _, name = line.split("\t")[:3]
                zones.setdefault(name, set()).update(cc.split(","))
                # Suggested zone of a country: the first one zone.tab lists for it
                # (the installer itself asks when a country has several).
                if tab.endswith("/zone.tab"):
                    main.setdefault(cc, name)
    # zone.tab follows geography, not population: for these countries its first
    # zone is an island or an edge (Noronha, St Johns, Lord Howe, Kaliningrad).
    main.update(MAIN_ZONE)
    zones = [[z, ",".join(sorted(c))] for z, c in sorted(zones.items())]
    mirrors = mirror_list(udebs["choose-mirror"])
    # tasksel/first: the task names tasksel-data defines.
    desc = read_file(fetch(f"{MIRROR}/{debs['tasksel-data']}"), "data.tar", "usr/share/tasksel/descs/debian-tasks.desc")
    tasks = sorted(re.findall(r"^Task: (\S+)", desc, re.M))
    if len(locales) < 100 or len(zones) < 300 or len(mirrors) < 100 or "ssh-server" not in tasks:
        sys.exit(f"Lists too short: {len(locales)} locales, {len(zones)} zones, {len(mirrors)} mirrors, {len(tasks)} tasks")
    return {"locales": locales, "zones": zones, "tzmain": main, "mirrors": mirrors, "tasks": tasks}


def mirror_list(udeb_path):
    """HTTP mirrors carrying ARCH, from the Mirrors.masterlist of the choose-mirror source:
    the very list the installer offers in its mirror menu. [host, country code,
    country, location, directory], deb.debian.org first."""
    src = fetch(f"{MIRROR}/{udeb_path.rsplit('_', 1)[0]}.tar.xz")
    with tarfile.open(fileobj=io.BytesIO(src)) as tar:
        member = next(m for m in tar.getmembers() if m.name.endswith("/Mirrors.masterlist"))
        text = tar.extractfile(member).read().decode("utf-8", "replace")
    out = []
    for block in text.split("\n\n"):
        f = {}
        for line in block.splitlines():
            if ": " in line:
                k, v = line.split(": ", 1)
                f.setdefault(k, v.strip())
        if "Archive-http" not in f or ARCH not in f.get("Archive-architecture", "").split():
            continue
        if f["Site"] == "deb.debian.org":
            out.insert(0, [f["Site"], "", "", "", f["Archive-http"]])
        elif f.get("Type") != "GeoDNS" and "Country" in f:   # GeoDNS: cloud-only entries
            cc, _, country = f["Country"].partition(" ")
            out.append([f["Site"], cc, country, f.get("Location", ""), f["Archive-http"]])
    if not out or out[0][0] != "deb.debian.org":
        sys.exit("Mirror list: deb.debian.org missing")
    out[1:] = sorted(out[1:], key=lambda m: (m[2], m[3], m[0]))
    return out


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
        entry = {"t": t, "c": choices, "p": pkg}
        # Menu labels (English and French) for the questions the form shows as a list.
        if q in LABELLED and choices:
            for key, field in (("l", "Choices"), ("lfr", "Choices-fr.UTF-8")):
                labels = split_choices(f.get(field, ""))
                if len(labels) == len(choices):
                    entry[key] = labels
        yield q, entry


def main():
    pkgs = list(packages())
    extra_lists = lists(dict(pkgs))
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
    if "l" not in schema.get("keyboard-configuration/xkb-keymap", {}):
        missing.append("keyboard-configuration/xkb-keymap labels")
    if failed or missing:
        sys.exit(f"Failed: unread packages {failed}, missing key questions {missing}")

    with open(OUT, "w") as out:
        out.write(f"// Generated by tools/build-schema.py ({SUITE}/{ARCH}), do not edit.\n")
        out.write("window.PRESEED_SCHEMA = ")
        json.dump({"suite": SUITE, "arch": ARCH, "questions": dict(sorted(schema.items())), **extra_lists},
                  out, ensure_ascii=False, separators=(",", ":"))
        out.write(";\n")
    print(f"{len(schema)} questions -> {os.path.normpath(OUT)}", file=sys.stderr)
    names = archive_names()
    with open(PKG_OUT, "w") as out:
        out.write(f"// Generated by tools/build-schema.py ({SUITE}/{ARCH}), do not edit.\n")
        out.write("window.PRESEED_PACKAGES = " + json.dumps("\n".join(names)) + ";\n")
        out.write("window.PRESEED_PACKAGES_SKIP = " + json.dumps(PKG_SKIP) + ";\n")
    print(f"{len(names)} package names -> {os.path.normpath(PKG_OUT)}", file=sys.stderr)


if __name__ == "__main__":
    main()
