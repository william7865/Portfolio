// Packs a file written by Blender (a header, then plain arrays) as tight as it gets: each value becomes its step
// from the one before, high and low bytes apart, which weighs three times less once deflated. lib/palais/unpack.ts reads it back.
import fs from 'fs';
import zlib from 'zlib';

const BYTES = { i2: 2, u2: 2, i1: 1, u1: 1, u4: 4 };
const READ = { i2: 'readInt16LE', u2: 'readUInt16LE', i1: 'readInt8', u1: 'readUInt8', u4: 'readUInt32LE' };

/** `stride`: how many values go together in an array, by its name. `extra`: more to say in the header. */
export function tight(from, to, stride, extra = {}) {
  const b = fs.readFileSync(from);
  const n = b.readUInt32LE(0);
  const head = JSON.parse(b.subarray(4, 4 + n).toString());
  Object.assign(head.meta, extra);
  const planes = [];
  let at = 0;
  for (const [k, [kind, start, count]] of Object.entries(head.arrays)) {
    const size = BYTES[kind];
    const st = stride(k);
    const v = (i) => b[READ[kind]](4 + n + start + i * size);
    const plane = Buffer.alloc(count * size);
    const each = count / st;
    if (!Number.isInteger(each)) throw new Error(`${k}: ${count} values, by ${st}`);
    for (let i = 0; i < count; i++) {
      const d = (v(i) - (i >= st ? v(i - st) : 0)) >>> 0;
      const s = i % st;
      for (let q = 0; q < size; q++) plane[(s * size + q) * each + (i - s) / st] = (d >>> (8 * q)) & 255;
    }
    head.arrays[k] = [kind, st, at, count];
    planes.push(plane);
    at += plane.length;
  }
  const json = Buffer.from(JSON.stringify(head));
  const size = Buffer.alloc(4);
  size.writeUInt32LE(json.length);
  const z = zlib.deflateSync(Buffer.concat([size, json, ...planes]), { level: 9 });
  fs.writeFileSync(to, z);
  return z.length;
}
