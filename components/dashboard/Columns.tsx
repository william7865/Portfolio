import type { CSSProperties } from 'react';
import { niceMax, type Tick } from '@/lib/analytics/ticks';
import { count, pages } from './words';

export interface Column {
  /** When, in full. */
  name: string;
  visits: number;
  /** Pages opened by those visits. */
  views?: number;
  /** Still going on: it may grow. */
  now?: boolean;
}

/** Visits over time, one column for each moment. The same numbers are in a table underneath, for whoever cannot hover. */
export function Columns({ columns, ticks, moment }: { columns: Column[]; ticks: Tick[]; moment: string }) {
  const most = Math.max(...columns.map((c) => c.visits));
  const top = niceMax(most);
  const highest = most > 0 ? columns.findIndex((c) => c.visits === most) : -1;
  const withViews = columns.some((c) => c.views !== undefined);
  return (
    <>
      <div className="columns" aria-hidden="true">
        <div className="columns-scale">
          {[top, top / 2, 0].map((n) => (
            <span key={n}>{n}</span>
          ))}
        </div>
        <ol className="columns-plot">
          {columns.map((c, i) => (
            <li key={c.name} data-now={c.now || undefined} data-side={i < columns.length * 0.2 ? 'start' : i >= columns.length * 0.8 ? 'end' : undefined} style={{ '--h': c.visits / top } as CSSProperties}>
              <span className="columns-bar">{i === highest && <b>{c.visits}</b>}</span>
              <span className="columns-tip">
                <strong>{count(c.visits, 'visite')}</strong>
                {c.name}
                {c.now && ', en cours'}
                {c.views !== undefined && <span>{pages(c.views)}</span>}
              </span>
            </li>
          ))}
        </ol>
        <div className="columns-ticks">
          {ticks.map((t) => (
            <span key={t.index} style={{ left: `${((t.index + 0.5) / columns.length) * 100}%` }}>
              {t.label}
            </span>
          ))}
        </div>
      </div>
      <details className="columns-table">
        <summary>Voir les chiffres</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">{moment}</th>
              <th scope="col">Visites</th>
              {withViews && <th scope="col">Pages vues</th>}
            </tr>
          </thead>
          <tbody>
            {columns.map((c) => (
              <tr key={c.name}>
                <th scope="row">
                  {c.name}
                  {c.now && ' (en cours)'}
                </th>
                <td>{c.visits}</td>
                {withViews && <td>{c.views}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
