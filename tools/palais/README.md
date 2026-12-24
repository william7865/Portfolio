# Les modèles du palais

Scripts Blender 5.3 (sans fenêtre) qui fabriquent les fichiers de `public/palais/`.

    export PALAIS_WORK=/un/dossier/de/travail     # gros fichiers intermédiaires, hors du projet
    mkdir -p $PALAIS_WORK/{body,dragon}/out

| Dossier | Fabrique | Ordre |
|---|---|---|
| `emperor/` | l'empereur de la grande salle | sa tête et ses mains : `body.py`, `walk.py`, `head.py`, `robe.py 0 99 r mass=.6 bend=2 sfric=.5 drop=.6`, `export.py r 48` avec `./bl.sh`, puis `node images.mjs` ; ses habits, simulés assis : `./bl.sh tunic.py` ; enfin `giant.py` réunit le tout (commande en tête du fichier) |
| `court/` | ceux qui éclairent l'allée (reprend le corps et la robe de l'empereur) | `body.py`, `faces.py`, `robe.py 0 99 c mass=.6 bend=2 sfric=.5 drop=.55`, `export.py c` avec `./bl.sh`, puis `node atlas.mjs`, et `stand.py` ne garde que la pose debout |
| | la cour prosternée de la grande salle | `./bl.sh kneel.py $PALAIS_WORK/kneel.bin`, puis `node ../pack.mjs $PALAIS_WORK/kneel.bin ../../../public/palais/kneel.bin` |
| `throne/` | dragons, nuages, le dragon brodé de la cape et celui de la dalle de marbre | `python3 skin.py $PALAIS_WORK/dragon/out/skin.raw`, `python3 clouds.py $PALAIS_WORK/dragon/out/clouds.raw`, puis avec `./bl.sh` : `bake.py <taille> <échantillons>`, `kit.py`, `art.py tall <largeur> <échantillons>`, `art.py round <largeur> <échantillons>`, `sewn.py`, `slab.py 664 64` ; enfin `node publish.mjs && node publish-kits.mjs`, dans cet ordre (le second réécrit les images du dragon, plus légères) |
| `letter/` | la lettre du contact : le sceau d'or, le rouleau de laque, le papier indigo, l'usure de l'empreinte | `./bl.sh letter.py 128`, puis `node publish.mjs` ; le dragon du sceau est celui de la dalle (`throne/coiled.py`) |
| `rooms/` | la galerie et le cabinet du lettré, avec leur lumière | voir plus bas |
| `visitor/` | ceux qu'on suit dans la grande salle | voir plus bas |

- L'empereur demande l'extension Blender MPFB et ses modèles de base, installés dans `$PALAIS_WORK/body/profile`.
- `emperor/drape.py` : ce que les habits assis et la cour prosternée ont en commun (corps, tissu, export).
- Le reste de la grande salle (colonnes, tissus, trône et plafond, brûle-parfums, toits au loin, dragon) est dessiné par
  le site lui-même : `components/palais/rooms/`.
- Une seule cuisson à la fois : deux en même temps saturent 16 Go de mémoire.
- `try_*.py`, `look.py`, `face.py`, `sheet.mjs` ne font que des images d'essai.
- `tight.mjs` tasse les fichiers écrits par Blender, sans rien perdre ; `pack.mjs` le fait pour un seul fichier ; `lib/palais/unpack.ts`
  les relit. Tous les `.bin` de `public/palais/` sont tassés.

## Les deux salles

    mkdir -p $PALAIS_WORK/rooms/{out,models,wood}

1. Déposer dans `models/` les meubles de [Poly Haven](https://polyhaven.com) (CC0, format glTF 2K, un dossier
   par modèle) : `chinese_console_table`, `chinese_chandelier`, `chinese_cabinet`, `chinese_armchair`,
   `chinese_screen_panels`, `antique_ceramic_vase_01`, `chinese_stool`, `chinese_tea_table` ; dans `wood/`
   les images 2K de `dark_wood`.
2. `node atlas.mjs` : une seule image pour tous ces meubles.
3. `./bl.sh night.py`, `./bl.sh paintings.py` (une peinture par nom : `map`, `vigour`, `feast`).
4. `./bl.sh gallery.py bake 1536 160`, puis `./bl.sh study.py bake 1536 160`.
5. `node publish.mjs` écrit `public/palais/rooms/`.

`gallery.py trial` et `study.py trial` donnent des images d'essai, vues comme par le visiteur. `kit.py` contient les
formes (moulures, treillis, volutes, bambous), `room.py` les matières et la cuisson de la lumière, `pieces.py`
ce que les deux salles ont en commun. Ce qui bloque le passage est recopié dans `FURNITURE` (`lib/palais/rooms.ts`).

## Ceux qu'on suit : l'homme à la cape, l'enfant, le vieux serviteur

    mkdir -p $PALAIS_WORK/visitor/out
    cd tools/palais/visitor
    ../emperor/bl.sh ../visitor/body.py                 # et de même pour les suivants

- **L'homme** : `body.py`, `clothes.py coat`, `clothes.py skirt`, `clothes.py sleeves`, `clothes.py cloak`, `gear.py`,
  `hair.py`, puis `pack.py` et `pack.py low` (la version du téléphone).
- **L'enfant et le serviteur** : `child.py body`, `child.py clothes`, `child.py hair`, `servant.py`, puis `companions.py`
  et `companions.py low`.
- `node publish.mjs` écrit `visitor.bin`, `companions.bin` et leurs versions légères dans `public/palais/`.

Les corps viennent de MPFB, comme celui de l'empereur. Les habits sont de vrais tissus, simulés sur ces corps ; chaque
script refait seulement son morceau (une à cinq minutes). `pack.py` et `companions.py` calculent aussi ce que chaque
point voit des lumières de la salle : le site n'a plus qu'à les allumer. `look.py` donne des images d'essai.
Côté site : `rooms/visitor.ts` et `rooms/wear.ts` (l'homme), `strands.ts` (les cheveux), `rooms/companions.ts` (les deux
autres), `lib/palais/gait.ts` et `lib/palais/steps.ts` (la démarche de l'homme et les pas de l'enfant, au rythme du film).
