#!/usr/bin/env bash
# Vérifie le serveur du site (image deploy/Dockerfile) : fichiers servis, en-têtes, refus.
# Usage : tests/site-smoke.sh [URL]   (défaut : http://127.0.0.1:8080)
set -uo pipefail
U=${1:-http://127.0.0.1:8080}
F=0
check() { if [[ $2 == "$3" ]]; then echo "  ✔ $1"; else echo "  ✘ $1 (attendu $3, obtenu $2)"; F=1; fi; }
code() { curl -s --max-time 5 -o /dev/null -w '%{http_code}' --path-as-is "$@"; }

for p in / /app.js /i18n.js /style.css /lint.js /schema.js /sha512crypt.js /test-preseed.sh; do check "GET $p" "$(code "$U$p")" 200; done
for p in /tests/run.sh /tools/build-schema.py /README.md /deploy/Caddyfile /.git/config /caddy \
         /etc/caddy/Caddyfile /../../etc/passwd /%2e%2e/%2e%2e/etc/passwd; do
  check "GET $p refusé" "$(code "$U$p")" 404
done
for m in POST PUT DELETE PATCH OPTIONS TRACE; do check "$m refusé" "$(code -X "$m" "$U/")" 405; done
check "en-tête de 20 Ko refusé" "$(code -H "X-A: $(head -c 20000 /dev/zero | tr '\0' a)" "$U/")" 431

H=$(curl -sI --max-time 5 "$U/")
for h in "content-security-policy: default-src 'none'; script-src 'self'" "x-content-type-options: nosniff" \
         "referrer-policy: no-referrer" "cross-origin-opener-policy: same-origin"; do
  check "en-tête ${h%%:*}" "$(grep -ic "^$h" <<< "$H")" 1
done
check "pas d'en-tête Server" "$(grep -ic '^server:' <<< "$H")" 0
check "aucun script en ligne dans la page" "$(curl -s "$U/" | grep -cE '<script>|<style>| on[a-z]+=| style=')" 0

# Connexion lente (slowloris) : le serveur doit couper en moins de 10 s.
hostport=${U#http://}; host=${hostport%%:*}; port=${hostport##*:}; [[ $port == "$hostport" ]] && port=80
s=$SECONDS
exec 3<>"/dev/tcp/$host/$port"; printf 'GET / HTTP/1.1\r\nHost: x\r\n' >&3; timeout 30 cat <&3 >/dev/null; exec 3>&-
check "connexion lente coupée en moins de 10 s" "$(( SECONDS - s < 10 ))" 1

(( F == 0 )) && echo ">> Serveur conforme" || echo ">> ÉCHEC"
exit $F
