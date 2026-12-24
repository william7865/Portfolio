# Le palais : une promenade en 3D comme page d'accueil

Date : 2026-12-22
Statut : à valider par William. Rien n'est construit avant son accord.
Point de départ : l'essai de la branche `spike/palais-3d` (page `/fr/palais`), validé par William.

Repères utilisés ci-dessous : **[William]** = demandé ou validé par lui ; **[choix]** = décidé par
Claude, à corriger si besoin. Un « écran » = la hauteur visible de la page.

## 1. Pourquoi

Le site actuel évoque la dynastie impériale par touches. William veut qu'on y **entre** :

- « quand on arrive on découvre ce monde avec une navigation qui est fluide et cohérente » [William]
- « il faut que ce soit immersif et qu'il y ait une personne utilisateur derrière » [William]

Lecture retenue de la deuxième phrase [choix, annoncé à William] : derrière l'écran il y a une vraie
personne. Elle peut être pressée, sur un téléphone, au clavier, ou là seulement pour le CV. Le décor
l'emporte dans le monde sans jamais la perdre, la bloquer ni la faire attendre.

L'essai a montré que l'arrivée, la grande salle et l'empereur qui vient s'asseoir fonctionnent. Il
manque ce que le visiteur vient chercher : les projets, les compétences, le parcours, le contact.

## 2. Buts

1. Un seul lieu continu, de la cour jusqu'au trône, sans coupure quand on avance en faisant défiler.
2. Tout le contenu du site a sa place dans le palais, à un endroit qui a du sens.
3. Projets, contact et CV accessibles en un geste depuis n'importe où, dès le premier écran.
4. La 3D des nouvelles pièces au niveau du trône, des dragons et de l'empereur actuels.

### Hors sujet

- Pas de déplacement libre (flèches, manette), pas de personnage à diriger.
- Pas de nouveau contenu : mêmes projets, technos, étapes et textes qu'aujourd'hui.
- Pas de changement à `/api/contact`, au tableau de bord, à la page cachée `master-scroll`.
- Pas de statistiques nouvelles (salles visitées, durée).

### Ce serait raté si

- on ne trouve pas un projet ou le formulaire en moins de 5 secondes ;
- il faut attendre une animation pour lire, cliquer ou écrire ;
- le défilement est bloqué ou détourné : la page doit toujours obéir à la molette, au doigt et au
  clavier (le léger lissage de l'essai, validé, est gardé) ;
- une pièce fait « jeu vidéo » ou souvenir de restaurant chinois : matières nobles, peu d'objets, lumière basse ;
- la 3D rame ou chauffe le téléphone au point de faire fuir.

## 3. Approches envisagées

| | Principe | Pour | Contre |
|---|---|---|---|
| **A. La promenade** (retenue) | Le défilement fait traverser chaque pièce dans l'ordre ; le menu y va directement | Rien à comprendre, on voit tout, un seul monde continu | Trajet plus long, deux pièces à construire |
| B. Les portes à ouvrir | On reste dans la grande salle et on clique sur une porte pour entrer | Sensation d'exploration | Beaucoup de visiteurs ne cliqueront pas et rateront les projets |
| C. Tout dans la grande salle | Projets et compétences accrochés le long de la salle | Le plus rapide à construire | On ne découvre rien de neuf en avançant, salle surchargée |

William a laissé le choix, à condition que ce soit immersif et pensé pour une vraie personne. A est la
seule qui donne la découverte à quelqu'un qui ne fait que défiler.

## 4. La visite

### Plan

```
                 trône (z −44)
        ┌──────────────┬───────────┐
        │      ▲       │           │
        │      └───────┤◄ sortie   │   cabinet
        │              │  z −33    │   du lettré
        │              │           │   (à droite)
 ┌──────┤ sortie ─────►│ entrée    │
 │galer.│ z −23        │ z −23     │
 │  ▲   │              └───────────┘
 │  │   │              │
 │  │   │              │
 │  └───┤◄ entrée      │
 └──────┤  z −8  ▲     │
        └────────┼─────┘
              porte (z 0)
                cour
```

On ne fait jamais demi-tour : la galerie longe la grande salle, on y entre par une porte et on en sort
par une autre, juste en face du cabinet. À la traversée, on aperçoit le trône au loin. Les portes
sont au milieu d'une travée, à la place d'une fenêtre (fenêtres à z = −3 − 5i, entre les colonnes), et
font 2,4 m de large ; le reste de la travée est fermé par un panneau. Les candélabres et les rayons de
lune de ces travées sont déplacés ou retirés.

### Étapes

| Étape | Menu / ancre | Longueur | Ce qu'on voit | Texte |
|---|---|---|---|---|
| Cour et porte | Accueil, `#accueil` | 3 écrans | L'arrivée actuelle, les portes s'ouvrent | Nom, métier, « Entrer dans le palais », Projets, Contact, CV |
| Grande salle | (aucun) | 1 | La nef jusqu'au trône | La présentation actuelle : « Je développe des applications web, du front au back… » |
| Galerie | Projets, `#projets` | 5,5 | Trois grandes peintures sur soie, éclairées l'une après l'autre | Un texte par projet, voir 5.1 |
| Traversée | (aucun) | 1,5 | La nef de côté, le trône au loin | (aucun) |
| Cabinet du lettré | Parcours, `#parcours` | 4 | Les sceaux des technos, puis le rouleau sur la table | Compétences puis parcours, voir 5.2 |
| Trône | Contact, `#contact` | 2 | L'empereur entre et s'assied, la feuille se déroule | Le formulaire, voir 5.3 |

Total : environ 17 écrans, au pas de marche de l'essai. Le rythme se juge à la première démonstration ;
les longueurs peuvent bouger, sans dépasser 18. Les ancres `#projets` et `#contact` existent déjà et
gardent leur nom.

### Règles de déplacement [choix]

- **Devant chaque chose à lire, la caméra s'arrête presque** pendant au moins 0,8 écran, sujet et texte
  entièrement visibles ensemble.
- La caméra ne tourne pas de plus de 90° en 0,6 écran, reste à hauteur d'yeux et ne traverse aucun mur.
- **« Entrer dans le palais »** fait marcher jusqu'à la grande salle. Molette, doigt ou clavier
  reprennent la main aussitôt.
- **Les liens du menu ne font pas traverser le palais au galop** : voile sombre, on est sur place, le
  voile se lève. Moins d'une seconde en tout.
- Remonter fait revenir sur ses pas.

## 5. Les pièces

### 5.1 La galerie

Pièce longue (environ 19 × 8 m, z −6 à −25), basse et sombre, qui contraste avec la grande salle.
Trois peintures horizontales (image d'environ 3,2 × 2 m) montées sur brocart dans un cadre doré, sur
le mur du fond ; plafond à poutres, parquet, quelques lanternes, un brûle-parfum, un banc. Chaque
peinture s'éclaire quand on arrive devant elle et retombe dans la pénombre ensuite.

Ordre : ForkMap (2026), MatchFit (2024), Restaurant SPA (2024) : le plus récent d'abord [choix].

À côté de chaque peinture : nom, une ligne de description, année, et un bouton **« Voir le projet »**.
Cliquer la peinture fait la même chose. La fiche s'ouvre par-dessus la page :

- image, caractère chinois, nom, description, année, rôle, technos (données de `projects.json`) ;
- boutons « Voir la démo » et « Voir le code » seulement s'ils existent ;
- précédent / suivant ;
- se ferme par la croix, Échap, un clic à côté ou le bouton retour du navigateur ; on se retrouve au
  même endroit, sur le bouton de départ. Une adresse `#projet-forkmap` ouvre la fiche directement.

Images : ForkMap photographiée par Claude depuis la démo, avec la mention « © OpenStreetMap ».
MatchFit et Restaurant SPA : captures à envoyer par William. **Sans elles, une peinture à l'encre sur
le thème du projet les remplace** ; le travail n'attend pas, et changer l'image plus tard ne demande
que de remplacer un fichier.

### 5.2 Le cabinet du lettré

Pièce plus petite et intime (environ 13 × 8 m, z −21,5 à −34,5) : fenêtre ronde sur la lune, étagères de
rouleaux, grande table laquée avec pinceaux, pierre à encre et lampe. Deux temps :

1. **Compétences.** Un présentoir de sceaux en pierre, quatre rangées, une par famille (面 Frontend,
   骨 Backend, 庫 Base de données, 具 Outils). Les 20 technos sont gravées sur la face des sceaux, et
   listées en texte par famille à côté. Le niveau sur 5 et la date restent sur la version simple :
   ici, seulement les noms [choix].
2. **Parcours.** Sur la table, un rouleau se déroule au fil du défilement et le pinceau y trace une
   ligne. Les quatre étapes (Webdentiste, HORIBA, Arcsolu, Efrei) s'affichent en texte l'une après
   l'autre, la plus récente d'abord, et restent affichées. Dessous : l'heure de Paris du site actuel et
   « CV (PDF) ».

### 5.3 Le trône

L'arrivée, la marche de l'empereur et le rapprochement de l'essai sont gardés [William].

- Une feuille se déroule sur le côté de l'écran, l'empereur restant visible. Sur téléphone, elle commence
  dans la moitié basse et monte par-dessus la vue quand on fait défiler : jamais de petite fenêtre qui
  défile dans la page. Elle porte **le vrai formulaire actuel** : mêmes champs, contrôles, messages
  d'erreur et envoi.
- **Le formulaire n'attend jamais l'empereur.** Il lui faut 9 secondes pour entrer et s'asseoir : il se
  met en marche pendant qu'on approche, et la feuille s'ouvre au plus tard 1,5 seconde après l'arrivée,
  même s'il marche encore. En venant du menu, il est déjà assis et la feuille ouverte.
- **Dès qu'un champ est actif, la vue ne bouge plus**, sur ordinateur comme sur téléphone ; le
  rapprochement final attend.
- Message envoyé : le sceau 林 tombe sur la feuille avec le gong déjà utilisé, puis le message de
  confirmation actuel. En cas d'échec, le texte saisi reste là.
- Ce qui est tapé est conservé si l'on se promène puis revient.
- Sous la feuille, le pied de page actuel (CV, GitHub, LinkedIn, sceau cliquable) et « Revenir à la porte ».

## 6. La personne derrière l'écran

**La page est un vrai document ; la 3D la suit.** C'est la décision technique centrale. Chaque étape est
une section HTML ordinaire, à sa place dans la page, avec ses titres, textes, liens et formulaire. La 3D
est un fond fixe qui lit la position de défilement. Google, les lecteurs d'écran, la touche Tab, la
recherche dans la page, les ancres, le bouton retour et le clavier du téléphone marchent donc
normalement. Un élément qui reçoit le focus est toujours visible, et la caméra le rejoint. Rien
d'essentiel n'est écrit seulement dans la 3D.

- **Arrivée** : image du palais et texte tout de suite, comme dans l'essai ; liens cliquables avant la 3D.
- **Menu** toujours visible : Accueil, Projets, Parcours, Contact, CV. Mots simples ; les noms des lieux
  sont dans les titres. En bas de l'écran sur téléphone, avec des zones d'au moins 44 px.
- **Lisibilité** : contraste d'au moins 4,5:1 sur chaque texte, quelle que soit la vue derrière.
- **Téléphone** : sujet dans la moitié haute, texte dans la moitié basse ; un texte long (parcours,
  formulaire) monte par-dessus la vue en défilant.
- **Mouvement réduit** (réglage du système) : pas de marche. Une vue fixe par étape, fondu court entre
  deux ; empereur déjà assis.
- **Langue** : changer FR/EN garde l'étape où l'on est.
- **Son** : comme dans l'essai. Rien avant un clic sur « Entrer dans le palais » ; le bouton pour couper
  le son reste en haut à droite et son réglage est retenu.

### Quand la 3D n'est pas possible

**On reste sur la même page** [choix] : l'image fixe de chaque étape prend la place de la 3D, tous les
textes, liens et le formulaire marchent pareil. C'est le cas quand l'appareil n'a pas WebGL2, quand la 3D
ne se charge pas ou s'arrête en route, et quand l'économie de données est activée (avec, dans ce dernier
cas, un bouton « Afficher en 3D »). Aucune redirection automatique : les robots de Google n'affichent pas la
3D, et les renvoyer vers une autre page risquerait de faire sortir l'accueil des résultats.

**Le site actuel est conservé** à l'adresse `/fr/simple` et `/en/simple`, pour qui le préfère :

- lien « Version simple » sur le premier écran et dans le pied de page, à la même ancre ; lien « Voir le
  palais » dans l'autre sens ;
- seules retouches : ce lien et l'ancre `#parcours`, qui n'y existe pas encore ;
- non proposé aux moteurs de recherche ; mêmes fichiers de données et de textes que le palais ;
- image durablement saccadée (moins de 20 images/s pendant 5 s au réglage le plus bas) : petite
  proposition discrète d'y passer. Jamais imposé.

## 7. Contraintes

- Next.js 15, React 19, three 0.187 et les bibliothèques déjà installées ; aucune dépendance nouvelle.
- La grande salle, le trône, les dragons et l'empereur validés ne changent pas d'aspect.
- Modèles des pièces faits dans Blender avec la chaîne de l'essai (sculpture, version légère, cuisson,
  fichier `.bin` et images webp, version `-low` pour téléphone).
- Pas de nouvelle variante de matière à la volée : nombre de lumières constant (elles sont déplacées
  et baissées), objets répétés dessinés ensemble, matières de `std()` et `cutout()`. C'est ce qui tient
  le démarrage à 3-4 secondes.
- Nouveaux caractères chinois : relancer `npm run fonts:hanzi` (un test le vérifie).
- Textes nouveaux en français et en anglais dans `messages/*.json`. Ton du site : pas de discours de
  recrutement, pas de phrases d'ambiance creuses.

### Seuils à tenir

Mesurés sur le Mac de William, sur la version de production. Le téléphone de William sert de juge pour le
mobile : visite sans à-coup gênant, et appareil qui ne devient pas brûlant.

| | Seuil | Essai actuel |
|---|---|---|
| 3D prête, première visite | 4 s | 3,4 à 3,7 s |
| 3D prête, visite suivante | 1,5 s | environ 1,1 s |
| Fluidité, partout sur le trajet | 40 images/s, aucune image de plus de 50 ms | 41 à 59, 35 ms au pire |
| Téléchargé avant l'ouverture, ordinateur / téléphone | 6 / 4,7 Mo | 5,8 / 4,5 Mo |
| Ajouté par les deux pièces, ordinateur / téléphone | 3 / 1,8 Mo | |

Les pièces se chargent en arrière-plan **après** l'ouverture, sans à-coup, et ne sont dessinées que
lorsqu'on en est proche. Si l'on y va avant qu'elles soient prêtes, l'image fixe de la pièce s'affiche
avec ses textes, et la 3D prend le relais.

## 8. Construction

Le code de l'essai sert de base mais est remis au propre : `world.ts` (plus de 1 000 lignes) est découpé
par pièce, lumières à part, et le lien « défilement → étape → position sur le trajet » est isolé dans un
module sans 3D, testable. Les scripts Blender, aujourd'hui dans un dossier temporaire, entrent dans le
projet (`tools/palais/`) pour pouvoir refaire un modèle ; les fichiers de travail lourds n'y entrent pas.

Tout premier geste : créer la branche `feat/palais` à partir de l'essai, y enregistrer l'essai (rien n'est
encore dans git) et y copier les scripts Blender, qu'un redémarrage du Mac pourrait effacer. Sources :
`body/scripts` et `dragon/scripts` dans `/private/tmp/claude-501/s/558442851773/scratchpad/`.

Chaque étape se termine par une démonstration à William avant la suivante :

1. **La structure** : page-document, trajet complet, menu, textes de toutes les étapes, formulaire en
   état de marche ; galerie et cabinet en volumes simples. On juge le rythme, **sur ordinateur et sur le
   téléphone de William**, avant de sculpter. Le téléphone ouvre la page servie par le Mac, sur le même
   Wi-Fi : rien n'est mis en ligne.
2. **La galerie**, avec la fiche projet.
3. **Le cabinet.**
4. **La feuille et le sceau** au trône.
5. **La bascule et les finitions** : le palais devient l'accueil, création de `/simple`, `/palais` renvoie
   vers l'accueil, images fixes, mouvement réduit, poids et fluidité.

Chaque étape est enregistrée sur la branche `feat/palais`, sur le Mac. Rien n'est envoyé en ligne, publié
ni proposé en PR sans que William ait vu le résultat et donné son accord.

### Vérifications

- Tests automatiques : défilement → étape ; chaque ancre mène à la bonne étape ; le trajet ne traverse
  aucun mur et respecte la limite de rotation ; textes présents dans les deux langues ; chaque projet a
  une image ou une peinture ; les tests actuels passent toujours.
- Dans un vrai navigateur, ordinateur et téléphone simulé, FR et EN : visite complète, menu, fiche et
  bouton retour, clavier seul, formulaire (réussite et échec, sans envoyer de vrai message), mouvement
  réduit, 3D absente, 3D interrompue ; aucune erreur dans la console.
- **À faire par William**, car impossible à vérifier d'ici : le palais sur son téléphone à chaque
  démonstration, et le son une fois avant la mise en ligne.

## 9. Laissé au constructeur

Noms et découpage exacts des fichiers ; dimensions et objets de détail des pièces ; courbes de la caméra ;
côté où se place chaque texte ; dessin de la fiche, de la feuille et des peintures à l'encre ; façon de
détecter le clic sur une peinture ; ordre de chargement ; traduction anglaise des quelques textes nouveaux.

## 10. Modification du 23/12/2026 : la grande salle devient la scène de la vidéo

Demande de William : la scène de nuit dès l'entrée, « exactement pareil » que la vidéo Douyin qu'il a envoyée,
du début à la fin. Ce qui suit remplace le trône tel que décrit en 4 et 5.3.

- **La salle** : un seul grand lieu bleu nuit derrière la porte, à ciel ouvert, entre deux rangées de colonnes et
  de tissus, avec l'empereur géant déjà assis au fond. Son arrivée à pied disparaît (elle reste dans git).
- **La scène** : elle démarre à quelques pas de l'entrée et dure 33 secondes, en un seul plan derrière la silhouette
  d'un visiteur : le dragon, la cour prosternée qui part en cendres, l'éclair, l'enfant qui rejoint l'homme.
  Images, cadrage et minutage suivent la vidéo (`lib/palais/film.ts`, `lib/palais/night.ts`).
- **La navigation** : « Passer la scène » ou Échap la termine ; remonter la page la quitte, et elle rejoue au retour ;
  vue ou passée, elle ne revient plus. Un lien direct vers une pièce ne la déclenche pas. Mouvement réduit : l'image
  finale, sans la scène.
- **Les deux pièces** gardent leur décor ; on y passe entre les tissus de la salle, qui s'écartent.
- **La lettre** : au pied des marches, l'empereur donne la parole, puis la feuille se déroule.
- **Rien ne vient du jeu ni de la vidéo** : modèles, textures et sons sont faits pour ce site. Dans les paroles, le nom
  du personnage est remplacé par Lin.

**Suite, le 23/12/2026** : William demande de reprendre les deux salles, dans la nuit bleue de la grande, et le dessin du
personnage du milieu, « que ce soit bien du détail à la fin ».

- **L'homme à la cape** est un vrai corps habillé de tissus simulés (cape, manteau, plaques, ceinture, fourreau), avec ses
  cheveux mèche à mèche et sa démarche ; sa pose, sa silhouette et ses éclairs sont ceux de la vidéo. L'enfant et le vieux
  serviteur sont refaits de la même façon. Le géant garde sa pose ; ses habits, son bonnet et son visage gagnent en détail.
- **Aux pieds du géant**, là où finit la visite, on voit ce que le film laisse dans le noir : une dalle de marbre sculptée,
  un plafond à caissons, des dragons sur le trône, des brûle-parfums, des toits et des fenêtres au loin. Pendant le film,
  on n'en devine que ce que montre la vidéo.
- **Le film se rapproche encore de la vidéo** : caméra recalée image par image, taille du géant, marches en rangs de traits
  clairs, brume plus pâle à gauche, couleurs du ciel et des tapis bleus. L'homme et l'enfant y sont presque noirs, comme dans
  la vidéo : leurs détails se voient de près et dans la lumière de l'éclair.
- **Relecture sévère, image par image** : les colonnes restent droites (la caméra décale son image au lieu de se pencher),
  l'homme pèse sur ses pas et son buste monte et descend comme dans la vidéo, les éclairs sont des traits fins dans une brume
  déchirée, un anneau de feu entoure le géant de 15,7 à 18,9 s, la cour prosternée a le dos rond et les bras posés sur le tapis.
- **Pendant la scène, au doigt et au clavier** : balayer vers l'avant ou presser les touches de défilement ne l'interrompt plus ;
  revenir en arrière la quitte. Au clavier, « Passer la scène » reçoit la position, puis la rend aux mots de la salle.
- **Les deux pièces** : rideaux sans accroc, paravent qui ne brille plus, calligraphies nettes, fleurs de prunier à pétales
  ronds et à étamines.
- **Mouvement réduit** : plus rien ne bouge de soi-même, ni tissus, ni brume, ni cheveux.
- **Ajouts qui ne sont pas dans la vidéo** : le dragon brodé et la doublure rouge de la cape, l'ourlet brodé de l'enfant, et
  toute la vue finale aux pieds du géant.

Mesuré sur le Mac de William : 60 images/s pendant toute la visite ; aucune image noire (film et vue finale, ordinateur et
taille téléphone) ; 5,6 Mo sur ordinateur et 4,3 Mo sur téléphone pour la page et la grande salle, puis 2,9 Mo et 2,1 Mo
pour les deux pièces, qui arrivent pendant la marche. L'objectif de 1,8 Mo sur téléphone reste à l'étape 5.

### La lettre à l'empereur (étape 4, « le formulaire est à revoir »)

Remplace la feuille claire décrite en 5.3 ; champs, contrôles et envoi restent les mêmes.

- **Une lettre de la cour** : encre d'or sur papier indigo, montée sur soie à nuages entre deux rouleaux de laque. Elle se
  déroule après la phrase de l'empereur. Le papier crème jurait avec la salle bleue.
- **Rien ne bouge** : ce qui ne va pas s'écrit à côté du nom du champ, et la lettre garde sa hauteur dans tous les états
  (elle ne grandit que si le message dépasse quatre lignes). Pour un message trop court, elle dit combien de caractères manquent.
- **Le sceau** : il vient au-dessus de la lettre pendant l'envoi, tombe avec le gong et laisse l'empreinte 林. La lettre reste
  lisible, et l'on peut en écrire une autre. En cas d'échec, le texte reste là et LinkedIn est proposé.
- **Sous la lettre** : sceau cliquable, CV, GitHub, LinkedIn et « Revenir à la porte ». Sur téléphone ce dernier est laissé au
  menu du bas, qui y mène déjà. Le pied de page commun est caché dans le palais.
- Le brouillon est gardé quand on se promène ou qu'on change de langue. Mouvement réduit : pas de sceau qui tombe, seule
  l'empreinte apparaît.
- L'accueil actuel garde son formulaire et son décor ; les deux partagent les mêmes règles (`lib/letter.ts`, `useLetter.ts`).
- **Toutes les tailles** : vérifié de 320 × 568 à 2560 × 1440, téléphone couché et tablette compris. Une lettre étroite se règle
  sur sa propre largeur ; sur un très grand écran, tous les textes grandissent avec l'image.

### Performances (« y a des trucs à optimiser ? »)

Mesuré avant et après sur le Mac de William, version de production ; le téléphone est simulé.

| | Avant | Après |
|---|---|---|
| Le parcours (14,3 à 14,85), triangles par image | 3,07 M | 0,74 M |
| Le parcours, images par seconde | 45 | 60 |
| La porte, triangles par image | 1,97 M | 1,38 M |
| Téléchargé, ordinateur / téléphone (pièces comprises) | 7,0 / 5,0 Mo | 5,7 / 3,7 Mo |
| Téléphone en 4G moyenne : avant l'ouverture, prêt en | 4,4 Mo, 6,2 s | 3,3 Mo, 5,6 s |
| Téléphone immobile, images dessinées par seconde | 61 | 33 environ |

- **Au bureau**, la grande salle n'est plus dessinée dans les reflets, où on ne la voit pas.
- **Les pagodes de la ville**, vues de loin, ont des toits plus simples.
- **Les six modèles de la grande salle** sont compressés sans perte (`tools/palais/pack.mjs`), et la pierre du sol passe en WebP.
- **Au repos** (`lib/palais/rest.ts`), deux secondes après le dernier pas et une fois la netteté fixée, un téléphone dessine
  moitié moins ; en mouvement réduit, une image par seconde. Le premier geste relance tout.
- **La netteté** qui s'est révélée trop lourde n'est retentée qu'à l'arrêt : chaque baisse coûte 50 à 85 ms. Il en reste
  une, au plus fort de la porte, qui reste la vue la plus lourde.
- **Cache long** : les fichiers du palais sont servis à l'adresse `/palais-1/` et gardés un an par le navigateur. Quand un fichier de `public/palais` change, un test échoue tant que le numéro n'a pas augmenté (`lib/palais/files.ts`).

### L'arrivée ne s'arrête plus (« y a un petit temps d'attente, c'est voulu ? »)

- **L'image du début avance** dès la première seconde ; la 3D reprend au même endroit et à la même allure, quelle que soit la
  forme de la fenêtre. Avant, l'image restait figée 2,5 s, puis la caméra partait si doucement qu'on ne voyait rien pendant 2 s.
- **La descente** dure 6,5 s au lieu de 7,5.
- **Les modèles se demandent plus tôt** (`lib/palais/ahead.ts`), juste après le code de la 3D : 0,5 à 1,5 s de moins sur une
  connexion lente. Rien avec l'économie de données.

### La fiche d'un projet (étape 2, reste)

- **Un rouleau** du même papier que la lettre, qui se déroule depuis le milieu ; sur téléphone il est suspendu et les textes
  passent sous l'image. Il s'ouvre par « Voir le projet », par la peinture elle-même ou par son adresse (`#projet-forkmap`).
- Projet suivant et précédent par les boutons ou les flèches. La croix, Échap, un clic à côté et le bouton retour ferment, et
  l'on se retrouve au même endroit.
- **Images** : ForkMap photographiée depuis sa démo (`public/projets/`, une ligne dans `lib/palais/content.ts` pour en ajouter) ;
  MatchFit et Restaurant SPA gardent leur peinture en attendant des captures.
- **Trois lignes par projet**, tirées de ce que ForkMap montre et du README de MatchFit, à valider par William. Rien pour
  Restaurant SPA : ni dépôt ni démo.

### Sans la 3D, version simple et bascule (étape 5)

- **Le palais est l'accueil** (`/fr`, `/en`). `/palais` y renvoie et garde l'ancre. L'image de partage montre le palais.
- **Sans 3D**, une image par texte, large et debout (`public/palais/stills/`, 16 fichiers, 44 à 165 Ko, prises dans le palais en
  mouvement réduit). Seules celles où l'on arrive sont chargées, plus la suivante. Quatre raisons : pas de WebGL2 ; WebGL2 calculé
  par le processeur ; économie de données ; choix du visiteur. Dans les trois dernières, « Afficher en 3D ». Rien de la 3D n'est
  alors téléchargé.
- **Appareil trop lent** : moins de 20 images/s pendant 10 s (5 s environ pour descendre au réglage le plus bas, puis 5 s). On
  propose alors « Continuer en images », sur place, plutôt que la version simple : le visiteur reste où il est, et les images
  pèsent moins que les vidéos de l'ancien accueil. Proposé une fois, jamais imposé, retenu au changement de langue.
- **Version simple** (`/fr/simple`, `/en/simple`) : l'ancien accueil tel quel, plus l'ancre `#parcours` et le lien « Voir le
  palais ». D'une version à l'autre, on reste à la même partie. Non indexée.
- **Panne en route** : la visite continue en images, au même endroit, avec « Afficher en 3D » pour réessayer.
- **« Entrer dans le palais » pressé avant que la 3D soit prête** : la scène de la grande salle se joue quand elle arrive. Sans
  scène (images, mouvement réduit, déjà vue), la marche s'arrête aux mots de la salle.
- **Bouton retour** : un lien simple vers une partie de la page (`#projets`) laisse dans l'historique une étape que Next ignore ;
  `components/system/HashSteps.tsx` la complète, sinon revenir d'une autre page changeait l'adresse sans changer la page.

### L'ancien accueil est retiré (24/12/2026, demandé par William)

La version simple (`/fr/simple`, `/en/simple`) n'existe plus : pages, sections, vidéos (`public/scenes`, 23 Mo), styles et textes
sont enlevés, et ces adresses renvoient au palais. Tout reste dans l'historique git (dernière version : `616dbbb`). Sans la 3D, on a
toujours le palais en images. Ce que les sections 5, 6 et 8 disent de la version simple ne vaut donc plus.
