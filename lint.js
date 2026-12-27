// Validateur de preseed Debian, 100 % côté navigateur (aucune exécution serveur).
// Trois couches, de la plus sûre à la plus indicative :
//   1. syntaxe      : forme « propriétaire question type valeur », types debconf, booléens
//   2. dictionnaire : questions extraites des udebs officiels (schema.js) — une question
//                     inconnue n'est qu'un avertissement, le schéma ne dit pas tout
//   3. installation automatique : réponses sans lesquelles l'installeur s'arrête pour
//                     demander (règles écrites à la main d'après son comportement)
// Chaque résultat : { line, level: 'error' | 'warn' | 'info', msg }.

(function () {
  // Traduction : I18N (i18n.js) dans la page ou en ligne de commande ; sinon le texte français.
  const t = (s, ...a) => (typeof window !== 'undefined' && window.I18N)
    ? window.I18N.t(s, ...a) : s.replace(/\{(\d+)\}/g, (m, i) => a[i]);
  const TYPES = ['string', 'boolean', 'select', 'multiselect', 'password', 'note', 'text', 'error', 'title'];

  // Regroupe les lignes continuées par « \ » en gardant le numéro de la première.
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

  // Mots-clés compris par partman-auto (doc partman-auto-recipe.txt + partman-auto-lvm/raid/crypto).
  // Un mot-clé inconnu est ignoré sans message par l'installeur (ex. « lvname » au lieu de « lv_name »).
  const RECIPE_KEYS = new Set(['$primary', '$logical', '$bootable', '$lvmok', '$lvmignore', '$defaultignore',
    '$iflabel', '$reusemethod', '$default_filesystem', '$bios_boot', '$gptonly', '$primary_only',
    'method', 'format', 'use_filesystem', 'filesystem', 'mountpoint', 'label', 'lv_name', 'vg_name',
    'in_vg', 'device', 'keep_format', 'raidtype', 'raidid', 'options']);
  const RECIPE_FS = new Set(['ext2', 'ext3', 'ext4', 'xfs', 'btrfs', 'jfs', 'linux-swap', 'free', 'lvm',
    'fat16', 'fat32', 'vfat', 'ntfs', 'raid', 'crypto']);

  // Vérifie une recette partman-auto/expert_recipe et estime sa taille minimale.
  function checkRecipe(e, out, seenRef) {
    const body = e.value.replace(/^\S+\s*::\s*/, '');
    if (body === e.value) out.push({ line: e.line, level: 'error', msg: t('Recette : il manque l\'en-tête « nom :: ».') });
    if (!/\.\s*$/.test(body)) out.push({ line: e.line, level: 'error', msg: t('Recette : la dernière partition doit se terminer par « . ».') });
    const parts = body.split(/\s\.(?=\s|$)/).map(s => s.trim()).filter(Boolean);
    const mounts = new Set(), vgs = new Set(), inVgs = new Set();
    const unknown = new Map(); // mot-clé inconnu -> numéros de partition
    // choose_recipe (partman-auto/lib/recipes.sh) additionne le min de TOUTES les entrées, sauf
    // celles marquées $<type>ignore{ } (type « lvm » pour lvm/crypto, « default » sinon) et les
    // $iflabel{ } d'un autre type de table. Si la somme dépasse le disque, la recette est écartée
    // SANS question et l'installeur prend « atomic » à la place.
    const method = (seenRef.get('partman-auto/method') || {}).value || 'regular';
    const ignoreTag = method === 'lvm' || method === 'crypto' ? '$lvmignore{' : '$defaultignore{';
    let needMb = 0, efiMb = 0, pvMb = 0, lvMb = 0;
    parts.forEach((p, n) => {
      const m = p.match(/^(\d+)\s+(\d+)\s+(-?\d+%?|\d+%)\s+(\S+)/);
      if (!m) {
        out.push({ line: e.line, level: 'error', msg: t('Recette, partition {0} : attendu « min priorité max système_de_fichiers », trouvé « {1}… ».', n + 1, p.slice(0, 40)) });
        return;
      }
      const [, min, , max, fs] = m;
      if (!RECIPE_FS.has(fs))
        out.push({ line: e.line, level: 'warn', msg: t('Recette, partition {0} : système de fichiers « {1} » inconnu', n + 1, fs) +
          (fs === 'swap' ? t(' (partman attend « linux-swap »).') : '.') });
      if (!max.endsWith('%') && max !== '-1' && +max < +min)
        out.push({ line: e.line, level: 'error', msg: t('Recette, partition {0} : taille max ({1}) inférieure au min ({2}).', n + 1, max, min) });
      if (/\$lvmok\{/.test(p)) lvMb += +min; // comme partman : « grep lvmok »
      else if (/method\{\s*(lvm|crypto)\s*\}/.test(p)) pvMb += +min;
      if (!p.includes(ignoreTag)) {
        if (/\$iflabel\{/.test(p)) efiMb += +min; // n'existe que sur une table GPT (UEFI)
        else needMb += +min;
      }
      for (const [, k, v] of p.matchAll(/(\$?[\w/-]+)\{\s*([^}]*?)\s*\}/g)) {
        const base = k.split('/')[0];
        if (!RECIPE_KEYS.has(base)) unknown.set(k, [...(unknown.get(k) || []), n + 1]);
        if (k === 'mountpoint') {
          if (mounts.has(v)) out.push({ line: e.line, level: 'error', msg: t('Recette : point de montage {0} défini deux fois.', v) });
          mounts.add(v);
        }
        if (k === 'vg_name') vgs.add(v);
        if (k === 'in_vg') inVgs.add(v);
      }
    });
    const HINTS = { lvname: 'lv_name', vgname: 'vg_name', invg: 'in_vg', mount: 'mountpoint', fs: 'filesystem' };
    for (const [k, nums] of unknown)
      out.push({ line: e.line, level: 'warn', msg: t('Recette : mot-clé « {0}{ } » inconnu, ignoré par l\'installeur (partitions {1})', k, nums.join(', ')) +
        (HINTS[k] ? t(' — voulais-tu « {0}{ } » ?', HINTS[k]) : '.') });
    if (!mounts.has('/')) out.push({ line: e.line, level: 'error', msg: t('Recette : aucune partition montée sur « / ».') });
    // perform_recipe_by_lvm : avec guided_size « max » (valeur par défaut), le dernier volume
    // LVM reçoit toutes les extensions libres, quelle que soit sa taille max.
    const lvParts = parts.filter(p => /\$lvmok\{/.test(p));
    const gs = (seenRef.get('partman-auto-lvm/guided_size') || {}).value || 'max';
    if (lvParts.length && gs === 'max') {
      const last = lvParts[lvParts.length - 1];
      const m = last.match(/^(\d+)\s+\d+\s+(-?\d+)/);
      const name = (last.match(/(?:mountpoint|lv_name)\{\s*([^}\s]+)/) || [])[1] || 'le dernier';
      if (m && m[2] !== '-1')
        out.push({ line: e.line, level: 'warn', msg: t('Recette : avec partman-auto-lvm/guided_size « max » (ou absent), le dernier volume ({0}) prendra TOUT l\'espace restant du groupe, malgré son max de {1} Mo. Pour garder de l\'espace libre, mets guided_size à la somme des volumes (~{2} GB).', name, m[2], Math.round(lvMb / 1000)) });
    }
    for (const vg of inVgs)
      if (!vgs.has(vg)) out.push({ line: e.line, level: 'error', msg: t('Recette : groupe de volumes « {0} » utilisé mais jamais créé (vg_name).', vg) });
    if ((method === 'lvm' || method === 'crypto') && pvMb && lvMb)
      out.push({ line: e.line, level: 'warn', msg: t('Recette : la partition LVM explicite ({0} Mo) est comptée EN PLUS des volumes ({1} Mo) pour décider si la recette tient sur le disque ; trop grande, la recette est écartée sans prévenir et l\'installeur prend « atomic ». Supprime cette entrée : partman crée lui-même la partition LVM à la taille des volumes.', pvMb, lvMb) });
    out.push({ line: e.line, level: 'info', msg: t('Recette : {0} partitions. L\'installeur l\'écartera (et prendra « atomic » sans prévenir) si le disque fait moins de {1} Go', parts.length, Math.ceil(needMb / 1000)) +
      (efiMb ? t(', {0} Go en UEFI', Math.ceil((needMb + efiMb) / 1000)) : '') + t(' (Go décimaux ; total des disques en LVM multi-disque).') });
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
        out.push({ line: e.line, level: 'error', msg: t('Ligne mal formée : « {0} ».', e.raw.slice(0, 60)) });
        continue;
      }
      // Enregistrée même si le type est faux : la question est présente, juste mal écrite.
      if (seen.has(e.q)) out.push({ line: e.line, level: 'warn', msg: t('{0} déjà défini ligne {1} : seule la dernière valeur compte.', e.q, seen.get(e.q).line) });
      seen.set(e.q, e);
      if (!TYPES.includes(e.type)) {
        out.push({ line: e.line, level: 'error', msg: t('Type « {0} » inconnu pour {1} (attendu : {2}…).', e.type, e.q, TYPES.slice(0, 5).join(', ')) });
        continue;
      }

      const def = Q[e.q];
      if (!def) {
        if (schema) out.push({ line: e.line, level: 'warn', msg: t('{0} n\'existe pas dans l\'installeur {1} : faute de frappe, ou question d\'un paquet installé plus tard ?', e.q, schema.suite) });
      } else {
        if (def.t !== e.type && !(def.t === 'select' && e.type === 'string'))
          out.push({ line: e.line, level: 'warn', msg: t('{0} est de type « {1} » dans l\'installeur, pas « {2} ».', e.q, def.t, e.type) });
        if (def.c && (def.t === 'select' || def.t === 'multiselect') && e.value) {
          const vals = def.t === 'multiselect' ? e.value.split(/\s*,\s*/) : [e.value];
          // Avertissement seulement : certains composants acceptent des valeurs hors
          // liste (ex. xkb-keymap « fr » alors que la liste propose « fr(latin9) »).
          for (const v of vals)
            if (!def.c.includes(v)) {
              const near = def.c.filter(c => c.startsWith(v) || c.split('(')[0] === v);
              // Disposition de base d'une variante de la liste (« fr » pour « fr(latin9) ») :
              // xkb-keymap l'accepte, vérifié par une installation réelle (tests/t*.cfg).
              const base = e.q === 'keyboard-configuration/xkb-keymap' && def.c.some(c => c.split('(')[0] === v);
              out.push({ line: e.line, level: base ? 'info' : 'warn', msg: t('{0} : « {1} » n\'est pas dans la liste officielle', e.q, v) +
                (near.length ? t(' (proche : {0}).', near.slice(0, 4).join(', ')) : ` (${def.c.slice(0, 8).join(', ')}${def.c.length > 8 ? '…' : ''}).`) +
                (base ? t(' Accepté par l\'installeur (testé).') : t(' Souvent accepté, mais pas garanti.')) });
            }
        }
      }
      if (e.type === 'password' && !e.value)
        out.push({ line: e.line, level: 'error', msg: t('{0} est vide : l\'installeur s\'arrêtera pour le demander.', e.q) });
      if (e.type === 'boolean' && !['true', 'false'].includes(e.value))
        out.push({ line: e.line, level: 'error', msg: t('{0} : un booléen vaut « true » ou « false », pas « {1} ».', e.q, e.value) });
    }

    // --- valeurs dont on connaît le format ---
    const at = q => (seen.get(q) || {}).line;
    for (const q of ['passwd/root-password-crypted', 'passwd/user-password-crypted'])
      if (val(q) !== undefined && !/^\$(1|5|6|y|gy|7|2[aby])\$\S+$/.test(val(q)))
        out.push({ line: at(q), level: 'error', msg: t('{0} : la valeur doit être un hash crypt(3) ($6$…, $y$…).', q) });
      else if (/^\$1\$/.test(val(q) || '')) out.push({ line: at(q), level: 'warn', msg: t('{0} : hash MD5 ($1$), obsolète et cassable. Préfère yescrypt ($y$) ou SHA-512 ($6$).', q) });
    for (const [a, b] of [['passwd/root-password', 'passwd/root-password-again'], ['passwd/user-password', 'passwd/user-password-again'],
                          ['partman-crypto/passphrase', 'partman-crypto/passphrase-again']])
      if (val(a) !== undefined && val(a) !== val(b))
        out.push({ line: at(a), level: 'error', msg: t('{0} et {1} sont différents.', a, b) });
    const tz = val('time/zone');
    // DateTimeFormat accepte aussi les anciens alias (US/Eastern), contrairement à supportedValuesOf.
    const tzOk = z => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return true; } catch { return false; } };
    if (tz && !tzOk(tz))
      out.push({ line: at('time/zone'), level: 'warn', msg: t('Fuseau horaire « {0} » inconnu (ex. Europe/Paris).', tz) });
    const loc = val('debian-installer/locale');
    if (loc && !/^[a-z]{2,3}_[A-Z]{2}(\.UTF-8)?(@\w+)?$/.test(loc))
      out.push({ line: at('debian-installer/locale'), level: 'error', msg: t('Locale « {0} » invalide (ex. fr_FR.UTF-8).', loc) });
    if (seen.has('partman-auto/expert_recipe')) checkRecipe(seen.get('partman-auto/expert_recipe'), out, seen);
    // partman-ext3 (fstab.d/ext3) supprime noexec sur /tmp en ext3/ext4, quoi que dise la recette.
    const rcp = val('partman-auto/expert_recipe') || '';
    const tmpPart = rcp.split(/\s\.(?=\s|$)/).find(p => /mountpoint\{\s*\/tmp\s*\}/.test(p));
    if (tmpPart && /^\s*\S+\s+\S+\s+\S+\s+ext[34]\b/.test(tmpPart.replace(/^[^:]*::/, '')) && /options\/noexec\{/.test(tmpPart)
        && !/\/tmp[\s\S]*noexec|noexec[\s\S]*\/tmp/.test(val('preseed/late_command') || ''))
      out.push({ line: at('partman-auto/expert_recipe'), level: 'warn', msg: t('Recette : l\'installeur retire « noexec » de /tmp en ext3/ext4 (partman-ext3, testé). Remets-le dans /target/etc/fstab via preseed/late_command.') });
    const gs = val('partman-auto-lvm/guided_size');
    if (gs !== undefined) {
      const line = at('partman-auto-lvm/guided_size');
      const m = gs.match(/^(?:max|(\d+)\s*%|(\d+(?:\.\d+)?)\s*([kKMGT]B?|[kKMGT]iB)?)$/);
      if (!m)
        out.push({ line, level: 'error', msg: t('partman-auto-lvm/guided_size « {0} » invalide : attendu max, un pourcentage (50%) ou une taille (20 GB, 20000 MB).', gs) });
      else if (m[1] && (+m[1] < 1 || +m[1] > 100))
        out.push({ line, level: 'error', msg: t('partman-auto-lvm/guided_size : {0} % doit être entre 1 et 100.', m[1]) });
      else if (gs !== 'max')
        out.push({ line, level: 'info', msg: t('Les volumes LVM utiliseront {0} : le reste du disque restera libre dans le groupe de volumes.', gs) });
      if (val('partman-auto/method') === 'regular')
        out.push({ line, level: 'warn', msg: t('partman-auto-lvm/guided_size est ignoré sans LVM (méthode « regular »).') });
    }
    // Plusieurs disques : règles tirées du code de partman-auto-lvm (auto_lvm_prepare,
    // auto_lvm_create_vg_map).
    const diskList = (val('partman-auto/disk') || '').split(/\s+/).filter(Boolean);
    const early = val('partman/early_command') || '';
    const multi = diskList.length > 1 || (/partman-auto\/disk/.test(early) && /list-devices disk/.test(early) && !/head/.test(early));
    const lvmMethod = ['lvm', 'crypto'].includes(val('partman-auto/method'));
    if (multi) {
      const where = at('partman-auto/disk') || at('partman/early_command');
      if (!lvmMethod)
        out.push({ line: where, level: 'error', msg: t('Plusieurs disques avec la méthode « regular » : seul LVM (ou crypto) répartit sur plusieurs disques.') });
      const recipe = val('partman-auto/expert_recipe') || '';
      const vgNamed = recipe.match(/vg_name\{\s*([^}\s]+)\s*\}/);
      if (lvmMethod && vgNamed && !/device\{/.test(recipe))
        out.push({ line: at('partman-auto/expert_recipe'), level: 'warn', msg: t('Plusieurs disques et recette avec vg_name{ {0} } : les disques supplémentaires iront dans un SECOND groupe (partman-auto-lvm/new_vg_name), pas dans {1}. Retire vg_name{ } / in_vg{ } et nomme le groupe avec partman-auto-lvm/new_vg_name.', vgNamed[1], vgNamed[1]) });
      if (lvmMethod)
        out.push({ line: where, level: 'info', msg: t('LVM sur plusieurs disques : capacités additionnées, sans redondance (un disque perdu = groupe perdu).') });
    }
    if (lvmMethod && !seen.has('partman-auto-lvm/new_vg_name') && !/vg_name\{/.test(val('partman-auto/expert_recipe') || ''))
      out.push({ line: 0, level: 'info', msg: t('Groupe LVM sans nom imposé : il s\'appellera « <nom de machine>-vg » (partman-auto-lvm/new_vg_name).') });

    if (seen.has('netcfg/disable_dhcp'))
      out.push({ line: at('netcfg/disable_dhcp'), level: 'warn', msg: t('netcfg/disable_dhcp est l\'ancienne clé : utilise netcfg/disable_autoconfig.') });

    // --- 3 : réponses indispensables pour une installation sans question ---
    // error : l'installeur s'arrête même en priority=critical.
    // warn  : posé seulement à une priorité plus basse, sinon valeur par défaut.
    const need = (level, cond, qs, why) => {
      if (!cond) return;
      const missing = qs.filter(q => !seen.has(q));
      if (missing.length) out.push({ line: 0, level, msg: t('Manque {0} : {1}', missing.join(', '), t(why)) });
    };
    const method = val('partman-auto/method');
    const static_ = val('netcfg/disable_autoconfig') === 'true';
    const makeUser = val('passwd/make-user') !== 'false';
    need('warn', true, ['debian-installer/locale'], 'la langue sera demandée (ou anglais par défaut).');
    need('warn', true, ['keyboard-configuration/xkb-keymap'], 'le clavier sera demandé (ou us par défaut).');
    need('warn', !seen.has('netcfg/hostname'), ['netcfg/get_hostname'], 'nom de machine demandé ou « debian » par défaut.');
    // Même avec dhcp_options « Do not configure » (qui ne sert que si le DHCP échoue) : un DHCP qui répond
    // sans option DNS (réseau isolé, QEMU restrict=on) fait poser la question (T5, testé).
    need('warn', !static_, ['netcfg/get_nameservers'], 'les DNS seront demandés si le DHCP n\'en fournit pas (réseau isolé ; vide = aucun).');
    need('warn', true, ['netcfg/get_domain'], 'domaine demandé si le DHCP n\'en fournit pas.');
    need('error', static_, ['netcfg/get_ipaddress', 'netcfg/get_netmask', 'netcfg/get_gateway', 'netcfg/get_nameservers', 'netcfg/confirm_static'], 'l\'IP fixe sera demandée.');
    // Installation depuis DVD/BD sans miroir (airgap) : aucune question de miroir.
    const noMirror = val('apt-setup/use_mirror') === 'false';
    need('warn', !noMirror, ['mirror/country'], 'le pays du miroir sera demandé.');
    need('error', val('mirror/country') === 'manual', ['mirror/http/hostname', 'mirror/http/directory'], 'le miroir sera demandé.');
    need('warn', val('mirror/country') === 'manual', ['mirror/http/proxy'], 'le proxy sera demandé (laisser la valeur vide si aucun).');
    const mh = val('mirror/http/hostname') || '';
    if (mh && !noMirror && !/(^|\.)debian\.org(:\d+)?$/.test(mh) && /security/.test(val('apt-setup/services-select') ?? 'security')
        && !seen.has('apt-setup/security_host'))
      out.push({ line: at('mirror/http/hostname'), level: 'warn', msg: t('Miroir interne ({0}) mais apt-setup/security_host absent : les mises à jour de sécurité seront cherchées sur security.debian.org (Internet). L\'installeur ajoute « /debian-security » à security_host : mets hôte[:port][/chemin].', mh) });
    need('warn', true, ['passwd/root-login'], 'root sera activé et son mot de passe demandé.');
    need('error', val('passwd/root-login') !== 'false' && !seen.has('passwd/root-password-crypted'), ['passwd/root-password', 'passwd/root-password-again'], 'mot de passe root demandé.');
    need('error', makeUser, ['passwd/user-fullname', 'passwd/username'], 'l\'utilisateur sera demandé.');
    need('error', makeUser && !seen.has('passwd/user-password-crypted'), ['passwd/user-password', 'passwd/user-password-again'], 'mot de passe utilisateur demandé.');
    need('warn', true, ['time/zone'], 'fuseau demandé ou déduit du pays.');
    need('error', true, ['partman-auto/method'], 'le partitionnement sera manuel.');
    need('error', !!method, ['partman-auto/choose_recipe', 'partman-partitioning/confirm_write_new_label', 'partman/choose_partition', 'partman/confirm', 'partman/confirm_nooverwrite'], 'le partitionnement demandera confirmation.');
    need('error', method === 'lvm' || method === 'crypto', ['partman-lvm/confirm', 'partman-lvm/confirm_nooverwrite'], 'LVM demandera confirmation.');
    need('warn', method === 'lvm' || method === 'crypto', ['partman-lvm/device_remove_lvm'], 'si le disque contient déjà du LVM, sa suppression sera demandée.');
    need('error', method === 'crypto', ['partman-crypto/passphrase', 'partman-crypto/passphrase-again'], 'la phrase de passe LUKS sera demandée.');
    need('warn', val('pkgsel/run_tasksel') !== 'false', ['tasksel/first'], 'le choix des logiciels sera demandé.');
    need('warn', true, ['popularity-contest/participate'], 'la participation à popcon sera demandée.');
    need('warn', true, ['grub-installer/bootdev'], 'le disque de GRUB sera demandé s\'il y a plusieurs disques.');
    need('warn', true, ['finish-install/reboot_in_progress'], 'l\'écran de fin attendra une validation.');
    if (!seen.has('partman-auto/disk') && !seen.has('partman/early_command'))
      out.push({ line: 0, level: 'warn', msg: t('Aucun disque imposé : avec plusieurs disques, l\'installeur demandera lequel utiliser.') });

    const order = { error: 0, warn: 1, info: 2 };
    return out.sort((a, b) => order[a.level] - order[b.level] || a.line - b.line);
  }

  window.lintPreseed = lint;
})();
