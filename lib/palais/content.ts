import projects from '../../content/data/projects.json';
import skills from '../../content/data/skills.json';

/** What the rooms show, in the order one meets it. The palace and its texts both read it here. */

/** Most recent first; projects of the same year keep the order of the file. */
export const PROJECTS = [...projects].sort((a, b) => b.year - a.year);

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
