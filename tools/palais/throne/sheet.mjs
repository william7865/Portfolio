import { createRequire } from 'module'; const sharp = createRequire(import.meta.url)('sharp');
const [out, cols, ...f] = process.argv.slice(2); const m = await sharp(f[0]).metadata(); const c = +cols, w = m.width, h = m.height, r = Math.ceil(f.length / c);
const comp = await Promise.all(f.map(async (x, i) => ({ input: await sharp(x).resize(w, h, { fit: 'contain' }).toBuffer(), left: (i % c) * (w + 4), top: Math.floor(i / c) * (h + 4) })));
await sharp({ create: { width: c * (w + 4) - 4, height: r * (h + 4) - 4, channels: 3, background: '#111' } }).composite(comp).jpeg({ quality: 90 }).toFile(out);
