const f = document.getElementById('f');
const t = I18N.t;   // translation (i18n.js)
// Any text coming from the user goes through esc() before innerHTML.
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Shows the validator results in a container.
function showLint(el, text) {
  if (!text.trim()) { el.innerHTML = ''; return; }
  const res = lintPreseed(text, window.PRESEED_SCHEMA);
  const count = l => res.filter(r => r.level === l).length;
  const icon = { error: '❌', warn: '⚠', info: 'ℹ' };
  el.innerHTML = `<p><b>${count('error') ? '❌ ' + esc(t('{0} error(s)', count('error'))) : '✅ ' + esc(t('No errors'))}</b>, ` +
    esc(t('{0} warning(s), Debian {1} dictionary, {2} questions', count('warn'), PRESEED_SCHEMA.suite,
          Object.keys(PRESEED_SCHEMA.questions).length)) + '</p><ul>' +
    res.map(r => `<li>${icon[r.level]} ${r.line ? esc(t('line {0}: ', r.line)) : ''}${esc(r.msg)}</li>`).join('') + '</ul>';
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
    if (mounts.has(r.mount)) warn.push(t('Mount point {0} is used twice.', r.mount));
    mounts.add(r.mount);
    if (!(r.gb > 0)) { warn.push(t('Volume {0}: invalid size.', r.mount)); continue; }
    const mb = Math.round(r.gb * 1024);
    total += mb;
    const size = r.grow ? `${mb} 10000 -1` : `${mb} ${mb} ${mb}`;
    lvs.push(r.mount === 'swap'
      ? `${size} linux-swap $lvmok{ } lv_name{ swap } method{ swap } format{ } .`
      : `${size} ext4 $lvmok{ } lv_name{ ${lvName(r.mount)} } method{ format } format{ } use_filesystem{ } filesystem{ ext4 } mountpoint{ ${r.mount} }${mountOpts(v, r.mount)} .`);
  }
  if (!mounts.has('/')) warn.push(t('LVM volumes: one volume must be mounted on “/”.'));
  const grow = rows.some(r => r.grow && r.mount);
  document.getElementById('lvsum').textContent =
    t('Volumes: {0} GB + /boot 0.5 GB (+ EFI 0.5 GB with UEFI). ', (total / 1024).toFixed(1)) +
    (grow ? t('One volume takes the rest: no free space.')
          : v.diskmode === 'first' ? t('Disk of at least {0} GB, the rest stays free in {1}.', Math.ceil(total / 1024 + 1.5), vg)
          : t('Disks of at least {0} GB in total, the rest stays free in {1}.', Math.ceil(total / 1024 + 1.5), vg));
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
    ...lvs,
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
    if (!(n > 0 && n <= 100)) { warn.push(t('Invalid LVM percentage (1 to 100): using “max”.')); return 'max'; }
    return n === 100 ? 'max' : `${n}%`;
  }
  if (v.lvmmode === 'size') {
    const n = parseFloat(v.lvmgb.replace(',', '.'));
    if (!(n > 0)) { warn.push(t('Invalid LVM size: using “max”.')); return 'max'; }
    return `${Math.round(n * 1024)} MB`;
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

  section(t('Network'));
  d('netcfg/choose_interface', 'select', v.iface || 'auto');
  d('hw-detect/load_firmware', 'boolean', 'true');
  if (v.netmode === 'static') {
    for (const k of ['ip', 'netmask', 'gateway', 'dns'])
      if (!v[k]) warn.push(t('Static IP: the “{0}” field is empty.', k));
    d('netcfg/disable_autoconfig', 'boolean', 'true');
    d('netcfg/get_ipaddress', 'string', v.ip);
    d('netcfg/get_netmask', 'string', v.netmask);
    d('netcfg/get_gateway', 'string', v.gateway);
    d('netcfg/get_nameservers', 'string', v.dns);
    d('netcfg/confirm_static', 'boolean', 'true');
    warn.push(t('Static IP: in the QEMU test (user network), use 10.0.2.15 / 255.255.255.0, gateway 10.0.2.2, DNS 10.0.2.3.'));
  } else {
    // DHCP without a DNS option (isolated network, QEMU restrict=on): netcfg would ask for DNS (tested).
    // Empty = "none"; no effect when DHCP provides DNS, as the question is then not asked.
    d('netcfg/get_nameservers', 'string', '');
  }
  // get_* = suggested value; hostname = forced value even if DHCP provides one.
  d('netcfg/get_hostname', 'string', v.hostname);
  d('netcfg/get_domain', 'string', v.domain);
  d('netcfg/hostname', 'string', v.hostname);
  d('netcfg/wireless_wep', 'string', '');

  const dvd = v.source === 'dvd';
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
    if (!v.mirror) warn.push(t('Mirror: the host is empty.'));
    else if (!/(^|\.)debian\.org(:\d+)?$/.test(v.mirror) && !v.sechost) warn.push(t('Internal mirror without a security mirror: security updates will still come from security.debian.org (Internet). Fill in the security mirror.'));
  }

  section(t('Accounts'));
  const pw = (key, val) => {
    if (v.pwcrypted) {
      const ht = SHA512CRYPT.hashType(val);
      if (ht.level === 'bad') warn.push(t('“{0}” does not look like a crypt(3) hash.', key));
      else if (ht.level === 'weak') warn.push(t('“{0}” is an MD5 hash ($1$): obsolete and crackable. Prefer yescrypt (mkpasswd -m yescrypt) or SHA-512.', key));
      d(`passwd/${key}-crypted`, 'password', val);
    } else {
      d(`passwd/${key}`, 'password', val);
      d(`passwd/${key}-again`, 'password', val);
    }
  };
  if (v.rootlogin) {
    d('passwd/root-login', 'boolean', 'true');
    if (!v.rootpw) warn.push(t('Empty root password: the installer will stop to ask for it.'));
    pw('root-password', v.rootpw);
  } else {
    d('passwd/root-login', 'boolean', 'false');
  }
  if (!v.username) warn.push(t('Empty username.'));
  if (!v.userpw) warn.push(t('Empty user password: the installer will stop to ask for it.'));
  else if (!v.pwcrypted) warn.push(t('Plain-text passwords in the file: prefer a hash if the preseed is served over HTTP.'));
  d('passwd/user-fullname', 'string', v.fullname);
  d('passwd/username', 'string', v.username);
  pw('user-password', v.userpw);
  if (v.uid) {
    if (!/^\d+$/.test(v.uid)) warn.push(t('Invalid UID: a number is expected.'));
    d('passwd/user-uid', 'string', v.uid);
  }
  d('passwd/user-default-groups', 'string', 'audio cdrom video sudo');

  section(t('Clock'));
  d('clock-setup/utc', 'boolean', 'true');
  d('time/zone', 'string', v.timezone);
  // Air-gapped without an internal NTP server: no sync (avoids a wait at boot).
  d('clock-setup/ntp', 'boolean', String(!dvd || !!v.ntp));
  if (v.ntp) d('clock-setup/ntp-server', 'string', v.ntp);

  section(t('Partitioning'));
  let early = '';
  const disks = v.diskmode === 'list' ? v.disk.split(/[\s,]+/).filter(Boolean) : [];
  const multi = v.diskmode === 'all' || disks.length > 1;
  if (v.diskmode === 'list') {
    if (!disks.length) warn.push(t('No disk given: the installer will ask which one to use.'));
    for (const dk of disks) if (!/^\/dev\/\S+$/.test(dk)) warn.push(t('“{0}” does not look like a disk (/dev/sda, /dev/nvme0n1…).', dk));
    if (new Set(disks).size !== disks.length) warn.push(t('A disk is listed twice.'));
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
    if (!v.cryptpw) warn.push(t('Empty LUKS passphrase: the installer will stop to ask for it.'));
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
  d('apt-setup/services-select', 'multiselect', 'security, updates');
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
  if (v.packages) d('pkgsel/include', 'string', v.packages);
  d('pkgsel/upgrade', 'select', dvd ? 'none' : v.upgrade);
  if (dvd && v.packages) warn.push(t('Air-gapped: extra packages must be on the DVD, otherwise the install fails.'));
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
    if (/'/.test(v.sshkey)) warn.push(t('The SSH key contains an apostrophe: it will break the late_command.'));
    late.push(`mkdir -p ${home}/.ssh`,
              `echo '${v.sshkey}' > ${home}/.ssh/authorized_keys`,
              `in-target chown -R ${v.username}:${v.username} /home/${v.username}/.ssh`,
              `chmod 700 ${home}/.ssh`,
              `chmod 600 ${home}/.ssh/authorized_keys`);
  }
  if (v.nopasswd) {
    late.push(`echo '${v.username} ALL=(ALL) NOPASSWD:ALL' > /target/etc/sudoers.d/90-${v.username}`,
              `chmod 440 /target/etc/sudoers.d/90-${v.username}`);
    if (!v.packages.split(/\s+/).includes('sudo') && v.rootlogin) warn.push(t('NOPASSWD with root enabled: add “sudo” to the packages.'));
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

function render() {
  const v = values();
  document.getElementById('static').classList.toggle('hidden', v.netmode !== 'static');
  document.getElementById('mirrorbox').classList.toggle('hidden', v.source === 'dvd');
  document.getElementById('dvdnote').classList.toggle('hidden', v.source !== 'dvd');
  document.getElementById('rootpwl').classList.toggle('hidden', !v.rootlogin);
  for (const k of ['rootpw', 'userpw']) {   // hash type shown next to the field
    const ht = SHA512CRYPT.hashType(v[k] || '');
    document.getElementById(k + 'type').textContent = !v.pwcrypted || !v[k] ? ''
      : ht.level === 'bad' ? t('⚠ this is not a valid crypt(3) hash') : ht.level === 'weak' ? t('⚠ MD5: obsolete and crackable, use yescrypt or SHA-512') : t('Detected type: {0}', ht.name);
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
  // With a static IP, the network must be configured BEFORE downloading the preseed:
  // so these answers are repeated on the kernel line (like packer-home's boot_command).
  const net = v.netmode === 'static'
    ? [`netcfg/disable_autoconfig=true`, `netcfg/choose_interface=${v.iface || 'auto'}`, `netcfg/get_ipaddress=${v.ip}`,
       `netcfg/get_netmask=${v.netmask}`, `netcfg/get_gateway=${v.gateway}`,
       `netcfg/get_nameservers=${v.dns.split(/\s+/)[0] || ''}`, `netcfg/confirm_static=true`]
    : [];
  document.getElementById('bootline').textContent =
    [`auto=true priority=critical url=http://${t('YOUR_PC_IP')}:8000/preseed.cfg`, ...net].join(' ');
  document.getElementById('packer').textContent =
`boot_command = [
  "<esc><enter>",
  "auto preseed/url=http://{{ .HTTPIP }}:{{ .HTTPPort }}/preseed.cfg <wait>",
${net.map(n => `  "${n} ",`).join('\n')}${net.length ? '\n' : ''}  "<enter>"
]
http_content = {
  "/preseed.cfg" = file("preseed.cfg")
}` + (v.finish === 'poweroff' ? '\n' + t('# ⚠ “Power off” is ticked: Packer waits for a reboot to connect over SSH.') : '');
  document.getElementById('testcmd').textContent =
    `curl -fsSLO ${location.origin}/test-preseed.sh && chmod +x test-preseed.sh   ${t('# read it before running it')}\n` +
    (v.source === 'dvd' ? `ISO=debian-13-amd64-DVD-1.iso AIRGAP=1 ./test-preseed.sh ~/Downloads/preseed.cfg 40G`
                        : `./test-preseed.sh ~/Downloads/preseed.cfg 20G`) +
    (v.diskmode !== 'first' ? '\n' + t('# several disks:') + ` DISKS=3 ./test-preseed.sh ~/Downloads/preseed.cfg 20G` : '');
}

f.addEventListener('input', render);
// Language: translates the page and regenerates the preseed and the messages.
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
// Local SHA-512 ($6$) hashing: replaces plain-text passwords with their hash.
let hashMsg = null;   // [key, arguments]: translated again on language change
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
    hashMsg = [n ? 'Passwords replaced by their SHA-512 hash: the plain text is no longer in the page.' : 'Nothing to hash: fields are empty or already hashed.'];
  } catch (e) {
    hashMsg = ['Hashing not possible here: {0}', e.message];
  }
  showHashMsg();
  render();
};
document.getElementById('copy').onclick = () => navigator.clipboard.writeText(document.getElementById('out').value);
render();
