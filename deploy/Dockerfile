# Image minimale : le binaire Caddy officiel (statique) sur une image vide (scratch).
# Pas de shell, pas de curl/wget/nc, pas de gestionnaire de paquets : rien à réutiliser
# même si Caddy était compromis. Seuls les fichiers publics sont copiés (liste explicite).
# Mettre à jour : changer la version ici, reconstruire avec --pull.
FROM docker.io/library/caddy:2.11.9-alpine AS caddy

FROM scratch
COPY --from=caddy /usr/bin/caddy /caddy
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY index.html app.js i18n.js style.css lint.js schema.js sha512crypt.js test-preseed.sh /srv/
ENV XDG_DATA_HOME=/tmp XDG_CONFIG_HOME=/tmp HOME=/tmp
USER 65534:65534
EXPOSE 8080
ENTRYPOINT ["/caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
