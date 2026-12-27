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

  // Joins lines continued by "\", keeping the number of the first one.
  function parse(text) {
    const entries = [];
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const start = i + 1;
      let l = lines[i];
      while (/\\\s*$/.test(l) && i + 1 < lines.length) l = l.replace(/\\\s*$/, ' ') + lines[++i];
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
    out.push({ line: e.line, level: 'info', msg: t('Recipe: {0} partitions. The installer will drop it (and silently use “atomic”) if the disk is smaller than {1} GB', parts.length, Math.ceil(needMb / 1000)) +
      (efiMb ? t(', {0} GB with UEFI', Math.ceil((needMb + efiMb) / 1000)) : '') + t(' (decimal GB; total of all disks for multi-disk LVM).') });
  }

  function lint(text, schema) {
    const out = [];
    const Q = (schema && schema.questions) || {};
    const entries = parse(text);
    const seen = new Map();
    const val = q => { const e = seen.get(q); return e ? e.value : undefined; };

    // --- 1 & 2 : chaque ligne ---
    for (const e of entries) {
      if (e.bad || !e.type) {
        out.push({ line: e.line, level: 'error', msg: t('Malformed line: “{0}”.', e.raw.slice(0, 60)) });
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
        out.push({ line: e.line, level: 'error', msg: t('{0} is empty: the installer will stop to ask for it.', e.q) });
      if (e.type === 'boolean' && !['true', 'false'].includes(e.value))
        out.push({ line: e.line, level: 'error', msg: t('{0}: a boolean is “true” or “false”, not “{1}”.', e.q, e.value) });
    }

    // --- values with a known format ---
    const at = q => (seen.get(q) || {}).line;
    for (const q of ['passwd/root-password-crypted', 'passwd/user-password-crypted'])
      if (val(q) !== undefined && !/^\$(1|5|6|y|gy|7|2[aby])\$\S+$/.test(val(q)))
        out.push({ line: at(q), level: 'error', msg: t('{0}: the value must be a crypt(3) hash ($6$…, $y$…).', q) });
      else if (/^\$1\$/.test(val(q) || '')) out.push({ line: at(q), level: 'warn', msg: t('{0}: MD5 hash ($1$), obsolete and crackable. Prefer yescrypt ($y$) or SHA-512 ($6$).', q) });
    for (const [a, b] of [['passwd/root-password', 'passwd/root-password-again'], ['passwd/user-password', 'passwd/user-password-again'],
                          ['partman-crypto/passphrase', 'partman-crypto/passphrase-again']])
      if (val(a) !== undefined && val(a) !== val(b))
        out.push({ line: at(a), level: 'error', msg: t('{0} and {1} differ.', a, b) });
    const tz = val('time/zone');
    // DateTimeFormat also accepts the old aliases (US/Eastern), unlike supportedValuesOf.
    const tzOk = z => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return true; } catch { return false; } };
    if (tz && !tzOk(tz))
      out.push({ line: at('time/zone'), level: 'warn', msg: t('Unknown time zone “{0}” (e.g. Europe/Paris).', tz) });
    const loc = val('debian-installer/locale');
    if (loc && !/^[a-z]{2,3}_[A-Z]{2}(\.UTF-8)?(@\w+)?$/.test(loc))
      out.push({ line: at('debian-installer/locale'), level: 'error', msg: t('Invalid locale “{0}” (e.g. en_US.UTF-8).', loc) });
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
        out.push({ line, level: 'info', msg: t('LVM volumes will use {0}: the rest of the disk stays free in the volume group.', gs) });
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
    // Install from DVD/BD without a mirror (air-gapped): no mirror question.
    const noMirror = val('apt-setup/use_mirror') === 'false';
    need('warn', !noMirror, ['mirror/country'], 'the mirror country will be asked.');
    need('error', val('mirror/country') === 'manual', ['mirror/http/hostname', 'mirror/http/directory'], 'the mirror will be asked.');
    need('warn', val('mirror/country') === 'manual', ['mirror/http/proxy'], 'the proxy will be asked (leave the value empty if none).');
    const mh = val('mirror/http/hostname') || '';
    if (mh && !noMirror && !/(^|\.)debian\.org(:\d+)?$/.test(mh) && /security/.test(val('apt-setup/services-select') ?? 'security')
        && !seen.has('apt-setup/security_host'))
      out.push({ line: at('mirror/http/hostname'), level: 'warn', msg: t('Internal mirror ({0}) but no apt-setup/security_host: security updates will be fetched from security.debian.org (Internet). The installer appends “/debian-security” to security_host: use host[:port][/path].', mh) });
    need('warn', true, ['passwd/root-login'], 'root will be enabled and its password asked.');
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
