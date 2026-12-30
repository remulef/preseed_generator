// Debian preseed validator, 100% in the browser (no server-side execution).
// Three layers, from the most reliable to the most indicative:
//   1. syntax     : "owner question type value" form, debconf types, booleans
//   2. dictionary : questions extracted from the official udebs (schema.js); an unknown
//                   question is only a warning, the schema does not know everything
//   3. unattended install: answers without which the installer stops to ask
//                   (hand-written rules based on its behaviour)
// Each result: { line, level: 'error' | 'warn' | 'info', msg }.

(function () {
  // Translation: I18N (i18n.js) in the page or on the command line; otherwise the English text.
  const t = (s, ...a) => (typeof window !== 'undefined' && window.I18N)
    ? window.I18N.t(s, ...a) : s.replace(/\{(\d+)\}/g, (m, i) => a[i]);
  const TYPES = ['string', 'boolean', 'select', 'multiselect', 'password', 'note', 'text', 'error', 'title'];

  const ANSWER_RE = /^\s*\S+\s+\S+\/\S+\s+(string|boolean|select|multiselect|password|note)\b/;
  // Joins lines continued by "\", keeping the number of the first one.
  function parse(text) {
    const entries = [];
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const start = i + 1;
      let l = lines[i];
      while (/\\\s*$/.test(l) && i + 1 < lines.length) {
        // A "\" before a line that is itself an answer swallows that answer (forgotten "\").
        if (ANSWER_RE.test(lines[i + 1])) entries.push({ line: i + 1, swallowed: i + 2 });
        l = l.replace(/\\\s*$/, ' ') + lines[++i];
      }
      const ln = l.trim();
      if (!ln || ln.startsWith('#')) continue;
      const m = ln.match(/^(\S+)\s+(\S+)(?:\s+(\S+))?(?:\s+([\s\S]*))?$/);
      entries.push(m ? { line: start, owner: m[1], q: m[2], type: m[3], value: (m[4] || '').trim(), raw: ln }
                     : { line: start, bad: true, raw: ln });
    }
    return entries;
  }

  // Keywords understood by partman-auto (partman-auto-recipe.txt + partman-auto-lvm/raid/crypto).
  // The installer silently ignores an unknown keyword (e.g. "lvname" instead of "lv_name").
  const RECIPE_KEYS = new Set(['$primary', '$logical', '$bootable', '$lvmok', '$lvmignore', '$defaultignore',
    '$iflabel', '$reusemethod', '$default_filesystem', '$bios_boot', '$gptonly', '$primary_only',
    'method', 'format', 'use_filesystem', 'filesystem', 'mountpoint', 'label', 'lv_name', 'vg_name',
    'in_vg', 'device', 'keep_format', 'raidtype', 'raidid', 'options']);
  const RECIPE_FS = new Set(['ext2', 'ext3', 'ext4', 'xfs', 'btrfs', 'jfs', 'linux-swap', 'free', 'lvm',
    'fat16', 'fat32', 'vfat', 'ntfs', 'raid', 'crypto']);

  // Checks a partman-auto/expert_recipe recipe and estimates its minimum size.
  function checkRecipe(e, out, seenRef) {
    const body = e.value.replace(/^\S+\s*::\s*/, '');
    if (body === e.value) out.push({ line: e.line, level: 'error', msg: t('Recipe: the “name ::” header is missing.') });
    if (!/\.\s*$/.test(body)) out.push({ line: e.line, level: 'error', msg: t('Recipe: the last partition must end with “.”.') });
    const parts = body.split(/\s\.(?=\s|$)/).map(s => s.trim()).filter(Boolean);
    const mounts = new Set(), vgs = new Set(), inVgs = new Set();
    const unknown = new Map(); // unknown keyword -> partition numbers
    // choose_recipe (partman-auto/lib/recipes.sh) adds up the min of ALL entries, except those
    // marked $<type>ignore{ } (type "lvm" for lvm/crypto, "default" otherwise) and the
    // $iflabel{ } of another partition table type. If the sum exceeds the disk, the recipe is
    // dropped WITHOUT a question and the installer uses "atomic" instead.
    const method = (seenRef.get('partman-auto/method') || {}).value || 'regular';
    const ignoreTag = method === 'lvm' || method === 'crypto' ? '$lvmignore{' : '$defaultignore{';
    let needMb = 0, efiMb = 0, pvMb = 0, lvMb = 0;
    parts.forEach((p, n) => {
      const m = p.match(/^(\d+)\s+(\d+)\s+(-?\d+%?|\d+%)\s+(\S+)/);
      if (!m) {
        out.push({ line: e.line, level: 'error', msg: t('Recipe, partition {0}: expected “min priority max filesystem”, found “{1}…”.', n + 1, p.slice(0, 40)) });
        return;
      }
      const [, min, , max, fs] = m;
      if (!RECIPE_FS.has(fs))
        out.push({ line: e.line, level: 'warn', msg: t('Recipe, partition {0}: unknown filesystem “{1}”', n + 1, fs) +
          (fs === 'swap' ? t(' (partman expects “linux-swap”).') : '.') });
      if (!max.endsWith('%') && max !== '-1' && +max < +min)
        out.push({ line: e.line, level: 'error', msg: t('Recipe, partition {0}: max size ({1}) is below min ({2}).', n + 1, max, min) });
      if (/\$lvmok\{/.test(p)) lvMb += +min; // like partman: "grep lvmok"
      else if (/method\{\s*(lvm|crypto)\s*\}/.test(p)) pvMb += +min;
      if (!p.includes(ignoreTag)) {
        if (/\$iflabel\{/.test(p)) efiMb += +min; // only exists on a GPT table (UEFI)
        else needMb += +min;
      }
      for (const [, k, v] of p.matchAll(/(\$?[\w/-]+)\{\s*([^}]*?)\s*\}/g)) {
        const base = k.split('/')[0];
        if (!RECIPE_KEYS.has(base)) unknown.set(k, [...(unknown.get(k) || []), n + 1]);
        if (k === 'mountpoint') {
          if (mounts.has(v)) out.push({ line: e.line, level: 'error', msg: t('Recipe: mount point {0} is defined twice.', v) });
          mounts.add(v);
        }
        if (k === 'vg_name') vgs.add(v);
        if (k === 'in_vg') inVgs.add(v);
      }
    });
    const HINTS = { lvname: 'lv_name', vgname: 'vg_name', invg: 'in_vg', mount: 'mountpoint', fs: 'filesystem' };
    for (const [k, nums] of unknown)
      out.push({ line: e.line, level: 'warn', msg: t('Recipe: unknown keyword “{0}{ }”, ignored by the installer (partitions {1})', k, nums.join(', ')) +
        (HINTS[k] ? t(', did you mean “{0}{ }”?', HINTS[k]) : '.') });
    if (!mounts.has('/')) out.push({ line: e.line, level: 'error', msg: t('Recipe: no partition is mounted on “/”.') });
    // perform_recipe_by_lvm: with guided_size "max" (the default), the last LVM volume
    // gets every free extent, whatever its max size.
    const lvParts = parts.filter(p => /\$lvmok\{/.test(p));
    const gs = (seenRef.get('partman-auto-lvm/guided_size') || {}).value || 'max';
    if (lvParts.length && gs === 'max') {
      const last = lvParts[lvParts.length - 1];
      const m = last.match(/^(\d+)\s+\d+\s+(-?\d+)/);
      const name = (last.match(/(?:mountpoint|lv_name)\{\s*([^}\s]+)/) || [])[1] || '?';
      if (m && m[2] !== '-1')
        out.push({ line: e.line, level: 'warn', msg: t('Recipe: with partman-auto-lvm/guided_size “max” (or missing), the last volume ({0}) will take ALL the space left in the group, despite its max of {1} MB. To keep free space, set guided_size to the sum of the volumes (~{2} GB).', name, m[2], Math.round(lvMb / 1000)) });
    }
    for (const vg of inVgs)
      if (!vgs.has(vg)) out.push({ line: e.line, level: 'error', msg: t('Recipe: volume group “{0}” is used but never created (vg_name).', vg) });
    if ((method === 'lvm' || method === 'crypto') && pvMb && lvMb)
      out.push({ line: e.line, level: 'warn', msg: t('Recipe: the explicit LVM partition ({0} MB) is counted ON TOP of the volumes ({1} MB) to decide whether the recipe fits the disk; if too big, the recipe is silently dropped and the installer uses “atomic”. Remove this entry: partman creates the LVM partition itself, sized to the volumes.', pvMb, lvMb) });
    // A warning, not a note: on a smaller disk the layout asked for is silently replaced.
    out.push({ line: e.line, level: 'warn', msg: t('Recipe: {0} partitions. The installer will drop it (and silently use “atomic”) if the disk is smaller than {1} GB', parts.length, Math.ceil(needMb / 1000)) +
      (efiMb && Math.ceil((needMb + efiMb) / 1000) > Math.ceil(needMb / 1000) ? t(', {0} GB with UEFI', Math.ceil((needMb + efiMb) / 1000)) : '') + t(' (decimal GB; total of all disks for multi-disk LVM).') });
  }

  // Levenshtein distance, stopping early: only 0/1/2+ matter here.
  function editDist(a, b) {
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++)
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (Math.min(...cur) > 1) return 2;
      prev = cur;
    }
    return prev[b.length];
  }

  function lint(text, schema) {
    const out = [];
    const Q = (schema && schema.questions) || {};
    const entries = parse(text);
    const seen = new Map();
    const val = q => { const e = seen.get(q); return e ? e.value : undefined; };

    // --- 1 & 2: each line ---
    for (const e of entries) {
      if (e.swallowed) {
        out.push({ line: e.line, level: 'error', msg: t('Line {0} ends with “\\”: line {1}, a new answer, is read as the rest of this one and is lost. Remove the “\\”.', e.line, e.swallowed) });
        continue;
      }
      if (e.bad || !e.type) {
        out.push({ line: e.line, level: 'error', msg: t('Malformed line: “{0}”.', e.raw.slice(0, 60)) });
        continue;
      }
      // A question is always "owner/name": anything else is not a preseed line (stray text).
      if (!e.q.includes('/')) {
        out.push({ line: e.line, level: 'error', msg: t('Line not recognised: “{0}”. A line reads “owner question type value”, e.g. d-i netcfg/get_hostname string debian.', e.raw.slice(0, 60)) });
        continue;
      }
      // Recorded even if the type is wrong: the question is there, just badly written.
      if (seen.has(e.q)) out.push({ line: e.line, level: 'warn', msg: t('{0} already set on line {1}: only the last value counts.', e.q, seen.get(e.q).line) });
      seen.set(e.q, e);
      if (!TYPES.includes(e.type)) {
        out.push({ line: e.line, level: 'error', msg: t('Unknown type “{0}” for {1} (expected: {2}…).', e.type, e.q, TYPES.slice(0, 5).join(', ')) });
        continue;
      }

      const def = Q[e.q];
      if (!def) {
        if (schema) out.push({ line: e.line, level: 'warn', msg: t('{0} does not exist in the {1} installer: a typo, or a question from a package installed later?', e.q, schema.suite) });
      } else {
        if (def.t !== e.type && !(def.t === 'select' && e.type === 'string'))
          out.push({ line: e.line, level: 'warn', msg: t('{0} is of type “{1}” in the installer, not “{2}”.', e.q, def.t, e.type) });
        if (def.c && (def.t === 'select' || def.t === 'multiselect') && e.value) {
          const vals = def.t === 'multiselect' ? e.value.split(/\s*,\s*/) : [e.value];
          // Warning only: some components accept values outside the list
          // (e.g. xkb-keymap "fr" while the list offers "fr(latin9)").
          for (const v of vals)
            if (!def.c.includes(v)) {
              const near = def.c.filter(c => c.startsWith(v) || c.split('(')[0] === v);
              // Base layout of a listed variant ("fr" for "fr(latin9)"):
              // xkb-keymap accepts it, checked by a real install (tests/t*.cfg).
              const base = e.q === 'keyboard-configuration/xkb-keymap' && def.c.some(c => c.split('(')[0] === v);
              out.push({ line: e.line, level: base ? 'info' : 'warn', msg: t('{0}: “{1}” is not in the official list', e.q, v) +
                (near.length ? t(' (close: {0}).', near.slice(0, 4).join(', ')) : ` (${def.c.slice(0, 8).join(', ')}${def.c.length > 8 ? '…' : ''}).`) +
                (base ? t(' Accepted by the installer (tested).') : t(' Often accepted, but not guaranteed.')) });
            }
        }
      }
      if (e.type === 'password' && !e.value)
        out.push({ line: e.line, level: 'error', q: e.q, msg: t('{0} is empty: the installer will stop to ask for it.', e.q) });
      if (e.type === 'boolean' && !['true', 'false'].includes(e.value))
        out.push({ line: e.line, level: 'error', msg: t('{0}: a boolean is “true” or “false”, not “{1}”.', e.q, e.value) });
    }

    // --- values with a known format ---
    const at = q => (seen.get(q) || {}).line;
    // Full format (salt and hash lengths) when sha512crypt.js is loaded: a truncated hash
    // ($6$abc) locks the account.
    const cryptOk = h => typeof SHA512CRYPT !== 'undefined' ? SHA512CRYPT.hashType(h).level !== 'bad'
      : /^\$(1|5|6|y|gy|7|2[aby])\$\S+$/.test(h);
    for (const q of ['passwd/root-password-crypted', 'passwd/user-password-crypted'])
      if (val(q) !== undefined && !cryptOk(val(q)))
        out.push({ line: at(q), level: 'error', msg: t('{0}: the value must be a crypt(3) hash ($6$…, $y$…).', q) });
      else if (/^\$1\$/.test(val(q) || '')) out.push({ line: at(q), level: 'warn', msg: t('{0}: MD5 hash ($1$), obsolete and crackable. Prefer yescrypt ($y$) or SHA-512 ($6$).', q) });
    // A plain password stays readable by anyone who gets the file (HTTP server, ISO, Packer).
    for (const q of ['passwd/root-password', 'passwd/user-password'])
      if (val(q))
        out.push({ line: at(q), level: 'warn', q, clear: true, msg: t('{0}: password in clear text, readable by anyone who gets the file. Use {1} with a hash (mkpasswd -m yescrypt).', q, q.replace('password', 'password-crypted')) });
    // partman-auto/disk: device paths.
    for (const dk of (val('partman-auto/disk') || '').split(/\s+/).filter(Boolean))
      if (!dk.startsWith('/dev/'))
        out.push({ line: at('partman-auto/disk'), level: 'error', msg: t('partman-auto/disk: “{0}” is not a device: use /dev/{0}.', dk) });
    for (const [a, b] of [['passwd/root-password', 'passwd/root-password-again'], ['passwd/user-password', 'passwd/user-password-again'],
                          ['partman-crypto/passphrase', 'partman-crypto/passphrase-again']])
      if (val(a) !== undefined && val(b) !== undefined && val(a) !== val(b))
        out.push({ line: at(a), level: 'error', msg: t('{0} and {1} differ.', a, b) });
    // Values the installer needs and cannot guess: empty means it stops to ask.
    const staticIp = val('netcfg/disable_autoconfig') === 'true'
      ? ['netcfg/get_ipaddress', 'netcfg/get_netmask', 'netcfg/get_gateway'] : [];
    for (const q of ['mirror/http/hostname', 'mirror/http/directory', 'passwd/username', 'time/zone',
                     'debian-installer/locale', 'keyboard-configuration/xkb-keymap', 'partman-auto/method', ...staticIp])
      if (val(q) === '') out.push({ line: at(q), level: 'error', q, msg: t('{0} is empty: the installer will stop to ask for it.', q) });
    // Free-text questions (type string) with a closed set of values, read in the udeb code.
    const KNOWN = { 'partman-auto/method': ['regular', 'lvm', 'crypto'] };
    for (const [q, ok] of Object.entries(KNOWN))
      if (val(q) && !ok.includes(val(q)))
        out.push({ line: at(q), level: 'error', msg: t('{0}: “{1}” is not a valid value (expected: {2}).', q, val(q), ok.join(', ')) });
    // partman-auto/choose_recipe: a built-in recipe, a recipe of expert_recipe, or a file.
    const rcpName = ((val('partman-auto/expert_recipe') || '').match(/^\s*(\S+)\s*::/) || [])[1];
    const cr = val('partman-auto/choose_recipe');
    if (cr && !['atomic', 'home', 'multi', rcpName].includes(cr) && !cr.startsWith('/'))
      out.push({ line: at('partman-auto/choose_recipe'), level: 'error', msg: t('partman-auto/choose_recipe: “{0}” is not a recipe (atomic, home, multi{1}).', cr, rcpName ? ', ' + rcpName : '') });
    // A suite other than the one this dictionary describes: wrong release.
    for (const q of ['mirror/suite', 'mirror/codename'])
      if (val(q) && schema && ![schema.suite, 'stable'].includes(val(q)))
        out.push({ line: at(q), level: 'warn', msg: t('{0}: “{1}” while this validator targets {2}: the installer would set up another release.', q, val(q), schema.suite) });
    // tasksel/first: task names of tasksel-data.
    if (val('tasksel/first') && schema && schema.tasks)
      for (const task of val('tasksel/first').split(/\s*,\s*/).filter(Boolean))
        if (/\s/.test(task) && task.split(/\s+/).every(x => schema.tasks.includes(x)))
          out.push({ line: at('tasksel/first'), level: 'error', msg: t('tasksel/first: separate the tasks with commas (“{0}”).', task.split(/\s+/).join(', ')) });
        else if (!schema.tasks.includes(task)) {
          const near = [task + '-desktop', ...schema.tasks.filter(x => x.startsWith(task + '-')), ...schema.tasks.filter(x => x.includes(task))]
            .filter((x, i, all) => schema.tasks.includes(x) && all.indexOf(x) === i).slice(0, 3);
          out.push({ line: at('tasksel/first'), level: 'error', msg: t('tasksel/first: unknown task “{0}”', task) + (near.length ? t(' (close: {0}).', near.join(', ')) : '.') });
        }
    // grub-installer/bootdev: "default" or device paths.
    for (const d of (val('grub-installer/bootdev') || '').split(/\s+/).filter(Boolean))
      if (d !== 'default' && !d.startsWith('/dev/') && !d.startsWith('('))
        out.push({ line: at('grub-installer/bootdev'), level: 'error', msg: t('grub-installer/bootdev: “{0}” is not a device: use /dev/{0} (or “default”).', d) });
    // late_command runs in the installer: a system command without in-target acts on the
    // installer itself, not on the installed system in /target.
    const TARGET_CMDS = /^(systemctl|apt|apt-get|dpkg|useradd|usermod|adduser|passwd|chpasswd|update-grub|update-initramfs|update-alternatives|locale-gen|timedatectl|hostnamectl|chsh|pip3?)$/;
    for (const cmd of (val('preseed/late_command') || '').split(/;|&&|\|\|/)) {
      const w = cmd.trim().split(/\s+/);
      if (TARGET_CMDS.test(w[0]) && !/\/target\b/.test(cmd))
        out.push({ line: at('preseed/late_command'), level: 'warn', msg: t('preseed/late_command: “{0}” runs in the installer, not on the installed system. Write “in-target {0}”.', cmd.trim().slice(0, 50)) });
    }
    // Network values the installer checks itself (and asks again when they are wrong).
    const ip4 = s => /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(s);
    const n4 = s => s.split('.').reduce((a, b) => a * 256 + +b, 0);
    for (const q of ['netcfg/get_ipaddress', 'netcfg/get_gateway', 'netcfg/get_netmask'])
      if (val(q) && !ip4(val(q)))
        out.push({ line: at(q), level: 'error', msg: t('{0}: “{1}” is not an IPv4 address.', q, val(q)) });
    const mask = val('netcfg/get_netmask');
    if (mask && ip4(mask) && !/^1*0*$/.test(n4(mask).toString(2).padStart(32, '0')))
      out.push({ line: at('netcfg/get_netmask'), level: 'error', msg: t('netcfg/get_netmask: “{0}” is not a netmask (e.g. 255.255.255.0).', mask) });
    const ipv = val('netcfg/get_ipaddress'), gw = val('netcfg/get_gateway');
    if ([ipv, gw, mask].every(x => x && ip4(x)) && /^1*0*$/.test(n4(mask).toString(2).padStart(32, '0'))
        && Math.floor(n4(ipv) / (2 ** 32 - n4(mask))) !== Math.floor(n4(gw) / (2 ** 32 - n4(mask))))
      out.push({ line: at('netcfg/get_gateway'), level: 'warn', msg: t('netcfg/get_gateway: {0} is outside the network of {1}/{2}: the installer will warn that it is unreachable.', gw, ipv, mask) });
    const ns = val('netcfg/get_nameservers');
    if (ns && /,/.test(ns))
      out.push({ line: at('netcfg/get_nameservers'), level: 'error', msg: t('netcfg/get_nameservers: separate the servers with spaces, not commas.') });
    else for (const n of (ns || '').split(/\s+/).filter(Boolean))
      if (!ip4(n) && !/^[0-9a-fA-F:]+$/.test(n))
        out.push({ line: at('netcfg/get_nameservers'), level: 'error', msg: t('{0}: “{1}” is not an IPv4 address.', 'netcfg/get_nameservers', n) });
    // Hostname: one DNS label (netcfg refuses "_" and asks again); domain: labels.
    const label = /^[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;
    // Both questions usually hold the same name: one message for one mistake.
    for (const q of ['netcfg/hostname', 'netcfg/get_hostname'])
      if (val(q) && !label.test(val(q)) && !(q === 'netcfg/get_hostname' && val('netcfg/hostname') === val(q)))
        out.push({ line: at(q), level: 'error', msg: t('{0}: “{1}” is not a valid hostname: letters, digits and “-” only, no “_” or “.”.', q, val(q)) });
    if (val('netcfg/get_domain') && !val('netcfg/get_domain').split('.').every(x => label.test(x)))
      out.push({ line: at('netcfg/get_domain'), level: 'error', msg: t('netcfg/get_domain: “{0}” is not a valid domain name.', val('netcfg/get_domain')) });
    // Username: the user-setup rule (lower case, no space) and its reserved names.
    const un = val('passwd/username');
    if (un && !/^[a-z][-a-z0-9_]*$/.test(un))
      out.push({ line: at('passwd/username'), level: 'error', msg: t('passwd/username: “{0}” is refused by the installer: lower-case letters, digits, “-” and “_”, starting with a letter.', un) });
    else if (un && /^(root|daemon|bin|sys|sync|games|man|lp|mail|news|uucp|proxy|www-data|backup|list|irc|nobody|admin|sshd|messagebus)$/.test(un))
      out.push({ line: at('passwd/username'), level: 'error', msg: t('passwd/username: “{0}” is a system account name: the installer asks for another one.', un) });
    // pkgsel/include: names (commas allowed, pkgsel turns them into spaces), checked against the
    // archive when the page or the command line has loaded the package list (packages.js).
    for (const p of (val('pkgsel/include') || '').split(/[\s,]+/).filter(Boolean)) {
      if (!/^[a-z0-9][a-z0-9+.-]+$/.test(p))
        out.push({ line: at('pkgsel/include'), level: 'error', msg: t('pkgsel/include: “{0}” is not a package name.', p) });
      else if (schema && schema.packages && !schema.packages.has(p) && !(schema.packagesSkip && schema.packagesSkip.test(p))) {
        const near = [...schema.packages].filter(x => x.length > 2 && Math.abs(x.length - p.length) <= 1 && editDist(x, p) <= 1).slice(0, 3);
        out.push({ line: at('pkgsel/include'), level: 'warn', msg: t('pkgsel/include: “{0}” is not in Debian {1}', p, schema.suite) +
          (near.length ? t(' (close: {0}).', near.join(', ')) : t(': fine only if your own repository provides it.')) });
      }
    }
    // security_host: the installer appends /debian-security itself.
    const sh = val('apt-setup/security_host');
    if (sh && /\/debian-security\/?$/.test(sh))
      out.push({ line: at('apt-setup/security_host'), level: 'error', msg: t('apt-setup/security_host: the installer appends “/debian-security” itself, so this gives …/debian-security/debian-security. Write {0}.', sh.replace(/\/debian-security\/?$/, '')) });
    // Interface names: trixie uses predictable names (enp1s0…); eth0 only with net.ifnames=0.
    const ifc = val('netcfg/choose_interface');
    if (ifc && /^eth\d+$/.test(ifc))
      out.push({ line: at('netcfg/choose_interface'), level: 'warn', msg: t('netcfg/choose_interface: “{0}” rarely exists on Debian 13 (names like enp1s0, unless net.ifnames=0 is on the kernel line). “auto” takes the first interface with a link.', ifc) });
    // Proxy: apt and wget want a URL with its scheme.
    const px = val('mirror/http/proxy');
    if (px && !/^https?:\/\/\S+$/.test(px))
      out.push({ line: at('mirror/http/proxy'), level: 'error', msg: t('mirror/http/proxy: “{0}” needs its scheme: http://{0}/', px.replace(/\/$/, '')) });
    // Empty hostname: the DHCP name wins anyway; without one the installer stops to ask.
    if (val('netcfg/get_hostname') === '' && !val('netcfg/hostname'))
      out.push({ line: at('netcfg/get_hostname'), level: 'warn', msg: t('netcfg/get_hostname: empty, so the name given by DHCP is used; without one, the installer stops to ask.') });
    // Mirror: a host, optionally with a port; no scheme, no path (that goes in directory).
    const mhost = val('mirror/http/hostname');
    if (mhost && !/^([A-Za-z0-9.-]+|\[[0-9a-fA-F:]+\])(:\d+)?$/.test(mhost))
      out.push({ line: at('mirror/http/hostname'), level: 'error', msg: t('mirror/http/hostname: “{0}”: give only the host (and :port), without http:// or a path (the path goes in mirror/http/directory).', mhost) });
    const tz = val('time/zone');
    // DateTimeFormat also accepts the old aliases (US/Eastern), unlike supportedValuesOf.
    const tzOk = z => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return true; } catch { return false; } };
    if (tz && !tzOk(tz))
      out.push({ line: at('time/zone'), level: 'warn', msg: t('Unknown time zone “{0}” (e.g. Europe/Paris).', tz) });
    const loc = val('debian-installer/locale');
    if (loc && !/^[a-z]{2,3}_[A-Z]{2}(\.UTF-8)?(@\w+)?$/.test(loc))
      out.push({ line: at('debian-installer/locale'), level: 'error', msg: t('Invalid locale “{0}” (e.g. en_US.UTF-8).', loc) });
    // localechooser checks a full locale against its /etc/SUPPORTED-short and silently drops it
    // otherwise (it then keeps only the language and country). "fr_FR" alone is fine.
    else if (loc && schema && schema.locales && /\./.test(loc) && !schema.locales.includes(loc))
      out.push({ line: at('debian-installer/locale'), level: 'warn', msg: t('Locale “{0}” is not in the installer\'s supported list: it is ignored and the default locale of the language and country is used.', loc) });
    if (seen.has('partman-auto/expert_recipe')) checkRecipe(seen.get('partman-auto/expert_recipe'), out, seen);
    // partman-ext3 (fstab.d/ext3) removes noexec on /tmp for ext3/ext4, whatever the recipe says.
    const rcp = val('partman-auto/expert_recipe') || '';
    const tmpPart = rcp.split(/\s\.(?=\s|$)/).find(p => /mountpoint\{\s*\/tmp\s*\}/.test(p));
    if (tmpPart && /^\s*\S+\s+\S+\s+\S+\s+ext[34]\b/.test(tmpPart.replace(/^[^:]*::/, '')) && /options\/noexec\{/.test(tmpPart)
        && !/\/tmp[\s\S]*noexec|noexec[\s\S]*\/tmp/.test(val('preseed/late_command') || ''))
      out.push({ line: at('partman-auto/expert_recipe'), level: 'warn', msg: t('Recipe: the installer strips “noexec” from /tmp on ext3/ext4 (partman-ext3, tested). Add it back to /target/etc/fstab via preseed/late_command.') });
    const gs = val('partman-auto-lvm/guided_size');
    if (gs !== undefined) {
      const line = at('partman-auto-lvm/guided_size');
      const m = gs.match(/^(?:max|(\d+)\s*%|(\d+(?:\.\d+)?)\s*([kKMGT]B?|[kKMGT]iB)?)$/);
      if (!m)
        out.push({ line, level: 'error', msg: t('Invalid partman-auto-lvm/guided_size “{0}”: expected max, a percentage (50%) or a size (20 GB, 20000 MB).', gs) });
      else if (m[1] && (+m[1] < 1 || +m[1] > 100))
        out.push({ line, level: 'error', msg: t('partman-auto-lvm/guided_size: {0}% must be between 1 and 100.', m[1]) });
      else if (gs !== 'max')
        out.push({ line, level: 'info', msg: t('LVM volumes will use {0}: the rest of the disk stays free in the volume group.',
          /MB$/i.test(gs) && m[2] ? `${gs} (${(m[2] / 1000).toFixed(1)} GB)` : gs) });
      if (val('partman-auto/method') === 'regular')
        out.push({ line, level: 'warn', msg: t('partman-auto-lvm/guided_size is ignored without LVM (“regular” method).') });
    }
    // Several disks: rules taken from the partman-auto-lvm code (auto_lvm_prepare,
    // auto_lvm_create_vg_map).
    const diskList = (val('partman-auto/disk') || '').split(/\s+/).filter(Boolean);
    const early = val('partman/early_command') || '';
    const multi = diskList.length > 1 || (/partman-auto\/disk/.test(early) && /list-devices disk/.test(early) && !/head/.test(early));
    const lvmMethod = ['lvm', 'crypto'].includes(val('partman-auto/method'));
    if (multi) {
      const where = at('partman-auto/disk') || at('partman/early_command');
      if (!lvmMethod)
        out.push({ line: where, level: 'error', msg: t('Several disks with the “regular” method: only LVM (or crypto) spreads over several disks.') });
      const recipe = val('partman-auto/expert_recipe') || '';
      const vgNamed = recipe.match(/vg_name\{\s*([^}\s]+)\s*\}/);
      if (lvmMethod && vgNamed && !/device\{/.test(recipe))
        out.push({ line: at('partman-auto/expert_recipe'), level: 'warn', msg: t('Several disks and a recipe with vg_name{ {0} }: the extra disks will go to a SECOND group (partman-auto-lvm/new_vg_name), not to {1}. Remove vg_name{ } / in_vg{ } and name the group with partman-auto-lvm/new_vg_name.', vgNamed[1], vgNamed[1]) });
      if (lvmMethod)
        out.push({ line: where, level: 'info', msg: t('LVM across several disks: capacities add up, with no redundancy (one disk lost = group lost).') });
    }
    if (lvmMethod && !seen.has('partman-auto-lvm/new_vg_name') && !/vg_name\{/.test(val('partman-auto/expert_recipe') || ''))
      out.push({ line: 0, level: 'info', msg: t('LVM group with no set name: it will be called “<hostname>-vg” (partman-auto-lvm/new_vg_name).') });

    if (seen.has('netcfg/disable_dhcp'))
      out.push({ line: at('netcfg/disable_dhcp'), level: 'warn', msg: t('netcfg/disable_dhcp is the old key: use netcfg/disable_autoconfig.') });

    // --- 3: answers required for an install without questions ---
    // error: the installer stops even at priority=critical.
    // warn : asked only at a lower priority, otherwise the default value is used.
    const need = (level, cond, qs, why) => {
      if (!cond) return;
      const missing = qs.filter(q => !seen.has(q));
      if (missing.length) out.push({ line: 0, level, msg: t('Missing {0}: {1}', missing.join(', '), t(why)) });
    };
    const method = val('partman-auto/method');
    const static_ = val('netcfg/disable_autoconfig') === 'true';
    const makeUser = val('passwd/make-user') !== 'false';
    need('warn', true, ['debian-installer/locale'], 'the language will be asked (or English by default).');
    need('warn', true, ['keyboard-configuration/xkb-keymap'], 'the keyboard will be asked (or us by default).');
    need('warn', !seen.has('netcfg/hostname'), ['netcfg/get_hostname'], 'hostname asked, or “debian” by default.');
    // Even with dhcp_options "Do not configure" (only used when DHCP fails): a DHCP server answering
    // without a DNS option (isolated network, QEMU restrict=on) makes it ask (T5, tested).
    need('warn', !static_, ['netcfg/get_nameservers'], 'DNS servers will be asked if DHCP provides none (isolated network; empty = none).');
    need('warn', true, ['netcfg/get_domain'], 'domain asked if DHCP does not provide one.');
    need('error', static_, ['netcfg/get_ipaddress', 'netcfg/get_netmask', 'netcfg/get_gateway', 'netcfg/get_nameservers', 'netcfg/confirm_static'], 'the static IP will be asked.');
    // Install from the DVD/BD only, without a mirror: no mirror question.
    const noMirror = val('apt-setup/use_mirror') === 'false';
    need('warn', !noMirror, ['mirror/country'], 'the mirror country will be asked.');
    need('error', val('mirror/country') === 'manual', ['mirror/http/hostname', 'mirror/http/directory'], 'the mirror will be asked.');
    need('warn', val('mirror/country') === 'manual', ['mirror/http/proxy'], 'the proxy will be asked (leave the value empty if none).');
    const mh = val('mirror/http/hostname') || '';
    // Public mirror (*.debian.org or in the installer's list): security.debian.org is the normal source.
    const publicMirror = /(^|\.)debian\.org(:\d+)?$/.test(mh) || !!(schema && schema.mirrors && schema.mirrors.some(m => m[0] === mh));
    if (mh && !noMirror && !publicMirror && /security/.test(val('apt-setup/services-select') ?? 'security')
        && !seen.has('apt-setup/security_host'))
      out.push({ line: at('mirror/http/hostname'), level: 'warn', msg: t('Internal mirror ({0}) but no apt-setup/security_host: security updates will be fetched from security.debian.org (Internet). The installer appends “/debian-security” to security_host: use host[:port][/path].', mh) });
    // Without root-login, root is enabled: only a problem when no root password is given.
    need('warn', !seen.has('passwd/root-password') && !seen.has('passwd/root-password-crypted'), ['passwd/root-login'], 'root will be enabled and its password asked.');
    need('error', val('passwd/root-login') !== 'false' && !seen.has('passwd/root-password-crypted'), ['passwd/root-password', 'passwd/root-password-again'], 'root password asked.');
    need('error', makeUser, ['passwd/user-fullname', 'passwd/username'], 'the user will be asked.');
    need('error', makeUser && !seen.has('passwd/user-password-crypted'), ['passwd/user-password', 'passwd/user-password-again'], 'user password asked.');
    need('warn', true, ['time/zone'], 'time zone asked or guessed from the country.');
    need('error', true, ['partman-auto/method'], 'partitioning will be manual.');
    need('error', !!method, ['partman-auto/choose_recipe', 'partman-partitioning/confirm_write_new_label', 'partman/choose_partition', 'partman/confirm', 'partman/confirm_nooverwrite'], 'partitioning will ask for confirmation.');
    need('error', method === 'lvm' || method === 'crypto', ['partman-lvm/confirm', 'partman-lvm/confirm_nooverwrite'], 'LVM will ask for confirmation.');
    need('warn', method === 'lvm' || method === 'crypto', ['partman-lvm/device_remove_lvm'], 'if the disk already holds LVM, its removal will be asked.');
    need('error', method === 'crypto', ['partman-crypto/passphrase', 'partman-crypto/passphrase-again'], 'the LUKS passphrase will be asked.');
    need('warn', val('pkgsel/run_tasksel') !== 'false', ['tasksel/first'], 'the software selection will be asked.');
    need('warn', true, ['popularity-contest/participate'], 'popcon participation will be asked.');
    need('warn', true, ['grub-installer/bootdev'], 'the GRUB disk will be asked if there are several disks.');
    need('warn', true, ['finish-install/reboot_in_progress'], 'the final screen will wait for confirmation.');
    if (!seen.has('partman-auto/disk') && !seen.has('partman/early_command'))
      out.push({ line: 0, level: 'warn', msg: t('No disk set: with several disks, the installer will ask which one to use.') });

    const order = { error: 0, warn: 1, info: 2 };
    return out.sort((a, b) => order[a.level] - order[b.level] || a.line - b.line);
  }

  window.lintPreseed = lint;
})();
