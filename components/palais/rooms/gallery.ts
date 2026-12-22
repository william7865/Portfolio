import * as THREE from 'three';
import { PROJECTS } from '@/lib/palais/content';
import { solo } from '../build';
import { FROM } from '@/lib/palais/stations';
import * as fx from '../effects';
import { GlossyFloor } from '../GlossyFloor';
import type { Workshop } from '../materials';
import type { Furnish } from './furnish';
import { drawn, FONTS } from './lettering';

/** Painted for each project (tools/palais/rooms/paintings.py), and where its sky leaves room for a character. */
const PAINTED: Record<string, { file: string; at: [x: number, y: number] }> = {
  forkmap: { file: 'painting-map', at: [0.47, 0.13] },
  matchfit: { file: 'painting-vigour', at: [0.945, 0.13] },
  restaurant: { file: 'painting-feast', at: [0.47, 0.13] }
};

/** The gallery: a painting for each project, between windows open on the night. */
export async function buildGallery({ high, m, glow }: Workshop, furnish: Furnish) {
  const room = await furnish('gallery', {});
  const { group, own, lit, part } = room;

  for (const [i, project] of PROJECTS.entries()) {
    const { file, at } = PAINTED[project.slug]!;
    const silk = await own(`${file}`, true);
    const [w, h] = high ? [1536, 960] : [1024, 640];
    const brush = `400 ${Math.round(w * 0.1)}px ${FONTS.brush()}`;
    const small = `400 ${Math.round(w * 0.026)}px ${FONTS.brush()}`;
    const map = await drawn(w, h, [brush, small], (c) => {
      c.save();
      c.translate(0, h);
      c.scale(1, -1);
      c.drawImage(silk.image as ImageBitmap, 0, 0, w, h);
      c.restore();
      const [x, y] = [at[0] * w, at[1] * h];
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = 'rgba(30, 20, 16, 0.92)';
      c.font = brush;
      c.fillText(project.hanzi, x, y);
      const s = w * 0.03;
      c.fillStyle = '#a92417';
      c.fillRect(x - s / 2, y + w * 0.062, s, s);
      c.fillStyle = '#f0dfba';
      c.font = small;
      c.fillText('林', x, y + w * 0.062 + s * 0.54);
    });
    silk.dispose();
    group.add(solo(part(`picture${i + 1}`), lit({ map, roughness: 0.9 })));
  }

  // Tiles waxed by three centuries of slippers: they mirror the lanterns and the moon
  const tiles = { map: m.stone[0].clone(), normalMap: m.stone[1].clone(), roughnessMap: m.stone[2].clone() };
  for (const t of Object.values(tiles)) t.repeat.set(1, 1);
  const stone = lit({ ...tiles, color: '#5b5654', roughness: 0.42, normalScale: new THREE.Vector2(0.5, 0.5) });
  const floor = new GlossyFloor(part('floor'), stone, { resolution: high ? 540 : 270, strength: 1.5, ripple: 0.02, blur: 0.02 });
  group.add(floor);

  // Moonlight through the two great windows, dust in the lamplight
  for (const z of [-11.6, -13.9, -21.3, -23.6]) {
    const s = fx.shaft('#6f95e8', high ? 0.075 : 0.1);
    s.scale.set(-0.62, 0.5, 0.62);
    s.position.set(-19.85, 4.3, z);
    group.add(s);
  }
  group.add(fx.drift({ count: high ? 90 : 40, box: [7, 4, 18], center: [-15.9, 2.4, -15.5], velocity: [0.02, 0.015, 0.03], sway: 0.25, size: 0.022, color: [1, 0.72, 0.42], opacity: 0.55, sprite: glow }));
  return {
    ...room,
    update(camera: THREE.Camera, u: number) {
      room.update(camera);
      // The hall is out of sight then: its own mirror rests
      floor.live = u > FROM.gallery + 0.6 && u < FROM.crossing + 0.05;
    }
  };
}
