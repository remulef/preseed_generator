# Simulated internal APT mirror for test T6: apt-cacher-ng, official Debian package (signed by the archive).
# Started by tests/run.sh on 127.0.0.1 only. Known flaws: XSS in the report page (CVE-2025-11146/11147),
# a page never opened here. Clients use it like a mirror: http://host:3142/deb.debian.org/debian
FROM docker.io/library/debian:trixie
RUN apt-get update && apt-get install -y --no-install-recommends apt-cacher-ng && rm -rf /var/lib/apt/lists/*
USER apt-cacher-ng
EXPOSE 3142
ENTRYPOINT ["/usr/sbin/apt-cacher-ng", "-c", "/etc/apt-cacher-ng", "ForeGround=1", "BindAddress=0.0.0.0", "Port=3142", \
            "CacheDir=/var/cache/apt-cacher-ng", "LogDir=/tmp", "PidFile=/tmp/acng.pid", "SocketPath=/tmp/acng.socket"]
