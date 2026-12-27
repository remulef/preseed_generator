const f = document.getElementById('f');
const t = I18N.t;   // traduction (i18n.js)
// Tout texte venant de l'utilisateur passe par esc() avant innerHTML.
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Affiche les résultats du validateur dans un conteneur.
function showLint(el, text) {
  if (!text.trim()) { el.innerHTML = ''; return; }
  const res = lintPreseed(text, window.PRESEED_SCHEMA);
  const count = l => res.filter(r => r.level === l).length;
  const icon = { error: '❌', warn: '⚠', info: 'ℹ' };
  el.innerHTML = `<p><b>${count('error') ? '❌ ' + esc(t('{0} erreur(s)', count('error'))) : '✅ ' + esc(t('Aucune erreur'))}</b>, ` +
    esc(t('{0} avertissement(s) — dictionnaire Debian {1}, {2} questions', count('warn'), PRESEED_SCHEMA.suite,
          Object.keys(PRESEED_SCHEMA.questions).length)) + '</p><ul>' +
    res.map(r => `<li>${icon[r.level]} ${r.line ? esc(t('ligne {0} : ', r.line)) : ''}${esc(r.msg)}</li>`).join('') + '</ul>';
}

// Lit tous les champs du formulaire dans un objet simple.
function values() {
  const v = {};
  for (const el of f.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox' && el.name === 'task') {
      (v.task ||= []);
      if (el.checked) v.task.push(el.value);
    } else if (el.type === 'checkbox') {
      v[el.name] = el.checked;
    } else if (el.type === 'radio') {
      if (el.checked) v[el.name] = el.value;
    } else {
      // Une valeur debconf tient sur une seule ligne.
      v[el.name] = el.value.replace(/\s*\n\s*/g, ' ').trim();
    }
  }
  return v;
}

// Recettes partman-auto/expert_recipe : "taille_min priorité taille_max fs".
// La première entrée crée la partition EFI uniquement sur un disque GPT (UEFI).
const EFI = `538 538 1075 free $iflabel{ gpt } $reusemethod{ } method{ efi } format{ } .`;
// Modèles de volumes : [point de montage, taille en Go, prend le reste].
const PRESETS = {
  packer: [['swap', 0.75], ['/', 4], ['/home', 4], ['/var', 16], ['/var/tmp', 2], ['/var/log', 2], ['/var/log/audit', 1], ['/tmp', 2]],
  cis: [['swap', 1], ['/', 4], ['/home', 2, true], ['/var', 4], ['/var/tmp', 1], ['/var/log', 2], ['/var/log/audit', 1], ['/tmp', 1]],
  simple: [['swap', 1], ['/', 10]],
};
const lvName = m => m === '/' ? 'root' : m === 'swap' ? 'swap' : m.slice(1).replace(/\//g, '_');

function readLvs() {
  return [...document.querySelectorAll('#lvs tr')].map(tr => ({
    mount: tr.querySelector('.mnt').value.trim(),
    gb: parseFloat(tr.querySelector('.gb').value.replace(',', '.')),
    grow: tr.querySelector('.grow').checked,
  }));
}

function addLv(mount = '', gb = '', grow = false) {
  const tr = document.createElement('tr');
  tr.innerHTML = '<td><input class="mnt" size="14"></td><td><input class="gb" size="5"></td>' +
                 '<td><input type="checkbox" class="grow"></td><td><button type="button" class="del">✕</button></td>';
  tr.querySelector('.mnt').value = mount;
  tr.querySelector('.gb').value = gb;
  tr.querySelector('.grow').checked = grow;
  tr.querySelector('.del').onclick = () => { tr.remove(); render(); };
  document.getElementById('lvs').append(tr);
}

function loadPreset(name) {
  document.getElementById('lvs').innerHTML = '';
  PRESETS[name].forEach(r => addLv(...r));
  render();
}

// Recette LVM sur mesure : PV sur tout le disque, volumes de taille fixe (min = max)
// sauf ceux qui « prennent le reste » (max -1). Sans volume extensible, l'espace
// non attribué reste libre dans le groupe.
// Options de montage du benchmark CIS (reprises des kickstarts RHEL durcis).
const CIS_OPTS = {
  '/tmp': ['nodev', 'nosuid', 'noexec'], '/var/tmp': ['nodev', 'nosuid', 'noexec'],
  '/var/log': ['nodev', 'nosuid', 'noexec'], '/var/log/audit': ['nodev', 'nosuid', 'noexec'],
  '/home': ['nodev', 'nosuid'], '/var': ['nodev', 'nosuid'],
};
// Syntaxe partman : « options/nodev{ nodev } », écrit dans /etc/fstab du système installé.
const mountOpts = (v, mnt) => v.cismount && CIS_OPTS[mnt]
  ? ' ' + CIS_OPTS[mnt].map(o => `options/${o}{ ${o} }`).join(' ') : '';

// Pas de vg_name{ } ni d'in_vg{ } : partman-auto-lvm range alors tous les PV, y compris
// ceux des disques supplémentaires, dans le groupe par défaut nommé par
// partman-auto-lvm/new_vg_name. Avec vg_name{ }, les disques en plus finiraient dans
// un SECOND groupe (voir auto_lvm_create_vg_map dans partman-auto-lvm).
function customRecipe(v, warn) {
  const vg = v.vgname || 'vg0';
  const rows = readLvs();
  const mounts = new Set();
  let total = 0;
  const lvs = [];
  for (const r of rows) {
    if (!r.mount) continue;
    if (r.mount !== 'swap' && !r.mount.startsWith('/')) { warn.push(t('Volume « {0} » : un point de montage commence par /.', r.mount)); continue; }
    if (mounts.has(r.mount)) warn.push(t('Point de montage {0} en double.', r.mount));
    mounts.add(r.mount);
    if (!(r.gb > 0)) { warn.push(t('Volume {0} : taille invalide.', r.mount)); continue; }
    const mb = Math.round(r.gb * 1024);
    total += mb;
    const size = r.grow ? `${mb} 10000 -1` : `${mb} ${mb} ${mb}`;
    lvs.push(r.mount === 'swap'
      ? `${size} linux-swap $lvmok{ } lv_name{ swap } method{ swap } format{ } .`
      : `${size} ext4 $lvmok{ } lv_name{ ${lvName(r.mount)} } method{ format } format{ } use_filesystem{ } filesystem{ ext4 } mountpoint{ ${r.mount} }${mountOpts(v, r.mount)} .`);
  }
  if (!mounts.has('/')) warn.push(t('Volumes LVM : il faut un volume monté sur « / ».'));
  const grow = rows.some(r => r.grow && r.mount);
  document.getElementById('lvsum').textContent =
    t('Volumes : {0} Go + /boot 0,5 Go (+ EFI 0,5 Go en UEFI). ', (total / 1024).toFixed(1)) +
    (grow ? t('Un volume prend le reste : pas d\'espace libre.')
          : v.diskmode === 'first' ? t('Disque de {0} Go minimum, le reste restera libre dans {1}.', Math.ceil(total / 1024 + 1.5), vg)
          : t('Disques de {0} Go minimum au total, le reste restera libre dans {1}.', Math.ceil(total / 1024 + 1.5), vg));
  // Pas d'entrée PV dans la recette : partman-auto-lvm la crée lui-même (add_envelope_single :
  // somme des volumes sur un disque ; add_envelope : disque entier sinon). Une entrée PV explicite
  // est comptée EN PLUS des volumes par choose_recipe (min_size), qui écarte alors la recette
  // pour « disque trop petit » et prend « atomic » sans rien dire (constaté en test LUKS).
  customRecipe.total = total;
  customRecipe.grow = grow;
  return [
    'custom ::',
    EFI,
    '512 512 1024 ext4 $primary{ } $bootable{ } method{ format } format{ } use_filesystem{ } filesystem{ ext4 } mountpoint{ /boot } .',
    ...lvs,
  ].join(' \\\n    ');
}

// Sur mesure : avec guided_size « max », perform_recipe_by_lvm donne au DERNIER volume
// toutes les extensions libres ($FREEPE), quelle que soit sa taille max (constaté en test :
// /tmp prévu à 2 Go a pris 19 Go). On demande donc exactement la somme des volumes : le
// reste du groupe reste libre. Si un volume « prend le reste », max convient.
function customGuidedSize(v, warn) {
  customRecipe(v, []);   // calcule le total sans dupliquer les avertissements
  return customRecipe.grow ? 'max' : `${customRecipe.total} MB`;
}

// Valeur de partman-auto-lvm/guided_size : « max », « 50% » ou « 20 GB ».
// Ce qui n'est pas attribué aux volumes reste libre dans le groupe LVM.
function lvmGuidedSize(v, warn) {
  if (v.lvmmode === 'percent') {
    const n = parseInt(v.lvmpct, 10);
    if (!(n > 0 && n <= 100)) { warn.push(t('Pourcentage LVM invalide (1 à 100) : « max » utilisé.')); return 'max'; }
    return n === 100 ? 'max' : `${n}%`;
  }
  if (v.lvmmode === 'size') {
    const n = parseFloat(v.lvmgb.replace(',', '.'));
    if (!(n > 0)) { warn.push(t('Taille LVM invalide : « max » utilisé.')); return 'max'; }
    return `${Math.round(n * 1024)} MB`;
  }
  return 'max';
}

function generate(v) {
  const L = [];
  const warn = [];
  const d = (key, type, val) => L.push(`d-i ${key} ${type} ${val}`);
  const section = s => L.push('', `### ${s}`);

  L.push(t('# Preseed Debian 13 (trixie) généré le {0}', new Date().toISOString().slice(0, 10)));

  section(t('Langue et clavier'));
  d('debian-installer/locale', 'string', v.locale);
  d('keyboard-configuration/xkb-keymap', 'select', v.keymap);

  section(t('Réseau'));
  d('netcfg/choose_interface', 'select', v.iface || 'auto');
  d('hw-detect/load_firmware', 'boolean', 'true');
  if (v.netmode === 'static') {
    for (const k of ['ip', 'netmask', 'gateway', 'dns'])
      if (!v[k]) warn.push(t('IP fixe : le champ « {0} » est vide.', k));
    d('netcfg/disable_autoconfig', 'boolean', 'true');
    d('netcfg/get_ipaddress', 'string', v.ip);
    d('netcfg/get_netmask', 'string', v.netmask);
    d('netcfg/get_gateway', 'string', v.gateway);
    d('netcfg/get_nameservers', 'string', v.dns);
    d('netcfg/confirm_static', 'boolean', 'true');
    warn.push(t('IP fixe : dans le test QEMU (réseau user), utilise 10.0.2.15 / 255.255.255.0, passerelle 10.0.2.2, DNS 10.0.2.3.'));
  } else {
    // DHCP sans option DNS (réseau isolé, QEMU restrict=on) : netcfg demanderait les DNS (testé).
    // Vide = « aucun » ; sans effet quand le DHCP fournit des DNS, la question n'étant alors pas posée.
    d('netcfg/get_nameservers', 'string', '');
  }
  // get_* = valeur proposée ; hostname = valeur imposée même si le DHCP en fournit une.
  d('netcfg/get_hostname', 'string', v.hostname);
  d('netcfg/get_domain', 'string', v.domain);
  d('netcfg/hostname', 'string', v.hostname);
  d('netcfg/wireless_wep', 'string', '');

  const dvd = v.source === 'dvd';
  if (dvd) {
    // Sans serveur DHCP sur un réseau isolé, netcfg poserait une question : on continue sans réseau.
    if (v.netmode !== 'static') {
      d('netcfg/dhcp_failed', 'note', '');
      d('netcfg/dhcp_options', 'select', 'Do not configure the network at this time');
    }
  } else {
    section(t('Miroir'));
    d('mirror/country', 'string', 'manual');
    d('mirror/http/hostname', 'string', v.mirror);
    d('mirror/http/directory', 'string', v.mirrordir);
    d('mirror/http/proxy', 'string', v.proxy);
    d('mirror/suite', 'string', 'trixie');
    if (!v.mirror) warn.push(t('Miroir : l\'hôte est vide.'));
    else if (!/(^|\.)debian\.org(:\d+)?$/.test(v.mirror) && !v.sechost) warn.push(t('Miroir interne sans miroir de sécurité : les mises à jour de sécurité viendront encore de security.debian.org (Internet). Renseigne le miroir de sécurité.'));
  }

  section(t('Comptes'));
  const pw = (key, val) => {
    if (v.pwcrypted) {
      const ht = SHA512CRYPT.hashType(val);
      if (ht.level === 'bad') warn.push(t('« {0} » ne ressemble pas à un hash crypt(3).', key));
      else if (ht.level === 'weak') warn.push(t('« {0} » est un hash MD5 ($1$) : obsolète et cassable. Préfère yescrypt (mkpasswd -m yescrypt) ou SHA-512.', key));
      d(`passwd/${key}-crypted`, 'password', val);
    } else {
      d(`passwd/${key}`, 'password', val);
      d(`passwd/${key}-again`, 'password', val);
    }
  };
  if (v.rootlogin) {
    d('passwd/root-login', 'boolean', 'true');
    if (!v.rootpw) warn.push(t('Mot de passe root vide : l\'installeur s\'arrêtera pour le demander.'));
    pw('root-password', v.rootpw);
  } else {
    d('passwd/root-login', 'boolean', 'false');
  }
  if (!v.username) warn.push(t('Identifiant utilisateur vide.'));
  if (!v.userpw) warn.push(t('Mot de passe utilisateur vide : l\'installeur s\'arrêtera pour le demander.'));
  else if (!v.pwcrypted) warn.push(t('Mots de passe en clair dans le fichier : préfère un hash si le preseed est servi en HTTP.'));
  d('passwd/user-fullname', 'string', v.fullname);
  d('passwd/username', 'string', v.username);
  pw('user-password', v.userpw);
  if (v.uid) {
    if (!/^\d+$/.test(v.uid)) warn.push(t('UID invalide : un nombre est attendu.'));
    d('passwd/user-uid', 'string', v.uid);
  }
  d('passwd/user-default-groups', 'string', 'audio cdrom video sudo');

  section(t('Horloge'));
  d('clock-setup/utc', 'boolean', 'true');
  d('time/zone', 'string', v.timezone);
  // Airgap sans serveur NTP interne : pas de synchronisation (évite une attente au démarrage).
  d('clock-setup/ntp', 'boolean', String(!dvd || !!v.ntp));
  if (v.ntp) d('clock-setup/ntp-server', 'string', v.ntp);

  section(t('Partitionnement'));
  let early = '';
  const disks = v.diskmode === 'list' ? v.disk.split(/[\s,]+/).filter(Boolean) : [];
  const multi = v.diskmode === 'all' || disks.length > 1;
  if (v.diskmode === 'list') {
    if (!disks.length) warn.push(t('Aucun disque indiqué : l\'installeur demandera lequel utiliser.'));
    for (const dk of disks) if (!/^\/dev\/\S+$/.test(dk)) warn.push(t('« {0} » ne ressemble pas à un disque (/dev/sda, /dev/nvme0n1…).', dk));
    if (new Set(disks).size !== disks.length) warn.push(t('Un disque est listé deux fois.'));
    if (disks.length) d('partman-auto/disk', 'string', disks.join(' '));
  } else {
    // Résolu au moment de l'installation : disques non amovibles (exclut la clé USB
    // d'installation quand elle se déclare amovible), le premier seul ou tous.
    const internal = 'for d in $(list-devices disk); do [ "$(cat /sys/block/${d##*/}/removable)" = 0 ] && echo $d; done';
    early = v.diskmode === 'all'
      ? `debconf-set partman-auto/disk "$(echo $(${internal}))"`
      : `debconf-set partman-auto/disk "$(${internal} | head -n1)"`;
  }
  let method = v.method;
  if (multi && method === 'regular') {
    warn.push(t('Plusieurs disques demandent LVM (partman ne répartit pas des partitions classiques) : méthode forcée à LVM.'));
    method = 'lvm';
  }
  if (v.recipe === 'custom' && method === 'regular') {
    warn.push(t('Les volumes sur mesure demandent LVM : méthode forcée à LVM.'));
    method = 'lvm';
  }
  d('partman-auto/method', 'string', method);
  if (method !== 'regular') {
    d('partman-lvm/device_remove_lvm', 'boolean', 'true');
    d('partman-md/device_remove_md', 'boolean', 'true');
    d('partman-lvm/confirm', 'boolean', 'true');
    d('partman-lvm/confirm_nooverwrite', 'boolean', 'true');
    // Nom du groupe par défaut, celui qui reçoit tous les PV (tous les disques).
    d('partman-auto-lvm/new_vg_name', 'string', v.vgname || 'vg0');
    // En sur mesure, l'espace libre vient des tailles fixes : guided_size reste à max.
    d('partman-auto-lvm/guided_size', 'string', v.recipe === 'custom' ? customGuidedSize(v, warn) : lvmGuidedSize(v, warn));
  }
  if (method === 'crypto') {
    if (!v.cryptpw) warn.push(t('Phrase de passe LUKS vide : l\'installeur s\'arrêtera pour la demander.'));
    d('partman-crypto/passphrase', 'password', v.cryptpw);
    d('partman-crypto/passphrase-again', 'password', v.cryptpw);
    d('partman-crypto/weak_passphrase', 'boolean', 'true');
    // Évite l'effacement du disque avec des données aléatoires (très long).
    d('partman-auto-crypto/erase_disks', 'boolean', 'false');
    warn.push(t('LUKS : la phrase de passe sera demandée à chaque démarrage.'));
  }
  if (v.recipe === 'custom') {
    L.push('d-i partman-auto/expert_recipe string \\\n    ' + customRecipe(v, warn));
    d('partman-auto/choose_recipe', 'select', 'custom');
  } else {
    d('partman-auto/choose_recipe', 'select', v.recipe);
  }
  d('partman-partitioning/confirm_write_new_label', 'boolean', 'true');
  d('partman/choose_partition', 'select', 'finish');
  d('partman/confirm', 'boolean', 'true');
  d('partman/confirm_nooverwrite', 'boolean', 'true');
  d('partman-basicfilesystems/no_swap', 'boolean', 'false');
  if (early) d('partman/early_command', 'string', early);

  section(t('APT'));
  if (dvd) {
    // Paquets pris uniquement sur le DVD : pas de miroir, pas de dépôt de sécurité,
    // et on ne propose pas de lire d'autres disques.
    d('apt-setup/use_mirror', 'boolean', 'false');
    d('apt-setup/services-select', 'multiselect', '');
    d('apt-setup/cdrom/set-first', 'boolean', 'false');
    d('apt-setup/cdrom/set-next', 'boolean', 'false');
    d('apt-setup/cdrom/set-failed', 'boolean', 'false');
    d('apt-setup/disable-cdrom-entries', 'boolean', 'false');
    if (v.norecommends) d('base-installer/install-recommends', 'boolean', 'false');
  } else {
  d('apt-setup/non-free-firmware', 'boolean', String(v.nonfreefw));
  d('apt-setup/contrib', 'boolean', String(v.contrib));
  d('apt-setup/non-free', 'boolean', String(v.nonfree));
  d('apt-setup/services-select', 'multiselect', 'security, updates');
  if (v.sechost) d('apt-setup/security_host', 'string', v.sechost);
  // Écrit APT::Install-Recommends "false" dans le système cible : vaut aussi pour pkgsel.
  if (v.norecommends) d('base-installer/install-recommends', 'boolean', 'false');
  d('apt-setup/cdrom/set-first', 'boolean', 'false');
  d('apt-setup/disable-cdrom-entries', 'boolean', 'true');
  }

  section(t('Logiciels'));
  const desktops = v.task.filter(k => k.endsWith('-desktop'));
  if (desktops.length && !v.task.includes('desktop')) warn.push(t('Un bureau est coché sans « Environnement de bureau ».'));
  if (v.task.length) L.push(`tasksel tasksel/first multiselect ${v.task.join(', ')}`);
  else d('pkgsel/run_tasksel', 'boolean', 'false');
  if (v.packages) d('pkgsel/include', 'string', v.packages);
  d('pkgsel/upgrade', 'select', dvd ? 'none' : v.upgrade);
  if (dvd && v.packages) warn.push(t('Airgap : les paquets supplémentaires doivent être présents sur le DVD, sinon l\'installation échoue.'));
  L.push('popularity-contest popularity-contest/participate boolean false');

  section(t('Chargeur de démarrage'));
  d('grub-installer/only_debian', 'boolean', 'true');
  d('grub-installer/with_other_os', 'boolean', 'true');
  // « default » = premier disque BIOS, ou disque de /boot si c'est le support d'installation.
  d('grub-installer/bootdev', 'string', disks[0] || 'default');

  section(t('Commandes de fin'));
  const late = [];
  const home = `/target/home/${v.username}`;
  if (v.sshkey) {
    if (/'/.test(v.sshkey)) warn.push(t('La clé SSH contient une apostrophe : elle cassera la late_command.'));
    late.push(`mkdir -p ${home}/.ssh`,
              `echo '${v.sshkey}' > ${home}/.ssh/authorized_keys`,
              `in-target chown -R ${v.username}:${v.username} /home/${v.username}/.ssh`,
              `chmod 700 ${home}/.ssh`,
              `chmod 600 ${home}/.ssh/authorized_keys`);
  }
  if (v.nopasswd) {
    late.push(`echo '${v.username} ALL=(ALL) NOPASSWD:ALL' > /target/etc/sudoers.d/90-${v.username}`,
              `chmod 440 /target/etc/sudoers.d/90-${v.username}`);
    if (!v.packages.split(/\s+/).includes('sudo') && v.rootlogin) warn.push(t('NOPASSWD avec root activé : ajoute « sudo » aux paquets.'));
  }
  if (v.recipe === 'custom' && v.cismount) {
    // /dev/shm est un tmpfs créé par systemd, hors partitionnement : on l'ajoute à fstab.
    late.push(`echo 'tmpfs /dev/shm tmpfs defaults,nodev,nosuid,noexec 0 0' >> /target/etc/fstab`);
    // partman-ext3 retire noexec de /tmp en ext3/ext4 (fstab.d/ext3, bugs Debian #249322 #255135 #258117) : on le remet.
    if (readLvs().some(r => r.mount === '/tmp'))
      late.push(`sed -i -E '/[[:space:]]\\/tmp[[:space:]]+ext[34][[:space:]]/ s/(ext[34][[:space:]]+)([^[:space:]]+)/\\1\\2,noexec/' /target/etc/fstab`);
    const missing = Object.keys(CIS_OPTS).filter(m => !readLvs().some(r => r.mount === m));
    if (missing.length) warn.push(t('CIS : pas de volume séparé pour {0} — leurs options de montage ne s\'appliquent pas.', missing.join(', ')));
  }
  if (v.late) late.push(v.late);
  if (late.length) L.push('d-i preseed/late_command string \\\n    ' + late.join('; \\\n    '));

  section(t('Fin'));
  d('finish-install/reboot_in_progress', 'note', '');
  if (v.finish === 'poweroff') d('debian-installer/exit/poweroff', 'boolean', 'true');

  return { text: L.join('\n') + '\n', warn };
}

function render() {
  const v = values();
  document.getElementById('static').classList.toggle('hidden', v.netmode !== 'static');
  document.getElementById('mirrorbox').classList.toggle('hidden', v.source === 'dvd');
  document.getElementById('dvdnote').classList.toggle('hidden', v.source !== 'dvd');
  document.getElementById('rootpwl').classList.toggle('hidden', !v.rootlogin);
  for (const k of ['rootpw', 'userpw']) {   // type de hash affiché à côté du champ
    const ht = SHA512CRYPT.hashType(v[k] || '');
    document.getElementById(k + 'type').textContent = !v.pwcrypted || !v[k] ? ''
      : ht.level === 'bad' ? t('⚠ ce n\'est pas un hash crypt(3) valide') : ht.level === 'weak' ? t('⚠ MD5 : obsolète et cassable, utilise yescrypt ou SHA-512') : t('Type détecté : {0}', ht.name);
  }
  document.getElementById('cryptpwl').classList.toggle('hidden', v.method !== 'crypto');
  document.getElementById('lvmsize').classList.toggle('hidden', v.method === 'regular' || v.recipe === 'custom');
  document.getElementById('custom').classList.toggle('hidden', v.recipe !== 'custom');
  document.getElementById('diskl').classList.toggle('hidden', v.diskmode !== 'list');
  document.getElementById('multinote').classList.toggle('hidden',
    !(v.diskmode === 'all' || (v.diskmode === 'list' && v.disk.trim().split(/[\s,]+/).length > 1)));
  document.getElementById('vgl').classList.toggle('hidden', v.method === 'regular' && v.recipe !== 'custom');
  document.getElementById('lvmpctl').classList.toggle('hidden', v.lvmmode !== 'percent');
  document.getElementById('lvmgbl').classList.toggle('hidden', v.lvmmode !== 'size');
  const { text, warn } = generate(v);
  document.getElementById('out').value = text;
  showLint(document.getElementById('lint'), text);
  document.getElementById('warnings').innerHTML = warn.map(w => `<p>⚠ ${esc(w)}</p>`).join('');
  // Avec une IP fixe, le réseau doit être configuré AVANT de télécharger le preseed :
  // on répète donc ces réponses sur la ligne du noyau (comme la boot_command de packer-home).
  const net = v.netmode === 'static'
    ? [`netcfg/disable_autoconfig=true`, `netcfg/choose_interface=${v.iface || 'auto'}`, `netcfg/get_ipaddress=${v.ip}`,
       `netcfg/get_netmask=${v.netmask}`, `netcfg/get_gateway=${v.gateway}`,
       `netcfg/get_nameservers=${v.dns.split(/\s+/)[0] || ''}`, `netcfg/confirm_static=true`]
    : [];
  document.getElementById('bootline').textContent =
    [`auto=true priority=critical url=http://${t('IP_DE_TON_PC')}:8000/preseed.cfg`, ...net].join(' ');
  document.getElementById('packer').textContent =
`boot_command = [
  "<esc><enter>",
  "auto preseed/url=http://{{ .HTTPIP }}:{{ .HTTPPort }}/preseed.cfg <wait>",
${net.map(n => `  "${n} ",`).join('\n')}${net.length ? '\n' : ''}  "<enter>"
]
http_content = {
  "/preseed.cfg" = file("preseed.cfg")
}` + (v.finish === 'poweroff' ? '\n' + t('# ⚠ « Éteindre » est coché : Packer attend un redémarrage pour se connecter en SSH.') : '');
  document.getElementById('testcmd').textContent =
    `curl -fsSLO ${location.origin}/test-preseed.sh && chmod +x test-preseed.sh   ${t('# lis-le avant de le lancer')}\n` +
    (v.source === 'dvd' ? `ISO=debian-13-amd64-DVD-1.iso AIRGAP=1 ./test-preseed.sh ~/Downloads/preseed.cfg 40G`
                        : `./test-preseed.sh ~/Downloads/preseed.cfg 20G`) +
    (v.diskmode !== 'first' ? '\n' + t('# plusieurs disques :') + ` DISKS=3 ./test-preseed.sh ~/Downloads/preseed.cfg 20G` : '');
}

f.addEventListener('input', render);
// Langue : traduit la page et regénère le preseed et les messages.
const langSel = document.getElementById('lang');
langSel.value = I18N.lang();
langSel.addEventListener('change', () => I18N.setLang(langSel.value));
document.addEventListener('langchange', render);
I18N.translatePage();
document.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => loadPreset(b.dataset.preset));
document.getElementById('addlv').onclick = () => { addLv(); render(); };
PRESETS.packer.forEach(r => addLv(...r));
const paste = document.getElementById('paste');
paste.addEventListener('input', () => showLint(document.getElementById('lintPaste'), paste.value));
document.getElementById('file').addEventListener('change', async e => {
  paste.value = await e.target.files[0].text();
  paste.dispatchEvent(new Event('input'));
});
document.getElementById('dl').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([document.getElementById('out').value], { type: 'text/plain' }));
  a.download = 'preseed.cfg';
  a.click();
  URL.revokeObjectURL(a.href);
};
// Hachage SHA-512 ($6$) local : remplace les mots de passe en clair par leur hash.
let hashMsg = null;   // [clé, arguments] : retraduit au changement de langue
const showHashMsg = () => { document.getElementById('hashmsg').textContent = hashMsg ? t(...hashMsg) : ''; };
document.addEventListener('langchange', showHashMsg);
document.getElementById('hashpw').onclick = async () => {
  const v = values();
  try {
    let n = 0;
    for (const k of ['rootpw', 'userpw']) {
      const el = f.elements[k];
      if ((k === 'rootpw' && !v.rootlogin) || !el.value || SHA512CRYPT.hashType(el.value).level !== 'bad') continue;
      el.value = await SHA512CRYPT.sha512crypt(el.value);
      n++;
    }
    if (n) f.elements.pwcrypted.checked = true;
    hashMsg = [n ? 'Mots de passe remplacés par leur hash SHA-512 : le texte en clair n\'est plus dans la page.' : 'Rien à hacher : champs vides ou déjà hachés.'];
  } catch (e) {
    hashMsg = ['Hachage impossible ici : {0}', e.message];
  }
  showHashMsg();
  render();
};
document.getElementById('copy').onclick = () => navigator.clipboard.writeText(document.getElementById('out').value);
render();
