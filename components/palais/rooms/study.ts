import * as THREE from 'three';
import { FAMILIES } from '@/lib/palais/content';
import { BLOCKS } from '@/lib/palais/stations';
import { solo } from '../build';
import * as fx from '../effects';
import { GlossyFloor } from '../GlossyFloor';
import type { Workshop } from '../materials';
import * as tex from '../textures';
import type { Furnish } from './furnish';
import { drawn, FONTS } from './lettering';

const ease = THREE.MathUtils.smoothstep;
/** What he seals with, what he writes on, and the gold of his letters. */
const PASTE = '#14305f';
const PAPER = '#dcc493';
const GILT = '#e3b25c';
const COLS = Math.max(...FAMILIES.map((f) => f.skills.length));

/** The faces of the seals: a skill each, a row for each family. Dark letters cut in gold leaf. */
function engraved(cell: number) {
  const face = (size: number) => `700 ${size}px ${FONTS.latin()}`;
  return drawn(COLS * cell, FAMILIES.length * cell, [face(60)], (c) => {
    const px = cell / 256;
    c.fillStyle = '#b57f33';
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    FAMILIES.forEach((f, r) =>
      f.skills.forEach((name, i) => {
        const [x, y] = [i * cell, r * cell];
        const g = c.createRadialGradient(x + cell / 2, y + cell / 2, cell * 0.1, x + cell / 2, y + cell / 2, cell * 0.72);
        g.addColorStop(0, '#e6b45c');
        g.addColorStop(1, '#b27a2e');
        c.fillStyle = g;
        c.fillRect(x, y, cell, cell);
        // Two words stand one above the other: the letters can be larger
        const lines = name.split(' ');
        let size = 92 * px;
        do c.font = face((size -= 2 * px));
        while (Math.max(...lines.map((l) => c.measureText(l).width)) > cell - 40 * px && size > 24 * px);
        const cut = (dx: number, dy: number, colour: string) => {
          c.strokeStyle = c.fillStyle = colour;
          c.lineWidth = 5 * px;
          c.strokeRect(x + 11 * px + dx, y + 11 * px + dy, cell - 22 * px, cell - 22 * px);
          lines.forEach((l, k) => c.fillText(l, x + cell / 2 + dx, y + cell * 0.52 + (k - (lines.length - 1) / 2) * size * 0.92 + dy));
        };
        cut(1.4 * px, 2 * px, '#ffe2a0');
        cut(0, 0, '#120f16');
      })
    );
  });
}

/** The name of each family, on the post of the cabinet. */
const tags = () => {
  const font = `400 84px ${FONTS.brush()}`;
  return drawn(440, 256, [font], (c) => {
    c.fillStyle = '#0b0d16';
    c.fillRect(0, 0, 440, 256);
    c.font = font;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.strokeStyle = c.fillStyle = GILT;
    c.lineWidth = 5;
    FAMILIES.forEach((f, i) => {
      c.strokeRect(i * 110 + 9, 9, 92, 238);
      c.fillText(f.hanzi, i * 110 + 55, 130);
    });
  });
};

/** Paper that has seen a few winters. */
function aged(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed = 7) {
  c.fillStyle = PAPER;
  c.fillRect(x, y, w, h);
  let a = seed;
  const r = () => ((a = (a * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 260; i++) {
    c.strokeStyle = `rgba(${r() < 0.5 ? '120, 84, 40' : '255, 244, 214'}, ${0.05 + r() * 0.08})`;
    c.lineWidth = 0.6 + r();
    const [px, py] = [x + r() * w, y + r() * h];
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(px + (r() - 0.5) * 60, py + (r() - 0.5) * 12);
    c.stroke();
  }
}

function seal(c: CanvasRenderingContext2D, x: number, y: number, s: number, word: string) {
  c.fillStyle = PASTE;
  c.fillRect(x - s / 2, y - s / 2, s, s);
  c.fillStyle = '#f3d79a';
  c.font = `400 ${s * 0.82}px ${FONTS.brush()}`;
  c.fillText(word, x, y + s * 0.05);
}

/** Black lacquer, a thread of gold along its edge. */
function board(c: CanvasRenderingContext2D, x: number, w: number, h: number) {
  const g = c.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#0a0d18');
  g.addColorStop(0.4, '#141a2e');
  g.addColorStop(1, '#080a12');
  c.fillStyle = g;
  c.fillRect(x, 0, w, h);
  c.strokeStyle = GILT;
  c.lineWidth = 3;
  c.strokeRect(x + 17, 17, w - 34, h - 34);
}

/** Beside the window, read from the right: a journey of a thousand li begins under one's feet. */
const couplet = () => {
  const font = `400 190px ${FONTS.brush()}`;
  return drawn(512, 1280, [font], (c) => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    ['千里之行', '始于足下'].forEach((line, i) => {
      board(c, i * 256, 256, 1280);
      c.fillStyle = GILT;
      c.font = font;
      [...line].forEach((x, k) => c.fillText(x, i * 256 + 128, 205 + k * 275));
      if (i) seal(c, 384, 1186, 52, '林');
    });
  });
};

/** On the wall one leaves by: the Way. */
const hanging = (sharp: number) => {
  const font = `400 430px ${FONTS.brush()}`;
  return drawn(512 * sharp, 1050 * sharp, [font], (c) => {
    c.scale(sharp, sharp);
    board(c, 0, 512, 1050);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = GILT;
    c.font = font;
    c.fillText('道', 256, 330);
    c.font = `400 70px ${FONTS.brush()}`;
    [...'道可道'].forEach((x, k) => c.fillText(x, 316, 690 + k * 88));
    [...'非常道'].forEach((x, k) => c.fillText(x, 206, 690 + k * 88));
    seal(c, 96, 930, 66, '林');
  });
};

/** The road on the scroll, 0..1 along it, 0..1 from far to near; and its four halts. */
const road = (x: number) => 0.56 + 0.2 * Math.sin(x * 9.2 + 0.4) * (1 - 0.35 * x) + 0.05 * Math.sin(x * 23);
const HALTS = [0.14, 0.38, 0.62, 0.86];

/** The scroll of his path, with and without its ink. */
async function scrolls(W: number) {
  const H = Math.round((W * 0.74) / 2.24);
  const font = `400 60px ${FONTS.brush()}`;
  const blank = (c: CanvasRenderingContext2D) => {
    aged(c, 0, 0, W, H);
    c.fillStyle = 'rgba(120, 78, 36, 0.35)';
    for (const y of [0, H * 0.955]) c.fillRect(0, y, W, H * 0.045);
  };
  const painted = (c: CanvasRenderingContext2D) => {
    blank(c);
    // Peaks in pale ink, their feet lost in the mist
    for (const [k, [x, w, h]] of ([[0.05, 0.11, 0.42], [0.25, 0.15, 0.5], [0.33, 0.09, 0.32], [0.5, 0.13, 0.44], [0.72, 0.16, 0.52], [0.8, 0.09, 0.34], [0.96, 0.1, 0.42]] as const).entries()) {
      const top = H * (0.62 - h);
      const g = c.createLinearGradient(0, top, 0, H * 0.6);
      g.addColorStop(0, k % 2 ? 'rgba(24, 48, 98, 0.66)' : 'rgba(30, 70, 104, 0.58)');
      g.addColorStop(1, 'rgba(40, 66, 104, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo((x - w) * W, H * 0.62);
      c.bezierCurveTo((x - w * 0.4) * W, H * 0.5, (x - w * 0.34) * W, top, x * W, top);
      c.bezierCurveTo((x + w * 0.22) * W, top + H * 0.02, (x + w * 0.42) * W, H * 0.48, (x + w) * W, H * 0.62);
      c.fill();
    }
    // The road, one stroke that swells and thins
    c.fillStyle = 'rgba(10, 12, 22, 0.95)';
    for (let i = 0; i <= 1400; i++) {
      const x = 0.02 + (0.96 * i) / 1400;
      const r = W * (0.0048 + 0.0026 * Math.sin(x * 31) + 0.0016 * Math.sin(x * 83));
      c.beginPath();
      c.ellipse(x * W, road(x) * H, r, r * 1.5, 0, 0, 7);
      c.fill();
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    HALTS.forEach((x, i) => seal(c, x * W, road(x) * H, W * 0.05, '一二三四'[i]!));
  };
  return [await drawn(W, H, [font], blank), await drawn(W, H, [font], painted)] as const;
}

/** Its triangles from left to right: showing the first ones is unrolling it. */
function byColumn(g: THREE.BufferGeometry) {
  const uv = g.getAttribute('uv');
  const index = [...g.getIndex()!.array];
  const faces = Array.from({ length: index.length / 3 }, (_, i) => index.slice(i * 3, i * 3 + 3));
  const at = (f: number[]) => f.reduce((a, i) => a + uv.getX(i), 0);
  g.setIndex(faces.sort((a, b) => at(a) - at(b)).flat());
  return g;
}

/** Turns around its own middle, wherever Blender left it. */
function pivot(mesh: THREE.Mesh, at?: THREE.Vector3) {
  mesh.geometry.computeBoundingBox();
  const c = at ?? mesh.geometry.boundingBox!.getCenter(new THREE.Vector3());
  mesh.geometry.translate(-c.x, -c.y, -c.z);
  mesh.position.copy(c);
  return c;
}

/** Gold letters are seen in the dark too. */
const shines = (map: THREE.Texture, emissiveIntensity: number) => ({ emissive: '#ffffff', emissiveMap: map, emissiveIntensity });

/** The scholar's study: his skills cut in gilded seals, then the table where his path is told, before the moon. */
export async function buildStudy({ high, m, glow }: Workshop, furnish: Furnish) {
  // One after the other, a frame each: the visitor is walking meanwhile
  const faces = await engraved(high ? 256 : 160);
  const names = await tags();
  const verses = await couplet();
  // One brushes past this one: on a good machine its letters are drawn twice as fine
  const way = await hanging(high ? 2 : 1);
  const [blank, inked] = await scrolls(high ? 2048 : 1024);
  const room = await furnish('study', {
    seals: { map: faces, roughness: 0.42 },
    tags: { map: names, ...shines(names, 0.35), roughness: 0.5 },
    couplet: { map: verses, ...shines(verses, 0.22), roughness: 0.4 },
    hanging: { map: way, ...shines(way, 0.1), roughness: 0.4 }
  });
  const { group, part, lit } = room;
  group.add(solo(part('shade'), new THREE.MeshBasicMaterial({ map: tex.paper('#ffe0a4', '#e08334'), color: new THREE.Color(2.3, 1.9, 1.5) })));

  // The same black mirror as in the hall
  const slate = { map: m.stone[0].clone(), normalMap: m.stone[1].clone(), roughnessMap: m.stone[2].clone() };
  for (const t of Object.values(slate)) t.repeat.set(1, 1);
  const stone = lit({ ...slate, color: '#0b0f18', roughness: 0.2, normalScale: new THREE.Vector2(0.35, 0.35) }, null);
  const floor = new GlossyFloor(part('floor'), stone, { resolution: high ? 400 : 200, strength: 0.8, ripple: 0.03, blur: 0.03, dull: true, every: 2 });
  group.add(floor);

  // ── The scroll, its right roller, the brush that writes by itself ────────
  const sheet = byColumn(part('scroll'));
  const FACES = sheet.getIndex()!.count / 3;
  const bare = sheet.clone();
  const paper = [solo(sheet, lit({ map: inked, roughness: 0.9 })), solo(bare, lit({ map: blank, roughness: 0.9 }))];
  group.add(...paper);
  sheet.computeBoundingBox();
  const { min, max } = sheet.boundingBox!;
  const across = (x: number) => THREE.MathUtils.lerp(min.x, max.x, x);
  const roller = group.getObjectByName('roller') as THREE.Mesh;
  const end = pivot(roller);
  const brush = group.getObjectByName('brush') as THREE.Mesh;
  pivot(brush, new THREE.Vector3((min.x + max.x) / 2, max.y + 0.004, (min.z + max.z) / 2));

  const told = BLOCKS.path[0];
  // The road reaches each halt as its words come up
  const pace: [u: number, x: number][] = [[told - 0.24, 0.02], ...HALTS.map((x, i): [number, number] => [told - 0.03 + i * 0.17, x]), [told + 0.66, 0.98]];
  const reached = (u: number) => {
    const i = Math.max(1, pace.findIndex(([at]) => u < at));
    if (u >= pace.at(-1)![0]) return 0.98;
    const [[a, x], [b, y]] = [pace[i - 1]!, pace[i]!];
    return THREE.MathUtils.lerp(x, y, THREE.MathUtils.clamp((u - a) / (b - a), 0, 1));
  };

  // Moonlight through the round window, dust in it
  for (const [x, k] of [[15.35, 1], [16.4, 0.8]] as const) {
    const s = fx.shaft('#4f7be8', (high ? 0.07 : 0.09) * k);
    s.rotation.y = Math.PI / 2;
    s.scale.set(0.62, 0.42, 1);
    s.position.set(x, 3.85, -34.4);
    group.add(s);
  }
  group.add(fx.drift({ count: high ? 80 : 36, box: [6.5, 3.6, 11], center: [15.9, 2.3, -28.4], velocity: [0.015, 0.02, 0.02], sway: 0.22, size: 0.04, color: [0.75, 0.95, 1.5], opacity: 0.6, sprite: glow }));

  let last = -1;
  return {
    ...room,
    floor,
    update(camera: THREE.Camera, u: number) {
      room.update(camera);
      if (u === last) return;
      last = u;
      const open = 0.06 + 0.94 * ease(u, told - 0.62, told - 0.2);
      const ink = Math.min(open, reached(u));
      const [a, b] = [Math.round(ink * FACES) * 3, Math.round(open * FACES) * 3];
      sheet.setDrawRange(0, a);
      bare.setDrawRange(a, b - a);
      roller.position.x = end.x - (1 - open) * (max.x - min.x);
      roller.rotation.z = -(1 - open) * 34;
      const thick = 1 + 0.7 * (1 - open);
      roller.scale.set(thick, thick, 1);
      roller.position.y = end.y + 0.04 * (thick - 1);
      // Before and after its stroke, the brush hovers
      const writing = ease(u, told - 0.3, told - 0.22) * (1 - ease(u, told + 0.68, told + 0.8));
      brush.position.set(across(ink), max.y + 0.004 + (1 - writing) * 0.07, THREE.MathUtils.lerp(min.z, max.z, road(ink)));
      brush.rotation.z = 0.1 * Math.sin(ink * 60) * writing;
    }
  };
}
