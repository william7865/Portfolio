export interface Ranked {
  label: string;
  visits: number;
}

/** Most visits first. The same name found twice is one line; beyond `most` lines, the last ones become one. */
export function ranked(rows: Ranked[], most = Infinity): Ranked[] {
  const by = new Map<string, number>();
  for (const { label, visits } of rows) by.set(label, (by.get(label) ?? 0) + visits);
  const all = [...by].map(([label, visits]) => ({ label, visits })).sort((a, b) => b.visits - a.visits || a.label.localeCompare(b.label, 'fr'));
  if (all.length <= most) return all;
  const rest = all.slice(most - 1);
  return [...all.slice(0, most - 1), { label: `Autres (${rest.length})`, visits: rest.reduce((n, r) => n + r.visits, 0) }];
}
