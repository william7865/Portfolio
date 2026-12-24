import * as THREE from 'three';
import { AVENUE, greeting, type Courtier } from '@/lib/palais/court';
import { fetchTied } from '@/lib/palais/unpack';
import { std } from './build';
import { time } from './effects';
import { picture } from './sculpted';

/**
 * Those who light the way to the palace, made in Blender (tools/palais/court):
 * their robes were simulated as real cloth. They stand, breathe, and greet
 * whoever comes by.
 */
type Pack = Awaited<ReturnType<typeof fetchTied<{ unit: number }>>>;

export type CourtPack = { fine: Pack | null; light: Pack; map: THREE.Texture };

export async function loadCourt(base: string, high: boolean): Promise<CourtPack> {
  const [light, fine, map] = await Promise.all([
    fetchTied<{ unit: number }>(`${base}court-low.bin`),
    high ? fetchTied<{ unit: number }>(`${base}court.bin`) : null,
    picture(`${base}court${high ? '' : '-low'}.webp`, true)
  ]);
  return { fine, light, map };
}

/** How much larger than life everyone is in the palace. */
const SCALE = 1.26;
/** Beyond this many metres the light figure is enough. */
const NEAR = 9;

const SILK: Record<Courtier['rank'], string[]> = {
  minister: ['#a3130e', '#8f0f0c', '#ab1c10'],
  official: ['#123a63', '#0f3157', '#17436b'],
  servant: ['#1c5148', '#1f5a4c']
};

const PARTS = ['robe', 'trim', 'hands', 'head0', 'head1', 'head2'] as const;

function shapes({ meta, raw }: Pack) {
  return PARTS.map((name) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(raw(`${name}_p`), (x) => x * meta.unit), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(raw(`${name}_n`), 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(raw(`${name}_t`), 2, true));
    g.setAttribute('aKind', new THREE.BufferAttribute(name === 'robe' ? new Float32Array(g.getAttribute('position').count) : Float32Array.from(raw(`${name}_k`)), 1));
    g.setIndex(new THREE.BufferAttribute(raw(`${name}_i`), 1));
    return g;
  });
}

/** One shader for silk, skin and lacquer: only their roughness differs. */
function matter(map: THREE.Texture, roughness: number) {
  const m = std({ map, roughness, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => 'court';
  m.onBeforeCompile = (s) => {
    s.uniforms.uNow = time;
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform float uNow;
        attribute float aKind; attribute vec3 aWho, aSilk; varying vec3 vSilk;
        // The upper body tips forward from the waist, for a greeting
        void tip(inout vec3 v, float a, float y){ float s = sin(a), c = cos(a); v = vec3(v.x, y + (v.y - y) * c - v.z * s, (v.y - y) * s + v.z * c); }`
      )
      .replace(
        '#include <beginnormal_vertex>',
        /* glsl */ `
        // aWho: how low the greeting, what is worn, a number of one's own
        vec3 placed = position;
        vec3 objectNormal = normal;
        float bend = aWho.x * smoothstep(0.86, 1.14, placed.y);
        tip(placed, bend, 0.98); tip(objectNormal, bend, 0.0);
        placed.xz += vec2(sin(uNow * 0.7 + aWho.z * 40.0), cos(uNow * 0.53 + aWho.z * 23.0)) * 0.006 * placed.y;
        // Wings only on the hats of officials, tablets likewise
        if (aKind > 0.5 && aKind < 1.5 && aWho.y < 0.5) placed = vec3(0.0, -1.0, 0.0);
        vSilk = aSilk;`
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = placed;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSilk;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= mix(vec3(1.0), vSilk, smoothstep(0.55, 0.95, diffuseColor.a)); diffuseColor.a = 1.0;');
  };
  return m;
}

/** Drawings of the same courtiers, fine or light; `take` hands them those to draw. */
function figures(pack: Pack, map: THREE.Texture, most: number) {
  const [robe, trim, hands, ...heads] = shapes(pack) as [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry, ...THREE.BufferGeometry[]];
  const silk = matter(map, 0.52);
  const skin = matter(map, 0.6);
  const lacquer = matter(map, 0.34);
  const group = new THREE.Group();
  const make = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const who = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3).setUsage(THREE.DynamicDrawUsage);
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
          a.who.setXYZ(i, p.bend, p.rank === 'servant' ? 0 : 1, p.own);
          a.colour.setXYZ(i, p.silk.r, p.silk.g, p.silk.b);
        }
      for (const a of all) {
        a.mesh.visible = a.mesh.count > 0;
        a.mesh.instanceMatrix.needsUpdate = a.who.needsUpdate = a.colour.needsUpdate = true;
      }
    }
  };
}

type Person = Courtier & { matrix: THREE.Matrix4; bend: number; face: number; own: number; silk: THREE.Color; shade: THREE.Matrix4 };

/** @param floor height of the floor of the hall */
export function createCourt({ fine, light, map }: CourtPack, high: boolean, floor: number, glow: THREE.Texture) {
  const people: Person[] = AVENUE.map((c, i) => {
    const own = (i * 0.618) % 1;
    const s = SCALE * (0.97 + 0.07 * ((i * 0.37) % 1));
    const silk = SILK[c.rank];
    return {
      ...c,
      own,
      bend: 0,
      face: (i * 2 + (i >> 2)) % 3,
      silk: new THREE.Color(silk[i % silk.length]),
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

  // Their shadow on the ground
  const shades = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#000', map: glow, transparent: true, depthWrite: false }),
    people.length
  );
  shades.renderOrder = 2;
  shades.layers.set(1);
  shades.frustumCulled = false;
  group.add(shades);
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (const p of people) {
    turn.setFromAxisAngle(up, p.ry);
    p.shade.compose(new THREE.Vector3(p.x, floor + p.y + 0.016, p.z), turn, new THREE.Vector3(1.9, 1, 1.9));
  }
  people.forEach((p, i) => shades.setMatrixAt(i, p.shade));
  let last = 0;

  return {
    group,
    /** @param still without motion */
    update(t: number, still: boolean, eye: THREE.Vector3) {
      const dt = Math.min(0.05, Math.max(0, t - last));
      last = t;
      const close: Person[] = [];
      const others: Person[] = [];
      for (const p of people) {
        const away = Math.hypot(eye.x - p.x, eye.z - p.z);
        p.bend = still ? 0 : THREE.MathUtils.damp(p.bend, greeting(away), 2.6, dt);
        (near && away < NEAR ? close : others).push(p);
      }
      near?.take(close);
      far.take(others);
    }
  };
}
