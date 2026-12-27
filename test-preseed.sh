#!/usr/bin/env bash
# Tests a Debian 13 preseed in QEMU, with no ISO and no HTTP server:
#   1. downloads the official netboot kernel + initrd (checked against SHA256)
#   2. adds preseed.cfg at the root of the initrd (read automatically by the installer)
#   3. installs on one or more qcow2 disks, then boots the installed system
#
# Usage: ./test-preseed.sh preseed.cfg [disk_size]       (default 20G, with a window)
#        DISKS=3 ./test-preseed.sh preseed.cfg 20G        (3 disks, for LVM over n disks)
#        ./test-preseed.sh --boot                        (boots the already installed disk again)
#
# Automatic mode (CI): installs, detects a stall, boots, checks over SSH.
#   HEADLESS=1 SSH_KEY=~/.ssh/cle SSH_USER=debian ./test-preseed.sh preseed.cfg 20G
#   WATCH=1 as well: keeps the QEMU window to follow the install live.
#   A stall = identical screen for STALL seconds (screenshots through the QEMU monitor);
#   the last screenshot is in $RUN/screen.png, the one of the stall in $RUN/stall.png.
#   The preseed must allow this key (field "SSH public key") and passwordless sudo.
#   UEFI=1      : OVMF firmware instead of BIOS (UEFI variables kept in $RUN).
#   LUKS_PASS=… : passphrase typed at boot through the QEMU monitor (sendkey).
#                 Best letters: the same in AZERTY and QWERTY (no a q z w m).
#   ISO=debian-13-amd64-DVD-1.iso : installs from the ISO (kernel and initrd taken from it, ISO in the
#                 CD drive) instead of netboot. With AIRGAP=1: install test without Internet.
#   AIRGAP=1    : the VM has no outside access (QEMU restrict=on); local SSH still works.
#   NETBOOT_DIR=dir : netboot linux + initrd.gz already there (no download),
#                 for an isolated network with an internal mirror.
#   BOOT_ISO=iso : boots an ISO where the preseed is ALREADY injected (like a real CD, no -kernel);
#                 a single Enter is sent to the menu. Usage: BOOT_ISO=x.iso ./test-preseed.sh [size]
#   CHECK=file  : sh script run over SSH on the installed system; non-zero exit = failure.
#   Exit code 0 = installed, booted, reachable over SSH and CHECK criteria met.
set -euo pipefail

SUITE=trixie
ARCH=amd64
MEM=${MEM:-2048}
DISKS=${DISKS:-1}
HEADLESS=${HEADLESS:-0}
WATCH=${WATCH:-0}
UEFI=${UEFI:-0}
LUKS_PASS=${LUKS_PASS:-}
CHECK=${CHECK:-}
ISO=${ISO:-}
BOOT_ISO=${BOOT_ISO:-}
AIRGAP=${AIRGAP:-0}
NETBOOT_DIR=${NETBOOT_DIR:-}
NETOPTS=
[[ $AIRGAP == 1 ]] && NETOPTS=,restrict=on   # DHCP and local port forwards only
# GUESTFWD=ip_seen_by_vm:port=host:port : the only reachable service (e.g. internal mirror), even with AIRGAP.
GUESTFWD=${GUESTFWD:-}
[[ -n $GUESTFWD ]] && NETOPTS+=",guestfwd=tcp:${GUESTFWD%%=*}-cmd:socat - TCP:${GUESTFWD#*=}"
STALL=${STALL:-600}        # seconds of identical screen before declaring a stall
TIMEOUT=${TIMEOUT:-10800}  # safety net (3 h); the real guard is STALL (frozen screen)
CACHE=${XDG_CACHE_HOME:-$HOME/.cache}/preseed-test/$SUITE
RUN=${RUN:-$CACHE/run}
IMAGES=https://deb.debian.org/debian/dists/$SUITE/main/installer-$ARCH/current/images

for c in qemu-system-x86_64 qemu-img curl cpio gzip sha256sum; do
  command -v "$c" >/dev/null || { echo "Commande manquante : $c" >&2; exit 1; }
done

ACCEL=()
[[ -w /dev/kvm ]] && ACCEL=(-enable-kvm -cpu host)
DISPLAY_OPTS=()
[[ $HEADLESS == 1 && $WATCH != 1 ]] && DISPLAY_OPTS=(-display none)

# Firmware: BIOS (SeaBIOS) by default, or UEFI (OVMF) with a variables file of its own for the test,
# so that the boot entry created by grub-installer survives the reboot.
# OVMF paths: Arch (edk2-ovmf) or Debian/Ubuntu (ovmf package).
OVMF_CODE=${OVMF_CODE:-} OVMF_VARS=${OVMF_VARS:-}
for d in /usr/share/edk2/x64:OVMF_CODE.4m.fd:OVMF_VARS.4m.fd /usr/share/OVMF:OVMF_CODE_4M.fd:OVMF_VARS_4M.fd; do
  IFS=: read -r dir code vars <<< "$d"
  [[ -z $OVMF_CODE && -f $dir/$code ]] && OVMF_CODE=$dir/$code OVMF_VARS=$dir/$vars
done
FIRMWARE=()
if [[ $UEFI == 1 ]]; then
  [[ -f $OVMF_CODE ]] || { echo "OVMF not found (edk2-ovmf or ovmf package), or set OVMF_CODE/OVMF_VARS" >&2; exit 1; }
  FIRMWARE=(-drive "if=pflash,format=raw,readonly=on,file=$OVMF_CODE"
            -drive "if=pflash,format=raw,file=$RUN/OVMF_VARS.fd")
fi

# Sends a sequence of keys to the guest (QWERTY on the QEMU side).
sendkeys() {
  local i c lines=''
  for ((i = 0; i < ${#1}; i++)); do c=${1:i:1}; lines+="sendkey $c"$'\n'; done
  printf '%ssendkey ret\n' "$lines" | socat -t 3 - "UNIX-CONNECT:$RUN/mon.sock" >/dev/null 2>&1 || true
}

# Un -drive virtio par disque : /dev/vda, /dev/vdb, …
drives() {
  local i
  for ((i = 1; i <= DISKS; i++)); do
    printf -- '-drive\0file=%s,if=virtio,format=qcow2\0' "$RUN/disk$i.qcow2"
  done
}

# Screenshot through the QEMU monitor. We keep the installer's real graphical screen:
# on a serial console it drops non-ASCII languages (fr_FR) and asks the language question.
screendump() {
  rm -f "$1"
  echo "screendump $1 -f png" | socat -t 3 - "UNIX-CONNECT:$RUN/mon.sock" >/dev/null 2>&1
  [[ -s $1 ]]   # fails if QEMU did not write the image (the loop retries next round)
}

# Watches the install: the screen must change at least once every STALL seconds.
watch_install() {
  local pid=$1 start=$SECONDS last_hash='' last_change=$SECONDS hash
  while kill -0 "$pid" 2>/dev/null; do
    sleep 15
    screendump "$RUN/screen.png" || continue
    hash=$(md5sum < "$RUN/screen.png" 2>/dev/null | cut -d' ' -f1)
    if [[ $hash != "$last_hash" ]]; then last_hash=$hash; last_change=$SECONDS; fi
    if (( SECONDS - last_change > STALL )); then
      cp "$RUN/screen.png" "$RUN/stall.png"
      echo "FAILED: screen frozen for ${STALL}s, probably on a question that is not preseeded: $RUN/stall.png" >&2
      kill "$pid"; return 1
    fi
    if (( SECONDS - start > TIMEOUT )); then
      cp "$RUN/screen.png" "$RUN/stall.png"
      echo "FAILED: install took longer than ${TIMEOUT}s: $RUN/stall.png" >&2
      kill "$pid"; return 1
    fi
  done
  wait "$pid" || true
  echo ">> Install finished in $(( (SECONDS - start) / 60 )) min"
}

boot_disk() {
  [[ -f $RUN/disk1.qcow2 ]] || { echo "No installed disk in $RUN" >&2; exit 1; }
  DISKS=$(ls "$RUN"/disk*.qcow2 | wc -l)
  mapfile -d '' DRIVES < <(drives)
  local qemu=(qemu-system-x86_64 "${ACCEL[@]}" "${FIRMWARE[@]}" -m "$MEM" -smp 2 "${DRIVES[@]}"
              -netdev "user,id=n0$NETOPTS,hostfwd=tcp:127.0.0.1:2222-:22" -device 'virtio-net-pci,netdev=n0')
  if [[ $HEADLESS != 1 ]]; then
    echo ">> Booting the installed system. SSH: ssh -p 2222 <user>@localhost"
    "${qemu[@]}"
    return
  fi

  : "${SSH_KEY:?SSH_KEY requis en mode HEADLESS}" "${SSH_USER:?SSH_USER requis en mode HEADLESS}"
  echo ">> Booting the installed system (headless)"
  rm -f "$RUN/mon.sock"
  "${qemu[@]}" "${DISPLAY_OPTS[@]}" -serial "file:$RUN/boot.log" -monitor "unix:$RUN/mon.sock,server,nowait" &
  local pid=$! ssh=(ssh -i "$SSH_KEY" -p 2222 -o BatchMode=yes -o ConnectTimeout=5 -o IdentitiesOnly=yes -o IdentityAgent=none
                    -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR
                    "$SSH_USER@127.0.0.1")
  local t max=60
  [[ -n $LUKS_PASS ]] && max=120
  for ((t = 0; t < max; t++)); do
    "${ssh[@]}" true 2>/dev/null && break
    # LUKS: the passphrase is asked ~30 s after boot; it is typed again every 2 min.
    if [[ -n $LUKS_PASS ]] && (( t % 24 == 8 )); then
      echo ">> Typing the LUKS passphrase"
      screendump "$RUN/luks.png" || true
      sendkeys "$LUKS_PASS"
    fi
    # Frozen GRUB menu: a key press (WATCH window taking focus) stops its countdown.
    # Enter boots the default entry; harmless at the login prompt. Not with LUKS (empty attempt).
    if [[ -z $LUKS_PASS ]] && (( t == 12 )); then
      echo ">> Still no SSH after 1 min: Enter sent (GRUB menu stopped?)"
      screendump "$RUN/grub.png" || true
      sendkeys ""
    fi
    kill -0 "$pid" 2>/dev/null || { echo "FAILED: the VM stopped during boot." >&2; return 1; }
    sleep 5
  done
  if ! "${ssh[@]}" true 2>/dev/null; then
    screendump "$RUN/stall.png" || true
    echo "FAILED: no SSH after $((max * 5 / 60)) min (system not booted, network or missing key): $RUN/stall.png" >&2
    kill "$pid"; return 1
  fi
  echo ">> SSH OK, state of the installed system:"
  "${ssh[@]}" 'echo "hostname : $(hostname -f)"; echo "kernel   : $(uname -r)"
    echo; lsblk -o NAME,SIZE,TYPE,MOUNTPOINTS
    echo; sudo -n vgs 2>&1; echo; sudo -n pvs 2>&1; echo; sudo -n lvs -o lv_name,vg_name,lv_size 2>&1
    echo; sudo -n true 2>/dev/null && echo "passwordless sudo: OK" || echo "passwordless sudo: NO"
    echo "packages : $(dpkg -l | grep -c ^ii)"
    echo "firmware : $([ -d /sys/firmware/efi ] && echo UEFI || echo BIOS)"
    echo "network  : $(ip -4 -br addr | grep -v "^lo" | tr -s " ")"
    echo; echo "mount options:"; findmnt -rno TARGET,OPTIONS | grep -E "^/(tmp|home|var|dev/shm)" || true' || true
  if [[ -n $CHECK ]]; then
    echo ">> Test criteria ($CHECK):"
    if ! "${ssh[@]}" sh -s < "$CHECK"; then
      echo "FAILED: test criteria not met." >&2
      "${ssh[@]}" 'sudo -n poweroff' 2>/dev/null || kill "$pid"
      wait "$pid" 2>/dev/null || true
      return 1
    fi
    echo ">> Criteria met"
  fi
  "${ssh[@]}" 'sudo -n poweroff' 2>/dev/null || kill "$pid"
  wait "$pid" 2>/dev/null || true
  echo ">> SUCCESS"
}

if [[ ${1:-} == --boot ]]; then boot_disk; exit; fi

if [[ -n $BOOT_ISO ]]; then
  [[ -f $BOOT_ISO ]] || { echo "ISO introuvable : $BOOT_ISO" >&2; exit 1; }
  SIZE=${1:-20G}
  mkdir -p "$CACHE" "$RUN"
  # -no-reboot stops QEMU at the final reboot: the CD is only used for the install.
  BOOT=(-drive "file=$BOOT_ISO,media=cdrom,readonly=on" -boot d)
else
PRESEED=${1:?Usage : $0 preseed.cfg [taille_disque] | --boot}
SIZE=${2:-20G}
[[ -f $PRESEED ]] || { echo "Fichier introuvable : $PRESEED" >&2; exit 1; }
mkdir -p "$CACHE" "$RUN"

CDROM=()
if [[ -n $ISO ]]; then
  # Install from the ISO: kernel and initrd of the text installer (install.amd), ISO in the CD drive.
  [[ -f $ISO ]] || { echo "ISO introuvable : $ISO" >&2; exit 1; }
  command -v bsdtar >/dev/null || { echo "Commande manquante : bsdtar (libarchive)" >&2; exit 1; }
  echo ">> Kernel and initrd taken from $(basename "$ISO")"
  rm -rf "$RUN/install.amd"
  bsdtar -xf "$ISO" -C "$RUN" install.amd/vmlinuz install.amd/initrd.gz
  KERNEL=$RUN/install.amd/vmlinuz INITRD=$RUN/install.amd/initrd.gz
  CDROM=(-drive "file=$ISO,media=cdrom,readonly=on")
elif [[ -n $NETBOOT_DIR ]]; then
  # Netboot files copied beforehand (isolated network with an internal mirror): no download.
  KERNEL=$NETBOOT_DIR/linux INITRD=$NETBOOT_DIR/initrd.gz
  [[ -f $KERNEL && -f $INITRD ]] || { echo "linux and initrd.gz expected in $NETBOOT_DIR" >&2; exit 1; }
  if [[ -f $NETBOOT_DIR/SHA256SUMS ]]; then
    for f in linux initrd.gz; do
      sum=$(awk -v p="./netboot/debian-installer/$ARCH/$f" '$2 == p { print $1 }' "$NETBOOT_DIR/SHA256SUMS")
      echo "$sum  $NETBOOT_DIR/$f" | sha256sum -c --quiet
    done
  fi
else
# The checksums change with every point release: a stale cached file no longer
# matches and is downloaded again (the kernel must match the mirror's modules).
echo ">> Checking the $SUITE netboot images"
curl -fsSL --retry 5 --retry-all-errors "$IMAGES/SHA256SUMS" -o "$CACHE/SHA256SUMS"
for f in linux initrd.gz; do
  sum=$(awk -v p="./netboot/debian-installer/$ARCH/$f" '$2 == p { print $1 }' "$CACHE/SHA256SUMS")
  [[ -n $sum ]] || { echo "No checksum found for $f" >&2; exit 1; }
  if ! echo "$sum  $CACHE/$f" | sha256sum -c --status 2>/dev/null; then
    echo ">> Downloading $f"
    curl -fL --retry 5 --retry-all-errors --progress-bar "$IMAGES/netboot/debian-installer/$ARCH/$f" -o "$CACHE/$f"
    echo "$sum  $CACHE/$f" | sha256sum -c --quiet
  fi
done

KERNEL=$CACHE/linux INITRD=$CACHE/initrd.gz
fi

# The kernel accepts several concatenated compressed cpio archives:
# ours is appended after the original initrd, without unpacking it.
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
cp "$PRESEED" "$TMP/preseed.cfg"
cat "$INITRD" > "$RUN/initrd.preseed.gz"   # not cp: an initrd extracted from an ISO is read-only and cp keeps the mode
(cd "$TMP" && echo preseed.cfg | cpio -H newc -o --quiet | gzip) >> "$RUN/initrd.preseed.gz"
  BOOT=("${CDROM[@]}" -kernel "$KERNEL" -initrd "$RUN/initrd.preseed.gz" -append "priority=critical")
fi

rm -f "$RUN"/disk*.qcow2 "$RUN"/*.log
for ((i = 1; i <= DISKS; i++)); do qemu-img create -q -f qcow2 "$RUN/disk$i.qcow2" "$SIZE"; done
[[ $UEFI == 1 ]] && cp "$OVMF_VARS" "$RUN/OVMF_VARS.fd"
mapfile -d '' DRIVES < <(drives)


echo ">> Installing on $DISKS disk(s) of $SIZE ($RUN)"
# -no-reboot: QEMU stops at the final reboot instead of starting the installer again.
qemu-system-x86_64 "${ACCEL[@]}" "${FIRMWARE[@]}" "${DISPLAY_OPTS[@]}" -m "$MEM" -smp 2 -no-reboot "${DRIVES[@]}" \
  -netdev "user,id=n0$NETOPTS" -device virtio-net-pci,netdev=n0 "${BOOT[@]}" \
  -monitor "unix:$RUN/mon.sock,server,nowait" &
QEMU_PID=$!
if [[ -n $BOOT_ISO ]]; then
  # ISO boot menu: one screenshot for the record, then Enter on the default entry.
  sleep 12
  screendump "$RUN/menu.png" || true
  echo ">> ISO menu: Enter"
  sendkeys ""
fi
if [[ $HEADLESS == 1 ]]; then
  watch_install $QEMU_PID
else
  wait $QEMU_PID || true   # with a window, the installer writes to the screen, not to the serial port
fi

boot_disk
