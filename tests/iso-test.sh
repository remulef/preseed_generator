#!/usr/bin/env bash
# Tests the page's "Inject the preseed into a Debian ISO" tooltip:
#   1. reads its commands from index.html (steps 1 to 3, word for word);
#   2. runs them in a Debian container (xorriso, cpio, gzip), nothing is installed on the machine;
#   3. boots the resulting ISO in QEMU like a real CD (no -kernel) and checks the system over SSH.
# Usage: tests/iso-test.sh debian-13.x.x-amd64-netinst.iso [preseed, default tests/t2-guided.cfg]
#        UEFI=1 tests/iso-test.sh …   to boot the ISO with UEFI (GRUB menu) instead of BIOS.
#        BUILD_ONLY=1 …  stops after building the ISO; BOOT_ONLY=1 … boots the ISO already built.
set -euo pipefail
cd "$(dirname "$0")/.."
ISO_IN=$(realpath "${1:?Usage: $0 netinst.iso [preseed.cfg]}")
CFG=${2:-tests/t2-guided.cfg}
NAME=t7-iso$([[ ${UEFI:-0} == 1 ]] && echo -uefi || true)
OUT=${XDG_CACHE_HOME:-$HOME/.cache}/preseed-test/tests/$NAME
WORK=$OUT/work
# Throwaway key kept in the work folder, so the ISO can be booted later (BOOT_ONLY=1).
KEYDIR=$OUT/key
if [[ ${BOOT_ONLY:-0} != 1 ]]; then
rm -rf "$WORK" "$KEYDIR"; mkdir -p "$WORK" "$KEYDIR"
ssh-keygen -q -t ed25519 -N '' -C preseed-test -f "$KEYDIR/id"
sed "s|@SSH_PUBKEY@|$(cat "$KEYDIR/id.pub")|" "$CFG" > "$WORK/preseed.cfg"
# The tooltip's commands use this file name.
ln "$ISO_IN" "$WORK/debian-13-amd64-netinst.iso" 2>/dev/null || cp "$ISO_IN" "$WORK/debian-13-amd64-netinst.iso"

# The tooltip's commands, extracted from the page (all but writing to a USB stick).
python3 -I - index.html > "$WORK/steps.sh" <<'EOF'
import html, re, sys
page = open(sys.argv[1], encoding='utf-8').read()
box = re.search(r'<span class="tipbox".*?</span>\s*</p>', page, re.S).group(0)
cmds = [html.unescape(c) for c in re.findall(r'<code class="cmd">(.*?)</code>', box, re.S)]
cmds = [c for c in cmds if not c.startswith('sudo dd')]
if len(cmds) != 3: sys.exit(f'3 commands expected in the tooltip, found {len(cmds)}')
print('\n'.join(cmds))
EOF
echo ">> Tooltip commands:"; sed 's/^/   /' "$WORK/steps.sh"

ENGINE=$(command -v podman || command -v docker) || { echo "podman or docker required" >&2; exit 1; }
echo ">> Running in a Debian container"
"$ENGINE" run --rm -v "$WORK:/w:Z" -w /w docker.io/library/debian:trixie sh -euc '
  apt-get update -qq && apt-get install -yqq --no-install-recommends xorriso cpio gzip >/dev/null
  sh -eux steps.sh'
[[ -s $WORK/debian-13-preseed.iso ]] || { echo "FAILED: the ISO was not produced." >&2; exit 1; }
ls -l "$WORK/debian-13-preseed.iso"
[[ ${BUILD_ONLY:-0} == 1 ]] && exit 0
fi

cat tests/lib.sh tests/t7-iso.check > "$KEYDIR/check"
RUN=$OUT HEADLESS=1 BOOT_ISO=$WORK/debian-13-preseed.iso CHECK=$KEYDIR/check \
  SSH_KEY=$KEYDIR/id SSH_USER=debian ./test-preseed.sh 20G 2>&1 | tee "$OUT.txt"
grep -q '>> SUCCESS' "$OUT.txt"
