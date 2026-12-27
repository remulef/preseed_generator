Générateur et validateur de preseed pour Debian 13 (trixie). Site 100 % statique :
rien n'est exécuté côté serveur, le preseed ne quitte jamais le navigateur.

- `index.html` : formulaire → preseed en direct, vérifié à chaque modification ; zone pour vérifier un preseed existant
- `lint.js` : validateur (syntaxe, dictionnaire officiel, réponses indispensables, recette partman)
- `schema.js` : dictionnaire généré — questions des udebs de l'installeur + example-preseed.txt officiel
- `tools/build-schema.py` : régénère `schema.js` (à relancer à chaque version de Debian)
- `test-preseed.sh` : test réel dans QEMU (fenêtre, ou `HEADLESS=1` avec détection de blocage par captures d'écran et vérification SSH)
- `tests/` : preseeds de référence + `tests/run.sh`, `tests/site-smoke.sh` (serveur) (installe chacun, vérifie disques/LVM/sudo en SSH, bilan OK/ÉCHEC)
- `tools/lint.js` : le validateur en ligne de commande (`node tools/lint.js preseed.cfg`, code 1 si erreur)

```bash
python3 -I tools/build-schema.py trixie amd64   # ~2 min, échoue si le dictionnaire est incomplet
./test-preseed.sh ~/Downloads/preseed.cfg 20G   # installe puis démarre la VM
DISKS=3 ./test-preseed.sh preseed.cfg 20G     # 3 disques virtuels (LVM sur n disques)
WATCH=1 tests/run.sh                          # tous les tests, fenêtre QEMU pour suivre (~30 min chacun)
./test-preseed.sh --boot                        # redémarre la VM installée (ssh -p 2222 user@localhost)
```

Niveaux du validateur : ❌ erreur = l'installeur va s'arrêter ou la ligne est invalide ;
⚠ avertissement = douteux mais pas forcément faux (le dictionnaire n'est pas exhaustif) ; ℹ information.

## Mise en ligne

Le serveur ne fait que livrer des fichiers : tout le calcul (génération, validation) se fait
dans le navigateur, rien n'est envoyé. Fichiers servis (7), et rien d'autre (liste explicite dans
`deploy/Dockerfile`) : `index.html app.js i18n.js style.css lint.js schema.js test-preseed.sh`.

```bash
podman compose -f deploy/compose.yaml up -d --build   # écoute sur 127.0.0.1:8080
```

- Caddy, sans API d'administration, GET/HEAD uniquement (405 sinon), pas de liste de fichiers ;
  délais courts contre les connexions lentes, en-têtes limités à 8 Ko.
- CSP stricte : uniquement les scripts et styles du site, aucune requête réseau, pas d'iframe.
  Ne jamais remettre de `<script>` ou de `style=""` dans le HTML : ils seraient bloqués.
- Image `scratch` : le seul binaire est Caddy (pas de shell, curl, wget, nc ni apk).
- Conteneur en lecture seule, utilisateur `nobody`, aucune capability, 64 Mo / 64 processus.
- Mises à jour : changer la version de Caddy dans `deploy/Dockerfile` et reconstruire (`--pull`).
- TLS : à terminer sur le reverse proxy devant (Traefik, Caddy, OPNsense…), qui transmet en HTTP
  vers 127.0.0.1:8080.

## Airgap

- **Le site** fonctionne sans Internet : aucune requête externe. Chaque release fournit
  `preseed-site-vX.tar.gz` (les fichiers, pour n'importe quel serveur web) et
  `preseed-site-image-vX.tar.gz` (l'image, à charger avec `podman load -i …`), avec `SHA256SUMS`.
- **Le preseed** : « Source des paquets » → « Aucun réseau : DVD/BD complet » installe tout depuis
  l'ISO DVD-1 (pas de miroir, pas de mises à jour). Avec un miroir interne (Nexus, Artifactory,
  apt-cacher-ng…), garde « Miroir HTTP », mets son hôte (port permis) et son répertoire, **et** le miroir
  de sécurité : l'installeur y ajoute toujours `/debian-security`, donc `apt-cache.lan:3142/security.debian.org`
  donne `http://apt-cache.lan:3142/security.debian.org/debian-security`. Sans lui, la sécurité part sur Internet.
- **Le test** :
  ```bash
  ISO=debian-13.x.x-amd64-DVD-1.iso AIRGAP=1 ./test-preseed.sh preseed.cfg 40G   # VM coupée d'Internet
  NETBOOT_DIR=./netboot ./test-preseed.sh preseed.cfg                            # netboot déjà copié, miroir interne
  DVD_ISO=…/DVD-1.iso tests/run.sh t5-airgap-dvd
  tests/run.sh t6-mirror        # miroir APT interne : conteneur apt-cacher-ng, VM sans autre accès réseau
  tests/run.sh t8-hashed        # mots de passe hachés ($6$ de la page, $y$ de mkpasswd) : /etc/shadow + vraie connexion su
  tests/iso-test.sh debian-13.x.x-amd64-netinst.iso    # teste la bulle « injecter dans une ISO » (UEFI=1 aussi)
  ```

## CI/CD (GitHub Actions)

- `ci.yml`, à chaque push et PR : validateur sur `tests/*.cfg`, shellcheck, construction de l'image
  et `tests/site-smoke.sh` (fichiers servis, refus, en-têtes, slowloris). Sur `main` : image publiée
  sur `ghcr.io/<compte>/<dépôt>:latest`. Sur une étiquette `v*` : release avec les archives airgap.
- `qemu.yml`, à la demande et chaque lundi : les 5 installations réelles en parallèle (KVM), et la
  bulle « injecter dans une ISO » (commandes lues dans la page, ISO démarrée en BIOS et en UEFI).
- `dependabot.yml` : une PR à chaque nouvelle version de Caddy et des actions.

Anciens fichiers (Debian 12) : `form.html`, `preseed.cfg.j2`.
