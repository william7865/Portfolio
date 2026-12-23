# Les modèles du palais

Scripts Blender 5.3 (sans fenêtre) qui fabriquent les fichiers de `public/palais/`.

    export PALAIS_WORK=/un/dossier/de/travail     # gros fichiers intermédiaires, hors du projet
    mkdir -p $PALAIS_WORK/{body,dragon}/out

| Dossier | Fabrique | Ordre |
|---|---|---|
| `emperor/` | l'empereur de la grande salle | sa tête et ses mains : `body.py`, `walk.py`, `head.py`, `robe.py 0 99 r mass=.6 bend=2 sfric=.5 drop=.6`, `export.py r 48` avec `./bl.sh`, puis `node images.mjs` ; ses habits, simulés assis : `./bl.sh tunic.py` ; enfin `giant.py` réunit le tout (commande en tête du fichier) |
| `court/` | ceux qui éclairent l'allée (reprend le corps et la robe de l'empereur) | `body.py`, `faces.py`, `robe.py 0 99 c mass=.6 bend=2 sfric=.5 drop=.55`, `export.py c` avec `./bl.sh`, puis `node atlas.mjs`, et `stand.py` ne garde que la pose debout |
| | la cour prosternée de la grande salle | `./bl.sh kneel.py public/palais/kneel.bin` |
| `throne/` | dragons, nuages | `bake.py`, `kit.py`, `clouds.py`, `art.py` avec `./bl.sh`, puis `node publish*.mjs` |
| `rooms/` | la galerie et le cabinet du lettré, avec leur lumière | voir plus bas |

- L'empereur demande l'extension Blender MPFB et ses modèles de base, installés dans `$PALAIS_WORK/body/profile`.
- `emperor/drape.py` : ce que les habits assis et la cour prosternée ont en commun (corps, tissu, export).
- Le reste de la grande salle (colonnes, tissus, trône, dragon, silhouettes) est dessiné par le site lui-même.
- Une seule cuisson à la fois : deux en même temps saturent 16 Go de mémoire.
- `try_*.py`, `look.py`, `face.py`, `sheet.mjs` ne font que des images d'essai.

## Les deux salles

    mkdir -p $PALAIS_WORK/rooms/{out,models,wood}

1. Déposer dans `models/` les meubles de [Poly Haven](https://polyhaven.com) (CC0, format glTF 2K, un dossier
   par modèle) : `chinese_console_table`, `chinese_chandelier`, `chinese_cabinet`, `chinese_armchair`,
   `chinese_screen_panels`, `antique_ceramic_vase_01`, `chinese_stool`, `chinese_tea_table` ; dans `wood/`
   les images 2K de `dark_wood`.
2. `node atlas.mjs` : une seule image pour tous ces meubles.
3. `./bl.sh night.py`, `./bl.sh paintings.py` (une peinture par nom : `map`, `vigour`, `feast`), `./bl.sh lantern.py 1`.
4. `./bl.sh gallery.py bake 1536 160`, puis `./bl.sh study.py bake 1536 160`.
5. `node publish.mjs` écrit `public/palais/rooms/`.

`gallery.py trial` et `study.py trial` donnent des images d'essai, vues comme par le visiteur. `kit.py` contient les
formes (moulures, treillis, volutes, bambous), `room.py` les matières et la cuisson de la lumière, `pieces.py`
ce que les deux salles ont en commun. Ce qui bloque le passage est recopié dans `FURNITURE` (`lib/palais/rooms.ts`).
