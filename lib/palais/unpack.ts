import type { SideRoom } from './rooms';

/** Reads the furniture packed by tools/palais/rooms/publish.mjs. No 3D in here: it runs in a worker. */

type Kind = 'i2' | 'u2' | 'i1' | 'u4';

export type Meta = {
  scale: number;
  mid: [number, number, number];
  matters: Record<string, { uv: [size: number, u: number, v: number] }>;
  /** What 1 is worth in the picture of the light. */
  light?: number;
  /** The plain matters: colour as seen, roughness, metal. */
  plain: [number, number, number, number, number][];
  lanterns?: [x: number, y: number, z: number, ry: number, size: number][];
  flames?: [number, number, number][];
  smoke?: [x: number, y: number, z: number, size: number][];
};

/** One matter: metres, normals out of 127, its picture, its light out of 65535. */
export type Part = {
  position: Float32Array<ArrayBuffer>;
  normal: Int8Array<ArrayBuffer>;
  uv: Float32Array<ArrayBuffer>;
  light: Uint16Array<ArrayBuffer>;
  index: Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer>;
};
export type Pack = { meta: Meta; parts: Record<string, Part> };
export type PackName = SideRoom | 'lantern';

/** Every value is a step from the one before, its bytes laid out apart. */
export async function unpack(packed: ReadableStream<Uint8Array<ArrayBuffer>>): Promise<Pack> {
  const file = await new Response(packed.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  const bytes = new Uint8Array(file);
  const size = new DataView(file).getUint32(0, true);
  const { meta, arrays } = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + size))) as {
    meta: Meta;
    arrays: Record<string, [Kind, stride: number, at: number, count: number]>;
  };
  const raw = (name: string) => {
    const [kind, stride, at, n] = arrays[name]!;
    const wide = kind === 'u4' ? 4 : kind === 'i1' ? 1 : 2;
    const each = n / stride;
    const out = new { i2: Int16Array, u2: Uint16Array, i1: Int8Array, u4: Uint32Array }[kind](n);
    for (let s = 0; s < stride; s++) {
      let v = 0;
      const from = 4 + size + at + s * wide * each;
      for (let i = 0; i < each; i++) {
        let d = 0;
        for (let q = 0; q < wide; q++) d |= bytes[from + q * each + i]! << (8 * q);
        // Stored first, read back after: that is what wraps it to its size
        out[i * stride + s] = (v + d) | 0;
        v = out[i * stride + s]!;
      }
    }
    return out;
  };
  const parts: Record<string, Part> = {};
  for (const [k, { uv }] of Object.entries(meta.matters)) {
    const [size, u, v] = uv;
    parts[k] = {
      position: Float32Array.from(raw(`${k}_p`), (x, i) => x * meta.scale + meta.mid[i % 3]!),
      normal: raw(`${k}_n`) as Part['normal'],
      uv: Float32Array.from(raw(`${k}_t`), (x, i) => x * size + (i % 2 ? v : u)),
      light: raw(`${k}_l`) as Part['light'],
      index: raw(`${k}_i`) as Part['index']
    };
  }
  return { meta, parts };
}

export async function download(url: string) {
  const r = await fetch(url);
  if (!r.ok || !r.body) throw new Error(`${url}: ${r.status}`);
  return unpack(r.body);
}
