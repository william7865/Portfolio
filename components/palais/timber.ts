import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { plain } from './build';
import type { Materials } from './materials';

/** Painted carpentry found outdoors and in: bracket sets, and beams of any length. */

/** A set of brackets (dougong), one geometry per material. It reaches toward +z. */
export function brackets({ azure, jade, gold }: Pick<Materials, 'azure' | 'jade' | 'gold'>) {
  const parts: [THREE.Material, number, number, number, number, number, number][] = [
    [azure, 0.34, 0.2, 0.34, 0, 0.1, 0],
    [jade, 0.95, 0.15, 0.15, 0, 0.28, 0.05],
    [jade, 0.15, 0.15, 0.95, 0, 0.28, 0.3],
    [azure, 0.2, 0.13, 0.2, -0.4, 0.42, 0.05],
    [azure, 0.2, 0.13, 0.2, 0.4, 0.42, 0.05],
    [azure, 0.2, 0.13, 0.2, 0, 0.42, 0.66],
    [jade, 1.2, 0.14, 0.15, 0, 0.55, 0.05],
    [jade, 0.95, 0.14, 0.15, 0, 0.55, 0.66],
    [jade, 0.15, 0.14, 1.5, 0, 0.55, 0.55],
    [azure, 0.2, 0.12, 0.2, 0, 0.68, 1.22],
    [gold, 0.17, 0.05, 1.54, 0, 0.64, 0.55]
  ];
  const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const [m, w, h, d, x, y, z] of parts) {
    if (!by.has(m)) by.set(m, []);
    by.get(m)!.push(plain(new THREE.BoxGeometry(w, h, d).translate(x, y, z)));
  }
  return [...by].map(([m, g]) => [m, mergeGeometries(g)] as const);
}

/** A painted beam one metre long, to be stretched: its drawing comes `n` times. */
export function beam(n: number, h = 0.72, d = 0.4) {
  const g = new THREE.BoxGeometry(1, h, d);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n);
  return g;
}
