import * as THREE from 'three';
import { dragon, girth, type DragonKit } from './dragon';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = THREE.MathUtils.smoothstep;

/** A dragon wound around a column of the gate. Origin at the foot of the column. */
export function columnDragon(kit: DragonKit, high: boolean) {
  const TURNS = 2.9;
  const FACING = 0.62; // it comes round to the visitor's side before letting go
  const n = 60;
  const points = Array.from({ length: n + 1 }, (_, i) => {
    const k = i / n;
    const a = FACING - (1 - k) * TURNS * Math.PI * 2;
    // Its body lies against the column, down to the thin end of the tail
    const r = 0.57 + 0.23 * girth(k * 0.94) + 0.02 * Math.sin(k * 31);
    return V(Math.cos(a) * r, 1.8 + k * 3.9 + Math.sin(k * 37) * 0.07, Math.sin(a) * r);
  });
  // It lets go of the column and stretches toward the visitor
  points.push(V(0.6, 5.96, 0.94), V(0.78, 6.22, 1.24), V(0.86, 6.24, 1.58), V(0.86, 6.08, 1.86));
  return dragon(kit, points, {
    radius: 0.25,
    up: (p, _, t) => V(p.x, 0, p.z).normalize().lerp(V(0.1, 1, -0.2), ease(t, 0.88, 0.96)),
    legs: [[0.47, 1], [0.53, -1], [0.79, 1], [0.835, -1]],
    legScale: 1.25,
    detail: high ? 1 : 0.45,
    headScale: 1.3
  });
}

/**
 * One that clings to a column of bronze, on the side of whoever comes: its tail goes once around, then it climbs in three
 * bends, all claws, and looks down. Origin where its tail starts, the inside of the hall on +x, the gate on +z.
 */
export function clingingDragon(kit: DragonKit, high: boolean) {
  const [FACING, TAIL, BEND, FAST] = [0.62, 0.34, 0.92, 14.6];
  const n = 48;
  const points = Array.from({ length: n + 1 }, (_, i) => {
    const k = i / n;
    const a = FACING + (k < TAIL ? ((k - TAIL) * BEND * FAST) : BEND * Math.sin((k - TAIL) * FAST));
    const r = 0.40 + 0.16 * girth(k * 0.94) + 0.02 * Math.sin(k * 31);
    return V(Math.cos(a) * r, 0.35 + 2.75 * k + 0.05 * Math.sin(k * 23), Math.sin(a) * r);
  });
  points.push(V(0.52, 3.32, 0.42), V(0.60, 3.44, 0.62), V(0.62, 3.36, 0.84));
  return dragon(kit, points, {
    radius: 0.23,
    up: (p, _, t) => V(p.x, 0, p.z).normalize().lerp(V(0.1, 1, -0.2), ease(t, 0.90, 0.97)),
    legs: [[0.46, 1], [0.55, -1], [0.72, 1], [0.84, -1]],
    legScale: 1.2,
    detail: high ? 0.6 : 0.4,
    headScale: 1.35
  });
}
