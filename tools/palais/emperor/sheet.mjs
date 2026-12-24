// node sheet.mjs out.jpg cols file...
import { createRequire } from 'module';
const sharp = createRequire(import.meta.url)('sharp');
const [out, cols, ...files] = process.argv.slice(2);
const m = await sharp(files[0]).metadata(); const c = +cols;
await sharp({ create: { width: m.width * c, height: m.height * Math.ceil(files.length / c), channels: 3, background: '#222' } })
  .composite(files.map((f, i) => ({ input: f, left: (i % c) * m.width, top: Math.floor(i / c) * m.height }))).jpeg({ quality: 88 }).toFile(out);
