# Tests

A preseed that lints cleanly can still stop the installer on a question, or install something other
than what was asked: partman silently drops a recipe it finds too big, the last LVM volume swallows
the free space, `/tmp` loses `noexec`. So the reference preseeds here are **really installed** in QEMU,
then the installed system is checked over SSH.

## Layout

| File | Role |
|---|---|
| `tN-name.cfg` | A reference preseed, as the generator produces it. `@SSH_PUBKEY@` is replaced by a throwaway key at run time. |
| `tN-name.check` | The criteria, an `sh` script run over SSH on the installed system. |
| `lib.sh` | Helpers prepended to every `.check`: `ok "label" 'command'`, `mnt_has`, `vg`. |
| `run.sh` | Runs the installs (all, or the ones named) and prints a summary. |
| `iso-test.sh` | T7: builds an ISO with the page's own commands, then boots it like a real CD. |
| `acng/Dockerfile` | apt-cacher-ng, the internal APT mirror for T6. |
| `site-smoke.sh` | Security checks of the web server (files, refusals, headers, slowloris). |
| `sha512crypt-test.js` | The page's `$6$` hashing compared with `openssl passwd -6`. |
| `i18n-check.js` | Every English string of the code and the page has a French translation. |
| `synthese.html` | Report of the last test campaign (in French). |

## Real installs

| Test | What it installs | Disks | Main criteria |
|---|---|---|---|
| T1 `t1-ndisks` | Custom LVM recipe over 3 disks | 3 × 16G | a single VG over 3 PVs, fixed-size volumes, free space left in the VG |
| T2 `t2-guided` | Guided LVM, `guided_size 50%` | 20G | half of the VG stays free |
| T3 `t3-luks-cis` | Encrypted LVM (LUKS), CIS mount options | 40G | LVM on LUKS, 8 LVs, `nodev,nosuid,noexec` really enforced |
| T4 `t4-static-uefi` | Static IP, plain partitions, UEFI | 20G | UEFI boot, EFI partition, static IP, gateway, DNS |
| T5 `t5-airgap-dvd` | From the DVD-1 ISO, no network | 40G | no Internet access, APT sources = DVD only |
| T6 `t6-mirror` | Through an internal APT mirror only | 20G | APT and security sources = the mirror, `apt-get update` clean, packages seen in the mirror's cache |
| T7 `iso-test.sh` | The "inject into an ISO" tooltip, BIOS and UEFI | 20G | preseed read from the ISO, VG half free |
| T8 `t8-hashed` | Hashed passwords: `$6$` from the page, `$y$` from mkpasswd | 20G | hashes copied as is to `/etc/shadow`, real `su` logins, wrong password refused |

Each install takes 5 to 60 minutes depending on the network (5 min from the DVD, ~8 min with T6's warm cache).

```bash
tests/run.sh                          # every test, headless
tests/run.sh t2-guided t8-hashed      # only these
WATCH=1 tests/run.sh t3-luks-cis      # with a QEMU window to follow the install
DVD_ISO=…/debian-13.x.x-amd64-DVD-1.iso tests/run.sh t5-airgap-dvd   # T5 is skipped without DVD_ISO
tests/iso-test.sh debian-13.x.x-amd64-netinst.iso                   # T7, BIOS
UEFI=1 tests/iso-test.sh debian-13.x.x-amd64-netinst.iso            # T7, UEFI
```

The summary ends with `OK`, `FAILED` or `SKIPPED` for each test, and the exit code is 0 only if none failed.

### How a run works

1. `test-preseed.sh` downloads the official netboot kernel and initrd (checked against SHA256), or takes
   them from the ISO for T5, and appends `preseed.cfg` to the initrd as an extra cpio archive.
2. QEMU installs on fresh qcow2 disks. A screenshot is taken through the QEMU monitor every few seconds:
   if the screen does not change for `STALL` seconds (600 by default), the installer is waiting on a
   question that is not preseeded, and the test fails with that screen saved as `stall.png`.
3. The installed system boots, SSH answers on port 2222, the `.check` criteria run, and the VM powers off.

### Network

- T5 and T6 run with QEMU `restrict=on`: the VM gets DHCP but no route out.
- T6 adds a single forward, `10.0.2.100:3142` in the VM → apt-cacher-ng on `127.0.0.1:3142` of the host,
  started by `run.sh` in a read-only container with no capability.
- An isolated network answers DHCP without DNS: the preseed must then answer `netcfg/get_nameservers`
  (empty), or the installer stops. T5 found this; the validator now warns about it.

### Logs and cache

- Logs: `~/.cache/preseed-test/tests/<test>.txt`; disks and screenshots in `~/.cache/preseed-test/tests/<test>/`.
- Kept between runs: netboot images (`~/.cache/preseed-test/trixie`), ISOs (`iso/`), the T6 mirror cache (`acng/`).
  The VM disks can be deleted at any time.

### Requirements

QEMU with KVM (`qemu-system-x86_64`, `qemu-img`), OVMF for UEFI, `socat`, `cpio`, `bsdtar` (libarchive-tools),
`curl`, `ssh`, `node`, and podman or docker for T6 and T7. Nothing is installed on the host: T7 builds the ISO
in a Debian container.

## Fast checks (seconds)

```bash
node tools/lint.js tests/*.cfg             # every reference preseed: 0 errors, 0 warnings
node tests/sha512crypt-test.js             # 7/7 identical to openssl
node tests/i18n-check.js                   # translation complete
tests/site-smoke.sh http://127.0.0.1:8080  # against the running image (deploy/compose.yaml)
```

## Adding a test

1. Generate the preseed in the page, save it as `tests/tN-name.cfg`, and put `@SSH_PUBKEY@` in the SSH key field.
   It must allow passwordless sudo for the `debian` user, which the checks use.
2. Write `tests/tN-name.check`: one `ok "label" 'command'` line per criterion, ending with `exit $F`.
   Each criterion runs in its own subshell, so one failure does not hide the next ones.
3. Add the name to `ALL`, `DISKS` and `SIZE` in `run.sh` (and `UEFI`, `LUKS`, `AIRGAP` if needed),
   and to the matrix in `.github/workflows/qemu.yml`.
4. Check that `node tools/lint.js tests/tN-name.cfg` reports no error, then run it.
