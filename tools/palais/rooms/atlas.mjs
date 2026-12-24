// The pictures of the furniture, side by side in one. Same places as ATLAS in room.py.
import { createRequire } from 'module';
const sharp = createRequire(import.meta.url)('sharp');
const S = process.env.PALAIS_WORK + '/rooms/';
const Q = 512;
const ATLAS = { chinese_console_table: [0, 0, 2, 2], chinese_chandelier: [2, 0, 2, 2], chinese_cabinet: [0, 2, 1, 2], chinese_armchair: [1, 2, 1, 2], chinese_screen_panels: [2, 2, 1, 1], antique_ceramic_vase_01: [3, 2, 1, 1], chinese_stool: [2, 3, 1, 1, '1k'], chinese_tea_table: [3, 3, 1, 1] };
for (const [kind, name] of [['diff', 'map'], ['arm', 'orm'], ['nor_gl', 'n']]) {
  const layers = [];
  for (const [id, [x, y, w, h, res = '2k']] of Object.entries(ATLAS))
    layers.push({ input: await sharp(`${S}models/${id}/textures/${id}_${kind}_${res}.jpg`).removeAlpha().resize(w * Q, h * Q, { fit: 'fill' }).png().toBuffer(), left: x * Q, top: y * Q });
  await sharp({ create: { width: 4 * Q, height: 4 * Q, channels: 3, background: '#000' } }).composite(layers).png().toFile(`${S}out/props-${name}.png`);
}
console.log('props ok');
