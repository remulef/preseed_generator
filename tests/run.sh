#!/usr/bin/env bash
# Installs each test preseed in QEMU, headless, and checks the system over SSH
# with tests/<name>.check (preceded by tests/lib.sh). See tests/README.md.
# Usage: tests/run.sh [test_name ...]   (default: all)
# T5 (air-gapped) needs the Debian 13 DVD-1 ISO: DVD_ISO=path (otherwise the test is skipped).
# T6 (internal mirror) starts an apt-cacher-ng container (podman or docker) on 127.0.0.1:3142.
# Logs in ~/.cache/preseed-test/tests/
set -euo pipefail
cd "$(dirname "$0")/.."

ALL=(t1-ndisks t2-guided t3-luks-cis t4-static-uefi t5-airgap-dvd t6-mirror t8-hashed)
# name: number of disks, size of each disk, UEFI firmware, LUKS passphrase to type at boot
declare -A DISKS=([t1-ndisks]=3 [t2-guided]=1 [t3-luks-cis]=1 [t4-static-uefi]=1 [t5-airgap-dvd]=1 [t6-mirror]=1 [t8-hashed]=1)
declare -A SIZE=([t1-ndisks]=16G [t2-guided]=20G [t3-luks-cis]=40G [t4-static-uefi]=20G [t5-airgap-dvd]=40G [t6-mirror]=20G [t8-hashed]=20G)
declare -A AIRGAP=([t5-airgap-dvd]=1 [t6-mirror]=1)   # VM without outside access
declare -A NEEDS_DVD=([t5-airgap-dvd]=1)              # install from $DVD_ISO
# Internal mirror: the VM's only network path, 10.0.2.100:3142 -> the host's apt-cacher-ng.
declare -A GUESTFWD=([t6-mirror]=10.0.2.100:3142=127.0.0.1:3142)
declare -A UEFI=([t4-static-uefi]=1)
declare -A LUKS=([t3-luks-cis]=testluks)

OUT=${XDG_CACHE_HOME:-$HOME/.cache}/preseed-test/tests
mkdir -p "$OUT"
KEYDIR=$(mktemp -d)
ENGINE=$(command -v podman || command -v docker || true)
ACNG_CACHE=${XDG_CACHE_HOME:-$HOME/.cache}/preseed-test/acng
cleanup() { rm -rf "$KEYDIR"; [[ -n $ENGINE ]] && "$ENGINE" rm -f preseed-test-acng >/dev/null 2>&1 || true; }
trap cleanup EXIT
ssh-keygen -q -t ed25519 -N '' -C preseed-test -f "$KEYDIR/id"   # throwaway key, never stored

tests=("$@")
[[ ${#tests[@]} -gt 0 ]] || tests=("${ALL[@]}")
declare -A RESULT
for t in "${tests[@]}"; do
  iso=
  if [[ ${NEEDS_DVD[$t]:-0} == 1 ]]; then
    if [[ ! -f ${DVD_ISO:-} ]]; then echo "=============== $t skipped: DVD_ISO not given"; RESULT[$t]=SKIPPED; continue; fi
    iso=$DVD_ISO
  fi
  if [[ -n ${GUESTFWD[$t]:-} ]]; then
    [[ -n $ENGINE ]] || { echo "=============== $t: podman or docker required"; RESULT[$t]=FAILED; continue; }
    echo ">> Internal mirror: apt-cacher-ng container (127.0.0.1:3142, cache $ACNG_CACHE)"
    mkdir -p "$ACNG_CACHE"; chmod 777 "$ACNG_CACHE"
    "$ENGINE" build -q -t preseed-test-acng tests/acng >/dev/null
    "$ENGINE" rm -f preseed-test-acng >/dev/null 2>&1 || true
    "$ENGINE" run -d --name preseed-test-acng --read-only --tmpfs /tmp --cap-drop ALL \
      --security-opt no-new-privileges -p 127.0.0.1:3142:3142 -v "$ACNG_CACHE:/var/cache/apt-cacher-ng:Z" preseed-test-acng >/dev/null
    for _ in {1..20}; do curl -fs -o /dev/null http://127.0.0.1:3142/deb.debian.org/debian/dists/trixie/Release && break; sleep 1; done
    curl -fs -o /dev/null http://127.0.0.1:3142/deb.debian.org/debian/dists/trixie/Release || { echo "FAILED: the internal mirror does not answer"; RESULT[$t]=FAILED; continue; }
    acng_before=$(find "$ACNG_CACHE" -name '*.deb' | wc -l)
  fi
  cfg=$KEYDIR/$t.cfg
  sed "s|@SSH_PUBKEY@|$(cat "$KEYDIR/id.pub")|" "tests/$t.cfg" > "$cfg"
  cat tests/lib.sh "tests/$t.check" > "$KEYDIR/$t.check"
  echo "=============== $t (${DISKS[$t]} disk(s) of ${SIZE[$t]})"
  node tools/lint.js "$cfg" | head -1
  if RUN=$OUT/$t HEADLESS=1 DISKS=${DISKS[$t]} UEFI=${UEFI[$t]:-0} LUKS_PASS=${LUKS[$t]:-} AIRGAP=${AIRGAP[$t]:-0} GUESTFWD=${GUESTFWD[$t]:-} ISO=$iso \
       CHECK=$KEYDIR/$t.check SSH_KEY=$KEYDIR/id SSH_USER=debian \
       ./test-preseed.sh "$cfg" "${SIZE[$t]}" 2>&1 | tee "$OUT/$t.txt"; then
    grep -q '>> SUCCESS' "$OUT/$t.txt" && RESULT[$t]=OK || RESULT[$t]=FAILED
    if [[ -n ${GUESTFWD[$t]:-} ]]; then   # host side: the packages really went through the mirror
      # apt-cacher-ng stores the known Debian mirrors under debrep/ and security under secdeb/.
      main=$(find "$ACNG_CACHE" -name '*.deb' 2>/dev/null | wc -l)
      sec=$(find "$ACNG_CACHE" -path '*trixie-security*' -name 'InRelease' 2>/dev/null | wc -l)
      echo ">> Internal mirror: $main .deb packages cached ($(( main - acng_before )) new), security index: $sec" | tee -a "$OUT/$t.txt"
      [[ $main -gt 50 && $sec -gt 0 ]] || { echo "FAILED: the internal mirror did not serve the install" | tee -a "$OUT/$t.txt"; RESULT[$t]=FAILED; }
      "$ENGINE" rm -f preseed-test-acng >/dev/null
    fi
  else
    RESULT[$t]=FAILED
  fi
done

echo "=============== Summary"
rc=0
for t in "${tests[@]}"; do
  echo "${RESULT[$t]}  $t"
  [[ ${RESULT[$t]} == OK || ${RESULT[$t]} == SKIPPED ]] || rc=1
done
exit $rc
