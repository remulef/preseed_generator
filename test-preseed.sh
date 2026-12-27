#!/usr/bin/env bash
# Teste un preseed Debian 13 dans QEMU, sans ISO ni serveur HTTP :
#   1. télécharge le kernel + initrd netboot officiels (vérifiés par SHA256)
#   2. ajoute preseed.cfg à la racine de l'initrd (lu automatiquement par l'installeur)
#   3. installe sur un ou plusieurs disques qcow2, puis démarre le système installé
#
# Usage : ./test-preseed.sh preseed.cfg [taille_disque]   (défaut 20G, avec fenêtre)
#         DISKS=3 ./test-preseed.sh preseed.cfg 20G        (3 disques, pour LVM sur n disques)
#         ./test-preseed.sh --boot                        (redémarre le disque déjà installé)
#
# Mode automatique (CI) : installe, détecte un blocage, démarre, vérifie en SSH.
#   HEADLESS=1 SSH_KEY=~/.ssh/cle SSH_USER=debian ./test-preseed.sh preseed.cfg 20G
#   WATCH=1 en plus : garde la fenêtre QEMU pour suivre l'installation en direct.
#   Un blocage = écran identique pendant STALL secondes (captures via le moniteur QEMU) ;
#   la dernière capture est dans $RUN/screen.png, celle du blocage dans $RUN/blocage.png.
#   Le preseed doit autoriser cette clé (champ « Clé SSH publique ») et sudo sans mot de passe.
#   UEFI=1      : firmware OVMF au lieu du BIOS (variables UEFI conservées dans $RUN).
#   LUKS_PASS=… : phrase de passe tapée au démarrage via le moniteur QEMU (sendkey).
#                 Lettres conseillées : identiques en AZERTY et QWERTY (pas de a q z w m).
#   ISO=debian-13-amd64-DVD-1.iso : installe depuis l'ISO (noyau et initrd pris dedans, ISO en lecteur
#                 CD) au lieu du netboot. Avec AIRGAP=1 : test d'installation sans Internet.
#   AIRGAP=1    : la VM n'a aucun accès extérieur (QEMU restrict=on) ; SSH local reste possible.
#   NETBOOT_DIR=dossier : linux + initrd.gz netboot déjà présents (pas de téléchargement),
#                 pour un réseau isolé qui a un miroir interne.
#   BOOT_ISO=iso : démarre sur une ISO où le preseed est DÉJÀ injecté (comme un vrai CD, sans -kernel) ;
#                 une seule touche Entrée est envoyée au menu. Usage : BOOT_ISO=x.iso ./test-preseed.sh [taille]
#   CHECK=fichier : script sh exécuté en SSH sur le système installé ; code non nul = échec.
#   Code de sortie 0 = installé, démarré, joignable en SSH et critères CHECK remplis.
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
[[ $AIRGAP == 1 ]] && NETOPTS=,restrict=on   # DHCP et redirections locales seulement
# GUESTFWD=ip_vue_par_la_vm:port=hôte:port : seul service joignable (ex. miroir interne), même avec AIRGAP.
GUESTFWD=${GUESTFWD:-}
[[ -n $GUESTFWD ]] && NETOPTS+=",guestfwd=tcp:${GUESTFWD%%=*}-cmd:socat - TCP:${GUESTFWD#*=}"
STALL=${STALL:-600}        # secondes d'écran identique avant de déclarer un blocage
TIMEOUT=${TIMEOUT:-10800}  # filet de sécurité (3 h) ; le vrai garde-fou est STALL (écran figé)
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

# Firmware : BIOS (SeaBIOS) par défaut, ou UEFI (OVMF) avec un fichier de variables propre au test,
# pour que l'entrée de démarrage créée par grub-installer survive au redémarrage.
# Chemins d'OVMF : Arch (edk2-ovmf) ou Debian/Ubuntu (paquet ovmf).
OVMF_CODE=${OVMF_CODE:-} OVMF_VARS=${OVMF_VARS:-}
for d in /usr/share/edk2/x64:OVMF_CODE.4m.fd:OVMF_VARS.4m.fd /usr/share/OVMF:OVMF_CODE_4M.fd:OVMF_VARS_4M.fd; do
  IFS=: read -r dir code vars <<< "$d"
  [[ -z $OVMF_CODE && -f $dir/$code ]] && OVMF_CODE=$dir/$code OVMF_VARS=$dir/$vars
done
FIRMWARE=()
if [[ $UEFI == 1 ]]; then
  [[ -f $OVMF_CODE ]] || { echo "OVMF introuvable (paquet edk2-ovmf ou ovmf), ou OVMF_CODE/OVMF_VARS" >&2; exit 1; }
  FIRMWARE=(-drive "if=pflash,format=raw,readonly=on,file=$OVMF_CODE"
            -drive "if=pflash,format=raw,file=$RUN/OVMF_VARS.fd")
fi

# Envoie une suite de touches au système invité (QWERTY côté QEMU).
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

# Capture d'écran via le moniteur QEMU. On garde le vrai écran graphique de l'installeur :
# sur console série, il retire les langues non ASCII (fr_FR) et pose la question de la langue.
screendump() {
  rm -f "$1"
  echo "screendump $1 -f png" | socat -t 3 - "UNIX-CONNECT:$RUN/mon.sock" >/dev/null 2>&1
  [[ -s $1 ]]   # échec si QEMU n'a pas écrit l'image (la boucle réessaie au tour suivant)
}

# Surveille l'installation : l'écran doit changer au moins une fois toutes les STALL secondes.
watch_install() {
  local pid=$1 start=$SECONDS last_hash='' last_change=$SECONDS hash
  while kill -0 "$pid" 2>/dev/null; do
    sleep 15
    screendump "$RUN/screen.png" || continue
    hash=$(md5sum < "$RUN/screen.png" 2>/dev/null | cut -d' ' -f1)
    if [[ $hash != "$last_hash" ]]; then last_hash=$hash; last_change=$SECONDS; fi
    if (( SECONDS - last_change > STALL )); then
      cp "$RUN/screen.png" "$RUN/blocage.png"
      echo "ÉCHEC : écran figé depuis ${STALL}s, sans doute sur une question non préseedée : $RUN/blocage.png" >&2
      kill "$pid"; return 1
    fi
    if (( SECONDS - start > TIMEOUT )); then
      cp "$RUN/screen.png" "$RUN/blocage.png"
      echo "ÉCHEC : installation plus longue que ${TIMEOUT}s : $RUN/blocage.png" >&2
      kill "$pid"; return 1
    fi
  done
  wait "$pid" || true
  echo ">> Installation terminée en $(( (SECONDS - start) / 60 )) min"
}

boot_disk() {
  [[ -f $RUN/disk1.qcow2 ]] || { echo "Aucun disque installé dans $RUN" >&2; exit 1; }
  DISKS=$(ls "$RUN"/disk*.qcow2 | wc -l)
  mapfile -d '' DRIVES < <(drives)
  local qemu=(qemu-system-x86_64 "${ACCEL[@]}" "${FIRMWARE[@]}" -m "$MEM" -smp 2 "${DRIVES[@]}"
              -netdev "user,id=n0$NETOPTS,hostfwd=tcp:127.0.0.1:2222-:22" -device 'virtio-net-pci,netdev=n0')
  if [[ $HEADLESS != 1 ]]; then
    echo ">> Démarrage du système installé. SSH : ssh -p 2222 <utilisateur>@localhost"
    "${qemu[@]}"
    return
  fi

  : "${SSH_KEY:?SSH_KEY requis en mode HEADLESS}" "${SSH_USER:?SSH_USER requis en mode HEADLESS}"
  echo ">> Démarrage du système installé (sans écran)"
  rm -f "$RUN/mon.sock"
  "${qemu[@]}" "${DISPLAY_OPTS[@]}" -serial "file:$RUN/boot.log" -monitor "unix:$RUN/mon.sock,server,nowait" &
  local pid=$! ssh=(ssh -i "$SSH_KEY" -p 2222 -o BatchMode=yes -o ConnectTimeout=5 -o IdentitiesOnly=yes -o IdentityAgent=none
                    -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR
                    "$SSH_USER@127.0.0.1")
  local t max=60
  [[ -n $LUKS_PASS ]] && max=120
  for ((t = 0; t < max; t++)); do
    "${ssh[@]}" true 2>/dev/null && break
    # LUKS : la phrase est demandée ~30 s après le démarrage ; on la retape toutes les 2 min.
    if [[ -n $LUKS_PASS ]] && (( t % 24 == 8 )); then
      echo ">> Saisie de la phrase de passe LUKS"
      screendump "$RUN/luks.png" || true
      sendkeys "$LUKS_PASS"
    fi
    # Menu GRUB figé : une touche (fenêtre WATCH qui prend le focus) arrête son compte à rebours.
    # Entrée lance l'entrée par défaut ; inoffensive à l'invite de connexion. Pas avec LUKS (essai vide).
    if [[ -z $LUKS_PASS ]] && (( t == 12 )); then
      echo ">> Toujours pas de SSH après 1 min : Entrée envoyée (menu GRUB arrêté ?)"
      screendump "$RUN/grub.png" || true
      sendkeys ""
    fi
    kill -0 "$pid" 2>/dev/null || { echo "ÉCHEC : la VM s'est arrêtée au démarrage." >&2; return 1; }
    sleep 5
  done
  if ! "${ssh[@]}" true 2>/dev/null; then
    screendump "$RUN/blocage.png" || true
    echo "ÉCHEC : pas de SSH après $((max * 5 / 60)) min (système non démarré, réseau ou clé absente) : $RUN/blocage.png" >&2
    kill "$pid"; return 1
  fi
  echo ">> SSH OK — état du système installé :"
  "${ssh[@]}" 'echo "hostname : $(hostname -f)"; echo "noyau    : $(uname -r)"
    echo; lsblk -o NAME,SIZE,TYPE,MOUNTPOINTS
    echo; sudo -n vgs 2>&1; echo; sudo -n pvs 2>&1; echo; sudo -n lvs -o lv_name,vg_name,lv_size 2>&1
    echo; sudo -n true 2>/dev/null && echo "sudo sans mot de passe : OK" || echo "sudo sans mot de passe : NON"
    echo "paquets  : $(dpkg -l | grep -c ^ii)"
    echo "firmware : $([ -d /sys/firmware/efi ] && echo UEFI || echo BIOS)"
    echo "réseau   : $(ip -4 -br addr | grep -v "^lo" | tr -s " ")"
    echo; echo "options de montage :"; findmnt -rno TARGET,OPTIONS | grep -E "^/(tmp|home|var|dev/shm)" || true' || true
  if [[ -n $CHECK ]]; then
    echo ">> Critères du test ($CHECK) :"
    if ! "${ssh[@]}" sh -s < "$CHECK"; then
      echo "ÉCHEC : critères du test non remplis." >&2
      "${ssh[@]}" 'sudo -n poweroff' 2>/dev/null || kill "$pid"
      wait "$pid" 2>/dev/null || true
      return 1
    fi
    echo ">> Critères remplis"
  fi
  "${ssh[@]}" 'sudo -n poweroff' 2>/dev/null || kill "$pid"
  wait "$pid" 2>/dev/null || true
  echo ">> RÉUSSITE"
}

if [[ ${1:-} == --boot ]]; then boot_disk; exit; fi

if [[ -n $BOOT_ISO ]]; then
  [[ -f $BOOT_ISO ]] || { echo "ISO introuvable : $BOOT_ISO" >&2; exit 1; }
  SIZE=${1:-20G}
  mkdir -p "$CACHE" "$RUN"
  # -no-reboot arrête QEMU au redémarrage final : le CD ne sert qu'à l'installation.
  BOOT=(-drive "file=$BOOT_ISO,media=cdrom,readonly=on" -boot d)
else
PRESEED=${1:?Usage : $0 preseed.cfg [taille_disque] | --boot}
SIZE=${2:-20G}
[[ -f $PRESEED ]] || { echo "Fichier introuvable : $PRESEED" >&2; exit 1; }
mkdir -p "$CACHE" "$RUN"

CDROM=()
if [[ -n $ISO ]]; then
  # Installation depuis l'ISO : noyau et initrd de l'installeur texte (install.amd), ISO en lecteur CD.
  [[ -f $ISO ]] || { echo "ISO introuvable : $ISO" >&2; exit 1; }
  command -v bsdtar >/dev/null || { echo "Commande manquante : bsdtar (libarchive)" >&2; exit 1; }
  echo ">> Noyau et initrd pris dans $(basename "$ISO")"
  rm -rf "$RUN/install.amd"
  bsdtar -xf "$ISO" -C "$RUN" install.amd/vmlinuz install.amd/initrd.gz
  KERNEL=$RUN/install.amd/vmlinuz INITRD=$RUN/install.amd/initrd.gz
  CDROM=(-drive "file=$ISO,media=cdrom,readonly=on")
elif [[ -n $NETBOOT_DIR ]]; then
  # Fichiers netboot copiés à l'avance (réseau isolé avec miroir interne) : pas de téléchargement.
  KERNEL=$NETBOOT_DIR/linux INITRD=$NETBOOT_DIR/initrd.gz
  [[ -f $KERNEL && -f $INITRD ]] || { echo "linux et initrd.gz attendus dans $NETBOOT_DIR" >&2; exit 1; }
  if [[ -f $NETBOOT_DIR/SHA256SUMS ]]; then
    for f in linux initrd.gz; do
      sum=$(awk -v p="./netboot/debian-installer/$ARCH/$f" '$2 == p { print $1 }' "$NETBOOT_DIR/SHA256SUMS")
      echo "$sum  $NETBOOT_DIR/$f" | sha256sum -c --quiet
    done
  fi
else
# Les sommes changent à chaque version ponctuelle : un fichier en cache périmé
# ne correspond plus et est retéléchargé (le kernel doit correspondre aux modules du miroir).
echo ">> Vérification des images netboot $SUITE"
curl -fsSL --retry 5 --retry-all-errors "$IMAGES/SHA256SUMS" -o "$CACHE/SHA256SUMS"
for f in linux initrd.gz; do
  sum=$(awk -v p="./netboot/debian-installer/$ARCH/$f" '$2 == p { print $1 }' "$CACHE/SHA256SUMS")
  [[ -n $sum ]] || { echo "Somme introuvable pour $f" >&2; exit 1; }
  if ! echo "$sum  $CACHE/$f" | sha256sum -c --status 2>/dev/null; then
    echo ">> Téléchargement de $f"
    curl -fL --retry 5 --retry-all-errors --progress-bar "$IMAGES/netboot/debian-installer/$ARCH/$f" -o "$CACHE/$f"
    echo "$sum  $CACHE/$f" | sha256sum -c --quiet
  fi
done

KERNEL=$CACHE/linux INITRD=$CACHE/initrd.gz
fi

# Le noyau accepte plusieurs archives cpio compressées concaténées :
# on ajoute la nôtre après l'initrd d'origine, sans le décompresser.
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
cp "$PRESEED" "$TMP/preseed.cfg"
cat "$INITRD" > "$RUN/initrd.preseed.gz"   # pas cp : l'initrd extrait d'une ISO est en lecture seule et cp garde le mode
(cd "$TMP" && echo preseed.cfg | cpio -H newc -o --quiet | gzip) >> "$RUN/initrd.preseed.gz"
  BOOT=("${CDROM[@]}" -kernel "$KERNEL" -initrd "$RUN/initrd.preseed.gz" -append "priority=critical")
fi

rm -f "$RUN"/disk*.qcow2 "$RUN"/*.log
for ((i = 1; i <= DISKS; i++)); do qemu-img create -q -f qcow2 "$RUN/disk$i.qcow2" "$SIZE"; done
[[ $UEFI == 1 ]] && cp "$OVMF_VARS" "$RUN/OVMF_VARS.fd"
mapfile -d '' DRIVES < <(drives)


echo ">> Installation sur $DISKS disque(s) de $SIZE ($RUN)"
# -no-reboot : QEMU s'arrête au redémarrage final au lieu de relancer l'installeur.
qemu-system-x86_64 "${ACCEL[@]}" "${FIRMWARE[@]}" "${DISPLAY_OPTS[@]}" -m "$MEM" -smp 2 -no-reboot "${DRIVES[@]}" \
  -netdev "user,id=n0$NETOPTS" -device virtio-net-pci,netdev=n0 "${BOOT[@]}" \
  -monitor "unix:$RUN/mon.sock,server,nowait" &
QEMU_PID=$!
if [[ -n $BOOT_ISO ]]; then
  # Menu de démarrage de l'ISO : une capture pour la trace, puis Entrée sur l'entrée par défaut.
  sleep 12
  screendump "$RUN/menu.png" || true
  echo ">> Menu de l'ISO : Entrée"
  sendkeys ""
fi
if [[ $HEADLESS == 1 ]]; then
  watch_install $QEMU_PID
else
  wait $QEMU_PID || true   # avec fenêtre, l'installeur écrit à l'écran, pas sur le port série
fi

boot_disk
