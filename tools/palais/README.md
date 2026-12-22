# Les modèles du palais

Scripts Blender 5.3 (sans fenêtre) qui fabriquent les fichiers de `public/palais/`.

    export PALAIS_WORK=/un/dossier/de/travail     # gros fichiers intermédiaires, hors du projet
    mkdir -p $PALAIS_WORK/{body,dragon}/out

| Dossier | Fabrique | Ordre |
|---|---|---|
| `emperor/` | l'empereur | `body.py`, `head.py`, `robe.py`, `export.py` avec `./bl.sh`, puis `node images.mjs` |
| `throne/` | dragons, nuages, trône | `bake.py`, `kit.py`, `clouds.py`, `art.py`, `seat_bake.py <taille> <échantillons>` avec `./bl.sh`, puis `node publish*.mjs` |

- L'empereur demande l'extension Blender MPFB et ses modèles de base, installés dans `$PALAIS_WORK/body/profile`.
- Une seule cuisson à la fois : deux en même temps saturent 16 Go de mémoire.
- `try_*.py`, `look.py`, `face.py`, `sheet.mjs` ne font que des images d'essai.
