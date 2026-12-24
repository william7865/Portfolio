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

/** The gallery: a gilded screen for each project, between cloths lit from their feet and windows open on the night. */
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
      c.fillStyle = 'rgba(10, 12, 24, 0.94)';
      c.font = brush;
      c.fillText(project.hanzi, x, y);
      const s = w * 0.03;
      c.fillStyle = '#a32a14';
      c.fillRect(x - s / 2, y + w * 0.062, s, s);
      c.fillStyle = '#f6dca0';
      c.font = small;
      c.fillText('林', x, y + w * 0.062 + s * 0.54);
    });
    silk.dispose();
    group.add(solo(part(`picture${i + 1}`), lit({ map, roughness: 0.62, metalness: 0 })));
  }

  // The black mirror of the great hall: the screens and the cloths burn in it a second time
  const slate = { map: m.stone[0].clone(), normalMap: m.stone[1].clone(), roughnessMap: m.stone[2].clone() };
  for (const t of Object.values(slate)) t.repeat.set(1, 1);
  const stone = lit({ ...slate, color: '#0b0f18', roughness: 0.2, normalScale: new THREE.Vector2(0.35, 0.35) }, null);
  const floor = new GlossyFloor(part('floor'), stone, { resolution: high ? 540 : 270, strength: 0.8, ripple: 0.03, blur: 0.03, dull: true, every: 2 });
  group.add(floor);

  // Moonlight through the two great windows, and the same few sparks as in the hall
  for (const z of [-11.8, -13.6, -21.4, -23.2]) {
    const s = fx.shaft('#4f7be8', high ? 0.06 : 0.08);
    s.scale.set(-0.62, 0.62, 0.62);
    s.position.set(-19.85, 5.6, z);
    group.add(s);
  }
  group.add(fx.drift({ count: high ? 80 : 36, box: [7, 5, 18], center: [-15.9, 2.8, -15.5], velocity: [0.05, -0.06, 0.04], sway: 0.3, size: 0.045, color: [0.75, 0.95, 1.5], opacity: 0.7, sprite: glow }));
  return {
    ...room,
    update(camera: THREE.Camera, u: number) {
      room.update(camera);
      // The hall is out of sight then: its own mirror rests
      floor.live = u > FROM.gallery + 0.6 && u < FROM.crossing + 0.05;
    }
  };
}
