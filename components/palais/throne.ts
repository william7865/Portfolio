import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { cuesAt, type Cues } from '@/lib/palais/entrance';
import { instances, lathe, mat4, merged, Pile, solo, std } from './build';
import { dragon, girth, taper, type DragonArt, type DragonKit } from './dragon';
import type { Actor } from './actor';
import type { Sculpted } from './sculpted';
import { createEmperor } from './emperor';
import { lamplit } from './lanterns';
import { matterProps, type Matter } from './relief';
import { createSpirit } from './spirit';
import * as tex from './textures';
import * as fx from './effects';

/** SPIKE — the far end of the hall: dais, screens, throne, and the emperor. */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = THREE.MathUtils.smoothstep;

type Ctx = {
  actor: Actor;
  art: DragonArt;
  high: boolean;
  /** Height of the hall floor, and z of the throne. */
  floor: number;
  tz: number;
  disc: { matter: Matter; lit: THREE.Texture };
  gold: THREE.Material;
  goldChased: THREE.Material;
  goldScales: THREE.Material;
  kit: DragonKit;
  seat: Sculpted;
  lacquer: THREE.Material;
  bronze: THREE.Material;
  rug: THREE.Material;
};

const silkMat = (m: Matter, scale = 0.9) =>
  std({ ...matterProps(m, scale), side: THREE.DoubleSide });

/** A stand with five candles. Origin on the ground. */
export function candelabra(at: THREE.Matrix4[], gold: THREE.Material, high: boolean) {
  const arms = [0, 1, 2, 3].map((k) => (k * Math.PI) / 2 + Math.PI / 4);
  const seg = high ? 18 : 10;
  const dish: [number, number][] = [[0, 0], [0.05, 0.005], [0.085, 0.03], [0.08, 0.035], [0, 0.02]];
  const stand = merged(
    lathe([[0, 0], [0.24, 0], [0.26, 0.04], [0.17, 0.09], [0.08, 0.17], [0.045, 0.3], [0.04, 0.62], [0.085, 0.7], [0.04, 0.78], [0.034, 1.16], [0.07, 1.22], [0.035, 1.28], [0.03, 1.42]], seg),
    lathe(dish, seg).translate(0, 1.42, 0),
    ...arms.flatMap((a) => [
      taper([V(0, 1.0, 0), V(0.13, 0.94, 0), V(0.27, 1.0, 0), V(0.29, 1.2, 0)], () => 0.014, 12, 6).rotateY(a),
      lathe(dish, seg).translate(0.29, 1.2, 0).rotateY(a)
    ])
  );
  const tips = [V(0, 1.42, 0), ...arms.map((a) => V(0.29, 1.2, 0).applyAxisAngle(V(0, 1, 0), a))];
  const g = new THREE.Group();
  g.add(
    instances(stand, gold, at, { cast: false }),
    instances(
      merged(...tips.map((p) => new THREE.CylinderGeometry(0.024, 0.027, 0.17, 10).translate(p.x, p.y + 0.1, p.z))),
      std({ color: '#c42a18', roughness: 0.5, emissive: '#5a1206' }),
      at,
      { cast: false }
    ),
    instances(
      merged(...tips.map((p) => lathe([[0, 0], [0.014, 0.012], [0.02, 0.034], [0.012, 0.068], [0, 0.11]], 8).translate(p.x, p.y + 0.195, p.z))),
      lamplit(new THREE.MeshBasicMaterial({ color: new THREE.Color(5.5, 2.9, 1) })),
      at,
      { cast: false }
    )
  );
  return g;
}

export function buildThrone(c: Ctx) {
  const { art, kit, high, floor: P, tz, gold, goldChased, goldScales, lacquer, bronze } = c;
  const group = new THREE.Group();
  const top = P + 1.2;
  const pile = new Pile(high);
  // The throne and its emperor are sculpted at one size, then enlarged about the foot of the seat
  const K = 1.2;
  const chair = new THREE.Group();
  chair.scale.setScalar(K);
  chair.position.set(0, top * (1 - K), tz * (1 - K));
  group.add(chair);

  // ── Dais ─────────────────────────────────────────────────────────────────
  const BACK = 4.6;
  ([[2.5, 8.2], [2.1, 7.7], [1.7, 7.2]] as const).forEach(([front, half], i) => {
    const y = P + 0.2 + i * 0.4;
    const z = tz + (front - BACK) / 2;
    const d = front + BACK;
    pile.box(lacquer, half * 2, 0.4, d, 0, y, z);
    pile.box(gold, half * 2 + 0.08, 0.06, d + 0.08, 0, y + 0.164, z); // just under the lacquer, never level with it
    pile.box(gold, half * 2 + 0.05, 0.035, d + 0.05, 0, y - 0.16, z);
    pile.box(goldChased, half * 2 + 0.03, 0.17, d + 0.03, 0, y, z);
  });
  // Steps between the last two columns
  for (let i = 0; i < 5; i++) {
    const h = 1.006 - i * 0.2; // a hair above the tiers they cross
    pile.box(lacquer, 4.2, h, 0.34, 0, P + h / 2, tz + 1.86 + i * 0.32);
    pile.box(gold, 4.2, 0.03, 0.03, 0, P + h - 0.02, tz + 2.035 + i * 0.32);
  }
  for (const d of [-1, 1]) {
    pile.box(lacquer, 0.26, 0.26, 2.05, d * 2.24, P + 0.72, tz + 2.5, 0, 0.5586);
    pile.box(gold, 0.3, 0.05, 2.07, d * 2.24, P + 0.86, tz + 2.58, 0, 0.5586);
    pile.box(lacquer, 0.32, 0.62, 0.32, d * 2.24, P + 0.31, tz + 3.42);
    pile.add(gold, new THREE.SphereGeometry(0.15, 20, 14), mat4(d * 2.24, P + 0.74, tz + 3.42));
  }

  // Balustrade along the edge
  const posts: THREE.Matrix4[] = [];
  const rails: THREE.Matrix4[] = [];
  for (const d of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const x = d * (2.42 + i * 1.12);
      posts.push(mat4(x, top, tz + 1.5));
      if (i < 4) rails.push(mat4(x + d * 0.56, top, tz + 1.5));
    }
  group.add(
    instances(
      merged(
        new RoundedBoxGeometry(0.13, 0.6, 0.13, 1, 0.02).translate(0, 0.3, 0),
        lathe([[0, 0.58], [0.085, 0.6], [0.05, 0.65], [0.08, 0.72], [0.075, 0.8], [0.03, 0.86], [0, 0.87]], 14)
      ),
      gold,
      posts,
      { cast: false }
    ),
    instances(
      merged(
        new RoundedBoxGeometry(1.02, 0.07, 0.09, 1, 0.015).translate(0, 0.53, 0),
        new THREE.BoxGeometry(1.02, 0.05, 0.06).translate(0, 0.08, 0),
        new THREE.BoxGeometry(1.02, 0.03, 0.05).translate(0, 0.36, 0),
        ...[-0.4, -0.2, 0, 0.2, 0.4].map((x) => new THREE.CylinderGeometry(0.018, 0.018, 0.3, 8).translate(x, 0.21, 0)),
        ...[-0.3, -0.1, 0.1, 0.3].map((x) => new THREE.TorusGeometry(0.055, 0.012, 6, 16).translate(x, 0.44, 0))
      ),
      lacquer,
      rails,
      { cast: false }
    )
  );

  const mat = solo(
    new THREE.PlaneGeometry(5.2, 2.5).rotateX(-Math.PI / 2),
    c.rug
  );
  mat.position.set(0, top + 0.012, tz + 0.2);
  group.add(mat);

  // ── Throne ───────────────────────────────────────────────────────────────
  const body = solo(c.seat.part('throne'), c.seat.material);
  body.position.set(0, top, tz);
  chair.add(body);
  const back = solo(new THREE.BoxGeometry(1.36, 1.56, 0.1), std(matterProps(tex.throneBack(art), 1.1)));
  back.position.set(0, top + 1.46, tz - 0.82);
  chair.add(back);

  // The dragons of the throne: one on each arm, two on the crest facing a pearl
  const q = high ? 0.75 : 0.4;
  const arm = dragon(
    kit,
    [[-1.12, 1.92, -0.66], [-1.16, 1.62, -0.56], [-1.08, 1.28, -0.42], [-1.02, 1.0, -0.14], [-1.12, 0.97, 0.16], [-1.06, 1.0, 0.42], [-1.07, 1.16, 0.58], [-1.05, 1.24, 0.72]].map(
      ([x, y, z]) => V(x, y, z)
    ),
    { radius: 0.062, up: (_, T) => (Math.abs(T.y) > 0.8 ? V(0, 0.2, 1) : V(0, 1, 0.2)), legs: [[0.62, 1], [0.66, -1]], detail: q, headScale: 1.5 }
  );
  const crest = dragon(
    kit,
    [[-1.1, 2.0, -0.02], [-1.22, 2.24, 0.02], [-1.02, 2.46, 0.05], [-0.8, 2.34, 0.05], [-0.62, 2.42, 0.06], [-0.46, 2.6, 0.08], [-0.33, 2.66, 0.12], [-0.25, 2.63, 0.16]].map(
      ([x, y, z]) => V(x, y, z)
    ),
    { radius: 0.06, up: (_, T) => V(-T.y, T.x, 0.35), legs: [[0.45, 1], [0.66, -1]], splay: 0.45, detail: q, headScale: 1.35 }
  );
  for (const d of [1, -1])
    for (const [g, z] of [[arm, tz], [crest, tz - 0.8]] as const) {
      for (const [geo, m] of [[g.scales, goldScales], [g.rest, kit.material]] as const) {
        const mesh = solo(geo, m);
        mesh.scale.x = d;
        mesh.position.set(0, top, z);
        chair.add(mesh);
      }
    }
  const pearl = solo(
    new THREE.SphereGeometry(0.11, 24, 16),
    std({ color: '#f3e8d8', roughness: 0.15, emissive: '#ffb45a', emissiveIntensity: 0.9 })
  );
  pearl.position.set(0, top + 2.62, tz - 0.62);
  chair.add(pearl);

  // ── Behind the throne ────────────────────────────────────────────────────
  const leaf = std(matterProps(tex.screenPanel(art), 1.1));
  for (const d of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const x = d * (4.15 + i * 1.72);
      const h = 5.5 - i * 0.7;
      const ry = -d * (0.12 + i * 0.14);
      const z = tz - 2.7 + i * 0.34;
      const g = new THREE.BoxGeometry(1.6, h, 0.08);
      if (d > 0) {
        // Mirror the drawing, so that every dragon looks toward the throne
        const uv = g.getAttribute('uv') as THREE.BufferAttribute;
        for (let k = 0; k < uv.count; k++) uv.setX(k, 1 - uv.getX(k));
      }
      pile.add(leaf, g, mat4(x, top + 0.2 + h / 2, z, ry));
      const side = Math.cos(ry) * 0.85;
      for (const e of [-1, 1]) {
        const px = x + e * side;
        const pz = z - e * Math.sin(ry) * 0.85;
        pile.box(lacquer, 0.13, h + 0.55, 0.16, px, top + (h + 0.55) / 2, pz, ry);
        pile.add(gold, new THREE.SphereGeometry(0.085, 14, 10), mat4(px, top + h + 0.62, pz));
      }
      pile.box(goldChased, 1.62, 0.22, 0.13, x, top + h + 0.31, z, ry);
      pile.box(gold, 1.62, 0.05, 0.15, x, top + h + 0.45, z, ry);
      pile.box(goldChased, 1.62, 0.2, 0.13, x, top + 0.1, z, ry);
    }
  pile.into(group, { cast: false });

  const DISC_Y = top + 5.0;
  const disc = new THREE.Group();
  const sun = std({ ...matterProps(c.disc.matter, 1.2), emissive: '#ffb04a', emissiveMap: c.disc.lit, emissiveIntensity: 1.5 });
  const face = solo(new THREE.CircleGeometry(2.3, 80), sun);
  face.position.z = 0.1;
  const flames = Array.from({ length: 36 }, (_, i) =>
    taper([V(0, 2.4, 0), V(0.09, 2.58, 0), V(0.02, 2.74, 0), V(0.12, 2.94, 0)], (t) => 0.075 * Math.pow(1 - t, 0.8) + 0.002, 8, 6, 0.5).rotateZ((i / 36) * Math.PI * 2)
  );
  disc.add(face, solo(merged(new THREE.TorusGeometry(2.33, 0.09, 12, 90), ...flames), gold));
  disc.position.set(0, DISC_Y, tz - 2.9);
  group.add(disc);
  const { mesh: halo, glory } = fx.aureole(16);
  halo.position.set(0, DISC_Y, tz - 3.4);
  group.add(halo);

  // Processional fans
  const fanMat = silkMat(tex.fan(art));
  for (const d of [-1, 1]) {
    const f = new THREE.Group();
    const silkFace = solo(new THREE.CircleGeometry(0.72, 48).scale(0.9, 1.12, 1), fanMat);
    silkFace.position.y = 4.15;
    const parts = new Pile();
    parts.add(gold, new THREE.TorusGeometry(0.72, 0.028, 10, 64).scale(0.9, 1.12, 1), mat4(0, 4.15, 0));
    parts.add(lacquer, new THREE.CylinderGeometry(0.03, 0.035, 3.35, 12), mat4(0, 1.67, 0));
    parts.add(gold, lathe([[0, 0], [0.05, 0], [0.09, 0.05], [0.05, 0.1], [0.07, 0.16], [0, 0.2]], 14), mat4(0, 3.23, 0));
    parts.add(gold, lathe([[0, 0], [0.2, 0], [0.21, 0.05], [0.08, 0.12], [0.05, 0.24], [0, 0.24]], 18));
    parts.into(f, { cast: false });
    f.add(silkFace);
    f.position.set(d * 1.2, top, tz - 1.75);
    f.rotation.set(0.02, d * -0.12, d * -0.21);
    group.add(f);
  }

  // Tall silk banners on the back wall
  const banner = silkMat(tex.apron(art), 0.8);
  group.add(
    instances(
      new THREE.PlaneGeometry(1.35, 4.6).rotateZ(Math.PI),
      banner,
      [-6.1, -3.6, 3.6, 6.1].map((x) => mat4(x, top + 5.7, tz - 4.55)),
      { cast: false }
    )
  );

  const burner = lathe(
    [[0, 0.5], [0.3, 0.5], [0.46, 0.7], [0.5, 0.95], [0.4, 1.12], [0.48, 1.2], [0.3, 1.42], [0.16, 1.56], [0.2, 1.64], [0.06, 1.74], [0, 1.76]].map(
      ([x, y]) => [x! * 0.75, y! * 0.75] as [number, number]
    ),
    high ? 32 : 18
  );
  const burners = [-5.15, 5.15];
  group.add(
    instances(burner, bronze, burners.map((x) => mat4(x, top, tz + 0.45)), { cast: false }),
    instances(
      merged(
        ...[0, 1, 2].map((k) => new THREE.CylinderGeometry(0.035, 0.06, 0.48, 10).translate(Math.cos(k * 2.09) * 0.22, 0.23, Math.sin(k * 2.09) * 0.22)),
        ...[-1, 1].map((d) => new THREE.TorusGeometry(0.1, 0.022, 8, 20).rotateY(Math.PI / 2).translate(d * 0.38, 0.9, 0))
      ),
      bronze,
      burners.map((x) => mat4(x, top, tz + 0.45)),
      { cast: false }
    ),
    candelabra([-6.4, -3.95, 3.95, 6.4].map((x) => mat4(x, top, tz + 0.5, 0, 1.2)), gold, high)
  );

  // ── The emperor ──────────────────────────────────────────────────────────
  const emperor = createEmperor(c.actor, art, V(0, top + 0.015, tz), high);
  chair.add(emperor.root);
  // His shadow on the ground: the lamps indoors cast none
  const shade = solo(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#000', map: tex.glowSprite(), transparent: true, depthWrite: false })
  );
  shade.renderOrder = 2;
  chair.add(shade);

  // ── What announces him ───────────────────────────────────────────────────
  // Light behind the screen he comes from, embers and a pool of light around him,
  // and his dragon: out of the disc, down around him, and home again
  const light = fx.dawn(4.6, 5.4);
  light.mesh.position.set(-3.5, top + 2.2, tz - 4.4);
  const sparks = fx.embers(high ? 420 : 180, tex.glowSprite());
  const pool = fx.wave(20);
  pool.mesh.position.set(0, top + 0.03, tz);
  const FLIGHT = [
    // Out of the disc, over his shoulder, and down the nave above the court
    [0, 5.0, -2.75], [1.2, 5.3, -2.6], [1.9, 5.0, -1.2], [1.7, 4.3, 2.2], [1.3, 3.8, 6.4], [1.0, 3.8, 10.6], [0.3, 4.1, 14.2],
    [-1.1, 4.3, 15.4], [-2.1, 4.2, 12.8], [-2.3, 3.7, 8.8], [-2.5, 2.8, 5.0], [-2.4, 1.3, 3.0],
    // Back, once around him
    [-1.1, 0.35, 2.4], [1.1, 0.25, 2.2], [2.5, 0.6, 1.0], [2.8, 2.0, -0.5], [1.9, 3.5, -1.3], [0.4, 4.15, -1.5], [-1.1, 4.05, -1.0], [-1.8, 3.6, 0.1],
    [-1.65, 3.3, 1.3], // there it stops, and looks
    [-0.8, 3.45, 1.5], [0.5, 3.8, 0.8], [1.6, 4.4, -0.4], [1.7, 5.4, -1.7], [0.9, 5.9, -2.3], [0, 5.0, -2.75]
  ] as const;
  const spirit = createSpirit(kit, high, {
    points: FLIGHT.map(([x, y, z]) => V(x, top + y, tz + z)),
    stop: 20,
    body: 15,
    radius: 0.2
  });
  group.add(light.mesh, sparks.mesh, pool.mesh, spirit.group);
  const at = V(0, top, tz);

  return {
    group,
    emperor,
    /** His feet. */
    at,
    /** The head of his dragon. */
    dragon: spirit.head,
    /** Between the throne's two dragons: in the way of a camera behind it. */
    pearl,
    top,
    /** Without the seat, for a camera that looks over his shoulder. */
    bare(yes: boolean) {
      for (const o of chair.children) if (o !== emperor.root && o !== shade && o !== pearl) o.visible = !yes;
      if (yes) pearl.visible = false;
      emperor.behind(yes);
    },
    /** His seat and himself, carried off to another place, or (`null`) brought back. */
    seatIn(place: THREE.Object3D | null) {
      const home = place ?? group;
      if (chair.parent === home) return;
      home.add(chair);
      (pearl.material as THREE.MeshStandardMaterial).emissiveIntensity = place ? 0.12 : 0.9;
    },
    /**
     * `here`: he walks in, and stays. `waiting`: he is already seated when one arrives.
     * `show`: draw him wherever he is, to have his textures ready.
     * `lit`: 0..1, what is left of the light behind him.
     * Gives back what the palace does at that moment, for the lamps to follow.
     */
    update(t: number, here: boolean, gaze: { x: number; y: number }, waiting: boolean, show: boolean, lit = 1): Cues {
      emperor.update(t, here, gaze, waiting);
      if (show) emperor.root.visible = true;
      const cues = cuesAt(emperor.seconds, c.actor.meta);
      chair.updateWorldMatrix(true, false);
      at.copy(emperor.root.position).applyMatrix4(chair.matrixWorld);
      glory.value = cues.glory * lit;
      sun.emissiveIntensity = 1.5 * lit;
      light.power.value = cues.dawn;
      light.mesh.visible = show || cues.dawn > 0;
      sparks.uniforms.uPower.value = Math.max(cues.follow * 0.3, cues.glory);
      sparks.uniforms.uSat.value = cues.sat;
      sparks.uniforms.uAt.value.lerp(at, Math.abs(at.x - sparks.uniforms.uAt.value.x) > 2 ? 1 : 0.06);
      sparks.mesh.visible = show || cues.follow > 0;
      pool.uniforms.uPool.value = cues.follow * (0.5 + 0.5 * cues.glory);
      pool.uniforms.uSat.value = cues.sat;
      pool.mesh.position.set(at.x, top + 0.03, at.z);
      pool.mesh.visible = sparks.mesh.visible;
      spirit.set(cues.head, cues.whole);
      if (show) spirit.group.visible = true;
      shade.visible = emperor.root.visible;
      const r = emperor.root.position;
      shade.position.set(r.x, top + 0.02, r.z - 0.1);
      shade.scale.set(2.6, 1, 2.8);
      halo.rotation.z = t * 0.01;
      return cues;
    }
  };
}

/** Dragons wound around the columns before the throne and the gate. Origin at the foot of the column. */
const coiled = new WeakMap<DragonKit, ReturnType<typeof dragon>>();
export function columnDragon(kit: DragonKit, high: boolean) {
  const made = coiled.get(kit);
  if (made) return made;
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
  const d = dragon(kit, points, {
    radius: 0.25,
    up: (p, _, t) => V(p.x, 0, p.z).normalize().lerp(V(0.1, 1, -0.2), ease(t, 0.88, 0.96)),
    legs: [[0.47, 1], [0.53, -1], [0.79, 1], [0.835, -1]],
    legScale: 1.25,
    detail: high ? 1 : 0.45,
    headScale: 1.3
  });
  coiled.set(kit, d);
  return d;
}
