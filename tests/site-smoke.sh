#!/usr/bin/env bash
# Checks the site's server (deploy/Dockerfile image): files served, headers, refusals.
# Usage: tests/site-smoke.sh [URL]   (default: http://127.0.0.1:8080)
set -uo pipefail
U=${1:-http://127.0.0.1:8080}
F=0
check() { if [[ $2 == "$3" ]]; then echo "  ✔ $1"; else echo "  ✘ $1 (expected $3, got $2)"; F=1; fi; }
code() { curl -s --max-time 5 -o /dev/null -w '%{http_code}' --path-as-is "$@"; }

for p in / /app.js /i18n.js /style.css /lint.js /schema.js /packages.js /sha512crypt.js /test-preseed.sh; do check "GET $p" "$(code "$U$p")" 200; done
for p in /tests/run.sh /tools/build-schema.py /README.md /deploy/Caddyfile /.git/config /caddy \
         /etc/caddy/Caddyfile /../../etc/passwd /%2e%2e/%2e%2e/etc/passwd; do
  check "GET $p refused" "$(code "$U$p")" 404
done
for m in POST PUT DELETE PATCH OPTIONS TRACE; do check "$m refused" "$(code -X "$m" "$U/")" 405; done
check "20 KB header refused" "$(code -H "X-A: $(head -c 20000 /dev/zero | tr '\0' a)" "$U/")" 431

H=$(curl -sI --max-time 5 "$U/")
for h in "content-security-policy: default-src 'none'; script-src 'self'" "x-content-type-options: nosniff" \
         "referrer-policy: no-referrer" "cross-origin-opener-policy: same-origin"; do
  check "header ${h%%:*}" "$(grep -ic "^$h" <<< "$H")" 1
done
check "no Server header" "$(grep -ic '^server:' <<< "$H")" 0
check "no inline script in the page" "$(curl -s "$U/" | grep -cE '<script>|<style>| on[a-z]+=| style=')" 0

# Slow connection (slowloris): the server must cut it in under 10 s.
hostport=${U#http://}; host=${hostport%%:*}; port=${hostport##*:}; [[ $port == "$hostport" ]] && port=80
s=$SECONDS
exec 3<>"/dev/tcp/$host/$port"; printf 'GET / HTTP/1.1\r\nHost: x\r\n' >&3; timeout 30 cat <&3 >/dev/null; exec 3>&-
check "slow connection cut in under 10 s" "$(( SECONDS - s < 10 ))" 1

(( F == 0 )) && echo ">> Server compliant" || echo ">> FAILED"
exit $F
