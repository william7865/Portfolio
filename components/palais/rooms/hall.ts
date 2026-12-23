import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ashFrom, NIGHT, NIGHT_COURT, type Night } from '@/lib/palais/night';
import { DOOR, DOORS, TERRACE as P } from '@/lib/palais/rooms';
import { instances, lathe, mat4, merged, Pile, plain, random, std } from '../build';
import { createBowed, type Bowed } from '../bowed';
import { taper } from '../dragon';
import * as fx from '../effects';
import { GlossyFloor } from '../GlossyFloor';
import type { Workshop } from '../materials';
import { matterProps } from '../relief';
import { buildRoof } from '../roof';
import { createSpirit } from '../spirit';
import * as tex from '../textures';
import { columnDragon } from '../wound';
import { backdrop, HAZE, hazy, PLACE } from './air';
import { buildDouble } from './double';
import { buildSilk } from './silk';

/**
 * The great hall, under the sky, where the emperor is a giant: a black mirror
 * on either side of a carpet, two lanes for his court, walls of silk lit from
 * their feet, and a dark pavilion against the blue of the night. See
 * lib/palais/night.ts for where things are, film.ts for what one sees of them.
 */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { throne: T, lower: A, upper: B, runner: R, border: EDGE, mirror: M, lane: L, columns: C, curb: CURB, ledge: LEDGE, rows: ROWS, height: H, wall: W } = NIGHT;
const still = { cast: false };

/** Bronze in the dark: amber where it faces whoever looks, a cold glint where the sky catches an edge. */
function bronze(matter: { map: THREE.Texture; normal: THREE.Texture }, { amber = 1, cold = 1, flat = false } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: matter.map }, uNormal: { value: matter.normal } },
    defines: flat ? { FLAT: '' } : {},
    vertexShader: /* glsl */ `
      varying vec3 vN, vP; varying vec2 vUv; ${PLACE}
      void main(){
        vec4 w = place(position); vP = w.xyz; vUv = uv;
        mat3 m = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          m = m * mat3(instanceMatrix);
        #endif
        vN = normalize(m * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN, vP; varying vec2 vUv; uniform sampler2D uMap, uNormal; ${HAZE} ${fx.NOISE}
      void main(){
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
        float up = 0.32;
        #ifndef FLAT
          // Its carving bends the light
          vec3 b = texture2D(uNormal, vUv).xyz * 2.0 - 1.0;
          vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vUv), uy = dFdy(vUv);
          float det = ux.x * uy.y - uy.x * ux.y;
          vec3 t = normalize((dx * uy.y - dy * ux.y) * sign(det) + 1e-6), s = normalize((dy * ux.x - dx * uy.x) * sign(det) + 1e-6);
          n = normalize(n + (t * b.x + s * b.y) * 0.9);
          up = texture2D(uMap, vUv).g;
        #endif
        // A lamp one never sees goes along with the visitor, a little above their head
        vec3 l = normalize(v * vec3(1.0, 0.35, 1.0) + vec3(0.0, 0.30, 0.0));
        float d = max(0.0, dot(n, normalize(l + v)));
        float broken = 0.35 + 1.3 * noise(vec2(vP.y * 2.3, floor(vP.z) * 3.1 + sign(vP.x)));
        // From close one sees it is only a gleam along each ring
        broken *= 0.10 + 1.25 * smoothstep(0.42, 0.72, noise(vec2(vP.y * 15.0, atan(n.z, n.x) * 2.0)));
        vec3 c = vec3(0.0022, 0.0026, 0.0040) * (0.5 + up);
        c += vec3(0.34, 0.175, 0.045) * pow(d, 7.0) * (0.12 + up) * 0.16;
        // Smooth or carved, its middle shines here and there, ring by ring
        float here = noise(vec2(vP.y * 5.0, floor(vP.z) * 7.7 + sign(vP.x) * 3.0));
        c += vec3(1.3, 0.70, 0.17) * pow(d, 40.0) * smoothstep(0.55, 0.9, here) * ${(amber * 0.5).toFixed(2)};
        c += vec3(1.45, 0.80, 0.20) * pow(d, 18.0) * smoothstep(0.45, 0.82, up) * broken * broken * ${(amber * 0.95).toFixed(2)};
        // The sky, from behind the pavilion
        vec3 sky = normalize(vec3(-0.35 * sign(vP.x), 0.62, -0.7));
        float g = max(0.0, dot(n, normalize(sky + v)));
        c += vec3(0.55, 0.74, 1.05) * pow(g, 34.0) * up * ${cold.toFixed(2)};
        c += vec3(0.010, 0.022, 0.070) * pow(1.0 - abs(dot(n, v)), 3.0) * (0.5 + 0.5 * n.y);
        gl_FragColor = vec4(haze(c, vP), 1.0);
      }`
  });
}

/** The lanes: thick blue felt, worn by three centuries of knees. */
const felt = (carpet = false) =>
  new THREE.ShaderMaterial({
    defines: carpet ? { CARPET: '' } : {},
    vertexShader: `varying vec3 vP; ${PLACE} void main(){ vec4 w = place(position); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP; ${HAZE} ${fx.NOISE}
      void main(){
        vec2 p = vP.xz * vec2(1.0, 0.7);
        float worn = 0.62 + 0.75 * fbm(p * 1.7) * (0.75 + 0.5 * noise(p * 11.0));
        // What the cloths send back of their lamps, and the night
        float near = smoothstep(${M.toFixed(1)}, ${L.toFixed(1)}, abs(vP.x));
        float away = length(vP - cameraPosition);
        vec3 c = mix(vec3(0.005, 0.034, 0.110), vec3(0.016, 0.130, 0.370), smoothstep(3.0, 16.0, away)) * worn * (0.72 + 0.5 * near);
        #ifdef CARPET
          c = mix(vec3(0.022, 0.048, 0.092), vec3(0.055, 0.130, 0.260), smoothstep(2.5, 14.0, away)) * (0.7 + 0.5 * worn);
        #endif
        gl_FragColor = vec4(haze(c, vP), 1.0);
      }`
  });

/** What the wind makes of those who are gone: violet flames, and what glitters in them. */
function embers(high: boolean, ash: THREE.IUniform, court: typeof NIGHT_COURT) {
  const rnd = random(99);
  const each = high ? 34 : 14;
  const n = court.length * each;
  const from = new Float32Array(n * 4);
  const seed = new Float32Array(n * 4);
  court.forEach((c, i) => {
    const away = ashFrom(c);
    for (let k = 0; k < each; k++) {
      const flame = k < each * 0.4 ? 1 : 0;
      from.set([c.x + (rnd() - 0.5) * 1.1, P + c.y + rnd() * 0.75, c.z + (rnd() - 0.5) * 1.7, away + (flame ? rnd() * 24 : 6 + rnd() * 26)], (i * each + k) * 4);
      seed.set([rnd(), rnd(), rnd(), flame], (i * each + k) * 4);
    }
  });
  const quad = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.getAttribute('position'));
  g.setAttribute('uv', quad.getAttribute('uv'));
  g.setAttribute('aFrom', new THREE.InstancedBufferAttribute(from, 4));
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      ...fx.ADDED,
      uniforms: { uTime: fx.time, uAsh: ash },
      vertexShader: /* glsl */ `
        attribute vec4 aFrom, seed; uniform float uTime, uAsh; varying vec2 vUv, vOwn; varying float vA, vFlame;
        void main(){
          vUv = uv; vFlame = seed.w; vOwn = seed.xy * 40.0;
          float t = clamp((uAsh - aFrom.w) / mix(38.0, 26.0, seed.w), 0.0, 1.0);
          float r = 1.0 - pow(1.0 - t, 1.8), a = seed.x * 6.283 + r * 2.2;
          vec3 p = aFrom.xyz + vec3(cos(a) * (0.3 + seed.y), 0.0, sin(a) * (0.3 + seed.y)) * r * mix(0.9, 0.25, seed.w);
          p.y += r * mix(0.3 + 2.2 * seed.z, 0.9 + 1.3 * seed.z, seed.w);
          vA = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.4, 1.0, t)) * mix(0.5 + 0.5 * sin(uTime * 9.0 + seed.y * 50.0), 1.0, seed.w);
          vec4 mv = viewMatrix * vec4(p, 1.0);
          // Far away they pile up on one another: each counts for less
          vA *= min(1.0, pow(mix(14.0, 10.0, seed.w) / -mv.z, 1.3));
          float c = cos(a * 3.0), s = sin(a * 3.0);
          mv.xy += mix(mat2(c, -s, s, c) * position.xy * (0.03 + 0.065 * seed.y * seed.y), position.xy * vec2(0.8 + 0.5 * seed.y, 1.5 + 0.9 * seed.z) * (0.6 + 0.5 * r), seed.w);
          gl_Position = t > 0.0 && t < 1.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv, vOwn; varying float vA, vFlame; uniform float uTime; ${fx.NOISE}
        void main(){
          vec2 q = vUv * 2.0 - 1.0;
          float spark = smoothstep(1.0, 0.75, abs(q.x) + abs(q.y));
          float lick = fbm(vec2(q.x * 2.8 + vOwn.x, q.y * 2.3 - uTime * 1.9 + vOwn.y));
          float flame = smoothstep(0.46, 0.98, lick + 0.42 * (1.0 - length(q * vec2(1.25, 0.95)))) * smoothstep(1.0, 0.3, length(q));
          gl_FragColor = vec4(mix(vec3(0.9, 0.3, 2.2) * spark, vec3(0.20, 0.012, 0.70) * flame * 0.27, vFlame) * vA, 1.0);
        }`
    })
  );
  m.frustumCulled = false;
  m.layers.set(1);
  m.renderOrder = 11;
  return m;
}

/** A doorway behind the cloths, into one of the side rooms. */
function doorway(p: Pile, m: { lacquer: THREE.Material; dark: THREE.Material; gold: THREE.Material; chased: THREE.Material }, d: number, z: number) {
  const { w, h } = DOOR;
  for (const e of [-1, 1]) {
    p.box(m.lacquer, 0.66, h + 0.3, 0.3, d * 11.6, P + (h + 0.3) / 2, z + e * (w / 2 + 0.15));
    // The reveal: chased gold in a lacquer frame, seen from close as one walks through
    p.box(m.dark, 0.68, h, 0.05, d * 11.6, P + h / 2, z + e * (w / 2 + 0.01));
    p.box(m.chased, 0.4, h - 0.7, 0.05, d * 11.6, P + h / 2, z + e * (w / 2));
    for (const x of [-0.33, 0.33]) p.box(m.gold, 0.05, h, 0.06, d * 11.6 + x, P + h / 2, z + e * (w / 2 + 0.01));
  }
  p.box(m.lacquer, 0.7, 0.42, w + 1.2, d * 11.6, P + h + 0.21, z);
  p.box(m.chased, 0.74, 0.16, w + 0.9, d * 11.6, P + h + 0.21, z);
}

export async function buildHall({ high, m, art, kit, glow, pause }: Workshop, likeness: Bowed) {
  const group = new THREE.Group();
  group.name = 'hall';
  const court = NIGHT_COURT;
  const [NEAR, FAR] = [-0.4, A.from];
  const long = NEAR - FAR;
  const mid = (NEAR + FAR) / 2;
  const { sky, narrow } = backdrop();
  group.add(sky);

  // ── What it is made of ───────────────────────────────────────────────────
  const dark = hazy(std({ color: '#0a0d16', roughness: 0.42 }));
  const matt = hazy(std({ color: '#090c15', roughness: 0.92 }));
  const gold = hazy(std({ color: '#d99a35', metalness: 1, roughness: 0.33, emissive: '#c77a1e', emissiveIntensity: 0.06 }));
  const chased = hazy(m.goldChased.clone());
  chased.userData.tile = 0.62;
  const bronzed = tex.bronze(art);
  const cast = bronze(bronzed);
  const worn = bronze(bronzed, { amber: 0.16, cold: 0.22, flat: true });

  // ── Ground ───────────────────────────────────────────────────────────────
  const slate = { map: m.stone[0].clone(), normalMap: m.stone[1].clone(), roughnessMap: m.stone[2].clone() };
  for (const t of Object.values(slate)) t.repeat.set(3.4, 18);
  const floor = new GlossyFloor(
    new THREE.PlaneGeometry(M * 2, long).rotateX(-Math.PI / 2),
    std({ ...slate, color: '#0b0f18', roughness: 0.2, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 0.1 }),
    { resolution: high ? 720 : 360, strength: 0.7, ripple: 0.03, blur: 0.04, dull: true }
  );
  floor.position.set(0, P + 0.005, mid);
  group.add(floor);

  const ground = new Pile();
  const lanes = new Pile();
  const blue = felt();
  /** Where the cloths open, the step they lie on sinks into the ground. */
  const steps: { mesh: THREE.Object3D; door: number }[] = [];
  const WAY = 2.9;
  for (const d of [-1, 1]) {
    lanes.box(blue, L - M - 0.2, CURB, long, d * (M + 0.2 + (L - M - 0.2) / 2), P + CURB / 2, mid);
    ground.box(dark, 0.14, CURB + 0.02, long, d * (M + 0.09), P + CURB / 2, mid);
    // A step up to the cloths, cut before each door
    const doors = DOORS.map((o, i) => ({ ...o, i })).filter((o) => o.side === d).sort((a, b) => b.z - a.z);
    let from = NEAR;
    for (const to of [...doors.map((o) => o.z + WAY / 2), S_END]) {
      ground.box(dark, W - L, LEDGE, from - to, d * (L + (W - L) / 2), P + LEDGE / 2, (from + to) / 2);
      ground.box(gold, 0.05, 0.03, from - to, d * (L - 0.01), P + LEDGE - 0.02, (from + to) / 2);
      from = to - WAY;
    }
    for (const { z, i } of doors) {
      const p = new Pile();
      p.box(dark, W - L, LEDGE, WAY, d * (L + (W - L) / 2), P + LEDGE / 2, z);
      p.box(gold, 0.05, 0.03, WAY, d * (L - 0.01), P + LEDGE - 0.02, z);
      const step = new THREE.Group();
      p.into(step, still);
      group.add(step);
      steps.push({ mesh: step, door: i });
    }
  }
  lanes.into(group, still);
  // The carpet: pale silk, and a braid on either side
  const pale = felt(true);
  const way = new THREE.PlaneGeometry(R * 2, long).rotateX(-Math.PI / 2);
  const thread = matterProps(tex.braid(), 1);
  const braided = hazy(std({ ...thread, emissive: '#ffffff', emissiveMap: thread.map, emissiveIntensity: 0.42 }));
  const inlaid = hazy(std({ ...thread, color: '#8a7d55', emissive: '#a8a070', emissiveMap: thread.map, emissiveIntensity: 0.34 }));
  const edge = new THREE.PlaneGeometry(EDGE, long).rotateX(-Math.PI / 2);
  const euv = edge.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < euv.count; i++) euv.setY(i, euv.getY(i) * (long / 1.05));
  group.add(
    instances(way, pale, [mat4(0, P + 0.03, mid)], still),
    instances(edge, braided, [-1, 1].map((d) => mat4(d * (R + EDGE / 2), P + 0.045, mid)), still),
    // The stone edge of the lanes, inlaid
    instances(edge, inlaid, [-1, 1].map((d) => mat4(d * (M + 0.12), P + CURB + 0.03, mid, 0, [0.75, 1, 1])), still)
  );
  await pause();

  // ── The stairs ───────────────────────────────────────────────────────────
  const lip = hazy(std({ color: '#c9b46a', metalness: 0.3, roughness: 0.5, emissive: '#d8cc86', emissiveIntensity: 0.5 }));
  const TOP = T.y - P;
  const flight = ({ from, to, half, steps: n }: { from: number; to: number; half: number; steps: number }, y0: number, rise: number, hole: number) => {
    const run = (from - to) / n;
    for (let i = 0; i < n; i++) {
      const h = y0 + ((i + 1) * rise) / n;
      ground.box(dark, half * 2, h, run + 0.02, 0, P + h / 2, from - (i + 0.5) * run);
      // Their edges are inlaid with short bars of gold
      const bars = Math.round((half - hole) / 0.62);
      for (const d of [-1, 1])
        for (let k = 0; k < bars; k++) {
          const w = (half - hole) / bars;
          for (const [dy, dz] of [[-0.03, 0.012], [-0.13, 0.012]] as const) ground.box(lip, w * 0.74, 0.045, 0.03, d * (hole + (k + 0.5) * w), P + h + dy, from - i * run + dz);
        }
    }
  };
  flight(A, 0, A.rise, 0);
  ground.box(dark, A.half * 2, A.rise, A.to - B.from + 0.02, 0, P + A.rise / 2, (A.to + B.from) / 2);
  flight(B, A.rise, TOP - A.rise, B.slab + 0.12);
  ground.box(dark, 25, TOP, 30, 0, P + TOP / 2, B.to - 15);
  for (const d of [-1, 1]) {
    // On either side of the narrow flight, the terrace, and what stands on its edge
    ground.box(dark, 12.5 - B.half, TOP, 1.6, d * (B.half + (12.5 - B.half) / 2), P + TOP / 2, B.to + 0.8);
    ground.box(matt, 12.5 - A.half, A.rise, 5.4, d * (A.half + (12.5 - A.half) / 2), P + A.rise / 2, A.to - 1.2);
    ground.box(chased, 12.5 - B.half, 0.4, 0.08, d * (B.half + (12.5 - B.half) / 2), T.y - 0.45, B.to + 1.62);
    ground.box(gold, 12.5 - B.half, 0.05, 0.1, d * (B.half + (12.5 - B.half) / 2), T.y - 0.08, B.to + 1.62);
  }
  // A dragon of white marble rises in the middle of the narrow flight
  const rise = TOP - A.rise;
  const slope = Math.atan2(rise, B.from - B.to);
  const slant = Math.hypot(rise, B.from - B.to) + 0.5;
  const white = hazy(new THREE.MeshBasicMaterial({ map: tex.waves(), color: new THREE.Color(0.52, 0.62, 0.86), fog: true }));
  const [sy, sz] = [P + A.rise + rise / 2, (B.from + B.to) / 2];
  const waves = instances(new THREE.PlaneGeometry(B.slab * 2, slant).rotateX(-Math.PI / 2), white, [mat4(0, sy + 0.42, sz + 0.12, 0, 1, slope)], still);
  // Too bright a stain for the black stone
  waves.layers.set(1);
  group.add(
    waves,
    instances(new THREE.BoxGeometry(B.slab * 2 + 0.24, 0.3, slant + 0.16), dark, [mat4(0, sy + 0.24, sz + 0.1, 0, 1, slope)], still)
  );
  // Balusters along both flights and the edge of the terrace
  const post = merged(new THREE.BoxGeometry(0.2, 0.95, 0.2).translate(0, 0.47, 0), lathe([[0, 0.95], [0.14, 0.97], [0.09, 1.05], [0.14, 1.17], [0.11, 1.32], [0, 1.42]], 10));
  const posts: THREE.Matrix4[] = [];
  const rail = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, n: number) => {
    for (let i = 0; i <= n; i++) posts.push(mat4(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, z0 + ((z1 - z0) * i) / n));
    const dir = V(x1 - x0, y1 - y0, z1 - z0);
    const l = dir.length();
    const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir.normalize()));
    for (const h of [0.84, 0.4]) ground.add(dark, new THREE.BoxGeometry(0.09, 0.09, l).applyMatrix4(turn), mat4((x0 + x1) / 2, (y0 + y1) / 2 + h, (z0 + z1) / 2));
  };
  for (const d of [-1, 1]) {
    rail(d * (A.half + 0.1), P, A.from, d * (A.half + 0.1), P + A.rise, A.to, 2);
    rail(d * (B.half + 0.1), P + A.rise, B.from, d * (B.half + 0.1), T.y, B.to, 3);
    rail(d * (B.half + 0.1), T.y, B.to + 1.5, d * 12.3, T.y, B.to + 1.5, 6);
    rail(d * (A.half + 0.1), P + A.rise, A.to - 0.1, d * 12.3, P + A.rise, A.to + 1.4, 4);
  }
  group.add(instances(post, dark, posts, still));

  // Burners as tall as a man, and low tables between them
  const burner = merged(
    lathe([[0, 0], [0.5, 0], [0.52, 0.12], [0.3, 0.22], [0.2, 0.5], [0.24, 0.62], [0.52, 0.86], [0.66, 1.2], [0.58, 1.5], [0.7, 1.58], [0.5, 1.72], [0.56, 1.86], [0.42, 2.1], [0.28, 2.24], [0.34, 2.36], [0.16, 2.56], [0.2, 2.66], [0.05, 2.84], [0, 2.86]], high ? 28 : 16),
    ...[-1, 1].map((d) => taper([V(d * 0.6, 1.25, 0), V(d * 0.92, 1.4, 0), V(d * 0.86, 1.86, 0), V(d * 0.66, 1.72, 0)], () => 0.05, 10, 6)),
    ...Array.from({ length: 9 }, (_, i) => new THREE.SphereGeometry(0.085, 8, 6).translate(Math.cos(i * 0.698) * 0.64, 1.2, Math.sin(i * 0.698) * 0.64))
  );
  const at = [-1, 1].flatMap((d) => [mat4(d * 7.3, P + A.rise, A.to - 0.7, 0.3, 1.15), mat4(d * 6.9, T.y, B.to - 0.4, -0.2, 1.3), mat4(d * 4.2, T.y, B.to - 11, 0.5, 1.4)]);
  group.add(instances(burner, worn, at, still));
  const lit = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 0.42, 0.10), fog: false });
  group.add(instances(new THREE.SphereGeometry(0.09, 10, 8).scale(1, 1.15, 1), lit, at.map((x) => x.clone().multiply(mat4(0.05, 1.22, 0.62))), still));
  for (const d of [-1, 1])
    for (const [x, z, y] of [[8.9, A.to - 0.9, P + A.rise], [9.2, B.to - 1, T.y]] as const) {
      ground.box(dark, 2.1, 0.14, 0.9, d * x, y + 0.95, z);
      for (const e of [-0.9, 0.9]) ground.box(dark, 0.14, 0.95, 0.7, d * x + e, y + 0.47, z);
      ground.box(chased, 1.7, 0.26, 0.06, d * x, y + 0.76, z + 0.4);
      ground.box(lit, 0.34, 0.1, 0.04, d * x, y + 1.1, z + 0.3);
    }
  ground.into(group, still);
  await pause();

  // ── Columns of bronze ────────────────────────────────────────────────────
  const { tall: UNIT, rings } = tex.BRONZE;
  const seg = high ? 40 : 22;
  const profile: [number, number][] = [[0.62, 0], [0.66, 0.12], [0.58, 0.26], [0.5, 0.42], [0.42, 0.5]];
  for (let y0 = 0.5; y0 < H - 1.2; y0 += UNIT)
    rings.forEach((r, i) => {
      const y = y0 + r;
      const next = y0 + (rings[i + 1] ?? UNIT);
      if (y > H - 1.2) return;
      profile.push([0.34, y - 0.06], [0.405, y - 0.045], [0.425, y], [0.405, y + 0.045], [0.34, y + 0.06]);
      // Every drum swells a little
      if (next - y > 0.3) profile.push([0.365, y + (next - y) * 0.3], [0.365, y + (next - y) * 0.7]);
    });
  const trunk = lathe(profile, seg);
  const tuv = trunk.getAttribute('uv') as THREE.BufferAttribute;
  const tp = trunk.getAttribute('position');
  for (let i = 0; i < tuv.count; i++) tuv.setXY(i, tuv.getX(i) * 5, (tp.getY(i) - 0.5) / UNIT);
  // At its top, brackets spread like the necks of beasts
  const crown = merged(
    lathe([[0.4, 0], [0.46, 0.3], [0.7, 0.7], [1.1, 1.15], [1.22, 1.3], [1.22, 1.55], [0.9, 1.62], [0, 1.62]], 8).rotateY(Math.PI / 8),
    ...[0, 1, 2, 3].map((k) => taper([V(0.35, 0.1, 0), V(0.85, 0.5, 0), V(1.3, 0.95, 0), V(1.6, 1.5, 0), V(1.4, 1.75, 0)], (t) => 0.17 * (1 - 0.6 * t), 12, 7).rotateY((k * Math.PI) / 2)),
    ...Array.from({ length: 8 }, (_, k) => new THREE.BoxGeometry(0.14, 0.45, 0.4).translate(0, 0.95, 0.8).rotateY((k * Math.PI) / 4))
  );
  const stood = ROWS.flatMap((z) => [mat4(-C, P + 0.02, z), mat4(C, P + 0.02, z, Math.PI)]);
  group.add(instances(trunk, cast, stood, still), instances(crown, worn, ROWS.flatMap((z) => [mat4(-C, P + H - 1.4, z), mat4(C, P + H - 1.4, z, Math.PI)]), still));
  await pause();
  // Dragons wound around them, at the height where one looks up
  const coil = columnDragon(kit, false);
  const beast = bronze({ map: (kit.material as THREE.MeshStandardMaterial).map!, normal: (kit.material as THREE.MeshStandardMaterial).normalMap! }, { amber: 2, cold: 0.7 });
  const scaly = bronze({ map: m.goldScales.map!, normal: m.goldScales.normalMap! }, { amber: 2.2, cold: 0.6 });
  for (const d of [1, -1])
    for (const [g, mat] of [[coil.scales, scaly], [coil.rest, beast]] as const) {
      const mesh = instances(g, mat, ROWS.slice(1).filter((_, i) => high || i > 2).map((z, i) => mat4(-C, P + 5.2 + (i % 3) * 0.9, z, 0.4 + (i % 2) * 0.5, [0.66, 1.0, 0.66])), { cast: false, receive: false });
      mesh.scale.x = d;
      group.add(mesh);
    }

  // ── Walls of silk, and what is behind them ───────────────────────────────
  const silk = buildSilk(high);
  group.add(silk.mesh);
  await pause();
  const walls = new Pile();
  const night = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.0025, 0.0085, 0.034), fog: false });
  for (const d of [-1, 1]) {
    // From one door to the next, and over them
    let from = NEAR;
    const doors = DOORS.filter((o) => o.side === d).sort((a, b) => b.z - a.z);
    for (const to of [...doors.map((o) => o.z + DOOR.w / 2 + 0.1), S_END]) {
      walls.box(night, 0.16, H, from - to, d * (W + 0.1), P + H / 2, (from + to) / 2);
      from = to - DOOR.w - 0.2;
    }
    for (const { z } of doors) {
      walls.box(night, 0.16, H - DOOR.h - 0.4, DOOR.w + 0.2, d * (W + 0.1), P + DOOR.h + 0.4 + (H - DOOR.h - 0.4) / 2, z);
      doorway(walls, { lacquer: hazy(m.lacquerDark.clone()), dark: matt, gold, chased }, d, z);
    }
  }
  walls.into(group, still);

  // ── The pavilion ─────────────────────────────────────────────────────────
  const tiles = hazy(std({ color: '#0c1326', roughness: 0.55, side: THREE.DoubleSide }));
  const FRONT = B.to - 0.2;
  const EAVE = P + 16.1;
  const BEAM = EAVE - 1.1;
  const POST = 5.5;
  const deep = FRONT - 10;
  const BEHIND = 0.4;
  /** The far side of the pavilion. */
  const REAR = deep - 11 * BEHIND + 0.6;
  const pillars = [-1, 1].flatMap((d) => [mat4(d * POST, T.y, FRONT, d > 0 ? Math.PI : 0), mat4(d * 5.1, T.y, REAR, d > 0 ? Math.PI : 0), mat4(d * 3.4, T.y, REAR - 1.4, 0)]);
  const shaft = lathe(profile.filter(([, y]) => y < BEAM - T.y + 1), seg);
  const suv = shaft.getAttribute('uv') as THREE.BufferAttribute;
  const sp = shaft.getAttribute('position');
  for (let i = 0; i < suv.count; i++) suv.setXY(i, suv.getX(i) * 5, (sp.getY(i) - 0.5) / UNIT);
  group.add(instances(shaft, cast, pillars, still));
  const frame = new Pile();
  for (const [z, up] of [[FRONT, 0], [REAR, 1.6]] as const) {
    frame.box(matt, 2 * POST + 3, 0.6, 0.9, 0, EAVE - 0.25 + up, z);
    frame.box(matt, 2 * POST + 1.6, 0.8, 0.7, 0, BEAM + 0.4 + up, z);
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
  frame.add(matt, new THREE.ExtrudeGeometry(cloud, { depth: 0.7, bevelEnabled: false, curveSegments: 7 }), mat4(0, 0, FRONT + 0.6));
  // Rows of small brackets on it, a phoenix of gold wire above the beam
  for (let i = 0; i < 17; i++)
    for (const [y, z] of [[EAVE - 0.5, 1.5], [EAVE + 0.2, 2]] as const) {
      frame.box(dark, 0.5, 0.36, 0.7, (i - 8) * 0.92 + (y > EAVE ? 0.46 : 0), y, FRONT + z);
      frame.box(dark, 0.18, 0.7, 0.5, (i - 8) * 0.92, y - 0.3, FRONT + z - 0.2);
    }
  const wire = hazy(std({ color: '#8a6a30', metalness: 0.4, roughness: 0.6, emissive: '#8c6a34', emissiveIntensity: 0.14 }));
  const plume = [-1, 1].flatMap((d) => [0, 1, 2, 3].map((k) => taper([V(d * 0.15, 0, 0), V(d * (0.9 + k * 0.12), -0.25 + k * 0.2, 0), V(d * (1.9 - k * 0.1), 0.15 + k * 0.28, 0)], (t) => 0.045 * (1 - 0.7 * t), 12, 5)));
  frame.add(wire, mergeGeometries(plume), mat4(0.1, EAVE - 0.45, FRONT + 0.75));
  frame.add(wire, taper([V(-0.8, 0.1, 0), V(-0.3, -0.12, 0), V(0, 0.08, 0), V(0.3, -0.12, 0), V(0.8, 0.1, 0)], () => 0.05, 20, 5), mat4(0, EAVE - 0.85, FRONT + 0.75));
  frame.box(wire, 4.2, 0.04, 0.04, 0, EAVE - 0.65, FRONT + 0.72);
  // A fringe hangs from the beam
  const rnd = random(3);
  const fringe = Array.from({ length: 74 }, (_, i) => {
    const x = ((i + 0.5) / 74 - 0.5) * (2 * POST - 0.7);
    const l = 0.28 + 0.3 * rnd() + (i % 7 ? 0 : 0.22);
    return new THREE.ConeGeometry(0.075, l, 4).rotateX(Math.PI).translate(x, BEAM - l / 2 + 0.02, FRONT + 0.32);
  });
  frame.add(matt, mergeGeometries(fringe.map(plain)));

  // The roof: a low ridge between four horns, a row of tiles the moon has found, eaves like claws
  const RIDGE = 6.6;
  const over = mat4(0, 0, deep);
  const roof = buildRoof({ topX: RIDGE, topZ: 0.4, eaveX: 9.4, eaveZ: 11, yTop: EAVE + 6.4, yEave: EAVE, lift: 0.7, pitch: high ? 0.62 : 0.9, simple: true });
  // Nobody ever sees it from behind: cut short there, it lets the sky show around his cap
  for (const g of [roof.tiles, roof.under]) {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) if (p.getZ(i) < 0) p.setZ(i, p.getZ(i) * BEHIND);
  }
  group.add(instances(roof.tiles, tiles, [over], still), instances(roof.under, matt, [over], still));
  frame.box(matt, RIDGE * 2, 1.7, 1.1, 0, EAVE + 7, deep);
  frame.box(matt, RIDGE * 2 + 1, 0.8, 11.2 * (1 + BEHIND), 0, EAVE - 0.1, deep + 5.6 * (1 - BEHIND));
  const horn = taper([V(0.35, -0.6, 0), V(0.75, 0.5, 0), V(0.55, 1.7, 0), V(-0.15, 2.45, 0), V(-1.0, 2.5, 0), V(-1.35, 2.05, 0), V(-1.1, 1.75, 0)], (t) => 0.86 * (1 - 0.7 * t), 26, 8, 0.7);
  frame.add(matt, horn, mat4(RIDGE, EAVE + 7.5, deep));
  frame.add(matt, horn, mat4(-RIDGE, EAVE + 7.5, deep, Math.PI));
  frame.add(matt, horn, mat4(RIDGE - 1.9, EAVE + 7.6, deep, 0, 0.6));
  frame.add(matt, horn, mat4(-RIDGE + 1.9, EAVE + 7.6, deep, Math.PI, 0.6));
  const claw = (l: number) => taper([V(0, 0, 0), V(l * 0.35, l * 0.12, 0), V(l * 0.7, l * 0.36, 0), V(l, l * 0.8, 0)], (t) => 0.3 * (1 - 0.93 * t), 14, 7);
  for (const d of [-1, 1])
    for (const [x, y, z, l] of [[7.2, 0.4, FRONT + 1.4, 4.4], [6.6, 1.5, FRONT - 0.4, 3.4], [6.2, 2.7, FRONT - 2.4, 2.6], [7.6, 0.3, FRONT - 3.5, 4.2]] as const) frame.add(matt, claw(l), mat4(d * x, EAVE + y, z, d > 0 ? -0.18 : Math.PI + 0.18));
  frame.into(group, still);
  const moonlit = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 1.12, 1.6), fog: false });
  const faint = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.10, 0.17, 0.33), fog: false });
  const ends: THREE.Matrix4[] = [];
  const steepness: THREE.Matrix4[] = [];
  const rows = 30;
  for (let i = 0; i < rows; i++) {
    const x = ((i + 0.5) / rows - 0.5) * 2 * 5.1;
    const j = 0.75 + 0.5 * rnd();
    ends.push(mat4(x, EAVE + 0.72, FRONT + 1.05, 0, [0.12 * j, 0.66 * j, 0.1], -0.72));
    if (i % 2) steepness.push(mat4(x * 0.96, EAVE + 1.7, FRONT - 0.1, 0, [0.1, 1.3, 0.1], -0.86));
  }
  ends.push(mat4(7.3, EAVE + 0.3, FRONT + 1.2, 0, [1.3, 0.12, 0.1], 0, 0.06));
  steepness.push(mat4(-7.6, EAVE + 0.3, FRONT + 1.2, 0, [1.4, 0.07, 0.1], 0, -0.06));
  const bead = new THREE.CapsuleGeometry(0.5, 0.6, 3, 8);
  group.add(instances(bead, moonlit, ends, still), instances(bead, faint, steepness, still));
  await pause();

  // ── His seat ─────────────────────────────────────────────────────────────
  // A high dark back whose upper edge the sky outlines
  const back = new THREE.Shape();
  for (const [i, [x, y]] of ([[-4.5, 0], [-4.5, 6.5], [-3.7, 7.9], [-2.8, 8.7], [2.8, 8.7], [3.7, 7.9], [4.5, 6.5], [4.5, 0]] as const).entries()) back[i ? 'lineTo' : 'moveTo'](x, y);
  const chair = new Pile();
  chair.add(matt, new THREE.ExtrudeGeometry(back, { depth: 0.5, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2 }), mat4(0, T.y, T.z - 5.6));
  chair.box(matt, 7.6, 3.4, 3.6, 0, T.y + 1.7, T.z - 3.6);
  chair.box(dark, 9.4, 0.3, 9, 0, T.y + 0.12, T.z - 1.4);
  chair.box(matt, 5.2, 0.9, 2.4, 0, T.y + 0.6, T.z - 2);
  for (const d of [-1, 1]) {
    chair.box(matt, 0.7, 4.6, 3.8, d * 4.1, T.y + 2.4, T.z - 3.6);
    chair.box(dark, 0.95, 0.3, 4.2, d * 4.1, T.y + 4.8, T.z - 3.5);
  }
  chair.into(group, still);
  const outline = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.055, 0.085, 0.16), fog: false });
  const seams = new Pile();
  for (const y of [8.8, 8.45]) seams.box(outline, y > 8.6 ? 5.7 : 5.1, 0.05, 0.05, 0, T.y + y, T.z - 4.95);
  for (const d of [-1, 1]) {
    seams.add(outline, new THREE.BoxGeometry(1.2, 0.05, 0.05), mat4(d * 3.3, T.y + 8.38, T.z - 4.95, 0, 1, 0, -d * 0.72));
    seams.box(outline, 0.9, 0.05, 0.05, d * 4.1, T.y + 4.96, T.z - 1.4);
  }
  seams.into(group, still);

  // ── Behind him ───────────────────────────────────────────────────────────
  // What the night lets one guess: hangings, a long roof on the left, another on the right, two bracketed posts
  const guess = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), fog: false });
  const [close, further] = [guess(0.0062, 0.0155, 0.052), guess(0.0085, 0.024, 0.082)];
  const behind = new Pile();
  for (const [x, w, z] of [[-3.9, 2.5, -77], [4.2, 2.9, -77], [-8.6, 1.5, -80], [8.4, 1.3, -80]] as const) behind.box(close, w, 18, 0.6, x, P + 10, z);
  const slab = (points: [number, number][], z: number, mat: THREE.Material) => {
    const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    behind.add(mat, new THREE.ShapeGeometry(s), mat4(0, 0, z));
  };
  slab([[-34, 25], [-19, 21.2], [-6, 15.4], [2, 12.8], [2, 11.2], [-9, 9.4], [-23, 10.4], [-34, 9]], -88, close);
  slab([[-46, 30], [-31, 22], [-31, 9], [-46, 6]], -92, further);
  slab([[7, 13], [15, 10.6], [26, 5.2], [40, 2.5], [40, -2], [7, -2]], -90, close);
  slab([[24, 15], [40, 9], [40, -2], [24, -2]], -98, further);
  for (const [x, z, k] of [[-18.4, -84, 1], [19.5, -84, 1.02], [-30, -96, 1.2], [33, -96, 1.15]] as const) {
    behind.box(further, 1.1 * k, 12 * k, 1, x, P + 6 * k, z);
    for (const [i, w] of [2.2, 3.2, 4.4].entries()) behind.box(further, w * k, 0.55 * k, 1, x, P + (11.4 + i * 0.95) * k, z);
  }
  for (let i = 0; i < 40; i++) behind.box(further, 0.18, 1.1, 0.1, -33 + i * 1.7, P + 3.6, -82);
  behind.box(further, 70, 0.16, 0.1, 0, P + 4.2, -82);
  behind.box(close, 150, 5, 2, 0, P + 0.9, -83);
  behind.into(group, still);

  // ── Air ──────────────────────────────────────────────────────────────────
  for (const [i, [z, w, h, a]] of ([[-26, 18, 2.4, 0.10], [-32, 18, 3.2, 0.16], [-38, 19, 4.2, 0.22], [-44.5, 20, 5.2, 0.26], [-52.5, 22, 5, 0.18], [-74, 60, 11, 0.28]] as const).entries()) {
    const s = fx.mist(w, h, '#4c74e0', a, i * 9.7);
    s.position.set(0, P + (z < -50 ? T.y - P : 0) + h * 0.42, z);
    group.add(s);
  }
  // Sparks of snow, very few
  group.add(fx.drift({ count: high ? 130 : 60, box: [18, 12, 34], center: [0, P + 6, -30], velocity: [0.14, -0.22, 0.1], sway: 0.4, size: 0.05, color: [0.75, 0.95, 1.5], opacity: 0.8, sprite: glow }));

  const double = buildDouble();
  const dragon = createSpirit(kit.skin, high);
  const ash = { value: -1 };
  const gone = embers(high, ash, high ? court : court.filter((_, i) => i % 4 < 2));
  const bowed = createBowed(likeness, high, glow);
  group.add(double.group, dragon.group, gone, bowed.group);

  /** How open each door is, 0..1. */
  const open = DOORS.map(() => 0);
  return {
    group,
    floor,
    narrow,
    /** @param here 0..1: the visitor's double is still there @param show draw everything, to have it ready */
    update(night: Night, t: number, eye: THREE.Vector3, here: number, show = false) {
      double.update(night, t, here, show);
      dragon.update(night, show);
      bowed.update(night, eye);
      ash.value = night.ash;
      gone.visible = show || (night.ash >= 0 && night.ash < 99);
      DOORS.forEach((d, i) => {
        // It opens before whoever comes to it, and closes behind them
        const away = Math.hypot(eye.x - d.side * W, eye.z - d.z);
        open[i] = 1 - THREE.MathUtils.smoothstep(away, 5.2, 9.2);
        silk.open[i] = open[i]!;
      });
      for (const s of steps) s.mesh.position.y = -(LEDGE + 0.02) * THREE.MathUtils.smoothstep(open[s.door]!, 0.05, 0.75);
    }
  };
}

/** Where the walls of silk end. */
const S_END = ROWS.at(-1)! - 0.6;
export type Hall = Awaited<ReturnType<typeof buildHall>>;
