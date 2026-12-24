import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NIGHT } from '@/lib/palais/night';
import { TERRACE as P } from '@/lib/palais/rooms';
import { instances, lathe, mat4, Pile, plain, random } from '../build';
import { taper } from '../dragon';
import { buildRoof } from '../roof';
import * as tex from '../textures';

/**
 * The pavilion over the giant's seat. The film only shows its dark front, and nothing in it is quite straight: a roof
 * between two beaked beasts, a row of its tiles the moon has found, a board cut like a cloud, a phoenix of gold wire on
 * a lintel, a fringe. Whoever stands at his feet looks up under it, and sees other things: see canopy.ts. Both are made
 * here, and only one of them is there at a time.
 */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { throne: T, upper: B } = NIGHT;
const still = { cast: false };
export const PAVILION = { front: B.to - 0.2, eave: P + 16.1, ridge: 6.6, middle: B.to - 10.2 };
const { front: FRONT, eave: EAVE, ridge: RIDGE, middle: MIDDLE } = PAVILION;
const BEAM = EAVE - 1.1;
const POST = 5.5;
/** Nobody ever sees the roof from behind: cut short there, it lets the sky show around his cap. */
const BEHIND = 0.4;
const REAR = MIDDLE - 11 * BEHIND + 0.6;

type Matter = Record<'cast' | 'matt' | 'dark' | 'beast' | 'scaly', THREE.Material>;
/** @param shade the outline of a column of bronze @param dragon one that clings to it, made for the left side */
type Parts = { shade: [number, number][]; dragon: { scales: THREE.BufferGeometry; rest: THREE.BufferGeometry }; seg: number };

const glow = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), fog: false });

function shaftOf({ shade, seg }: Parts, tall: number) {
  const g = lathe(shade.filter(([, y]) => y < tall), seg);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const p = g.getAttribute('position');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, (p.getY(i) - 0.5) / tex.BRONZE.tall);
  return g;
}

/** What the film sees. The camera never stands in the middle: the front is a little to the left, the ridge further still. */
function inTheFilm(m: Matter, parts: Parts) {
  const group = new THREE.Group();
  const p = new Pile();
  const rnd = random(3);
  const [ASIDE, ABOVE] = [-0.26, -0.5];
  /** Its lower edge, and how far up what is drawn on it was moved since. */
  const [LINTEL, UP] = [13.15, 0.48];

  // ── The front: a board whose lower edge is a bank of clouds, and a lintel hung between the pillars ─────────────────
  const board = new THREE.Shape();
  board.moveTo(-11.8, 17.9);
  board.lineTo(-11.6, 16.3);
  /** A line that swells into small curls, as carvers end a cloud. */
  const curls = (points: [number, number][]) => {
    const line = new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const n = Math.max(24, Math.round(line.getLength() * 14));
    for (let i = 0; i <= n; i++) {
      const [q, t] = [line.getPointAt(i / n), line.getTangentAt(i / n)];
      const swell = 0.10 * Math.abs(Math.sin((i / n) * line.getLength() * 3.9)) ** 0.7;
      board.lineTo(q.x + t.y * swell, q.y - t.x * swell);
    }
  };
  curls([[-11.6, 16.3], [-10.4, 15.8], [-9.68, 15.44], [-9.35, 14.93], [-8.76, 14.48], [-8.1, 14.17], [-7.6, 14.04], [-6.2, 14.16]]);
  board.lineTo(-6.2, LINTEL);
  board.lineTo(5.68, LINTEL);
  board.lineTo(5.68, 14.06);
  curls([[5.68, 14.06], [7.0, 13.98], [7.6, 14.22], [8.12, 14.58], [8.55, 15.1], [8.8, 15.4], [10.0, 15.8], [11.2, 16.3]]);
  board.lineTo(11.4, 18.5);
  for (const [x, y] of [[9.8, 18.1], [6.4, 17.95], [5.8, 17.05], [-6.2, 17.05], [-6.7, 17.55], [-10, 17.62]] as const) board.lineTo(x, y);
  // It stands before the haze: its own dark, a little lighter towards the lamps below
  const shadow = new THREE.ShaderMaterial({
    vertexShader: 'varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying float vY; void main(){ gl_FragColor = vec4(mix(vec3(0.0016, 0.0118, 0.0185), vec3(0.0030, 0.0080, 0.0125), smoothstep(13.1, 16.6, vY)), 1.0); }'
  });
  p.add(shadow, new THREE.ExtrudeGeometry(board, { depth: 0.3, bevelEnabled: false, curveSegments: 1 }), mat4(0, 0, FRONT - 0.3));
  const teeth = Array.from({ length: 118 }, (_, i) => {
    const x = -6.1 + ((i + 0.2 + 0.6 * rnd()) / 118) * 11.7;
    // They hang in tufts
    const l = 0.10 + 0.40 * rnd() ** 2 + 0.22 * Math.max(0, Math.sin(x * 4.3) * Math.sin(x * 1.7 + 1));
    return new THREE.ConeGeometry(0.05 + 0.03 * rnd(), l, 4).rotateX(Math.PI).translate(x, LINTEL + 0.02 - l / 2, FRONT - 0.1);
  });
  p.add(shadow, mergeGeometries(teeth.map(plain)));

  // The phoenix: its wings are a few threads of gold that sweep down to one another, over two lines and a bracket
  const [thread, line, dim, pale] = [glow(0.105, 0.082, 0.046), glow(0.072, 0.070, 0.062), glow(0.021, 0.025, 0.028), glow(0.030, 0.045, 0.072)];
  const z = FRONT + 0.06;
  const wings = [
    ...[[1.66, 14.62, 0.30], [1.70, 14.40, 0.28], [1.52, 14.18, 0.20], [1.22, 13.98, 0.10]].map((w) => [1, ...w]),
    ...[[1.92, 14.58, 0.32], [2.14, 14.38, 0.28], [1.72, 14.16, 0.18], [1.30, 13.97, 0.10]].map((w) => [-1, ...w])
  ].map(([d, x, y, sag], k) => {
    const root = 0.14 + 0.09 * (k % 4);
    return taper([V(d! * root, 13.70 + 0.03 * (k % 4), 0), V(d! * (root + (x! - root) * 0.45), 13.70 + (y! - 13.70) * 0.45 - sag! * 0.62, 0), V(d! * (root + (x! - root) * 0.8), 13.70 + (y! - 13.70) * 0.8 - sag! * 0.35, 0), V(d! * x!, y!, 0)], (t) => 0.019 * Math.sin(Math.PI * (0.12 + 0.80 * t)) + 0.006, 16, 4);
  });
  p.add(thread, mergeGeometries(wings), mat4(0.05, UP, z));
  p.add(thread, taper([[-1.05, 13.42], [-1.02, 13.26], [-0.80, 13.17], [-0.55, 13.16], [-0.38, 13.02], [-0.21, 13.14], [0.08, 13.19], [0.38, 13.26], [0.45, 13.42]].map(([x, y]) => V(x, y, 0)), (t) => 0.018 + 0.022 * Math.sin(Math.PI * t), 34, 4), mat4(0, UP + 0.12, z));
  for (const [x0, x1, y] of [[-2.58, 2.02, 13.67], [-1.2, 2.0, 13.56]] as const) p.box(line, x1 - x0, 0.028, 0.02, (x0 + x1) / 2, y + UP, z);
  p.box(pale, 1.8, 0.03, 0.02, 2.5, LINTEL + 0.02, z);
  p.box(dim, 1.5, 0.025, 0.02, 1.0, 14.72 + UP, z);
  // Above, a lattice of which only a few bars show
  for (const [x, w] of [[-2.62, 0.14], [-2.1, 0.16], [-1.02, 0.30], [-0.3, 0.16], [0.62, 0.22], [1.2, 0.34], [2.06, 0.14], [2.6, 0.18]] as const) {
    for (const d of [-0.5, 0.5]) p.box(dim, 0.035, 0.50 + 0.14 * rnd(), 0.02, x + d * w, 15.62, z);
    if (w > 0.2) p.box(dim, w, 0.03, 0.02, x, 15.36, z);
  }
  for (const x of [2.7, 2.98, 3.32]) p.box(dim, 0.03, 0.3, 0.02, x, 14.72 + UP, z);
  // The heads of the two pillars of the middle
  for (const [x, d] of [[-4.46, 1], [-4.46, -1], [3.94, 1], [3.94, -1]] as const) p.add(line, new THREE.BoxGeometry(0.34, 0.03, 0.02), mat4(x + d * 0.2, 13.7, FRONT + 0.4, 0, 1, 0, d * 0.75));

  // ── The four pillars, a dragon on each of the outer ones, in the light of the gold on his knees ────────────────────
  const outer = shaftOf(parts, 14.1 - T.y);
  const inner = shaftOf(parts, 13.6 - T.y);
  group.add(
    instances(outer, m.cast, [mat4(ASIDE - 5.95, T.y, FRONT), mat4(ASIDE + 5.95, T.y, FRONT, Math.PI)], still),
    instances(inner, m.cast, [mat4(ASIDE - 4.2, T.y, FRONT), mat4(ASIDE + 4.2, T.y, FRONT, Math.PI)], still)
  );
  for (const d of [1, -1])
    for (const [g, mat] of [[parts.dragon.scales, m.scaly], [parts.dragon.rest, m.beast]] as const) {
      const mesh = instances(g, mat, [mat4(d * ASIDE - 5.95, 10.9, FRONT, 0.2)], { cast: false, receive: false });
      mesh.scale.x = d;
      group.add(mesh);
    }

  // ── The roof ─────────────────────────────────────────────────────────────
  // Thin: from below, a thick one would fill the hollow under their beaks
  p.box(m.matt, 16.5, 2.4, 0.3, ABOVE, EAVE + 6.45, MIDDLE);
  // Each end of the ridge grows into the neck of a beaked beast that looks at the other, its young beside it
  const beaked = new THREE.Shape([[0.44, -2.15], [0.25, -0.82], [0, 0.13], [0, 0.8], [-0.15, 1.27], [-0.475, 1.75], [-0.95, 2.0], [-1.43, 2.0], [-1.9, 1.9], [-2.24, 1.71], [-2.34, 1.52], [-2.2, 1.40], [-2.0, 1.45], [-1.65, 1.28], [-1.39, 0.9], [-1.29, 0.42], [-1.31, 0], [-1.35, -2.15]].map(([x, y]) => new THREE.Vector2(x, y)));
  const neck = new THREE.ExtrudeGeometry(beaked, { depth: 0.16, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.05, bevelSegments: 1, curveSegments: 3 }).translate(0, 0, -0.08);
  const top = EAVE + 7.72;
  for (const [x, k] of [[8.17, 1], [5.83, 0.64]] as const) {
    p.add(m.matt, neck, mat4(ABOVE + x, top, MIDDLE, 0, k));
    p.add(m.matt, neck, mat4(ABOVE - x, top, MIDDLE, Math.PI, k));
  }
  const claw = (...points: [number, number][]) => taper(points.map(([x, y]) => V(x, y, 0)), (t) => 0.27 * (1 - 0.94 * t ** 0.9), 14, 6);
  for (const [z, ...points] of [
    [-55, [-7.7, 19.7], [-8.46, 19.89], [-9.5, 20.35], [-10.4, 21.02], [-11.11, 21.9]],
    [-55, [-7.3, 19.6], [-7.98, 19.97], [-8.65, 20.48], [-9.21, 21.14]],
    [-53, [-7.6, 18.4], [-8.9, 18.61], [-10.3, 18.90], [-11.3, 19.34], [-11.95, 19.93]],
    [-55, [6.6, 19.5], [7.19, 19.79], [7.84, 20.22], [8.36, 20.79]],
    [-55, [6.7, 19.3], [7.42, 19.53], [8.57, 20.06], [9.55, 20.74], [10.21, 21.44]]
  ] as [number, ...[number, number][]][]) p.add(m.matt, claw(...points), mat4(0, 0, z));

  // ── What the moon has found of it ────────────────────────────────────────
  const [moonlit, faint, dusk] = [glow(0.85, 1.12, 1.6), glow(0.10, 0.17, 0.33), glow(0.034, 0.060, 0.115)];
  const [low, high] = [V(0, 19.56, -56.2), V(0, 22.05, -59.4)];
  /** They stand almost upright in the picture, while the slope they lie on runs away from it. */
  const drop = (x: number, k: number, lean = x * (x < 0 ? 0.085 : 0.035)) => {
    const at = (t: number, dx = 0) => V(x + lean * t + dx, low.y + (high.y - low.y) * t * k - 0.06 * Math.sin(Math.PI * t), low.z + (high.z - low.z) * t * k);
    return taper([at(0), at(0.3, 0.012), at(0.65, -0.016), at(1)], (t) => 0.030 + 0.088 * (1 - t) ** 1.4 * (0.8 + 0.4 * rnd()), 8, 5);
  };
  const row: THREE.BufferGeometry[] = [];
  // One by one on the left, close together on the right, where they run into one line
  for (let i = 0; i < 13; i++) row.push(drop(-4.78 + i * 0.51, i === 8 || i === 9 ? 0.52 : 0.92 + 0.12 * rnd()));
  for (let i = 0; i < 8; i++) row.push(drop(1.72 + i * 0.335, 0.96 + 0.1 * rnd()));
  row.push(taper([V(3.3, 19.56, -56.2), V(4.6, 19.55, -56.2), V(6.0, 19.52, -56.2)], (t) => 0.055 * (1 - 0.6 * t), 6, 5));
  for (const x of [-6.2, -5.93, -5.6, -5.28]) row.push(plain(new THREE.SphereGeometry(0.055, 6, 5)).translate(x, 19.58, -56.2));
  p.add(moonlit, mergeGeometries(row.map(plain)));
  // A length of the eave on the right, and three drops of light under it
  /** Closer to the gate, and yet at the same place in the picture. */
  const AHEAD = 0.955;
  const ahead = (x: number, y: number) => V(0.6 + (x - 0.6) * AHEAD, 2.8 + (y - 2.8) * AHEAD);
  const eave = (mat: THREE.Material, x0: number, y0: number, x1: number, y1: number, r: number) => p.add(mat, taper([ahead(x0, y0), ahead((x0 + x1) / 2, (y0 + y1) / 2 + 0.02), ahead(x1, y1)], (t) => r * (0.35 + 0.65 * Math.sin(Math.PI * t) ** 0.4), 8, 6), mat4(0, 0, FRONT + 1.5));
  eave(moonlit, 6.78, 17.24, 7.82, 17.31, 0.075);
  eave(dusk, 8.5, 17.62, 9.6, 17.76, 0.05);
  eave(dusk, -9.7, 17.2, -8.2, 17.14, 0.045);
  for (const [mat, x, y, r] of [[moonlit, 5.92, 16.9, 0.055], [glow(0.45, 0.62, 0.30), 6.5, 17.3, 0.06], [glow(0.24, 0.24, 0.22), -4.4, 16.62, 0.09]] as const) p.add(mat, new THREE.SphereGeometry(r, 8, 6).translate(...ahead(x, y).toArray()), mat4(0, 0, FRONT + 1.5));
  // The edges of the scales on the necks of the beasts
  const near = MIDDLE + 0.5;
  for (let i = 0; i < 8; i++) {
    p.box(moonlit, 0.42 + 0.02 * i, 0.075, 0.05, ABOVE + 8.24 + 0.025 * i, 24.62 - i * 0.21, near);
    if (i % 3) p.box(faint, 0.24, 0.06, 0.05, 5.2, 24.5 - i * 0.24, near);
  }
  for (const [x, y, l, mat] of [[-8.24, 23.9, 1.5, faint], [-7.98, 23.95, 1.9, faint], [-7.72, 23.8, 1.6, faint], [-7.52, 23.6, 1.1, faint]] as const) p.box(mat, 0.05, l, 0.05, x, y, near);
  for (let i = 0; i < 26; i++) p.box(faint, 0.045, 0.10, 0.05, -7.0 + 0.36 * (i % 4), 24.5 - 0.26 * Math.floor(i / 4) - 0.1 * rnd(), near);
  p.add(faint, taper([V(4.75, 23.0, 0), V(5.9, 22.74, 0), V(7.5, 22.7, 0)], () => 0.028, 8, 4), mat4(0, 0, near));
  p.into(group, still);
  return group;
}

/** What whoever stands at his feet sees over his head, but for the ceiling. */
function atHisFeet(m: Matter, parts: Parts) {
  const group = new THREE.Group();
  const frame = new Pile();
  const pillars = [-1, 1].flatMap((d) => [mat4(d * POST, T.y, FRONT, d > 0 ? Math.PI : 0), mat4(d * 5.1, T.y, REAR, d > 0 ? Math.PI : 0), mat4(d * 3.4, T.y, REAR - 1.4, 0)]);
  group.add(instances(shaftOf(parts, BEAM - T.y + 1), m.cast, pillars, still));
  for (const [z, up] of [[FRONT, 0], [REAR, 1.6]] as const) {
    frame.box(m.matt, 2 * POST + 3, 0.6, 0.9, 0, EAVE - 0.25 + up, z);
    frame.box(m.matt, 2 * POST + 1.6, 0.8, 0.7, 0, BEAM + 0.4 + up, z);
  }
  // A great dark mass of brackets under the eaves, its outline cut like clouds
  const cloud = new THREE.Shape();
  const [bx, by] = [POST + 5.2, EAVE + 0.4];
  cloud.moveTo(-bx, by);
  const lobes: [number, number][] = [[-bx - 0.2, by - 1.1], [-bx + 1.1, by - 2.3], [-bx + 2.7, by - 3.1], [-POST - 0.9, BEAM - 0.3], [-POST + 0.8, BEAM + 0.1]];
  let [px, py] = [-bx, by];
  const lobe = ([x, y]: [number, number], k: number) => {
    const [mx, my] = [(px + x) / 2, (py + y) / 2];
    const [dx, dy] = [x - px, y - py];
    cloud.bezierCurveTo(px + dx * 0.1 + dy * k, py + dy * 0.1 - dx * k, mx + dx * 0.4 + dy * k, my + dy * 0.4 - dx * k, x, y);
    [px, py] = [x, y];
  };
  for (const p of lobes) lobe(p, 0.42);
  cloud.lineTo(POST - 0.8, BEAM + 0.2);
  [px, py] = [POST - 0.8, BEAM + 0.2];
  for (const [x, y] of [...lobes.slice(0, -1).reverse(), [-bx, by] as [number, number]]) lobe([-x, y], 0.42);
  frame.add(m.matt, new THREE.ExtrudeGeometry(cloud, { depth: 0.7, bevelEnabled: false, curveSegments: 7 }), mat4(0, 0, FRONT + 0.6));
  // Rows of small brackets on it, and a fringe under the beam
  for (let i = 0; i < 17; i++)
    for (const [y, z] of [[EAVE - 0.5, 1.5], [EAVE + 0.2, 2]] as const) {
      frame.box(m.matt, 0.5, 0.36, 0.7, (i - 8) * 0.92 + (y > EAVE ? 0.46 : 0), y, FRONT + z);
      frame.box(m.matt, 0.18, 0.7, 0.5, (i - 8) * 0.92, y - 0.3, FRONT + z - 0.2);
    }
  const rnd = random(3);
  const fringe = Array.from({ length: 74 }, (_, i) => {
    const l = 0.28 + 0.3 * rnd() + (i % 7 ? 0 : 0.22);
    return new THREE.ConeGeometry(0.075, l, 4).rotateX(Math.PI).translate(((i + 0.5) / 74 - 0.5) * (2 * POST - 0.7), BEAM - l / 2 + 0.02, FRONT + 0.32);
  });
  frame.add(m.matt, mergeGeometries(fringe.map(plain)));
  frame.box(m.matt, RIDGE * 2 + 1, 0.8, 11.2 * (1 + BEHIND), 0, EAVE - 0.1, MIDDLE + 5.6 * (1 - BEHIND));
  frame.into(group, still);
  return group;
}

export function buildPavilion(high: boolean, m: Matter & { tiles: THREE.Material }, parts: Parts) {
  const group = new THREE.Group();
  const [film, close] = [inTheFilm(m, parts), atHisFeet(m, parts)];
  const roof = new THREE.Group();
  roof.position.set(0, EAVE + 6.4, MIDDLE);
  const { tiles, under } = buildRoof({ topX: RIDGE, topZ: 0.4, eaveX: 9.4, eaveZ: 11, yTop: 0, yEave: -6.4, lift: 0.7, pitch: high ? 0.62 : 0.9, simple: true });
  for (const g of [tiles, under]) {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) if (p.getZ(i) < 0) p.setZ(i, p.getZ(i) * BEHIND);
  }
  roof.add(instances(tiles, m.tiles, [mat4(0, 0, 0)], still), instances(under, m.matt, [mat4(0, 0, 0)], still));
  group.add(film, close, roof);
  return {
    group,
    /** @param near whoever looks is at his feet @param all both, to have them ready */
    show(near: boolean, all: boolean) {
      film.visible = all || !near;
      close.visible = all || near;
      // In the film it bows a little more: the moon must reach the tiles behind its edge
      roof.rotation.x = near ? 0 : 0.055;
      roof.position.x = near ? 0 : -0.5;
    }
  };
}
