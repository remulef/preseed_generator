# Fonctions communes aux scripts *.check (envoyés en SSH, exécutés par sh sur le système installé).
F=0
# Chaque critère dans un sous-shell : une erreur (arithmétique, commande absente) ne tue pas les suivants.
ok() { if (eval "$2") >/dev/null 2>&1; then echo "  ✔ $1"; else echo "  ✘ $1"; F=1; fi; }
mnt_has() { for o in $2; do findmnt -no OPTIONS "$1" | tr , '\n' | grep -qx "$o" || return 1; done; }
# Entier en Mo. LC_ALL=C : sur un système en français, vgs écrit « 9754,00 » et casse l'arithmétique.
vg() { LC_ALL=C sudo -n vgs --noheadings --units m --nosuffix -o "$1" vg_debian | tr -d ' ' | cut -d. -f1; }
