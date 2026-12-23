import * as THREE from 'three';
import { AVENUE, BOWS, COURT, gestureAt, greeting, KNEELS, STANDS, type Courtier } from '@/lib/palais/court';
import type { Steps } from '@/lib/palais/entrance';
import { ashOf, NIGHT, NIGHT_COURT, type Night } from '@/lib/palais/night';
import { std } from './build';
import { NOISE, time } from './effects';
import { loadPack, picture } from './sculpted';

/**
 * The court, made in Blender (tools/palais/court): one courtier waits, kneels
 * and bows to the ground in a robe simulated as real cloth. Every point of him
 * at every instant is laid out in a picture; the graphics card reads it for the
 * whole hall at once, each courtier at their own moment.
 */
type Meta = {
  fps: number;
  frames: number;
  scale: Record<string, number>;
  k: number;
  big: number;
  verts: number;
};
type Pack = Awaited<ReturnType<typeof loadPack<Meta>>>;

export type CourtPack = { fine: Pack | null; light: Pack; map: THREE.Texture };

export async function loadCourt(base: string, high: boolean): Promise<CourtPack> {
  const [light, fine, map] = await Promise.all([
    loadPack<Meta>(`${base}court-low.bin`),
    high ? loadPack<Meta>(`${base}court.bin`) : null,
    picture(`${base}court${high ? '' : '-low'}.webp`, true)
  ]);
  return { fine, light, map };
}

const WIDE = 2048;
/** How much larger than life everyone is in the palace. */
const SCALE = 1.26;
/** Beyond this many metres the light figure is enough. */
const NEAR = 9;

const SILK: Record<Courtier['rank'], string[]> = {
  minister: ['#a3130e', '#8f0f0c', '#ab1c10'],
  official: ['#123a63', '#0f3157', '#17436b'],
  servant: ['#1c5148', '#1f5a4c']
};

/** The robe, its normals, and what is carried along with him, laid out instant by instant. */
function moves({ meta, raw }: Pack) {
  const { frames, k, big, verts: n } = meta;
  const metres = (name: string) => Float32Array.from(raw(name), (x) => x * meta.scale[name]!);
  const sets = ['trim', 'hands', 'head0', 'head1', 'head2'] as const;
  const first: Record<string, number> = {};
  let total = n;
  for (const s of sets) {
    first[s] = total;
    total += raw(`${s}_part`).length;
  }
  const rows = Math.ceil((total * frames) / WIDE);
  const place = new Uint16Array(WIDE * rows * 4);
  const lean = new Uint8Array(WIDE * rows * 4);
  const half = THREE.DataUtils.toHalfFloat;
  const put = (i: number, x: number, y: number, z: number, a: number, b: number, c: number) => {
    place[i * 4] = half(x);
    place[i * 4 + 1] = half(y);
    place[i * 4 + 2] = half(z);
    lean[i * 4] = a * 127 + 128;
    lean[i * 4 + 1] = b * 127 + 128;
    lean[i * 4 + 2] = c * 127 + 128;
  };

  // The robe: its average shape, and so much of each way of deforming it
  const mean = metres('mean');
  const [b16, b8, coef, src, tri] = [raw('basis16'), raw('basis8'), raw('coef'), raw('robe_v'), raw('robe_i')];
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const stand = new Float32Array(n * 3);
  for (let f = 0; f < frames; f++) {
    pos.set(mean);
    for (let c = 0; c < k; c++) {
      const w = coef[f * k + c]! / (c < big ? 32767 : 127);
      const from = c < big ? b16 : b8;
      const o = (c < big ? c : c - big) * n * 3;
      for (let j = 0; j < n * 3; j++) pos[j]! += w * from[o + j]!;
    }
    if (!f) stand.set(pos);
    nor.fill(0);
    for (let i = 0; i < tri.length; i += 3) {
      const [p, q, r] = [src[tri[i]!]! * 3, src[tri[i + 1]!]! * 3, src[tri[i + 2]!]! * 3];
      const [ax, ay, az] = [pos[q]! - pos[p]!, pos[q + 1]! - pos[p + 1]!, pos[q + 2]! - pos[p + 2]!];
      const [bx, by, bz] = [pos[r]! - pos[p]!, pos[r + 1]! - pos[p + 1]!, pos[r + 2]! - pos[p + 2]!];
      const [x, y, z] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
      for (const v of [p, q, r]) {
        nor[v]! += x;
        nor[v + 1]! += y;
        nor[v + 2]! += z;
      }
    }
    for (let v = 0; v < n; v++) {
      const j = v * 3;
      const l = 1 / (Math.hypot(nor[j]!, nor[j + 1]!, nor[j + 2]!) || 1);
      put(f * total + v, pos[j]!, pos[j + 1]!, pos[j + 2]!, nor[j]! * l, nor[j + 1]! * l, nor[j + 2]! * l);
    }
  }

  // What does not bend follows its part of the body
  const turns = raw('parts') as Float32Array;
  const grip = raw('grip') as Float32Array;
  const parts = turns.length / frames / 7;
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (const s of sets) {
    const co = metres(`${s}_co`);
    const open = s === 'hands' ? metres(`${s}_co2`) : co;
    const no = raw(`${s}_n`);
    const of = raw(`${s}_part`);
    for (let f = 0; f < frames; f++)
      for (let i = 0; i < of.length; i++) {
        const at = (f * parts + of[i]!) * 7;
        p.fromArray(turns, at);
        q.fromArray(turns, at + 3);
        const g = grip[f]!;
        v.set(co[i * 3]! * (1 - g) + open[i * 3]! * g, co[i * 3 + 1]! * (1 - g) + open[i * 3 + 1]! * g, co[i * 3 + 2]! * (1 - g) + open[i * 3 + 2]! * g);
        v.applyQuaternion(q).add(p);
        const [x, y, z] = [v.x, v.y, v.z];
        v.set(no[i * 3]! / 127, no[i * 3 + 1]! / 127, no[i * 3 + 2]! / 127).applyQuaternion(q);
        put(f * total + first[s]! + i, x, y, z, v.x, v.y, v.z);
      }
  }

  const texture = (data: Uint16Array | Uint8Array, type: THREE.TextureDataType) => {
    const t = new THREE.DataTexture(data as Uint16Array<ArrayBuffer>, WIDE, rows, THREE.RGBAFormat, type);
    t.needsUpdate = true;
    return t;
  };
  const uniforms = {
    uPlace: { value: texture(place, THREE.HalfFloatType) },
    uLean: { value: texture(lean, THREE.UnsignedByteType) },
    uTotal: { value: total },
    uFrames: { value: frames },
    uFps: { value: meta.fps },
    uNow: time
  };

  const shape = (at: Float32Array, points: ArrayLike<number>, kind: ArrayLike<number> | null, uv: ArrayLike<number>, index: ArrayLike<number>) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(at, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(at.length).fill(0.577), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(uv, (x) => x / 65535), 2));
    g.setAttribute('aPoint', new THREE.BufferAttribute(Float32Array.from(points), 1));
    g.setAttribute('aKind', new THREE.BufferAttribute(kind ? Float32Array.from(kind) : new Float32Array(at.length / 3), 1));
    g.setIndex(Array.from(index));
    return g;
  };
  const robe = new Float32Array(src.length * 3);
  src.forEach((s, i) => robe.set(stand.subarray(s * 3, s * 3 + 3), i * 3));
  const part = (s: (typeof sets)[number]) => {
    const co = metres(`${s}_co`);
    const of = raw(`${s}_part`);
    const at = new Float32Array(co.length);
    for (let i = 0; i < of.length; i++) v.fromArray(co, i * 3).applyQuaternion(q.fromArray(turns, of[i]! * 7 + 3)).add(p.fromArray(turns, of[i]! * 7)).toArray(at, i * 3);
    return shape(at, Array.from(of, (_, i) => first[s]! + i), raw(`${s}_kind`), raw(`${s}_uv`), raw(`${s}_i`));
  };
  return { uniforms, robe: shape(robe, src, null, raw('robe_uv'), tri), trim: part('trim'), hands: part('hands'), heads: [part('head0'), part('head1'), part('head2')] };
}

/** One shader for silk, skin and lacquer: only their roughness differs. */
function matter(map: THREE.Texture, uniforms: Record<string, THREE.IUniform>, roughness: number) {
  const m = std({ map, roughness, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => 'court';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform highp sampler2D uPlace, uLean; uniform float uTotal, uFrames, uFps, uNow;
        attribute float aPoint, aKind; attribute vec4 aWho; attribute vec3 aSilk; varying vec3 vSilk, vOwn; varying float vAsh, vDusk;
        ivec2 cell(float f){ int i = int(f) * int(uTotal) + int(aPoint); return ivec2(i % ${WIDE}, i / ${WIDE}); }
        // The upper body tips forward from the waist, for a greeting
        void tip(inout vec3 v, float a, float y){ float s = sin(a), c = cos(a); v = vec3(v.x, y + (v.y - y) * c - v.z * s, (v.y - y) * s + v.z * c); }`
      )
      .replace(
        '#include <beginnormal_vertex>',
        /* glsl */ `
        // aWho: second of the gesture, how low the greeting (or, below zero, how much is ash), what is worn (and, from 2 on, that it is night), a number of one's own
        float whenF = clamp(aWho.x * uFps - 1.0, 0.0, uFrames - 1.001), frameA = floor(whenF), mixF = whenF - frameA;
        ivec2 cellA = cell(frameA), cellB = cell(frameA + 1.0);
        vec3 placed = mix(texelFetch(uPlace, cellA, 0).xyz, texelFetch(uPlace, cellB, 0).xyz, mixF);
        vec3 objectNormal = normalize(mix(texelFetch(uLean, cellA, 0).xyz, texelFetch(uLean, cellB, 0).xyz, mixF) * 2.0 - 1.004);
        vAsh = max(0.0, -aWho.y); vDusk = step(1.5, aWho.z); vOwn = placed + aWho.w * 9.0;
        float bend = max(0.0, aWho.y) * smoothstep(0.86, 1.14, placed.y);
        tip(placed, bend, 0.98); tip(objectNormal, bend, 0.0);
        placed.xz += vec2(sin(uNow * 0.7 + aWho.w * 40.0), cos(uNow * 0.53 + aWho.w * 23.0)) * 0.006 * placed.y;
        // Wings only on the hats of officials, tablets likewise
        if (aKind > 0.5 && aKind < 1.5 && mod(aWho.z, 2.0) < 0.5) placed = vec3(0.0, -1.0, 0.0);
        // What burns is drawn up and torn away
        placed += vAsh * vAsh * vec3(sin(placed.y * 9.0 + aWho.w * 50.0) * 0.3, 0.55 + 0.35 * sin(placed.x * 11.0 + placed.z * 7.0), cos(placed.y * 7.0 + aWho.w * 30.0) * 0.3);
        vSilk = aSilk;`
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = placed;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSilk, vOwn; varying float vAsh, vDusk; ${NOISE}`)
      // Under the sky, nothing on them shines
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 1.0, vDusk); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.018, 0.045) + diffuseColor.rgb * 0.12, vDusk);')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= mix(vec3(1.0), vSilk, smoothstep(0.55, 0.95, diffuseColor.a)); diffuseColor.a = 1.0;')
      // Ash: eaten by holes with a violet edge
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        if (vAsh > 0.0) {
          float left = noise(vOwn.xy * 5.0 + vOwn.z * 4.0) * 0.6 + noise(vOwn.zy * 13.0 + vOwn.x * 6.0) * 0.4 - vAsh * 1.12 + 0.06;
          if (left < 0.0) discard;
          diffuseColor.rgb *= 1.0 - 0.8 * smoothstep(0.0, 0.3, vAsh);
          totalEmissiveRadiance += vec3(0.75, 0.10, 2.6) * smoothstep(0.07, 0.0, left) * 1.6;
        }`
      );
  };
  return m;
}

/** Drawings of the same courtiers, fine or light; `take` hands them those to draw. */
function figures(pack: Pack, map: THREE.Texture, most: number) {
  const { uniforms, robe, trim, hands, heads } = moves(pack);
  const silk = matter(map, uniforms, 0.52);
  const skin = matter(map, uniforms, 0.6);
  const lacquer = matter(map, uniforms, 0.34);
  const group = new THREE.Group();
  const make = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const who = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const colour = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aWho', who);
    g.setAttribute('aSilk', colour);
    const mesh = new THREE.InstancedMesh(g, m, most);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    return { mesh, who, colour };
  };
  const whole = [make(robe, silk), make(trim, lacquer), make(hands, skin)];
  const faces = heads.map((h) => make(h, skin));
  const all = [...whole, ...faces];
  return {
    group,
    take(list: Person[]) {
      for (const a of all) a.mesh.count = 0;
      for (const p of list)
        for (const a of [...whole, faces[p.face]!]) {
          const i = a.mesh.count++;
          a.mesh.setMatrixAt(i, p.matrix);
          a.who.setXYZW(i, p.gesture, p.bend, (p.rank === 'servant' ? 0 : 1) + (p.dusk ? 2 : 0), p.own);
          a.colour.setXYZ(i, p.silk.r, p.silk.g, p.silk.b);
        }
      for (const a of all) {
        a.mesh.visible = a.mesh.count > 0;
        a.mesh.instanceMatrix.needsUpdate = a.who.needsUpdate = a.colour.needsUpdate = true;
      }
    }
  };
}

type Person = Courtier & { dusk: boolean; matrix: THREE.Matrix4; gesture: number; bend: number; face: number; own: number; silk: THREE.Color; shade: THREE.Matrix4 };

const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);

export function createCourt({ fine, light, map }: CourtPack, high: boolean, floor: number, glow: THREE.Texture) {
  const indoors = COURT.filter((c, i) => high || c.rank === 'servant' || i % 4 < 2);
  const kneeling = NIGHT_COURT.filter((_, i) => high || i % 4 < 2);
  const people: Person[] = [...indoors, ...kneeling, ...AVENUE].map((c, i) => {
    const own = (i * 0.618) % 1;
    const s = SCALE * (c.y === NIGHT.curb ? 1.2 : 1) * (0.97 + 0.07 * ((i * 0.37) % 1));
    const silk = SILK[c.rank];
    const night = i >= indoors.length && i < indoors.length + kneeling.length;
    return {
      ...c,
      own,
      gesture: STANDS,
      bend: 0,
      face: (i * 2 + (i >> 2)) % 3,
      // Under the sky they are hardly more than shapes
      dusk: night,
      silk: new THREE.Color(night ? '#1c2a5c' : silk[i % silk.length]),
      shade: new THREE.Matrix4(),
      matrix: new THREE.Matrix4().compose(
        new THREE.Vector3(c.x, floor + c.y + 0.012, c.z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.ry + (own - 0.5) * 0.12),
        new THREE.Vector3(s, s, s)
      )
    };
  });
  const near = fine && figures(fine, map, people.length);
  const far = figures(light, map, people.length);
  const group = new THREE.Group();
  if (near) group.add(near.group);
  group.add(far.group);

  // Their shadow on the ground: the lamps indoors cast none
  const shades = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#000', map: glow, transparent: true, depthWrite: false }),
    people.length
  );
  shades.renderOrder = 2;
  shades.layers.set(1);
  shades.frustumCulled = false;
  group.add(shades);
  const at = new THREE.Vector3();
  const size = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  let last = 0;

  return {
    group,
    /**
     * @param e seconds since the emperor set off, or -1
     * @param waiting he is already seated: so they are on their knees
     * @param still without motion
     * @param seen  which of them may be in sight
     */
    update(t: number, e: number, steps: Steps, waiting: boolean, still: boolean, eye: THREE.Vector3, seen: { hall: boolean; avenue: boolean }, night: Night) {
      const dt = Math.min(0.05, Math.max(0, t - last));
      last = t;
      const close: Person[] = [];
      const others: Person[] = [];
      people.forEach((p, i) => {
        const inside = i < indoors.length;
        const under = !inside && i < indoors.length + kneeling.length;
        const ash = under ? ashOf(night.ash, p.far) : 0;
        if (!(inside ? seen.hall : under ? night.on && ash < 1 : seen.avenue)) {
          p.gesture = STANDS;
          shades.setMatrixAt(i, NOWHERE);
          return;
        }
        const away = Math.hypot(eye.x - p.x, eye.z - p.z);
        if (under) p.gesture = BOWS;
        else if (!inside) p.gesture = STANDS;
        else if (waiting && e >= 0) p.gesture = KNEELS;
        else if (e >= 0) p.gesture = Math.max(gestureAt(e - p.own * 0.5, p.far, steps), Math.min(p.gesture, KNEELS) * (e < 3 ? 1 : 0));
        // Once he has gone, they stand up again, unless nobody is there to see it
        else p.gesture = still || away > 26 ? STANDS : Math.max(STANDS, p.gesture - dt * 1.3);
        const bow = still || p.gesture > 0.2 ? 0 : greeting(away);
        p.bend = under ? -ash : still ? 0 : THREE.MathUtils.damp(p.bend, bow, 2.6, dt);
        const k = Math.min(1, p.gesture / KNEELS);
        const low = Math.max(0, (p.gesture - KNEELS) / (BOWS - KNEELS));
        size.set(1.9 + 0.3 * k, 1, 1.9 + 0.7 * k + 0.5 * low);
        turn.setFromAxisAngle(up, p.ry);
        at.set(0, 0, -0.25 * k + 0.35 * low).applyQuaternion(turn);
        shades.setMatrixAt(i, p.shade.compose(at.set(p.x + at.x, floor + p.y + 0.016, p.z + at.z), turn, size));
        (near && away < NEAR ? close : others).push(p);
      });
      near?.take(close);
      far.take(others);
      shades.instanceMatrix.needsUpdate = true;
    }
  };
}
