#!/usr/bin/env node
// Validates one or more preseeds on the command line, with the same code as the page.
// Usage: node tools/lint.js [--lang fr] file.cfg [...]   (exit code 1 if there is an error)
const fs = require('fs');
const path = require('path');

global.window = global;
const root = path.join(__dirname, '..');
for (const f of ['i18n.js', 'schema.js', 'lint.js']) eval(fs.readFileSync(path.join(root, f), 'utf8'));
global.SHA512CRYPT = require(path.join(root, 'sha512crypt.js'));   // full hash format check
if (fs.existsSync(path.join(root, 'packages.js'))) {                 // archive package names
  eval(fs.readFileSync(path.join(root, 'packages.js'), 'utf8'));
  window.PRESEED_SCHEMA.packages = new Set(window.PRESEED_PACKAGES.split('\n'));
  window.PRESEED_SCHEMA.packagesSkip = new RegExp(window.PRESEED_PACKAGES_SKIP);
}
const args = process.argv.slice(2);
const li = args.indexOf('--lang');
window.I18N.setLang(li >= 0 ? args[li + 1] : 'en');   // English unless asked otherwise
if (li >= 0) args.splice(li, 2);
const t = window.I18N.t;

let errors = 0;
for (const file of args) {
  const res = window.lintPreseed(fs.readFileSync(file, 'utf8'), window.PRESEED_SCHEMA);
  const n = res.filter(r => r.level === 'error').length;
  errors += n;
  console.log(`${n ? 'FAIL' : 'OK  '} ${file} : ` + t('{0} error(s), {1} warning(s)', n, res.filter(r => r.level === 'warn').length));
  for (const r of res) console.log(`   ${r.level.padEnd(5)} ${r.line ? 'L' + r.line + ' ' : ''}${r.msg}`);
}
process.exit(errors ? 1 : 0);
