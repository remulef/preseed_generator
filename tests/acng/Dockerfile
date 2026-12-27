# Miroir APT interne simulé pour le test T6 : apt-cacher-ng, paquet Debian officiel (signé par l'archive).
# Lancé par tests/run.sh sur 127.0.0.1 seulement. Failles connues : XSS de la page de rapport (CVE-2025-11146/11147),
# page jamais ouverte ici. Les clients l'utilisent comme un miroir : http://hôte:3142/deb.debian.org/debian
FROM docker.io/library/debian:trixie
RUN apt-get update && apt-get install -y --no-install-recommends apt-cacher-ng && rm -rf /var/lib/apt/lists/*
USER apt-cacher-ng
EXPOSE 3142
ENTRYPOINT ["/usr/sbin/apt-cacher-ng", "-c", "/etc/apt-cacher-ng", "ForeGround=1", "BindAddress=0.0.0.0", "Port=3142", \
            "CacheDir=/var/cache/apt-cacher-ng", "LogDir=/tmp", "PidFile=/tmp/acng.pid", "SocketPath=/tmp/acng.socket"]
