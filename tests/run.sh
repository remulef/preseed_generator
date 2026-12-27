#!/usr/bin/env bash
# Installe chaque preseed de test dans QEMU sans écran et vérifie le système en SSH
# avec tests/<nom>.check (précédé de tests/lib.sh).
# Usage : tests/run.sh [nom_du_test ...]   (défaut : tous)
# T5 (airgap) a besoin de l'ISO DVD-1 de Debian 13 : DVD_ISO=chemin (sinon le test est ignoré).
# T6 (miroir interne) lance un conteneur apt-cacher-ng (podman ou docker) sur 127.0.0.1:3142.
# Journaux dans ~/.cache/preseed-test/tests/
set -euo pipefail
cd "$(dirname "$0")/.."

ALL=(t1-ndisks t2-guided t3-luks-cis t4-static-uefi t5-airgap-dvd t6-mirror t8-hashed)
# nom : nombre de disques, taille de chaque disque, firmware UEFI, phrase LUKS à taper au démarrage
declare -A DISKS=([t1-ndisks]=3 [t2-guided]=1 [t3-luks-cis]=1 [t4-static-uefi]=1 [t5-airgap-dvd]=1 [t6-mirror]=1 [t8-hashed]=1)
declare -A SIZE=([t1-ndisks]=16G [t2-guided]=20G [t3-luks-cis]=40G [t4-static-uefi]=20G [t5-airgap-dvd]=40G [t6-mirror]=20G [t8-hashed]=20G)
declare -A AIRGAP=([t5-airgap-dvd]=1 [t6-mirror]=1)   # VM sans accès extérieur
declare -A NEEDS_DVD=([t5-airgap-dvd]=1)              # installation depuis $DVD_ISO
# Miroir interne : seul chemin réseau de la VM, 10.0.2.100:3142 -> apt-cacher-ng de l'hôte.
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
ssh-keygen -q -t ed25519 -N '' -C preseed-test -f "$KEYDIR/id"   # clé jetable, jamais stockée

tests=("$@")
[[ ${#tests[@]} -gt 0 ]] || tests=("${ALL[@]}")
declare -A RESULT
for t in "${tests[@]}"; do
  iso=
  if [[ ${NEEDS_DVD[$t]:-0} == 1 ]]; then
    if [[ ! -f ${DVD_ISO:-} ]]; then echo "=============== $t ignoré : DVD_ISO non fourni"; RESULT[$t]=IGNORÉ; continue; fi
    iso=$DVD_ISO
  fi
  if [[ -n ${GUESTFWD[$t]:-} ]]; then
    [[ -n $ENGINE ]] || { echo "=============== $t : podman ou docker requis"; RESULT[$t]=ÉCHEC; continue; }
    echo ">> Miroir interne : conteneur apt-cacher-ng (127.0.0.1:3142, cache $ACNG_CACHE)"
    mkdir -p "$ACNG_CACHE"; chmod 777 "$ACNG_CACHE"
    "$ENGINE" build -q -t preseed-test-acng tests/acng >/dev/null
    "$ENGINE" rm -f preseed-test-acng >/dev/null 2>&1 || true
    "$ENGINE" run -d --name preseed-test-acng --read-only --tmpfs /tmp --cap-drop ALL \
      --security-opt no-new-privileges -p 127.0.0.1:3142:3142 -v "$ACNG_CACHE:/var/cache/apt-cacher-ng:Z" preseed-test-acng >/dev/null
    for _ in {1..20}; do curl -fs -o /dev/null http://127.0.0.1:3142/deb.debian.org/debian/dists/trixie/Release && break; sleep 1; done
    curl -fs -o /dev/null http://127.0.0.1:3142/deb.debian.org/debian/dists/trixie/Release || { echo "ÉCHEC : le miroir interne ne répond pas"; RESULT[$t]=ÉCHEC; continue; }
    acng_before=$(find "$ACNG_CACHE" -name '*.deb' | wc -l)
  fi
  cfg=$KEYDIR/$t.cfg
  sed "s|@SSH_PUBKEY@|$(cat "$KEYDIR/id.pub")|" "tests/$t.cfg" > "$cfg"
  cat tests/lib.sh "tests/$t.check" > "$KEYDIR/$t.check"
  echo "=============== $t (${DISKS[$t]} disque(s) de ${SIZE[$t]})"
  node tools/lint.js "$cfg" | head -1
  if RUN=$OUT/$t HEADLESS=1 DISKS=${DISKS[$t]} UEFI=${UEFI[$t]:-0} LUKS_PASS=${LUKS[$t]:-} AIRGAP=${AIRGAP[$t]:-0} GUESTFWD=${GUESTFWD[$t]:-} ISO=$iso \
       CHECK=$KEYDIR/$t.check SSH_KEY=$KEYDIR/id SSH_USER=debian \
       ./test-preseed.sh "$cfg" "${SIZE[$t]}" 2>&1 | tee "$OUT/$t.txt"; then
    grep -q '>> RÉUSSITE' "$OUT/$t.txt" && RESULT[$t]=OK || RESULT[$t]=ÉCHEC
    if [[ -n ${GUESTFWD[$t]:-} ]]; then   # côté hôte : les paquets sont bien passés par le miroir
      # apt-cacher-ng range les miroirs Debian connus sous debrep/ et la sécurité sous secdeb/.
      main=$(find "$ACNG_CACHE" -name '*.deb' 2>/dev/null | wc -l)
      sec=$(find "$ACNG_CACHE" -path '*trixie-security*' -name 'InRelease' 2>/dev/null | wc -l)
      echo ">> Miroir interne : $main paquets .deb en cache (dont $(( main - acng_before )) nouveaux), index sécurité : $sec" | tee -a "$OUT/$t.txt"
      [[ $main -gt 50 && $sec -gt 0 ]] || { echo "ÉCHEC : le miroir interne n'a pas servi l'installation" | tee -a "$OUT/$t.txt"; RESULT[$t]=ÉCHEC; }
      "$ENGINE" rm -f preseed-test-acng >/dev/null
    fi
  else
    RESULT[$t]=ÉCHEC
  fi
done

echo "=============== Bilan"
rc=0
for t in "${tests[@]}"; do
  echo "${RESULT[$t]}  $t"
  [[ ${RESULT[$t]} == OK || ${RESULT[$t]} == IGNORÉ ]] || rc=1
done
exit $rc
