import * as THREE from 'three';
import { ALONE, DOUBLE, NIGHT, type Night } from '@/lib/palais/night';
import { TERRACE as P } from '@/lib/palais/rooms';
import { egg, lathe, merged, random } from '../build';
import { taper } from '../dragon';
import * as fx from '../effects';
import { HAZE } from './air';

/**
 * Those who have come before the giant: someone in a heavy cloak, seen from
 * behind, a child ahead of them, and an old servant alone at the foot of the
 * stairs. Shapes cut out of the light; until lightning runs along the cloak.
 */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/**
 * A garment turned around a body: half width, half depth and middle at each
 * height, and folds deeper toward its hem. Its `uv` tells where one is around
 * it, then (10 + metres above the ground) how high: that is where lightning runs.
 */
function garment(cut: [h: number, w: number, d: number, x?: number, z?: number][], folds: [count: number, depth: number][], nu = 96, nv = 30) {
  const at = (h: number, k: 1 | 2 | 3 | 4) => {
    let i = 0;
    while (i < cut.length - 2 && h > cut[i + 1]![0]) i++;
    const [a, b] = [cut[i]!, cut[i + 1]!];
    const t = THREE.MathUtils.clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
    return (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * (0.4 * t * t * (3 - 2 * t) + 0.6 * t);
  };
  const [low, top] = [cut[0]![0], cut.at(-1)![0]];
  const g = new THREE.PlaneGeometry(1, 1, nu, nv);
  const p = g.getAttribute('position');
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const a = (p.getX(i) + 0.5) * Math.PI * 2;
    const h = low + (p.getY(i) + 0.5) * (top - low);
    const loose = Math.pow(1 - (h - low) / (top - low + 0.05), 1.2);
    const fold = folds.reduce((f, [k, d], j) => f + loose * d * Math.sin(a * k + h * (1.6 - j) + j * 1.3), 1);
    p.setXYZ(i, at(h, 3) + Math.cos(a) * at(h, 1) * fold, h + (h < low + 0.08 ? 0.03 * Math.sin(a * 6) : 0), at(h, 4) + Math.sin(a) * at(h, 2) * fold);
    uv.setXY(i, a, 10 + h);
  }
  g.computeVertexNormals();
  return { g, at };
}

const lock = (points: THREE.Vector3[], r: number) => taper(points, (t) => r * (1 - 0.85 * t * t), 10, 5);

/**
 * The visitor's double, as they are seen from behind: leaning forward, turned a
 * little to the right, the cloak wide on their left. Origin under their head.
 */
function cloaked() {
  const rnd = random(7);
  const { g: cloak } = garment(
    [
      [0.02, 0.275, 0.36, -0.265, 0.07], [0.5, 0.268, 0.34, -0.262, 0.07], [0.95, 0.256, 0.32, -0.255, 0.075], [1.2, 0.246, 0.29, -0.235, 0.075], [1.34, 0.232, 0.25, -0.198, 0.065],
      [1.44, 0.2, 0.2, -0.155, 0.05], [1.5, 0.145, 0.15, -0.09, 0.025], [1.56, 0.078, 0.09, -0.004, 0]
    ],
    [[7, 0.04], [13, 0.025], [4, 0.03]]
  );
  // Hair: a knot at the top, the rest loose, cut short over the neck
  const loose = Array.from({ length: 34 }, (_, i) => {
    const k = i / 33;
    const x = -0.086 + k * 0.145;
    const w = (rnd() - 0.5) * 0.03;
    const long = 0.35 + 0.5 * rnd();
    return lock([V(x * 0.2, 1.772, 0.02), V(x * 0.8, 1.738, 0.06), V(x * 1.02, 1.67, 0.088), V(x * 1.04 + w * 0.4, 1.6, 0.098), V(x * 1.08 + w, 1.58 - 0.09 * long, 0.11), V(x * 1.16 + w * 1.7, 1.575 - 0.17 * long, 0.12)], 0.017);
  });
  // Short ones that stick out over the ears
  const flying = Array.from({ length: 14 }, (_, i) => {
    const side = i % 3 ? -1 : 1;
    const h = 1.53 + 0.17 * rnd();
    return lock([V(side * 0.072, h + 0.03, 0.03), V(side * (0.09 + 0.01 * rnd()), h, 0.045), V(side * (0.103 + 0.02 * rnd()), h - 0.035 - 0.03 * rnd(), 0.05)], 0.007);
  });
  // What sticks out of the knot, on every side
  const knot = Array.from({ length: 11 }, (_, i) => {
    const a = (i / 11) * 6.283 + rnd() * 0.5;
    const up = 0.9 - 1.3 * rnd();
    const at = (r: number, sag = 0) => V(-0.008 + Math.cos(a) * r, 1.803 + up * r * 0.8 - sag, 0.024 + Math.sin(a) * r);
    return lock([at(0.02), at(0.05), at(0.074 + 0.02 * rnd(), 0.012)], 0.013);
  });
  const face = merged(
    egg(0.078, 0.112, 0.096, 0, 0, 0),
    egg(0.045, 0.045, 0.05, 0, -0.078, -0.046),
    taper([V(0, 0.03, -0.086), V(0, -0.005, -0.108), V(0, -0.022, -0.088)], (t) => 0.013 + 0.006 * Math.sin(t * 3.14), 8, 6)
  )
    .rotateX(0.12)
    .rotateY(-0.95)
    .translate(0.018, 1.625, -0.02);
  const body = merged(
    cloak,
    face,
    egg(0.09, 0.108, 0.104, -0.004, 1.662, 0.012),
    new THREE.CylinderGeometry(0.052, 0.07, 0.14, 12).translate(0, 1.51, 0),
    egg(0.05, 0.042, 0.048, -0.008, 1.803, 0.024),
    ...knot,
    ...loose,
    ...flying
  );
  /** An arm in its sleeve: the points it goes through, how wide it is at each. */
  const arm = (points: THREE.Vector3[], wide: number[], n = 16) =>
    taper(points, (t) => {
      const k = Math.min(wide.length - 1.001, t * (wide.length - 1));
      const i = Math.floor(k);
      return wide[i]! + (wide[i + 1]! - wide[i]!) * (k - i);
    }, n, 12);
  return {
    body,
    /** The hand at the chin, as one thinks; then along the body. */
    raised: merged(
      arm([V(-0.02, 1.4, 0.0), V(0.09, 1.405, -0.03), V(0.2, 1.36, -0.1), V(0.15, 1.42, -0.18), V(0.085, 1.475, -0.2)], [0.075, 0.075, 0.068, 0.05, 0.04]),
      egg(0.034, 0.046, 0.04, 0.078, 1.5, -0.2, 0.4),
      // What hangs from the arm
      arm([V(0.1, 1.4, -0.05), V(0.17, 1.35, -0.09), V(0.178, 1.28, -0.1)], [0.05, 0.078, 0.058], 10)
    ),
    lowered: merged(
      arm([V(0.0, 1.42, 0.0), V(0.1, 1.38, 0.0), V(0.165, 1.24, -0.01), V(0.195, 1.09, -0.05), V(0.222, 0.95, -0.11), V(0.238, 0.87, -0.15)], [0.07, 0.092, 0.08, 0.062, 0.05, 0.036]),
      egg(0.036, 0.05, 0.044, 0.244, 0.82, -0.17, 0.3),
      // The scabbard at their side
      taper([V(0.02, 0.95, 0.1), V(0.12, 0.62, 0.16), V(0.21, 0.3, 0.24)], (t) => 0.022 - 0.006 * t, 10, 6)
    )
  };
}

/** The child who goes with them: a coat down to the calves, boots, their hair tied high. */
function child() {
  const rnd = random(5);
  const { g } = garment([[0.3, 0.19, 0.17, -0.01, 0.02], [0.5, 0.185, 0.16], [0.75, 0.172, 0.14], [0.98, 0.178, 0.125], [1.08, 0.172, 0.115], [1.15, 0.13, 0.095], [1.2, 0.07, 0.07], [1.25, 0.045, 0.05]], [[5, 0.08], [9, 0.035]], 44, 20);
  const arm = (d: number) => merged(taper([V(d * 0.13, 1.12, 0), V(d * 0.19, 0.98, 0.01), V(d * 0.205, 0.74, -0.02)], (t) => 0.052 + 0.022 * t, 9, 8), egg(0.024, 0.045, 0.03, d * 0.205, 0.69, -0.03));
  const strand = (x: number, y: number, z: number, to: THREE.Vector3) => lock([V(x, y, z), V(x, y, z).lerp(to, 0.5).add(V(0, 0.012, 0)), to], 0.01);
  return merged(
    g,
    arm(1),
    arm(-1),
    egg(0.083, 0.1, 0.094, 0, 1.345, 0),
    egg(0.046, 0.05, 0.046, 0.004, 1.45, 0.035),
    new THREE.CylinderGeometry(0.03, 0.036, 0.1, 10).translate(0, 1.24, 0),
    ...Array.from({ length: 9 }, (_, i) => {
      const a = i * 0.7;
      return strand(Math.sin(a) * 0.07, 1.33 + 0.05 * rnd(), Math.cos(a) * 0.075, V(Math.sin(a) * (0.1 + 0.02 * rnd()), 1.27 - 0.05 * rnd(), Math.cos(a) * 0.1));
    }),
    ...[0, 1, 2].map((i) => strand(0.01, 1.47, 0.04, V(-0.05 + i * 0.055, 1.5 - 0.01 * i, 0.06))),
    ...[-1, 1].flatMap((d) => [taper([V(d * 0.075, 0.36, 0), V(d * 0.075, 0.08, 0.01)], () => 0.05, 6, 9), egg(0.045, 0.045, 0.095, d * 0.075, 0.045, -0.035)])
  );
}

/** On their knees, back straight, a gauze hat. */
function kneeling() {
  return merged(
    lathe([[0.44, 0.0], [0.45, 0.1], [0.38, 0.24], [0.28, 0.4], [0.24, 0.6], [0.27, 0.78], [0.24, 0.9], [0.1, 0.98], [0.05, 1.0]], 20).scale(1, 1, 1.15),
    egg(0.085, 0.105, 0.095, 0, 1.09, 0),
    new THREE.CylinderGeometry(0.09, 0.1, 0.13, 14).translate(0, 1.2, 0),
    new THREE.CylinderGeometry(0.085, 0.085, 0.09, 14).translate(0, 1.27, 0.03),
    taper([V(0.2, 0.84, 0), V(0.27, 0.6, -0.08), V(0.08, 0.5, -0.22)], () => 0.085, 8, 8),
    taper([V(-0.2, 0.84, 0), V(-0.27, 0.6, -0.08), V(-0.08, 0.5, -0.22)], () => 0.085, 8, 8)
  );
}

/** Against the light: black, but for what the haze puts before it, and for the lightning. */
function shape(uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms,
    transparent: true,
    vertexShader: `varying vec3 vN, vV, vP; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalMatrix * normal; vec4 mv = viewMatrix * w; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN, vV, vP; varying vec2 vUv; uniform float uGlow, uLines, uSplit, uHere, uTime, uStruck; ${HAZE} ${fx.NOISE}
      void main(){
        vec3 n = normalize(vN); if (n.z < 0.0) n = -n;
        float facing = abs(dot(n, normalize(vV)));
        vec3 c = vec3(0.0006, 0.0009, 0.0026) + vec3(0.004, 0.009, 0.034) * pow(1.0 - facing, 4.0) * smoothstep(-0.2, 0.8, n.y);
        float k = uStruck * max(uGlow, uLines);
        if (k > 0.0) {
          // Its edges, and a few long lines along the cloak: its two hems, a strap, a belt
          float veins = 0.0, edge = facing;
          if (vUv.y > 5.0) {
            float h = vUv.y - 10.0, a = vUv.x, waves = 0.07 * sin(h * 4.0) + 0.03 * sin(h * 11.0 + a * 3.0);
            // Seen without its folds, it only shines all around
            edge = abs(dot(normalize(vec3(cos(a) / 0.3, 0.0, sin(a) / 0.34)), normalize(cameraPosition - vP)));
            vec4 far = abs(vec4(a - 2.62 - waves, a - 2.25 + waves * 1.4 - 0.1 * h, (a - 0.62 + waves) * 0.8, h - 0.97 - 0.07 * a + 6.0 * step(0.95, a)));
            vec4 at = smoothstep(vec4(0.07, 0.035, 0.024, 0.010), vec4(0.0), far) * vec4(1.2, 0.8, 0.5, 0.5);
            veins = max(max(at.x, at.y), max(at.z, at.w)) * smoothstep(1.46, 1.3, h) * (0.35 + 0.9 * noise(vec2(a * 7.0, h * 3.0 - uTime * 3.0)));
          } else veins = 0.5 * smoothstep(0.66, 0.74, noise(vec2(vP.x * 22.0 + vP.y * 14.0, vP.y * 95.0 - vP.x * 40.0))) * step(vP.y, ${(P + 1.36).toFixed(2)});
          float run = 0.5 + 0.8 * noise(vec2(vP.y * 7.0 - uTime * 5.0, vP.x * 9.0));
          float thin = pow(1.0 - facing, 5.0) * 1.3 + (0.4 + 1.5 * noise(vec2(vP.y * 5.0, uTime * 4.0))) * pow(1.0 - edge, 8.0) + 0.9 * veins, halo = pow(1.0 - edge, 3.0);
          // The light goes through them
          float through = fbm(vP.xy * vec2(3.4, 2.2) + vec2(0.0, -uTime * 0.8));
          c += mix(vec3(0.003, 0.034, 0.090), vec3(0.050, 0.230, 0.520), smoothstep(0.38, 0.85, through + 0.25 * smoothstep(-0.25, 0.15, vP.x))) * (vUv.y > 5.0 ? 1.0 : 0.6) * uGlow;
          c += (mix(vec3(0.9, 1.2, 1.9), vec3(1.3, 1.4, 2.1), uSplit) * thin + vec3(0.10, 0.12, 0.42) * halo * (0.4 + uSplit)) * run * uLines;
        }
        gl_FragColor = vec4(haze(c, vP), uHere);
      }`
  });
}

/** The light that bursts from the cloak: a cold mist, low, and a few rays in it. */
function aura(uniforms: Record<string, THREE.IUniform>, flat: boolean) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    ...fx.ADDED,
    uniforms,
    vertexShader: `varying vec2 vQ; void main(){ vQ = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vQ; uniform float uGlow, uTime; ${fx.NOISE}
      void main(){
        float r = length(vQ), a = atan(vQ.y, vQ.x);
          // Rays, and wisps that stream away from them, low
          float rays = smoothstep(0.42, 1.0, noise(vec2(a * 4.0 + 20.0, r * 1.5 - uTime * 6.0)) * 0.6 + noise(vec2(a * 11.0 + 40.0, r * 2.5 - uTime * 9.0)) * 0.4);
          float wisp = 1.0 - abs(2.0 * fbm(vec2(a * 2.6 + 9.0, r * 5.0 - uTime * 2.2)) - 1.0);
          wisp = pow(wisp, 9.0) * smoothstep(0.03, 0.12, r) * exp(-r * 4.2);
          float mist = exp(-r * r * 34.0) * 1.35 + exp(-r * 5.0) * 0.34;
          mist *= 0.35 + 1.3 * fbm(vQ * 5.0 + vec2(uTime * 0.6, -uTime * 0.4));
          float i = (mist + (rays * 0.3 + wisp * 1.3) * exp(-r * 3.4)) * smoothstep(1.0, 0.5, r) * uGlow;
        gl_FragColor = vec4(mix(vec3(0.01, 0.20, 0.62), vec3(0.10, 0.66, 1.25), clamp(i * 1.1, 0.0, 1.0)) * i * ${flat ? '0.4' : '1.5'}, 1.0);
      }`
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  m.renderOrder = flat ? 3 : 4;
  m.layers.set(1);
  return m;
}

/** Bolts, a few at a time: each is a ribbon broken again and again, always turned to the camera. */
function bolts(uniforms: Record<string, THREE.IUniform>) {
  const rnd = random(41);
  // Which moment it belongs to, then where it goes from and to
  const LIST: [number, ...[number, number, number][]][] = [
    [1, [-3.1, 11.5, -34], [-4.3, 10.2, -34], [-5.5, 8.3, -34]],
    [1, [2.9, 2.2, -25], [4.8, 2.7, -25], [6.6, 3.4, -25]],
    [1, [4.9, 12.3, -36], [7.2, 11.6, -36], [9.1, 12.6, -36]],
    [2, [-4.2, 10.8, -33], [-3.4, 8.8, -33], [-1.4, 6.2, -33]],
    [2, [-5.2, 3.4, -25], [-5.9, 2.6, -25]],
    [3, [-5.0, 9.7, -33], [-3.1, 7.6, -33], [-0.4, 4.7, -33]],
    [3, [-5.6, 2.8, -25], [-5.4, 2.4, -25], [-5.8, 2.1, -25], [-5.3, 1.9, -25]],
    [4, [-0.6, 10.6, -33], [-2.4, 8.8, -33], [-3.6, 6.8, -33]],
    [4, [-6.4, 3.0, -25], [-4.4, 2.2, -25]],
    [5, [0.5, 8.9, -31], [-2.1, 6.5, -31], [-3.8, 5.0, -31], [-5.7, 4.1, -31], [-6.6, 3.2, -31]],
    [5, [-6.6, 10.9, -33], [-5.9, 10.2, -33], [-5.1, 9.4, -33]],
    [6, [-2.2, 7.0, -33], [-1.2, 5.5, -33], [-0.1, 4.0, -33]],
    [6, [-4.1, 2.6, -24], [-4.0, 2.1, -24], [-3.5, 1.7, -24], [-2.8, 1.4, -24]]
  ];
  const pos: number[] = [];
  const next: number[] = [];
  const side: number[] = [];
  const idx: number[] = [];
  const ribbon = (points: THREE.Vector3[], when: number, wide: number) => {
    const base = pos.length / 3;
    points.forEach((p, i) => {
      const q = points[i + 1] ?? p.clone().multiplyScalar(2).sub(points[i - 1]!);
      const w = wide * (0.35 + 0.65 * Math.sin((i / (points.length - 1)) * Math.PI));
      for (const s of [-1, 1]) {
        pos.push(p.x, p.y, p.z);
        next.push(q.x, q.y, q.z);
        side.push(s, w, when);
      }
      if (i) idx.push(base + i * 2 - 2, base + i * 2 - 1, base + i * 2, base + i * 2 - 1, base + i * 2 + 1, base + i * 2);
    });
  };
  const broken = (points: THREE.Vector3[], jag: number, depth: number): THREE.Vector3[] =>
    depth ? broken(points.flatMap((p, i) => (i ? [points[i - 1]!.clone().lerp(p, 0.4 + 0.2 * rnd()).add(V((rnd() - 0.5) * jag, (rnd() - 0.5) * jag, 0)), p] : [p])), jag * 0.55, depth - 1) : points;
  for (const [when, ...way] of LIST) {
    const curve = new THREE.CatmullRomCurve3(way.map((p) => V(...p)));
    const main = broken(curve.getPoints(Math.max(3, Math.round(curve.getLength() / 0.8))), 0.24, 1);
    ribbon(main, when, 0.7);
    // Threads that leave it and come back
    for (const d of [-1, 1]) ribbon(main.map((p, i) => p.clone().add(V(0.1 * d * Math.sin(i * 0.5 + d), 0.2 * d * Math.sin((i / (main.length - 1)) * Math.PI * 2), 0))), when, 0.3);
    for (let k = 0; k < 1; k++) {
      const from = main[Math.floor(main.length * (0.2 + 0.6 * rnd()))]!;
      ribbon(broken([from.clone(), from.clone().add(V((rnd() - 0.5) * 2.4, (rnd() - 0.6) * 1.8, 0))], 0.4, 2), when, 0.26);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('next', new THREE.Float32BufferAttribute(next, 3));
  g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 3));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    ...fx.ADDED,
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec3 next, aSide; uniform float uBolt; varying float vS;
      void main(){
        vec4 a = viewMatrix * vec4(position, 1.0), b = viewMatrix * vec4(next, 1.0);
        vec2 d = normalize(b.xy / -b.z - a.xy / -a.z + 1e-6);
        a.xy += vec2(-d.y, d.x) * aSide.x * aSide.y;
        vS = aSide.x;
        gl_Position = abs(aSide.z - uBolt) < 0.5 ? projectionMatrix * a : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vS;
      void main(){
        float x = abs(vS);
        gl_FragColor = vec4(vec3(0.30, 0.66, 1.4) * exp(-x * x * 150.0) * 0.42 + vec3(0.03, 0.13, 0.38) * pow(1.0 - x, 2.5) * 0.7, 1.0);
      }`
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 13;
  m.layers.set(1);
  return m;
}

export function buildDouble() {
  const group = new THREE.Group();
  const own = { uTime: fx.time, uGlow: { value: 0 }, uLines: { value: 0 }, uSplit: { value: 0 }, uHere: { value: 1 }, uBolt: { value: -1 } };
  const struck = shape({ ...own, uStruck: { value: 1 } });
  const spared = shape({ ...own, uStruck: { value: 0 } });
  const { body, raised, lowered } = cloaked();
  const visitor = new THREE.Group();
  const arms = [raised, lowered].map((g) => new THREE.Mesh(g, struck));
  visitor.add(new THREE.Mesh(body, struck), ...arms);
  const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6).translate(0.07, 1.435, 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.28, 2.4), fog: false }));
  arms[0]!.add(jewel);
  const page = new THREE.Mesh(child(), spared);
  const servant = new THREE.Mesh(kneeling(), spared);
  servant.position.set(ALONE.x, P + 0.03, ALONE.z);
  servant.scale.setScalar(1.06);
  const [rays, pool] = [aura(own, false), aura(own, true)];
  rays.scale.set(9, 7.5, 1);
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(13, 13, 1);
  const storm = bolts(own);
  group.add(visitor, page, servant, rays, pool, storm);

  return {
    group,
    /** @param here 0..1: they leave as the visitor walks on @param show draw everything, to have it ready */
    update(night: Night, t: number, here: number, show = false) {
      group.visible = show || here > 0.002;
      own.uHere.value = here;
      own.uGlow.value = night.glow * here;
      own.uLines.value = night.lines;
      own.uSplit.value = night.split;
      own.uBolt.value = show ? 1 : night.bolt;
      // They walk without hurry: the cloak rocks a little
      const pace = night.walked * 4.4;
      const goes = Math.min(1, night.walked * 2) * Math.min(1, Math.max(0, (3.55 - night.walked) * 2));
      const z = DOUBLE.z - night.walked;
      visitor.position.set(DOUBLE.x + 0.018 * Math.sin(pace) * goes, P + 0.02 + 0.022 * Math.abs(Math.sin(pace)) * goes, z);
      visitor.rotation.set(0, 0, 0.018 * Math.sin(pace) * goes);
      visitor.scale.set(0.93, 1 + 0.004 * Math.sin(t * 1.6), 1);
      arms[0]!.visible = show || night.rests < 0.5;
      arms[1]!.visible = show || night.rests >= 0.5;
      // Walking, it hangs closer to them
      arms[1]!.scale.x = 1 - 0.36 * Math.min(1, night.walked * 2.5);
      const small = (night.walked + night.leads) * 6.2;
      page.position.set(DOUBLE.x + 0.02 + night.strays + 0.012 * Math.sin(small), P + 0.02 + 0.018 * Math.abs(Math.sin(small)), z - night.leads);
      page.scale.x = 0.94;
      page.rotation.z = 0.03 * Math.sin(pace * 1.4) * goes;
      rays.position.set(visitor.position.x - 0.25, P + 0.7, z - 0.7);
      pool.position.set(visitor.position.x, P + NIGHT.curb + 0.08, z);
      rays.visible = pool.visible = show || night.glow > 0;
      storm.visible = show || night.bolt >= 0;
    }
  };
}
