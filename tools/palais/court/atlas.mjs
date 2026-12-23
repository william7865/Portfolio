// One picture for the whole court: robe, sleeve, three faces, hands, and small squares of plain matter. Its transparency says what takes the colour of each courtier.
import { createRequire } from 'module'; import fs from 'fs';
const sharp = createRequire(import.meta.url)('sharp');
const W = process.env.PALAIS_WORK, S = W + '/court/out', out = new URL('../../../public/palais/', import.meta.url).pathname;
const svg = (w, h, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);
const cloudTile = async (size, k) => sharp(out + 'clouds.webp').resize(size, size).greyscale().linear(k, 0).toColourspace('srgb').png().toBuffer();
const cloth = async (w, h, tile, k) => { // tone on tone clouds, as woven in the silk
  const t = await cloudTile(tile, k); return sharp({ create: { width: w, height: h, channels: 3, background: '#a9a9a9' } }).composite([{ input: t, tile: true, blend: 'screen' }]).png().toBuffer(); };
const curl = (x, y, s, f = 1) => `<path transform="translate(${x} ${y}) scale(${s * f} ${s})" d="M0 0c-9 2-16-4-14-11 2-8 13-8 14 0 1 5-7 7-8 2M0 0c10 4 22 1 26-7 3-7-6-12-11-6-3 5 4 9 7 5M-2 4h34" fill="none" stroke-linecap="round"/>`;
// The badge of rank: a crane rising over the waves toward the sun
const badge = (cx, cy, w, h) => `<g transform="translate(${cx - w / 2} ${cy - h / 2}) scale(${w / 200} ${h / 200})">
  <rect width="200" height="200" fill="#c08a34"/><rect x="7" y="7" width="186" height="186" fill="#3a1a10"/><rect x="11" y="11" width="178" height="178" fill="#122a4d"/>
  <g stroke="#d6a24a" stroke-width="3">${curl(40, 48, 1.1)}${curl(158, 120, 1, -1)}${curl(38, 124, .9)}${curl(120, 38, .8)}</g>
  <circle cx="158" cy="44" r="15" fill="#c4301c" stroke="#e8b85a" stroke-width="3"/>
  <g fill="#ece4d2" stroke="#8d93a0" stroke-width="1.5"><path d="M96 104C70 78 44 66 22 70c10 10 14 14 20 26 12 4 34 14 54 20z"/><path d="M104 104c22-30 42-44 66-46-8 12-10 18-14 30-14 8-32 18-50 28z"/><path d="M84 100c14-6 30-4 38 6 4 10-4 24-18 28-12 0-24-8-26-18z"/><path d="M116 106c10-14 8-28 2-38 6-6 14-2 16 4 2 14-4 30-12 42z"/></g>
  <path d="M118 66l-18-5 17-2z" fill="#d9a441"/><circle cx="121" cy="62" r="5" fill="#c4301c"/><path d="M96 132l-12 26M108 133l-4 28" stroke="#d9a441" stroke-width="3"/><path d="M80 126c-14 4-26 14-32 26 14-2 26-6 38-18z" fill="#1c1a20"/>
  <g fill="none" stroke="#5f9bb0" stroke-width="3">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<path d="M${i * 28 + 2} 189a13 13 0 0 1 26 0M${i * 28 + 7} 189a8 8 0 0 1 16 0"/>`).join('')}</g><path d="M86 189l14-26 14 26z" fill="#2f7a5c" stroke="#d6a24a" stroke-width="2.5"/></g>`;
// Waves and rocks along the hem
const hem = (y, h) => `<rect x="0" y="${y}" width="1024" height="${h}" fill="#101c38"/><rect x="0" y="${y}" width="1024" height="5" fill="#c08a34"/><rect x="0" y="${y + h - 5}" width="1024" height="5" fill="#c08a34"/>
  <g fill="none" stroke-width="2.4">${Array.from({ length: 33 }, (_, i) => [0, 1, 2].map((r) => `<path stroke="${['#c79a4a', '#5f9bb0', '#8a3a24'][r]}" d="M${i * 32 - 16 + (r % 2) * 16} ${y + h - 6 - r * 13}a16 16 0 0 1 32 0m-26 0a10 10 0 0 1 20 0"/>`).join('')).join('')}</g>`;
const HEM = 58, B = { w: 196, h: 190, y: 180 };
const art = badge(512, B.y, B.w, B.h) + badge(0, B.y, B.w, B.h) + badge(1024, B.y, B.w, B.h) + hem(1024 - HEM, HEM);
const mask = (w, h, body) => sharp(svg(w, h, `<rect width="${w}" height="${h}" fill="#fff"/>${body}`)).removeAlpha().greyscale().toColourspace('b-w').raw().toBuffer();
const dark = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#808080"/>`;
const body = await sharp(await cloth(1024, 1024, 256, .22)).composite([{ input: svg(1024, 1024, art) }]).removeAlpha().png().toBuffer();
const sleeve = await sharp(await cloth(512, 512, 170, .22)).composite([{ input: svg(512, 512, '<rect y="0" width="512" height="26" fill="#101c38"/><rect y="26" width="512" height="5" fill="#c08a34"/>') }]).removeAlpha().png().toBuffer();
const { hand } = JSON.parse(fs.readFileSync(S + '/atlas.json')); const skin = W + '/body/assets/skins/middleage_asian_male/middleage_lightskinned_male_diffuse2.png'; const { width: k } = await sharp(skin).metadata();
const [u0, v0, u1, v1] = hand; const palm = await sharp(skin).extract({ left: Math.round(u0 * k), top: Math.round((1 - v1) * k), width: Math.round((u1 - u0) * k), height: Math.round((v1 - v0) * k) }).resize(256, 256, { fit: 'fill' }).modulate({ saturation: .8, brightness: .86 }).png().toBuffer();
const gauze = svg(128, 128, `<rect width="128" height="128" fill="#0d0b0e"/><g stroke="#2a262c" stroke-width="1.6">${Array.from({ length: 33 }, (_, i) => `<path d="M${i * 8 - 128} 0l128 128M${i * 8} 0l-128 128"/>`).join('')}</g>`);
const plain = (c) => svg(128, 128, `<rect width="128" height="128" fill="${c}"/>`);
const eye = svg(128, 128, '<rect width="128" height="128" fill="#b9aca0"/><circle cx="64" cy="64" r="34" fill="#1d110b"/><circle cx="64" cy="64" r="15" fill="#050304"/>');
const at = [[body, 0, 0], ...[0, 1, 2].map((i) => [S + `/face-${i}.png`, 1024 + 341 * i, 0]), [sleeve, 1024, 512], [palm, 1536, 512], [gauze, 1792, 512], [plain('#d8c7a2'), 1920, 512], [plain('#0e0b0d'), 1792, 640], [plain('#b8b0a4'), 1920, 640], [plain('#b9832f'), 1792, 768], [plain('#6f9c84'), 1920, 768], [eye, 1792, 896], [plain('#120d0c'), 1920, 896], [plain('#cfc8bd'), 1536, 768], [plain('#8d8a86'), 1664, 768]];
const rgb = await sharp({ create: { width: 2048, height: 1024, channels: 3, background: '#000' } }).composite(at.map(([input, left, top]) => ({ input, left, top }))).removeAlpha().raw().toBuffer();
// White takes the colour, grey keeps its own
const tint = await mask(2048, 1024, dark(1024, 0, 1024, 1024) + `<rect x="1024" y="543" width="512" height="481" fill="#fff"/>` + dark(512 - B.w / 2, B.y - B.h / 2, B.w, B.h) + dark(0, B.y - B.h / 2, B.w / 2, B.h) + dark(1024 - B.w / 2, B.y - B.h / 2, B.w / 2, B.h) + dark(0, 1024 - HEM, 1024, HEM));
const full = sharp(rgb, { raw: { width: 2048, height: 1024, channels: 3 } }).joinChannel(tint, { raw: { width: 2048, height: 1024, channels: 1 } });
const png = await full.png().toBuffer();
await sharp(png).webp({ quality: 82, alphaQuality: 90, exact: true }).toFile(out + 'court.webp');
await sharp(png).resize(1024).webp({ quality: 80, alphaQuality: 90, exact: true }).toFile(out + 'court-low.webp');
await sharp(png).removeAlpha().jpeg().toFile(S + '/atlas.jpg');
for (const f of ['court', 'court-low']) { fs.copyFileSync(`${S}/${f}.bin`, `${out}${f}.bin`); console.log(f, Math.round(fs.statSync(`${out}${f}.bin`).size / 1024), 'KB +', Math.round(fs.statSync(`${out}${f}.webp`).size / 1024), 'KB'); }
