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

/** One auspicious cloud head (ruyi): two curls meeting under a lobe. */
function cloud(c: CanvasRenderingContext2D, x: number, y: number, s: number, flip = 1) {
  c.save();
  c.translate(x, y);
  c.scale(s * flip, s);
  c.beginPath();
  for (const d of [-1, 1]) {
    c.moveTo(0, 0.55);
    c.bezierCurveTo(d * 0.75, 0.6, d * 1.0, -0.05, d * 0.55, -0.12);
    c.bezierCurveTo(d * 0.25, -0.15, d * 0.22, 0.25, d * 0.5, 0.2);
  }
  c.moveTo(-0.55, -0.12);
  c.bezierCurveTo(-0.5, -0.75, 0.5, -0.75, 0.55, -0.12);
  c.moveTo(0.5, 0.55);
  c.bezierCurveTo(1.1, 0.7, 1.4, 0.4, 1.7, 0.6);
  c.stroke();
  c.restore();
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

/** One leaf of the throne screen: fretwork border, a dragon in the clouds, peaks rising from the sea. */
export function screenPanel(art: DragonArt) {
  const W = 512;
  const H = 1536;
  const height = relief(W, H, (c, layer) => {
    layer(() => {
      c.strokeRect(16, 16, W - 32, H - 32);
      c.strokeRect(66, 66, W - 132, H - 132);
      const fret = (x: number, y: number, a: number) => {
        c.save();
        c.translate(x, y);
        c.rotate(a);
        c.lineWidth *= 0.62;
        c.beginPath();
        for (const [px, py] of [[-19, 12], [-19, -12], [13, -12], [13, 6], [-7, 6], [-7, -3], [4, -3]] as const) c.lineTo(px, py);
        c.stroke();
        c.restore();
      };
      for (let y = 64; y < H - 40; y += 45.4) {
        fret(41, y, Math.PI / 2);
        fret(W - 41, y, -Math.PI / 2);
      }
      for (let x = 86; x < W - 60; x += 48.5) {
        fret(x, 41, 0);
        fret(x, H - 41, Math.PI);
      }
    });
    c.save();
    c.beginPath();
    c.rect(74, 74, W - 148, H - 148);
    c.clip();
    sky(c, art, 74, 74, W - 148, H - 148, 364);
    lay(c, art.tall, W / 2, 640, 400, 980);
    // Three peaks, each hiding what is behind it
    const ground = c.fillStyle;
    for (const [x, h, w] of [[140, 210, 150], [385, 240, 150], [256, 320, 190]] as const) {
      const top = H - 300 - h;
      c.fillStyle = map0(c);
      c.beginPath();
      c.moveTo(x - w, H - 260);
      c.bezierCurveTo(x - w * 0.5, H - 330, x - 40, top + 60, x, top);
      c.bezierCurveTo(x + 40, top + 60, x + w * 0.5, H - 330, x + w, H - 260);
      c.fill();
      layer(() => {
        for (let k = 0; k < 4; k++) {
          c.beginPath();
          c.moveTo(x - w + k * w * 0.24, H - 260);
          c.bezierCurveTo(x - w * 0.5 + k * w * 0.12, H - 330, x - 40 + k * 10, top + 60 + k * 50, x, top + k * 56);
          c.bezierCurveTo(x + 40 - k * 10, top + 60 + k * 50, x + w * 0.5 - k * w * 0.12, H - 330, x + w - k * w * 0.24, H - 260);
          c.stroke();
        }
      });
    }
    c.fillStyle = ground;
    // The sea: overlapping fans
    for (let j = 0; j < 6; j++)
      for (let i = -1; i < 6; i++) {
        const x = i * 96 + (j % 2 ? 48 : 0) + 30;
        const y = H - 300 + j * 46;
        c.fillStyle = map0(c);
        c.beginPath();
        c.arc(x, y + 48, 56, Math.PI, 0);
        c.fill();
        layer(() => {
          c.lineWidth *= 0.7;
          for (const r of [52, 36, 20]) {
            c.beginPath();
            c.arc(x, y + 48, r, Math.PI, 0);
            c.stroke();
          }
        });
      }
    c.restore();
  });
  return sculpt(height, { depth: 4 });
}

/** Ground tone of a drawing, read off its corner. */
function map0(c: CanvasRenderingContext2D) {
  const [r, g, b] = c.getImageData(2, 2, 1, 1).data;
  return `rgb(${r}, ${g}, ${b})`;
}

/** Gold cuff at the foot of a column: relief, and a flame-shaped upper edge in alpha. */
export function goldCuff(art: DragonArt) {
  const W = 1024;
  const H = 256;
  const edge = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(0, H);
    c.lineTo(0, 90);
    const n = 6;
    const step = W / n;
    for (let i = 0; i < n; i++) {
      const x = i * step;
      c.bezierCurveTo(x + step * 0.1, 40, x + step * 0.22, 110, x + step * 0.3, 70);
      c.bezierCurveTo(x + step * 0.36, 20, x + step * 0.46, 40, x + step * 0.5, 6);
      c.bezierCurveTo(x + step * 0.54, 40, x + step * 0.64, 20, x + step * 0.7, 70);
      c.bezierCurveTo(x + step * 0.78, 110, x + step * 0.9, 40, x + step, 90);
    }
    c.lineTo(W, H);
    c.closePath();
  };
  const alpha = canvas(W, H, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#fff';
    edge(c);
    c.fill();
  });
  const height = relief(W, H, (c, layer) => {
    // One cloud under every flame, its streamers meeting those of the next
    for (let i = 0; i < 6; i++) drift(lay, c, art, ((i + 0.5) * W) / 6, 150, 232);
    for (let i = 0; i <= 6; i++) curl(lay, c, art, (i * W) / 6, 208, 58);
    layer(() => {
      edge(c);
      c.stroke();
      c.fillRect(0, H - 22, W, 9);
    });
  });
  return { alpha: texture(alpha), matter: sculpt(height, { depth: 3 }) };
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

/** One ceiling coffer: a gold dragon curled in a blue round, clouds in the corners. */
export function coffer(art: DragonArt, repeat: [number, number]) {
  return embroidery(
    512,
    512,
    (c) => {
      c.fillStyle = '#0b3a2f';
      c.fillRect(0, 0, 512, 512);
      c.fillStyle = '#0d3f5e';
      c.beginPath();
      c.arc(256, 256, 170, 0, 7);
      c.fill();
    },
    (c) => {
      c.lineWidth = 14;
      c.strokeRect(22, 22, 468, 468);
      c.lineWidth = 9;
      c.beginPath();
      c.arc(256, 256, 172, 0, 7);
      c.stroke();
      stamp(c, art.round, 256, 256, 326, 326);
      for (const [x, y, a] of [[76, 76, -1], [436, 76, 1], [436, 436, 3], [76, 436, -3]] as const) curl(stamp, c, art, x, y, 84, (a * Math.PI) / 4);
    },
    2.2,
    repeat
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

/** The great gold disc behind the throne: one character in relief, clouds around. */
export async function throneDisc() {
  const fam = familyOf('--font-ma-shan');
  await document.fonts.load(`400 200px ${fam}`, '林').catch(() => undefined);
  // Drawn later: only the font has to be waited for
  return (art: DragonArt) => {
  const height = relief(1024, 1024, (c, layer) => {
    for (const [n, r, draw, w] of [[12, 440, drift, 236], [20, 331, curl, 84]] as const)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        draw(lay, c, art, 512 + Math.sin(a) * r, 512 - Math.cos(a) * r, w, a);
      }
    layer(() => {
      for (const r of [502, 385, 278]) {
        c.beginPath();
        c.arc(512, 512, r, 0, 7);
        c.stroke();
      }
    });
    layer(() => {
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `400 440px ${fam}`;
      c.fillText('林', 512, 522);
    });
  });
  // What glows: the character first, the ornament barely
  const lit = canvas(1024, 1024, (c) => {
    c.fillStyle = '#0c0c0c';
    c.fillRect(0, 0, 1024, 1024);
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `400 440px ${fam}`;
    c.fillText('林', 512, 522);
  });
  return { matter: sculpt(height, { depth: 4 }), lit: texture(lit, { color: true }) };
  };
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

// ── The emperor ────────────────────────────────────────────────────────────

type Paint = (c: CanvasRenderingContext2D) => void;

/** Cloth with gold thread: `cloth` paints the silk, `gold` draws the embroidery in white on black. */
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

/** Silk damask: a cloud pattern woven tone on tone. */
function damask(c: CanvasRenderingContext2D, w: number, h: number, ground: string, thread: string, step: number) {
  c.fillStyle = ground;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = thread;
  c.lineCap = 'round';
  c.lineWidth = 0.16;
  for (let j = 0; j * step * 0.6 < h + step; j++)
    for (let i = 0; i * step < w + step; i++) cloud(c, i * step + (j % 2 ? step / 2 : 0), j * step * 0.6, step * 0.26, j % 2 ? 1 : -1);
}

/** Rows of rolling waves, each hiding the one behind. */
function sea(c: CanvasRenderingContext2D, w: number, y: number, r: number, rows: number) {
  const n = Math.round(w / (r * 1.7));
  const step = w / n;
  for (let j = 0; j < rows; j++)
    for (let i = -1; i <= n; i++) {
      const x = i * step + (j % 2 ? step / 2 : 0);
      const cy = y + j * r * 0.62 + r;
      c.fillStyle = '#000';
      c.beginPath();
      c.arc(x, cy, r, Math.PI, 0);
      c.fill();
      for (const k of [0.94, 0.68, 0.42, 0.18]) {
        c.lineWidth = r * 0.075;
        c.beginPath();
        c.arc(x, cy, r * k, Math.PI, 0);
        c.stroke();
      }
    }
  c.fillStyle = '#fff';
}

const stamp = (c: CanvasRenderingContext2D, art: HTMLCanvasElement, x: number, y: number, w: number, h: number, turn = 0) => {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  // Twice: the drawing is a relief, and faint thread would not read as gold
  c.drawImage(art, -w / 2, -h / 2, w, h);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = 0.25;
  c.drawImage(art, -w / 2, -h / 2, w, h);
  c.restore();
};

/** Around: u, front in the middle. Up: from the hem to the neck. */
export function robe(art: DragonArt, size = 2048) {
  const k = size / 2048;
  const S = 2048;
  const scaled = (f: Paint): Paint => (c) => {
    c.save();
    c.scale(k, k);
    f(c);
    c.restore();
  };
  const hem = 120;
  return embroidery(
    size,
    size,
    scaled((c) => {
      damask(c, S, S, '#120d14', '#1d1620', 118);
      const g = c.createLinearGradient(0, S - 470, 0, S - hem);
      g.addColorStop(0, 'rgba(16,40,74,0)');
      g.addColorStop(1, 'rgba(16,44,84,1)');
      c.fillStyle = g;
      c.fillRect(0, S - 470, S, 470);
      c.fillStyle = '#7d120d';
      c.fillRect(0, S - hem, S, hem);
    }),
    scaled((c) => {
      // Hem: fretted border, waves above, clouds drifting up the robe
      sea(c, S, S - 330, 74, 5);
      c.fillStyle = '#000';
      c.fillRect(0, S - hem, S, hem);
      c.fillStyle = '#fff';
      c.fillRect(0, S - hem, S, 9);
      c.fillRect(0, S - 26, S, 14);
      for (let i = 0; i < 32; i++) curl(stamp, c, art, i * 64 + 32, S - 70, 58);
      const clouds: [number, number, number][] = [
        [560, 1560, 44], [760, 1400, 36], [1290, 1400, 36], [1490, 1560, 44], [560, 1040, 40], [1490, 1040, 40],
        [800, 880, 32], [1250, 880, 32], [180, 1500, 44], [1870, 1500, 44], [330, 800, 36], [1720, 800, 36],
        [120, 1000, 40], [1930, 1000, 40], [860, 620, 28], [1190, 620, 28], [380, 380, 34], [1670, 380, 34]
      ];
      for (const [x, y, s] of clouds) drift(stamp, c, art, x, y, s * 4.6);
      // Dragons: chest, back, both shoulders, and climbing each side of the skirt
      const medal = (x: number, y: number, w: number, h: number) => {
        c.fillStyle = '#000';
        c.beginPath();
        c.ellipse(x, y, w / 2, h / 2, 0, 0, 7);
        c.fill();
        c.fillStyle = '#fff';
        c.lineWidth = 9;
        c.stroke();
        stamp(c, art.round, x, y, w * 0.95, h * 0.95);
      };
      medal(S / 2, 372, 560, 330);
      for (const x of [0, S]) {
        medal(x, 372, 560, 330);
        medal(x, 1230, 620, 640);
      }
      for (const x of [S * 0.25, S * 0.75]) medal(x, 236, 330, 200);
      stamp(c, art.tall, S * 0.335, 1250, 330, 780);
      c.save();
      c.translate(S * 0.665, 1250);
      c.scale(-1, 1);
      stamp(c, art.tall, 0, 0, 330, 780);
      c.restore();
    })
  );
}

/** Around: u. Along: from the shoulder to the wide cuff. */
export function sleeve(art: DragonArt, S = 1024) {
  const cuff = S * 0.17;
  return embroidery(
    S,
    S,
    (c) => {
      damask(c, S, S, '#120d14', '#1d1620', 92);
      c.fillStyle = '#7d120d';
      c.fillRect(0, 0, S, cuff);
    },
    (c) => {
      c.lineWidth = 7;
      for (const y of [8, cuff - 8]) c.fillRect(0, y - 5, S, 10);
      c.lineWidth = 6;
      const n = 12;
      for (let i = 0; i < n; i++) curl(stamp, c, art, ((i + 0.5) * S) / n, cuff / 2, S / n);
      // The two flat faces of the sleeve, each upright once the arm is raised
      for (const [x, a] of [[0, -1], [S, -1], [S / 2, 1]] as const) {
        c.lineWidth = 6;
        c.beginPath();
        c.ellipse(x, S * 0.45, S * 0.17, S * 0.21, 0, 0, 7);
        c.stroke();
        stamp(c, art.round, x, S * 0.45, S * 0.4, S * 0.32, (a * Math.PI) / 2);
      }
      for (const x of [S * 0.25, S * 0.75])
        for (let i = 0; i < 4; i++) drift(stamp, c, art, x + (i % 2 ? 24 : -24), S * (0.28 + i * 0.17), 130);
    }
  );
}

/** Collar and edging (red and gold scrolls), or the belt (dark leather, gold plates, jade). */
export function band(art: DragonArt, belt: boolean) {
  const W = 128;
  const H = 512;
  return embroidery(
    W,
    H,
    (c) => {
      c.fillStyle = belt ? '#0f0a0a' : '#86150e';
      c.fillRect(0, 0, W, H);
      if (belt)
        for (let i = 0; i < 2; i++) {
          c.fillStyle = '#2f8a6d';
          c.beginPath();
          c.ellipse(W / 2, i * 256 + 128, 26, 44, 0, 0, 7);
          c.fill();
        }
    },
    (c) => {
      c.fillRect(0, 0, 9, H);
      c.fillRect(W - 9, 0, 9, H);
      if (!belt) {
        for (let i = 0; i < 6; i++) curl(stamp, c, art, W / 2, (i + 0.5) * (H / 6), 84);
        return;
      }
      for (let i = 0; i < 2; i++) {
        const y = i * 256 + 128;
        c.fillRect(18, y - 84, W - 36, 168);
        c.fillStyle = '#000';
        c.beginPath();
        c.ellipse(W / 2, y, 30, 50, 0, 0, 7);
        c.fill();
        c.fillStyle = '#fff';
      }
    },
    2.4,
    [1, belt ? 5 : 3]
  );
}

/** The panel hanging from the belt. It runs downward, seen upside down by the drawing. */
export function apron(art: DragonArt) {
  const W = 512;
  const H = 1536;
  const turned = (f: Paint): Paint => (c) => {
    c.save();
    c.translate(W, H);
    c.rotate(Math.PI);
    f(c);
    c.restore();
  };
  return embroidery(
    W,
    H,
    turned((c) => {
      damask(c, W, H, '#8a140d', '#9c2015', 110);
      c.fillStyle = '#17101a';
      c.fillRect(0, 0, 58, H);
      c.fillRect(W - 58, 0, 58, H);
      c.fillRect(0, H - 90, W, 90);
    }),
    turned((c) => {
      c.save();
      c.beginPath();
      c.rect(66, 0, W - 132, H - 98);
      c.clip();
      sea(c, W, H - 300, 62, 5);
      drift(stamp, c, art, 165, 130, 200);
      drift(stamp, c, art, 360, 215, 180);
      drift(stamp, c, art, 256, 1140, 220);
      c.restore();
      stamp(c, art.tall, W / 2, 690, 400, 860);
      for (const x of [58, W - 66]) c.fillRect(x, 0, 8, H - 90);
      c.fillRect(58, H - 98, W - 116, 8);
      for (const x of [0, W - 8]) c.fillRect(x, 0, 8, H);
      c.fillRect(0, H - 12, W, 12);
      for (let i = 0; i < 26; i++) for (const d of [-1, 1]) curl(stamp, c, art, W / 2 + d * (W / 2 - 31), 32 + i * 55, 46, (d * Math.PI) / 2);
      for (let i = 0; i < 6; i++) curl(stamp, c, art, 101 + i * 62, H - 53, 62);
    })
  );
}

/** Skin, eyes, brows and lips, wrapped around the head. Front in the middle; height is linear. */
export function faceSkin() {
  const W = 2048;
  const H = 1024;
  const X = (a: number) => W * (0.5 + a / (Math.PI * 2));
  const Y = (h: number) => (H * (1 - h)) / 2;
  const el = canvas(W, H, (c) => {
    c.fillStyle = '#c8946a';
    c.fillRect(0, 0, W, H);
    const soft = (a: number, h: number, rx: number, ry: number, rgb: string, o: number) => {
      c.save();
      c.translate(X(a), Y(h));
      c.scale(rx, ry);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(${rgb},${o})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    };
    soft(0, 0.55, 260, 130, '222,166,118', 0.5);
    soft(0, -0.05, 70, 150, '226,170,124', 0.45);
    soft(0, -0.75, 200, 130, '84,54,42', 0.4);
    soft(0, -0.24, 60, 40, '176,92,66', 0.4);
    for (const s of [-1, 1]) {
      soft(s * 0.68, -0.15, 130, 110, '178,84,62', 0.42);
      soft(s * 0.38, 0.1, 86, 50, '78,40,34', 0.55);
      soft(s * 1.0, -0.6, 170, 170, '80,52,42', 0.4);
      soft(s * 0.3, -0.3, 40, 60, '104,56,42', 0.4);
      // Eye: long, narrow, calm
      const x = X(s * 0.375);
      const y = Y(0.068);
      const lid = (up: number, down: number) => {
        c.beginPath();
        c.moveTo(x - s * 42, y + 5);
        c.quadraticCurveTo(x - s * 6, y - up, x + s * 48, y - 7);
        c.quadraticCurveTo(x + s * 4, y + down, x - s * 42, y + 5);
      };
      lid(27, 22);
      c.save();
      c.clip();
      c.fillStyle = '#d9cdbf';
      c.fillRect(x - 60, y - 40, 120, 80);
      c.fillStyle = '#24120b';
      c.beginPath();
      c.arc(x + s * 1, y - 3, 16.5, 0, 7);
      c.fill();
      c.fillStyle = '#050302';
      c.beginPath();
      c.arc(x + s * 1, y - 3, 8, 0, 7);
      c.fill();
      c.fillStyle = 'rgba(255,240,220,0.95)';
      c.beginPath();
      c.arc(x + 5, y - 8, 3.4, 0, 7);
      c.fill();
      c.fillStyle = 'rgba(30,12,8,0.45)';
      c.fillRect(x - 60, y - 24, 120, 13);
      c.restore();
      c.strokeStyle = '#1b0d08';
      c.lineCap = 'round';
      c.lineWidth = 6.5;
      c.beginPath();
      c.moveTo(x - s * 43, y + 6);
      c.quadraticCurveTo(x - s * 6, y - 27, x + s * 56, y - 11);
      c.stroke();
      c.lineWidth = 2.5;
      c.strokeStyle = 'rgba(70,34,24,0.8)';
      c.beginPath();
      c.moveTo(x - s * 38, y + 9);
      c.quadraticCurveTo(x + s * 4, y + 24, x + s * 48, y - 5);
      c.stroke();
      c.beginPath();
      c.moveTo(x - s * 34, y - 14);
      c.quadraticCurveTo(x - s * 2, y - 40, x + s * 52, y - 22);
      c.stroke();
      // Brow, hair by hair, rising outward
      c.strokeStyle = 'rgba(16,9,6,0.85)';
      for (let i = 0; i < 46; i++) {
        const k = i / 45;
        const bx = X(s * (0.17 + k * 0.48));
        const by = Y(0.215 + Math.sin(k * Math.PI * 0.62) * 0.075) + ((i * 7) % 5) - 2;
        const l = 17 * (1 - Math.abs(k - 0.4) * 0.9);
        c.lineWidth = 3.4;
        c.beginPath();
        c.moveTo(bx, by + l * 0.5);
        c.lineTo(bx + s * 13, by - l * 0.45);
        c.stroke();
      }
    }
    // Lips
    c.fillStyle = 'rgba(134,52,44,0.85)';
    c.beginPath();
    c.moveTo(X(-0.25), Y(-0.492));
    c.quadraticCurveTo(X(-0.08), Y(-0.415), X(0), Y(-0.44));
    c.quadraticCurveTo(X(0.08), Y(-0.415), X(0.25), Y(-0.492));
    c.quadraticCurveTo(X(0), Y(-0.65), X(-0.25), Y(-0.492));
    c.fill();
    c.strokeStyle = 'rgba(50,16,14,0.9)';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(X(-0.26), Y(-0.488));
    c.quadraticCurveTo(X(0), Y(-0.51), X(0.26), Y(-0.488));
    c.stroke();
    // Fine grain, so that skin does not look like plastic
    for (let i = 0; i < 5200; i++) {
      const a = Math.sin(i * 12.9898) * 43758.5453;
      const b = Math.sin(i * 78.233) * 12543.1234;
      c.fillStyle = i % 2 ? 'rgba(255,214,176,0.07)' : 'rgba(80,36,20,0.09)';
      c.fillRect((a - Math.floor(a)) * W, (b - Math.floor(b)) * H, 5, 5);
    }
  });
  return texture(el, { color: true });
}

// ── Around the throne ──────────────────────────────────────────────────────

/** Back of the throne: a coiled dragon in the clouds, inside a fretted frame. */
export function throneBack(art: DragonArt) {
  return sculpt(
    relief(768, 768, (c, layer) => {
      layer(() => {
        c.strokeRect(18, 18, 732, 732);
        c.strokeRect(70, 70, 628, 628);
      });
      border(lay, c, art, 768, 768, 44, 42);
      sky(c, art, 77, 77, 614, 614, 307);
      lay(c, art.round, 384, 392, 620, 620);
    }),
    { depth: 4 }
  );
}

/** Processional fan: a gold dragon on crimson silk, ringed with feathers. */
export function fan(art: DragonArt) {
  const S = 768;
  return embroidery(
    S,
    S,
    (c) => {
      c.fillStyle = '#113b34';
      c.fillRect(0, 0, S, S);
      c.lineCap = 'round';
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        c.strokeStyle = i % 2 ? '#1a6152' : '#0e4a6a';
        c.lineWidth = 15;
        c.beginPath();
        c.moveTo(S / 2 + Math.cos(a) * 270, S / 2 + Math.sin(a) * 270);
        c.lineTo(S / 2 + Math.cos(a) * 380, S / 2 + Math.sin(a) * 380);
        c.stroke();
      }
      c.fillStyle = '#86140d';
      c.beginPath();
      c.arc(S / 2, S / 2, 268, 0, 7);
      c.fill();
    },
    (c) => {
      c.lineWidth = 9;
      c.beginPath();
      c.arc(S / 2, S / 2, 268, 0, 7);
      c.stroke();
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        c.lineWidth = 6;
        c.beginPath();
        c.arc(S / 2 + Math.cos(a) * 332, S / 2 + Math.sin(a) * 332, 13, 0, 7);
        c.stroke();
      }
      stamp(c, art.round, S / 2, S / 2, 500, 500);
    }
  );
}

/** The rug in front of the throne. */
export function rug(art: DragonArt) {
  const W = 1024;
  const H = 768;
  return embroidery(
    W,
    H,
    (c) => {
      damask(c, W, H, '#6f110c', '#861a12', 100);
      c.lineWidth = 74;
      c.strokeStyle = '#10264a';
      c.strokeRect(37, 37, W - 74, H - 74);
      c.fillStyle = '#10264a';
      c.beginPath();
      c.ellipse(W / 2, H / 2, 260, 260, 0, 0, 7);
      c.fill();
    },
    (c) => {
      c.lineWidth = 8;
      c.strokeRect(8, 8, W - 16, H - 16);
      c.strokeRect(76, 76, W - 152, H - 152);
      c.beginPath();
      c.arc(W / 2, H / 2, 260, 0, 7);
      c.stroke();
      border(stamp, c, art, W, H, 42, 54);
      stamp(c, art.round, W / 2, H / 2, 490, 490);
      for (const d of [-1, 1]) for (const [x, y] of [[332, 160], [368, 384], [332, 608]] as const) drift(stamp, c, art, W / 2 + d * x, y, 190);
    },
    1.4
  );
}

/** The long carpet of the gallery: dragons in medallions, one after the other. Tiles along its length. */
export function runner(art: DragonArt, [ground, weave, edge] = ['#14284c', '#1c3563', '#5c120e']) {
  const W = 768;
  const H = 1290;
  return embroidery(
    W,
    H,
    (c) => {
      damask(c, W, H, ground!, weave!, 96);
      c.fillStyle = edge!;
      c.fillRect(0, 0, 92, H);
      c.fillRect(W - 92, 0, 92, H);
      c.beginPath();
      c.arc(W / 2, H / 2, 214, 0, 7);
      c.fill();
    },
    (c) => {
      for (const x of [10, 92, 104, W - 104, W - 92, W - 10]) c.fillRect(x - (x === 10 || x === W - 10 ? 4 : 2), 0, x === 10 || x === W - 10 ? 8 : 4, H);
      c.lineWidth = 7;
      for (const r of [214, 232]) {
        c.beginPath();
        c.arc(W / 2, H / 2, r, 0, 7);
        c.stroke();
      }
      const n = 15;
      for (let i = 0; i < n; i++) for (const d of [0, 1]) curl(stamp, c, art, d ? W - 51 : 51, ((i + 0.5) * H) / n, 58, d ? Math.PI / 2 : -Math.PI / 2);
      stamp(c, art.round, W / 2, H / 2, 396, 396);
      for (const [x, y] of [[W / 2, 190], [W / 2, H - 190], [206, 30], [W - 206, 30], [206, H - 30], [W - 206, H - 30]] as const) drift(stamp, c, art, x, y, 210);
    },
    1.3
  );
}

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
