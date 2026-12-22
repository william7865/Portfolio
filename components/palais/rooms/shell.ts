import * as THREE from 'three';
import { DOOR, DOORS, ROOMS, type SideRoom } from '@/lib/palais/rooms';
import { Pile, solo, std } from '../build';
import type { Workshop } from '../materials';
import { TERRACE as P } from './hall';

/** What the two side rooms have in common: floor, walls pierced by their doors, a low beamed ceiling. */
export function shell({ high, m }: Workshop, room: SideRoom, plaster: THREE.Material) {
  const { x, z, height } = ROOMS[room];
  const g = new THREE.Group();
  const [w, len] = [x[1] - x[0], z[1] - z[0]];
  const [cx, cz] = [(x[0] + x[1]) / 2, (z[0] + z[1]) / 2];

  const planks = m.wood.map((t) => {
    const own = t.clone();
    own.repeat.set(w / 4.6, len / 4.45);
    return own;
  });
  const floor = solo(
    new THREE.PlaneGeometry(w + 0.5, len).rotateX(-Math.PI / 2),
    std({ map: planks[0]!, normalMap: planks[1]!, roughnessMap: planks[2]!, roughness: 0.55, color: '#8a5a3e', envMapIntensity: 0.5 })
  );
  floor.position.set(cx, P + 0.004, cz);
  floor.receiveShadow = true;
  g.add(floor);

  const walls = new Pile(high);
  const side = Math.sign(cx);
  const inner = side < 0 ? x[1] : x[0];
  const outer = side < 0 ? x[0] : x[1];
  /** One stretch of wall along z: plaster above a lacquered dado. */
  const stretch = (at: number, from: number, to: number) => {
    const [l, mid, inward] = [from - to, (from + to) / 2, Math.sign(cx - at)];
    walls.box(plaster, 0.1, height, l, at - inward * 0.05, P + height / 2, mid);
    walls.box(m.lacquerDark, 0.06, 0.95, l, at + inward * 0.03, P + 0.475, mid);
    walls.box(m.gold, 0.08, 0.035, l, at + inward * 0.04, P + 0.97, mid);
  };
  stretch(outer, z[1], z[0]);
  let from = z[1];
  for (const d of DOORS.filter((o) => o.room === room).sort((a, b) => b.z - a.z)) {
    stretch(inner, from, d.z + DOOR.w / 2 + 0.3);
    from = d.z - DOOR.w / 2 - 0.3;
    walls.box(plaster, 0.1, height - DOOR.h - 0.3, DOOR.w + 0.6, inner + Math.sign(side) * -0.05, P + (height + DOOR.h + 0.3) / 2, d.z);
  }
  stretch(inner, from, z[0]);
  for (const [at, inward] of [[z[0], 1], [z[1], -1]] as const) {
    walls.box(plaster, w, height, 0.1, cx, P + height / 2, at - inward * 0.05);
    walls.box(m.lacquerDark, w, 0.95, 0.06, cx, P + 0.475, at + inward * 0.03);
    walls.box(m.gold, w, 0.035, 0.08, cx, P + 0.97, at + inward * 0.04);
  }
  for (const cornerX of x) for (const cornerZ of z) walls.box(m.lacquer, 0.36, height, 0.36, cornerX, P + height / 2, cornerZ);
  // Ceiling
  walls.box(m.lacquerDark, w, 0.1, len, cx, P + height + 0.05, cz);
  const beams = Math.round(len / 2.4);
  for (let i = 0; i <= beams; i++) walls.box(m.lacquer, w, 0.34, 0.26, cx, P + height - 0.17, z[0] + (i * len) / beams);
  for (const k of [-1, 0, 1]) walls.box(m.lacquerDark, 0.22, 0.22, len, cx + (k * w) / 3.2, P + height - 0.42, cz);
  walls.into(g, { cast: false });
  return g;
}
