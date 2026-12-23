import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NIGHT, NIGHT_COURT, STARES, type Night } from '@/lib/palais/night';
import { TERRACE as P } from '@/lib/palais/rooms';
import { egg, instances, lathe, mat4, merged, Pile, plain, random, solo, std } from '../build';
import { taper } from '../dragon';
import * as fx from '../effects';
import { GlossyFloor } from '../GlossyFloor';
import { carved, type Workshop } from '../materials';
import { buildRoof } from '../roof';
import { createSpirit } from '../spirit';
import { columnDragon } from '../throne';
import { brackets } from '../timber';

/**
 * The hall under the sky, where the emperor is a giant: a black mirror between
 * two lanes, cloths as tall as cliffs lit from their feet, a dark pavilion
 * against the blue of the night. See lib/palais/night.ts for who and when.
 */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { throne: T, stairs: S, runner: R, mirror: M, lane: L, columns: C, curb: CURB, rows: ROWS, height: H } = NIGHT;
/** The night itself: what everything fades into. */
export const AIR = '#0a1a4a';

/** Fades into the night like everything else, for what has its own shader. */
const HAZE = /* glsl */ `
  uniform vec3 uAir; uniform float uGlow;
  vec3 haze(vec3 c, float d){ return mix(c, uAir * uGlow, 1.0 - exp(-d * d * 0.00013)); }`;

/** The sky behind the pavilion: deep blue, brighter where the roof stands against it. @param power, wide of that light */
function backdrop(uniforms: Record<string, THREE.IUniform>, power = 1, wide = 1) {
  const mat = new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms,
    vertexShader: `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: /* glsl */ `
      varying vec2 vP; uniform float uTime, uGlow; ${fx.NOISE}
      void main(){
        vec2 p = vP - vec2(0.0, 52.0);
        float r = length(p * vec2(0.62, 1.0)) / ${wide.toFixed(2)};
        vec3 c = mix(vec3(0.0012, 0.0030, 0.010), vec3(0.010, 0.034, 0.105), exp(-r * r * 0.00045));
        c += vec3(0.044, 0.115, 0.25) * exp(-r * r * 0.0013);
        // Low clouds drift across
        vec2 q = vP * vec2(0.016, 0.05) + vec2(uTime * 0.006, 0.0);
        float cloud = smoothstep(0.42, 0.8, fbm(q + fbm(q * 1.7) * 0.6));
        c *= 1.0 - 0.45 * cloud * smoothstep(60.0, 8.0, vP.y);
        vec2 g = floor(vP * 0.9); float s = hash(g);
        c += step(0.995, s) * (0.3 + 0.7 * fract(s * 7919.0)) * smoothstep(0.4, 0.0, length(fract(vP * 0.9) - 0.5)) * smoothstep(18.0, 55.0, vP.y) * vec3(0.5, 0.65, 1.0) * 0.5;
        gl_FragColor = vec4(c * uGlow * ${power.toFixed(2)}, 1.0);
      }`
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(330, 340).translate(0, 147, 0), mat);
  m.position.set(0, P - 14, -150);
  m.renderOrder = -10;
  return m;
}

/** One cloth between two columns, on the right side, hanging from far above and spread on the ground. */
function cloth(high: boolean, seed: number, width: number) {
  const nu = high ? 190 : 90;
  const nv = high ? 34 : 18;
  const rnd = random(seed);
  /** Folds: how many across, how deep, where they start, how they lean. */
  const waves = ([[3, 0.2], [8, 0.21], [13, 0.12], [21, 0.05]] as const).map(([k, a]) => ({ k: ((k + rnd() * 2) * Math.PI * 2) / width, a, p: rnd() * 6.28, lean: (rnd() - 0.5) * 0.045 }));
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= nv; j++) {
    // More rows where it bends
    const h = Math.pow(j / nv, 2.1) * (H - 0.5);
    const foot = Math.exp(-h / 1.7);
    for (let i = 0; i <= nu; i++) {
      const s = i / nu;
      const z = (s - 0.5) * width;
      let fold = 0;
      for (const w of waves) {
        // Rounded toward the light, sharp behind
        const x = Math.sin(z * w.k + w.p + h * w.lean);
        fold += w.a * (1 - 2 * Math.pow(0.5 + 0.5 * x, 1.7));
      }
      // Gathered against the columns
      const side = Math.min(1, Math.min(s, 1 - s) * 7);
      fold *= (0.55 + 0.45 * side) * (1 - 0.35 * foot);
      const sweep = 3.3 * Math.pow(Math.max(0, 1 - h / 6), 2.7);
      pos.push(2.4 - sweep + fold * (1 - 0.72 * foot), h * 0.995 + 0.05 + Math.max(0, fold) * 0.42 * foot, z);
      uv.push(s, h);
      if (i < nu && j < nv) {
        const a = j * (nu + 1) + i;
        idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Silk lit from the ground, as on a stage; the lamps catch one after the other. */
const silk = (uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime; varying vec3 vP, vN; varying float vH, vD;
      void main(){
        vec3 p = position; vH = uv.y;
        // A slow draught, freer higher up
        float sway = smoothstep(1.0, 9.0, vH);
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
        w.x += sin(uTime * 0.5 + w.z * 0.35 + vH * 0.22) * 0.12 * sway;
        w.z += sin(uTime * 0.37 + w.z * 0.6 + vH * 0.4) * 0.07 * sway;
        vP = w.xyz; vN = mat3(modelMatrix) * mat3(instanceMatrix) * normal;
        vec4 mv = viewMatrix * w; vD = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP, vN; varying float vH, vD; uniform float uTime, uFoot, uKing; ${HAZE} ${fx.NOISE}
      void main(){
        vec3 n = normalize(vN); float side = sign(vP.x); n *= n.x * side > 0.0 ? -1.0 : 1.0;
        // The lamps lie along the hem, on the ground
        vec2 to = vec2(${(L + 0.05).toFixed(2)} * side, ${(P + CURB + 0.75).toFixed(2)}) - vP.xy;
        float d2 = dot(to, to);
        vec3 l = normalize(vec3(to, 0.0));
        float facing = max(0.0, dot(n, l));
        // How deep in the fold: its lips are lit, its hollows are not
        float lip = pow(clamp(abs(n.x) + 0.12 * n.y, 0.0, 1.0), 3.0);
        float caught = smoothstep(uFoot - 1.5, uFoot + 2.5, vP.z);
        float flare = 1.0 + 1.3 * exp(-abs(vP.z - uFoot - 3.0) * 0.28) * step(-90.0, uFoot);
        float near = facing / (d2 * 0.75 + 0.35) + 0.16 * exp(-vH * 0.75);
        float far = exp(-vH * 0.20) * 0.085;
        float grain = 0.92 + 0.16 * noise(vec2(vP.z * 9.0, vH * 1.4));
        vec3 warm = mix(vec3(1.0, 0.50, 0.17), vec3(1.0, 0.80, 0.56), smoothstep(0.1, 1.2, near));
        vec3 c = warm * (near * (0.06 + 1.2 * lip) * 1.9 + far * (0.05 + lip)) * caught * flare * grain;
        // The rest belongs to the night: it comes from the sky behind the throne
        float cold = 0.25 + 0.75 * max(0.0, dot(n, normalize(vec3(-0.35 * side, 0.45, -1.0))));
        c += vec3(0.016, 0.032, 0.095) * uGlow * (0.12 + cold * 0.8) * (0.15 + 0.85 * lip) * (0.25 + 0.75 * exp(-vH * 0.09));
        gl_FragColor = vec4(haze(c, vD), 1.0);
      }`
  });

/** Someone in a heavy cloak, hair tied up, seen from behind: a shape cut out of the light. */
function visitorGeometry() {
  const rnd = random(7);
  const nu = 72;
  const nv = 26;
  // Height, half width, half depth
  const cut: [number, number, number][] = [[0.02, 0.47, 0.42], [0.35, 0.43, 0.37], [0.8, 0.39, 0.31], [1.1, 0.375, 0.27], [1.3, 0.385, 0.235], [1.42, 0.35, 0.205], [1.5, 0.215, 0.16], [1.57, 0.085, 0.1]];
  const at = (h: number, k: 1 | 2) => {
    let i = 0;
    while (i < cut.length - 2 && h > cut[i + 1]![0]) i++;
    const [a, b] = [cut[i]!, cut[i + 1]!];
    const t = THREE.MathUtils.smoothstep(h, a[0], b[0]);
    return a[k] + (b[k] - a[k]) * (0.4 * t + 0.6 * ((h - a[0]) / (b[0] - a[0])));
  };
  const cloak = new THREE.PlaneGeometry(1, 1, nu, nv);
  const p = cloak.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const a = (p.getX(i) + 0.5) * Math.PI * 2;
    const h = 0.02 + (p.getY(i) + 0.5) * 1.55;
    const loose = Math.pow(1 - h / 1.6, 1.2);
    const fold = 1 + loose * (0.085 * Math.sin(a * 9 + h * 1.6) + 0.05 * Math.sin(a * 17 + 1.3) + 0.03 * Math.sin(a * 5 - h * 3));
    p.setXYZ(i, Math.cos(a) * at(h, 1) * fold, h + (h < 0.1 ? 0.03 * Math.sin(a * 6) : 0), Math.sin(a) * at(h, 2) * fold);
  }
  cloak.computeVertexNormals();
  // Fur over the shoulders
  const fur = Array.from({ length: 340 }, (_, i) => {
    const a = i * 2.39996;
    const h = 1.24 + 0.3 * rnd();
    const out = V(Math.cos(a), 0, Math.sin(a));
    const from = V(out.x * at(h, 1) * 0.93, h, out.z * at(h, 2) * 0.93);
    const long = 0.07 + 0.06 * rnd();
    const mid = from.clone().addScaledVector(out, long * 0.55).add(V((rnd() - 0.5) * 0.03, -0.005, 0));
    return taper([from, mid, from.clone().addScaledVector(out, long).add(V(0, -0.055 - 0.05 * rnd(), 0))], (t) => 0.017 * (1 - t * 0.94), 3, 3);
  });
  // Hair: drawn up into a knot, then loose down the back
  const lock = (points: THREE.Vector3[], r: number) => taper(points, (t) => r * (1 - 0.85 * t * t), 10, 5);
  const loose = Array.from({ length: 26 }, (_, i) => {
    const x = (i / 25 - 0.5) * 0.24;
    const w = (rnd() - 0.5) * 0.07;
    return lock([V(x * 0.7, 1.86, 0.02), V(x * 0.88, 1.76, 0.12), V(x * 0.62, 1.6, 0.15), V(x * 0.8 + w, 1.36, 0.25), V(x * 1.1 + w * 2, 1.12 - 0.16 * rnd(), 0.27 + 0.03 * rnd())], 0.021);
  });
  // What escapes from the knot, and along the face
  const flying = Array.from({ length: 15 }, (_, i) => {
    const a = i * 2.4;
    const [x, z] = [Math.cos(a), Math.sin(a)];
    const long = 0.05 + 0.07 * rnd();
    return lock([V(x * 0.02, 1.96, 0.02 + z * 0.02), V(x * 0.055, 2.01 + 0.02 * rnd(), 0.02 + z * 0.05), V(x * (0.06 + long * 0.6), 2.0 + 0.04 * rnd(), 0.03 + z * 0.06), V(x * (0.07 + long), 1.95 + 0.05 * rnd(), 0.04 + z * 0.08)], 0.013);
  });
  const wisps = [-1, 1].flatMap((d) => [0, 1, 2, 3].map((k) => lock([V(d * 0.08, 1.83, 0.01 + k * 0.025), V(d * 0.1, 1.74, 0.02 + k * 0.03), V(d * (0.085 + 0.012 * rnd()), 1.62, 0.03 + k * 0.03), V(d * (0.1 + 0.03 * rnd()), 1.5, 0.05 + k * 0.03)], 0.014)));
  // Looking up, and a little to the right: one guesses a face
  const face = merged(
    egg(0.082, 0.118, 0.1, 0, 0, 0),
    egg(0.045, 0.05, 0.05, 0, -0.078, -0.05),
    taper([V(0, 0.03, -0.088), V(0, -0.005, -0.112), V(0, -0.022, -0.09)], (t) => 0.014 + 0.006 * Math.sin(t * 3.14), 8, 6)
  )
    .rotateX(0.12)
    .rotateY(-0.75)
    .translate(0, 1.735, -0.012);
  return merged(
    cloak,
    ...fur,
    face,
    egg(0.098, 0.108, 0.112, 0, 1.778, 0.014),
    new THREE.CylinderGeometry(0.052, 0.064, 0.13, 12).translate(0, 1.6, 0),
    egg(0.062, 0.068, 0.06, 0, 1.945, 0.02),
    new THREE.TorusGeometry(0.042, 0.015, 8, 18).rotateX(Math.PI / 2).translate(0, 1.892, 0.018),
    new THREE.CylinderGeometry(0.006, 0.006, 0.26, 6).rotateZ(Math.PI / 2 - 0.16).translate(0, 1.945, 0.02),
    ...loose,
    ...flying,
    ...wisps,
    // An arm at rest along the cloak, and its hand
    taper([V(0.34, 1.36, 0.0), V(0.43, 1.12, -0.03), V(0.435, 0.92, -0.1)], (t) => 0.082 - 0.016 * t, 10, 8),
    egg(0.036, 0.06, 0.046, 0.435, 0.865, -0.115)
  );
}

/** Against the light: black, but for what the sky and the cloths draw along its edge. */
const shadowed = (uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms,
    vertexShader: `varying vec3 vN, vW, vV; void main(){ vN = normalMatrix * normal; vW = mat3(modelMatrix) * normal; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN, vW, vV; uniform float uGlow, uFoot;
      void main(){
        vec3 n = normalize(vN), w = normalize(vW);
        float rim = pow(1.0 - abs(dot(n, normalize(vV))), 3.5);
        vec3 c = vec3(0.0010, 0.0018, 0.0048) * uGlow;
        c += vec3(0.020, 0.048, 0.14) * uGlow * rim * smoothstep(-0.2, 0.7, w.y - w.z * 0.5);
        c += vec3(0.42, 0.20, 0.07) * rim * smoothstep(0.35, 1.0, abs(w.x)) * smoothstep(-10.0, -24.0, uFoot) * 0.10;
        gl_FragColor = vec4(c, 1.0);
      }`
  });

/** A place sparks fly from, how far around it, and when their turn comes, 0..0.86. */
type Source = { at: THREE.Vector3; around: [number, number, number]; turn: number };

/**
 * What the wind makes of those who are gone: sparks, and a little smoke.
 * @param gone 0..1.4: past 1, the last ones finish
 */
function motes(sources: Source[], each: number, gone: THREE.IUniform, look: { spark: string; smoke: string; size: number; drift: [number, number, number] }) {
  const rnd = random(99);
  const n = sources.length * each;
  const from = new Float32Array(n * 4);
  const seed = new Float32Array(n * 4);
  sources.forEach(({ at, around, turn }, i) => {
    for (let k = 0; k < each; k++) {
      const o = (i * each + k) * 4;
      from.set([at.x + (rnd() - 0.5) * around[0], at.y + (rnd() - 0.5) * around[1], at.z + (rnd() - 0.5) * around[2], turn + rnd() * 0.26], o);
      seed.set([rnd(), rnd(), rnd(), k < each * 0.16 ? 1 : 0], o);
    }
  });
  const quad = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.getAttribute('position'));
  g.setAttribute('uv', quad.getAttribute('uv'));
  g.setAttribute('aFrom', new THREE.InstancedBufferAttribute(from, 4));
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: fx.time, uGone: gone, uSize: { value: look.size }, uDrift: { value: V(...look.drift) } },
    vertexShader: /* glsl */ `
      attribute vec4 aFrom, seed; uniform float uTime, uGone, uSize; uniform vec3 uDrift; varying vec2 vUv; varying float vA; varying float vSmoke;
      void main(){
        vUv = uv; vSmoke = seed.w;
        float t = clamp((uGone - aFrom.w) / 0.5, 0.0, 1.0);
        float r = 1.0 - pow(1.0 - t, 1.8);
        float a = seed.x * 6.283 + r * 2.2;
        vec3 p = aFrom.xyz + (vec3(cos(a) * (0.3 + 0.9 * seed.y), 0.0, sin(a) * (0.3 + 0.8 * seed.y)) * uSize + uDrift * (0.12 + seed.z)) * r * mix(1.0, 0.45, seed.w);
        vA = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.35, 1.0, t)) * mix(0.6 + 0.4 * sin(uTime * 9.0 + seed.y * 50.0), 1.0, seed.w);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        mv.xy += position.xy * uSize * mix(0.035 + 0.07 * seed.y * seed.y, 1.2 + 1.6 * r, seed.w);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying float vA, vSmoke; uniform float uTime; ${fx.NOISE}
      void main(){
        vec2 q = vUv * 2.0 - 1.0; float d = dot(q, q);
        float spark = exp(-d * 7.0) - 0.001;
        float puff = pow(max(0.0, 1.0 - d), 2.0) * (0.3 + noise(vUv * 3.0 + vA * 4.0 + uTime * 0.3));
        gl_FragColor = vec4(mix(${look.spark} * spark, ${look.smoke} * puff, vSmoke) * vA, 1.0);
      }`
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.layers.set(1);
  mesh.renderOrder = 12;
  return mesh;
}

export type NightHall = Awaited<ReturnType<typeof buildNight>>;

/** @param foot where his throne stands in the hall: it is carried here as it is, only larger */
export async function buildNight({ high, m, kit, glow, pause }: Workshop, foot: THREE.Vector3) {
  const group = new THREE.Group();
  group.name = 'night';
  const seat = new THREE.Group();
  seat.scale.setScalar(T.scale);
  seat.position.set(0, T.y, T.z).addScaledVector(foot, -T.scale);
  group.add(seat);
  const uniforms = {
    uTime: fx.time,
    uGlow: { value: 1 },
    uFoot: { value: -100 },
    uKing: { value: 1 },
    uAsh: { value: 0 },
    uAir: { value: new THREE.Color(AIR) }
  };
  const still = { cast: false };
  const sky = backdrop(uniforms);
  // The same night waits outside, at the other end: who stands there stands out against it
  const outside = backdrop(uniforms, 0.3, 0.42);
  outside.position.set(0, P - 52, 62);
  outside.rotation.y = Math.PI;
  group.add(sky, outside);

  // ── Ground ───────────────────────────────────────────────────────────────
  const FAR = S.from;
  const NEAR = 12;
  const long = NEAR - FAR;
  const mid = (NEAR + FAR) / 2;
  const slate = { map: m.stone[0].clone(), normalMap: m.stone[1].clone(), roughnessMap: m.stone[2].clone() };
  for (const t of Object.values(slate)) t.repeat.set(3.4, 21);
  const floor = new GlossyFloor(
    new THREE.PlaneGeometry(M * 2, long).rotateX(-Math.PI / 2),
    std({ ...slate, color: '#141a26', roughness: 0.26, normalScale: new THREE.Vector2(0.4, 0.4), envMapIntensity: 0.15 }),
    { resolution: high ? 720 : 360, strength: 1.7, ripple: 0.014, blur: 0.02 }
  );
  floor.position.set(0, P + 0.005, mid);
  group.add(floor);

  const felt = std({ color: '#1d3a6b', roughness: 0.94, normalMap: m.stone[1], normalScale: new THREE.Vector2(0.12, 0.12) });
  const dark = std({ color: '#0b0e18', roughness: 0.5 });
  const ground = new Pile();
  for (const d of [-1, 1]) {
    ground.box(felt, L - M - 0.3, CURB, long, d * (M + 0.3 + (L - M - 0.3) / 2), P + CURB / 2, mid);
    ground.box(m.goldChased, 0.3, CURB + 0.03, long, d * (M + 0.15), P + CURB / 2, mid);
    ground.box(m.gold, 0.05, 0.05, long, d * (M + 0.02), P + CURB + 0.02, mid);
    // A step up to the cloths
    ground.box(dark, 9, CURB + 0.42, long + 26, d * (L + 4.5), P + (CURB + 0.42) / 2, mid - 13);
    ground.box(m.gold, 0.06, 0.05, long, d * (L + 0.02), P + CURB + 0.41, mid);
    ground.box(m.goldChased, 0.2, 0.05, long, d * (R + 0.12), P + 0.025, mid);
  }
  const carpet = carved(m.runner, 0.7);
  carpet.color.set('#7f9ad0');
  const way = new THREE.PlaneGeometry(R * 2 + 0.06, long).rotateX(-Math.PI / 2);
  const uv = way.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (long / (R * 3.4)));
  const runner = solo(way, carpet);
  runner.position.set(0, P + 0.02, mid);
  runner.receiveShadow = true;
  group.add(runner);
  await pause();

  // ── The stairs, and the ground he sits on ────────────────────────────────
  const rise = T.y - P;
  const run = (S.from - S.to) / S.steps;
  const lip = std({ color: '#d99a35', metalness: 0.6, roughness: 0.4, emissive: '#ff9a3a', emissiveIntensity: 0.22 });
  const step = rise / S.steps;
  for (let i = 0; i < S.steps; i++) {
    const h = (i + 1) * step;
    ground.box(dark, S.half * 2, h, run, 0, P + h / 2, S.from - (i + 0.5) * run);
    for (const d of [-1, 1]) ground.box(lip, S.half - 2.35, 0.035, 0.05, d * (2.1 + (S.half - 2.35) / 2), P + h - 0.012, S.from - i * run + 0.012);
  }
  ground.box(dark, 25, rise, 26, 0, P + rise / 2, S.to - 13);
  for (const d of [-1, 1]) {
    ground.box(m.goldChased, 25 / 2 - S.half, 0.42, 0.1, d * (S.half + (12.5 - S.half) / 2), T.y - 0.35, S.to + 0.02);
    ground.box(m.gold, 25 / 2 - S.half, 0.07, 0.14, d * (S.half + (12.5 - S.half) / 2), T.y - 0.05, S.to + 0.03);
  }
  // Two dragons of white marble rise between the steps
  const slope = Math.atan2(rise, S.from - S.to);
  const length = Math.hypot(rise, S.from - S.to);
  const pale = m.slab.clone();
  pale.color.set('#4a68c0');
  const slab = instances(new THREE.PlaneGeometry(3.7, length).rotateX(-Math.PI / 2), pale, [mat4(0, P + rise / 2 + 0.24, (S.from + S.to) / 2 + 0.1, 0, 1, slope)], still);
  group.add(slab, instances(new THREE.BoxGeometry(4.0, 0.3, length + 0.1), dark, [mat4(0, P + rise / 2 + 0.06, (S.from + S.to) / 2 + 0.05, 0, 1, slope)], still));

  ground.into(group, still);

  // A balustrade on either side of the stairs
  const post = merged(new THREE.BoxGeometry(0.22, 1.05, 0.22).translate(0, 0.52, 0), lathe([[0, 1.05], [0.15, 1.07], [0.1, 1.15], [0.15, 1.28], [0.12, 1.44], [0, 1.54]], 10));
  const posts: THREE.Matrix4[] = [];
  const rails = new Pile();
  for (const d of [-1, 1]) {
    for (let i = 0; i <= 5; i++) posts.push(mat4(d * (S.half + 0.15), P + (rise * i) / 5, S.from - ((S.from - S.to) * i) / 5));
    for (let i = 1; i <= 3; i++) posts.push(mat4(d * (S.half + 0.15 + i * 1.4), T.y, S.to - 0.1));
    rails.box(dark, 0.14, 0.12, length, d * (S.half + 0.15), P + rise / 2 + 0.86, (S.from + S.to) / 2, 0, slope);
    rails.box(dark, 4.2, 0.12, 0.14, d * (S.half + 2.25), T.y + 0.86, S.to - 0.1);
  }
  rails.into(group, still);
  group.add(instances(post, dark, posts, still));

  // ── Columns, bound in gold ───────────────────────────────────────────────
  const at = ROWS.flatMap((z) => [mat4(-C, P + CURB + 0.4, z), mat4(C, P + CURB + 0.4, z)]);
  const patina = std({ color: '#1d160c', metalness: 0.9, roughness: 0.46, normalMap: m.goldChased.normalMap, normalScale: new THREE.Vector2(0.9, 0.9) });
  const trunk = new THREE.CylinderGeometry(0.62, 0.66, H, high ? 30 : 18, 1, true).translate(0, H / 2, 0);
  const tuv = trunk.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < tuv.count; i++) tuv.setXY(i, tuv.getX(i) * 4, tuv.getY(i) * (H / 1));
  for (const t of [patina.normalMap]) if (t) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  // Collars, never at the same distance: thin rings, and chased bands between two of them
  const hoops: THREE.BufferGeometry[] = [];
  const bands: THREE.BufferGeometry[] = [];
  const hoop = (y: number, r: number, thick: number) => hoops.push(new THREE.TorusGeometry(r, thick, 5, high ? 26 : 16).rotateX(Math.PI / 2).translate(0, y, 0));
  for (let y = 1.0, i = 0; y < H - 1; i++) {
    const tall = [0.5, 0.26, 0.8, 0.34][i % 4]!;
    hoop(y, 0.67, 0.05);
    hoop(y + tall, 0.67, 0.05);
    bands.push(new THREE.CylinderGeometry(0.685, 0.685, tall, high ? 30 : 18, 1, true).translate(0, y + tall / 2, 0));
    if (i % 2) hoop(y + tall + 0.3, 0.655, 0.022);
    y += tall + [0.95, 0.6, 1.5, 0.75][(i + 1) % 4]!;
  }
  group.add(
    instances(trunk, patina, at, still),
    instances(merged(...hoops), m.gold, at, still),
    instances(merged(...bands), m.goldBand, at, still),
    instances(lathe([[1.15, 0], [1.2, 0.16], [1.0, 0.3], [0.86, 0.62], [0.74, 0.8], [0.7, 0.9]], 24), m.goldBand, at, still)
  );
  await pause();
  // Dragons wind up those one walks between
  const coil = columnDragon(kit, high);
  const wound = high ? [ROWS[3]!, ROWS[5]!] : [];
  for (const d of [1, -1])
    for (const [g, mat] of [[coil.scales, m.goldScales], [coil.rest, kit.material]] as const) {
      if (!wound.length) continue;
      const mesh = instances(g, mat, wound.map((z, i) => mat4(-C, P + 1.4 + (i % 2) * 2.2, z, 0, 1.18)), { cast: false, receive: false });
      mesh.scale.x = d;
      group.add(mesh);
    }

  // ── Cloths ───────────────────────────────────────────────────────────────
  const bay = ROWS[0]! - ROWS[1]!;
  const cloths = silk(uniforms);
  const bays = ROWS.slice(1).map((z) => z + bay / 2);
  for (const [k, seed] of [3, 11, 29].entries()) {
    const g = cloth(high, seed, bay - 0.5);
    const list = bays.filter((_, i) => i % 3 === k);
    // Mirrored by a half turn: the hem always comes toward the middle
    const mesh = instances(
      g,
      cloths,
      list.flatMap((z) => [mat4(C - 0.5, P + CURB + 0.42, z), mat4(-C + 0.5, P + CURB + 0.42, z, Math.PI)]),
      { cast: false, receive: false }
    );
    group.add(mesh);
    await pause();
  }

  // ── The pavilion ─────────────────────────────────────────────────────────
  const timber = std({ color: '#0c0f1a', roughness: 0.95 });
  const slates = std({ color: '#1a2440', roughness: 0.34, side: THREE.DoubleSide });
  const EAVE = T.y + 12.6;
  const [NEARER, FARTHER] = [6.3, 8.7];
  const pillars = [-FARTHER, -NEARER, NEARER, FARTHER].flatMap((x) => [mat4(x, T.y, S.to - 1.6), mat4(x, T.y, S.to - 19)]);
  const tall = EAVE - T.y + 1;
  const frame = new Pile();
  for (const z of [S.to - 1.6, S.to - 19]) {
    frame.box(timber, 19.6, 0.9, 0.6, 0, EAVE - 0.5, z);
    frame.box(timber, 19.6, 0.4, 0.5, 0, EAVE - 1.6, z);
    frame.box(m.gold, 19.7, 0.05, 0.64, 0, EAVE - 0.93, z);
  }
  for (const x of [-FARTHER, FARTHER]) frame.box(timber, 0.6, 0.9, 17.4, x, EAVE - 0.5, S.to - 10.3);
  frame.into(group, still);
  group.add(
    instances(new THREE.CylinderGeometry(0.5, 0.56, tall, high ? 26 : 16).translate(0, tall / 2, 0), patina, pillars, still),
    instances(merged(...[1.2, 1.7, 4.1, 4.4, 6.9, 7.4, 9.6, 9.9, 11.3].map((y) => new THREE.TorusGeometry(0.56, 0.06, 6, 26).rotateX(Math.PI / 2).translate(0, y, 0))), m.gold, pillars, still)
  );
  const sets = Array.from({ length: 11 }, (_, i) => mat4((i - 5) * 1.85, EAVE - 0.1, S.to - 1.5, 0, 1.6));
  for (const [mat, g] of brackets({ azure: timber, jade: timber, gold: m.gold })) group.add(instances(g, mat, sets, still));
  const spec = { topX: 4.6, topZ: 0.3, eaveX: 11.6, eaveZ: 11.4, yTop: EAVE + 6.4, yEave: EAVE + 0.7, lift: 2.6, pitch: high ? 0.5 : 0.8 };
  const roof = buildRoof(spec);
  const over = mat4(0, 0, S.to - 10.3);
  group.add(instances(roof.tiles, slates, [over], still), instances(roof.under, timber, [over], still), instances(roof.ridges, slates, [over], still));
  // Horns of dragons at both ends of the ridge, larger than life: they are its whole outline
  const horn = taper([V(0, 0, 0), V(0.5, 0.9, 0), V(0.35, 2.0, 0), V(-0.35, 2.5, 0), V(-0.95, 2.2, 0), V(-0.8, 1.75, 0)], (t) => 0.42 * (1 - 0.8 * t), 26, 8, 0.6);
  group.add(
    instances(horn, slates, [mat4(4.7, EAVE + 6.6, S.to - 10.3), mat4(-4.7, EAVE + 6.6, S.to - 10.3, Math.PI), mat4(3.5, EAVE + 6.6, S.to - 10.3, 0, 0.7), mat4(-3.5, EAVE + 6.6, S.to - 10.3, Math.PI, 0.7)], still)
  );
  if (roof.rafters.length)
    group.add(instances(new THREE.BoxGeometry(0.16, 0.16, 1.9), timber, roof.rafters.map((r) => over.clone().multiply(r)), still));
  await pause();

  // What the night lets one guess behind: other roofs, and a wall
  const shape = new THREE.MeshBasicMaterial({ color: new THREE.Color('#0c1c4c').multiplyScalar(0.55) });
  shape.userData.veil = true;
  const behind = new Pile();
  behind.box(shape, 190, 7, 4, 0, P + 2, -112);
  for (const [x, z, k] of [[-31, -104, 1], [35, -100, 0.86], [-62, -116, 1.35], [66, -118, 1.3]] as const) {
    for (const [i, w] of [9, 7.4, 5.8].entries()) {
      behind.box(shape, w * k, 5 * k, w * k, x, P + (3 + i * 6.4) * k, z);
      const r = buildRoof({ topX: w * 0.42, topZ: w * 0.42, eaveX: w * 0.92, eaveZ: w * 0.92, yTop: 1.7, yEave: 0, lift: 1.1, pitch: 9, simple: true });
      behind.add(shape, mergeGeometries([plain(r.under), plain(r.ridges)]), mat4(x, P + (5.4 + i * 6.4) * k, z, 0, k));
    }
  }
  behind.into(group, still);

  // ── Air ──────────────────────────────────────────────────────────────────
  const mists = ([[-24, 24, 3.6, 0.10], [-32, 26, 4.6, 0.16], [-40, 26, 5.4, 0.22], [-45.5, 28, 6.4, 0.26], [-72, 60, 12, 0.3], [-84, 90, 18, 0.4]] as const).map(([z, w, h, a], i) => {
    const s = fx.mist(w, h, '#3d6fe0', a, i * 9.7);
    s.position.set(0, P + h * 0.42, z);
    group.add(s);
    return s.material as THREE.ShaderMaterial;
  });
  const thick = mists.map((x) => x.uniforms.uOpacity!.value as number);
  const dust = fx.drift({ count: high ? 240 : 90, box: [22, 9, 44], center: [0, P + 4.4, -26], velocity: [0.1, 0.09, 0.12], sway: 0.3, size: 0.032, color: [0.55, 0.8, 1.7], opacity: 0.8, sprite: glow });
  group.add(dust);

  // ── Who comes before him ─────────────────────────────────────────────────
  const visitor = solo(visitorGeometry(), shadowed(uniforms));
  visitor.position.set(NIGHT.visitor.x, P + 0.02, NIGHT.visitor.z);
  visitor.rotation.y = -0.05;
  visitor.scale.setScalar(1.2);
  group.add(visitor);

  /** The court, as violet ash: each leaves when their turn comes. */
  const ash = motes(
    NIGHT_COURT.filter((_, i) => high || i % 4 < 2).map((c) => ({ at: V(c.x, P + c.y + 0.4, c.z), around: [0.9, 0.75, 1.6], turn: (c.far / 48) * 0.6 })),
    high ? 46 : 18,
    uniforms.uAsh,
    { spark: 'vec3(1.9, 0.5, 4.6)', smoke: 'vec3(0.05, 0.012, 0.15)', size: 1, drift: [0, 3.4, 0.9] }
  );
  group.add(ash);

  // ── His dragon, as large as the roof ─────────────────────────────────────
  const y = EAVE + 6.4;
  const FLIGHT = [
    // Up from behind the pavilion, over its whole roof, and down on the left
    [30, P - 6, -104], [28, P + 6, -96], [23, y - 5, -87], [17.5, y + 4.5, -79], [11, y + 8.6, -72.5], [4.5, y + 5.6, -67], [-1.6, y + 5.2, -62.5], [-6.6, y + 6.6, -57.5], [-9.4, y + 3.6, -52], [-8.8, y - 1.4, -48.2],
    [-6.6, y - 5.4, -45.4], // there it stops, and stares
    [-4.4, y - 8.2, -42.8], [-0.5, y - 8.6, -39.5], [5, y - 2, -39], [10, y + 7, -48], [16, y + 7, -64], [23, y - 2, -81], [29, P + 8, -95]
  ] as const;
  const STOP = 10;
  const flight = FLIGHT.map(([a, b, c]) => V(a, b, c));
  const dragon = createSpirit(kit, high, { points: flight, stop: STOP, body: 66, radius: 1.3, gaze: STARES, shadow: true });
  group.add(dragon.group);
  // It bursts into white sparks, from its head to its tail
  const burst = { value: 0 };
  const spine = new THREE.CatmullRomCurve3(flight.slice(3, STOP + 1), false, 'centripetal');
  const embers = motes(
    Array.from({ length: 40 }, (_, i) => ({ at: spine.getPointAt(1 - i / 39), around: [2.6, 2.6, 2.6], turn: (i / 39) * 0.45 })),
    high ? 34 : 14,
    burst,
    { spark: 'vec3(1.6, 2.4, 4.4)', smoke: 'vec3(0.012, 0.028, 0.08)', size: 2, drift: [1.2, -2.6, 2.4] }
  );
  group.add(embers);

  group.visible = false;
  return {
    group,
    floor,
    seat,
    dragon: dragon.head,
    /** @param show draw everything, to have it ready */
    update(night: Night, t: number, show = false) {
      uniforms.uGlow.value = night.glow;
      uniforms.uFoot.value = night.foot;
      uniforms.uKing.value = night.king;
      // The sparks outlive those they come from
      uniforms.uAsh.value = night.ash * 1.4;
      shape.color.set('#0c1c4c').multiplyScalar(0.55 * night.glow);
      mists.forEach((x, i) => (x.uniforms.uOpacity!.value = thick[i]! * night.glow));
      ash.visible = show || (night.ash > 0 && night.ash < 1);
      visitor.visible = show || night.visitor;
      // Breath under the cloak
      visitor.scale.y = 1.2 * (1 + 0.004 * Math.sin(t * 1.6));
      dragon.set(night.head, night.whole);
      burst.value = night.head > STARES ? 1.25 * (1 - night.whole) : 0;
      embers.visible = show || (burst.value > 0 && night.whole > 0);
      if (show) dragon.group.visible = true;
    }
  };
}
