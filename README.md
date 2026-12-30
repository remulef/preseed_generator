Preseed generator and validator for Debian 13 (trixie). A 100% static site:
nothing runs on the server, and the preseed never leaves the browser. The page is in English and French.

- `index.html`: a form that builds the preseed live and checks it on every change, plus a box to check an existing preseed.
  A **basic** mode shows the usual fields; **advanced** shows everything. Hidden advanced fields keep their values,
  and the page counts those that differ from the defaults
- `lint.js`: the validator (syntax, official dictionary, required answers, partman recipe, and values the
  installer would refuse: recipe and task names, IP addresses, hostname, username, mirror host, truncated hashes,
  a stray `\` that swallows the next answer, late_command commands missing `in-target`)
- `schema.js`: the generated dictionary (questions from the installer udebs, plus the official example-preseed.txt),
  and the form's menus taken from the files the installer reads: the 152 locales localechooser accepts
  (`/etc/SUPPORTED-short`, any other locale is silently dropped), the tzdata zones, and the 85 keyboards of
  `keyboard-configuration/xkb-keymap` with their English and French labels, and the 362 HTTP mirrors of the installer's own
  mirror menu (`Mirrors.masterlist` of the choose-mirror source), each with its directory
- `packages.js`: every package name of the archive (main, contrib, non-free, non-free-firmware, plus virtual names),
  to warn about a mistyped extra package. About 1 MB, so the page loads it only once a name outside the
  suggestions is typed (as a `<script>`: the CSP allows no connections)
- `sha512crypt.js`: SHA-512 crypt (`$6$`) in the browser, to hash passwords without sending them anywhere
- `i18n.js`: the French translation. English is the source language, written in the code and the HTML
- `tools/build-schema.py`: regenerates `schema.js` and `packages.js` (run it again for each Debian release)
- `tools/lint.js`: the validator on the command line (`node tools/lint.js [--lang fr] preseed.cfg`, exit code 1 on error)
- `test-preseed.sh`: a real install in QEMU (with a window, or `HEADLESS=1` with stall detection from screenshots and an SSH check)
- `tests/`: reference preseeds and the test suite, described in [tests/README.md](tests/README.md)

```bash
python3 -I tools/build-schema.py trixie amd64   # ~3 min, fails if the dictionary is incomplete
./test-preseed.sh ~/Downloads/preseed.cfg 20G   # installs, then boots the VM
DISKS=3 ./test-preseed.sh preseed.cfg 20G       # 3 virtual disks (LVM over n disks)
WATCH=1 tests/run.sh                            # every test, with a QEMU window to follow (~30 min each)
./test-preseed.sh --boot                        # boots the installed VM again (ssh -p 2222 user@localhost)
```

Validator levels (a coloured dot on the page): error, red = the installer will stop or the line is invalid;
warning, amber = doubtful but not necessarily wrong (the dictionary is not exhaustive); information, blue.
Fields still to fill in (empty passwords) are listed apart, with a hollow dot.

Online: **https://remulef.github.io/preseed_generator/** (GitHub Pages, deployed from `main` by `ci.yml`).

## Hosting

The server only serves files: all the work (generation, validation, hashing) happens in the browser
and nothing is sent. Nine files are served and nothing else (explicit list in `deploy/Dockerfile`):
`index.html app.js i18n.js style.css lint.js schema.js packages.js sha512crypt.js test-preseed.sh`.

```bash
podman compose -f deploy/compose.yaml up -d --build   # listens on 127.0.0.1:8080
```

- Caddy, with no admin API, GET/HEAD only (405 otherwise), no file listing;
  short timeouts against slow connections, headers capped at 8 KB.
- Strict CSP: only the site's own scripts and styles, no network request, no iframe.
  Never put a `<script>` or `style=""` back in the HTML: they would be blocked.
- `scratch` image: the only binary is Caddy (no shell, curl, wget, nc or apk).
- Read-only container, `nobody` user, no capability, 64 MB / 64 processes.
- GitHub Pages cannot set headers: the CSP is repeated in a `<meta>` tag of `index.html`,
  which covers everything except `frame-ancestors` (iframe blocking) and the other Caddy headers.
- Updates: change the Caddy version in `deploy/Dockerfile` and rebuild (`--pull`).
- TLS: terminate it on the reverse proxy in front (Traefik, Caddy, OPNsense…), which forwards over HTTP
  to 127.0.0.1:8080.
- Password hashing uses WebCrypto, which browsers only offer in a secure context (HTTPS, localhost or a local file).

## Air-gapped use

- **The site** works without Internet: no external request. Each release ships
  `preseed-site-vX.tar.gz` (the files, for any web server) and
  `preseed-site-image-vX.tar.gz` (the image, to load with `podman load -i …`), with `SHA256SUMS`.
- **The preseed**, "Package source" offers three choices:
  - "Internet mirror": deb.debian.org or any mirror, Internet allowed.
  - "Internal mirror, no Internet access": an air-gapped network with its own APT repository (Nexus, Artifactory,
    apt-cacher-ng, aptly…). Enter its host (a port is allowed) and directory, **and** the security mirror:
    the installer always appends `/debian-security`, so `apt-cache.lan:3142/security.debian.org`
    gives `http://apt-cache.lan:3142/security.debian.org/debian-security`. Without a security mirror the
    security repository is left out (it would point at the Internet). The clock is not synced over NTP
    unless an internal server is given.
  - "No network at all: full DVD/BD": everything from the DVD-1 ISO (no mirror, no updates).
- **The tests**: T5 (DVD, no network) and T6 (internal mirror) in [tests/README.md](tests/README.md).

## CI/CD (GitHub Actions)

- `ci.yml`, on every push and PR: validator on `tests/*.cfg`, shellcheck, hashing compared with openssl,
  translation completeness, image build and `tests/site-smoke.sh` (files served, refusals, headers, slowloris).
  On `main`: image published to `ghcr.io/<account>/<repo>:latest`, and the nine files deployed to GitHub Pages. On a `v*` tag: release with the air-gapped archives.
- `qemu.yml`, on demand and every Monday: the real installs in parallel (KVM), and the
  "inject into an ISO" tooltip (commands read from the page, ISO booted with BIOS and UEFI).
- `dependabot.yml`: a PR for every new Caddy version and GitHub actions.

The repository is also on a private GitLab, where these workflows do not run.

## License

[0BSD](LICENSE): use, copy, modify and distribute freely, with no condition, not even attribution.
