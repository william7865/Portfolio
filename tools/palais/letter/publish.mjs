// node publish.mjs : writes public/palais/letter/ from what letter.py has rendered
import { createRequire } from 'module';
import fs from 'fs';
const sharp = createRequire(new URL('../../../package.json', import.meta.url))('sharp');
const from = `${process.env.PALAIS_WORK}/letter/`;
const out = new URL('../../../public/palais/letter/', import.meta.url).pathname;
fs.mkdirSync(out, { recursive: true });
// Rendered under warm lamps: a little of their orange goes, to match the gold of the hall
const gold = (f) => sharp(from + f).modulate({ hue: 9, saturation: 0.86, brightness: 1.12 });
const done = await Promise.all([
  gold('seal.png').resize(440).webp({ quality: 84, alphaQuality: 90 }).toFile(`${out}seal.webp`),
  gold('roller.png').resize(300).webp({ quality: 86, alphaQuality: 90 }).toFile(`${out}roller.webp`),
  sharp(from + 'paper.png').removeAlpha().webp({ quality: 88, smartSubsample: true }).toFile(`${out}paper.webp`),
  sharp(from + 'worn.png').resize(224).webp({ quality: 40, alphaQuality: 55 }).toFile(`${out}worn.webp`)
]);
console.log(done.map((d, i) => `${['seal', 'roller', 'paper', 'worn'][i]} ${d.width}x${d.height} ${(d.size / 1024).toFixed(1)} KB`).join(', '));
