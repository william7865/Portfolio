/**
 * The visit, measured in screens. `u` is how many screens the visitor has
 * scrolled since the gate: everything else (where they stand, what is lit,
 * which words show) follows from it. No 3D in here.
 */

export type StationId = 'gate' | 'hall' | 'gallery' | 'crossing' | 'study' | 'throne';
export type Anchor = 'accueil' | 'projets' | 'parcours' | 'contact';

export type Station = {
  id: StationId;
  anchor?: Anchor;
  /** Height of its section, in screens. */
  screens: number;
  /** Where a link to it lands, in screens from its start: at its first words. */
  land?: number;
};

export const STATIONS: Station[] = [
  { id: 'gate', anchor: 'accueil', screens: 3, land: 0 },
  { id: 'hall', screens: 1.3 },
  { id: 'gallery', anchor: 'projets', screens: 5.5, land: 1.05 },
  { id: 'crossing', screens: 1.5 },
  { id: 'study', anchor: 'parcours', screens: 4, land: 0.8 },
  { id: 'throne', anchor: 'contact', screens: 2.5, land: 1.3 }
];

export const TOTAL = STATIONS.reduce((a, s) => a + s.screens, 0);
/** The last `u`: the page stops when its bottom reaches the bottom of the screen. */
export const END = TOTAL - 1;

export const FROM = (() => {
  let at = 0;
  const from = {} as Record<StationId, number>;
  for (const s of STATIONS) {
    from[s.id] = at;
    at += s.screens;
  }
  return from;
})();

export type BlockId = 'title' | 'hall' | 'project1' | 'project2' | 'project3' | 'skills' | 'path' | 'contact';

const { hall, gallery, study, throne } = FROM;
/** When each text is fully there. It fades in just before, and out just after. */
export const BLOCKS: Record<BlockId, [from: number, to: number]> = {
  title: [0, 0.17],
  hall: [hall + 0.1, hall + 0.9],
  project1: [gallery + 0.95, gallery + 1.75],
  project2: [gallery + 2.55, gallery + 3.35],
  project3: [gallery + 4.15, gallery + 4.95],
  skills: [study + 0.75, study + 1.65],
  path: [study + 2.25, study + 3.25],
  contact: [throne + 1.3, END]
};
export const FADE = 0.25;
/** The title follows the first steps a little longer; the others are gone before the next painting comes. */
const LEAVES: Partial<Record<BlockId, number>> = { title: 0.53, contact: Infinity };
const GONE = 0.15;

/** How visible a text is, 0..1. */
export function shown(id: BlockId, u: number): number {
  const [from, to] = BLOCKS[id];
  const smooth = (t: number) => {
    const k = Math.min(1, Math.max(0, t));
    return k * k * (3 - 2 * k);
  };
  const comes = from === 0 ? 1 : smooth((u - from + FADE) / (FADE - 0.03));
  const goes = u <= to ? 0 : smooth((u - to - 0.03) / ((LEAVES[id] ?? GONE) - 0.03));
  return comes * (1 - goes);
}

export const BLOCK_IDS = Object.keys(BLOCKS) as BlockId[];

/**
 * From the page to the visit. Sections are measured rather than assumed: on a
 * small screen a long text may stretch one.
 *
 * @param tops top of each section, in pixels from the top of the page
 * @param unit one screen, in pixels
 */
export function visitAt(scrollY: number, tops: number[], unit: number): number {
  if (!tops.length || unit <= 0) return 0;
  let i = tops.length - 1;
  while (i > 0 && scrollY < tops[i]!) i--;
  const s = STATIONS[i]!;
  const next = tops[i + 1];
  // The last section has the end of the page below it: what follows no longer moves the visitor
  const height = next === undefined ? s.screens * unit : next - tops[i]!;
  const k = Math.min(1, Math.max(0, (scrollY - tops[i]!) / Math.max(1, height)));
  return Math.min(END, FROM[s.id] + k * s.screens);
}

/** The other way round: where to scroll to be at `u`. */
export function scrollFor(u: number, tops: number[], unit: number): number {
  const i = Math.max(0, STATIONS.findLastIndex((s) => u >= FROM[s.id] - 1e-6));
  const s = STATIONS[i]!;
  const top = tops[i] ?? 0;
  const next = tops[i + 1];
  const height = next === undefined ? s.screens * unit : next - top;
  return top + ((u - FROM[s.id]) / s.screens) * height;
}

export function stationAt(u: number): StationId {
  let id: StationId = 'gate';
  for (const s of STATIONS) if (u >= FROM[s.id] - 1e-6) id = s.id;
  return id;
}

/** The entry of the menu to underline: the last anchor walked past. */
export function anchorAt(u: number): Anchor {
  let a: Anchor = 'accueil';
  // A little early, so that it changes on the doorstep and not once inside
  for (const s of STATIONS) if (s.anchor && u >= FROM[s.id] - 0.02) a = s.anchor;
  return a;
}

/** Where the emperor starts walking in: as the visitor leaves the study. */
export const EMPEROR_FROM = throne - 0.6;

/** How open the gate is: it opens while one climbs. */
export function opening(u: number): number {
  const t = Math.min(1, Math.max(0, (u - 1.15) / 1.15));
  return t * t * (3 - 2 * t);
}

/**
 * How deep into the palace, 0 at the courtyard, 1 before the throne. The gate
 * and the hall were composed on this scale; the side rooms do not move it.
 */
export function depth(u: number): number {
  const line = (a: number, b: number, from: number, to: number) => from + ((u - a) / (b - a)) * (to - from);
  if (u <= 3.2) return Math.max(0, u / 5.8);
  if (u <= EMPEROR_FROM) return line(3.2, EMPEROR_FROM, 3.2 / 5.8, 0.6);
  return Math.min(1, line(EMPEROR_FROM, BLOCKS.contact[0], 0.6, 1));
}
