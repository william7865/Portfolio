import * as THREE from 'three';
import { DESK, RACK, ROOMS } from '@/lib/palais/rooms';
import { FAMILIES } from '@/lib/palais/content';
import { instances, lathe, mat4, merged, Pile, solo, std } from '../build';
import type { Workshop } from '../materials';
import { TERRACE as P } from './hall';
import { drawn, FONTS } from './lettering';
import { shell } from './shell';

const SEAL = 0.33;
const ROW = 0.56;

/** The scholar's study: stone seals bearing his skills, and the writing table where his path is told. */
export async function buildStudy(shop: Workshop) {
  const { high, m, pause } = shop;
  const g = shell(shop, 'study', std({ color: '#33211a', roughness: 0.92 }));
  const { x, z } = ROOMS.study;

  // ── The rack of seals, one shelf per family ──────────────────────────────
  const rack = new Pile(high);
  const bottom = P + 1.15;
  const top = bottom + FAMILIES.length * ROW;
  for (let i = 0; i <= FAMILIES.length; i++) rack.box(m.lacquerDark, 0.36, 0.045, RACK.w, RACK.x, bottom + i * ROW, RACK.z);
  for (const e of [-1, 1]) {
    rack.box(m.lacquer, 0.4, top - P, 0.08, RACK.x, (top + P) / 2, RACK.z + (e * RACK.w) / 2);
    rack.box(m.gold, 0.42, 0.05, 0.1, RACK.x, top + 0.02, RACK.z + (e * RACK.w) / 2);
  }
  rack.box(m.lacquer, 0.03, top - bottom, RACK.w, RACK.x + 0.17, (top + bottom) / 2, RACK.z);
  rack.into(g, { cast: false });

  const COLS = Math.max(...FAMILIES.map((f) => f.skills.length));
  const CELL = 256;
  const face = `600 60px ${FONTS.latin()}`;
  const map = await drawn(COLS * CELL, FAMILIES.length * CELL, [face], (c) => {
    c.fillStyle = '#8c1c14';
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.strokeStyle = c.fillStyle = '#f6e6c4';
    FAMILIES.forEach((f, r) =>
      f.skills.forEach((name, i) => {
        c.lineWidth = 7;
        c.strokeRect(i * CELL + 20, r * CELL + 20, CELL - 40, CELL - 40);
        let size = 76;
        do c.font = face.replace('60px', `${(size -= 2)}px`);
        while (c.measureText(name).width > CELL - 64 && size > 24);
        c.fillText(name, (i + 0.5) * CELL, (r + 0.53) * CELL);
      })
    );
  });
  const stones: THREE.Matrix4[] = [];
  const faces: THREE.BufferGeometry[] = [];
  FAMILIES.forEach((f, r) =>
    f.skills.forEach((_, i) => {
      const y = top - (r + 1) * ROW + 0.03 + SEAL / 2;
      // Seen from the door, the row reads from left to right
      const at = RACK.z + (i - (f.skills.length - 1) / 2) * 0.42;
      stones.push(mat4(RACK.x - 0.02, y, at));
      const plane = new THREE.PlaneGeometry(SEAL - 0.03, SEAL - 0.03).rotateY(-Math.PI / 2).translate(RACK.x - 0.186, y, at);
      const uv = plane.getAttribute('uv') as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (i + uv.getX(k)) / COLS, 1 - (r + 1 - uv.getY(k)) / FAMILIES.length);
      faces.push(plane);
    })
  );
  g.add(
    instances(new THREE.BoxGeometry(0.33, SEAL, SEAL), std({ color: '#6f7f6c', roughness: 0.35 }), stones, { cast: false }),
    solo(merged(...faces), std({ map, roughness: 0.6 }))
  );
  await pause();

  // ── The writing table and its scroll ─────────────────────────────────────
  const desk = new Pile(high);
  const y = P + DESK.y;
  desk.box(m.lacquer, DESK.w, 0.09, DESK.d, DESK.x, y - 0.045, DESK.z);
  desk.box(m.gold, DESK.w + 0.02, 0.025, DESK.d + 0.02, DESK.x, y - 0.06, DESK.z);
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      desk.box(m.lacquer, 0.12, DESK.y - 0.09, 0.12, DESK.x + a * (DESK.w / 2 - 0.14), P + (DESK.y - 0.09) / 2, DESK.z + b * (DESK.d / 2 - 0.12));
  for (const b of [-1, 1]) desk.box(m.goldChased, DESK.w - 0.4, 0.14, 0.05, DESK.x, y - 0.2, DESK.z + b * (DESK.d / 2 - 0.1));
  // Brush pot, ink stone
  desk.add(m.jade, lathe([[0, 0], [0.09, 0], [0.1, 0.05], [0.085, 0.2], [0.1, 0.24], [0.08, 0.24], [0.07, 0.03], [0, 0.03]], 24), mat4(DESK.x + 1.3, y, DESK.z - 0.38));
  for (const [a, b] of [[0.18, 0.1], [-0.14, 0.2], [0.05, -0.2]] as const)
    desk.add(m.soot, new THREE.CylinderGeometry(0.009, 0.009, 0.42, 6).translate(0, 0.25, 0), mat4(DESK.x + 1.3, y + 0.03, DESK.z - 0.38, 0, 1, a, b));
  desk.box(m.soot, 0.3, 0.05, 0.22, DESK.x + 1.28, y + 0.025, DESK.z + 0.1);
  for (const e of [-1, 1])
    desk.add(m.lacquerDark, new THREE.CylinderGeometry(0.05, 0.05, 0.86, 14).rotateX(Math.PI / 2), mat4(DESK.x - 0.2 + e * 1.12, y + 0.05, DESK.z + 0.02));
  desk.into(g, { cast: false });
  const paper = solo(new THREE.PlaneGeometry(2.24, 0.78).rotateX(-Math.PI / 2), std({ color: '#ecdcb6', roughness: 0.9 }));
  paper.position.set(DESK.x - 0.2, y + 0.012, DESK.z + 0.02);
  g.add(paper);

  // ── The round window on the moon, and a lamp ─────────────────────────────
  const [wx, wy, wz] = [DESK.x, P + 2.75, z[0] + 0.02];
  const ring = new Pile(high);
  ring.add(m.lacquer, new THREE.TorusGeometry(1.28, 0.12, 12, 64), mat4(wx, wy, wz + 0.02));
  ring.add(m.gold, new THREE.TorusGeometry(1.17, 0.025, 8, 64), mat4(wx, wy, wz + 0.1));
  for (const k of [-0.6, 0, 0.6]) {
    const half = Math.sqrt(1.2 ** 2 - k ** 2);
    ring.box(m.lacquerDark, 0.05, half * 2, 0.05, wx + k, wy, wz + 0.05);
    ring.box(m.lacquerDark, half * 2, 0.05, 0.05, wx, wy + k, wz + 0.05);
  }
  ring.into(g, { cast: false });
  const night = solo(new THREE.CircleGeometry(1.24, 48), m.coolPaper);
  night.position.set(wx, wy, wz + 0.01);
  g.add(night);
  g.add(
    instances(new THREE.CylinderGeometry(0.33, 0.27, 0.72, 6, 1, true), m.paperLantern, [mat4(x[1] - 1, P + 3.5, -30), mat4(x[0] + 0.8, P + 3.5, -28)], {
      cast: false
    })
  );

  // Shelves of scrolls along the outer wall
  const shelves = new Pile(high);
  const rolls: THREE.Matrix4[] = [];
  for (let i = 0; i < 5; i++) shelves.box(m.lacquerDark, 0.5, 0.05, 4.6, x[1] - 0.26, P + 0.5 + i * 0.7, -31.6);
  for (const e of [-2.3, -0.77, 0.77, 2.3]) shelves.box(m.lacquer, 0.52, 3.4, 0.07, x[1] - 0.26, P + 1.7, -31.6 + e);
  shelves.into(g, { cast: false });
  for (let i = 0; i < 4; i++)
    for (let k = 0; k < 24; k++) {
      if ((k * 7 + i * 5) % 9 === 0) continue;
      rolls.push(mat4(x[1] - 0.27, P + 0.6 + i * 0.7 + (k % 3 === 1 ? 0.12 : 0), -33.7 + k * 0.18));
    }
  g.add(instances(new THREE.CylinderGeometry(0.07, 0.07, 0.42, 10).rotateZ(Math.PI / 2), std({ color: '#c9ad78', roughness: 0.85 }), rolls, { cast: false }));
  return g;
}
