// node pack.mjs <from.bin> <to.bin>: packs a model written by Blender (tight.mjs), without losing anything.
import { tight } from './tight.mjs';

/** How many values go together, by the end of the name; hair has its own way. */
const STRIDE = { p: 3, n: 3, t: 2, i: 3, k: 1, l: 1, a: 1, hair_co: 3, hair_n: 1, hair_r: 1 };
export const pack = (from, to) => tight(from, to, (k) => STRIDE[k] ?? STRIDE[k.at(-1)]);

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [from, to] = process.argv.slice(2);
  console.log(to, Math.round(pack(from, to) / 1024), 'KB');
}
