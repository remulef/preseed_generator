// Checks that every English string shown to the user has a French translation in i18n.js:
// t('…') calls and need(…, 'reason') in the code, and text nodes of index.html.
// Also lists dictionary entries that nothing uses any more. Usage: node tests/i18n-check.js
const fs = require('fs');
const { FR } = require('../i18n.js');
const unq = s => s.slice(1, -1).replace(/\\(.)/g, (m, c) => (c === 'n' ? '\n' : c));
const lit = String.raw`('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*")`;
const used = new Set(), missing = [];
const use = (where, s) => { used.add(s); if (!Object.prototype.hasOwnProperty.call(FR, s)) missing.push(`${where}: ${s}`); };

for (const f of ['app.js', 'lint.js', 'tools/lint.js']) {
  const src = fs.readFileSync(f, 'utf8');
  // Messages kept untranslated and passed to t() later, e.g. hashMsg = ['…', arg]
  for (const m of src.matchAll(new RegExp(String.raw`\bhashMsg = \[(?:n \? )?` + lit + String.raw`(?: : ` + lit + ')?', 'g'))) [m[1], m[2]].filter(Boolean).forEach(x => use(f, unq(x)));
  for (const m of src.matchAll(new RegExp(String.raw`\bt\(\s*` + lit, 'g'))) use(f, unq(m[1]));
  for (const m of src.matchAll(new RegExp(String.raw`\bneed\([^;]*?,\s*` + lit + String.raw`\s*\);`, 'g'))) use(f, unq(m[1]));
}

// Page text, as i18n.js sees it: whitespace collapsed, entities decoded, skipped containers left out.
const ent = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' };
const html = fs.readFileSync('index.html', 'utf8').replace(/<(script|style|textarea)[\s\S]*?<\/\1>/g, '');
const SKIP = ['out', 'testcmd', 'bootline', 'packer', 'lint', 'lintPaste', 'warnings', 'lvsum', 'lvs', 'langbox', 'hashmsg', 'rootpwtype', 'userpwtype'];
const body = html.slice(html.indexOf('<body'));
// Text that needs no translation: no words, task names (“… GNOME”), product names, the installer's own menu.
const NEUTRAL = new Set(['Packer (proxmox-iso)', 'Advanced options → Automated install', '/ + swap', 'DHCP', 'LVM', 'UEFI', 'FRA', 'ENG',
  'APT', 'Locale', 'Interface', 'contrib', 'non-free', 'safe-upgrade', 'full-upgrade']);
// Locale and keymap identifiers (fr_FR.UTF-8, fr, us) are values, not words.
const neutral = s => !/[A-Za-z]{2}/.test(s) || /^… /.test(s) || NEUTRAL.has(s) || /^[a-z]{2}_[A-Z]{2}\.UTF-8$/.test(s) || ['fr', 'us', 'be', 'ch', 'de'].includes(s);
const CODE = ['code', 'pre', 'kbd', 'samp'];   // commands: translated only if the dictionary has them (a comment in it)
// Open-element stack; a closing tag pops up to its own name, so an unclosed <p> or <li> cannot shift it.
const stack = [];
const mode = () => (stack.length ? stack.at(-1).mode : false);
for (const m of body.matchAll(/<(\/?)([a-z0-9]+)([^>]*)>([^<]*)/gi)) {
  const [, close, tag, attrs, text] = m;
  if (!close) {
    const id = (attrs.match(/\bid="([^"]+)"/) || [])[1];
    if (!/\/$/.test(attrs) && !['br', 'input', 'img', 'meta', 'link', 'hr'].includes(tag))
      stack.push({ tag, mode: SKIP.includes(id) ? 'skip' : CODE.includes(tag) ? 'code' : mode() });
  } else {
    const i = stack.map(x => x.tag).lastIndexOf(tag);
    if (i >= 0) stack.length = i;
  }
  if (mode() === 'skip') continue;
  const s = text.replace(/&(\w+);/g, (x, e) => ent[e] || x).replace(/\s+/g, ' ').trim();
  if (mode() === 'code') { if (Object.prototype.hasOwnProperty.call(FR, s)) used.add(s); continue; }
  if (s && !neutral(s)) use('index.html', s);
}
// Translated aria-label attributes (data-i18n-aria).
for (const [, l] of fs.readFileSync('index.html', 'utf8').matchAll(/aria-label="([^"]+)" data-i18n-aria/g)) use('index.html', l);

const orphans = Object.keys(FR).filter(k => !used.has(k) && /[A-Za-z]{2}/.test(k) && k !== 'Debian 13 (trixie) preseed generator');
missing.forEach(x => console.log('no French for  ' + x));
orphans.forEach(x => console.log('unused entry   ' + x));
console.log(missing.length || orphans.length ? `${missing.length} missing, ${orphans.length} unused` : `i18n complete: ${used.size} strings`);
process.exit(missing.length ? 1 : 0);
