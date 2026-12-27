// Traduction FR → EN, entièrement dans le navigateur (et en ligne de commande pour le validateur).
// Le français est la langue source : il reste tel quel dans le HTML et le code, et sert de clé.
//   t('Volume « {0} » : taille invalide.', nom)  → texte traduit, {n} remplacés par les arguments
// Une clé absente du dictionnaire reste en français (jamais de texte vide).
(function () {
  const EN = {
    // ---------- Page ----------
    'Générateur de preseed Debian 13 (trixie)': 'Debian 13 (trixie) preseed generator',
    'Langue, clavier, heure': 'Language, keyboard, time',
    'Clavier (xkb)': 'Keyboard (xkb)',
    'Fuseau horaire': 'Time zone',
    'Serveur NTP (vide = défaut Debian)': 'NTP server (empty = Debian default)',
    'Réseau': 'Network',
    "Nom d'hôte": 'Hostname',
    'Domaine': 'Domain',
    'IP fixe': 'Static IP',
    'Adresse IP': 'IP address',
    'Masque': 'Netmask',
    'Passerelle': 'Gateway',
    'DNS (séparés par des espaces)': 'DNS (space-separated)',
    'Source des paquets': 'Package source',
    'Miroir HTTP (Internet ou miroir interne)': 'HTTP mirror (Internet or internal mirror)',
    'Aucun réseau : DVD/BD complet (airgap)': 'No network: full DVD/BD (air-gapped)',
    "Démarre sur l'ISO DVD-1 (ou BD) de Debian 13 : tout s'installe depuis le disque, sans miroir ni mises à jour de sécurité. Les paquets supplémentaires doivent être sur le DVD. Pour un réseau isolé avec un miroir interne, choisis plutôt « Miroir HTTP » et mets son adresse.":
      'Boot the Debian 13 DVD-1 (or BD) ISO: everything is installed from the disc, with no mirror and no security updates. Extra packages must be on the DVD. For an isolated network with an internal mirror, pick “HTTP mirror” instead and enter its address.',
    'Hôte': 'Host',
    'Répertoire': 'Directory',
    'Proxy (vide = aucun)': 'Proxy (empty = none)',
    'Dépôt non-free-firmware': 'non-free-firmware repository',
    'Miroir de sécurité (vide = security.debian.org)': 'Security mirror (empty = security.debian.org)',
    'Ne pas installer les paquets recommandés (installation minimale)': "Don't install recommended packages (minimal install)",
    'Comptes': 'Accounts',
    'Les mots de passe ci-dessous sont déjà chiffrés (hash': 'The passwords below are already hashed (',
    'ou': 'or',
    ')': ')',
    'Pour générer un hash :': 'To generate a hash:',
    "Activer le compte root (sinon l'utilisateur obtient sudo)": 'Enable the root account (otherwise the user gets sudo)',
    'Mot de passe root': 'Root password',
    'Nom complet': 'Full name',
    'Identifiant': 'Username',
    'UID (vide = 1000)': 'UID (empty = 1000)',
    'Mot de passe': 'Password',
    'sudo sans mot de passe (NOPASSWD)': 'Passwordless sudo (NOPASSWD)',
    'Clé SSH publique (authorized_keys)': 'SSH public key (authorized_keys)',
    'Disque': 'Disk',
    'Premier disque interne détecté': 'First internal disk found',
    'Tous les disques internes détectés (LVM sur n disques)': 'All internal disks found (LVM across n disks)',
    'Disques précis': 'Specific disks',
    "Disques séparés par des espaces : le premier reçoit /boot, l'EFI et GRUB, les suivants sont ajoutés entiers au groupe LVM":
      'Space-separated disks: the first one gets /boot, EFI and GRUB, the others are added whole to the LVM group',
    '⚠ LVM sur plusieurs disques additionne les capacités': '⚠ LVM across several disks adds up their capacity',
    'sans redondance': 'with no redundancy',
    ': si un disque meurt, tout le groupe est perdu.': ': if one disk dies, the whole group is lost.',
    'Méthode': 'Method',
    'Partitions classiques': 'Plain partitions',
    'LVM chiffré (LUKS)': 'Encrypted LVM (LUKS)',
    'Phrase de passe LUKS': 'LUKS passphrase',
    'Nom du groupe de volumes': 'Volume group name',
    'Espace du groupe LVM utilisé par les volumes': 'LVM group space used by the volumes',
    'Tout (aucun espace libre)': 'All (no free space)',
    'Un pourcentage': 'A percentage',
    'Une taille fixe': 'A fixed size',
    'Pourcentage utilisé': 'Percentage used',
    'Taille utilisée': 'Size used',
    'Go': 'GB',
    'Le reste du disque reste libre dans le groupe de volumes :': 'The rest of the disk stays free in the volume group:',
    'pour agrandir un volume plus tard.': 'to grow a volume later.',
    'Schéma': 'Layout',
    'Tout dans une partition': 'All in one partition',
    '/home séparé': 'Separate /home',
    '/home, /var, /tmp séparés': 'Separate /home, /var, /tmp',
    'Volumes LVM sur mesure (tailles fixes, reste libre)': 'Custom LVM volumes (fixed sizes, rest left free)',
    'Modèles :': 'Templates:',
    'packer-home (CIS, tailles fixes)': 'packer-home (CIS, fixed sizes)',
    'CIS extensible': 'CIS, growable',
    'Point de montage': 'Mount point',
    'Taille (Go)': 'Size (GB)',
    'Prend le reste': 'Takes the rest',
    '+ volume': '+ volume',
    'Options de montage durcies (CIS, comme un kickstart RHEL) : nodev/nosuid/noexec sur /tmp, /var/tmp, /var/log, /var/log/audit, /dev/shm ; nodev/nosuid sur /home, /var':
      'Hardened mount options (CIS, like a RHEL kickstart): nodev/nosuid/noexec on /tmp, /var/tmp, /var/log, /var/log/audit, /dev/shm; nodev/nosuid on /home, /var',
    "Un volume à taille fixe n'occupe que sa taille : le reste du disque reste libre dans le groupe (": 'A fixed-size volume only takes its own size: the rest of the disk stays free in the group (',
    ', colonne VFree) pour un': ', VFree column) for a later',
    'plus tard. Écris': '. Type',
    'comme point de montage pour la swap.': 'as the mount point for swap.',
    'Logiciels': 'Software',
    'Utilitaires standard': 'Standard utilities',
    'Serveur SSH': 'SSH server',
    'Serveur web': 'Web server',
    'Environnement de bureau': 'Desktop environment',
    "Aucune tâche cochée = tasksel n'est pas lancé (comme packer-home).": 'No task ticked = tasksel is not run (like packer-home).',
    'Paquets supplémentaires': 'Extra packages',
    "Mise à jour pendant l'installation": 'Upgrade during install',
    'Aucune': 'None',
    "Fin d'installation": 'End of install',
    'Redémarrer': 'Reboot',
    'Éteindre (pratique pour Packer / tests)': 'Power off (handy for Packer / tests)',
    "Commande late_command supplémentaire (exécutée dans l'installeur, système monté sur /target)": 'Extra late_command (runs in the installer, system mounted on /target)',
    'Vérification': 'Check',
    'Télécharger preseed.cfg': 'Download preseed.cfg',
    'Copier': 'Copy',
    'Vérifier un preseed existant': 'Check an existing preseed',
    "Colle un preseed (ou choisis un fichier) : il est analysé dans ton navigateur, rien n'est envoyé.": 'Paste a preseed (or pick a file): it is checked in your browser, nothing is sent.',
    'Tester dans QEMU': 'Test in QEMU',
    "Télécharge le kernel/initrd netboot officiel (vérifiés par SHA256), injecte le preseed dans l'initrd, installe sur un disque virtuel puis démarre le système installé :":
      'Downloads the official netboot kernel/initrd (SHA256-checked), injects the preseed into the initrd, installs to a virtual disk, then boots the installed system:',
    'Démarrer à nouveau le système déjà installé (SSH sur le port 2222) :': 'Boot the installed system again (SSH on port 2222):',
    'Utiliser sur une vraie machine': 'Use on a real machine',
    'python3 -m http.server 8000 # dans le dossier contenant preseed.cfg': 'python3 -m http.server 8000 # in the folder holding preseed.cfg',
    "Puis, au menu de l'ISO netinst :": 'Then, in the netinst ISO menu:',
    ', ou touche': ', or press',
    'et ajouter à la ligne du noyau :': 'and append to the kernel line:',
    'À coller dans la source, avec': 'Paste into the source, with',
    'à côté du': 'next to the',

    'ⓘ': 'ⓘ',
    'Injecter le preseed dans une ISO Debian': 'Inject the preseed into a Debian ISO',
    '(clé USB, sans serveur HTTP, airgap)': '(USB stick, no HTTP server, air-gapped)',
    "Le preseed est ajouté à la fin de l'initrd de l'installeur : il est lu dès le démarrage, sans réseau. Marche avec l'ISO netinst comme avec le DVD. Paquet nécessaire :":
      "The preseed is appended to the installer's initrd: it is read right at boot, with no network. Works with the netinst ISO as well as the DVD. Required package:",
    '1. Extraire les deux initrd (installeur texte et graphique) :': '1. Extract both initrds (text and graphical installer):',
    '2. Y ajouter preseed.cfg (dans le dossier courant), sans les décompresser :': '2. Append preseed.cfg (in the current folder) to them, without unpacking:',
    "3. Reconstruire l'ISO en gardant le démarrage BIOS et UEFI d'origine :": '3. Rebuild the ISO, keeping the original BIOS and UEFI boot:',
    '4. Écrire sur une clé (vérifie le nom du disque avec lsblk) :': '4. Write it to a USB stick (check the disk name with lsblk):',
    "Au menu de démarrage, choisis « Install » ou « Graphical install » dans les 20 secondes (sinon l'installation avec synthèse vocale démarre) : le reste est automatique. md5sum.txt n'est plus à jour, ce qui ne gêne que le test d'intégrité du support (option du menu).":
      'In the boot menu, pick “Install” or “Graphical install” within 20 seconds (otherwise the speech synthesis install starts): the rest is automatic. md5sum.txt is no longer up to date, which only affects the media integrity check (a menu option).',

    // ---------- Sections du preseed ----------
    'Langue et clavier': 'Language and keyboard',
    'Miroir': 'Mirror',
    'Horloge': 'Clock',
    'Partitionnement': 'Partitioning',
    'Chargeur de démarrage': 'Boot loader',
    'Commandes de fin': 'Late commands',
    'Fin': 'Finish',
    '# Preseed Debian 13 (trixie) généré le {0}': '# Debian 13 (trixie) preseed generated on {0}',

    // ---------- Générateur ----------
    'Volume « {0} » : un point de montage commence par /.': 'Volume “{0}”: a mount point starts with /.',
    'Point de montage {0} en double.': 'Mount point {0} is used twice.',
    'Volume {0} : taille invalide.': 'Volume {0}: invalid size.',
    'Volumes LVM : il faut un volume monté sur « / ».': 'LVM volumes: one volume must be mounted on “/”.',
    'Volumes : {0} Go + /boot 0,5 Go (+ EFI 0,5 Go en UEFI). ': 'Volumes: {0} GB + /boot 0.5 GB (+ EFI 0.5 GB with UEFI). ',
    "Un volume prend le reste : pas d'espace libre.": 'One volume takes the rest: no free space.',
    'Disque de {0} Go minimum, le reste restera libre dans {1}.': 'Disk of at least {0} GB, the rest stays free in {1}.',
    'Disques de {0} Go minimum au total, le reste restera libre dans {1}.': 'Disks of at least {0} GB in total, the rest stays free in {1}.',
    'Pourcentage LVM invalide (1 à 100) : « max » utilisé.': 'Invalid LVM percentage (1 to 100): using “max”.',
    'Taille LVM invalide : « max » utilisé.': 'Invalid LVM size: using “max”.',
    'IP fixe : le champ « {0} » est vide.': 'Static IP: the “{0}” field is empty.',
    'IP fixe : dans le test QEMU (réseau user), utilise 10.0.2.15 / 255.255.255.0, passerelle 10.0.2.2, DNS 10.0.2.3.':
      'Static IP: in the QEMU test (user network), use 10.0.2.15 / 255.255.255.0, gateway 10.0.2.2, DNS 10.0.2.3.',
    "Miroir : l'hôte est vide.": 'Mirror: the host is empty.',
    '« {0} » ne ressemble pas à un hash crypt(3).': '“{0}” does not look like a crypt(3) hash.',
    "Mot de passe root vide : l'installeur s'arrêtera pour le demander.": 'Empty root password: the installer will stop to ask for it.',
    'Identifiant utilisateur vide.': 'Empty username.',
    "Mot de passe utilisateur vide : l'installeur s'arrêtera pour le demander.": 'Empty user password: the installer will stop to ask for it.',
    'Mots de passe en clair dans le fichier : préfère un hash si le preseed est servi en HTTP.': 'Plain-text passwords in the file: prefer a hash if the preseed is served over HTTP.',
    'UID invalide : un nombre est attendu.': 'Invalid UID: a number is expected.',
    "Aucun disque indiqué : l'installeur demandera lequel utiliser.": 'No disk given: the installer will ask which one to use.',
    '« {0} » ne ressemble pas à un disque (/dev/sda, /dev/nvme0n1…).': '“{0}” does not look like a disk (/dev/sda, /dev/nvme0n1…).',
    'Un disque est listé deux fois.': 'A disk is listed twice.',
    'Plusieurs disques demandent LVM (partman ne répartit pas des partitions classiques) : méthode forcée à LVM.': 'Several disks need LVM (partman does not spread plain partitions): method forced to LVM.',
    'Les volumes sur mesure demandent LVM : méthode forcée à LVM.': 'Custom volumes need LVM: method forced to LVM.',
    "Phrase de passe LUKS vide : l'installeur s'arrêtera pour la demander.": 'Empty LUKS passphrase: the installer will stop to ask for it.',
    'LUKS : la phrase de passe sera demandée à chaque démarrage.': 'LUKS: the passphrase will be asked at every boot.',
    'Un bureau est coché sans « Environnement de bureau ».': 'A desktop is ticked without “Desktop environment”.',
    "Airgap : les paquets supplémentaires doivent être présents sur le DVD, sinon l'installation échoue.": 'Air-gapped: extra packages must be on the DVD, otherwise the install fails.',
    'La clé SSH contient une apostrophe : elle cassera la late_command.': 'The SSH key contains an apostrophe: it will break the late_command.',
    'NOPASSWD avec root activé : ajoute « sudo » aux paquets.': 'NOPASSWD with root enabled: add “sudo” to the packages.',
    "CIS : pas de volume séparé pour {0} — leurs options de montage ne s'appliquent pas.": 'CIS: no separate volume for {0}, so their mount options do not apply.',
    '# ⚠ « Éteindre » est coché : Packer attend un redémarrage pour se connecter en SSH.': '# ⚠ “Power off” is ticked: Packer waits for a reboot to connect over SSH.',
    '# lis-le avant de le lancer': '# read it before running it',
    '# plusieurs disques :': '# several disks:',
    'IP_DE_TON_PC': 'YOUR_PC_IP',

    // ---------- Validateur ----------
    '{0} erreur(s)': '{0} error(s)',
    'Aucune erreur': 'No errors',
    '{0} avertissement(s) — dictionnaire Debian {1}, {2} questions': '{0} warning(s), Debian {1} dictionary, {2} questions',
    'ligne {0} : ': 'line {0}: ',
    "Recette : il manque l'en-tête « nom :: ».": 'Recipe: the “name ::” header is missing.',
    'Recette : la dernière partition doit se terminer par « . ».': 'Recipe: the last partition must end with “.”.',
    'Recette, partition {0} : attendu « min priorité max système_de_fichiers », trouvé « {1}… ».': 'Recipe, partition {0}: expected “min priority max filesystem”, found “{1}…”.',
    'Recette, partition {0} : système de fichiers « {1} » inconnu': 'Recipe, partition {0}: unknown filesystem “{1}”',
    ' (partman attend « linux-swap »).': ' (partman expects “linux-swap”).',
    'Recette, partition {0} : taille max ({1}) inférieure au min ({2}).': 'Recipe, partition {0}: max size ({1}) is below min ({2}).',
    'Recette : point de montage {0} défini deux fois.': 'Recipe: mount point {0} is defined twice.',
    "Recette : mot-clé « {0}{ } » inconnu, ignoré par l'installeur (partitions {1})": 'Recipe: unknown keyword “{0}{ }”, ignored by the installer (partitions {1})',
    ' — voulais-tu « {0}{ } » ?': ', did you mean “{0}{ }”?',
    'Recette : aucune partition montée sur « / ».': 'Recipe: no partition is mounted on “/”.',
    "Recette : avec partman-auto-lvm/guided_size « max » (ou absent), le dernier volume ({0}) prendra TOUT l'espace restant du groupe, malgré son max de {1} Mo. Pour garder de l'espace libre, mets guided_size à la somme des volumes (~{2} GB).":
      'Recipe: with partman-auto-lvm/guided_size “max” (or missing), the last volume ({0}) will take ALL the space left in the group, despite its max of {1} MB. To keep free space, set guided_size to the sum of the volumes (~{2} GB).',
    'Recette : groupe de volumes « {0} » utilisé mais jamais créé (vg_name).': 'Recipe: volume group “{0}” is used but never created (vg_name).',
    "Miroir interne sans miroir de sécurité : les mises à jour de sécurité viendront encore de security.debian.org (Internet). Renseigne le miroir de sécurité.":
      'Internal mirror without a security mirror: security updates will still come from security.debian.org (Internet). Fill in the security mirror.',
    "Miroir interne ({0}) mais apt-setup/security_host absent : les mises à jour de sécurité seront cherchées sur security.debian.org (Internet). L'installeur ajoute « /debian-security » à security_host : mets hôte[:port][/chemin].":
      'Internal mirror ({0}) but no apt-setup/security_host: security updates will be fetched from security.debian.org (Internet). The installer appends “/debian-security” to security_host: use host[:port][/path].',
    "L'installeur ajoute « /debian-security » à cette valeur : pour un miroir interne, mets hôte[:port][/chemin], par ex. apt-cache.lan:3142/security.debian.org ou nexus.lan:8081/repository.":
      'The installer appends “/debian-security” to this value: for an internal mirror, use host[:port][/path], e.g. apt-cache.lan:3142/security.debian.org or nexus.lan:8081/repository.',
    "Hôte (port possible : apt-cache.lan:3142)": 'Host (port allowed: apt-cache.lan:3142)',
    "les DNS seront demandés si le DHCP n'en fournit pas (réseau isolé ; vide = aucun).":
      'DNS servers will be asked if DHCP provides none (isolated network; empty = none).',
    "🔒 Hacher les mots de passe en SHA-512 ($6$), dans le navigateur":
      '🔒 Hash the passwords with SHA-512 ($6$), in the browser',
    "Calcul local (WebCrypto) : rien n'est envoyé. yescrypt ($y$), le format par défaut de Debian, se génère avec mkpasswd.":
      'Computed locally (WebCrypto): nothing is sent. yescrypt ($y$), Debian\'s default format, is generated with mkpasswd.',
    "Mots de passe remplacés par leur hash SHA-512 : le texte en clair n'est plus dans la page.":
      'Passwords replaced by their SHA-512 hash: the plain text is no longer in the page.',
    "Rien à hacher : champs vides ou déjà hachés.":
      'Nothing to hash: fields are empty or already hashed.',
    "Hachage impossible ici : {0}":
      'Hashing not possible here: {0}',
    "Type détecté : {0}":
      'Detected type: {0}',
    "⚠ MD5 : obsolète et cassable, utilise yescrypt ou SHA-512":
      '⚠ MD5: obsolete and crackable, use yescrypt or SHA-512',
    "⚠ ce n'est pas un hash crypt(3) valide":
      '⚠ this is not a valid crypt(3) hash',
    "« {0} » est un hash MD5 ($1$) : obsolète et cassable. Préfère yescrypt (mkpasswd -m yescrypt) ou SHA-512.":
      '“{0}” is an MD5 hash ($1$): obsolete and crackable. Prefer yescrypt (mkpasswd -m yescrypt) or SHA-512.',
    "{0} : hash MD5 ($1$), obsolète et cassable. Préfère yescrypt ($y$) ou SHA-512 ($6$).":
      '{0}: MD5 hash ($1$), obsolete and crackable. Prefer yescrypt ($y$) or SHA-512 ($6$).',
    "La phrase LUKS reste en clair dans le preseed : l'installeur n'en accepte pas de hash, puisqu'elle sert à chiffrer le disque.":
      'The LUKS passphrase stays in clear text in the preseed: the installer accepts no hash for it, since it encrypts the disk.',
    "Recette : l'installeur retire « noexec » de /tmp en ext3/ext4 (partman-ext3, testé). Remets-le dans /target/etc/fstab via preseed/late_command.":
      'Recipe: the installer strips “noexec” from /tmp on ext3/ext4 (partman-ext3, tested). Add it back to /target/etc/fstab via preseed/late_command.',
    "Recette : la partition LVM explicite ({0} Mo) est comptée EN PLUS des volumes ({1} Mo) pour décider si la recette tient sur le disque ; trop grande, la recette est écartée sans prévenir et l'installeur prend « atomic ». Supprime cette entrée : partman crée lui-même la partition LVM à la taille des volumes.":
      'Recipe: the explicit LVM partition ({0} MB) is counted ON TOP of the volumes ({1} MB) to decide whether the recipe fits the disk; if too big, the recipe is silently dropped and the installer uses “atomic”. Remove this entry: partman creates the LVM partition itself, sized to the volumes.',
    "Recette : {0} partitions. L'installeur l'écartera (et prendra « atomic » sans prévenir) si le disque fait moins de {1} Go":
      'Recipe: {0} partitions. The installer will drop it (and silently use “atomic”) if the disk is smaller than {1} GB',
    ', {0} Go en UEFI': ', {0} GB with UEFI',
    ' (Go décimaux ; total des disques en LVM multi-disque).': ' (decimal GB; total of all disks for multi-disk LVM).',
    'Ligne mal formée : « {0} ».': 'Malformed line: “{0}”.',
    '{0} déjà défini ligne {1} : seule la dernière valeur compte.': '{0} already set on line {1}: only the last value counts.',
    'Type « {0} » inconnu pour {1} (attendu : {2}…).': 'Unknown type “{0}” for {1} (expected: {2}…).',
    "{0} n'existe pas dans l'installeur {1} : faute de frappe, ou question d'un paquet installé plus tard ?": '{0} does not exist in the {1} installer: a typo, or a question from a package installed later?',
    "{0} est de type « {1} » dans l'installeur, pas « {2} ».": '{0} is of type “{1}” in the installer, not “{2}”.',
    "{0} : « {1} » n'est pas dans la liste officielle": '{0}: “{1}” is not in the official list',
    ' (proche : {0}).': ' (close: {0}).',
    " Accepté par l'installeur (testé).": ' Accepted by the installer (tested).',
    ' Souvent accepté, mais pas garanti.': ' Often accepted, but not guaranteed.',
    "{0} est vide : l'installeur s'arrêtera pour le demander.": '{0} is empty: the installer will stop to ask for it.',
    '{0} : un booléen vaut « true » ou « false », pas « {1} ».': '{0}: a boolean is “true” or “false”, not “{1}”.',
    '{0} : la valeur doit être un hash crypt(3) ($6$…, $y$…).': '{0}: the value must be a crypt(3) hash ($6$…, $y$…).',
    '{0} et {1} sont différents.': '{0} and {1} differ.',
    'Fuseau horaire « {0} » inconnu (ex. Europe/Paris).': 'Unknown time zone “{0}” (e.g. Europe/Paris).',
    'Locale « {0} » invalide (ex. fr_FR.UTF-8).': 'Invalid locale “{0}” (e.g. en_US.UTF-8).',
    'partman-auto-lvm/guided_size « {0} » invalide : attendu max, un pourcentage (50%) ou une taille (20 GB, 20000 MB).': 'Invalid partman-auto-lvm/guided_size “{0}”: expected max, a percentage (50%) or a size (20 GB, 20000 MB).',
    'partman-auto-lvm/guided_size : {0} % doit être entre 1 et 100.': 'partman-auto-lvm/guided_size: {0}% must be between 1 and 100.',
    'Les volumes LVM utiliseront {0} : le reste du disque restera libre dans le groupe de volumes.': 'LVM volumes will use {0}: the rest of the disk stays free in the volume group.',
    'partman-auto-lvm/guided_size est ignoré sans LVM (méthode « regular »).': 'partman-auto-lvm/guided_size is ignored without LVM (“regular” method).',
    'Plusieurs disques avec la méthode « regular » : seul LVM (ou crypto) répartit sur plusieurs disques.': 'Several disks with the “regular” method: only LVM (or crypto) spreads over several disks.',
    'Plusieurs disques et recette avec vg_name{ {0} } : les disques supplémentaires iront dans un SECOND groupe (partman-auto-lvm/new_vg_name), pas dans {1}. Retire vg_name{ } / in_vg{ } et nomme le groupe avec partman-auto-lvm/new_vg_name.':
      'Several disks and a recipe with vg_name{ {0} }: the extra disks will go to a SECOND group (partman-auto-lvm/new_vg_name), not to {1}. Remove vg_name{ } / in_vg{ } and name the group with partman-auto-lvm/new_vg_name.',
    'LVM sur plusieurs disques : capacités additionnées, sans redondance (un disque perdu = groupe perdu).': 'LVM across several disks: capacities add up, with no redundancy (one disk lost = group lost).',
    "Groupe LVM sans nom imposé : il s'appellera « <nom de machine>-vg » (partman-auto-lvm/new_vg_name).": 'LVM group with no set name: it will be called “<hostname>-vg” (partman-auto-lvm/new_vg_name).',
    "netcfg/disable_dhcp est l'ancienne clé : utilise netcfg/disable_autoconfig.": 'netcfg/disable_dhcp is the old key: use netcfg/disable_autoconfig.',
    'Manque {0} : {1}': 'Missing {0}: {1}',
    '{0} erreur(s), {1} avertissement(s)': '{0} error(s), {1} warning(s)',
    "Aucun disque imposé : avec plusieurs disques, l'installeur demandera lequel utiliser.": 'No disk set: with several disks, the installer will ask which one to use.',
    'la langue sera demandée (ou anglais par défaut).': 'the language will be asked (or English by default).',
    'le clavier sera demandé (ou us par défaut).': 'the keyboard will be asked (or us by default).',
    'nom de machine demandé ou « debian » par défaut.': 'hostname asked, or “debian” by default.',
    "domaine demandé si le DHCP n'en fournit pas.": 'domain asked if DHCP does not provide one.',
    "l'IP fixe sera demandée.": 'the static IP will be asked.',
    'le pays du miroir sera demandé.': 'the mirror country will be asked.',
    'le miroir sera demandé.': 'the mirror will be asked.',
    'le proxy sera demandé (laisser la valeur vide si aucun).': 'the proxy will be asked (leave the value empty if none).',
    'root sera activé et son mot de passe demandé.': 'root will be enabled and its password asked.',
    'mot de passe root demandé.': 'root password asked.',
    "l'utilisateur sera demandé.": 'the user will be asked.',
    'mot de passe utilisateur demandé.': 'user password asked.',
    'fuseau demandé ou déduit du pays.': 'time zone asked or guessed from the country.',
    'le partitionnement sera manuel.': 'partitioning will be manual.',
    'le partitionnement demandera confirmation.': 'partitioning will ask for confirmation.',
    'LVM demandera confirmation.': 'LVM will ask for confirmation.',
    'si le disque contient déjà du LVM, sa suppression sera demandée.': 'if the disk already holds LVM, its removal will be asked.',
    'la phrase de passe LUKS sera demandée.': 'the LUKS passphrase will be asked.',
    'le choix des logiciels sera demandé.': 'the software selection will be asked.',
    'la participation à popcon sera demandée.': 'popcon participation will be asked.',
    "le disque de GRUB sera demandé s'il y a plusieurs disques.": 'the GRUB disk will be asked if there are several disks.',
    "l'écran de fin attendra une validation.": 'the final screen will wait for confirmation.',
  };

  const norm = s => s.replace(/\s+/g, ' ').trim();
  const fmt = (s, a) => s.replace(/\{(\d+)\}/g, (m, i) => (a[i] === undefined ? m : a[i]));
  const hasStore = (() => { try { return typeof window !== 'undefined' && typeof document !== 'undefined' && !!window.localStorage; } catch (e) { return false; } })();
  let lang = 'fr';
  if (hasStore && ['fr', 'en'].includes(localStorage.getItem('lang'))) lang = localStorage.getItem('lang');
  // Langue du navigateur au premier passage (pas en ligne de commande : Node a aussi un navigator).
  else if (typeof document !== 'undefined' && navigator.language && !navigator.language.startsWith('fr')) lang = 'en';

  function t(s, ...a) {
    return fmt(lang === 'en' && Object.prototype.hasOwnProperty.call(EN, s) ? EN[s] : s, a);
  }

  // Page : chaque nœud texte garde son français d'origine ; on le remplace (ou le remet) au changement.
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
      const fr = original.get(n), key = norm(fr);
      if (lang === 'en' && Object.prototype.hasOwnProperty.call(EN, key)) {
        const [, lead, , trail] = fr.match(/^(\s*)([\s\S]*?)(\s*)$/);
        n.textContent = lead + EN[key] + trail;
      } else n.textContent = fr;
    }
    const title = 'Générateur de preseed Debian 13 (trixie)';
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

  const api = { t, setLang, lang: () => lang, translatePage, EN };
  if (typeof window !== 'undefined') window.I18N = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
