// From the workshop to public/palais/rooms: geometry packed tight, light and pictures as webp, a smaller set for phones.
// node publish.mjs [gallery] [study] [lantern] [pictures]
import { createRequire } from 'module';
import fs from 'fs';
import zlib from 'zlib';
const sharp = createRequire(import.meta.url)('sharp');
const S = process.env.PALAIS_WORK + '/rooms/';
const out = new URL('../../../public/palais/rooms/', import.meta.url).pathname;
fs.mkdirSync(out, { recursive: true });
const what = process.argv.slice(2);
const all = !what.length;
const kb = (n) => Math.round(n / 1024) + ' KB';
const STRIDE = { p: 3, n: 3, t: 2, l: 2, i: 1 };
const BYTES = { i2: 2, u2: 2, i1: 1, u4: 4 };

/** Each value becomes its step from the one before, high and low bytes apart: that packs three times tighter */
function pack(name, extra) {
  const b = fs.readFileSync(`${S}out/${name}.bin`);
  const n = b.readUInt32LE(0);
  const head = JSON.parse(b.subarray(4, 4 + n).toString());
  Object.assign(head.meta, extra);
  const planes = [];
  let at = 0;
  for (const [k, [kind, from, count]] of Object.entries(head.arrays)) {
    const size = BYTES[kind];
    const st = STRIDE[k.at(-1)];
    const read = { i2: 'readInt16LE', u2: 'readUInt16LE', i1: 'readInt8', u4: 'readUInt32LE' }[kind];
    const v = (i) => b[read](4 + n + from + i * size);
    const plane = Buffer.alloc(count * size);
    const each = count / st;
    for (let i = 0; i < count; i++) {
      const d = (v(i) - (i >= st ? v(i - st) : 0)) >>> 0;
      const s = i % st;
      for (let q = 0; q < size; q++) plane[(s * size + q) * each + (i - s) / st] = (d >>> (8 * q)) & 255;
    }
    head.arrays[k] = [kind, st, at, count];
    planes.push(plane);
    at += plane.length;
  }
  let json = Buffer.from(JSON.stringify(head));
  const size = Buffer.alloc(4);
  size.writeUInt32LE(json.length);
  const z = zlib.deflateSync(Buffer.concat([size, json, ...planes]), { level: 9 });
  fs.writeFileSync(`${out}${name}.bin`, z);
  return `${name}.bin ${kb(z.length)}`;
}

/** What Cycles measured, as a picture: divided by its brightest useful value, which the site multiplies back */
async function light(name) {
  const b = fs.readFileSync(`${S}out/${name}-light.npy`);
  const start = 10 + b.readUInt16LE(8);
  const h = new Uint16Array(b.buffer.slice(b.byteOffset + start, b.byteOffset + b.length));
  const N = Math.sqrt(h.length / 3);
  const half = new Float32Array(65536);
  for (let i = 0; i < 65536; i++) {
    const e = (i >> 10) & 31;
    const f = i & 1023;
    half[i] = i >> 15 ? 0 : e ? 2 ** (e - 15) * (1 + f / 1024) : (2 ** -14 * f) / 1024;
  }
  const some = [];
  for (let i = 0; i < h.length; i += 311) if (h[i]) some.push(half[h[i]]);
  some.sort((a, c) => a - c);
  const top = some[Math.floor(some.length * 0.996)];
  const px = Buffer.alloc(h.length);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N * 3; x++) {
      const v = Math.min(1, half[h[(N - 1 - y) * N * 3 + x]] / top);
      px[y * N * 3 + x] = Math.round(255 * (v > 0.0031308 ? 1.055 * v ** (1 / 2.4) - 0.055 : v * 12.92));
    }
  const im = () => sharp(px, { raw: { width: N, height: N, channels: 3 } });
  const r = await Promise.all([im().webp({ quality: 80, smartSubsample: true }).toFile(`${out}${name}-light.webp`), im().resize(Math.min(1024, N)).webp({ quality: 78, smartSubsample: true }).toFile(`${out}${name}-low-light.webp`)]);
  return { top, said: `${name}-light ${N} ${r.map((x) => kb(x.size)).join(' / ')}, brightest ${top.toFixed(2)}` };
}

async function picture(from, to, w, quality, low, opts = {}) {
  const r = await Promise.all([sharp(from).removeAlpha().resize(w).webp({ quality, ...opts }).toFile(`${out}${to}.webp`), sharp(from).removeAlpha().resize(low).webp({ quality, ...opts }).toFile(`${out}${to.replace(/(-\w+)$|$/, (x) => '-low' + x)}.webp`)]);
  return `${to} ${r.map((x) => kb(x.size)).join(' / ')}`;
}

for (const room of ['gallery', 'study']) if ((all || what.includes(room)) && fs.existsSync(`${S}out/${room}-light.npy`)) { const l = await light(room); console.log(l.said, '|', pack(room, { light: l.top })); }
if (all || what.includes('lantern')) console.log(pack('lantern', {}));
if (all || what.includes('pictures')) {
  const fine = { smartSubsample: true };
  const wood = `${S}wood/dark_wood_`;
  console.log((await Promise.all([
    picture(`${S}out/props-map.png`, 'props-map', 2048, 66, 1024), picture(`${S}out/props-n.png`, 'props-n', 2048, 62, 1024, fine), picture(`${S}out/props-orm.png`, 'props-orm', 1024, 66, 512, fine),
    picture(`${wood}Diffuse.jpg`, 'wood-map', 1024, 58, 512), picture(`${wood}nor_gl.jpg`, 'wood-n', 512, 66, 512, fine), picture(`${wood}arm.jpg`, 'wood-orm', 512, 62, 512, fine),
    picture(`${S}out/night.png`, 'night-map', 3072, 72, 1536), ...['map', 'vigour', 'feast'].map((n) => picture(`${S}out/painting-${n}.png`, `painting-${n}`, 1536, 70, 1024))
  ])).join('\n'));
}
console.log('total', kb(fs.readdirSync(out).filter((f) => !f.includes('-low')).reduce((a, f) => a + fs.statSync(out + f).size, 0)));
