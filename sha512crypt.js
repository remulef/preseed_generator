// SHA-512 crypt ($6$), l'algorithme d'Ulrich Drepper utilisé par glibc et libxcrypt.
// Calculé entièrement dans le navigateur (WebCrypto) : le mot de passe ne quitte jamais la page.
// Référence : https://www.akkadia.org/drepper/SHA-crypt.txt — vérifié contre « openssl passwd -6 ».
(function () {
  'use strict';
  const B64 = './0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const subtle = () => (globalThis.crypto && globalThis.crypto.subtle) ||
    (() => { throw new Error('WebCrypto indisponible (page servie hors HTTPS/localhost ?)'); })();

  const cat = (...parts) => {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  };
  const sha512 = async (...parts) => new Uint8Array(await subtle().digest('SHA-512', cat(...parts)));
  // « len » octets pris en répétant « block » (étapes 11, 16, 20 de la spécification).
  const repeat = (block, len) => {
    const out = new Uint8Array(len);
    for (let i = 0; i < len; i++) out[i] = block[i % block.length];
    return out;
  };

  function randomSalt(n = 16) {
    const r = new Uint8Array(n);
    globalThis.crypto.getRandomValues(r);
    return Array.from(r, b => B64[b & 63]).join('');   // 256 est multiple de 64 : tirage uniforme
  }

  async function sha512crypt(password, salt = randomSalt(), rounds = 5000) {
    const enc = new TextEncoder();
    const P = enc.encode(password);
    const S = enc.encode(String(salt).slice(0, 16));
    rounds = Math.min(999999999, Math.max(1000, rounds | 0));

    const B = await sha512(P, S, P);
    const a = [P, S, repeat(B, P.length)];
    for (let n = P.length; n > 0; n >>= 1) a.push(n & 1 ? B : P);
    let C = await sha512(...a);

    const DP = await sha512(...Array(P.length).fill(P));
    const Pp = repeat(DP, P.length);
    const DS = await sha512(...Array(16 + C[0]).fill(S));
    const Sp = repeat(DS, S.length);

    for (let i = 0; i < rounds; i++) {
      const parts = [i & 1 ? Pp : C];
      if (i % 3) parts.push(Sp);
      if (i % 7) parts.push(Pp);
      parts.push(i & 1 ? C : Pp);
      C = await sha512(...parts);
    }

    // Encodage base64 « crypt » : octets permutés par groupes de trois, poids faible en premier.
    const order = [[0, 21, 42], [22, 43, 1], [44, 2, 23], [3, 24, 45], [25, 46, 4], [47, 5, 26], [6, 27, 48],
      [28, 49, 7], [50, 8, 29], [9, 30, 51], [31, 52, 10], [53, 11, 32], [12, 33, 54], [34, 55, 13],
      [56, 14, 35], [15, 36, 57], [37, 58, 16], [59, 17, 38], [18, 39, 60], [40, 61, 19], [62, 20, 41]];
    let out = '';
    const put = (w, n) => { for (; n > 0; n--, w >>= 6) out += B64[w & 63]; };
    for (const [x, y, z] of order) put((C[x] << 16) | (C[y] << 8) | C[z], 4);
    put(C[63], 2);

    const saltStr = new TextDecoder().decode(S);
    return `$6$${rounds === 5000 ? '' : `rounds=${rounds}$`}${saltStr}$${out}`;
  }

  // Nom de l'algorithme d'après le préfixe crypt(3), et s'il est encore acceptable.
  function hashType(h) {
    const types = [
      [/^\$y\$[./A-Za-z0-9]+\$[./A-Za-z0-9]{1,86}\$[./A-Za-z0-9]{43}$/, 'yescrypt', 'ok'],
      [/^\$gy\$/, 'gost-yescrypt', 'ok'],
      [/^\$7\$/, 'scrypt', 'ok'],
      [/^\$2[aby]\$\d\d\$[./A-Za-z0-9]{53}$/, 'bcrypt', 'ok'],
      [/^\$6\$(rounds=\d+\$)?[^$]{1,16}\$[./A-Za-z0-9]{86}$/, 'SHA-512', 'ok'],
      [/^\$5\$(rounds=\d+\$)?[^$]{1,16}\$[./A-Za-z0-9]{43}$/, 'SHA-256', 'ok'],
      [/^\$1\$[^$]{1,8}\$[./A-Za-z0-9]{22}$/, 'MD5', 'weak'],
    ];
    for (const [re, name, level] of types) if (re.test(h)) return { name, level };
    return { name: null, level: 'bad' };
  }

  const api = { sha512crypt, randomSalt, hashType };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.SHA512CRYPT = api;
})();
