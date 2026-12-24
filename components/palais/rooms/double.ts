import * as THREE from 'three';
import { DOUBLE, NIGHT, STORM, type Night } from '@/lib/palais/night';
import { TERRACE as P } from '@/lib/palais/rooms';
import { random } from '../build';
import type { DragonArt } from '../dragon';
import * as fx from '../effects';
import { createCompanions, type Companions } from './companions';
import { createVisitor, type Visitor } from './visitor';

/**
 * Those who have come before the giant: someone in a heavy cloak, seen from
 * behind, a child ahead of them, and an old servant alone at the foot of the
 * stairs. Shapes cut out of the light; until lightning runs along the cloak.
 */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** The light that bursts from the cloak: a cold mist, low, and a few rays in it. */
function aura(uniforms: Record<string, THREE.IUniform>, flat: boolean) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    ...fx.ADDED,
    uniforms,
    vertexShader: `varying vec2 vQ; varying float vH; void main(){ vQ = uv * 2.0 - 1.0; vec4 w = modelMatrix * vec4(position, 1.0); vH = w.y - ${P.toFixed(2)}; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec2 vQ; varying float vH; uniform float uGlow, uTime, uSmoke; ${fx.NOISE}
      void main(){
        float r = length(vQ), a = atan(vQ.y, vQ.x + 1e-5);
          // It comes out of their back: a mist that swells, pale where it leaves them, and streams away in wisps
          vec2 m = vQ + vec2(0.05, 0.02);
          float mist = exp(-dot(m, m) * 30.0) * 0.40 + exp(-length(m) * 3.9) * (0.36 + 0.42 * uSmoke);
          mist *= 0.35 + 1.3 * fbm(vQ * 4.6 + vec2(uTime * 0.6, -uTime * 0.4));
          // Narrow rays, more of them low on the left
          float rays = smoothstep(0.52, 0.94, noise(vec2(a * 7.0 + 20.0, r * 1.2 - uTime * 5.0))) * (0.12 + 0.88 * smoothstep(0.1, 0.95, dot(vQ, vec2(-0.85, -0.53)) / max(r, 1e-3)));
          float wisp = 1.0 - abs(2.0 * fbm(vec2(a * 2.6 + 9.0, r * 5.0 - uTime * 2.2)) - 1.0);
          wisp = pow(max(0.0, wisp), 9.0) * smoothstep(0.03, 0.12, r) * exp(-r * 4.2);
          // Above them, pale flames that rise and open out a little, torn as mist is
          float fan = (vQ.x + 0.07) / (0.55 + max(vQ.y, 0.0));
          float beams = ${flat ? '0.0' : 'smoothstep(0.30, 1.0, noise(vec2(fan * 17.0 + 5.0, vQ.y * 0.9 - uTime * 1.4))) * (0.25 + 1.3 * fbm(vec2(vQ.x * 5.0, vQ.y * 2.4 - uTime * 1.1))) * exp(-fan * fan * 14.0) * smoothstep(0.02, 0.22, vQ.y) * (1.0 - smoothstep(0.30, 0.90, vQ.y))'};
          float i = (mist + (rays * mix(0.24, 0.08, uSmoke) + wisp * 1.3) * exp(-r * 3.0)) * (1.0 - smoothstep(0.5, 1.0, r)) * uGlow;
          ${flat ? '' : `// At the end it goes up like smoke, well above their head, and one long beam leaves toward the right
          float rise = vQ.x + 0.09 - 0.10 * (fbm(vec2(vQ.y * 2.2 - uTime * 0.9, 3.0)) - 0.5), smoke = exp(-rise * rise * 20.0) * smoothstep(0.32, 0.78, fbm(vec2(vQ.x * 6.0, vQ.y * 1.7 - uTime * 1.3))) * smoothstep(-0.10, 0.20, vQ.y) * (1.0 - smoothstep(0.35, 0.92, vQ.y));
          vec2 b = vec2(0.77, 0.64); float along = dot(vQ, b), over = dot(vQ, vec2(-b.y, b.x)) / (0.012 + 0.035 * max(along, 0.0));
          i += (smoke * 0.85 + beams * 0.42 + exp(-over * over) * smoothstep(0.05, 0.22, along) * (1.0 - smoothstep(0.30, 0.80, along)) * 0.24) * uSmoke;`}
          // Nothing shows where it meets the ground
          ${flat ? '' : 'i *= smoothstep(0.05, 1.20, vH);'}
        gl_FragColor = vec4(mix(mix(vec3(0.010, 0.19, 0.52), vec3(0.008, 0.17, 0.60), smoothstep(-0.25, 0.30, vQ.x)), vec3(0.080, 0.54, 1.02), clamp(i * 1.1, 0.0, 1.0)) * i * ${flat ? '0.16' : '1.10'}, 1.0);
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
    [2, [-0.1, 8.9, -31], [-2.7, 6.5, -31], [-4.4, 5.0, -31], [-6.3, 4.1, -31], [-7.2, 3.2, -31]],
    [2, [-3.8, 5.3, -31], [-4.2, 3.9, -31], [-4.5, 2.5, -31]],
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
    let far = 0;
    points.forEach((p, i) => {
      const q = points[i + 1] ?? p.clone().multiplyScalar(2).sub(points[i - 1]!);
      const w = wide * (0.35 + 0.65 * Math.sin((i / (points.length - 1)) * Math.PI));
      if (i) far += p.distanceTo(points[i - 1]!);
      for (const s of [-1, 1]) {
        pos.push(p.x, p.y, p.z);
        next.push(q.x, q.y, q.z);
        side.push(s, w, when, wide > 1 ? far + 1 : 0);
      }
      if (i) idx.push(base + i * 2 - 2, base + i * 2 - 1, base + i * 2, base + i * 2 - 1, base + i * 2 + 1, base + i * 2);
    });
  };
  const broken = (points: THREE.Vector3[], jag: number, depth: number): THREE.Vector3[] =>
    depth ? broken(points.flatMap((p, i) => (i ? [points[i - 1]!.clone().lerp(p, 0.4 + 0.2 * rnd()).add(V((rnd() - 0.5) * jag, (rnd() - 0.5) * jag, 0)), p] : [p])), jag * 0.55, depth - 1) : points;
  for (const [when, ...way] of LIST) {
    const curve = new THREE.CatmullRomCurve3(way.map((p) => V(...p)));
    const main = broken(curve.getPoints(Math.max(3, Math.round(curve.getLength() / 0.6))), 0.11, 1);
    ribbon(main, when, 0.55);
    // The air it tears: a mist around it, and a twig that leaves it
    ribbon(curve.getPoints(24), when, 2.4);
    const from = main[Math.floor(main.length * (0.2 + 0.6 * rnd()))]!;
    ribbon(broken([from.clone(), from.clone().add(V((rnd() - 0.5) * 2.4, (rnd() - 0.6) * 1.8, 0))], 0.3, 2), when, 0.26);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('next', new THREE.Float32BufferAttribute(next, 3));
  g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 4));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    ...fx.ADDED,
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec3 next; attribute vec4 aSide; uniform float uBolt; varying float vS, vFar;
      void main(){
        vec4 a = viewMatrix * vec4(position, 1.0), b = viewMatrix * vec4(next, 1.0);
        vec2 d = normalize(b.xy / -b.z - a.xy / -a.z + 1e-6);
        a.xy += vec2(-d.y, d.x) * aSide.x * aSide.y;
        vS = aSide.x; vFar = aSide.w;
        gl_Position = abs(aSide.z - uBolt) < 0.5 ? projectionMatrix * a : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vS, vFar; uniform float uTime, uBolt; ${fx.NOISE}
      void main(){
        float x = min(1.0, abs(vS));
        if (vFar > 0.5) {
          // Torn along its way, and wider as it comes down
          float torn = fbm(vec2(vFar * 0.75 + uBolt * 5.0, vS * 1.5 - vFar * 0.3)), mist = smoothstep(0.34, 0.80, torn + 0.22 * (1.0 - x)) * (1.0 - x) * (1.0 - x);
          gl_FragColor = vec4(vec3(0.045, 0.165, 0.42) * mist * (0.7 + 0.05 * vFar), 1.0);
          return;
        }
        gl_FragColor = vec4(vec3(0.30, 0.66, 1.4) * exp(-x * x * 150.0) * 0.42 + vec3(0.03, 0.13, 0.38) * pow(1.0 - x, 2.5) * 0.7, 1.0);
      }`
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 13;
  m.layers.set(1);
  return m;
}

/** Pieces of light torn off around their head, mostly on their right, gone in a third of a second. */
function torn(uSince: THREE.IUniform<number>) {
  const rnd = random(97);
  const [pos, way, own, idx]: [number[], number[], number[], number[]] = [[], [], [], []];
  for (let i = 0; i < 14; i++) {
    const a = -0.5 + 2.9 * Math.pow(rnd(), 1.3);
    const r = 0.15 + 0.2 * rnd();
    const [x, y] = [Math.cos(a), Math.sin(a)];
    const [born, size, thin] = [0.62 + 0.13 * rnd() + (i % 3) * 0.05, 0.009 + 0.008 * rnd(), 0.45 + 0.55 * rnd()];
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      pos.push(0.08 + x * r, 1.6 + y * r, -0.1 + 0.16 * (rnd() - 0.5));
      way.push(x * 0.25, y * 0.25 + 0.1, 0);
      own.push(u, v, born, size * thin);
    }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aWay', new THREE.Float32BufferAttribute(way, 3));
  g.setAttribute('aOwn', new THREE.Float32BufferAttribute(own, 4));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    ...fx.ADDED,
    uniforms: { uSince },
    vertexShader: /* glsl */ `
      attribute vec3 aWay; attribute vec4 aOwn; uniform float uSince; varying vec2 vQ; varying float vK;
      void main(){
        float k = (uSince - aOwn.z) / 0.35; vQ = aOwn.xy; vK = k > 0.0 && k < 1.0 ? sqrt(sin(3.1416 * k)) : 0.0;
        vec4 p = modelViewMatrix * vec4(position + aWay * 0.35 * clamp(k, 0.0, 1.0), 1.0);
        p.xy += mat2(0.8, 0.6, -0.6, 0.8) * (aOwn.xy * vec2(aOwn.w, 0.013)) * vK;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `varying vec2 vQ; varying float vK; void main(){ gl_FragColor = vec4(vec3(0.75, 1.25, 2.4) * exp(-3.5 * dot(vQ, vQ)) * vK, 1.0); }`
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 13;
  m.layers.set(1);
  return m;
}

/** Their feet are a little to the left of where the camera believes they are. */
const ASIDE = -0.107;

/** @param still nothing moves by itself */
export function buildDouble(likeness: Visitor, others: Companions, high: boolean, art: DragonArt, still: boolean, glow: THREE.Texture) {
  const group = new THREE.Group();
  const own = { uTime: fx.time, uGlow: { value: 0 }, uLines: { value: 0 }, uSplit: { value: 0 }, uHere: { value: 1 }, uBolt: { value: -1 } };
  const visitor = createVisitor(likeness, high, art, own);
  const air = { ...own, uSmoke: { value: 0 } };
  const companions = createCompanions(others, high, own.uHere, glow);
  const [rays, pool] = [aura(air, false), aura(air, true)];
  rays.scale.set(9, 7.5, 1);
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(13, 13, 1);
  const storm = bolts(own);
  const pieces = torn(visitor.moves.uSince);
  visitor.group.add(pieces);
  group.add(visitor.group, companions.group, rays, pool, storm);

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
      const z = DOUBLE.z - night.walked;
      const g = visitor.update(night.at, still ? null : t, 1 - THREE.MathUtils.smoothstep(night.at, 0, 1.2), night, show);
      visitor.group.position.set(DOUBLE.x + ASIDE + g.shifts, P + 0.02 + g.rises, z);
      visitor.group.rotation.z = g.rolls;
      companions.update(night, still ? null : t, visitor.group.position);
      rays.position.set(visitor.group.position.x - 0.10, P + 1.02, z - 0.7);
      pool.position.set(visitor.group.position.x, P + NIGHT.curb + 0.08, z);
      // (it outlives the light of the cloak a little)
      const s = night.at - STORM.from;
      air.uSmoke.value = here * THREE.MathUtils.smoothstep(s, 0.72, 0.95) * (1 - THREE.MathUtils.smoothstep(s, 1.12, 1.42));
      rays.visible = pool.visible = show || night.glow > 0 || air.uSmoke.value > 0;
      storm.visible = show || night.bolt >= 0;
      pieces.visible = show || Math.abs(visitor.moves.uSince.value - 0.85) < 0.3;
    }
  };
}
