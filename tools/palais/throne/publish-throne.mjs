import { createRequire } from 'module'; import fs from 'fs'; const sharp = createRequire(import.meta.url)('sharp');
const S = process.env.PALAIS_WORK + '/dragon/out/', out = new URL('../../../public/palais/', import.meta.url).pathname; fs.copyFileSync(S + 'throne.bin', out + 'throne.bin');
const r = await Promise.all([sharp(S + 'seat-map.png').removeAlpha().webp({ quality: 72 }).toFile(out + 'throne-map.webp'), sharp(S + 'seat-normal.png').removeAlpha().webp({ quality: 76, smartSubsample: true }).toFile(out + 'throne-n.webp'), sharp(S + 'seat-orm.png').removeAlpha().resize(1024).webp({ quality: 76, smartSubsample: true }).toFile(out + 'throne-orm.webp')]);
console.log(r.map((x) => Math.round(x.size / 1024) + ' KB').join(' '));
