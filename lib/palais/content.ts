import projects from '../../content/data/projects.json';
import { FILES } from './files';
import skills from '../../content/data/skills.json';

/** What the rooms show, in the order one meets it. The palace and its texts both read it here. */

/** Most recent first; projects of the same year keep the order of the file. */
export const PROJECTS = [...projects].sort((a, b) => b.year - a.year);

export type Project = (typeof PROJECTS)[number];

/** Painted for each project (tools/palais/rooms/paintings.py), and where its sky leaves room for a character. */
export const PAINTED: Record<string, { file: string; at: [x: number, y: number] }> = {
  forkmap: { file: 'painting-map', at: [0.47, 0.13] },
  matchfit: { file: 'painting-vigour', at: [0.945, 0.13] },
  restaurant: { file: 'painting-feast', at: [0.47, 0.13] }
};
/** A photograph of it at work. To show another project, add its picture here: 1600 x 1000. */
const PHOTOGRAPHED: Record<string, { src: string; credit?: string }> = {
  forkmap: { src: '/projets/forkmap.webp', credit: '© OpenStreetMap, © CARTO' }
};
/** What its sheet shows: the project itself, or failing that its painting. */
export const pictureOf = (slug: string) => {
  const photo = PHOTOGRAPHED[slug];
  return { src: photo?.src ?? `${FILES}rooms/${PAINTED[slug]!.file}.webp`, credit: photo?.credit, painted: !photo };
};

const FAMILY = [
  ['Frontend', '面'],
  ['Backend', '骨'],
  ['Database', '庫'],
  ['Tools', '具']
] as const;
export const FAMILIES = FAMILY.map(([id, hanzi]) => ({
  id,
  hanzi,
  skills: skills.filter((s) => s.category === id).map((s) => s.name)
}));
