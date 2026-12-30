const f = document.getElementById('f');
const t = I18N.t;   // translation (i18n.js)
// Any text coming from the user goes through esc() before innerHTML.
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const S = window.PRESEED_SCHEMA;
const KEYMAP = S.questions['keyboard-configuration/xkb-keymap'];
// Debian package name (policy 5.6.1): what pkgsel/include accepts.
const PKG_RE = /^[a-z0-9][a-z0-9+.-]+$/;
const SUGGESTED = ['sudo', 'curl', 'wget', 'vim', 'nano', 'htop', 'tmux', 'git', 'rsync', 'jq', 'bash-completion',
  'qemu-guest-agent', 'open-vm-tools', 'cloud-init', 'chrony', 'unattended-upgrades', 'needrestart', 'auditd',
  'apparmor-utils', 'fail2ban', 'nftables', 'ufw', 'bind9-dnsutils', 'tcpdump', 'ca-certificates', 'gnupg'];

// Where a message about a form field is shown: the field itself, or the chip box
// standing for a hidden list field.
function anchor(field) {
  let el = f.elements[field] || document.getElementById(field);
  if (el instanceof RadioNodeList) el = el[0];   // radios and the task checkboxes
  if (!el) return null;
  if (field === 'mirror' && document.getElementById('mirrorl').classList.contains('hidden')) return pick;
  if (el.type === 'hidden') return el.previousElementSibling;
  return el.closest('.pwrow') || el;   // under the password and its Hash button, not between them
}
const fieldLabel = field => {
  const lab = anchor(field)?.closest('label');
  // The label's own words only: not the button, hint or message nested in it.
  const own = lab && [...lab.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ');
  if (own) return own.split('(')[0].trim();
  // Chip fields: the name shown just before their box.
  const prev = anchor(field)?.previousElementSibling;
  return prev?.classList.contains('fieldname') ? prev.textContent.split('(')[0].trim() : field;
};
// Form field that writes each question: a validator message about a line of the
// generated preseed leads to it.
const QFIELD = {
  'debian-installer/locale': 'locale', 'keyboard-configuration/xkb-keymap': 'keymap',
  'localechooser/supported-locales': 'extralocales', 'time/zone': 'timezone', 'clock-setup/ntp-server': 'ntp',
  'netcfg/choose_interface': 'iface', 'netcfg/get_ipaddress': 'ip', 'netcfg/get_netmask': 'netmask',
  'netcfg/get_gateway': 'gateway', 'netcfg/get_nameservers': 'dns', 'netcfg/get_hostname': 'hostname',
  'netcfg/hostname': 'hostname', 'netcfg/get_domain': 'domain', 'netcfg/disable_autoconfig': 'netmode',
  'mirror/http/hostname': 'mirror', 'mirror/http/directory': 'mirrordir', 'mirror/http/proxy': 'proxy',
  'apt-setup/security_host': 'sechost', 'apt-setup/non-free-firmware': 'nonfreefw', 'apt-setup/contrib': 'contrib',
  'apt-setup/non-free': 'nonfree', 'base-installer/install-recommends': 'norecommends',
  'passwd/root-login': 'rootlogin', 'passwd/root-password': 'rootpw', 'passwd/root-password-again': 'rootpw',
  'passwd/root-password-crypted': 'roothash', 'passwd/user-password': 'userpw', 'passwd/user-password-again': 'userpw',
  'passwd/user-password-crypted': 'userhash', 'passwd/user-fullname': 'fullname', 'passwd/username': 'username',
  'passwd/user-uid': 'uid', 'partman-auto/disk': 'disk', 'partman/early_command': 'diskmode',
  'partman-auto/method': 'method', 'partman-crypto/passphrase': 'cryptpw', 'partman-crypto/passphrase-again': 'cryptpw',
  'partman-auto-lvm/new_vg_name': 'vgname', 'partman-auto-lvm/guided_size': 'lvmmode',
  'partman-auto/choose_recipe': 'recipe', 'partman-auto/expert_recipe': 'recipe', 'tasksel/first': 'task',
  'pkgsel/include': 'packages', 'pkgsel/upgrade': 'upgrade', 'preseed/late_command': 'late',
  'debian-installer/exit/poweroff': 'finish',
};

// Empty passwords are not "errors" in a form being filled in: they are listed once
// as fields to fill in, next to the field itself.
const TODO = { 'passwd/user-password': 'userpw', 'passwd/user-password-again': 'userpw',
  'passwd/root-password': 'rootpw', 'passwd/root-password-again': 'rootpw',
  'partman-crypto/passphrase': 'cryptpw', 'partman-crypto/passphrase-again': 'cryptpw' };

// Shows the validator results in a container, with the form's own messages (extra)
// in the same list: one place to look.
function showLint(el, text, extra = null) {
  if (!text.trim()) { el.innerHTML = ''; return []; }
  let res = lintPreseed(text, S);
  const todo = new Set();
  if (extra) {
    res = res.filter(r => !(r.level === 'error' && r.q && TODO[r.q] && todo.add(TODO[r.q])) && !r.clear);
    res = [...extra.filter(w => w.listed !== false).map(w => ({ level: 'warn', line: 0, ...w })), ...res];
  }
  const count = l => res.filter(r => r.level === l).length;
  // Level shown by a coloured marker (style.css), not by an icon.
  const [cls, headText] = count('error') ? ['error', t('{0} error(s)', count('error'))]
    : todo.size ? ['todo', t('{0} field(s) to fill in', todo.size)]
    : count('warn') ? ['warn', t('No errors')] : ['ok', t('No errors')];
  const head = `<span class="lv-${cls}">${esc(headText)}</span>`;
  // Question written on a line of the text: "d-i <question> <type> <value>".
  const lines = text.split('\n');
  const qOf = line => (lines[line - 1] || '').trim().split(/\s+/)[1];
  const shown = [];
  const item = (lv, msg, field, line) => {
    if (extra && !field && line) field = QFIELD[qOf(line)];
    shown.push({ lv, msg, field, q: line ? qOf(line) : null });
    const attrs = (line ? ` data-line="${line}"` : '') + (field ? ` data-field="${esc(field)}"` : '') +
      (field || line ? ` title="${esc(field ? t('Show the field') : t('Show the line'))}"` : '');
    return `<li class="lv-${lv}"${attrs}>` +
    `${line ? esc(t('line {0}: ', line)) : ''}${esc(msg)}</li>`;
  };
  // Two result lists can be on screen: the one of the pasted preseed says so.
  el.innerHTML = `<p>${el.id === 'lintPaste' ? esc(t('Pasted preseed: ')) : ''}<b>${head}</b>, ` +
    esc(t('{0} warning(s), {1} note(s), checked against the {2} questions of the Debian {3} installer', count('warn'), count('info'), Object.keys(S.questions).length, S.suite)) + '</p><ul>' +
    [...todo].map(fd => item('todo', t('To fill in: {0}', fieldLabel(fd)), fd)).join('') +
    res.map(r => item(r.level, r.msg, r.field, r.line)).join('') + '</ul>';
  return shown;
}

// Reads every form field into a plain object.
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
      // A debconf value fits on a single line.
      v[el.name] = el.value.replace(/\s*\n\s*/g, ' ').trim();
      if (el.name === 'ip' && /^[\d.]+\/\d{1,2}$/.test(v.ip)) {
        const [ip, bits] = v.ip.split('/');
        const m = +bits && +bits <= 32 ? (0xffffffff << (32 - bits)) >>> 0 : 0;
        v.ip = ip;
        v.cidrmask = [24, 16, 8, 0].map(s => (m >>> s) & 255).join('.');
      }
      if (el.name === 'dns') v.dns = v.dns.split(/[\s,]+/).filter(Boolean).join(' ');   // netcfg wants spaces
    }
  }
  return v;
}

// partman-auto/expert_recipe recipes: "min_size priority max_size fs".
// The first entry creates the EFI partition only on a GPT disk (UEFI).
const EFI = `538 538 1075 free $iflabel{ gpt } $reusemethod{ } method{ efi } format{ } .`;
// Volume templates: [mount point, size in GB, takes the rest].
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
                 '<td><input type="checkbox" class="grow"></td><td><button type="button" class="del">×</button></td>';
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

// Custom LVM recipe: PV on the whole disk, fixed-size volumes (min = max)
// except those that "take the rest" (max -1). Without a growing volume, the
// unallocated space stays free in the group.
// CIS benchmark mount options (taken from hardened RHEL kickstarts).
const CIS_OPTS = {
  '/tmp': ['nodev', 'nosuid', 'noexec'], '/var/tmp': ['nodev', 'nosuid', 'noexec'],
  '/var/log': ['nodev', 'nosuid', 'noexec'], '/var/log/audit': ['nodev', 'nosuid', 'noexec'],
  '/home': ['nodev', 'nosuid'], '/var': ['nodev', 'nosuid'],
};
// partman syntax: "options/nodev{ nodev }", written to /etc/fstab of the installed system.
const mountOpts = (v, mnt) => v.cismount && CIS_OPTS[mnt]
  ? ' ' + CIS_OPTS[mnt].map(o => `options/${o}{ ${o} }`).join(' ') : '';

// No vg_name{ } nor in_vg{ }: partman-auto-lvm then puts every PV, including those of
// the extra disks, into the default group named by partman-auto-lvm/new_vg_name.
// With vg_name{ }, the extra disks would end up in a SECOND group
// (see auto_lvm_create_vg_map in partman-auto-lvm).
function customRecipe(v, warn) {
  const vg = v.vgname || 'vg0';
  const rows = readLvs();
  const mounts = new Set();
  let total = 0;
  const lvs = [];
  for (const r of rows) {
    if (!r.mount) continue;
    if (r.mount !== 'swap' && !r.mount.startsWith('/')) { warn.push(t('Volume “{0}”: a mount point starts with /.', r.mount)); continue; }
    if (mounts.has(r.mount)) warn.push({ msg: t('Mount point {0} is used twice.', r.mount), field: 'lvs', listed: false });
    mounts.add(r.mount);
    if (!(r.gb > 0)) { warn.push(t('Volume {0}: invalid size.', r.mount)); continue; }
    const mb = Math.round(r.gb * 1000);   // partman's MB are decimal (10^6 bytes)
    total += mb;
    const size = r.grow ? `${mb} 10000 -1` : `${mb} ${mb} ${mb}`;
    lvs.push({ grow: r.grow, line: r.mount === 'swap'
      ? `${size} linux-swap $lvmok{ } lv_name{ swap } method{ swap } format{ } .`
      : `${size} ext4 $lvmok{ } lv_name{ ${lvName(r.mount)} } method{ format } format{ } use_filesystem{ } filesystem{ ext4 } mountpoint{ ${r.mount} }${mountOpts(v, r.mount)} .` });
  }
  // The volume that takes the rest goes LAST: with guided_size "max", partman gives the
  // last volume every free extent (perform_recipe_by_lvm), whatever its own max.
  lvs.sort((a, b) => a.grow - b.grow);
  if (lvs.filter(l => l.grow).length > 1) warn.push({ msg: t('Only one volume can take the rest: the last ticked one gets it, the others keep their size.'), field: 'lvs' });
  if (!mounts.has('/')) warn.push(t('LVM volumes: one volume must be mounted on “/”.'));
  const grow = rows.some(r => r.grow && r.mount);
  document.getElementById('lvsum').textContent =
    t('Volumes: {0} GB + /boot 0.5 GB (+ EFI 0.5 GB with UEFI). ', (total / 1000).toFixed(1)) +
    (grow ? t('One volume takes the rest: no free space.')
          : v.diskmode === 'first' ? t('Disk of at least {0} GB, the rest stays free in {1}.', Math.ceil((total + 512 + 538) / 1000), vg)
          : t('Disks of at least {0} GB in total, the rest stays free in {1}.', Math.ceil((total + 512 + 538) / 1000), vg));
  // No PV entry in the recipe: partman-auto-lvm creates it itself (add_envelope_single: sum of
  // the volumes on one disk; add_envelope: whole disk otherwise). An explicit PV entry is counted
  // ON TOP of the volumes by choose_recipe (min_size), which then drops the recipe as
  // "disk too small" and silently falls back to "atomic" (seen in the LUKS test).
  customRecipe.total = total;
  customRecipe.grow = grow;
  return [
    'custom ::',
    EFI,
    '512 512 1024 ext4 $primary{ } $bootable{ } method{ format } format{ } use_filesystem{ } filesystem{ ext4 } mountpoint{ /boot } .',
    ...lvs.map(l => l.line),
  ].join(' \\\n    ');
}

// Custom recipe: with guided_size "max", perform_recipe_by_lvm gives the LAST volume every
// free extent ($FREEPE), whatever its max size (seen in a test: a 2 GB /tmp took 19 GB).
// So we ask for exactly the sum of the volumes: the rest of the group stays free.
// If a volume "takes the rest", max is fine.
function customGuidedSize(v, warn) {
  customRecipe(v, []);   // computes the total without duplicating the warnings
  return customRecipe.grow ? 'max' : `${customRecipe.total} MB`;
}

// Value of partman-auto-lvm/guided_size: "max", "50%" or "20 GB".
// Whatever is not allocated to volumes stays free in the LVM group.
function lvmGuidedSize(v, warn) {
  if (v.lvmmode === 'percent') {
    const n = parseInt(v.lvmpct, 10);
    if (!(n > 0 && n <= 100)) { warn.push({ msg: t('Invalid LVM percentage (1 to 100): using “max”.'), field: 'lvmpct' }); return 'max'; }
    return n === 100 ? 'max' : `${n}%`;
  }
  if (v.lvmmode === 'size') {
    const n = parseFloat(v.lvmgb.replace(',', '.'));
    if (!(n > 0)) { warn.push({ msg: t('Invalid LVM size: using “max”.'), field: 'lvmgb' }); return 'max'; }
    return `${Math.round(n * 1000)} MB`;
  }
  return 'max';
}

function generate(v) {
  const L = [];
  const warn = [];
  const d = (key, type, val) => L.push(`d-i ${key} ${type} ${val}`);
  const section = s => L.push('', `### ${s}`);

  L.push(t('# Debian 13 (trixie) preseed generated on {0}', new Date().toISOString().slice(0, 10)));

  section(t('Language and keyboard'));
  d('debian-installer/locale', 'string', v.locale);
  d('keyboard-configuration/xkb-keymap', 'select', v.keymap);
  const extraLoc = v.extralocales.split(/\s+/).filter(Boolean);
  for (const l of extraLoc) if (!S.locales.includes(l)) warn.push({ msg: t('Extra locale “{0}” is not supported by the installer: it will be ignored.', l), field: 'extralocales' });
  if (extraLoc.length) d('localechooser/supported-locales', 'multiselect', extraLoc.join(', '));

  section(t('Network'));
  d('netcfg/choose_interface', 'select', v.iface || 'auto');
  d('hw-detect/load_firmware', 'boolean', 'true');
  if (v.netmode === 'static') {
    if (!v.dns) warn.push({ msg: t('Static IP: the “{0}” field is empty.', fieldLabel('dns')), field: 'dns' });
    d('netcfg/disable_autoconfig', 'boolean', 'true');
    d('netcfg/get_ipaddress', 'string', v.ip);
    d('netcfg/get_netmask', 'string', v.cidrmask || v.netmask);
    d('netcfg/get_gateway', 'string', v.gateway);
    d('netcfg/get_nameservers', 'string', v.dns);
    d('netcfg/confirm_static', 'boolean', 'true');
  } else {
    // DHCP without a DNS option (isolated network, QEMU restrict=on): netcfg would ask for DNS (tested).
    // Empty = "none"; no effect when DHCP provides DNS, as the question is then not asked.
    d('netcfg/get_nameservers', 'string', '');
  }
  // get_* = suggested value; hostname = forced value even if DHCP provides one. Empty
  // hostname: netcfg/hostname is left out, so each machine keeps the name DHCP gives it (fleet).
  d('netcfg/get_hostname', 'string', v.hostname);
  d('netcfg/get_domain', 'string', v.domain);
  if (v.hostname) d('netcfg/hostname', 'string', v.hostname);
  d('netcfg/wireless_wep', 'string', '');

  const dvd = v.source === 'dvd';
  // Offline: an isolated network with an internal mirror, nothing may reach the Internet.
  const offline = v.source === 'offline';
  if (dvd) {
    // Without a DHCP server on an isolated network, netcfg would ask a question: carry on without network.
    if (v.netmode !== 'static') {
      d('netcfg/dhcp_failed', 'note', '');
      d('netcfg/dhcp_options', 'select', 'Do not configure the network at this time');
    }
  } else {
    section(t('Mirror'));
    d('mirror/country', 'string', 'manual');
    d('mirror/http/hostname', 'string', v.mirror);
    d('mirror/http/directory', 'string', v.mirrordir);
    d('mirror/http/proxy', 'string', v.proxy);
    d('mirror/suite', 'string', 'trixie');
    // Public Debian mirror: *.debian.org or one of the installer's list. Security updates
    // from security.debian.org are then expected, not a leak.
    const official = /(^|\.)debian\.org(:\d+)?$/.test(v.mirror) || S.mirrors.some(m => m[0] === v.mirror);
    if (!v.mirror) warn.push({ msg: t('Mirror: the host is empty.'), field: 'mirror', listed: false });
    else if (offline && official) warn.push({ msg: t('No Internet access: the mirror must be your internal mirror, not {0}.', v.mirror), field: 'mirror' });
    else if (offline && !v.sechost) warn.push({ msg: t('No Internet access and no security mirror: the security repository is left out, so no security updates until you add one.'), field: 'sechost' });
    else if (!offline && !official && !v.sechost) warn.push({ msg: t('Internal mirror without a security mirror: security updates will still come from security.debian.org (Internet). Fill in the security mirror.'), field: 'sechost', listed: false });   // the validator lists it
  }

  section(t('Accounts'));
  // A hash, when given, wins: the clear password is then neither needed nor written.
  const pw = (key, who) => {
    const plain = v[who + 'pw'], hash = v[who + 'hash'];
    if (hash) {
      const ht = SHA512CRYPT.hashType(hash);
      if (ht.level === 'bad') warn.push({ level: 'error', msg: t('Not a crypt(3) hash ($y$…, $6$…).'), field: who + 'hash' });
      else if (ht.level === 'weak') warn.push({ msg: t('MD5 hash ($1$): obsolete and crackable. Use Hash or mkpasswd -m yescrypt.'), field: who + 'hash' });
      if (plain) warn.push({ msg: t('Not used: the hashed password is.'), field: who + 'pw', listed: false });
      d(`passwd/${key}-crypted`, 'password', hash);
    } else {
      if (!plain) warn.push({ msg: t('Required: otherwise the installer stops to ask for it.'), field: who + 'pw', listed: false });
      else warn.push({ msg: t('In clear text in the preseed: click Hash to store a hash instead.'), field: who + 'pw' });
      d(`passwd/${key}`, 'password', plain);
      d(`passwd/${key}-again`, 'password', plain);
    }
  };
  if (v.rootlogin) {
    d('passwd/root-login', 'boolean', 'true');
    pw('root-password', 'root');
  } else {
    d('passwd/root-login', 'boolean', 'false');
  }
  if (!v.username) warn.push({ msg: t('Empty username.'), field: 'username', listed: false });
  d('passwd/user-fullname', 'string', v.fullname);
  d('passwd/username', 'string', v.username);
  pw('user-password', 'user');
  if (v.uid) {
    if (!/^\d+$/.test(v.uid)) warn.push({ msg: t('Invalid UID: a number is expected.'), field: 'uid' });
    d('passwd/user-uid', 'string', v.uid);
  }
  d('passwd/user-default-groups', 'string', 'audio cdrom video sudo');

  section(t('Clock'));
  d('clock-setup/utc', 'boolean', 'true');
  d('time/zone', 'string', v.timezone);
  // No Internet and no internal NTP server: no sync (avoids a wait at boot).
  // No network at all (DVD): no NTP, even with a server typed earlier.
  d('clock-setup/ntp', 'boolean', String(!dvd && (!offline || !!v.ntp)));
  if (v.ntp && !dvd) d('clock-setup/ntp-server', 'string', v.ntp);

  section(t('Partitioning'));
  let early = '';
  const disks = v.diskmode === 'list' ? v.disk.split(/[\s,]+/).filter(Boolean) : [];
  const multi = v.diskmode === 'all' || disks.length > 1;
  if (v.diskmode === 'list') {
    if (!disks.length) warn.push({ msg: t('No disk given: the installer will ask which one to use.'), field: 'disk', listed: false });
    if (new Set(disks).size !== disks.length) warn.push({ msg: t('A disk is listed twice.'), field: 'disk' });
    if (disks.length) d('partman-auto/disk', 'string', disks.join(' '));
  } else {
    // Resolved at install time: non-removable disks (leaves out the install USB stick
    // when it reports itself removable), the first one only or all of them.
    const internal = 'for d in $(list-devices disk); do [ "$(cat /sys/block/${d##*/}/removable)" = 0 ] && echo $d; done';
    early = v.diskmode === 'all'
      ? `debconf-set partman-auto/disk "$(echo $(${internal}))"`
      : `debconf-set partman-auto/disk "$(${internal} | head -n1)"`;
  }
  let method = v.method;
  if (multi && method === 'regular') {
    warn.push(t('Several disks need LVM (partman does not spread plain partitions): method forced to LVM.'));
    method = 'lvm';
  }
  if (v.recipe === 'custom' && method === 'regular') {
    warn.push(t('Custom volumes need LVM: method forced to LVM.'));
    method = 'lvm';
  }
  d('partman-auto/method', 'string', method);
  if (method !== 'regular') {
    d('partman-lvm/device_remove_lvm', 'boolean', 'true');
    d('partman-md/device_remove_md', 'boolean', 'true');
    d('partman-lvm/confirm', 'boolean', 'true');
    d('partman-lvm/confirm_nooverwrite', 'boolean', 'true');
    // Name of the default group, the one that gets every PV (all disks).
    d('partman-auto-lvm/new_vg_name', 'string', v.vgname || 'vg0');
    // In a custom recipe, free space comes from the fixed sizes: guided_size stays at max.
    d('partman-auto-lvm/guided_size', 'string', v.recipe === 'custom' ? customGuidedSize(v, warn) : lvmGuidedSize(v, warn));
  }
  if (method === 'crypto') {
    if (!v.cryptpw) warn.push({ msg: t('Empty LUKS passphrase: the installer will stop to ask for it.'), field: 'cryptpw', listed: false });
    d('partman-crypto/passphrase', 'password', v.cryptpw);
    d('partman-crypto/passphrase-again', 'password', v.cryptpw);
    d('partman-crypto/weak_passphrase', 'boolean', 'true');
    // Skips wiping the disk with random data (very slow).
    d('partman-auto-crypto/erase_disks', 'boolean', 'false');
    warn.push(t('LUKS: the passphrase will be asked at every boot.'));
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

  section('APT');
  if (dvd) {
    // Packages taken from the DVD only: no mirror, no security repository,
    // and no offer to scan other discs.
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
  // Offline without a security mirror: leaving "security" in would make apt-setup try
  // security.debian.org, which is unreachable.
  d('apt-setup/services-select', 'multiselect', offline && !v.sechost ? 'updates' : 'security, updates');
  if (v.sechost) d('apt-setup/security_host', 'string', v.sechost);
  // Writes APT::Install-Recommends "false" in the target system: also applies to pkgsel.
  if (v.norecommends) d('base-installer/install-recommends', 'boolean', 'false');
  d('apt-setup/cdrom/set-first', 'boolean', 'false');
  d('apt-setup/disable-cdrom-entries', 'boolean', 'true');
  }

  section(t('Software'));
  const desktops = v.task.filter(k => k.endsWith('-desktop'));
  if (desktops.length && !v.task.includes('desktop')) warn.push(t('A desktop is ticked without “Desktop environment”.'));
  if (v.task.length) L.push(`tasksel tasksel/first multiselect ${v.task.join(', ')}`);
  else d('pkgsel/run_tasksel', 'boolean', 'false');
  // An invalid name would make pkgsel fail the whole install: left out.
  const pkgList = v.packages.split(/\s+/).filter(Boolean);
  for (const p of pkgList) if (!PKG_RE.test(p)) warn.push({ msg: t('“{0}” is not a valid Debian package name: left out.', p), field: 'packages' });
  const okPkgs = pkgList.filter(p => PKG_RE.test(p)).join(' ');
  if (okPkgs) d('pkgsel/include', 'string', okPkgs);
  d('pkgsel/upgrade', 'select', dvd ? 'none' : v.upgrade);
  if (dvd && v.packages) warn.push(t('DVD only: extra packages must be on the DVD, otherwise the install fails.'));
  L.push('popularity-contest popularity-contest/participate boolean false');

  section(t('Boot loader'));
  d('grub-installer/only_debian', 'boolean', 'true');
  d('grub-installer/with_other_os', 'boolean', 'true');
  // "default" = first BIOS disk, or the /boot disk if that is the install medium.
  d('grub-installer/bootdev', 'string', disks[0] || 'default');

  section(t('Late commands'));
  const late = [];
  const home = `/target/home/${v.username}`;
  if (v.sshkey) {
    if (!/^(ssh-(rsa|ed25519|dss)|ecdsa-sha2-nistp(256|384|521)|sk-(ssh-ed25519|ecdsa-sha2-nistp256)@openssh\.com) [A-Za-z0-9+/]{40,}={0,3}( \S.*)?$/.test(v.sshkey)) {
      warn.push({ level: 'error', msg: t('Not an SSH public key (expected ssh-ed25519 AAAA… user@host): it is left out of the preseed.'), field: 'sshkey' });
      v.sshkey = '';
    }
  }
  if (v.sshkey) {
    if (/'/.test(v.sshkey)) warn.push({ msg: t('The SSH key contains an apostrophe: it will break the late_command.'), field: 'sshkey' });
    late.push(`mkdir -p ${home}/.ssh`,
              `echo '${v.sshkey}' > ${home}/.ssh/authorized_keys`,
              `in-target chown -R ${v.username}:${v.username} /home/${v.username}/.ssh`,
              `chmod 700 ${home}/.ssh`,
              `chmod 600 ${home}/.ssh/authorized_keys`);
  }
  // Static IP: the network is set from the kernel line (one DNS server) before the preseed is
  // read, so the other servers are added to the installed system here.
  const moreDns = v.netmode === 'static' ? v.dns.split(/\s+/).filter(Boolean).slice(1) : [];
  if (moreDns.length) late.push(`printf '${moreDns.map(n => `nameserver ${n}\\n`).join('')}' >> /target/etc/resolv.conf`);
  if (v.sshkey && !v.task.includes('ssh-server') && !v.packages.split(/\s+/).includes('openssh-server'))
    warn.push({ msg: t('An SSH key without “SSH server” ticked (or openssh-server in the packages): nothing will listen on port 22.'), field: 'sshkey' });
  if (v.sshharden) {
    if (!v.sshkey) warn.push({ msg: t('SSH keys only, but no SSH key given: nobody will be able to log in over SSH.'), field: 'sshharden' });
    late.push(`printf 'PasswordAuthentication no\\nKbdInteractiveAuthentication no\\nPermitRootLogin no\\n' > /target/etc/ssh/sshd_config.d/10-preseed.conf`);
  }
  if (v.nopasswd) {
    late.push(`echo '${v.username} ALL=(ALL) NOPASSWD:ALL' > /target/etc/sudoers.d/90-${v.username}`,
              `chmod 440 /target/etc/sudoers.d/90-${v.username}`);
    if (!v.packages.split(/\s+/).includes('sudo') && v.rootlogin) warn.push({ msg: t('NOPASSWD with root enabled: add “sudo” to the packages.'), field: 'packages' });
  }
  if (v.recipe === 'custom' && v.cismount) {
    // /dev/shm is a tmpfs created by systemd, outside partitioning: add it to fstab.
    late.push(`echo 'tmpfs /dev/shm tmpfs defaults,nodev,nosuid,noexec 0 0' >> /target/etc/fstab`);
    // partman-ext3 removes noexec from /tmp on ext3/ext4 (fstab.d/ext3, Debian bugs #249322 #255135 #258117): put it back.
    if (readLvs().some(r => r.mount === '/tmp'))
      late.push(`sed -i -E '/[[:space:]]\\/tmp[[:space:]]+ext[34][[:space:]]/ s/(ext[34][[:space:]]+)([^[:space:]]+)/\\1\\2,noexec/' /target/etc/fstab`);
    const missing = Object.keys(CIS_OPTS).filter(m => !readLvs().some(r => r.mount === m));
    if (missing.length) warn.push(t('CIS: no separate volume for {0}, so their mount options do not apply.', missing.join(', ')));
  }
  if (v.late) late.push(v.late);
  if (late.length) L.push('d-i preseed/late_command string \\\n    ' + late.join('; \\\n    '));

  section(t('Finish'));
  d('finish-install/reboot_in_progress', 'note', '');
  if (v.finish === 'poweroff') d('debian-installer/exit/poweroff', 'boolean', 'true');

  return { text: L.join('\n') + '\n', warn };
}

// The archive's package list (~1 MB) is only loaded once a name outside the suggestions
// shows up. A <script> and not fetch(): the CSP allows scripts from the site, no connections.
let pkgLoad = null;
function needPackages(names) {
  if (S.packages || pkgLoad || !names.some(n => !SUGGESTED.includes(n))) return;
  pkgLoad = document.createElement('script');
  pkgLoad.src = 'packages.js';
  pkgLoad.onload = () => {
    S.packages = new Set(window.PRESEED_PACKAGES.split('\n'));
    S.packagesSkip = new RegExp(window.PRESEED_PACKAGES_SKIP);
    render();
    showLint(document.getElementById('lintPaste'), document.getElementById('paste').value);
  };
  document.head.append(pkgLoad);
}

function render() {
  const v = values();
  document.getElementById('static').classList.toggle('hidden', v.netmode !== 'static');
  document.getElementById('mirrorbox').classList.toggle('hidden', v.source === 'dvd');
  document.getElementById('dvdnote').classList.toggle('hidden', v.source !== 'dvd');
  document.getElementById('offlinenote').classList.toggle('hidden', v.source !== 'offline');
  // Internet: the menu, and the host field only for "Other". Offline: your own host only.
  document.getElementById('mirrorpickl').classList.toggle('hidden', v.source !== 'mirror');
  const ownHost = !(v.source === 'mirror' && pick.value !== OTHER);
  document.getElementById('mirrorl').classList.toggle('hidden', !ownHost);
  document.getElementById('mirrordirl').classList.toggle('hidden', !ownHost);   // a listed mirror sets it
  // The security mirror only matters to everyone once the Internet is out of reach.
  document.getElementById('secbox').classList.toggle('adv', v.source === 'mirror');
  document.getElementById('secempty').textContent = v.source === 'offline'
    ? t('Empty: no security repository.') : t('Empty: security.debian.org.');
  document.getElementById('lvmfree').classList.toggle('hidden', v.lvmmode === 'max');
  document.getElementById('dvdreal').classList.toggle('hidden', v.source !== 'dvd');
  document.getElementById('netreal').classList.toggle('hidden', v.source === 'dvd');
  document.getElementById('rootrow').classList.toggle('hidden', !v.rootlogin);
  for (const who of ['root', 'user']) {   // detected type next to a valid hash
    const ht = SHA512CRYPT.hashType(v[who + 'hash'] || '');
    document.getElementById(who + 'hashtype').textContent = v[who + 'hash'] && ht.level === 'ok' ? ht.name : '';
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
  drawSuggestions();
  const needLvm = v.diskmode === 'all' || (v.diskmode === 'list' && v.disk.split(/[\s,]+/).filter(Boolean).length > 1) || v.recipe === 'custom';
  f.querySelector('[name=method] option[value=regular]').disabled = needLvm;
  if (needLvm && v.method === 'regular') { f.elements.method.value = 'lvm'; v.method = 'lvm'; }
  const changed = advChanged();
  document.getElementById('advchanged').textContent = document.body.classList.contains('basic') && changed.length
    ? t('Hidden advanced settings changed: {0}.', [...new Set(changed.map(e => fieldLabel(e.name) || e.name))].join(', ')) : '';
  needPackages(v.packages.split(/\s+/).filter(Boolean));
  const { text, warn } = generate(v);
  document.getElementById('out').value = text;
  numberLines(document.getElementById('out'));
  const msgs = warn.map(w => typeof w === 'string' ? { msg: w } : w);
  const shown = showLint(document.getElementById('lint'), text, msgs);
  // Validator errors and warnings about a line the form wrote show under that field too.
  for (const r of shown)
    if (r.field && (r.lv === 'error' || r.lv === 'warn') && !msgs.some(w => w.msg === r.msg || (w.field === r.field && !w.fromLint)))
      msgs.push({ field: r.field, level: r.lv, fromLint: true, msg: r.msg === t('{0} is empty: the installer will stop to ask for it.', r.q)
        ? t('Required: otherwise the installer stops to ask for it.') : r.msg });
  // The same message next to its field, so there is no need to go back and forth.
  // Next to the field, the question name adds nothing: "netcfg/get_ipaddress: …" -> "…".
  const want = msgs.filter(w => w.field && anchor(w.field))
    .map(w => ({ a: anchor(w.field), lv: w.level || 'warn', msg: w.msg.replace(/^[\w.-]+\/[\w/.-]+ ?: /, '') }));
  const have = [...document.querySelectorAll('.fieldwarn')];
  // Rebuilt only when something changed: the page does not move under the pointer at each keystroke.
  const key = (a, msg, lv) => (a.id || a.name || a.className) + '\n' + lv + msg;
  const same = have.map(e => key(e.anchorEl, e.textContent, e.className.split('lv-')[1])).sort().join('\0') === want.map(w => key(w.a, w.msg, w.lv)).sort().join('\0')
    && have.every(e => e.anchorEl && e.anchorEl.isConnected);
  if (!same) {
    have.forEach(e => e.remove());
    for (const w of [...want].reverse()) {
      const small = document.createElement('small');
      small.anchorEl = w.a;
      small.className = 'fieldwarn lv-' + w.lv;
      small.textContent = w.msg;
      w.a.insertAdjacentElement('afterend', small);
    }
  }
  // With a static IP, the network must be configured BEFORE downloading the preseed:
  // so these answers are repeated on the kernel line (like packer-home's boot_command).
  const net = v.netmode === 'static'
    ? [`netcfg/disable_autoconfig=true`, `netcfg/choose_interface=${v.iface || 'auto'}`, `netcfg/get_ipaddress=${v.ip}`,
       `netcfg/get_netmask=${v.cidrmask || v.netmask}`, `netcfg/get_gateway=${v.gateway}`,
       `netcfg/get_nameservers=${v.dns.split(/\s+/)[0] || ''}`, `netcfg/confirm_static=true`]
    : [];
  document.getElementById('bootline').textContent =
    [`auto=true priority=critical url=http://${t('YOUR_PC_IP')}:8000/preseed.cfg`, ...net].join(' ');
  document.getElementById('packer').textContent =
`${t('# BIOS boot menu (SeaBIOS, the Proxmox default): <esc> opens the boot: prompt, where the line is typed.')}
boot_command = [
  "<esc><wait>",
  "auto preseed/url=http://{{ .HTTPIP }}:{{ .HTTPPort }}/preseed.cfg ",
${net.map(n => `  "${n} ",`).join('\n')}${net.length ? '\n' : ''}  "<enter>"
]
${t('# UEFI instead (OVMF, bios = "ovmf"): “c” opens the GRUB command line, where the kernel is loaded by hand.')}
# boot_command = [
#   "<wait>c<wait>",
#   "linux /install.amd/vmlinuz auto=true priority=critical preseed/url=http://{{ .HTTPIP }}:{{ .HTTPPort }}/preseed.cfg ",
${net.map(n => `#   "${n} ",`).join('\n')}${net.length ? '\n' : ''}#   "--- quiet<enter><wait>",
#   "initrd /install.amd/initrd.gz<enter><wait>",
#   "boot<enter>"
# ]
http_content = {
  "/preseed.cfg" = file("preseed.cfg")
}` + (v.finish === 'poweroff' ? '\n' + t('# Warning: “Power off” is ticked: Packer waits for a reboot to connect over SSH.') : '');
  // Custom volumes: a virtual disk smaller than the recipe would test "atomic" instead.
  const minGb = v.recipe === 'custom' && customRecipe.total ? Math.ceil((customRecipe.total + 512 + 538) / 1000) + 1 : 0;
  const size = base => `${Math.max(base, minGb)}G`;
  const perDisk = `${Math.max(20, Math.ceil(minGb / 3) + 1)}G`;
  document.getElementById('testcmd').textContent =
    `curl -fsSLO ${location.origin}/test-preseed.sh && chmod +x test-preseed.sh   ${t('# read it before running it')}\n` +
    (v.source === 'dvd' ? `ISO=debian-13-amd64-DVD-1.iso AIRGAP=1 ./test-preseed.sh ~/Downloads/preseed.cfg ${size(40)}`
                        : `./test-preseed.sh ~/Downloads/preseed.cfg ${size(20)}`) +
    (v.netmode === 'static' ? '\n' + t('# static IP in the QEMU test (user network): 10.0.2.15 / 255.255.255.0, gateway 10.0.2.2, DNS 10.0.2.3') : '') +
    (v.diskmode !== 'first' ? '\n' + t('# several disks:') + ` DISKS=3 ./test-preseed.sh ~/Downloads/preseed.cfg ${perDisk}` : '');
}

// --- Menus filled from the installer's own lists (schema.js) ---
// "fr_FR.UTF-8 — French (France)", named by the browser in the page language.
function localeLabel(l) {
  const id = l.split('.')[0];
  if (id === 'C') return `${l} — ${t('no language (C)')}`;
  // A language the browser cannot name in this language comes back as its code: fall back to English.
  const name = lg => new Intl.DisplayNames([lg], { type: 'language' }).of(id.replace('_', '-'));
  try { const n = name(I18N.lang()); return `${l} — ${n.startsWith(id.split('_')[0] + ' ') ? name('en') : n}`; }
  catch { return l; }
}
function fillMenus() {
  const keep = { locale: f.elements.locale.value || 'fr_FR.UTF-8', keymap: f.elements.keymap.value || 'fr(latin9)',
                 timezone: f.elements.timezone.value || 'Europe/Paris' };
  const opt = (value, label) => new Option(label, value);
  f.elements.locale.replaceChildren(...S.locales.map(l => opt(l, localeLabel(l))));
  const labels = (I18N.lang() === 'fr' && KEYMAP.lfr) || KEYMAP.l;
  f.elements.keymap.replaceChildren(...KEYMAP.c.map((c, i) => [c, labels[i]])
    .sort((a, b) => a[1].localeCompare(b[1], I18N.lang())).map(([c, l]) => opt(c, `${l} — ${c}`)));
  // Full tz names (Europe/Paris), as typed in time/zone.
  f.elements.timezone.replaceChildren(...['UTC', ...S.zones.map(z => z[0])].map(z => opt(z, z)));
  for (const k in keep) f.elements[k].value = keep[k];
}
// Mirror menu: the installer's own list (choose-mirror), grouped by country, the
// visitor's country first, plus "Other" for any host (internal mirror, proxy…).
const OTHER = '__other';
const pick = document.getElementById('mirrorpick');
function fillMirrors() {
  const lang = I18N.lang();
  const cc = (f.elements.locale.value.split('.')[0].split('_')[1]) || '';
  let names;
  try { names = new Intl.DisplayNames([lang], { type: 'region' }); } catch { names = null; }
  const country = m => { try { return names?.of(m[1]) || m[2]; } catch { return m[2]; } };
  const groups = new Map();
  for (const m of S.mirrors.slice(1)) {
    if (!groups.has(m[1])) groups.set(m[1], { label: country(m), opts: [] });
    groups.get(m[1]).opts.push(new Option(m[3] ? `${m[0]} (${m[3]})` : m[0], m[0]));
  }
  const sorted = [...groups].sort(([a, ga], [b, gb]) => (b === cc) - (a === cc) || ga.label.localeCompare(gb.label, lang));
  pick.replaceChildren(new Option(t('deb.debian.org (worldwide CDN, recommended)'), 'deb.debian.org'),
    ...sorted.map(([, g]) => { const og = document.createElement('optgroup'); og.label = g.label; og.append(...g.opts); return og; }),
    new Option(t('Other: type a host…'), OTHER));
  syncPick();
}
// Menu follows the host field: a listed host is selected, anything else is "Other".
function syncPick() {
  const host = f.elements.mirror.value.trim();
  pick.value = S.mirrors.some(m => m[0] === host) ? host : OTHER;
}
// Back from "Internal mirror": a host typed there is not in the list, so "Other".
document.querySelectorAll('[name=source]').forEach(r => r.addEventListener('change', () => {
  // Without Internet a public mirror cannot answer: start from an empty host to type.
  if (r.value === 'offline' && r.checked && S.mirrors.some(m => m[0] === f.elements.mirror.value.trim())) {
    f.elements.mirror.value = '';
    f.elements.mirrordir.value = '/debian';
  }
  // Back to "Internet mirror" from an internal one: the internal hosts do not carry over.
  if (r.value === 'mirror' && r.checked && !S.mirrors.some(m => m[0] === f.elements.mirror.value.trim())) {
    f.elements.mirror.value = S.mirrors[0][0];
    f.elements.mirrordir.value = S.mirrors[0][4];
    f.elements.sechost.value = '';
  }
  syncPick();
  render();
}));
pick.addEventListener('change', () => {
  if (pick.value === OTHER) {
    document.getElementById('mirrorl').classList.remove('hidden');
    // A listed mirror's own directory (/mirror/debian/…) means nothing for another host.
    if (S.mirrors.some(m => m[0] === f.elements.mirror.value.trim())) f.elements.mirrordir.value = '/debian';
    f.elements.mirror.select();
    f.elements.mirror.focus();
  } else {
    const m = S.mirrors.find(x => x[0] === pick.value);
    f.elements.mirror.value = m[0];
    f.elements.mirrordir.value = m[4];   // /debian/, /pub/debian/…: per mirror
  }
  render();
});

// A locale suggests its country's main time zone (tzdata zone.tab) and keyboard:
// layout named after the country, the language's variant first (fr_CH -> ch(fr)),
// otherwise the layout named after the language.
function suggestFromLocale(loc) {
  const [lang, cc] = loc.split('.')[0].split('_');
  if (!cc) return;
  // A zone or keyboard chosen by hand (or the browser's zone) stays: only the previous
  // suggestion is replaced.
  const follow = (el, key) => !suggested[key] || el.value === suggested[key];
  if (S.tzmain[cc] && follow(f.elements.timezone, 'tz')) f.elements.timezone.value = suggested.tz = S.tzmain[cc];
  const base = c => c.split('(')[0];
  const variant = c => (c.match(/\((.*)\)/) || [])[1];
  const byCountry = KEYMAP.c.filter(c => base(c) === cc.toLowerCase());
  const pick = byCountry.find(c => variant(c) === lang) || byCountry.find(c => !variant(c)) || byCountry[0]
    || KEYMAP.c.find(c => base(c) === lang && !variant(c)) || KEYMAP.c.find(c => base(c) === lang);
  if (pick && follow(f.elements.keymap, 'keymap')) f.elements.keymap.value = suggested.keymap = pick;
}
const suggested = {};

// Chip picker: edits a hidden field holding a space-separated list.
// Enter, space or comma adds; Backspace in an empty input removes the last chip.
function chipPicker(box, hidden, { valid, list, placeholder }) {
  const input = document.createElement('input');
  input.type = 'text';
  input.setAttribute('list', list);
  const items = () => hidden.value.split(/\s+/).filter(Boolean);
  const set = arr => {
    const focused = document.activeElement === input;
    hidden.value = [...new Set(arr)].join(' ');
    draw();
    if (focused) input.focus();
    render();
  };
  function draw() {
    input.placeholder = placeholder();
    input.setAttribute('aria-label', placeholder());
    box.replaceChildren(...items().map(it => {
      const chip = document.createElement('span');
      chip.className = 'chip' + (valid(it) ? '' : ' bad');
      chip.textContent = it;
      const x = document.createElement('button');
      x.type = 'button';
      x.textContent = '×';
      x.title = t('Remove');
      x.onclick = () => set(items().filter(i => i !== it));
      chip.append(x);
      return chip;
    }), input);
  }
  const add = () => {
    const more = input.value.split(/[\s,]+/).filter(Boolean);
    if (!more.length) return;
    input.value = '';
    set([...items(), ...more]);
  };
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === ',') { e.preventDefault(); add(); }
    else if (e.key === 'Backspace' && !input.value && items().length) set(items().slice(0, -1));
  });
  // Picking from the datalist fires an input event without a keystroke.
  input.addEventListener('input', e => { if (!e.inputType || e.inputType === 'insertReplacementText') add(); });
  input.addEventListener('blur', add);
  hidden.addEventListener('sync', draw);   // value set from outside (saved form)
  box.addEventListener('click', e => { if (e.target === box) input.focus(); });
  document.addEventListener('langchange', draw);
  draw();
  return { items, set };
}
const datalist = (id, values) => {
  const dl = document.createElement('datalist');
  dl.id = id;
  dl.append(...values.map(v => new Option(v)));
  document.body.append(dl);
};
datalist('pkglist', SUGGESTED);
datalist('loclist', S.locales);
const pkgs = chipPicker(document.getElementById('pkgchips'), f.elements.packages,
  { valid: p => PKG_RE.test(p), list: 'pkglist', placeholder: () => t('Type a package name, then Enter') });
chipPicker(document.getElementById('extralocchips'), f.elements.extralocales,
  { valid: l => S.locales.includes(l), list: 'loclist', placeholder: () => t('e.g. en_US.UTF-8, then Enter') });
// One-click suggestions for the packages not picked yet.
function drawSuggestions() {
  const have = new Set(pkgs.items());
  const box = document.getElementById('pkgsuggest');
  box.replaceChildren(t('Suggestions:') + ' ', ...SUGGESTED.filter(p => !have.has(p)).map(p => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = '+ ' + p;
    b.onclick = () => pkgs.set([...pkgs.items(), p]);
    return b;
  }));
}

// --- Basic / advanced mode ---
// Advanced fields stay in the form (and in the preseed) when hidden: the counter
// says how many of them were changed, so nothing applies unseen.
const fieldState = el => el.type === 'checkbox' || el.type === 'radio' ? el.checked : el.value;
let initial = null;
function advChanged() {
  if (!initial) return [];
  const els = new Set();
  for (const box of f.querySelectorAll('.adv')) box.querySelectorAll('input[name],select[name],textarea[name]').forEach(e => els.add(e));
  return [...els].filter(e => initial.get(e) !== fieldState(e));
}
// The form is kept in this browser between visits, passwords and hashes excepted.
const SECRET = /pw$|hash$/;
function saveForm() {
  if (!store) return;
  const fields = [...f.querySelectorAll('[name]')].filter(e => !SECRET.test(e.name))
    .map(e => [e.name, e.value, e.type === 'checkbox' || e.type === 'radio' ? e.checked : null]);
  store.setItem('form', JSON.stringify({ fields, lvs: readLvs().map(r => [r.mount, isNaN(r.gb) ? '' : r.gb, r.grow]) }));
}
function restoreForm() {
  let saved;
  try { saved = JSON.parse(store?.getItem('form') || 'null'); } catch { saved = null; }
  if (!saved) return;
  document.getElementById('restored').classList.remove('hidden');
  const els = [...f.querySelectorAll('[name]')];
  for (const [name, value, checked] of saved.fields || []) {
    if (SECRET.test(name)) continue;
    const el = checked === null ? els.find(e => e.name === name) : els.find(e => e.name === name && e.value === value);
    if (!el) continue;
    if (checked === null) el.value = value; else el.checked = checked;
  }
  if (saved.lvs) { document.getElementById('lvs').innerHTML = ''; saved.lvs.forEach(r => addLv(...r)); }
  // Chips and the mirror menu are drawn from their hidden fields.
  f.querySelectorAll('input[type=hidden]').forEach(h => h.dispatchEvent(new Event('sync')));
  syncPick();
}
const store = (() => { try { return window.localStorage; } catch { return null; } })();
function setMode(m) {
  document.body.classList.toggle('basic', m !== 'advanced');
  document.querySelector(`[name=uimode][value=${m === 'advanced' ? 'advanced' : 'basic'}]`).checked = true;
  store?.setItem('mode', m);
  render();
}
document.querySelectorAll('[name=uimode]').forEach(r => r.addEventListener('change', () => setMode(r.value)));

f.addEventListener('input', render);
// "10.0.0.5/24" in the address field: split into address and netmask once typed.
f.elements.ip.addEventListener('change', () => {
  const m = f.elements.ip.value.trim().match(/^([\d.]+)\/(\d{1,2})$/);
  if (!m || +m[2] > 32) return;
  const bits = +m[2], mask = bits ? (0xffffffff << (32 - bits)) >>> 0 : 0;
  f.elements.ip.value = m[1];
  f.elements.netmask.value = [24, 16, 8, 0].map(s => (mask >>> s) & 255).join('.');
  render();
});
// Ticking GNOME, Xfce… also ticks "Desktop environment", which they need.
f.addEventListener('change', e => {
  if (e.target.name !== 'task') return;
  if (e.target.value.endsWith('-desktop') && e.target.checked) f.querySelector('[name=task][value=desktop]').checked = true;
  if (e.target.value === 'desktop' && !e.target.checked) f.querySelectorAll('[name=task][value$="-desktop"]').forEach(c => { c.checked = false; });
  render();
});
f.elements.locale.addEventListener('change', () => { suggestFromLocale(f.elements.locale.value); fillMirrors(); render(); });
// Language: translates the page and regenerates the preseed and the messages.
const langSel = document.getElementById('lang');
langSel.value = I18N.lang();
langSel.addEventListener('change', () => {
  const y = window.scrollY;   // rebuilding the menus must not jump to the top
  I18N.setLang(langSel.value);
  window.scrollTo(0, y);
});
document.addEventListener('langchange', () => {
  fillMenus(); fillMirrors(); render();
  showLint(document.getElementById('lintPaste'), document.getElementById('paste').value);
});
fillMenus();
I18N.translatePage();
document.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => loadPreset(b.dataset.preset));
document.getElementById('addlv').onclick = () => { addLv(); render(); };
PRESETS.packer.forEach(r => addLv(...r));
// Line numbers beside a preseed text; the gutter follows the textarea's scroll.
// A band marks the line a message points to; new text clears it.
function numberLines(ta) {
  const g = ta.previousElementSibling;
  g.textContent = ta.value.split('\n').map((_, i) => i + 1).join('\n');
  delete ta.dataset.hl;
  placeBand(ta);
}
function placeBand(ta) {
  const box = ta.parentNode;
  let band = box.querySelector('.hlband');
  if (!band) { band = document.createElement('div'); band.className = 'hlband'; box.append(band); }
  const lh = parseFloat(getComputedStyle(ta).lineHeight);
  const top = 4 + (ta.dataset.hl - 1) * lh - ta.scrollTop;   // 4px: textarea padding
  band.hidden = !ta.dataset.hl || top < 0 || top > ta.clientHeight - lh / 2;
  band.style.top = top + 'px';
  band.style.height = lh + 'px';
  ta.previousElementSibling.scrollTop = ta.scrollTop;
}
for (const ta of [document.getElementById('out'), document.getElementById('paste')])
  ta.addEventListener('scroll', () => placeBand(ta));
// Selects line n of a textarea and scrolls it into the middle of the box.
function showLine(ta, n) {
  const lines = ta.value.split('\n');
  const start = lines.slice(0, n - 1).reduce((sum, l) => sum + l.length + 1, 0);
  ta.focus({ preventScroll: true });
  ta.setSelectionRange(start, start + (lines[n - 1] || '').length);
  ta.scrollTop = Math.max(0, (n - 1) * parseFloat(getComputedStyle(ta).lineHeight) - ta.clientHeight / 2);
  ta.dataset.hl = n;
  placeBand(ta);
}
// A message: its line is selected in the text, and for the generated preseed the
// form field that writes it gets the focus (advanced mode first if it is hidden there).
function onMessage(e, ta) {
  const li = e.target.closest('[data-line],[data-field]');
  if (!li) return;
  const a = ta.id === 'out' && li.dataset.field && anchor(li.dataset.field);
  if (a) {
    if (a.closest('.adv') && document.body.classList.contains('basic')) setMode('advanced');
    a.scrollIntoView({ block: 'center' });
  }
  if (li.dataset.line) {
    if (!a) ta.scrollIntoView({ block: 'center' });
    showLine(ta, +li.dataset.line);
  }
  if (a) (a.matches('input,select,textarea,button') ? a : a.querySelector('input'))?.focus({ preventScroll: true });
}
document.getElementById('lint').addEventListener('click', e => onMessage(e, document.getElementById('out')));
document.getElementById('lintPaste').addEventListener('click', e => onMessage(e, document.getElementById('paste')));
const paste = document.getElementById('paste');
paste.addEventListener('input', () => {
  const inc = paste.value.match(/pkgsel\/include\s+string\s+(.+)/);
  if (inc) needPackages(inc[1].split(/[\s,]+/)); numberLines(paste); showLint(document.getElementById('lintPaste'), paste.value); });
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
// Hash button: hashes the password in the browser (SHA-512 crypt, WebCrypto, nothing is sent),
// moves it to the hashed field and clears the clear one.
let hashMsg = null;   // [key, arguments]: translated again on language change
const showHashMsg = () => { document.getElementById('hashmsg').textContent = hashMsg ? t(...hashMsg) : ''; };
document.addEventListener('langchange', showHashMsg);
document.querySelectorAll('[data-hash]').forEach(b => b.onclick = async () => {
  const plain = f.elements[b.dataset.hash + 'pw'];
  if (!plain.value) { plain.focus(); return; }
  try {
    f.elements[b.dataset.hash + 'hash'].value = await SHA512CRYPT.sha512crypt(plain.value);
    plain.value = '';
    hashMsg = null;
  } catch (e) {
    hashMsg = ['Hashing not possible here: {0}', e.message];
  }
  showHashMsg();
  render();
});
// Long lines wrapped on demand: the line numbers no longer match, so they are hidden.
document.getElementById('wrap').addEventListener('change', e => {
  document.getElementById('out').closest('.numbered').classList.toggle('wrapped', e.target.checked);
});
document.getElementById('copy').onclick = async () => {
  const msg = document.getElementById('copymsg');
  try { await navigator.clipboard.writeText(document.getElementById('out').value); msg.textContent = t('Copied'); }
  catch { msg.textContent = t('Copy failed'); }
  setTimeout(() => { msg.textContent = ''; }, 1500);
};
// First visit: locale and time zone of the visitor's browser, not a fixed French default.
function browserDefaults() {
  const tags = navigator.languages?.length ? navigator.languages : [navigator.language || 'en-US'];
  let loc;
  for (const tag of tags) {
    const [l, r] = tag.toLowerCase().split('-');
    loc = [r && `${l}_${r.toUpperCase()}.UTF-8`, l === 'en' ? 'en_US.UTF-8' : `${l}_${l.toUpperCase()}.UTF-8`]
      .find(c => c && S.locales.includes(c));
    if (loc) break;
  }
  f.elements.locale.value = loc || 'en_US.UTF-8';
  suggestFromLocale(f.elements.locale.value);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (S.zones.some(z => z[0] === tz)) f.elements.timezone.value = tz;
}
browserDefaults();
fillMirrors();
initial = new Map([...f.querySelectorAll('[name]')].map(e => [e, fieldState(e)]));
restoreForm();
setMode(store?.getItem('mode') || 'basic');
f.addEventListener('input', saveForm);
f.addEventListener('change', saveForm);
document.getElementById('reset').onclick = () => {
  if (!confirm(t('Clear the whole form and start again from the defaults?'))) return;
  store?.removeItem('form');
  location.reload();
};
document.getElementById('tocheck').onclick = () => { document.getElementById('checkexisting').open = true; };
