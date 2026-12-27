#!/usr/bin/env python3
"""Génère schema.js : toutes les questions debconf de l'installeur Debian.

Télécharge les udebs de debian-installer depuis le miroir officiel, extrait le
fichier DEBIAN/templates de chacun et produit un index
  question -> {t: type, c: [choix] | null, p: paquet}
utilisé par le validateur de la page (aucune exécution côté serveur).

Usage : python3 -I tools/build-schema.py [suite] [arch]  (défaut : trixie amd64)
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

# Questions préseedables appartenant à des paquets .deb (hors installeur).
EXTRA = {
    "tasksel/first": {"t": "multiselect", "c": None, "p": "tasksel", "o": "tasksel"},
    "popularity-contest/participate": {"t": "boolean", "c": None, "p": "popularity-contest", "o": "popularity-contest"},
}


# Questions qui doivent impérativement figurer dans le schéma (contrôle de complétude).
SENTINELS = [
    "debian-installer/locale", "keyboard-configuration/xkb-keymap", "netcfg/get_hostname",
    "mirror/country", "mirror/http/hostname", "passwd/username", "time/zone",
    "partman-auto/method", "partman-auto/choose_recipe", "partman/confirm",
    "partman-lvm/confirm", "grub-installer/bootdev", "pkgsel/include",
    "finish-install/reboot_in_progress", "partman-lvm/confirm_nooverwrite",
]


def fetch(url):
    """Télécharge via curl : sur certains réseaux, urllib se fait couper (reset)
    sur des fichiers que curl récupère sans problème."""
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
    """Lit l'archive ar d'un .udeb et renvoie le contenu de ./templates, ou None."""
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
    """Découpe une liste debconf « a, b\\, c » en respectant les virgules échappées."""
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
        # Les listes calculées à l'exécution (${CHOICES}) ne sont pas vérifiables.
        choices = split_choices(raw) if raw and "${" not in raw else None
        yield q, {"t": t, "c": choices, "p": pkg}


def main():
    pkgs = list(packages())
    print(f"{len(pkgs)} udebs à analyser", file=sys.stderr)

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

    # Deuxième source : l'exemple officiel. Certaines questions (ex.
    # partman-lvm/confirm_nooverwrite) sont créées par le code de partman et
    # n'existent dans aucun fichier templates, mais sont documentées ici.
    example = fetch(f"https://www.debian.org/releases/{SUITE}/example-preseed.txt").decode()
    documented = 0
    for m in re.finditer(r"^#?\s*(\S+)\s+(\S+/\S+)\s+(string|boolean|select|multiselect|password|note)\b", example, re.M):
        owner, q, t = m.groups()
        if q not in schema:
            schema[q] = {"t": t, "c": None, "p": "example-preseed", "o": owner}
            documented += 1
    print(f"{documented} questions ajoutées depuis example-preseed.txt", file=sys.stderr)

    # Un schéma troué ferait passer des fautes pour des « questions inconnues » : on refuse.
    missing = [q for q in SENTINELS if q not in schema]
    if failed or missing:
        sys.exit(f"Échec : paquets non lus {failed}, questions clés absentes {missing}")

    with open(OUT, "w") as out:
        out.write(f"// Généré par tools/build-schema.py ({SUITE}/{ARCH}) — ne pas éditer.\n")
        out.write("window.PRESEED_SCHEMA = ")
        json.dump({"suite": SUITE, "arch": ARCH, "questions": dict(sorted(schema.items()))},
                  out, ensure_ascii=False, separators=(",", ":"))
        out.write(";\n")
    print(f"{len(schema)} questions -> {os.path.normpath(OUT)}", file=sys.stderr)


if __name__ == "__main__":
    main()
