# Portfolio · William Lin

> Un palais impérial de nuit, que l'on visite en 3D en faisant défiler la page.

## Concept

**L'accueil (`/fr`, `/en`)** est une promenade : la porte, la grande salle, la galerie des projets, le cabinet du lettré (compétences, parcours) et le trône, où l'on écrit une lettre à l'empereur. La page est un vrai document HTML ; la 3D n'est qu'un décor fixe qui suit la lecture (`components/palais`, `lib/palais`, scripts Blender dans `tools/palais`).

Sans 3D (appareil trop ancien ou trop lent, économie de données), la même page s'affiche avec une image par étape.

**La version simple (`/fr/simple`, `/en/simple`)** est l'accueil précédent, en vidéos et sans 3D.

**Easter egg** — tape `tang` au clavier, ou clique trois fois sur le sceau du hero, pour déverrouiller un rouleau caché.

## Stack

Next.js 15 (App Router) · React 19 · TypeScript strict · three.js (React Three Fiber) · Tailwind v4 · Framer Motion · next-intl (FR/EN) · MDX · Resend.

Polices : **Cormorant Garamond** (display) · **Ma Shan Zheng** (hanzi calligraphique) · **Noto Serif SC** · **Inter Tight** · **JetBrains Mono** — toutes via `next/font/google`.

## Dev

```bash
npm install
cp .env.example .env.local   # remplir les clés Resend
npm run dev                  # http://localhost:3000 → redirige vers /fr
npm run build
npm run lint
npm run typecheck
```

Les deux polices chinoises (`app/fonts/`) ne contiennent que les caractères utilisés sur le site. Après avoir ajouté un nouveau caractère, relancer `npm run fonts:hanzi` : un test échoue tant que ce n'est pas fait.

## Déploiement

Vercel. Variables d'environnement :

- `RESEND_API_KEY` (https://resend.com)
- `CONTACT_TO_EMAIL`
- `CONTACT_FROM_EMAIL`

L'adresse canonique du site (sitemap, image de partage, JSON-LD) est fixée dans [`lib/site.ts`](lib/site.ts).

## Spec & changements

- Spec actuelle : [`docs/superpowers/specs/2026-12-22-palais-promenade-design.md`](docs/superpowers/specs/2026-12-22-palais-promenade-design.md)
- Version simple : [`docs/superpowers/specs/2026-05-16-portfolio-imperial-cinematic-design.md`](docs/superpowers/specs/2026-05-16-portfolio-imperial-cinematic-design.md)
- Spec précédente (badminton « match point ») : [`docs/superpowers/specs/2026-05-15-portfolio-match-point-design.md`](docs/superpowers/specs/2026-05-15-portfolio-match-point-design.md) — remplacée.
