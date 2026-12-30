// EN → FR translation, entirely in the browser (and on the command line for the validator).
// English is the source language: it stays as is in the HTML and the code, and is the key.
//   t('Volume “{0}”: invalid size.', name)  → translated text, {n} replaced by the arguments
// A key missing from the dictionary stays in English (never an empty text).
(function () {
  const FR = {
    // ---------- Page ----------
    'Wrap long lines': 'Couper les lignes longues',
    'No network: the preseed has to be on the install medium itself. Inject it into the DVD ISO (steps just below, with debian-13-amd64-DVD-1.iso instead of the netinst ISO).': 'Pas de réseau : le preseed doit être sur le support d\'installation lui-même. À injecter dans l\'ISO du DVD (étapes juste en dessous, avec debian-13-amd64-DVD-1.iso au lieu de l\'ISO netinst).',
    'SSH: keys only (no password login, no root login)': 'SSH : clés seulement (ni connexion par mot de passe, ni root)',
    'The preseed is appended to the installer\'s initrd: it is read right at boot, with no network. Works with the netinst ISO as well as the DVD. Required packages: xorriso, cpio, gzip.': 'Le preseed est ajouté à la fin de l\'initrd de l\'installeur : il est lu dès le démarrage, sans réseau. Marche avec l\'ISO netinst comme avec le DVD. Paquets nécessaires : xorriso, cpio, gzip.',
    'Generated preseed': 'Preseed généré',
    'Preseed to check': 'Preseed à vérifier',
    'Form restored from your last visit. Passwords, hashes and the LUKS passphrase are never stored: type them again.': 'Formulaire repris de la dernière visite. Les mots de passe, les hash et la phrase LUKS ne sont jamais enregistrés : ils sont à saisir à nouveau.',
    'Power off (QEMU tests; Packer needs Reboot)': 'Éteindre (tests QEMU ; Packer a besoin de Redémarrer)',
    'Fill in the form: the preseed is written alongside and checked as you type.': 'Remplir le formulaire : le preseed s\'écrit à côté et se vérifie au fil de la saisie.',
    'Already have a preseed? Check it.': 'Déjà un preseed ? Le vérifier.',
    'Reset the form': 'Réinitialiser le formulaire',
    'DNS (separated by spaces or commas)': 'DNS (séparés par des espaces ou des virgules)',
    'Security mirror': 'Miroir de sécurité',
    'deb.debian.org (worldwide CDN, recommended)': 'deb.debian.org (CDN mondial, recommandé)',
    'Other: type a host…': 'Autre : saisir un hôte…',
    'Hash': 'Hacher',
    'Hashed password': 'Mot de passe haché',
    'Root hashed password': 'Mot de passe root haché',
    'Mirror host (optionally followed by :port)': 'Hôte du miroir (éventuellement suivi de :port)',
    'CIS, fixed sizes': 'CIS, tailles fixes',
    'No task ticked = tasksel is not run (minimal system).': 'Aucune tâche cochée = tasksel n\'est pas lancé (système minimal).',
    'Open a file…': 'Ouvrir un fichier…',
    'Debian 13 (trixie) preseed generator': 'Générateur de preseed Debian 13 (trixie)',
    'Language, keyboard, time': 'Langue, clavier, heure',
    'Basic': 'Basique',
    'Advanced': 'Avancé',
    'Language and country (locale)': 'Langue et pays (locale)',
    'Keyboard': 'Clavier',
    'The lists are the installer\'s own: picking a locale also suggests its keyboard and time zone.':
      'Les listes sont celles de l\'installeur : choisir une locale propose aussi son clavier et son fuseau horaire.',
    'Extra locales (generated alongside the main one)': 'Locales supplémentaires (générées en plus de la principale)',
    'Time zone': 'Fuseau horaire',
    'NTP server (empty = Debian default)': 'Serveur NTP (vide = défaut Debian)',
    'Network': 'Réseau',
    'Hostname': 'Nom d\'hôte',
    'Domain': 'Domaine',
    'Static IP': 'IP fixe',
    'IP address': 'Adresse IP',
    'Netmask': 'Masque',
    'Gateway': 'Passerelle',
    'Package source': 'Source des paquets',
    'Internet mirror': 'Miroir Internet',
    'Internal mirror, no Internet access (air-gapped network)': 'Miroir interne, sans accès Internet (réseau airgap)',
    'No network at all: full DVD/BD': 'Aucun réseau : DVD/BD complet',
    'Nothing is fetched from the Internet: packages and security updates come from your mirror (apt-cacher-ng, Nexus, aptly, a debmirror copy…), and the clock is not synced unless you give an internal NTP server.':
      'Rien n\'est téléchargé depuis Internet : les paquets et les mises à jour de sécurité viennent du miroir interne (apt-cacher-ng, Nexus, aptly, une copie debmirror…), et l\'horloge n\'est pas synchronisée sauf avec un serveur NTP interne.',
    'Boot the Debian 13 DVD-1 (or BD) ISO: everything is installed from the disc, with no mirror and no security updates. Extra packages must be on the DVD.':
      'Démarrage sur l\'ISO DVD-1 (ou BD) de Debian 13 : tout est installé depuis le disque, sans miroir ni mises à jour de sécurité. Les paquets supplémentaires doivent être sur le DVD.',
    'Directory': 'Répertoire',
    'Proxy (empty = none)': 'Proxy (vide = aucun)',
    'non-free-firmware repository': 'Dépôt non-free-firmware',
    'Don\'t install recommended packages (minimal install)': 'Ne pas installer les paquets recommandés (installation minimale)',
    'Accounts': 'Comptes',
    ')': ')',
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
    'LVM across several disks adds up their capacity': 'LVM sur plusieurs disques additionne les capacités',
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
    '. Type': 'plus tard. Écrire',
    'as the mount point for swap.': 'comme point de montage pour la swap.',
    'Software': 'Logiciels',
    'Standard utilities': 'Utilitaires standard',
    'SSH server': 'Serveur SSH',
    'Web server': 'Serveur web',
    'Desktop environment': 'Environnement de bureau',
    'Extra packages': 'Paquets supplémentaires',
    'Upgrade during install': 'Mise à jour pendant l\'installation',
    'None': 'Aucune',
    'End of install': 'Fin d\'installation',
    'Reboot': 'Redémarrer',
    'Extra late_command (runs in the installer, system mounted on /target)':
      'Commande late_command supplémentaire (exécutée dans l\'installeur, système monté sur /target)',
    'Check': 'Vérification',
    'Download preseed.cfg': 'Télécharger preseed.cfg',
    'Copy': 'Copier',
    'Check an existing preseed': 'Vérifier un preseed existant',
    'Paste a preseed (or pick a file): it is checked in your browser, nothing is sent.':
      'Coller un preseed (ou choisir un fichier) : il est analysé dans le navigateur, rien n\'est envoyé.',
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
    'Inject the preseed into a Debian ISO': 'Injecter le preseed dans une ISO Debian',
    '(USB stick, no HTTP server, air-gapped)': '(clé USB, sans serveur HTTP, airgap)',
    '1. Extract both initrds (text and graphical installer):': '1. Extraire les deux initrd (installeur texte et graphique) :',
    '2. Append preseed.cfg (in the current folder) to them, without unpacking:':
      '2. Y ajouter preseed.cfg (dans le dossier courant), sans les décompresser :',
    '3. Rebuild the ISO, keeping the original BIOS and UEFI boot:': '3. Reconstruire l\'ISO en gardant le démarrage BIOS et UEFI d\'origine :',
    '4. Write it to a USB stick (check the disk name with lsblk):': '4. Écrire sur une clé (vérifier le nom du disque avec lsblk) :',
    'In the boot menu, pick “Install” or “Graphical install” within 20 seconds (otherwise the speech synthesis install starts): the rest is automatic. md5sum.txt is no longer up to date, which only affects the media integrity check (a menu option).':
      'Au menu de démarrage, choisir « Install » ou « Graphical install » dans les 20 secondes (sinon l\'installation avec synthèse vocale démarre) : le reste est automatique. md5sum.txt n\'est plus à jour, ce qui ne gêne que le test d\'intégrité du support (option du menu).',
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
    'Pasted preseed: ': 'Preseed collé : ',
    '{0} warning(s), {1} note(s), checked against the {2} questions of the Debian {3} installer': '{0} avertissement(s), {1} note(s), vérifié avec les {2} questions de l\'installeur Debian {3}',
    '# UEFI instead (OVMF, bios = "ovmf"): “c” opens the GRUB command line, where the kernel is loaded by hand.': '# En UEFI (OVMF, bios = "ovmf") : « c » ouvre la ligne de commande GRUB, où le noyau est chargé à la main.',
    'An SSH key without “SSH server” ticked (or openssh-server in the packages): nothing will listen on port 22.': 'Une clé SSH sans « Serveur SSH » coché (ni openssh-server dans les paquets) : rien n\'écoutera sur le port 22.',
    'SSH keys only, but no SSH key given: nobody will be able to log in over SSH.': 'SSH par clés seulement, mais aucune clé SSH : personne ne pourra se connecter en SSH.',
    'In clear text in the preseed: click Hash to store a hash instead.': 'En clair dans le preseed : cliquer sur Hacher pour enregistrer un hash à la place.',
    'Clear the whole form and start again from the defaults?': 'Effacer tout le formulaire et repartir des valeurs par défaut ?',
    'Not an SSH public key (expected ssh-ed25519 AAAA… user@host): it is left out of the preseed.': 'Ce n\'est pas une clé publique SSH (attendu : ssh-ed25519 AAAA… user@hôte) : elle n\'est pas mise dans le preseed.',
    'Only one volume can take the rest: the last ticked one gets it, the others keep their size.': 'Un seul volume peut prendre le reste : le dernier coché l\'obtient, les autres gardent leur taille.',
    'Empty: no security repository.': 'Vide : pas de dépôt de sécurité.',
    'Empty: security.debian.org.': 'Vide : security.debian.org.',
    'Hidden advanced settings changed: {0}.': 'Réglages avancés masqués modifiés : {0}.',
    'Copied': 'Copié',
    'Copy failed': 'Copie impossible',
    'Not a crypt(3) hash ($y$…, $6$…).': 'Ce n\'est pas un hash crypt(3) ($y$…, $6$…).',
    'MD5 hash ($1$): obsolete and crackable. Use Hash or mkpasswd -m yescrypt.': 'Hash MD5 ($1$) : obsolète et cassable. Utiliser Hacher ou mkpasswd -m yescrypt.',
    'Not used: the hashed password is.': 'Non utilisé : c\'est le mot de passe haché qui l\'est.',
    'Required: otherwise the installer stops to ask for it.': 'Obligatoire : sinon l\'installeur s\'arrête pour le demander.',
    '{0} field(s) to fill in': '{0} champ(s) à remplir',
    'Show the field': 'Afficher le champ',
    'Show the line': 'Afficher la ligne',
    'To fill in: {0}': 'À remplir : {0}',
    '# BIOS boot menu (SeaBIOS, the Proxmox default): <esc> opens the boot: prompt, where the line is typed.':
      '# Menu de démarrage BIOS (SeaBIOS, le défaut de Proxmox) : <esc> ouvre l\'invite boot:, où la ligne est tapée.',
    '# static IP in the QEMU test (user network): 10.0.2.15 / 255.255.255.0, gateway 10.0.2.2, DNS 10.0.2.3':
      '# IP fixe dans le test QEMU (réseau user) : 10.0.2.15 / 255.255.255.0, passerelle 10.0.2.2, DNS 10.0.2.3',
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
    'Mirror: the host is empty.': 'Miroir : l\'hôte est vide.',
    'Empty username.': 'Identifiant utilisateur vide.',
    'Invalid UID: a number is expected.': 'UID invalide : un nombre est attendu.',
    'No disk given: the installer will ask which one to use.': 'Aucun disque indiqué : l\'installeur demandera lequel utiliser.',
    'A disk is listed twice.': 'Un disque est listé deux fois.',
    'Several disks need LVM (partman does not spread plain partitions): method forced to LVM.':
      'Plusieurs disques demandent LVM (partman ne répartit pas des partitions classiques) : méthode forcée à LVM.',
    'Custom volumes need LVM: method forced to LVM.': 'Les volumes sur mesure demandent LVM : méthode forcée à LVM.',
    'Empty LUKS passphrase: the installer will stop to ask for it.': 'Phrase de passe LUKS vide : l\'installeur s\'arrêtera pour la demander.',
    'LUKS: the passphrase will be asked at every boot.': 'LUKS : la phrase de passe sera demandée à chaque démarrage.',
    'A desktop is ticked without “Desktop environment”.': 'Un bureau est coché sans « Environnement de bureau ».',
    'DVD only: extra packages must be on the DVD, otherwise the install fails.':
      'DVD seul : les paquets supplémentaires doivent être présents sur le DVD, sinon l\'installation échoue.',
    'Extra locale “{0}” is not supported by the installer: it will be ignored.': 'La locale supplémentaire « {0} » n\'est pas prise en charge par l\'installeur : elle sera ignorée.',
    'No Internet access: the mirror must be your internal mirror, not {0}.': 'Sans accès Internet : le miroir doit être le miroir interne, pas {0}.',
    'No Internet access and no security mirror: the security repository is left out, so no security updates until you add one.':
      'Sans accès Internet ni miroir de sécurité : le dépôt de sécurité est retiré, donc aucune mise à jour de sécurité tant qu\'aucun n\'est ajouté.',
    '“{0}” is not a valid Debian package name: left out.': '« {0} » n\'est pas un nom de paquet Debian valide : il est écarté.',
    'no language (C)': 'aucune langue (C)',
    'Remove': 'Retirer',
    'Suggestions:': 'Suggestions :',
    'Type a package name, then Enter': 'Saisir un nom de paquet, puis Entrée',
    'e.g. en_US.UTF-8, then Enter': 'ex. en_US.UTF-8, puis Entrée',
    'The SSH key contains an apostrophe: it will break the late_command.': 'La clé SSH contient une apostrophe : elle cassera la late_command.',
    'NOPASSWD with root enabled: add “sudo” to the packages.': 'NOPASSWD avec root activé : ajouter « sudo » aux paquets.',
    'CIS: no separate volume for {0}, so their mount options do not apply.':
      'CIS : pas de volume séparé pour {0} — leurs options de montage ne s\'appliquent pas.',
    '# Warning: “Power off” is ticked: Packer waits for a reboot to connect over SSH.':
      '# Attention : « Éteindre » est coché : Packer attend un redémarrage pour se connecter en SSH.',
    '# read it before running it': '# à lire avant de le lancer',
    '# several disks:': '# plusieurs disques :',
    'YOUR_PC_IP': 'IP_DU_PC',
    // ---------- Validator ----------
    'pkgsel/include: “{0}” is not a package name.': 'pkgsel/include : « {0} » n\'est pas un nom de paquet.',
    'pkgsel/include: “{0}” is not in Debian {1}': 'pkgsel/include : « {0} » n\'existe pas dans Debian {1}',
    ': fine only if your own repository provides it.': ' : valable seulement si un dépôt maison le fournit.',
    'apt-setup/security_host: the installer appends “/debian-security” itself, so this gives …/debian-security/debian-security. Write {0}.': 'apt-setup/security_host : l\'installeur ajoute lui-même « /debian-security », cela donnerait …/debian-security/debian-security. Écrire {0}.',
    'netcfg/choose_interface: “{0}” rarely exists on Debian 13 (names like enp1s0, unless net.ifnames=0 is on the kernel line). “auto” takes the first interface with a link.': 'netcfg/choose_interface : « {0} » existe rarement sous Debian 13 (noms du type enp1s0, sauf avec net.ifnames=0 sur la ligne du noyau). « auto » prend la première interface connectée.',
    'mirror/http/proxy: “{0}” needs its scheme: http://{0}/': 'mirror/http/proxy : « {0} » doit avoir son schéma : http://{0}/',
    'netcfg/get_hostname: empty, so the name given by DHCP is used; without one, the installer stops to ask.': 'netcfg/get_hostname : vide, donc le nom donné par le DHCP est utilisé ; sans lui, l\'installeur s\'arrête pour le demander.',
    'tasksel/first: separate the tasks with commas (“{0}”).': 'tasksel/first : séparer les tâches par des virgules (« {0} »).',
    '{0}: password in clear text, readable by anyone who gets the file. Use {1} with a hash (mkpasswd -m yescrypt).': '{0} : mot de passe en clair, lisible par quiconque obtient le fichier. Utiliser {1} avec un hash (mkpasswd -m yescrypt).',
    'partman-auto/disk: “{0}” is not a device: use /dev/{0}.': 'partman-auto/disk : « {0} » n\'est pas un périphérique : écrire /dev/{0}.',
    'Line {0} ends with “\\”: line {1}, a new answer, is read as the rest of this one and is lost. Remove the “\\”.':
      'La ligne {0} finit par « \\ » : la ligne {1}, une nouvelle réponse, est lue comme la suite de celle-ci et perdue. Retirer le « \\ ».',
    'partman-auto/choose_recipe: “{0}” is not a recipe (atomic, home, multi{1}).': 'partman-auto/choose_recipe : « {0} » n\'est pas une recette (atomic, home, multi{1}).',
    '{0}: “{1}” while this validator targets {2}: the installer would set up another release.': '{0} : « {1} » alors que ce validateur cible {2} : l\'installeur installerait une autre version.',
    'tasksel/first: unknown task “{0}”': 'tasksel/first : tâche « {0} » inconnue',
    'grub-installer/bootdev: “{0}” is not a device: use /dev/{0} (or “default”).': 'grub-installer/bootdev : « {0} » n\'est pas un périphérique : écrire /dev/{0} (ou « default »).',
    'preseed/late_command: “{0}” runs in the installer, not on the installed system. Write “in-target {0}”.': 'preseed/late_command : « {0} » s\'exécute dans l\'installeur, pas sur le système installé. Écrire « in-target {0} ».',
    '{0}: “{1}” is not an IPv4 address.': '{0} : « {1} » n\'est pas une adresse IPv4.',
    'netcfg/get_netmask: “{0}” is not a netmask (e.g. 255.255.255.0).': 'netcfg/get_netmask : « {0} » n\'est pas un masque (ex. 255.255.255.0).',
    'netcfg/get_gateway: {0} is outside the network of {1}/{2}: the installer will warn that it is unreachable.': 'netcfg/get_gateway : {0} est hors du réseau de {1}/{2} : l\'installeur signalera qu\'elle est injoignable.',
    'netcfg/get_nameservers: separate the servers with spaces, not commas.': 'netcfg/get_nameservers : séparer les serveurs par des espaces, pas des virgules.',
    '{0}: “{1}” is not a valid hostname: letters, digits and “-” only, no “_” or “.”.': '{0} : « {1} » n\'est pas un nom d\'hôte valide : lettres, chiffres et « - » seulement, ni « _ » ni « . ».',
    'netcfg/get_domain: “{0}” is not a valid domain name.': 'netcfg/get_domain : « {0} » n\'est pas un nom de domaine valide.',
    'passwd/username: “{0}” is refused by the installer: lower-case letters, digits, “-” and “_”, starting with a letter.': 'passwd/username : « {0} » est refusé par l\'installeur : minuscules, chiffres, « - » et « _ », en commençant par une lettre.',
    'passwd/username: “{0}” is a system account name: the installer asks for another one.': 'passwd/username : « {0} » est un nom de compte système : l\'installeur en demande un autre.',
    'mirror/http/hostname: “{0}”: give only the host (and :port), without http:// or a path (the path goes in mirror/http/directory).': 'mirror/http/hostname : « {0} » : indiquer seulement l\'hôte (et :port), sans http:// ni chemin (le chemin va dans mirror/http/directory).',
    'Line not recognised: “{0}”. A line reads “owner question type value”, e.g. d-i netcfg/get_hostname string debian.':
      'Ligne non reconnue : « {0} ». Une ligne s\'écrit « propriétaire question type valeur », ex. d-i netcfg/get_hostname string debian.',
    '{0}: “{1}” is not a valid value (expected: {2}).': '{0} : « {1} » n\'est pas une valeur valide (attendu : {2}).',
    'Locale “{0}” is not in the installer\'s supported list: it is ignored and the default locale of the language and country is used.':
      'La locale « {0} » n\'est pas dans la liste prise en charge par l\'installeur : elle est ignorée, et la locale par défaut de la langue et du pays est utilisée.',
    '{0} error(s)': '{0} erreur(s)',
    'No errors': 'Aucune erreur',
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
    ', did you mean “{0}{ }”?': ' — peut-être « {0}{ } » ?',
    'Recipe: no partition is mounted on “/”.': 'Recette : aucune partition montée sur « / ».',
    'Recipe: with partman-auto-lvm/guided_size “max” (or missing), the last volume ({0}) will take ALL the space left in the group, despite its max of {1} MB. To keep free space, set guided_size to the sum of the volumes (~{2} GB).':
      'Recette : avec partman-auto-lvm/guided_size « max » (ou absent), le dernier volume ({0}) prendra TOUT l\'espace restant du groupe, malgré son max de {1} Mo. Pour garder de l\'espace libre, mettre guided_size à la somme des volumes (~{2} GB).',
    'Recipe: volume group “{0}” is used but never created (vg_name).': 'Recette : groupe de volumes « {0} » utilisé mais jamais créé (vg_name).',
    'Internal mirror without a security mirror: security updates will still come from security.debian.org (Internet). Fill in the security mirror.':
      'Miroir interne sans miroir de sécurité : les mises à jour de sécurité viendront encore de security.debian.org (Internet). Renseigner le miroir de sécurité.',
    'Internal mirror ({0}) but no apt-setup/security_host: security updates will be fetched from security.debian.org (Internet). The installer appends “/debian-security” to security_host: use host[:port][/path].':
      'Miroir interne ({0}) mais apt-setup/security_host absent : les mises à jour de sécurité seront cherchées sur security.debian.org (Internet). L\'installeur ajoute « /debian-security » à security_host : mettre hôte[:port][/chemin].',
    'The installer appends “/debian-security” to this value: for an internal mirror, use host[:port][/path], e.g. apt-cache.lan:3142/security.debian.org or nexus.lan:8081/repository.':
      'L\'installeur ajoute « /debian-security » à cette valeur : pour un miroir interne, mets hôte[:port][/chemin], par ex. apt-cache.lan:3142/security.debian.org ou nexus.lan:8081/repository.',
    'DNS servers will be asked if DHCP provides none (isolated network; empty = none).':
      'les DNS seront demandés si le DHCP n\'en fournit pas (réseau isolé ; vide = aucun).',
    'Hashing not possible here: {0}': 'Hachage impossible ici : {0}',
    '{0}: MD5 hash ($1$), obsolete and crackable. Prefer yescrypt ($y$) or SHA-512 ($6$).':
      '{0} : hash MD5 ($1$), obsolète et cassable. Préférer yescrypt ($y$) ou SHA-512 ($6$).',
    'The LUKS passphrase stays in clear text in the preseed: the installer accepts no hash for it, since it encrypts the disk.':
      'La phrase LUKS reste en clair dans le preseed : l\'installeur n\'en accepte pas de hash, puisqu\'elle sert à chiffrer le disque.',
    'Recipe: the installer strips “noexec” from /tmp on ext3/ext4 (partman-ext3, tested). Add it back to /target/etc/fstab via preseed/late_command.':
      'Recette : l\'installeur retire « noexec » de /tmp en ext3/ext4 (partman-ext3, testé). Le remettre dans /target/etc/fstab via preseed/late_command.',
    'Recipe: the explicit LVM partition ({0} MB) is counted ON TOP of the volumes ({1} MB) to decide whether the recipe fits the disk; if too big, the recipe is silently dropped and the installer uses “atomic”. Remove this entry: partman creates the LVM partition itself, sized to the volumes.':
      'Recette : la partition LVM explicite ({0} Mo) est comptée EN PLUS des volumes ({1} Mo) pour décider si la recette tient sur le disque ; trop grande, la recette est écartée sans prévenir et l\'installeur prend « atomic ». Supprimer cette entrée : partman crée lui-même la partition LVM à la taille des volumes.',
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
      'Plusieurs disques et recette avec vg_name{ {0} } : les disques supplémentaires iront dans un SECOND groupe (partman-auto-lvm/new_vg_name), pas dans {1}. Retirer vg_name{ } / in_vg{ } et nommer le groupe avec partman-auto-lvm/new_vg_name.',
    'LVM across several disks: capacities add up, with no redundancy (one disk lost = group lost).':
      'LVM sur plusieurs disques : capacités additionnées, sans redondance (un disque perdu = groupe perdu).',
    'LVM group with no set name: it will be called “<hostname>-vg” (partman-auto-lvm/new_vg_name).':
      'Groupe LVM sans nom imposé : il s\'appellera « <nom de machine>-vg » (partman-auto-lvm/new_vg_name).',
    'netcfg/disable_dhcp is the old key: use netcfg/disable_autoconfig.':
      'netcfg/disable_dhcp est l\'ancienne clé : utiliser netcfg/disable_autoconfig.',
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
  const SKIP = '#out,#testcmd,#bootline,#packer,#lint,#lintPaste,#copymsg,#advchanged,#secempty,#lvsum,#lvs,#langbox,#hashmsg,#roothashtype,#userhashtype';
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
    document.querySelectorAll('[data-i18n-aria]').forEach(e => {
      if (!e.dataset.en) e.dataset.en = e.getAttribute('aria-label');
      e.setAttribute('aria-label', t(e.dataset.en));
    });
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
