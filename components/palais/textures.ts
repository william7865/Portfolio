import * as THREE from 'three';
import type { DragonArt } from './dragon';
import { sculpt } from './relief';

/**
 * SPIKE — ornament drawn on canvases: gilding, painted beams, lattice, plaque.
 * Everything that would otherwise be a downloaded image but is flat pattern.
 */

function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  const c = el.getContext('2d')!;
  draw(c);
  return el;
}

function texture(el: HTMLCanvasElement, { color = false, repeat = [1, 1] as [number, number] } = {}) {
  const t = new THREE.CanvasTexture(el);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

type Tone = { ground: string; mid: string; high: string };
const HEIGHT: Tone = { ground: '#383838', mid: '#8c8c8c', high: '#f4f4f4' };

/** A drawing of heights. `layer` strokes everything twice, wide and low then thin and high: a rounded ridge. */
const relief = (w: number, h: number, paint: (c: CanvasRenderingContext2D, layer: (f: () => void) => void) => void) =>
  canvas(w, h, (c) => {
    c.fillStyle = HEIGHT.ground;
    c.fillRect(0, 0, w, h);
    c.lineCap = c.lineJoin = 'round';
    paint(c, (f) => {
      for (const [style, k] of [
        [HEIGHT.mid, 2.1],
        [HEIGHT.high, 1]
      ] as const) {
        c.strokeStyle = c.fillStyle = style;
        c.lineWidth = 7 * k;
        f();
      }
    });
  });

/** The dragon laid over whatever is drawn, with a dark groove around it so that it stands out. */
const lay = (c: CanvasRenderingContext2D, art: HTMLCanvasElement, x: number, y: number, w: number, h: number, turn = 0) => {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.shadowColor = '#000';
  c.shadowBlur = 16;
  c.drawImage(art, -w / 2, -h / 2, w, h);
  c.shadowBlur = 6;
  c.drawImage(art, -w / 2, -h / 2, w, h);
  c.restore();
};

type Put = typeof lay;
/** The curl every border of the palace is made of: a ruyi head, `w` wide. */
const curl = (put: Put, c: CanvasRenderingContext2D, art: DragonArt, x: number, y: number, w: number, turn = 0) =>
  put(c, art.curl, x, y, w, w * 0.833, turn);
/** The whole cloud, with its streamers. */
const drift = (put: Put, c: CanvasRenderingContext2D, art: DragonArt, x: number, y: number, w: number, turn = 0) =>
  put(c, art.cloud, x, y, w, w * 0.375, turn);

/** Ruyi heads all around a rectangle, `m` inside its edge, looking outward. */
function border(put: Put, c: CanvasRenderingContext2D, art: DragonArt, W: number, H: number, m: number, w: number) {
  const nx = Math.round((W - 2 * m) / (w * 1.12));
  const ny = Math.round((H - 2 * m) / (w * 1.12));
  for (let i = 1; i < nx; i++) {
    const x = m + ((W - 2 * m) * i) / nx;
    curl(put, c, art, x, m, w);
    curl(put, c, art, x, H - m, w, Math.PI);
  }
  for (let i = 1; i < ny; i++) {
    const y = m + ((H - 2 * m) * i) / ny;
    curl(put, c, art, m, y, w, -Math.PI / 2);
    curl(put, c, art, W - m, y, w, Math.PI / 2);
  }
  for (const [x, y, a] of [[m, m, -1], [W - m, m, 1], [W - m, H - m, 3], [m, H - m, -3]] as const) curl(put, c, art, x, y, w, (a * Math.PI) / 4);
}

/** A sky of carved clouds filling a rectangle; `s` is the size of the drawing, 512 at full size. */
function sky(c: CanvasRenderingContext2D, art: DragonArt, x: number, y: number, w: number, h: number, s: number) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  for (let j = 0; j * s < h; j++) for (let i = 0; i * s < w; i++) c.drawImage(art.clouds, x + i * s, y + j * s, s + 1, s + 1);
  c.restore();
}

/** Chased gold, tiled: a sky full of clouds. */
export const chased = (art: DragonArt) => sculpt(art.clouds, { depth: 3 });

/** Gold ring around a column: one row of clouds between two mouldings. */
export function ring(art: DragonArt) {
  const W = 1024;
  const H = 512;
  const height = relief(W, H, (c, layer) => {
    for (const x of [0, W / 2, W]) curl(lay, c, art, x, 150, 150, Math.PI);
    for (const x of [W / 4, (W * 3) / 4]) drift(lay, c, art, x, 285, 620);
    layer(() => {
      for (const y of [26, H - 26]) c.fillRect(0, y - 13, W, 26);
      for (const y of [58, H - 58]) c.fillRect(0, y - 5, W, 10);
    });
  });
  return sculpt(height, { depth: 3, repeat: [2, 1] });
}

/**
 * The bronze of the great columns, a third of the way around and `BRONZE.tall`
 * metres high: drums of tall leaves, of meanders and of clouds, between rings.
 */
export const BRONZE = { tall: 4, rings: [0, 1.32, 1.86, 2.06, 2.98, 3.5, 3.72] };
export function bronze(art: DragonArt) {
  const W = 512;
  const H = 2048;
  const up = (m: number) => H - (m / BRONZE.tall) * H;
  const height = relief(W, H, (c, layer) => {
    sky(c, art, 0, up(2.92), W, up(2.12) - up(2.92), W);
    layer(() => {
      // Leaves, one within the other, their points down
      const leaf = (x: number, w: number, k: number) => {
        const [top, low] = [up(1.24), up(0.1)];
        const y = (t: number) => top + (low - top) * t;
        c.beginPath();
        c.moveTo(x - w * k, y(0));
        c.bezierCurveTo(x - w * k, y(0.62 * k + 0.1), x - w * k * 0.5, y(0.75 * k + 0.12), x, y(0.86 * k + 0.12));
        c.bezierCurveTo(x + w * k * 0.5, y(0.75 * k + 0.12), x + w * k, y(0.62 * k + 0.1), x + w * k, y(0));
        c.stroke();
      };
      for (const x of [W / 4, (W * 3) / 4]) {
        for (const k of [0.92, 0.66, 0.4]) leaf(x, W / 4, k);
        c.beginPath();
        c.arc(x, up(0.86), 13, 0, 7);
        c.fill();
      }
      // Meanders
      const fret = (m: number, h: number, n: number) => {
        const s = W / n;
        for (let i = 0; i < n; i++) {
          const [x, y, q] = [i * s, up(m), (h / BRONZE.tall) * H];
          c.beginPath();
          for (const [a, b] of [[0.04, 0.9], [0.04, 0.1], [0.86, 0.1], [0.86, 0.72], [0.36, 0.72], [0.36, 0.42], [0.6, 0.42]] as const) c.lineTo(x + a * s, y - q + b * q);
          c.stroke();
        }
      };
      fret(1.42, 0.36, 4);
      fret(3.06, 0.36, 4);
      fret(3.56, 0.12, 8);
      fret(1.91, 0.1, 8);
      // Rings
      for (const m of [...BRONZE.rings, BRONZE.tall]) for (const d of [-0.035, 0.035]) c.fillRect(0, up(m + d) - 7, W, 14);
    });
  });
  return sculpt(height, { depth: 3.4, soft: 2.2 });
}

/**
 * The braid along the carpet, as in the film: on black silk, a vine of pale gold that winds from one side to the
 * other and curls up in each of its bends, between two plain threads. Its colours change along the way: see `hall`.
 */
export function braid() {
  const [W, H] = [128, 512];
  const cloth = canvas(W, H, (c) => {
    c.fillStyle = '#0a0b0c';
    c.fillRect(0, 0, W, H);
  });
  const height = canvas(W, H, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = c.fillStyle = '#fff';
    c.lineCap = c.lineJoin = 'round';
    for (const x of [0, W - 7]) c.fillRect(x, 0, 7, H);
    // One bend of it; the next is its mirror
    const LOOP = 128;
    type Points = [number, number][];
    /** Closes in on its middle as it turns, after the way that leads to it. */
    const curl = (x: number, y: number, r: number, from: number, turns: number, first: Points): Points => [
      ...first,
      ...Array.from({ length: 37 }, (_, k): [number, number] => {
        const a = from + (turns * Math.PI * 2 * k) / 36, q = r * (1 - (0.86 * k) / 36);
        return [x + q * Math.cos(a), y + q * Math.sin(a)];
      })
    ];
    const BEND: [number, Points][] = [
      [8, Array.from({ length: 33 }, (_, k): [number, number] => [W / 2 + 31 * Math.sin((k / 32) * Math.PI), k * 4])],
      [7, curl(50, 66, 29, -0.25, 1.45, [[60, -6], [68, 6], [75, 20], [79, 36], [80, 48]])],
      [5, curl(28, 22, 12, -0.9, -1.05, [[66, 3], [58, 8], [47, 9]])],
      [5, curl(30, 111, 12, 0.5, -1.1, [[79, 106], [68, 115], [54, 119]])]
    ];
    for (let i = -1; i <= H / LOOP; i++) {
      const at = ([x, y]: [number, number]): [number, number] => [i % 2 ? W - x : x, y + i * LOOP];
      for (const [wide, points] of BEND) {
        const way = points.map(at);
        c.lineWidth = wide;
        c.beginPath();
        c.moveTo(...way[0]!);
        for (let k = 1; k < way.length - 1; k++) {
          const [p, q] = [way[k]!, way[k + 1]!];
          c.quadraticCurveTo(...p, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
        }
        c.stroke();
      }
    }
  });
  return sculpt(height, { base: cloth, depth: 3, soft: 1.4, high: [236, 206, 142], rough: [0.6, 0.3] });
}

/** Ground tone of a drawing, read off its corner. */
function map0(c: CanvasRenderingContext2D) {
  const [r, g, b] = c.getImageData(2, 2, 1, 1).data;
  return `rgb(${r}, ${g}, ${b})`;
}

/** Painted architrave (caihua): blue, green and red fields, raised gold outlines, running dragons. */
export function paintedBeam(art: DragonArt) {
  const W = 1536;
  const H = 256;
  const field = (c: CanvasRenderingContext2D, x: number, w: number, inset: number) => {
    c.beginPath();
    c.moveTo(x + inset, H / 2);
    c.lineTo(x + 58, 16 + inset);
    c.lineTo(x + w - 58, 16 + inset);
    c.lineTo(x + w - inset, H / 2);
    c.lineTo(x + w - 58, H - 16 - inset);
    c.lineTo(x + 58, H - 16 - inset);
    c.closePath();
  };
  const FIELDS: [number, number, string, string][] = [
    [0, 300, '#0e4a63', '#12617d'],
    [300, 936, '#6d110d', '#7f1711'],
    [1236, 300, '#0e4a63', '#12617d']
  ];
  return embroidery(
    W,
    H,
    (c) => {
      c.fillStyle = '#0c4a38';
      c.fillRect(0, 0, W, H);
      for (const [x, w, a, b] of FIELDS) {
        field(c, x, w, 0);
        c.fillStyle = a;
        c.fill();
        field(c, x, w, 24);
        c.fillStyle = b;
        c.fill();
        // The white line painters leave along the gold
        field(c, x, w, 13);
        c.strokeStyle = '#d9d2bd';
        c.lineWidth = 3;
        c.stroke();
      }
    },
    (c) => {
      for (const [x, w] of FIELDS) {
        c.lineWidth = 8;
        field(c, x, w, 0);
        c.stroke();
        c.lineWidth = 4;
        field(c, x, w, 24);
        c.stroke();
      }
      c.fillRect(0, 0, W, 9);
      c.fillRect(0, H - 9, W, 9);
      // Two dragons running toward a pearl
      for (const d of [-1, 1]) {
        c.save();
        c.translate(W / 2 + d * 215, H / 2);
        c.scale(d, 1);
        stamp(c, art.tall, 0, 0, 178, 356, -Math.PI / 2);
        c.restore();
      }
      c.beginPath();
      c.arc(W / 2, H / 2, 19, 0, 7);
      c.fill();
      c.lineWidth = 5;
      c.beginPath();
      c.arc(W / 2, H / 2, 32, 0, 7);
      c.stroke();
      // Lotus rounds
      for (const x of [150, W - 150]) {
        for (let k = 0; k < 8; k++) {
          c.save();
          c.translate(x, H / 2);
          c.rotate((k * Math.PI) / 4);
          c.lineWidth = 5;
          c.beginPath();
          c.ellipse(0, -40, 17, 30, 0, 0, 7);
          c.stroke();
          c.beginPath();
          c.ellipse(0, -36, 6, 15, 0, 0, 7);
          c.fill();
          c.restore();
        }
        c.beginPath();
        c.arc(x, H / 2, 13, 0, 7);
        c.fill();
      }
      for (const x of [300, W - 300]) for (const [y, a] of [[30, Math.PI], [H - 30, 0]] as const) curl(stamp, c, art, x, y, 50, a);
    },
    2.2
  );
}

/** Window lattice. `glow` is what shines through, `bars` the wood in front. */
export function lattice(glow: [string, string], bars = '#1c0604', repeat: [number, number] = [1, 1]) {
  const S = 512;
  const el = canvas(S, S, (c) => {
    const g = c.createRadialGradient(S / 2, S / 2, 30, S / 2, S / 2, S * 0.7);
    g.addColorStop(0, glow[0]);
    g.addColorStop(1, glow[1]);
    c.fillStyle = g;
    c.fillRect(0, 0, S, S);
    c.strokeStyle = bars;
    c.lineWidth = 34;
    c.strokeRect(0, 0, S, S);
    c.lineWidth = 9;
    // Nested, stepped frames tied by short ties ("step by step" lattice)
    for (let k = 1; k <= 4; k++) {
      const m = k * 48;
      c.strokeRect(m, m, S - 2 * m, S - 2 * m);
      for (const f of [0.25, 0.5, 0.75]) {
        const at = m + (S - 2 * m) * f;
        c.beginPath();
        c.moveTo(at, m - 48);
        c.lineTo(at, m);
        c.moveTo(at, S - m);
        c.lineTo(at, S - m + 48);
        c.moveTo(m - 48, at);
        c.lineTo(m, at);
        c.moveTo(S - m, at);
        c.lineTo(S - m + 48, at);
        c.stroke();
      }
    }
    c.beginPath();
    c.moveTo(S / 2, 192);
    c.lineTo(S / 2, S - 192);
    c.moveTo(192, S / 2);
    c.lineTo(S - 192, S / 2);
    c.stroke();
  });
  return texture(el, { color: true, repeat });
}

/** Paper lantern skin: bright core, darker ribs and ends. */
export function lanternSkin(core: string, mid: string, edge: string, ribs = 0) {
  const el = canvas(512, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, edge);
    g.addColorStop(0.28, mid);
    g.addColorStop(0.55, core);
    g.addColorStop(0.8, mid);
    g.addColorStop(1, edge);
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 256);
    if (ribs) {
      c.strokeStyle = 'rgba(40,4,0,0.5)';
      c.lineWidth = 4;
      for (let i = 0; i < ribs; i++) {
        c.beginPath();
        c.moveTo((i * 512) / ribs, 0);
        c.lineTo((i * 512) / ribs, 256);
        c.stroke();
      }
    } else {
      // Six panels in a dark frame
      c.strokeStyle = '#2a0b04';
      c.lineWidth = 9;
      for (let i = 0; i <= 6; i++) {
        c.beginPath();
        c.moveTo((i * 512) / 6, 0);
        c.lineTo((i * 512) / 6, 256);
        c.stroke();
      }
      c.lineWidth = 14;
      c.strokeRect(0, 0, 512, 256);
      c.lineWidth = 3;
      c.beginPath();
      for (const y of [52, 204]) {
        c.moveTo(0, y);
        c.lineTo(512, y);
      }
      c.stroke();
    }
  });
  return texture(el, { color: true });
}

function familyOf(variable: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(variable).trim() || 'serif';
}

/** Blue imperial plaque, gold frame, two characters read downward. */
export async function plaque() {
  const fam = familyOf('--font-noto-serif-sc');
  await document.fonts.load(`700 200px ${fam}`, '林門').catch(() => undefined);
  const el = canvas(512, 768, (c) => {
    c.fillStyle = '#c08a30';
    c.fillRect(0, 0, 512, 768);
    c.fillStyle = '#6d1410';
    c.fillRect(26, 26, 460, 716);
    c.fillStyle = '#e0b04e';
    c.fillRect(62, 62, 388, 644);
    c.fillStyle = '#0a1f4a';
    c.fillRect(74, 74, 364, 620);
    c.fillStyle = '#f3cf74';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `700 262px ${fam}`;
    c.fillText('林', 256, 232);
    c.fillText('門', 256, 536);
  });
  return texture(el, { color: true });
}

/** Soft round falloff, for glows and dust. */
export function glowSprite() {
  const el = canvas(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.45)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.08)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  return texture(el);
}

// ── Gold over paint ────────────────────────────────────────────────────────

type Paint = (c: CanvasRenderingContext2D) => void;

/** `cloth` paints the ground, `gold` draws what is raised on it, in white on black. */
const embroidery = (w: number, h: number, cloth: Paint, gold: Paint, depth = 2.2, repeat: [number, number] = [1, 1]) => {
  const height = canvas(w, h, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = c.fillStyle = '#fff';
    c.lineCap = c.lineJoin = 'round';
    gold(c);
  });
  return sculpt(height, { base: canvas(w, h, cloth), depth, soft: 2, high: [238, 178, 78], rough: [0.62, 0.33], repeat });
};

const stamp = (c: CanvasRenderingContext2D, art: HTMLCanvasElement, x: number, y: number, w: number, h: number, turn = 0) => {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  // Twice: the drawing is a relief, and a faint one would not read as gold
  c.drawImage(art, -w / 2, -h / 2, w, h);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = 0.25;
  c.drawImage(art, -w / 2, -h / 2, w, h);
  c.restore();
};

// ── Around the throne ──────────────────────────────────────────────────────

/** The carved marble slab in the middle of the steps: a dragon rising from the waves. */
export function ramp(art: DragonArt) {
  const W = 768;
  const H = 1280;
  return sculpt(
    relief(W, H, (c, layer) => {
      layer(() => {
        c.strokeRect(20, 20, W - 40, H - 40);
        c.strokeRect(78, 78, W - 156, H - 156);
      });
      border(lay, c, art, W, H, 49, 48);
      sky(c, art, 86, 86, W - 172, H - 172, 596);
      for (let j = 0; j < 4; j++)
        for (let i = -1; i < 7; i++) {
          const x = 90 + i * 110 + (j % 2 ? 55 : 0);
          const y = H - 270 + j * 48;
          c.save();
          c.beginPath();
          c.rect(84, 84, W - 168, H - 168);
          c.clip();
          c.fillStyle = map0(c);
          c.beginPath();
          c.arc(x, y + 60, 64, Math.PI, 0);
          c.fill();
          layer(() => {
            for (const r of [58, 38, 18]) {
              c.beginPath();
              c.arc(x, y + 60, r, Math.PI, 0);
              c.stroke();
            }
          });
          c.restore();
        }
      lay(c, art.tall, W / 2, H / 2 - 70, 560, 1010);
    }),
    { depth: 6, soft: 4, low: [70, 72, 80], high: [176, 178, 184], rough: [0.9, 0.6], metal: 0 }
  );
}

/** Light behind paper, for windows whose lattice is real wood. */
export function paper(centre: string, edge: string) {
  const el = canvas(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 6, 64, 64, 88);
    g.addColorStop(0, centre);
    g.addColorStop(1, edge);
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  return texture(el, { color: true });
}
