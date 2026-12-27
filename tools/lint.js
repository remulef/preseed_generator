#!/usr/bin/env node
// Valide un ou plusieurs preseeds en ligne de commande, avec le même code que la page.
// Usage : node tools/lint.js [--lang en] fichier.cfg [...]   — code de sortie 1 s'il y a une erreur.
const fs = require('fs');
const path = require('path');

global.window = global;
const root = path.join(__dirname, '..');
for (const f of ['i18n.js', 'schema.js', 'lint.js']) eval(fs.readFileSync(path.join(root, f), 'utf8'));
const args = process.argv.slice(2);
const li = args.indexOf('--lang');
if (li >= 0) { window.I18N.setLang(args[li + 1]); args.splice(li, 2); }
const t = window.I18N.t;

let errors = 0;
for (const file of args) {
  const res = window.lintPreseed(fs.readFileSync(file, 'utf8'), window.PRESEED_SCHEMA);
  const n = res.filter(r => r.level === 'error').length;
  errors += n;
  console.log(`${n ? '❌' : '✅'} ${file} : ` + t('{0} erreur(s), {1} avertissement(s)', n, res.filter(r => r.level === 'warn').length));
  for (const r of res) console.log(`   ${r.level.padEnd(5)} ${r.line ? 'L' + r.line + ' ' : ''}${r.msg}`);
}
process.exit(errors ? 1 : 0);
