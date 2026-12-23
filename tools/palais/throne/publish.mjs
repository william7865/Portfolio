import { createRequire } from 'module'; import fs from 'fs'; const sharp = createRequire(import.meta.url)('sharp');
const S = process.env.PALAIS_WORK + '/dragon/out/', out = new URL('../../../public/palais/', import.meta.url).pathname;
fs.copyFileSync(S + 'dragon.bin', out + 'dragon.bin'); fs.copyFileSync(S + 'dragon-low.bin', out + 'dragon-low.bin');
const m = await sharp(S + 'kit-map.png').metadata();
await Promise.all([
  sharp(S + 'kit-map.png').removeAlpha().webp({ quality: 80 }).toFile(out + 'dragon-map.webp'),
  sharp(S + 'kit-normal.png').removeAlpha().webp({ quality: 82, smartSubsample: true }).toFile(out + 'dragon-n.webp'),
  sharp(S + 'kit-orm.png').removeAlpha().resize(Math.min(1024, m.width)).webp({ quality: 78, smartSubsample: true }).toFile(out + 'dragon-orm.webp'),
  sharp(S + 'art-tall.png').linear([1.28, 1.28, 1.28, 1], [-22, -22, -22, 0]).webp({ quality: 84 }).toFile(out + 'dragon-tall.webp'),
  sharp(S + 'art-round.png').linear([1.28, 1.28, 1.28, 1], [-22, -22, -22, 0]).webp({ quality: 84 }).toFile(out + 'dragon-round.webp'),
  sharp(fs.readFileSync(S + 'clouds.raw'), { raw: { width: 512, height: 512, channels: 1 } }).webp({ quality: 88 }).toFile(out + 'clouds.webp'),
  sharp(fs.readFileSync(S + 'cloud.raw'), { raw: { width: 512, height: 192, channels: 2 } }).webp({ quality: 88 }).toFile(out + 'cloud.webp'),
  sharp(fs.readFileSync(S + 'curl.raw'), { raw: { width: 192, height: 160, channels: 2 } }).webp({ quality: 88 }).toFile(out + 'curl.webp'),
  sharp(fs.readFileSync(S + 'skin.raw'), { raw: { width: 1024, height: 512, channels: 1 } }).webp({ quality: 88 }).toFile(out + 'dragon-skin.webp')]);
// The dragon as embroidery: how high, what it is made of, and, four times smaller, how far along its body
const grey = (left, side) => sharp(fs.readFileSync(S + 'sewn.raw'), { raw: { width: 1536, height: 512, channels: 1 } }).extract({ left, top: 0, width: side, height: 512 });
const [thread, along] = await Promise.all([grey(0, 1024).png().toBuffer(), grey(1024, 512).resize(128).png().toBuffer()]);
await sharp({ create: { width: 1152, height: 512, channels: 3, background: '#000' } }).composite([{ input: thread, left: 0, top: 0 }, { input: along, left: 1024, top: 0 }]).webp({ quality: 60, effort: 6 }).toFile(out + 'dragon-sewn.webp');
// The marble slab, with its light
await sharp(S + 'slab.png').removeAlpha().webp({ quality: 74, effort: 6, smartSubsample: true }).toFile(out + 'dragon-slab.webp');
for (const f of fs.readdirSync(out).filter((x) => /^(dragon|cloud|curl)/.test(x))) console.log(f, Math.round(fs.statSync(out + f).size / 1024) + ' KB');
