import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cloth, hairs, type Actor } from './actor';
import { egg, plain, solo, std } from './build';
import { taper, type DragonArt } from './dragon';
import { matterProps } from './relief';
import * as tex from './textures';

/**
 * SPIKE — the emperor. He walks in from behind the screen, passes along the
 * throne, turns to the visitor and sits. Body, face, robe and gestures come from
 * Blender (see actor.ts); here he is dressed in embroidery and crowned, and he
 * breathes, blinks and follows the visitor.
 *
 * Units: metres for a man of ordinary height; the whole figure is then scaled.
 * Local axes: +z forward, y up, feet at the origin.
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const smooth = (x: number, a: number, b: number) => THREE.MathUtils.smoothstep(x, a, b);
const bell = (x: number, w: number) => Math.exp(-(x * x) / (w * w));

export const SCALE = 1.3;

const STRINGS = 12;
const BEADS = 9;

/** Origin at the middle of the skull. */
function crown() {
  const g = new THREE.Group();
  const lacquer = std({ color: '#0b090c', roughness: 0.22 });
  const gold = std({ color: '#e0a33e', metalness: 1, roughness: 0.28 });
  const silk = std({ color: '#8d1410', roughness: 0.6 });
  const mesh = (geo: THREE.BufferGeometry[], m: THREE.Material) => g.add(solo(mergeGeometries(geo.map(plain)), m));

  // Mianguan: cap, pin, and the long board tilted toward the visitor
  mesh(
    [
      new THREE.CylinderGeometry(0.083, 0.094, 0.1, 36).scale(1, 1, 1.12).translate(0, 0.112, -0.008),
      new THREE.BoxGeometry(0.185, 0.011, 0.36).translate(0, 0, 0).rotateX(0.1).translate(0, 0.178, 0.008)
    ],
    lacquer
  );
  mesh(
    [
      new THREE.TorusGeometry(0.0945, 0.0055, 8, 48).rotateX(Math.PI / 2).scale(1, 1, 1.12).translate(0, 0.066, -0.008),
      new THREE.TorusGeometry(0.086, 0.0042, 8, 48).rotateX(Math.PI / 2).scale(1, 1, 1.12).translate(0, 0.152, -0.008),
      new THREE.CylinderGeometry(0.0045, 0.0045, 0.27, 8).rotateZ(Math.PI / 2).translate(0, 0.118, -0.01),
      egg(0.012, 0.012, 0.012, 0.137, 0.118, -0.01),
      egg(0.012, 0.012, 0.012, -0.137, 0.118, -0.01),
      egg(0.024, 0.032, 0.012, 0, 0.112, 0.092),
      ...[-1, 1].flatMap((s) => [
        new THREE.BoxGeometry(0.005, 0.015, 0.364).translate(s * 0.0935, 0, 0).rotateX(0.1).translate(0, 0.178, 0.008),
        new THREE.BoxGeometry(0.19, 0.015, 0.005).translate(0, 0, s * 0.181).rotateX(0.1).translate(0, 0.178, 0.008)
      ])
    ],
    gold
  );
  mesh(
    [-1, 1].flatMap((s) => [
      taper([V(s * 0.092, 0.07, 0.03), V(s * 0.079, 0, 0.04), V(s * 0.071, -0.08, 0.036), V(s * 0.046, -0.13, 0.045), V(s * 0.012, -0.152, 0.06)], () => 0.0028, 24, 6),
      taper([V(s * 0.012, -0.152, 0.06), V(s * 0.045, -0.2, 0.1), V(s * 0.052, -0.3, 0.118)], () => 0.003, 14, 6),
      new THREE.CylinderGeometry(0.004, 0.011, 0.06, 8).translate(s * 0.052, -0.325, 0.118)
    ]),
    silk
  );

  // One set per colour, in the order white, red, white, blue, gold down each string
  const ORDER = [0, 1, 0, 2, 3];
  const bead = new THREE.SphereGeometry(0.0046, 10, 8);
  const jewels = ['#e9f1e2', '#c9372c', '#2f6fa8', '#f0c04a'].map((color, k) => {
    const each = Array.from({ length: BEADS }, (_, b) => ORDER[b % ORDER.length]).filter((x) => x === k).length;
    const mesh = new THREE.InstancedMesh(bead, std({ color, roughness: 0.18, emissive: '#2a2016' }), each * STRINGS * 2);
    mesh.frustumCulled = false;
    g.add(mesh);
    return mesh;
  });
  const m = new THREE.Matrix4();
  /** Each string hangs from the edge of the board and swings on its own beat. */
  const swing = (x: number, z: number, t: number) => {
    const count = [0, 0, 0, 0];
    for (const side of [1, -1])
      for (let s = 0; s < STRINGS; s++) {
        const px = ((s + 0.5) / STRINGS - 0.5) * 0.172;
        const lag = 1 + 0.25 * Math.sin(s * 2.1 + side);
        const ax = x * lag + 0.012 * Math.sin(t * 1.7 + s * 0.9);
        const az = z * lag + 0.014 * Math.sin(t * 1.3 + s * 0.6 + side);
        for (let b = 0; b < BEADS; b++) {
          const d = 0.012 + b * 0.0128;
          const bend = 1 + b * 0.06;
          m.makeTranslation(px + Math.sin(ax * bend) * d, 0.178 - side * 0.018 - Math.cos(az * bend) * d, 0.008 + side * 0.176 + Math.sin(az * bend) * d);
          const k = ORDER[b % ORDER.length]!;
          jewels[k]!.setMatrixAt(count[k]!++, m);
        }
      }
    for (const j of jewels) j.instanceMatrix.needsUpdate = true;
  };
  /** From behind, only the strings before his face: those at the back of the board hide what he looks at. */
  const behind = (yes: boolean) => jewels.forEach((j) => (j.count = j.instanceMatrix.count / (yes ? 2 : 1)));
  return { group: g, swing, behind };
}

// ── The whole figure ───────────────────────────────────────────────────────

export type Emperor = ReturnType<typeof createEmperor>;

/** @param origin where the throne stands, on the floor of the dais. */
export function createEmperor(a: Actor, art: DragonArt, origin: THREE.Vector3, high: boolean) {
  const { meta } = a;
  const { walk: WALK, pause: PAUSE, sitting: SITTING, fps, frames } = meta;
  const SEATED = WALK + PAUSE + SITTING;
  const END = (frames - 1) / fps;
  const root = new THREE.Group();
  root.scale.setScalar(SCALE);
  root.visible = false;
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = root) => {
    const o = solo(geo, m);
    o.frustumCulled = false;
    to.add(o);
    return o;
  };

  // ── Cloth ────────────────────────────────────────────────────────────────
  const robe = cloth(a);
  const src = a.raw('src');
  const drawn = src.length;
  const live = (n: number) => new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const position = live(drawn);
  const normal = live(drawn);
  const plainUv = a.raw('uv');
  const piece = (tri: string, uv: Float32Array) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', position);
    g.setAttribute('normal', normal);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(a.raw(tri), 1));
    return g;
  };
  // The sleeve's ornament is centred on its two flat faces
  const sleeveUv = Float32Array.from(plainUv, (x, i) => (i % 2 ? x : x + 0.25));
  const robeMat = std({ ...matterProps(tex.robe(art, high ? 2048 : 1024), 0.9) });
  const sleeveMat = std({ ...matterProps(tex.sleeve(art, high ? 1024 : 512), 0.9) });
  // Same surface, seen from inside
  const lining = std({
    color: '#8c120e',
    roughness: 0.65,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 1.5,
    polygonOffsetUnits: 4
  });
  const parts = [piece('tri_body', plainUv as Float32Array), piece('tri_right', sleeveUv), piece('tri_left', sleeveUv)];
  parts.forEach((g, i) => {
    add(g, i ? sleeveMat : robeMat);
    add(g, lining);
  });

  // Collar, apron and ribbons ride on the robe
  const trims = (['band', 'apron'] as const).map((name) => {
    const idx = a.raw(`${name}_idx`);
    const w = a.raw(`${name}_w`);
    const g = new THREE.BufferGeometry();
    const p = live(idx.length / 3);
    const n = live(idx.length / 3);
    g.setAttribute('position', p);
    g.setAttribute('normal', n);
    g.setAttribute('uv', new THREE.BufferAttribute(a.raw(`${name}_uv`), 2));
    g.setIndex(new THREE.BufferAttribute(a.raw(`${name}_tri`), 1));
    const m = std({ ...matterProps(name === 'band' ? tex.band(art, false) : tex.apron(art), 0.9), side: THREE.DoubleSide });
    // It faces the lamp squarely: full gold would glare
    if (name === 'apron') m.metalness = 0.72;
    add(g, m);
    return { idx, w, p, n };
  });

  const dress = () => {
    const P = position.array as Float32Array;
    const N = normal.array as Float32Array;
    for (let i = 0; i < drawn; i++) {
      const s = src[i]! * 3;
      for (let d = 0; d < 3; d++) {
        P[i * 3 + d] = robe.pos[s + d]!;
        N[i * 3 + d] = robe.nor[s + d]!;
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
    for (const t of trims) {
      const p = t.p.array as Float32Array;
      const n = t.n.array as Float32Array;
      for (let i = 0; i < p.length; i += 3) {
        const [i0, i1, i2] = [t.idx[i]! * 3, t.idx[i + 1]! * 3, t.idx[i + 2]! * 3];
        const w1 = t.w[i]!;
        const w2 = t.w[i + 1]!;
        const w0 = 1 - w1 - w2;
        const c1 = clamp(w1, 0, 1);
        const c2 = clamp(w2, 0, 1 - c1);
        let l = 0;
        for (let d = 0; d < 3; d++) {
          p[i + d] = robe.pos[i0 + d]! * w0 + robe.pos[i1 + d]! * w1 + robe.pos[i2 + d]! * w2;
          const q = robe.nor[i0 + d]! * (1 - c1 - c2) + robe.nor[i1 + d]! * c1 + robe.nor[i2 + d]! * c2;
          n[i + d] = q;
          l += q * q;
        }
        l = 1 / Math.sqrt(l || 1);
        for (let d = 0; d < 3; d++) {
          n[i + d]! *= l;
          p[i + d]! += n[i + d]! * t.w[i + 2]!;
        }
      }
      t.p.needsUpdate = t.n.needsUpdate = true;
    }
  };

  // ── What does not bend: each piece follows its bone ──────────────────────
  const track = a.raw('parts') as Float32Array;
  const bones = meta.parts.map(() => {
    const g = new THREE.Group();
    root.add(g);
    return g;
  });
  const bone = (name: string) => bones[meta.parts.indexOf(name)]!;
  const solid = (name: string, uv = true) => {
    const g = new THREE.BufferGeometry();
    const p = a.metres(`${name}_co`);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv ? a.raw(`${name}_uv`) : new Float32Array((p.length / 3) * 2), 2));
    g.setIndex(new THREE.BufferAttribute(a.raw(`${name}_tri`), 1));
    g.computeVertexNormals();
    return g;
  };

  const chest = bone('spine_03');
  add(solid('linen'), std({ color: '#efe6d2', roughness: 0.75, side: THREE.DoubleSide }), chest);
  add(solid('yoke', false), std({ color: '#150e14', roughness: 0.7, side: THREE.DoubleSide }), chest);

  // Belt: the outline of his waist, as the robe leaves it
  const outline = a.raw('belt');
  const around = outline.length;
  const belt = new THREE.BufferGeometry();
  {
    const H = [-0.038, -0.034, 0, 0.034, 0.038];
    const D = [-0.004, 0.0, 0.002, 0.0, -0.004];
    const p: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= around; i++) {
      const t = (i / around) * Math.PI * 2;
      const r = outline[i % around]! + 0.012;
      H.forEach((h, j) => {
        p.push(meta.beltC[0]! + Math.sin(t) * (r + D[j]!), meta.beltC[1]! + h, meta.beltC[2]! + Math.cos(t) * (r + D[j]!));
        uv.push((h + 0.038) / 0.076, (i / around) * 2);
        if (i < around && j < 4) {
          const k = i * 5 + j;
          idx.push(k, k + 5, k + 1, k + 1, k + 5, k + 6);
        }
      });
    }
    belt.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    belt.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    belt.setIndex(idx);
    belt.computeVertexNormals();
  }
  add(belt, std({ ...matterProps(tex.band(art, true), 1), side: THREE.DoubleSide }), bone('spine_01'));

  // Hands: joined while he walks, resting once seated
  const handMat = std({ map: a.hands, color: '#cfae98', roughness: 0.56, emissive: '#120603' });
  const hands = ['hand_l', 'hand_r'].map((name) => {
    const g = solid(name);
    add(g, handMat, bone(name));
    return { g, joined: a.metres(`${name}_co`), resting: a.metres(`${name}_co2`), at: -1 };
  });
  const grip = a.raw('grip');
  const hold = (k: number) => {
    for (const h of hands) {
      if (Math.abs(h.at - k) < 1e-3) continue;
      h.at = k;
      const p = h.g.getAttribute('position') as THREE.BufferAttribute;
      const x = p.array as Float32Array;
      for (let i = 0; i < x.length; i++) x[i] = lerp(h.joined[i]!, h.resting[i]!, k);
      p.needsUpdate = true;
      h.g.computeVertexNormals();
    }
  };

  const bootMat = std({ color: '#15100f', roughness: 0.5 });
  const soleMat = std({ color: '#d8cdb6', roughness: 0.8 });
  const ground = -meta.foot[0];
  for (const name of ['foot_l', 'foot_r']) {
    const g = new THREE.Group();
    g.position.y = ground;
    add(
      mergeGeometries(
        [
          egg(0.05, 0.042, 0.122, 0, 0.022, 0.06, -0.04),
          new THREE.CylinderGeometry(0.064, 0.05, 0.3, 24).translate(0, 0.18, -0.012)
        ].map(plain)
      ),
      bootMat,
      g
    );
    add(new THREE.CylinderGeometry(1, 0.94, 0.03, 26).scale(0.053, 1, 0.135).translate(0, -0.013, 0.06), soleMat, g);
    bone(name).add(g);
  }

  // ── Head ─────────────────────────────────────────────────────────────────
  const neck = bone('head');
  const head = new THREE.Group(); // turns on its own, on top of the recorded movement
  neck.add(head);
  const face = solid('head');
  face.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(a.raw('head_n'), (x) => x / 127), 3));
  add(face, std({ map: a.skin, normalMap: a.skinN, color: '#d9b9a2', roughness: 0.56, emissive: '#160804' }), head);
  add(hairs(a, high ? 1 : 2), std({ color: '#0c0908', roughness: 0.42, side: THREE.DoubleSide }), head);
  const eyeball = new THREE.BufferGeometry();
  eyeball.setAttribute('position', new THREE.BufferAttribute(a.metres('eye_co'), 3));
  eyeball.setAttribute('uv', new THREE.BufferAttribute(a.raw('eye_uv'), 2));
  eyeball.setIndex(new THREE.BufferAttribute(a.raw('eye_tri'), 1));
  eyeball.computeVertexNormals();
  const eyeMat = std({ map: a.eye, roughness: 0.08 });
  const eyes = meta.eyes.map((at) => {
    const e = add(eyeball, eyeMat, head);
    e.position.set(...at);
    return e;
  });
  const { group: hat, swing, behind } = crown();
  hat.position.set(0, meta.eyes[0][1] + 0.018, 0.001);
  hat.scale.setScalar(1.03);
  head.add(hat);

  // Eyelids: a few points that come down
  const lids = a.raw('blink_i');
  const lidMove = a.metres('blink_d');
  const facePos = face.getAttribute('position') as THREE.BufferAttribute;
  const open = Float32Array.from({ length: lids.length * 3 }, (_, i) => facePos.array[lids[Math.floor(i / 3)]! * 3 + (i % 3)]!);
  let shutAt = 0;
  const blink = (k: number) => {
    if (Math.abs(k - shutAt) < 0.004) return;
    shutAt = k;
    const x = facePos.array as Float32Array;
    for (let i = 0; i < lids.length; i++)
      for (let d = 0; d < 3; d++) x[lids[i]! * 3 + d] = open[i * 3 + d]! + lidMove[i * 3 + d]! * k;
    facePos.needsUpdate = true;
  };

  // ── The entrance ─────────────────────────────────────────────────────────
  const way = a.raw('root');
  const breathing = a.raw('breath');
  const q0 = new THREE.Quaternion();
  const q1 = new THREE.Quaternion();
  let started = -1;
  let seatedSaid = false;
  let quiet = false;
  let rested: { pos: Float32Array } | null = null;
  let frame = 0;
  let look = { x: 0, y: 0 };
  let nextBlink = 3;
  const swingState = { x: 0, vx: 0, z: 0, vz: 0 };
  const before = { x: 0, z: 0, vx: 0, vz: 0 };
  let lastT = 0;
  let yaw = 0;

  const pose = (e: number) => {
    const f = clamp(e * fps - 1, 0, frames - 1);
    const i = Math.min(frames - 2, Math.floor(f));
    const t = f - i;
    const go = (d: number) => lerp(way[i * 3 + d]!, way[(i + 1) * 3 + d]!, t);
    root.position.set(origin.x + go(0) * SCALE, origin.y, origin.z + go(1) * SCALE);
    yaw = go(2);
    root.rotation.y = yaw;
    const n = bones.length;
    bones.forEach((b, j) => {
      const p = (i * n + j) * 7;
      const q = p + n * 7;
      b.position.set(lerp(track[p]!, track[q]!, t), lerp(track[p + 1]!, track[q + 1]!, t), lerp(track[p + 2]!, track[q + 2]!, t));
      b.quaternion.slerpQuaternions(q0.fromArray(track, p + 3), q1.fromArray(track, q + 3), t);
    });
    hold(lerp(grip[i]!, grip[i + 1]!, t));
  };

  robe.at(0);
  dress();
  pose(0);
  swing(0, 0, 0);

  return {
    root,
    behind,
    /** Called when he has just sat down. */
    onSeated: undefined as undefined | (() => void),
    seated: false,
    /** Since he set off, or -1 while he is away. */
    seconds: -1,
    leave() {
      started = this.seconds = -1;
      seatedSaid = this.seated = false;
      rested = null;
      root.visible = false;
    },
    /**
     * @param present the visitor has reached the throne
     * @param waiting he is simply there, seated: without motion, or for someone who came straight to him
     */
    update(t: number, present: boolean, gaze: { x: number; y: number }, waiting: boolean) {
      if (!present) return this.leave();
      if (started < 0) {
        started = waiting ? t - 60 : t;
        quiet = waiting;
        lastT = t;
        nextBlink = t + 2.2;
      }
      root.visible = true;
      const e = (this.seconds = t - started);
      const dt = clamp(t - lastT, 0.001, 0.05);
      lastT = t;

      const breath = Math.sin(t * 1.15);
      if (e < END || !rested) {
        pose(e);
        robe.at(e);
        dress();
        if (e >= END) rested = { pos: robe.pos.slice() };
      } else if (frame++ % 3 === 0) {
        // Once the cloth has settled, only his breath moves it
        for (let i = 0; i < breathing.length; i++) {
          const b = (breathing[i]! / 255) * breath * 0.0035;
          for (let d = 0; d < 3; d++) robe.pos[i * 3 + d] = rested.pos[i * 3 + d]! + robe.nor[i * 3 + d]! * b;
        }
        dress();
      }

      // Head: it bows slightly once he is seated, then follows the visitor, eyes first
      const nod = 0.2 * bell(e - SEATED - 0.9, 0.5);
      const attentive = smooth(e, WALK, WALK + 2);
      look = {
        x: THREE.MathUtils.damp(look.x, gaze.x * attentive, 2.4, dt),
        y: THREE.MathUtils.damp(look.y, gaze.y * attentive, 2.4, dt)
      };
      head.rotation.set(nod - look.y * 0.12 + breath * 0.004, look.x * 0.38, 0, 'YXZ');
      const ahead = clamp(gaze.x * attentive - look.x, -1, 1) * 0.35 + look.x * 0.12;
      for (const eye of eyes) eye.rotation.set(-look.y * 0.1 - nod * 0.5, ahead, 0);
      if (t > nextBlink + 0.24) nextBlink = t + 2.4 + 3.1 * Math.abs(Math.sin(t * 7.3));
      blink(Math.max(nod * 1.6, clamp(1 - Math.abs(t - nextBlink - 0.11) / 0.11, 0, 1)));

      // The bead curtains are pendulums: they swing when the head speeds up or stops
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const hx = root.position.x + (c * neck.position.x + s * neck.position.z) * SCALE;
      const hz = root.position.z + (c * neck.position.z - s * neck.position.x) * SCALE;
      const vx = (hx - before.x) / dt;
      const vz = (hz - before.z) / dt;
      const ax = clamp((vx - before.vx) / dt, -14, 14);
      const az = clamp((vz - before.vz) / dt, -14, 14);
      Object.assign(before, { x: hx, z: hz, vx, vz });
      swingState.vx += (-70 * swingState.x - 3.2 * swingState.vx - (ax * c - az * s) * 1.6) * dt;
      swingState.vz += (-70 * swingState.z - 3.2 * swingState.vz - (ax * s + az * c) * 1.6 + nod * 9) * dt;
      swingState.x = clamp(swingState.x + swingState.vx * dt, -0.5, 0.5);
      swingState.z = clamp(swingState.z + swingState.vz * dt, -0.5, 0.5);
      swing(swingState.x, swingState.z - head.rotation.x, t);

      if (e >= SEATED && !seatedSaid) {
        seatedSaid = this.seated = true;
        if (!quiet) this.onSeated?.();
      }
    }
  };
}
