#!/usr/bin/env bash
# Teste la bulle « Injecter le preseed dans une ISO Debian » de la page :
#   1. lit ses commandes dans index.html (étapes 1 à 3, mot pour mot) ;
#   2. les exécute dans un conteneur Debian (xorriso, cpio, gzip), rien n'est installé sur la machine ;
#   3. démarre l'ISO obtenue dans QEMU comme un vrai CD (sans -kernel) et vérifie le système en SSH.
# Usage : tests/iso-test.sh debian-13.x.x-amd64-netinst.iso [preseed, défaut tests/t2-guided.cfg]
#         UEFI=1 tests/iso-test.sh …   pour démarrer l'ISO en UEFI (menu GRUB) au lieu du BIOS.
#         BUILD_ONLY=1 …  s'arrête après la construction de l'ISO ; BOOT_ONLY=1 … démarre l'ISO déjà construite.
set -euo pipefail
cd "$(dirname "$0")/.."
ISO_IN=$(realpath "${1:?Usage : $0 netinst.iso [preseed.cfg]}")
CFG=${2:-tests/t2-guided.cfg}
NAME=t7-iso$([[ ${UEFI:-0} == 1 ]] && echo -uefi || true)
OUT=${XDG_CACHE_HOME:-$HOME/.cache}/preseed-test/tests/$NAME
WORK=$OUT/work
# Clé jetable gardée dans le dossier de travail, pour pouvoir démarrer plus tard (BOOT_ONLY=1).
KEYDIR=$OUT/key
if [[ ${BOOT_ONLY:-0} != 1 ]]; then
rm -rf "$WORK" "$KEYDIR"; mkdir -p "$WORK" "$KEYDIR"
ssh-keygen -q -t ed25519 -N '' -C preseed-test -f "$KEYDIR/id"
sed "s|@SSH_PUBKEY@|$(cat "$KEYDIR/id.pub")|" "$CFG" > "$WORK/preseed.cfg"
# Les commandes de la bulle utilisent ce nom de fichier.
ln "$ISO_IN" "$WORK/debian-13-amd64-netinst.iso" 2>/dev/null || cp "$ISO_IN" "$WORK/debian-13-amd64-netinst.iso"

# Commandes de la bulle, extraites de la page (tout sauf l'écriture sur clé USB).
python3 -I - index.html > "$WORK/steps.sh" <<'EOF'
import html, re, sys
page = open(sys.argv[1], encoding='utf-8').read()
box = re.search(r'<span class="tipbox".*?</span>\s*</p>', page, re.S).group(0)
cmds = [html.unescape(c) for c in re.findall(r'<code class="cmd">(.*?)</code>', box, re.S)]
cmds = [c for c in cmds if not c.startswith('sudo dd')]
if len(cmds) != 3: sys.exit(f'3 commandes attendues dans la bulle, {len(cmds)} trouvées')
print('\n'.join(cmds))
EOF
echo ">> Commandes de la bulle :"; sed 's/^/   /' "$WORK/steps.sh"

ENGINE=$(command -v podman || command -v docker) || { echo "podman ou docker requis" >&2; exit 1; }
echo ">> Exécution dans un conteneur Debian"
"$ENGINE" run --rm -v "$WORK:/w:Z" -w /w docker.io/library/debian:trixie sh -euc '
  apt-get update -qq && apt-get install -yqq --no-install-recommends xorriso cpio gzip >/dev/null
  sh -eux steps.sh'
[[ -s $WORK/debian-13-preseed.iso ]] || { echo "ÉCHEC : l'ISO n'a pas été produite." >&2; exit 1; }
ls -l "$WORK/debian-13-preseed.iso"
[[ ${BUILD_ONLY:-0} == 1 ]] && exit 0
fi

cat tests/lib.sh tests/t7-iso.check > "$KEYDIR/check"
RUN=$OUT HEADLESS=1 BOOT_ISO=$WORK/debian-13-preseed.iso CHECK=$KEYDIR/check \
  SSH_KEY=$KEYDIR/id SSH_USER=debian ./test-preseed.sh 20G 2>&1 | tee "$OUT.txt"
grep -q '>> RÉUSSITE' "$OUT.txt"
