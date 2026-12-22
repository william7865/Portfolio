import * as THREE from 'three';
import { PAINTING, PAINTINGS, ROOMS } from '@/lib/palais/rooms';
import { PROJECTS } from '@/lib/palais/content';
import { instances, mat4, solo, std } from '../build';
import type { Workshop } from '../materials';
import { TERRACE as P } from './hall';
import { drawn, FONTS } from './lettering';
import { shell } from './shell';

/** The gallery: one silk painting per project, each hung to be met face to face. */
export async function buildGallery(shop: Workshop) {
  const { m, pause } = shop;
  const g = shell(shop, 'gallery', std({ color: '#3a1a18', roughness: 0.92 }));

  const silk = std({ color: '#5a2420', roughness: 0.75 });
  const at = PAINTINGS.map((p) => mat4(p.x, P + PAINTING.y, p.z, p.ry));
  const put = (geo: THREE.BufferGeometry, material: THREE.Material) => g.add(instances(geo, material, at, { cast: false }));
  // Mount, gold thread around the picture, rollers
  put(new THREE.BoxGeometry(PAINTING.w + 0.66, PAINTING.h + 0.84, 0.03).translate(0, 0, 0.03), silk);
  put(new THREE.BoxGeometry(PAINTING.w + 0.08, PAINTING.h + 0.08, 0.02).translate(0, 0, 0.042), m.gold);
  for (const e of [-1, 1]) {
    const y = e * (PAINTING.h / 2 + 0.45);
    put(new THREE.CylinderGeometry(0.06, 0.06, PAINTING.w + 0.78, 16).rotateZ(Math.PI / 2).translate(0, y, 0.07), m.lacquerDark);
    put(new THREE.CylinderGeometry(0.075, 0.075, 0.09, 16).rotateZ(Math.PI / 2).translate(-(PAINTING.w / 2 + 0.43), y, 0.07), m.gold);
    put(new THREE.CylinderGeometry(0.075, 0.075, 0.09, 16).rotateZ(Math.PI / 2).translate(PAINTING.w / 2 + 0.43, y, 0.07), m.gold);
  }
  for (const [i, project] of PROJECTS.entries()) {
    const brush = `400 420px ${FONTS.brush()}`;
    const map = await drawn(1024, 640, [brush], (c) => {
      const paper = c.createRadialGradient(512, 320, 60, 512, 320, 640);
      paper.addColorStop(0, '#efe0bd');
      paper.addColorStop(1, '#cdb181');
      c.fillStyle = paper;
      c.fillRect(0, 0, 1024, 640);
      c.fillStyle = 'rgba(40, 20, 14, 0.86)';
      c.font = brush;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(project.hanzi, 512, 340);
    });
    const { x, z, ry } = PAINTINGS[i]!;
    const picture = solo(
      new THREE.PlaneGeometry(PAINTING.w, PAINTING.h).translate(0, 0, 0.056),
      std({ map, roughness: 0.85, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.06 })
    );
    picture.position.set(x, P + PAINTING.y, z);
    picture.rotation.y = ry;
    g.add(picture);
    await pause();
  }

  // Two lanterns by the inner wall, where nobody walks
  const { x, height } = ROOMS.gallery;
  const lamps = [-12, -20].map((z) => mat4(x[1] - 0.9, P + height - 1.5, z));
  g.add(instances(new THREE.CylinderGeometry(0.33, 0.27, 0.72, 6, 1, true), m.paperLantern, lamps, { cast: false }));
  return g;
}
