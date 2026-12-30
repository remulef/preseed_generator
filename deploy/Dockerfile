# Minimal image: the official (static) Caddy binary on an empty image (scratch).
# No shell, no curl/wget/nc, no package manager: nothing to reuse even if Caddy
# were compromised. Only the public files are copied (explicit list).
# To update: change the version here, rebuild with --pull.
FROM docker.io/library/caddy:2.11.9-alpine AS caddy

FROM scratch
COPY --from=caddy /usr/bin/caddy /caddy
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY index.html app.js i18n.js style.css lint.js schema.js packages.js sha512crypt.js test-preseed.sh /srv/
ENV XDG_DATA_HOME=/tmp XDG_CONFIG_HOME=/tmp HOME=/tmp
USER 65534:65534
EXPOSE 8080
ENTRYPOINT ["/caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
