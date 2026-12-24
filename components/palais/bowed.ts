import * as THREE from 'three';
import { ashOf, NIGHT_COURT, type Night } from '@/lib/palais/night';
import { TERRACE as P } from '@/lib/palais/rooms';
import { fetchTied } from '@/lib/palais/unpack';
import { NOISE, time } from './effects';
import { HAZE } from './rooms/air';

/**
 * The court of the great hall, forehead to the ground, seen from behind: one
 * likeness made in Blender (tools/palais/court/kneel.py), fine for those close
 * by, light for the others. They never move, until they go to ash.
 */

export type Bowed = Awaited<ReturnType<typeof fetchTied<{ unit: number }>>>;
export const loadBowed = (base: string) => fetchTied<{ unit: number }>(`${base}kneel.bin`);

/** They are large men, in a palace made for a giant. */
const SCALE = 1.62;
/** Beyond this many metres the light one is enough. */
const NEAR = 11;

export function createBowed({ meta, raw }: Bowed, high: boolean, glow: THREE.Texture) {
  const people = NIGHT_COURT.filter((_, i) => high || i % 4 < 2).map((c, i) => {
    const own = (i * 0.618) % 1;
    const s = SCALE * (0.96 + 0.09 * ((i * 0.37) % 1));
    return {
      ...c,
      own,
      matrix: new THREE.Matrix4().compose(
        new THREE.Vector3(c.x, P + c.y, c.z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.ry + (own - 0.5) * 0.2),
        // No two of them are quite alike
        new THREE.Vector3(i % 3 === 1 ? -s : s, s * (0.97 + 0.06 * own), s)
      )
    };
  });
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: time },
    vertexShader: /* glsl */ `
      attribute float aKind, aOpen; attribute vec2 aWho; varying vec3 vN, vP, vOwn; varying float vKind, vOpen, vAsh; varying vec2 vWho;
      void main(){
        vec3 p = position; vKind = aKind; vOpen = aOpen; vWho = aWho; vAsh = aWho.x; vOwn = position * 1.8 + aWho.y * 9.0;
        // What burns is drawn up and torn away
        p += vAsh * vAsh * vec3(sin(p.y * 9.0 + aWho.y * 50.0) * 0.2, 0.40 + 0.25 * sin(p.x * 11.0 + p.z * 7.0), cos(p.y * 7.0 + aWho.y * 30.0) * 0.2);
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0); vP = w.xyz;
        vN = mat3(instanceMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN, vP, vOwn; varying float vKind, vOpen, vAsh; varying vec2 vWho; uniform float uTime; ${NOISE} ${HAZE}
      // Distance to the nearest edge between cells: how a crust cracks
      float crack(vec3 p){
        vec2 q = p.xy + p.z * vec2(0.71, 0.43), i = floor(q), f = fract(q); float a = 9.0, b = 9.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(x, y), o = vec2(hash(i + g), hash(i + g + 7.3)); float d = length(g + o - f);
          if (d < a) { b = a; a = d; } else if (d < b) b = d;
        }
        return b - a;
      }
      void main(){
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP); if (dot(n, v) < 0.0) n = -n;
        float robe = step(vKind, 0.5), sole = step(1.5, vKind) * step(vKind, 2.5), silver = step(2.5, vKind) * step(vKind, 3.5);
        // Violet silk, or blue: what the night leaves of it
        vec3 silk = mix(vec3(0.034, 0.020, 0.060), vec3(0.018, 0.022, 0.056), step(0.5, vWho.y));
        vec3 c = mix(vec3(0.010, 0.011, 0.024), silk, robe);
        c = mix(c, vec3(0.065, 0.100, 0.160), sole);
        float up = max(0.0, n.y), rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
        vec3 light = vec3(0.16, 0.16, 0.26) + vec3(1.05, 0.95, 1.30) * pow(up, 3.0) * vOpen;
        light += vec3(0.9, 1.0, 1.9) * rim * smoothstep(-0.1, 0.6, n.y) * vOpen * 0.8;
        // The lamps under the cloths warm the side that looks at them
        light += vec3(0.75, 0.42, 0.22) * pow(max(0.0, n.x * sign(vP.x)), 2.0) * vOpen * 0.45;
        float weave = 0.86 + 0.28 * noise(vOwn.xz * 34.0 + vOwn.y * 21.0);
        c *= light * (0.35 + 0.65 * vOpen) * weave;
        vec3 h = normalize(v + normalize(vec3(-0.4 * sign(vP.x), 0.8, -0.6)));
        c += vec3(0.38, 0.52, 0.85) * silver * (0.03 + 0.55 * pow(max(0.0, dot(n, h)), 10.0));
        if (vAsh > 0.0) {
          // A crust that cracks, eaten from within by a violet fire
          float cells = crack(vOwn * 3.1);
          float left = cells * 0.38 + noise(vOwn.zy * 3.2 + vOwn.x * 3.2) * 0.72 - vAsh * 1.2 + 0.1;
          if (left < 0.0) discard;
          float k = smoothstep(0.0, 0.2, vAsh);
          c *= 1.0 - 0.7 * k;
          float glint = step(0.62, noise(vOwn.xy * 13.0 + vOwn.z * 9.0));
          c += (vec3(0.24, 0.03, 0.95) * (1.0 - smoothstep(0.0, 0.05, left)) * (0.25 + glint) + vec3(0.055, 0.010, 0.26) * (1.0 - smoothstep(0.0, 0.08, cells)) * (0.03 + 0.9 * glint)) * k;
        }
        gl_FragColor = vec4(haze(c, vP), 1.0);
      }`
  });
  const make = (lod: 'fine' | 'light') => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(raw(`${lod}_p`), (x) => x * meta.unit), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(raw(`${lod}_n`), (x) => x / 127), 3));
    g.setAttribute('aKind', new THREE.BufferAttribute(Float32Array.from(raw(`${lod}_k`)), 1));
    g.setAttribute('aOpen', new THREE.BufferAttribute(Float32Array.from(raw(`${lod}_a`), (x) => x / 255), 1));
    g.setIndex(Array.from(raw(`${lod}_i`)));
    const who = new THREE.InstancedBufferAttribute(new Float32Array(people.length * 2), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aWho', who);
    const mesh = new THREE.InstancedMesh(g, material, people.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    return { mesh, who };
  };
  const [fine, light] = [make(high ? 'fine' : 'light'), make('light')];
  // Their shadow on the felt
  const shades = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#000', map: glow, transparent: true, depthWrite: false }),
    people.length
  );
  shades.renderOrder = 2;
  shades.layers.set(1);
  shades.frustumCulled = false;
  const shade = people.map((p) => new THREE.Matrix4().compose(new THREE.Vector3(p.x, P + p.y + 0.012, p.z), new THREE.Quaternion(), new THREE.Vector3(2.7, 1, 3)));
  const nowhere = new THREE.Matrix4().makeScale(0, 0, 0);
  const group = new THREE.Group();
  group.name = 'bowed';
  group.add(fine.mesh, light.mesh, shades);
  return {
    group,
    update(night: Night, eye: THREE.Vector3) {
      fine.mesh.count = light.mesh.count = 0;
      people.forEach((p, i) => {
        const ash = ashOf(night.ash, p);
        shades.setMatrixAt(i, ash > 0.3 ? nowhere : shade[i]!);
        if (ash >= 1) return;
        const { mesh, who } = Math.hypot(eye.x - p.x, eye.z - p.z) < NEAR ? fine : light;
        const k = mesh.count++;
        mesh.setMatrixAt(k, p.matrix);
        who.setXY(k, ash, p.own);
      });
      for (const { mesh, who } of [fine, light]) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = who.needsUpdate = true;
      }
      shades.visible = night.ash < 110;
      shades.instanceMatrix.needsUpdate = true;
    }
  };
}
