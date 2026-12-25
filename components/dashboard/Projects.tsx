import type { Opened } from '@/lib/analytics/queries';
import { dayName } from '@/lib/analytics/ticks';
import { PAINTED, PROJECTS } from '@/lib/palais/content';
import { FILES } from '@/lib/palais/files';
import { count } from './words';

/** The projects, as they hang in the gallery, and how many visits stopped to open each. */
export function Projects({ opened: { bySlug, since } }: { opened: Opened }) {
  return (
    <section>
      <h2>Les projets qu’ils ouvrent</h2>
      {since !== undefined && <p className="register-note">{since ? `Compté depuis le ${dayName(since)}.` : 'Le compte commence avec la prochaine visite.'}</p>}
      <ul className="opened">
        {PROJECTS.map((p) => {
          const n = bySlug[p.slug] ?? 0;
          return (
            <li key={p.slug} data-opened={n > 0 || undefined}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${FILES}rooms/${PAINTED[p.slug]!.file}.webp`} alt="" width={1600} height={1000} loading="lazy" />
              <h3>{p.title}</h3>
              {/* Never counted yet is not nobody */}
              {since !== null && <p>{n > 0 ? count(n, 'visite') : 'Personne sur cette période'}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
