# Le palais, étape 1 : la structure

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/fr/palais` et `/en/palais` font la visite complète (porte, grande salle, galerie, cabinet, trône) avec tout le contenu et le formulaire en état de marche ; galerie et cabinet sont encore en volumes simples.

**Architecture:** La page est un vrai document : une section HTML par étape, dont la hauteur est un nombre d'écrans. Un module sans 3D (`lib/palais/`) traduit le défilement en `u`, le nombre d'écrans parcourus, puis `u` en position et direction du regard. La 3D, fond fixe, ne lit que `u`.

**Tech Stack:** Next.js 15, React 19, next-intl, three 0.187, @react-three/fiber, vitest.

**Spec:** [2026-12-22-palais-promenade-design.md](../specs/2026-12-22-palais-promenade-design.md)

**Exécution:** en continu par Claude dans cette session (les tâches partagent les mêmes interfaces), relecture par un agent neuf à la fin. William a donné son accord pour commencer cette étape et l'enregistrer dans git, sur son Mac, sans rien mettre en ligne.

## Global Constraints

- Aucune dépendance nouvelle. Rien n'est envoyé en ligne ; la page d'accueil actuelle ne change pas à cette étape.
- La grande salle, le trône, les dragons et l'empereur gardent leur aspect.
- Nombre de lumières constant ; tout objet passe par `solo()`/`instances()`/`Pile`, matières par `std()`/`cutout()` : pas de nouvelle variante de shader.
- 3D prête en 4 s à la première visite, 1,5 s ensuite ; 40 images/s partout, aucune image de plus de 50 ms.
- 17,8 écrans au total, jamais plus de 18. Arrêt d'au moins 0,8 écran devant un projet. Jamais plus de 90° en 0,6 écran.
- Textes en français et en anglais dans `messages/*.json`, espace `palace`. Contraste 4,5:1.
- Liens du menu : moins d'une seconde. Zones tactiles d'au moins 44 px.
- Commits terminés par `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Review Focus

1. Arrivée directe sur `/fr/palais#contact` ou retour arrière du navigateur : on est au bon endroit, texte visible, sans traverser le palais (tâche 4).
2. Touche Tab vers un lien d'une étape lointaine : l'étape s'affiche, le lien n'est jamais invisible (tâche 4).
3. Clavier du téléphone ouvert ou fenêtre redimensionnée en écrivant : la vue ne bouge pas, le texte reste (tâche 5).
4. Petite hauteur d'écran (téléphone couché, 390 × 640) : tout le texte et le formulaire restent atteignables, rien sous le menu (tâche 4).
5. 3D absente ou en panne : tous les textes et le formulaire marchent sur l'image fixe (tâche 4).

## Fichiers

| Fichier | Rôle |
|---|---|
| `lib/palais/stations.ts` | étapes, longueurs, ancres, blocs de texte ; défilement → `u` |
| `lib/palais/rooms.ts` | dimensions des pièces, portes, places des œuvres |
| `lib/palais/path.ts` | `u` → position, regard ; regard fixe pour le mouvement réduit |
| `lib/palais/*.test.ts` | tests des trois |
| `components/palais/materials.ts` | matières communes |
| `components/palais/rooms/{gate,hall,gallery,study}.ts` | une pièce chacun |
| `components/palais/lights.ts` | toutes les lumières, en fonction de `u` |
| `components/palais/world.ts` | chargement, assemblage, répétition, image par image |
| `components/palais/Palace.tsx`, `Block.tsx`, `palace.css` | la page |
| `components/contact/ContactForm.tsx` | formulaire partagé avec `Correspondance` |

---

### Task 1: Le modèle de la visite

**Files:** Create `lib/palais/stations.ts`, `lib/palais/rooms.ts`, `lib/palais/path.ts`, `lib/palais/visit.test.ts`

**Interfaces — Produces:**

```ts
// stations.ts
type StationId = 'gate' | 'hall' | 'gallery' | 'crossing' | 'study' | 'throne';
const STATIONS: { id: StationId; anchor?: 'accueil' | 'projets' | 'parcours' | 'contact'; screens: number; land?: number }[];
const FROM: Record<StationId, number>;            // u de début
const END: number;                                // dernier u : total − 1
type BlockId = 'title' | 'hall' | 'project1' | 'project2' | 'project3' | 'skills' | 'path' | 'contact';
const BLOCKS: Record<BlockId, [from: number, to: number]>;   // u où le texte est pleinement visible
function visitAt(scrollY: number, tops: number[], unit: number): number;  // sections mesurées → u
function stationAt(u: number): StationId;
function depth(u: number): number;                // ancienne échelle 0..1 de la porte au trône
// rooms.ts
const ROOMS: { hall; gallery; study };            // { x: [min, max], z: [min, max], height }
const DOORS: { room: 'gallery' | 'study'; side: -1 | 1; z: number }[]; const DOOR = { w: 2.4, h: 3.9 };
const PAINTINGS: { x: number; z: number; ry: number }[]; const RACK; const DESK;
const CANDLES: [x: number, z: number][];          // sans celles devant les portes
function standing(x: number, z: number, margin?: number): 'court' | 'hall' | 'gallery' | 'study' | 'door' | null;
// path.ts
type View = { x: number; y: number; z: number; yaw: number; pitch: number; aside: number; back: number };
function viewAt(u: number, out?: View): View;     // yaw 0 = vers −z, +π/2 = vers −x
function stillAt(u: number): number;              // u du bloc le plus proche
```

Longueurs : 3 / 1,3 / 5,5 / 1,5 / 4 / 2,5. Portes : galerie z −8 et −23 (x −), cabinet z −23 et −33 (x +). Galerie x −19,9…−11,9, z −25…−6 ; cabinet x 11,9…19,9, z −34,5…−21,5. La 1re peinture fait face à la porte, la 2e est sur le même mur, la 3e sur le mur du bout : chacune se présente de face, sans demi-tour. `aside` décale le sujet à droite (ordinateur) ou vers le haut (téléphone) pour laisser la place au texte ; `back` recule la caméra sur écran étroit.

- [ ] **Step 1:** écrire les tests :
  - total 17,8 et ≤ 18 ; `visitAt` rend 0 en haut, `FROM[id]` au début de chaque section, `END` en bas, reste monotone et borné, même quand une section est plus haute que prévu ;
  - pour chaque ancre, `FROM + land` tombe dans un bloc de cette étape ;
  - `depth` vaut u/5,8 jusqu'à 3,2, est monotone, vaut 1 à `END` ;
  - tous les 0,01 écran, `standing(x, z, 0.35)` n'est jamais `null` ; les pièces sont visitées dans l'ordre court, hall, gallery, hall, study, hall ; idem en ajoutant `back` ;
  - aucune fenêtre de 0,6 écran ne tourne de plus de 90° ; dans chaque bloc on bouge de moins de 0,9 m et de moins de 8° ;
  - blocs `project1..3` d'au moins 0,8 ; `y` entre 2 et 4,2.
- [ ] **Step 2:** `npx vitest run lib/palais` → échoue (modules absents).
- [ ] **Step 3:** implémenter. Interpolation cubique monotone (Fritsch–Carlson) composante par composante, pentes nulles aux extrémités ; les points `look` de l'essai sont convertis en yaw/pitch.
- [ ] **Step 4:** `npx vitest run lib/palais` → vert. Commit `feat(palais): the visit, from scroll to footsteps`.

### Task 2: Découper le monde sans rien changer à l'image

**Files:** Create `components/palais/materials.ts`, `lights.ts`, `rooms/gate.ts`, `rooms/hall.ts` ; Modify `world.ts`

**Interfaces — Produces:**

```ts
type Kit = { high: boolean; base: string; m: Materials; art: DragonArt; dragon: DragonKit; glow: THREE.Texture; pause(): Promise<void> };
buildGate(kit, …): Promise<{ group; court: GlossyFloor; doors; update(t, open, camera) }>
buildHall(kit, …): Promise<{ group; floor: GlossyFloor; throne }>
createLights(scene, …): { set(t: number, u: number): void }
```

- [ ] **Step 1:** déplacer le code, sans modifier ni ordre des tirages aléatoires ni valeurs.
- [ ] **Step 2:** mêmes vues que l'essai (port 3107) à p = 0, 0.24, 0.38, 0.58, 0.8, 1 : comparer image à image. Attendu : aucune différence hors particules et flammes.
- [ ] **Step 3:** `npx tsc --noEmit`, eslint. Commit `refactor(palais): one file per room`.

### Task 3: Les portes, la galerie et le cabinet en volumes simples

**Files:** Create `rooms/gallery.ts`, `rooms/study.ts` ; Modify `rooms/hall.ts`, `lights.ts`, `world.ts`, `journey.ts`, `GlossyFloor.ts`

**Interfaces — Consumes:** tâche 1 (`viewAt`, `ROOMS`, `DOORS`, `PAINTINGS`, `RACK`, `DESK`, `CANDLES`, `depth`). **Produces:** `world.update(t, u, camera, gaze, still)`, `placeCamera(camera, u, arrival, gaze, t, audience)`, `world.emperor.sit()`.

- [ ] **Step 1:** murs latéraux percés aux portes : jambages, linteau, panneau plein dans le reste de la travée ; plus de fenêtre, lattis, candélabre ni rayon de lune dans ces travées ; la fenêtre z −28 à droite devient chaude (lampe du cabinet derrière).
- [ ] **Step 2:** galerie : sol, murs, plafond bas (5,2 m) à poutres, trois peintures (toile claire provisoire portant le caractère du projet) dans leur monture. Cabinet : fenêtre ronde sur la lune, présentoir 4 rangées (6, 6, 4, 4 sceaux portant le nom des technos), table et rouleau.
- [ ] **Step 3:** lumières réaffectées selon `u` : les deux lampes d'avant-toit et le projecteur du seuil éclairent la galerie (3,3 → 9,8), le cabinet (10 → 15), puis l'empereur ; elles changent de place seulement une fois éteintes.
- [ ] **Step 4:** caméra : `aside` par décalage de projection (`setViewOffset`), 0,17 largeur vers la droite, ou 0,2 hauteur vers le haut si l'écran est plus haut que large ; le reflet du sol inverse ce décalage vertical.
- [ ] **Step 5:** une pièce n'est dessinée que lorsqu'on en est proche ; la grande salle est masquée au fond des pièces.
- [ ] **Step 6:** captures à chaque bloc et à chaque porte, ordinateur et téléphone, regardées une à une. Commit `feat(palais): the gallery and the study, as simple volumes`.

### Task 4: La page-document

**Files:** Create `components/palais/Block.tsx` ; Modify `Palace.tsx`, `Scene.tsx`, `palace.css`, `app/[lang]/palais/page.tsx`, `messages/fr.json`, `messages/en.json`, `components/i18n/LocaleToggle.tsx`

**Interfaces — Consumes:** `STATIONS`, `BLOCKS`, `visitAt`, `stationAt`, `stillAt`. **Produces:** `<Block id tall?>` ; `Scene` reçoit `target` en écrans et `onFrame(u, audience)`.

- [ ] **Step 1:** sections de `screens × 100svh`, ancres sur les sections, `scroll-margin-top` négatif pour arriver là où le texte est visible. Chaque bloc est placé dans une enveloppe de `from − 0.25` à `to + 1.25` et reste collé à l'écran ; plus haut que l'écran, il défile puis se colle en bas. Opacité 0 = non cliquable mais lisible par un lecteur d'écran.
- [ ] **Step 2:** menu en vrais liens (`#accueil`, `#projets`, `#parcours`, `#contact`) + CV ; `aria-current="location"`. « Entrer dans le palais » marche jusqu'à la grande salle.
- [ ] **Step 3:** saut : dès que la vue a plus de 2 écrans de retard sur la page (lien, retour arrière, Fin, focus), voile sombre 0,2 s, on place la caméra, voile levé en 0,45 s. En mouvement réduit, la vue passe d'un `stillAt` à l'autre par ce même voile.
- [ ] **Step 4:** focus au clavier dans un bloc non visible → aller à ce bloc.
- [ ] **Step 5:** contenu : présentation (`hero.lede`), trois projets (ordre ForkMap, MatchFit, Restaurant SPA ; description, année, « Voir la démo », « Voir le code » si présents), technos par famille, quatre étapes du parcours révélées une à une, heure de Paris, CV. Changer de langue garde l'étape.
- [ ] **Step 6:** sans WebGL2 ou en cas d'erreur : image fixe, mêmes textes.
- [ ] **Step 7:** vérifier au navigateur les points 1, 2, 4 et 5 de Review Focus, FR et EN. Commit `feat(palais): the page is a document the palace follows`.

### Task 5: Le formulaire devant l'empereur

**Files:** Create `components/contact/ContactForm.tsx` ; Modify `components/sections/Correspondance.tsx`, `Palace.tsx`, `Scene.tsx`, `throne.ts`, `emperor.ts`

**Interfaces — Produces:** `<ContactForm onSent?: () => void />` : formulaire, schéma, envoi, erreurs ; `Correspondance` garde son film, son titre et son message de réussite.

- [ ] **Step 1:** extraire le formulaire ; la page d'accueil actuelle se comporte et s'affiche comme avant (captures avant/après).
- [ ] **Step 2:** l'empereur se met en marche à la sortie du cabinet (`u` 14,4). La feuille s'ouvre quand il est assis, ou 1,5 s après l'arrivée ; après un saut il est déjà assis et la feuille ouverte.
- [ ] **Step 3:** un champ actif fige la vue et le regard, et suspend le rapprochement.
- [ ] **Step 4:** vérifier au navigateur, réponses de `/api/contact` simulées (réussite, échec) : aucun vrai message envoyé ; texte conservé après un échec et après une promenade ; point 3 de Review Focus. Commit `feat(palais): write to William before the throne`.

### Task 6: Mesurer et montrer

- [ ] **Step 1:** en parallèle : `npx tsc --noEmit`, `npx eslint .`, `npx vitest run` ; puis `npm run build`.
- [ ] **Step 2:** sur la version de production : démarrage à froid et à chaud, images par seconde sur tout le trajet, console, défilement horizontal, ordinateur 1440 × 800 et téléphone 390 × 760.
- [ ] **Step 3:** relecture du code par un agent neuf ; corriger.
- [ ] **Step 4:** montrer à William : page ouverte dans son navigateur et adresse pour son téléphone. Attendre son avis sur le rythme avant l'étape 2 (la galerie).
