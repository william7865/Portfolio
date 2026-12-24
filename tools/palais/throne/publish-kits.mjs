import { createRequire } from 'module'; import fs from 'fs'; import { pack } from '../pack.mjs'; const sharp = createRequire(import.meta.url)('sharp');
const S = process.env.PALAIS_WORK + '/dragon/out/', out = new URL('../../../public/palais/', import.meta.url).pathname; for (const f of ['dragon.bin', 'dragon-low.bin']) pack(S + f, out + f);
const jobs = []; for (const [n, k] of [['dragon', 'kit']]) {
  const im = (p) => sharp(S + `${k}-${p}.png`).removeAlpha();
  jobs.push(im('map').webp({ quality: 72 }).toFile(out + n + '-map.webp'), im('normal').webp({ quality: 74, smartSubsample: true }).toFile(out + n + '-n.webp'), im('orm').resize(1024).webp({ quality: 74, smartSubsample: true }).toFile(out + n + '-orm.webp'),
    im('map').resize(1024).webp({ quality: 74 }).toFile(out + n + '-low-map.webp'), im('normal').resize(1024).webp({ quality: 76, smartSubsample: true }).toFile(out + n + '-low-n.webp'), im('orm').resize(512).webp({ quality: 74, smartSubsample: true }).toFile(out + n + '-low-orm.webp'));
}
await Promise.all(jobs); for (const f of fs.readdirSync(out).filter((x) => /^dragon/.test(x))) { console.log(f, Math.round(fs.statSync(out + f).size / 1024) + ' KB'); } console.log('tout', fs.readdirSync(out).reduce((a, f) => a + fs.statSync(out + f).size, 0) / 1048576);
