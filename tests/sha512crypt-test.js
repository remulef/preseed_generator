// Compares sha512crypt.js (the page's hashing) with "openssl passwd -6": node tests/sha512crypt-test.js
const { sha512crypt, hashType } = require('../sha512crypt.js');
const { execFileSync } = require('child_process');
const ref = (p, s) => execFileSync('openssl', ['passwd', '-6', '-salt', s, '-stdin'], { input: p }).toString().trim();
const cases = [['test', 'saltsalt', 5000], ['a', 'x', 5000], ['é€ unicode, très long '.repeat(5), '0123456789abcdefXYZ', 5000],
               ['motdepasse', 'rounds', 5000], ['test', 'saltsalt', 10000], ['P@ss w0rd!', 'AbCdEfGh./123456', 1000]];
(async () => {
  let fail = 0;
  for (const [p, s, r] of cases) {
    const mine = await sha512crypt(p, s, r);
    const theirs = ref(p, (r === 5000 ? '' : `rounds=${r}$`) + s.slice(0, 16));
    const ok = mine === theirs && hashType(mine).name === 'SHA-512';
    if (!ok) fail++;
    console.log(ok ? 'OK  ' : 'DIFF', JSON.stringify(p.slice(0, 16)), r, ok ? '' : `\n  page    ${mine}\n  openssl ${theirs}`);
  }
  const salted = await sha512crypt('x');
  if (!/^\$6\$[./A-Za-z0-9]{16}\$/.test(salted)) { fail++; console.log('DIFF random salt', salted); }
  console.log(fail ? `${fail} mismatch(es)` : `${cases.length + 1}/${cases.length + 1} identical to openssl`);
  process.exit(fail ? 1 : 0);
})();
