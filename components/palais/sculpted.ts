import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { std } from './build';

/**
 * SPIKE — what was sculpted in Blender: a light geometry, and the pictures
 * (colour, relief, matter) that carry the detail of the original.
 */
export type Sculpted = {
  part: (name: string) => THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
};

type Kind = 'f4' | 'i2' | 'u2' | 'i1' | 'u1';
const TYPES = { f4: Float32Array, i2: Int16Array, u2: Uint16Array, i1: Int8Array, u1: Uint8Array };

/** Reads a file written by Blender: a header, then plain arrays. */
export async function loadPack<M>(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const file = await r.arrayBuffer();
  const size = new DataView(file).getUint32(0, true);
  const { meta, arrays } = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size))) as { meta: M; arrays: Record<string, [Kind, number, number]> };
  const raw = (name: string) => {
    const [kind, at, n] = arrays[name]!;
    return new TYPES[kind](file, 4 + size + at, n);
  };
  return { meta, raw };
}

/** The same thing for the other side. */
export const flipped = (g: THREE.BufferGeometry) => {
  const m = g.clone().scale(-1, 1, 1);
  const i = m.index!;
  for (let k = 0; k < i.count; k += 3) {
    const a = i.getX(k);
    i.setX(k, i.getX(k + 1));
    i.setX(k + 1, a);
  }
  return m;
};

export function picture(url: string, color = false) {
  return new THREE.TextureLoader().loadAsync(url).then((t) => {
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  });
}

/** `light`: smaller pictures, for phones. `file`: when the geometry has a light version too. */
export async function loadSculpted(base: string, name: string, light: boolean, file = name): Promise<Sculpted> {
  const pictures = `${base}${name}${light ? '-low' : ''}`;
  const [pack, map, normalMap, orm] = await Promise.all([
    loadPack<Record<string, { scale: number; mirrored: [number, number] }>>(`${base}${file}.bin`),
    picture(`${pictures}-map.webp`, true),
    picture(`${pictures}-n.webp`),
    picture(`${pictures}-orm.webp`)
  ]);
  return {
    part(k) {
      const { scale, mirrored } = pack.meta[k]!;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pack.raw(`${k}_p`), (x) => x * scale), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(pack.raw(`${k}_n`), (x) => x / 127), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(pack.raw(`${k}_t`), (x) => x / 65535), 2));
      g.setIndex(Array.from(pack.raw(`${k}_i`)));
      if (!mirrored[1]) return g;
      // Only one half is stored of what is symmetrical: its faces come first
      const half = g.clone();
      half.setIndex(Array.from(pack.raw(`${k}_i`).subarray(0, mirrored[1])));
      return mergeGeometries([g, flipped(half)]);
    },
    material: std({ map, normalMap, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1 })
  };
}
