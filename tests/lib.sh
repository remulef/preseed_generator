# Helpers shared by the *.check scripts (sent over SSH, run by sh on the installed system).
F=0
# Each criterion in a subshell: an error (arithmetic, missing command) does not kill the next ones.
ok() { if (eval "$2") >/dev/null 2>&1; then echo "  ✔ $1"; else echo "  ✘ $1"; F=1; fi; }
mnt_has() { for o in $2; do findmnt -no OPTIONS "$1" | tr , '\n' | grep -qx "$o" || return 1; done; }
# Integer in MB. LC_ALL=C: on a French system, vgs prints "9754,00" and breaks the arithmetic.
vg() { LC_ALL=C sudo -n vgs --noheadings --units m --nosuffix -o "$1" vg_debian | tr -d ' ' | cut -d. -f1; }
