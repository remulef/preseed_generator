// EN → FR translation, entirely in the browser (and on the command line for the validator).
// English is the source language: it stays as is in the HTML and the code, and is the key.
//   t('Volume “{0}”: invalid size.', name)  → translated text, {n} replaced by the arguments
// A key missing from the dictionary stays in English (never an empty text).
(function () {
  const FR = {
    // ---------- Page ----------
    'Debian 13 (trixie) preseed generator': 'Générateur de preseed Debian 13 (trixie)',
    'Language, keyboard, time': 'Langue, clavier, heure',
    'Keyboard (xkb)': 'Clavier (xkb)',
    'Time zone': 'Fuseau horaire',
    'NTP server (empty = Debian default)': 'Serveur NTP (vide = défaut Debian)',
    'Network': 'Réseau',
    'Hostname': 'Nom d\'hôte',
    'Domain': 'Domaine',
    'Static IP': 'IP fixe',
    'IP address': 'Adresse IP',
    'Netmask': 'Masque',
    'Gateway': 'Passerelle',
    'DNS (space-separated)': 'DNS (séparés par des espaces)',
    'Package source': 'Source des paquets',
    'HTTP mirror (Internet or internal mirror)': 'Miroir HTTP (Internet ou miroir interne)',
    'No network: full DVD/BD (air-gapped)': 'Aucun réseau : DVD/BD complet (airgap)',
    'Boot the Debian 13 DVD-1 (or BD) ISO: everything is installed from the disc, with no mirror and no security updates. Extra packages must be on the DVD. For an isolated network with an internal mirror, pick “HTTP mirror” instead and enter its address.':
      'Démarre sur l\'ISO DVD-1 (ou BD) de Debian 13 : tout s\'installe depuis le disque, sans miroir ni mises à jour de sécurité. Les paquets supplémentaires doivent être sur le DVD. Pour un réseau isolé avec un miroir interne, choisis plutôt « Miroir HTTP » et mets son adresse.',
    'Directory': 'Répertoire',
    'Proxy (empty = none)': 'Proxy (vide = aucun)',
    'non-free-firmware repository': 'Dépôt non-free-firmware',
    'Security mirror (empty = security.debian.org)': 'Miroir de sécurité (vide = security.debian.org)',
    'Don\'t install recommended packages (minimal install)': 'Ne pas installer les paquets recommandés (installation minimale)',
    'Accounts': 'Comptes',
    'The passwords below are already hashed (': 'Les mots de passe ci-dessous sont déjà chiffrés (hash',
    'or': 'ou',
    ')': ')',
    'To generate a hash:': 'Pour générer un hash :',
    'Enable the root account (otherwise the user gets sudo)': 'Activer le compte root (sinon l\'utilisateur obtient sudo)',
    'Root password': 'Mot de passe root',
    'Full name': 'Nom complet',
    'Username': 'Identifiant',
    'UID (empty = 1000)': 'UID (vide = 1000)',
    'Password': 'Mot de passe',
    'Passwordless sudo (NOPASSWD)': 'sudo sans mot de passe (NOPASSWD)',
    'SSH public key (authorized_keys)': 'Clé SSH publique (authorized_keys)',
    'Disk': 'Disque',
    'First internal disk found': 'Premier disque interne détecté',
    'All internal disks found (LVM across n disks)': 'Tous les disques internes détectés (LVM sur n disques)',
    'Specific disks': 'Disques précis',
    'Space-separated disks: the first one gets /boot, EFI and GRUB, the others are added whole to the LVM group':
      'Disques séparés par des espaces : le premier reçoit /boot, l\'EFI et GRUB, les suivants sont ajoutés entiers au groupe LVM',
    '⚠ LVM across several disks adds up their capacity': '⚠ LVM sur plusieurs disques additionne les capacités',
    'with no redundancy': 'sans redondance',
    ': if one disk dies, the whole group is lost.': ': si un disque meurt, tout le groupe est perdu.',
    'Method': 'Méthode',
    'Plain partitions': 'Partitions classiques',
    'Encrypted LVM (LUKS)': 'LVM chiffré (LUKS)',
    'LUKS passphrase': 'Phrase de passe LUKS',
    'Volume group name': 'Nom du groupe de volumes',
    'LVM group space used by the volumes': 'Espace du groupe LVM utilisé par les volumes',
    'All (no free space)': 'Tout (aucun espace libre)',
    'A percentage': 'Un pourcentage',
    'A fixed size': 'Une taille fixe',
    'Percentage used': 'Pourcentage utilisé',
    'Size used': 'Taille utilisée',
    'GB': 'Go',
    'The rest of the disk stays free in the volume group:': 'Le reste du disque reste libre dans le groupe de volumes :',
    'to grow a volume later.': 'pour agrandir un volume plus tard.',
    'Layout': 'Schéma',
    'All in one partition': 'Tout dans une partition',
    'Separate /home': '/home séparé',
    'Separate /home, /var, /tmp': '/home, /var, /tmp séparés',
    'Custom LVM volumes (fixed sizes, rest left free)': 'Volumes LVM sur mesure (tailles fixes, reste libre)',
    'Templates:': 'Modèles :',
    'packer-home (CIS, fixed sizes)': 'packer-home (CIS, tailles fixes)',
    'CIS, growable': 'CIS extensible',
    'Mount point': 'Point de montage',
    'Size (GB)': 'Taille (Go)',
    'Takes the rest': 'Prend le reste',
    '+ volume': '+ volume',
    'Hardened mount options (CIS, like a RHEL kickstart): nodev/nosuid/noexec on /tmp, /var/tmp, /var/log, /var/log/audit, /dev/shm; nodev/nosuid on /home, /var':
      'Options de montage durcies (CIS, comme un kickstart RHEL) : nodev/nosuid/noexec sur /tmp, /var/tmp, /var/log, /var/log/audit, /dev/shm ; nodev/nosuid sur /home, /var',
    'A fixed-size volume only takes its own size: the rest of the disk stays free in the group (':
      'Un volume à taille fixe n\'occupe que sa taille : le reste du disque reste libre dans le groupe (',
    ', VFree column) for a later': ', colonne VFree) pour un',
    '. Type': 'plus tard. Écris',
    'as the mount point for swap.': 'comme point de montage pour la swap.',
    'Software': 'Logiciels',
    'Standard utilities': 'Utilitaires standard',
    'SSH server': 'Serveur SSH',
    'Web server': 'Serveur web',
    'Desktop environment': 'Environnement de bureau',
    'No task ticked = tasksel is not run (like packer-home).': 'Aucune tâche cochée = tasksel n\'est pas lancé (comme packer-home).',
    'Extra packages': 'Paquets supplémentaires',
    'Upgrade during install': 'Mise à jour pendant l\'installation',
    'None': 'Aucune',
    'End of install': 'Fin d\'installation',
    'Reboot': 'Redémarrer',
    'Power off (handy for Packer / tests)': 'Éteindre (pratique pour Packer / tests)',
    'Extra late_command (runs in the installer, system mounted on /target)':
      'Commande late_command supplémentaire (exécutée dans l\'installeur, système monté sur /target)',
    'Check': 'Vérification',
    'Download preseed.cfg': 'Télécharger preseed.cfg',
    'Copy': 'Copier',
    'Check an existing preseed': 'Vérifier un preseed existant',
    'Paste a preseed (or pick a file): it is checked in your browser, nothing is sent.':
      'Colle un preseed (ou choisis un fichier) : il est analysé dans ton navigateur, rien n\'est envoyé.',
    'Test in QEMU': 'Tester dans QEMU',
    'Downloads the official netboot kernel/initrd (SHA256-checked), injects the preseed into the initrd, installs to a virtual disk, then boots the installed system:':
      'Télécharge le kernel/initrd netboot officiel (vérifiés par SHA256), injecte le preseed dans l\'initrd, installe sur un disque virtuel puis démarre le système installé :',
    'Boot the installed system again (SSH on port 2222):': 'Démarrer à nouveau le système déjà installé (SSH sur le port 2222) :',
    'Use on a real machine': 'Utiliser sur une vraie machine',
    'python3 -m http.server 8000 # in the folder holding preseed.cfg': 'python3 -m http.server 8000 # dans le dossier contenant preseed.cfg',
    'Then, in the netinst ISO menu:': 'Puis, au menu de l\'ISO netinst :',
    ', or press': ', ou touche',
    'and append to the kernel line:': 'et ajouter à la ligne du noyau :',
    'Paste into the source, with': 'À coller dans la source, avec',
    'next to the': 'à côté du',
    'ⓘ': 'ⓘ',
    'Inject the preseed into a Debian ISO': 'Injecter le preseed dans une ISO Debian',
    '(USB stick, no HTTP server, air-gapped)': '(clé USB, sans serveur HTTP, airgap)',
    'The preseed is appended to the installer\'s initrd: it is read right at boot, with no network. Works with the netinst ISO as well as the DVD. Required package:':
      'Le preseed est ajouté à la fin de l\'initrd de l\'installeur : il est lu dès le démarrage, sans réseau. Marche avec l\'ISO netinst comme avec le DVD. Paquet nécessaire :',
    '1. Extract both initrds (text and graphical installer):': '1. Extraire les deux initrd (installeur texte et graphique) :',
    '2. Append preseed.cfg (in the current folder) to them, without unpacking:':
      '2. Y ajouter preseed.cfg (dans le dossier courant), sans les décompresser :',
    '3. Rebuild the ISO, keeping the original BIOS and UEFI boot:': '3. Reconstruire l\'ISO en gardant le démarrage BIOS et UEFI d\'origine :',
    '4. Write it to a USB stick (check the disk name with lsblk):': '4. Écrire sur une clé (vérifie le nom du disque avec lsblk) :',
    'In the boot menu, pick “Install” or “Graphical install” within 20 seconds (otherwise the speech synthesis install starts): the rest is automatic. md5sum.txt is no longer up to date, which only affects the media integrity check (a menu option).':
      'Au menu de démarrage, choisis « Install » ou « Graphical install » dans les 20 secondes (sinon l\'installation avec synthèse vocale démarre) : le reste est automatique. md5sum.txt n\'est plus à jour, ce qui ne gêne que le test d\'intégrité du support (option du menu).',
    // ---------- Preseed sections ----------
    'Language and keyboard': 'Langue et clavier',
    'Mirror': 'Miroir',
    'Clock': 'Horloge',
    'Partitioning': 'Partitionnement',
    'Boot loader': 'Chargeur de démarrage',
    'Late commands': 'Commandes de fin',
    'Finish': 'Fin',
    '# Debian 13 (trixie) preseed generated on {0}': '# Preseed Debian 13 (trixie) généré le {0}',
    // ---------- Generator ----------
    'Volume “{0}”: a mount point starts with /.': 'Volume « {0} » : un point de montage commence par /.',
    'Mount point {0} is used twice.': 'Point de montage {0} en double.',
    'Volume {0}: invalid size.': 'Volume {0} : taille invalide.',
    'LVM volumes: one volume must be mounted on “/”.': 'Volumes LVM : il faut un volume monté sur « / ».',
    'Volumes: {0} GB + /boot 0.5 GB (+ EFI 0.5 GB with UEFI). ': 'Volumes : {0} Go + /boot 0,5 Go (+ EFI 0,5 Go en UEFI). ',
    'One volume takes the rest: no free space.': 'Un volume prend le reste : pas d\'espace libre.',
    'Disk of at least {0} GB, the rest stays free in {1}.': 'Disque de {0} Go minimum, le reste restera libre dans {1}.',
    'Disks of at least {0} GB in total, the rest stays free in {1}.': 'Disques de {0} Go minimum au total, le reste restera libre dans {1}.',
    'Invalid LVM percentage (1 to 100): using “max”.': 'Pourcentage LVM invalide (1 à 100) : « max » utilisé.',
    'Invalid LVM size: using “max”.': 'Taille LVM invalide : « max » utilisé.',
    'Static IP: the “{0}” field is empty.': 'IP fixe : le champ « {0} » est vide.',
    'Static IP: in the QEMU test (user network), use 10.0.2.15 / 255.255.255.0, gateway 10.0.2.2, DNS 10.0.2.3.':
      'IP fixe : dans le test QEMU (réseau user), utilise 10.0.2.15 / 255.255.255.0, passerelle 10.0.2.2, DNS 10.0.2.3.',
    'Mirror: the host is empty.': 'Miroir : l\'hôte est vide.',
    '“{0}” does not look like a crypt(3) hash.': '« {0} » ne ressemble pas à un hash crypt(3).',
    'Empty root password: the installer will stop to ask for it.': 'Mot de passe root vide : l\'installeur s\'arrêtera pour le demander.',
    'Empty username.': 'Identifiant utilisateur vide.',
    'Empty user password: the installer will stop to ask for it.': 'Mot de passe utilisateur vide : l\'installeur s\'arrêtera pour le demander.',
    'Plain-text passwords in the file: prefer a hash if the preseed is served over HTTP.':
      'Mots de passe en clair dans le fichier : préfère un hash si le preseed est servi en HTTP.',
    'Invalid UID: a number is expected.': 'UID invalide : un nombre est attendu.',
    'No disk given: the installer will ask which one to use.': 'Aucun disque indiqué : l\'installeur demandera lequel utiliser.',
    '“{0}” does not look like a disk (/dev/sda, /dev/nvme0n1…).': '« {0} » ne ressemble pas à un disque (/dev/sda, /dev/nvme0n1…).',
    'A disk is listed twice.': 'Un disque est listé deux fois.',
    'Several disks need LVM (partman does not spread plain partitions): method forced to LVM.':
      'Plusieurs disques demandent LVM (partman ne répartit pas des partitions classiques) : méthode forcée à LVM.',
    'Custom volumes need LVM: method forced to LVM.': 'Les volumes sur mesure demandent LVM : méthode forcée à LVM.',
    'Empty LUKS passphrase: the installer will stop to ask for it.': 'Phrase de passe LUKS vide : l\'installeur s\'arrêtera pour la demander.',
    'LUKS: the passphrase will be asked at every boot.': 'LUKS : la phrase de passe sera demandée à chaque démarrage.',
    'A desktop is ticked without “Desktop environment”.': 'Un bureau est coché sans « Environnement de bureau ».',
    'Air-gapped: extra packages must be on the DVD, otherwise the install fails.':
      'Airgap : les paquets supplémentaires doivent être présents sur le DVD, sinon l\'installation échoue.',
    'The SSH key contains an apostrophe: it will break the late_command.': 'La clé SSH contient une apostrophe : elle cassera la late_command.',
    'NOPASSWD with root enabled: add “sudo” to the packages.': 'NOPASSWD avec root activé : ajoute « sudo » aux paquets.',
    'CIS: no separate volume for {0}, so their mount options do not apply.':
      'CIS : pas de volume séparé pour {0} — leurs options de montage ne s\'appliquent pas.',
    '# ⚠ “Power off” is ticked: Packer waits for a reboot to connect over SSH.':
      '# ⚠ « Éteindre » est coché : Packer attend un redémarrage pour se connecter en SSH.',
    '# read it before running it': '# lis-le avant de le lancer',
    '# several disks:': '# plusieurs disques :',
    'YOUR_PC_IP': 'IP_DE_TON_PC',
    // ---------- Validator ----------
    '{0} error(s)': '{0} erreur(s)',
    'No errors': 'Aucune erreur',
    '{0} warning(s), Debian {1} dictionary, {2} questions': '{0} avertissement(s) — dictionnaire Debian {1}, {2} questions',
    'line {0}: ': 'ligne {0} : ',
    'Recipe: the “name ::” header is missing.': 'Recette : il manque l\'en-tête « nom :: ».',
    'Recipe: the last partition must end with “.”.': 'Recette : la dernière partition doit se terminer par « . ».',
    'Recipe, partition {0}: expected “min priority max filesystem”, found “{1}…”.':
      'Recette, partition {0} : attendu « min priorité max système_de_fichiers », trouvé « {1}… ».',
    'Recipe, partition {0}: unknown filesystem “{1}”': 'Recette, partition {0} : système de fichiers « {1} » inconnu',
    ' (partman expects “linux-swap”).': ' (partman attend « linux-swap »).',
    'Recipe, partition {0}: max size ({1}) is below min ({2}).': 'Recette, partition {0} : taille max ({1}) inférieure au min ({2}).',
    'Recipe: mount point {0} is defined twice.': 'Recette : point de montage {0} défini deux fois.',
    'Recipe: unknown keyword “{0}{ }”, ignored by the installer (partitions {1})':
      'Recette : mot-clé « {0}{ } » inconnu, ignoré par l\'installeur (partitions {1})',
    ', did you mean “{0}{ }”?': ' — voulais-tu « {0}{ } » ?',
    'Recipe: no partition is mounted on “/”.': 'Recette : aucune partition montée sur « / ».',
    'Recipe: with partman-auto-lvm/guided_size “max” (or missing), the last volume ({0}) will take ALL the space left in the group, despite its max of {1} MB. To keep free space, set guided_size to the sum of the volumes (~{2} GB).':
      'Recette : avec partman-auto-lvm/guided_size « max » (ou absent), le dernier volume ({0}) prendra TOUT l\'espace restant du groupe, malgré son max de {1} Mo. Pour garder de l\'espace libre, mets guided_size à la somme des volumes (~{2} GB).',
    'Recipe: volume group “{0}” is used but never created (vg_name).': 'Recette : groupe de volumes « {0} » utilisé mais jamais créé (vg_name).',
    'Internal mirror without a security mirror: security updates will still come from security.debian.org (Internet). Fill in the security mirror.':
      'Miroir interne sans miroir de sécurité : les mises à jour de sécurité viendront encore de security.debian.org (Internet). Renseigne le miroir de sécurité.',
    'Internal mirror ({0}) but no apt-setup/security_host: security updates will be fetched from security.debian.org (Internet). The installer appends “/debian-security” to security_host: use host[:port][/path].':
      'Miroir interne ({0}) mais apt-setup/security_host absent : les mises à jour de sécurité seront cherchées sur security.debian.org (Internet). L\'installeur ajoute « /debian-security » à security_host : mets hôte[:port][/chemin].',
    'The installer appends “/debian-security” to this value: for an internal mirror, use host[:port][/path], e.g. apt-cache.lan:3142/security.debian.org or nexus.lan:8081/repository.':
      'L\'installeur ajoute « /debian-security » à cette valeur : pour un miroir interne, mets hôte[:port][/chemin], par ex. apt-cache.lan:3142/security.debian.org ou nexus.lan:8081/repository.',
    'Host (port allowed: apt-cache.lan:3142)': 'Hôte (port possible : apt-cache.lan:3142)',
    'DNS servers will be asked if DHCP provides none (isolated network; empty = none).':
      'les DNS seront demandés si le DHCP n\'en fournit pas (réseau isolé ; vide = aucun).',
    '🔒 Hash the passwords with SHA-512 ($6$), in the browser': '🔒 Hacher les mots de passe en SHA-512 ($6$), dans le navigateur',
    'Computed locally (WebCrypto): nothing is sent. yescrypt ($y$), Debian\'s default format, is generated with mkpasswd.':
      'Calcul local (WebCrypto) : rien n\'est envoyé. yescrypt ($y$), le format par défaut de Debian, se génère avec mkpasswd.',
    'Passwords replaced by their SHA-512 hash: the plain text is no longer in the page.':
      'Mots de passe remplacés par leur hash SHA-512 : le texte en clair n\'est plus dans la page.',
    'Nothing to hash: fields are empty or already hashed.': 'Rien à hacher : champs vides ou déjà hachés.',
    'Hashing not possible here: {0}': 'Hachage impossible ici : {0}',
    'Detected type: {0}': 'Type détecté : {0}',
    '⚠ MD5: obsolete and crackable, use yescrypt or SHA-512': '⚠ MD5 : obsolète et cassable, utilise yescrypt ou SHA-512',
    '⚠ this is not a valid crypt(3) hash': '⚠ ce n\'est pas un hash crypt(3) valide',
    '“{0}” is an MD5 hash ($1$): obsolete and crackable. Prefer yescrypt (mkpasswd -m yescrypt) or SHA-512.':
      '« {0} » est un hash MD5 ($1$) : obsolète et cassable. Préfère yescrypt (mkpasswd -m yescrypt) ou SHA-512.',
    '{0}: MD5 hash ($1$), obsolete and crackable. Prefer yescrypt ($y$) or SHA-512 ($6$).':
      '{0} : hash MD5 ($1$), obsolète et cassable. Préfère yescrypt ($y$) ou SHA-512 ($6$).',
    'The LUKS passphrase stays in clear text in the preseed: the installer accepts no hash for it, since it encrypts the disk.':
      'La phrase LUKS reste en clair dans le preseed : l\'installeur n\'en accepte pas de hash, puisqu\'elle sert à chiffrer le disque.',
    'Recipe: the installer strips “noexec” from /tmp on ext3/ext4 (partman-ext3, tested). Add it back to /target/etc/fstab via preseed/late_command.':
      'Recette : l\'installeur retire « noexec » de /tmp en ext3/ext4 (partman-ext3, testé). Remets-le dans /target/etc/fstab via preseed/late_command.',
    'Recipe: the explicit LVM partition ({0} MB) is counted ON TOP of the volumes ({1} MB) to decide whether the recipe fits the disk; if too big, the recipe is silently dropped and the installer uses “atomic”. Remove this entry: partman creates the LVM partition itself, sized to the volumes.':
      'Recette : la partition LVM explicite ({0} Mo) est comptée EN PLUS des volumes ({1} Mo) pour décider si la recette tient sur le disque ; trop grande, la recette est écartée sans prévenir et l\'installeur prend « atomic ». Supprime cette entrée : partman crée lui-même la partition LVM à la taille des volumes.',
    'Recipe: {0} partitions. The installer will drop it (and silently use “atomic”) if the disk is smaller than {1} GB':
      'Recette : {0} partitions. L\'installeur l\'écartera (et prendra « atomic » sans prévenir) si le disque fait moins de {1} Go',
    ', {0} GB with UEFI': ', {0} Go en UEFI',
    ' (decimal GB; total of all disks for multi-disk LVM).': ' (Go décimaux ; total des disques en LVM multi-disque).',
    'Malformed line: “{0}”.': 'Ligne mal formée : « {0} ».',
    '{0} already set on line {1}: only the last value counts.': '{0} déjà défini ligne {1} : seule la dernière valeur compte.',
    'Unknown type “{0}” for {1} (expected: {2}…).': 'Type « {0} » inconnu pour {1} (attendu : {2}…).',
    '{0} does not exist in the {1} installer: a typo, or a question from a package installed later?':
      '{0} n\'existe pas dans l\'installeur {1} : faute de frappe, ou question d\'un paquet installé plus tard ?',
    '{0} is of type “{1}” in the installer, not “{2}”.': '{0} est de type « {1} » dans l\'installeur, pas « {2} ».',
    '{0}: “{1}” is not in the official list': '{0} : « {1} » n\'est pas dans la liste officielle',
    ' (close: {0}).': ' (proche : {0}).',
    ' Accepted by the installer (tested).': ' Accepté par l\'installeur (testé).',
    ' Often accepted, but not guaranteed.': ' Souvent accepté, mais pas garanti.',
    '{0} is empty: the installer will stop to ask for it.': '{0} est vide : l\'installeur s\'arrêtera pour le demander.',
    '{0}: a boolean is “true” or “false”, not “{1}”.': '{0} : un booléen vaut « true » ou « false », pas « {1} ».',
    '{0}: the value must be a crypt(3) hash ($6$…, $y$…).': '{0} : la valeur doit être un hash crypt(3) ($6$…, $y$…).',
    '{0} and {1} differ.': '{0} et {1} sont différents.',
    'Unknown time zone “{0}” (e.g. Europe/Paris).': 'Fuseau horaire « {0} » inconnu (ex. Europe/Paris).',
    'Invalid locale “{0}” (e.g. en_US.UTF-8).': 'Locale « {0} » invalide (ex. fr_FR.UTF-8).',
    'Invalid partman-auto-lvm/guided_size “{0}”: expected max, a percentage (50%) or a size (20 GB, 20000 MB).':
      'partman-auto-lvm/guided_size « {0} » invalide : attendu max, un pourcentage (50%) ou une taille (20 GB, 20000 MB).',
    'partman-auto-lvm/guided_size: {0}% must be between 1 and 100.': 'partman-auto-lvm/guided_size : {0} % doit être entre 1 et 100.',
    'LVM volumes will use {0}: the rest of the disk stays free in the volume group.':
      'Les volumes LVM utiliseront {0} : le reste du disque restera libre dans le groupe de volumes.',
    'partman-auto-lvm/guided_size is ignored without LVM (“regular” method).':
      'partman-auto-lvm/guided_size est ignoré sans LVM (méthode « regular »).',
    'Several disks with the “regular” method: only LVM (or crypto) spreads over several disks.':
      'Plusieurs disques avec la méthode « regular » : seul LVM (ou crypto) répartit sur plusieurs disques.',
    'Several disks and a recipe with vg_name{ {0} }: the extra disks will go to a SECOND group (partman-auto-lvm/new_vg_name), not to {1}. Remove vg_name{ } / in_vg{ } and name the group with partman-auto-lvm/new_vg_name.':
      'Plusieurs disques et recette avec vg_name{ {0} } : les disques supplémentaires iront dans un SECOND groupe (partman-auto-lvm/new_vg_name), pas dans {1}. Retire vg_name{ } / in_vg{ } et nomme le groupe avec partman-auto-lvm/new_vg_name.',
    'LVM across several disks: capacities add up, with no redundancy (one disk lost = group lost).':
      'LVM sur plusieurs disques : capacités additionnées, sans redondance (un disque perdu = groupe perdu).',
    'LVM group with no set name: it will be called “<hostname>-vg” (partman-auto-lvm/new_vg_name).':
      'Groupe LVM sans nom imposé : il s\'appellera « <nom de machine>-vg » (partman-auto-lvm/new_vg_name).',
    'netcfg/disable_dhcp is the old key: use netcfg/disable_autoconfig.':
      'netcfg/disable_dhcp est l\'ancienne clé : utilise netcfg/disable_autoconfig.',
    'Missing {0}: {1}': 'Manque {0} : {1}',
    '{0} error(s), {1} warning(s)': '{0} erreur(s), {1} avertissement(s)',
    'No disk set: with several disks, the installer will ask which one to use.':
      'Aucun disque imposé : avec plusieurs disques, l\'installeur demandera lequel utiliser.',
    'the language will be asked (or English by default).': 'la langue sera demandée (ou anglais par défaut).',
    'the keyboard will be asked (or us by default).': 'le clavier sera demandé (ou us par défaut).',
    'hostname asked, or “debian” by default.': 'nom de machine demandé ou « debian » par défaut.',
    'domain asked if DHCP does not provide one.': 'domaine demandé si le DHCP n\'en fournit pas.',
    'the static IP will be asked.': 'l\'IP fixe sera demandée.',
    'the mirror country will be asked.': 'le pays du miroir sera demandé.',
    'the mirror will be asked.': 'le miroir sera demandé.',
    'the proxy will be asked (leave the value empty if none).': 'le proxy sera demandé (laisser la valeur vide si aucun).',
    'root will be enabled and its password asked.': 'root sera activé et son mot de passe demandé.',
    'root password asked.': 'mot de passe root demandé.',
    'the user will be asked.': 'l\'utilisateur sera demandé.',
    'user password asked.': 'mot de passe utilisateur demandé.',
    'time zone asked or guessed from the country.': 'fuseau demandé ou déduit du pays.',
    'partitioning will be manual.': 'le partitionnement sera manuel.',
    'partitioning will ask for confirmation.': 'le partitionnement demandera confirmation.',
    'LVM will ask for confirmation.': 'LVM demandera confirmation.',
    'if the disk already holds LVM, its removal will be asked.': 'si le disque contient déjà du LVM, sa suppression sera demandée.',
    'the LUKS passphrase will be asked.': 'la phrase de passe LUKS sera demandée.',
    'the software selection will be asked.': 'le choix des logiciels sera demandé.',
    'popcon participation will be asked.': 'la participation à popcon sera demandée.',
    'the GRUB disk will be asked if there are several disks.': 'le disque de GRUB sera demandé s\'il y a plusieurs disques.',
    'the final screen will wait for confirmation.': 'l\'écran de fin attendra une validation.',
  };

  const norm = s => s.replace(/\s+/g, ' ').trim();
  const fmt = (s, a) => s.replace(/\{(\d+)\}/g, (m, i) => (a[i] === undefined ? m : a[i]));
  const hasStore = (() => { try { return typeof window !== 'undefined' && typeof document !== 'undefined' && !!window.localStorage; } catch (e) { return false; } })();
  let lang = 'fr';
  if (hasStore && ['fr', 'en'].includes(localStorage.getItem('lang'))) lang = localStorage.getItem('lang');
  // Browser language on first visit (not on the command line: Node also has a navigator).
  else if (typeof document !== 'undefined' && navigator.language && !navigator.language.startsWith('fr')) lang = 'en';

  function t(s, ...a) {
    return fmt(lang === 'fr' && Object.prototype.hasOwnProperty.call(FR, s) ? FR[s] : s, a);
  }

  // Page: each text node keeps its original English; it is replaced (or restored) on language change.
  const original = new WeakMap();
  const SKIP = '#out,#testcmd,#bootline,#packer,#lint,#lintPaste,#warnings,#lvsum,#lvs,#langbox,#hashmsg,#rootpwtype,#userpwtype';
  function translatePage() {
    document.documentElement.lang = lang;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: n => {
        const p = n.parentElement;
        if (!p || ['SCRIPT', 'STYLE', 'TEXTAREA'].includes(p.tagName) || p.closest(SKIP)) return NodeFilter.FILTER_REJECT;
        return n.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    for (let n; (n = walker.nextNode());) {
      if (!original.has(n)) original.set(n, n.textContent);
      const en = original.get(n), key = norm(en);
      if (lang === 'fr' && Object.prototype.hasOwnProperty.call(FR, key)) {
        const [, lead, , trail] = en.match(/^(\s*)([\s\S]*?)(\s*)$/);
        n.textContent = lead + FR[key] + trail;
      } else n.textContent = en;
    }
    const title = 'Debian 13 (trixie) preseed generator';
    document.title = t(title);
  }

  function setLang(l) {
    if (!['fr', 'en'].includes(l)) return;
    lang = l;
    if (hasStore) localStorage.setItem('lang', l);
    if (typeof document !== 'undefined') {
      translatePage();
      document.dispatchEvent(new Event('langchange'));
    }
  }

  const api = { t, setLang, lang: () => lang, translatePage, FR };
  if (typeof window !== 'undefined') window.I18N = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
