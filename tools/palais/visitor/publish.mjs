// From the workshop to public/palais: whoever comes before the giant, those who go with them, packed tight, and a lighter version for phones.
// node publish.mjs [visitor] [companions] (after pack.py, companions.py)
import fs from 'fs';
import { tight } from '../tight.mjs';
const S = process.env.PALAIS_WORK + '/visitor/out/';
const out = new URL('../../../public/palais/', import.meta.url).pathname;
const STRIDE = { p: 3, q: 3, n: 3, o: 3, m: 4, u: 4, l: 4, i: 1, locks_n: 1, locks_r: 1 };
const what = process.argv.slice(2);
for (const name of ['visitor', 'visitor-low', 'companions', 'companions-low'].filter((n) => !what.length || what.includes(n.replace('-low', '')))) if (fs.existsSync(`${S}${name}.bin`)) console.log(name, Math.round(tight(`${S}${name}.bin`, `${out}${name}.bin`, (k) => STRIDE[k] ?? STRIDE[k.at(-1)]) / 1024), 'KB');
