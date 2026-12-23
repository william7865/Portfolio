import * as THREE from 'three';
import type { Gait, Hangs } from '@/lib/palais/gait';
import { gaitAt, swing } from '@/lib/palais/gait';
import { STORM as STRIKES, type Night } from '@/lib/palais/night';
import { fetchTied } from '@/lib/palais/unpack';
import type { DragonArt } from '../dragon';
import * as fx from '../effects';
import { SORTED, tresses } from '../strands';
import { HAZE, LEAVES } from './air';
import { BACKLIT, COVERS, pixelAt, THREAD, WET } from './backlit';
import { clouded, roundel } from './embroidery';
import { MATTER, SPARK, STORM as STRUCK, TABLES, WORN, type Kind } from './wear';

/**
 * Whoever has come before the giant, seen from behind: a real body, clothes that
 * were cut and dropped on it in Blender (tools/palais/visitor), hair lock by
 * lock. What they are made of is in wear.ts; here is how they move, and in what
 * order they are drawn when lightning turns them to glass.
 *
 * Metres, their feet at the origin; they face -z, their right is +x.
 */

type P3 = [number, number, number];
type Meta = {
  unit: number;
  head: P3;
  neck: P3;
  waist: P3;
  /** Where the cords hang from, then the scabbard. */
  hung: [P3, P3];
  /** Where their hair is held. */
  ring: P3;
  /** Shoulder, elbow and wrist of the right arm. */
  arms: Record<'raised' | 'lowered', [P3, P3, P3]>;
  kinds: Kind[];
};

export type Visitor = Awaited<ReturnType<typeof loadVisitor>>;
export const loadVisitor = (base: string, high: boolean) => fetchTied<Meta>(`${base}visitor${high ? '' : '-low'}.bin`);

const v3 = (p: readonly number[]) => `vec3(${p.map((x) => x.toFixed(4)).join(', ')})`;

/**
 * Everything they do, in the order it adds up: the arm, the head, what hangs,
 * the breath, then the whole trunk above the knees. One field for all layers:
 * cloak, coat and hair never cross.
 */
const MOVES = (meta: Meta) => /* glsl */ `
  uniform vec4 uTrunk; uniform vec2 uSwing[8], uCord[4]; uniform vec4 uWave; uniform float uBreath; uniform mat3 uHead;
  const vec3 NECK = ${v3(meta.neck)}, KNOT = ${v3(meta.hung[0])}, HANG = ${v3(meta.hung[1])};
  float bell(float x){ return exp(-x * x); }
  void turned(inout vec3 p, inout vec3 n, mat3 m, vec3 at, float k){ p = mix(p, at + m * (p - at), k); n = normalize(mix(n, m * n, k)); }
  void hangs(inout vec3 p, inout vec3 n, float free){
    float l = max(0.0, 1.47 - p.y), at = min(6.99, 0.28 * l / 0.06); int i = int(at);
    vec2 a = mix(uSwing[i], uSwing[i + 1], fract(at)); a.y = a.y > 0.0 ? a.y : 0.25 * a.y;
    float r = max(0.12, length(p.xz - NECK.xz)), t = atan(p.x - NECK.x, p.z - NECK.z);
    vec3 o = vec3(sin(t), 0.0, cos(t)), q = vec3(cos(t), 0.0, -sin(t));
    // A slow wave runs through the folds
    float w = free * (0.0015 + 0.0055 * l) * uWave.y, s1 = 11.0 * t - 2.1 * uWave.x + 5.0 * l, s2 = 17.0 * t + 1.3 * uWave.x - 3.0 * l + 1.0;
    float up = w * (sin(s1) + 0.5 * sin(s2)), ua = w * (11.0 * cos(s1) + 8.5 * cos(s2)), uy = w * (-5.0 * cos(s1) + 1.5 * cos(s2)), on = dot(o, n);
    n = normalize(n - q * (ua / r) * on - vec3(0.0, uy * on, 0.0) + vec3(0.0, free * (a.x * n.x + a.y * n.z), 0.0));
    // The heels push it, one after the other
    float back = 1.0 - smoothstep(0.45, 0.95, p.y);
    float heel = 0.035 * uWave.w * back * free * (bell((t - 0.35) / 0.3) * max(0.0, uWave.z) + bell((t + 0.35) / 0.3) * max(0.0, -uWave.z));
    p += o * up + vec3(l * free * a.x, -0.5 * l * free * dot(a, a), l * free * a.y + heel);
  }
  /** Cords, each a little later as one goes down; or, for a scabbard, all at once. */
  void dangles(inout vec3 p, inout vec3 n, vec2 which){
    if (which.y > 0.5) { float l = max(0.0, HANG.y - p.y); vec2 a = which.x * vec2(0.5, 0.35) * uSwing[2]; p += vec3(l * a.x, -0.5 * l * dot(a, a), l * max(a.y, -0.02)); return; }
    float l = max(0.0, KNOT.y - p.y), k = min(2.99, l * 14.0); int i = int(k); vec2 a = mix(uCord[i], uCord[i + 1], fract(k)) * (1.0 + 0.17 * k); a.y = a.y > 0.0 ? a.y : 0.25 * a.y;
    p += vec3(max(-0.01, l * a.x), -0.5 * l * dot(a, a), l * a.y); n = normalize(n + vec3(0.0, a.x * n.x + a.y * n.z, 0.0));
  }
  void trunk(inout vec3 p, inout vec3 n){
    float y = p.y, c, s, a;
    p.y += 0.005 * uBreath * smoothstep(1.07, 1.37, y) * (1.0 - smoothstep(1.47, 1.59, y)); p.z += 0.006 * uBreath * bell((y - 1.25) / 0.14) * max(0.0, n.z);
    a = uTrunk.w * mix(1.0, -0.8, smoothstep(0.92, 1.32, y)) * (1.0 - smoothstep(1.43, 1.55, y)); c = cos(a); s = sin(a);
    p.xz = vec2(c * p.x + s * p.z, c * p.z - s * p.x); n.xz = vec2(c * n.x + s * n.z, c * n.z - s * n.x);
    a = uTrunk.y * smoothstep(0.77, 1.32, y); c = cos(a); s = sin(a); p.y -= 0.92;
    p.yz = vec2(c * p.y + s * p.z, c * p.z - s * p.y); n.yz = vec2(c * n.y + s * n.z, c * n.z - s * n.y);
    a = uTrunk.z * smoothstep(0.67, 1.32, y); c = cos(a); s = sin(a);
    p.xy = vec2(c * p.x - s * p.y, c * p.y + s * p.x); n.xy = vec2(c * n.x - s * n.y, c * n.y + s * n.x); p.y += 0.92;
    p.y -= uTrunk.x * smoothstep(0.0, 0.90, y);
  }`;

/** `uPart`: 1 the body and the cloak, 2 an arm, 3 what hangs at their hip. */
const VERTEX = (meta: Meta) => /* glsl */ `
  attribute vec4 aLit, aMove, aCloth; uniform float uPart; uniform mat3 uUpper, uFore; uniform vec3 uShoulder, uElbow;
  varying vec3 vN, vP, vOwn; varying vec4 vLit, vCloth; varying float vKind, vCrest; ${WORN} ${MOVES(meta)}
  invariant gl_Position;
  void main(){
    vec3 p = position, n = normal; vKind = floor(aMove.w * 255.0 + 0.5); worn(vKind);
    vLit = aLit; vCloth = aCloth * 0.001; vCrest = aMove.z * 2.0 - 1.0; vOwn = position;
    if (uPart > 2.5) dangles(p, n, aMove.xy);
    else if (uPart > 1.5) {
      // From the shoulder, then from the elbow
      vec3 a = uShoulder + uUpper * (p - uShoulder), b = uShoulder + uUpper * (uElbow - uShoulder) + uFore * (p - uElbow);
      p = mix(p, mix(a, b, aMove.y), aMove.x);
      n = normalize(mix(n, mix(uUpper * n, uFore * n, aMove.y), aMove.x));
    } else {
      if (aMove.y > 0.0) turned(p, n, uHead, NECK, aMove.y);
      if (aMove.x > 0.0) hangs(p, n, aMove.x);
    }
    trunk(p, n);
    vN = mat3(modelMatrix) * n;
    vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

/** Their hair, lock by lock: late, heavy, and only ever away from what it lies on. `hides`: only the place it takes, for the lines of the lightning behind it. */
function manes(meta: Meta, uniforms: Record<string, THREE.IUniform>, hides = false) {
  return new THREE.ShaderMaterial({
    defines: hides ? { HIDES: 1 } : {},
    side: THREE.DoubleSide,
    transparent: true,
    // (from what is under to what is on top, in the order of the file)
    depthWrite: hides,
    colorWrite: !hides,
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec3 aWay, aLook; attribute vec4 aOwn, aLit, aHold; uniform vec2 uMane[4], uBrush[4];
      varying vec3 vP, vT, vN, vOwn; varying vec4 vLit, vStrand; flat varying vec3 vHold; ${SORTED} ${MOVES(meta)} ${THREAD}
      void main(){
        vec3 p = position, t = aWay, o = normalize(aLook); vLit = aLit; vOwn = position; vStrand = aOwn; vHold = aHold.yzw;
        // Each hangs from the ring, or from its root: the further down, the later and the wider it swings
        float l = aHold.x, w = FREE[int(aHold.w + 0.5)] * l * l * (0.75 + 0.5 * aHold.y), at = min(2.99, 5.5 * l + 0.8 * aHold.y); int i = int(at);
        if (w > 0.0) {
          vec2 a = abs(aHold.w - CREST) < 0.5 ? mix(uBrush[i], uBrush[i + 1], fract(at)) : mix(uMane[i], uMane[i + 1], fract(at));
          vec3 d = vec3(a.x, 0.0, a.y) * w; d -= o * min(0.0, dot(d, o)); d.y -= 0.5 * dot(a, a) * w; p += d; t = normalize(t + vec3(a.x, 0.0, a.y) * min(1.0, 2.0 * w / max(l, 0.01)));
        }
        // What grows on his face turns as the skin at its root does
        float k = aHold.w > BEARD - 0.5 && aHold.w < BROW + 0.5 ? smoothstep(1.44, 1.56, p.y + l) : smoothstep(1.46, 1.58, p.y); vec3 q = p;
        turned(p, t, uHead, NECK, k); trunk(p, t); turned(q, o, uHead, NECK, k); trunk(q, o);
        vP = (modelMatrix * vec4(p, 1.0)).xyz; vT = normalize(mat3(modelMatrix) * t); vN = mat3(modelMatrix) * o;
        // Silk is a band that lies flat; hair turns to whoever looks
        if (abs(aHold.w - SILK) < 0.5) { vec3 s = normalize(cross(vT, vN)) * aOwn.x; vec4 m = viewMatrix * vec4(vP, 1.0); float one = -m.z * uPixel; vRim = vec2(aOwn.x * (aOwn.y / one + 0.5), aOwn.y / one); gl_Position = projectionMatrix * viewMatrix * vec4(vP + s * (aOwn.y + 0.5 * one), 1.0); }
        else gl_Position = thread(vP, vT, aOwn.x, aOwn.y);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP, vT, vN, vOwn; varying vec4 vLit, vStrand; flat varying vec3 vHold; uniform float uKey, uHere, uEnds; ${SORTED} ${HAZE} ${LEAVES} ${COVERS} ${BACKLIT} ${WET} ${STRUCK}
      #define IS(k) (abs(vHold.z - k) < 0.5)
      // Struck: at first only its outline and its tips, on black glass; then a few broad bands fill with white light from the ring down, a bead running along each. The glass dies first: they burn alone on black hair, the knot ringed with light
      vec3 struck(vec3 n, vec3 v, float f, float own, float black){
        vec3 o = vOwn - mix(${v3(meta.neck)}, ${v3(meta.ring)}, clamp((vOwn.y - ${meta.neck[1].toFixed(4)}) / ${(meta.ring[1] - meta.neck[1]).toFixed(4)}, 0.0, 1.0)); o.y *= 0.3;
        bool knot = IS(KNOTTED) || IS(CREST); if (knot || IS(COMBED)) o = n;
        float lock = vHold.x, side = 1.0 - abs(dot(normalize(o), v)), rim = smoothstep(0.80, 0.98, side), here = smoothstep(0.0, 0.12, reached(vOwn)), white = smoothstep(0.55 * black, 0.4 + 0.6 * black, vHold.y);
        if (knot) white = max(white, smoothstep(0.55, 0.92, side) * smoothstep(-0.1, 0.6, n.y) * (IS(CREST) ? 1.0 - smoothstep(0.25, 0.55, f) : 1.0) * mix(0.5, 1.0, black));
        float on = smoothstep(0.34 + 0.18 * lock + 0.14 * f, 0.50 + 0.18 * lock + 0.14 * f, uSince) * (1.0 - smoothstep(1.38, 1.52, uSince)), bead = 0.85 + 0.35 * (1.0 - smoothstep(0.0, 0.15, abs(fract(f * 0.6 - uSince * 2.2 + lock) - 0.5)));
        vec3 edge = mix(vec3(0.55, 1.15, 3.40), vec3(1.60, 1.80, 4.00), uSplit) * uLines * 0.30 * max(max(rim, 0.8 * white * smoothstep(0.6, 1.0, own)), IS(SILK) ? 0.0 : 0.6 * smoothstep(0.75, 1.0, f) * (1.0 - uSplit));
        // (black glass, then clear, then milk)
        vec3 glass = mix(vec3(0.05, 0.19, 0.38) * mix(0.65, 1.25, smoothstep(0.5, 0.7, uSince)), vec3(0.10, 0.28, 0.47), smoothstep(0.86, 0.97, uSince));
        return (glass * uGlow * (1.0 - black) + mix(vec3(1.05, 1.95, 3.60), vec3(2.20, 2.85, 5.90), black) * white * on * bead * mix(0.12, 1.0, own * own) + edge) * here;
      }
      void main(){
        leaves(uHere); float cover = covers();
        // Ragged ends, higher or lower as the film goes on
        if (IS(MANE) || IS(SILK)) cover *= smoothstep(-0.025, 0.035, vOwn.y - uEnds - 0.10 * (vHold.x - 0.5));
        #ifdef HIDES
          if (cover < 0.12) discard; gl_FragColor = vec4(0.0); return;
        #endif
        if (cover < 0.02) discard;
        vec3 t = one_(vT), n = one_(vN), v = normalize(cameraPosition - vP), c; float f = vStrand.z, own = vStrand.w;
        if (IS(SILK)) { if (dot(n, v) < 0.0) n = -n; c = vec3(0.004, 0.006, 0.016) * falls(n, vLit, vOwn.y) + vec3(0.4, 0.5, 0.8) * 0.03 * shines(n, v, vLit, 12.0); }
        // (seen from near, a strand is round)
        else { n = one_(n + cross(t, n) * vRim.x / max(vRim.y, 1.0) * 0.7 * smoothstep(1.0, 3.0, vRim.y)); c = wet(t, n, v, vLit, own, vHold.x) * SHINE[int(vHold.z + 0.5)] * (IS(MANE) ? (1.0 - 0.6 * vHold.y) * (1.0 - 0.8 * smoothstep(0.55, 0.90, f)) : IS(COMBED) ? smoothstep(0.02, 0.40, f) : 1.0); if (IS(LOOSE) || IS(FUZZ) || f > 0.8) c += through(t, v, vLit.z) * (IS(FUZZ) ? 1.0 : 0.4); }
        float black = smoothstep(1.02, 1.14, uSince) * (1.0 - smoothstep(1.54, 1.72, uSince));
        c *= uKey * mix(0.32, 1.0, smoothstep(0.55, 0.95, 1.0 - abs(dot(n, v)))) * (1.0 - 0.65 * uGlow) * (1.0 - 0.9 * black);
        if (uGlow + uSplit > 0.0) c += struck(n, v, f, own, black);
        gl_FragColor = vec4(haze(c, vP), cover);
      }`
  });
}

type Own = Record<'uTime' | 'uGlow' | 'uLines' | 'uSplit' | 'uHere' | 'uBolt', THREE.IUniform<number>>;
type Drawn = { colour: THREE.Mesh; depth: THREE.Mesh; sparks: THREE.Mesh[]; order: number };
type Arm = Drawn & { u: Record<'uUpper' | 'uFore', THREE.IUniform<THREE.Matrix3>> & { uShare: THREE.IUniform<number> }; up: THREE.Vector3; fore: THREE.Vector3 };

/** @param own uniforms shared with the lightning */
export function createVisitor({ meta, raw }: Visitor, high: boolean, art: DragonArt, own: Own) {
  const numbers = (name: string) => raw(name);
  const part = (name: string) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(numbers(`${name}_p`), (x) => x * meta.unit), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(numbers(`${name}_n`), 3, true));
    g.setAttribute('aLit', new THREE.BufferAttribute(numbers(`${name}_l`), 4, true));
    g.setAttribute('aMove', new THREE.BufferAttribute(numbers(`${name}_m`), 4, true));
    g.setAttribute('aCloth', new THREE.BufferAttribute(numbers(`${name}_u`), 4));
    g.setIndex(new THREE.BufferAttribute(numbers(`${name}_i`), 1));
    return g;
  };
  const { sewn, runs } = roundel(art, high ? 512 : 256);
  const moves = {
    uTrunk: { value: new THREE.Vector4() },
    uSwing: { value: Array.from({ length: 8 }, () => new THREE.Vector2()) },
    uCord: { value: Array.from({ length: 4 }, () => new THREE.Vector2()) },
    uWave: { value: new THREE.Vector4() },
    uBreath: { value: 0 },
    uHead: { value: new THREE.Matrix3() },
    /** They are a dark shape against the light: what they wear is there for whoever looks closely. */
    uKey: { value: 0.68 },
    uPixel: { value: 0.001 },
    /** How low their hair hangs, in metres from the ground: at the nape, then between the shoulders once the lightning has undone it. */
    uEnds: { value: 1.475 },
    /** Their hair, then the crest of the knot, a little later as one goes down. */
    uMane: { value: Array.from({ length: 4 }, () => new THREE.Vector2()) },
    uBrush: { value: Array.from({ length: 4 }, () => new THREE.Vector2()) },
    /** The lightning: seconds since it struck, how far up the dragon it has run, how much that burns, what is left of it. */
    uSince: { value: -9 },
    uRuns: { value: 0 },
    uBurns: { value: 0 },
    uEmber: { value: 0 },
    uStone: { value: 1 },
    uSewn: { value: sewn },
    uBody: { value: runs },
    uEdge: { value: clouded(art, high ? 384 : 192) }
  };
  const all = { ...own, ...moves, ...TABLES };
  const vertexShader = VERTEX(meta);
  const group = new THREE.Group();
  group.name = 'visitor';
  const add = (g: THREE.BufferGeometry, m: THREE.Material, order = 0) => {
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    o.renderOrder = order;
    group.add(o);
    return o;
  };
  const still = { uUpper: { value: new THREE.Matrix3() }, uFore: { value: new THREE.Matrix3() }, uShoulder: { value: new THREE.Vector3() }, uElbow: { value: new THREE.Vector3() }, uShare: { value: 1 }, uFirst: { value: 1 } };
  /**
   * A part, drawn up to four times: itself; while they are of glass, its depth alone before it, so that one never
   * sees two of its faces at once; and the lines of the lightning, on it, then through it.
   */
  const drawn = (name: string, uPart: number, order: number, more: Record<string, THREE.IUniform> = {}, first = order - 0.1): Drawn => {
    const g = part(name);
    const uniforms = { ...all, ...still, uPart: { value: uPart }, ...more };
    const colour = add(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms, vertexShader, fragmentShader: MATTER }));
    const depth = add(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, colorWrite: false, uniforms, vertexShader, fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }' }), first);
    const sparks = [true, false].map((on) => {
      const o = add(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: on, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, ...fx.ADDED, uniforms: { ...uniforms, uThrough: { value: on ? 0.55 : 0.45 } }, vertexShader, fragmentShader: SPARK }), 7);
      o.layers.set(1);
      return o;
    });
    return { colour, depth, sparks, order };
  };
  const body = drawn('body', 1, 6.1);
  const arms = (['raised', 'lowered'] as const).map((pose, i) => {
    const [s, e, w] = meta.arms[pose].map((p) => new THREE.Vector3(...p)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    const u = { uUpper: { value: new THREE.Matrix3() }, uFore: { value: new THREE.Matrix3() }, uShoulder: { value: s }, uElbow: { value: e }, uShare: { value: 1 }, uFirst: { value: 1 - i } };
    return { ...drawn(pose, 2, 6.1, u), u, up: e.clone().sub(s).normalize(), fore: w.clone().sub(e).normalize() };
  }) as unknown as [Arm, Arm];
  const hip = drawn('hip', 3, 6.1);
  // Before all of them: even of glass, it hides what it covers
  const cloak = drawn('cloak', 1, 6.5, {}, 5.9);
  const parts = [body, ...arms, hip, cloak];
  const locks = { points: Float32Array.from(numbers('locks_p'), (x) => x * meta.unit), counts: numbers('locks_n'), radii: Float32Array.from(numbers('locks_r'), (x) => x * 1e-6), light: numbers('locks_l'), looks: numbers('locks_on'), sorts: numbers('locks_m') };
  const mane = add(tresses(locks, high, new THREE.Vector3(...meta.ring)), manes(meta, all), 6.6);
  // After the mist, which it does not hide: it leaves no depth
  mane.userData.cannotReceiveAO = true;
  const hides = add(mane.geometry, manes(meta, all, true), 6.7);
  // The black mirrors only need the mass under it
  for (const o of [mane, hides]) o.layers.set(1);
  // As fine as the screen can draw, whatever its sharpness
  mane.onBeforeRender = (renderer, _, camera) => {
    const target = renderer.getRenderTarget();
    moves.uPixel.value = pixelAt((camera as THREE.PerspectiveCamera).fov ?? 50, target ? target.height : renderer.domElement.height);
  };

  const [q, a, b, m] = [new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4()];
  const [Y, side] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(0.75), 0, Math.sin(0.75))];
  const ahead = new THREE.Vector3(0, 0, -1).applyAxisAngle(Y, -0.75);
  const [raised, lowered] = arms;
  const ramp = (x: number, from: number, to: number) => THREE.MathUtils.smoothstep(x, from, to);
  return {
    group,
    moves,
    /** @param e seconds into the film @param t seconds since the page opened, `null` to keep still @param idle 0..1: nothing plays */
    update(e: number, t: number | null, idle: number, night: Night, show: boolean): Gait {
      const g = gaitAt(e, t, idle);
      const swings = (what: Hangs, late: number): [number, number] => (t === null ? [0, 0] : swing(what, e - late));
      moves.uTrunk.value.set(g.sinks, g.bows, g.leans, g.twists);
      moves.uSwing.value.forEach((v, i) => v.set(...swings('cloak', 0.06 * i)));
      moves.uCord.value.forEach((v, i) => v.set(...swings('cord', 0.045 * i)));
      moves.uMane.value.forEach((v, i) => v.set(...swings('hair', 0.06 * i)));
      moves.uBrush.value.forEach((v, i) => v.set(...swings('brush', 0.06 * i)));
      moves.uWave.value.set(g.runs, t === null ? 1 : g.waves, g.heels, g.strides);
      moves.uBreath.value = g.breath;
      // Down is about the line of their own ears: they already look over their right shoulder
      q.setFromAxisAngle(Y, g.yaw).multiply(new THREE.Quaternion().setFromAxisAngle(side, -g.nod)).multiply(new THREE.Quaternion().setFromAxisAngle(ahead, -g.tilt));
      moves.uHead.value.setFromMatrix4(m.makeRotationFromQuaternion(q));
      // The hand comes down: the elbow first, then the forearm, by the front
      a.copy(raised.up).lerp(lowered.up, g.upper).normalize();
      const k = g.fore;
      b.copy(raised.fore).multiplyScalar((1 - k) * (1 - k)).addScaledVector(new THREE.Vector3(0.35, -0.35, -0.87), 1.6 * k * (1 - k)).addScaledVector(lowered.fore, k * k).normalize();
      if (g.upper === 1) {
        // Hanging, it swings with their steps
        const turn = (v: THREE.Vector3, forward: number) => v.applyAxisAngle(new THREE.Vector3(1, 0, 0), forward).applyAxisAngle(new THREE.Vector3(0, 0, 1), -g.close);
        turn(a, Math.max(-0.1, g.swings));
        turn(b, Math.max(-0.1, g.swings) * 0.5 + g.late * 0.5 + g.folds);
      }
      for (const arm of arms) {
        arm.u.uUpper.value.setFromMatrix4(m.makeRotationFromQuaternion(q.setFromUnitVectors(arm.up, a)));
        arm.u.uFore.value.setFromMatrix4(m.makeRotationFromQuaternion(q.setFromUnitVectors(arm.fore, b)));
      }

      // ── The lightning ──
      const s = e - STRIKES.from;
      const glows = night.glow > 0 || night.split > 0;
      moves.uSince.value = s;
      moves.uEnds.value = 1.475 - 0.16 * ramp(s, 0.15, 0.5) + 0.12 * ramp(e, 16, 19);
      moves.uRuns.value = 1.07 * THREE.MathUtils.clamp((s - 0.45) / 0.55, 0, 1);
      moves.uBurns.value = night.lines * (0.6 * Math.min(1, night.glow * 2) + ramp(s, 1.16, 1.24) * (1 - 0.7 * ramp(s, 1.45, 1.62)));
      moves.uEmber.value = s > 1.4 ? 0.1 * Math.exp(-(s - 1.65) / 0.8) * ramp(s, 1.4, 1.65) : 0;
      moves.uStone.value = 1 - 0.4 * ramp(e, 13, 13.4);
      // One arm for the other, in the light of the fifth bolt
      const swap = THREE.MathUtils.clamp((e - 12.042) / 0.098, 0, 1);
      const seen = new Map<Drawn, boolean>([[raised, show || swap < 1], [lowered, show || swap > 0]]);
      raised.u.uShare.value = 1 - swap;
      lowered.u.uShare.value = swap;
      for (const p of parts) {
        const here = seen.get(p) ?? true;
        p.colour.visible = here;
        p.colour.renderOrder = glows ? p.order : 0;
        p.depth.visible = here && (show || (glows && (high || p === cloak)));
        for (const o of p.sparks) o.visible = here && (show || night.lines > 0);
        (p.sparks[1]!.material as THREE.ShaderMaterial).uniforms.uThrough!.value = 0.45 + 0.35 * night.split;
      }
      hides.visible = show || glows;
      return g;
    }
  };
}
