import type { CSSProperties } from 'react';
import type { Ranked } from '@/lib/analytics/ranked';

/** Who came most: a line of gold as long as its number, compared with all the visits. */
export function RankedList({ title, rows }: { title: string; rows: Ranked[] }) {
  const all = rows.reduce((n, r) => n + r.visits, 0);
  return (
    <section>
      <h2>{title}</h2>
      {rows.length === 0 ? (
        <p className="register-none">Personne sur cette période.</p>
      ) : (
        <ol className="ranked">
          {rows.map((r) => (
            <li key={r.label}>
              <span>{r.label}</span>
              <span className="ranked-line" style={{ '--share': r.visits / all } as CSSProperties} />
              <b>{r.visits}</b>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
