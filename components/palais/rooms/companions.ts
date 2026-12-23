import * as THREE from 'three';
import { ALONE, DOUBLE, type Night } from '@/lib/palais/night';
import { TERRACE as P } from '@/lib/palais/rooms';
import { stepsAt } from '@/lib/palais/steps';
import { fetchTied } from '@/lib/palais/unpack';
import * as fx from '../effects';
import { strands } from '../strands';
import { HAZE, LEAVES, PLACE } from './air';
import { BACKLIT, HAIR, pixelAt, RIBBON } from './backlit';

/**
 * The two who go with the visitor, both made in Blender (tools/palais/visitor):
 * a boy of ten who walks ahead, small under a coat cut for someone else, and an
 * old servant on his knees at the foot of the stairs. Lit like the visitor, from
 * behind; and what holds all three to the ground: their shadows on the carpet.
 *
 * Metres, their feet at the origin; they face -z, their right is +x.
 */

type P3 = [number, number, number];
/** `kinds`: what they are made of, in the order their points name it. */
type Meta = { unit: number; neck: P3; kinds: Kind[] };

export type Companions = Awaited<ReturnType<typeof loadCompanions>>;
export const loadCompanions = (base: string, high: boolean) => fetchTied<Meta>(`${base}companions${high ? '' : '-low'}.bin`);

/** Linear, and dark: colour; what shines on it, how much and how tight; the down along its edges; how much of the weave one feels. */
type Matter = [colour: P3, shine: P3, gain: number, tight: number, down: number, weave: number];
const CLOTH: P3 = [0.3, 0.3, 0.34];
const MATTERS = {
  coat: [[0.013, 0.019, 0.042], CLOTH, 0.014, 6, 1, 1],
  cape: [[0.01, 0.013, 0.028], CLOTH, 0.016, 7, 1, 0.6],
  robe: [[0.05, 0.054, 0.072], CLOTH, 0.008, 5, 0.35, 0.8],
  collar: [[0.01, 0.012, 0.022], CLOTH, 0.016, 8, 0.5, 0.4],
  facing: [[0.1, 0.1, 0.12], CLOTH, 0.01, 6, 0.3, 0.3],
  sash: [[0.04, 0.012, 0.0115], [0.5, 0.3, 0.28], 0.016, 9, 0.15, 0.5],
  boot: [[0.01, 0.01, 0.014], [0.5, 0.5, 0.5], 0.05, 12, 0, 0],
  sole: [[0.075, 0.08, 0.095], CLOTH, 0.02, 8, 0, 0],
  skin: [[0.068, 0.043, 0.033], [0.6, 0.55, 0.5], 0.014, 12, 0.3, 0],
  hair: [[0.006, 0.005, 0.006], [0.5, 0.52, 0.62], 0.03, 22, 0, 0],
  cord: [[0.09, 0.014, 0.012], [0.5, 0.3, 0.28], 0.03, 10, 0.1, 0],
  gown: [[0.016, 0.022, 0.04], CLOTH, 0.01, 6, 0.4, 0.4],
  hat: [[0.004, 0.005, 0.009], [0.5, 0.5, 0.55], 0.06, 14, 0.2, 0],
  belt: [[0.055, 0.05, 0.06], [0.6, 0.55, 0.5], 0.04, 12, 0.1, 0]
} satisfies Record<string, Matter>;
type Kind = keyof typeof MATTERS;

/**
 * How the child walks (lib/palais/steps.ts): his clothes go from one stride to
 * the other, each boot turns about its own ankle, his head about the base of his
 * neck, then his whole body rides his legs.
 */
const WALKS = (neck: P3) => /* glsl */ `
  uniform vec4 uFeet[2], uBody, uGait; uniform vec3 uAir; uniform mat3 uHead;
  const vec3 NECK = vec3(${neck.map((x) => x.toFixed(4)).join(', ')});
  vec2 about(vec2 q, float a){ float c = cos(a), s = sin(a); return vec2(c * q.x - s * q.y, c * q.y + s * q.x); }
  void turned(inout vec3 p, inout vec3 n, float k){ p = mix(p, NECK + uHead * (p - NECK), k); n = normalize(mix(n, uHead * n, k)); }
  // A boot: 0.064 to each side of him, the ankle at 0.064
  void steps(inout vec3 p, inout vec3 n){
    vec4 f = p.x > 0.0 ? uFeet[1] : uFeet[0]; vec2 q = p.yz - vec2(0.064, 0.0); float w = smoothstep(0.07, 0.15, p.y);
    p.yz = mix(about(q, f.z), about(q, -f.w), w) + vec2(0.064 + f.y, -f.x); n.yz = mix(about(n.yz, f.z), about(n.yz, -f.w), w); n = normalize(n);
  }
  // Cloth lies on his legs, \`r\` thick: it never lets the one that stays behind go through
  void over(inout vec3 p, vec3 n, float r){
    float way = n.z > 0.0 ? 1.0 : -1.0, most = way * p.z;
    for (int i = 0; i < 2; i++) {
      vec4 f = uFeet[i]; float x = abs(p.x - (i == 0 ? -0.068 : 0.068)), leg = -f.x - tan(f.w) * max(0.0, p.y - 0.064 - f.y);
      most = max(most, way * leg + sqrt(max(0.0, r * r - x * x)) - 1.3 * max(0.0, x - r) - 2.0 * max(0.0, p.y - 0.36));
    }
    p.z = way * most;
  }
  // When he hurries his coat clings to his right leg; as he slows down it swings open there, all the way to its hem
  void opens(inout vec3 p){ p.x += 0.055 * uGait.w * clamp((0.76 - p.y) / 0.38, 0.0, 1.0) * smoothstep(0.0, 0.18, p.x); }
  // What hangs follows his steps, late: \`low\` near a hem, \`free\` what only holds by its top; the cape \`lies\` on his arms: it lifts, it never goes in
  void hangs(inout vec3 p, inout vec3 n, float low, float free, bool lies){
    float late = cos(uGait.y - 1.1) * uGait.z, left = 1.0 - smoothstep(-0.07, 0.07, p.x), back = smoothstep(-0.06, 0.12, p.z);
    // The leg that stays behind pushes it
    p.z += low * back * (0.055 * mix(max(0.0, uGait.x), max(0.0, -uGait.x), left) + 0.012 * cos(2.0 * uGait.y - 1.4) * uGait.z);
    float side = p.x > 0.0 ? 1.0 : -1.0;
    p.x += low * 0.024 * late + free * 0.016 * (lies ? side * max(0.0, side * late) * smoothstep(0.0, 0.12, abs(p.x)) : late);
    float a = atan(p.x, p.z), w = (0.35 * low + free) * uAir.y, s = 9.0 * a + 6.0 * p.y;
    p += vec3(sin(a), 0.0, cos(a)) * (w * 0.0045 * (sin(s - 1.9 * uAir.x) + (lies ? 1.0 : 0.0)) + free * 0.006 * (0.5 + 0.5 * cos(2.0 * uGait.y - 1.8)) * uGait.z);
    n = normalize(n - vec3(cos(a), 0.0, -sin(a)) * w * 0.20 * cos(s - 1.9 * uAir.x));
  }
  void rides(inout vec3 p, inout vec3 n){
    float y = p.y, a = uBody.z * mix(-0.5, 1.0, smoothstep(0.50, 1.05, y)), c = cos(a), s = sin(a);
    p.xz = vec2(c * p.x + s * p.z, c * p.z - s * p.x); n.xz = vec2(c * n.x + s * n.z, c * n.z - s * n.x);
    // Bent a little forward as he hurries, and breathing
    a = -0.035 * uGait.z * smoothstep(0.60, 1.15, y); p.yz = about(p.yz - vec2(0.70, 0.0), a) + vec2(0.70, 0.0); n.yz = about(n.yz, a);
    float up = smoothstep(0.10, 0.75, y), breath = 0.003 * uAir.z * smoothstep(0.90, 1.12, y);
    p.x += up * uBody.y + uBody.w * max(0.0, y - 0.70);
    // His chest opens, whatever lies on it with it; what his neck comes out of only rises
    p.yz += vec2(up * uBody.x + breath, breath * (1.0 - smoothstep(1.08, 1.17, y)) * clamp(12.0 * p.z, -1.0, 1.0));
  }`;

/** Cloth, skin, leather, felt and horsehair: one shader for both of them. */
function matter(meta: Meta, uniforms: Record<string, THREE.IUniform>, walks: boolean) {
  const list: Matter[] = meta.kinds.map((k) => MATTERS[k]);
  const is = (...kinds: Kind[]) => `(${kinds.map((k) => `abs(vKind - ${meta.kinds.indexOf(k)}.0) < 0.5`).join(' || ')})`;
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    defines: walks ? { WALKS: '' } : {},
    uniforms: {
      ...uniforms,
      uColour: { value: list.map(([colour]) => new THREE.Vector3(...colour)) },
      uShine: { value: list.map(([, shine, gain]) => new THREE.Vector4(...shine, gain)) },
      uFeel: { value: list.map(([, , , ...feel]) => new THREE.Vector3(...feel)) }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aLit, aMove, aCloth; uniform vec3 uColour[${list.length}], uFeel[${list.length}]; uniform vec4 uShine[${list.length}];
      varying vec3 vN, vP, vColour, vFeel; varying vec4 vLit, vShine, vCloth; varying float vKind, vCrest, vHigh, vThin;
      #ifdef WALKS
      attribute vec3 aStride, aGain; ${WALKS(meta.neck)}
      #endif
      void main(){
        vec3 p = position, n = normal; vKind = floor(aMove.w * 255.0 + 0.5); int k = int(vKind);
        vColour = uColour[k]; vShine = uShine[k]; vFeel = uFeel[k]; vLit = aLit; vCloth = aCloth * 0.001; vCrest = aMove.z * 2.0 - 1.0; vHigh = p.y;
        vThin = ${is('skin')} ? aMove.x : 0.0; float free = aMove.x - vThin;
        #ifdef WALKS
        if ${is('boot', 'sole')} steps(p, n);
        else {
          float to = 0.5 - 0.5 * uGait.x;
          p += aStride * to; n = normalize(n + 2.0 * aGain * to);
          if (aMove.y > 0.0) turned(p, n, aMove.y);
          float low = ${is('coat')} ? 1.0 - smoothstep(0.02, 0.42, vCloth.w) : ${is('sash')} ? 1.0 - smoothstep(0.02, 0.42, p.y - 0.335) : 0.0;
          if (low + free > 0.0) hangs(p, n, low, free, ${is('cape')});
          if ${is('robe')} over(p, n, 0.067); else if ${is('coat')} { over(p, n, 0.076); opens(p); }
          rides(p, n);
        }
        #endif
        vN = mat3(modelMatrix) * n; vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN, vP, vColour, vFeel; varying vec4 vLit, vShine, vCloth; varying float vKind, vCrest, vHigh, vThin;
      uniform float uKey, uGlow, uHere; ${HAZE} ${LEAVES} ${fx.NOISE} ${BACKLIT}
      // 1 on a line \`w\` wide at 0, as wide as the screen can hold
      float rule(float d, float w, float px){ return (1.0 - smoothstep(0.5 * w - 0.6 * px, 0.5 * w + 0.6 * px, abs(d))) * min(1.0, w / max(px, 1e-5)); }
      // Patched low on his left: 8 by 10 cm, turned by 7 degrees
      vec2 patch_(vec2 q){ q -= vec2(0.115, 0.50); q = vec2(0.9925 * q.x + 0.1219 * q.y, 0.9925 * q.y - 0.1219 * q.x); return abs(q) - vec2(0.040, 0.050); }
      // The weave, soft creases; and what is sewn on his coat. Metres
      float height(vec3 q, float keep, float near){
        float h = 0.00030 * keep * (0.5 - 0.5 * cos(6.2832 * (q.x * 0.8 + q.y * 0.6) / 0.009)) + 0.0050 * noise(q.xy * vec2(10.0, 3.6) + 7.0);
        if (${is('coat')} && near > 0.0) {
          vec2 d = patch_(q.xy); float seam = abs(q.x);
          // Folds pulled toward the seam of his back, a hem turned twice, a patch that stands up
          h += near * (0.0012 * smoothstep(-0.003, 0.003, -max(d.x, d.y)) + 0.0010 * smoothstep(-0.002, 0.002, 0.025 - q.z) - 0.0016 * (1.0 - smoothstep(0.0, 0.004, seam)) + 0.0010 * (1.0 - smoothstep(0.0, 0.05, seam)) * sin(q.y * 150.0 + 3.0 * noise(q.yy * 20.0)));
        }
        return h * vFeel.z;
      }
      vec3 bend(vec3 n, vec3 q, vec3 qx, vec3 qy, float keep, float near){
        float h = height(q, keep, near); vec2 d = vec2(height(q + qx, keep, near), height(q + qy, keep, near)) - h;
        vec3 dx = dFdx(vP), dy = dFdy(vP), a = cross(dy, n), b = cross(n, dx); float det = dot(dx, a);
        return normalize((abs(det) + 1e-10) * n - sign(det) * (d.x * a + d.y * b));
      }
      void main(){
        leaves(uHere); vec3 v = cameraPosition - vP; float far = length(v), near = 1.0 - smoothstep(5.5, 7.5, far); v /= far;
        vec3 n = normalize(vN), colour = vColour * (1.0 + 0.30 * vCrest);
        // Its wrong side; not a fold his legs have turned over, which still looks at us
        if (!gl_FrontFacing && dot(n, v) < 0.0) { n = -n; colour *= 0.25; }
        float keeps = 0.0;
        vec3 q = vCloth.xyw, qx = dFdx(q), qy = dFdy(q); float px = max(1e-5, max(length(qx.xy), length(qy.xy)));
        if (vFeel.z > 0.0) n = bend(n, q, qx, qy, 1.0 - smoothstep(0.30, 0.48, px / 0.009), near);
        if (${is('coat')} && near > 0.0) {
          // The patch and the band of the hem are of one cloth, paler, sewn with the same thread
          vec2 d = patch_(q.xy); float e = max(d.x, d.y), sewn = 1.0 - smoothstep(0.3, 0.6, px / 0.009);
          colour = mix(colour, vec3(0.030, 0.038, 0.066), near * max(1.0 - smoothstep(-0.6 * px, 0.6 * px, e), 1.0 - smoothstep(0.024 - 0.6 * px, 0.024 + 0.6 * px, q.z)));
          colour += near * vec3(0.060, 0.066, 0.085) * max(rule(e + 0.005, 0.0018, px) * mix(0.5, step(0.45, fract((abs(d.x) < abs(d.y) ? q.x : q.y) / 0.009)), sewn), rule(q.z - 0.020, 0.0018, px) * mix(0.5, step(0.45, fract(q.x / 0.009)), sewn));
          colour *= 1.0 - 0.7 * near * max(rule(q.x, 0.004, px), rule(q.z - 0.026, 0.003, px));
          // Along the hem, a border of clouds like the one on the visitor's cloak: two eyes one above the other, then the breath that ties them to the next ones. It has worn off here and there
          float up = q.z - 0.058;
          if (abs(up) < 0.034) {
            float x = mod(q.x + 0.030, 0.080), eye = length(vec2(min(x, 0.080 - x), abs(up) - 0.0095)), breath = abs(abs(up - 0.0048 * sin(x * 78.5 + 1.6)) - 0.0072) + 0.02 * step(0.0245, abs(x - 0.040));
            float kept = near * smoothstep(0.30, 0.44, 0.6 * noise(q.xz * vec2(14.0, 40.0)) + 0.4 * noise(q.xz * vec2(90.0, 160.0))), thread = max(rule(min(abs(eye - 0.0078), breath), 0.0042, px), rule(abs(up) - 0.0255, 0.0032, px));
            keeps = kept * thread;
            colour = mix(colour, vec3(0.008, 0.015, 0.050), near * (1.0 - smoothstep(0.026 - px, 0.026 + px, abs(up)))) + kept * thread * vec3(0.19, 0.215, 0.27);
          }
        }
        vec4 lit = max(vLit, 0.0) * vec4(${walks ? '2.1' : '0.5'}, 1.0, 1.0, 1.0);
        vec3 c = colour * falls(n, lit, vHigh) + vFeel.y * downy(n, v, lit) + vShine.rgb * vShine.a * shines(n, v, lit, vFeel.x);
        #ifdef WALKS
        // Thin skin lets the light behind it through: the rim of an ear, the side of his neck
        if ${is('skin')} c += vec3(0.034, 0.011, 0.006) * (pow(max(0.0, 1.0 - abs(dot(n, v))), 2.5) + vThin) * (lit.x + 0.6 * lit.y + 0.6 * lit.z);
        #else
        c += vec3(0.05, 0.08, 0.19) * 0.12 * pow(max(0.0, n.y), 2.0) * lit.w;
        #endif
        c *= uKey * ${walks ? 'mix(0.45, 1.0, keeps)' : '1.0'} * (1.0 - 0.75 * uGlow); c *= min(1.0, 0.40 / max(lum(c), 1e-4));
        gl_FragColor = vec4(${walks ? 'haze(c, vP), 1.0 - 0.55 * uGlow' : 'mix(c, haze(c, vP), 0.7), 1.0'});
      }`
  });
}

/** The child's hair, strand by strand. */
function mane(meta: Meta, uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec3 aWay; attribute vec4 aOwn, aLit; varying vec3 vP, vT; varying vec4 vLit, vOwn; varying float vFine; ${WALKS(meta.neck)} ${RIBBON}
      void main(){
        vec3 p = position, n = aWay; vLit = aLit; vOwn = aOwn;
        // Loose ends bounce with his steps
        p.y += 0.005 * aOwn.z * aOwn.z * cos(2.0 * uGait.y - 1.2 - aOwn.w) * uGait.z;
        turned(p, n, 1.0); rides(p, n);
        vT = normalize(mat3(modelMatrix) * n); vP = (modelMatrix * vec4(p, 1.0)).xyz;
        gl_Position = ribbon(vP, vT, aOwn.x, aOwn.y, vFine);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP, vT; varying vec4 vLit, vOwn; varying float vFine; uniform float uKey, uGlow, uHere; const float DARK = 0.17; ${HAZE} ${LEAVES} ${HAIR}
      void main(){
        leaves(uHere);
        vec3 c = hair(normalize(vT), normalize(cameraPosition - vP), max(vLit, 0.0), vOwn.z, vOwn.w) * (1.0 - 0.35 * vOwn.x * vOwn.x) * DARK * 0.45 * uKey * (1.0 - 0.75 * uGlow);
        gl_FragColor = vec4(haze(c, vP), mix(0.35, 1.0, vFine));
      }`
  });
}

/** What each of them takes of the light on the carpet: one flat picture, once for each foot. */
function shadows(glow: THREE.Texture, here: THREE.IUniform<number>, count: number) {
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const dark = new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aDark', dark);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uSpot: { value: glow }, uHere: here },
    vertexShader: `attribute float aDark; varying vec2 vQ; varying vec3 vP; varying float vDark; ${PLACE} void main(){ vQ = uv; vDark = aDark; vec4 w = place(position); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vP; varying float vDark; uniform sampler2D uSpot; uniform float uHere; ${HAZE} void main(){ gl_FragColor = vec4(haze(vec3(0.0), vP), min(0.92, texture2D(uSpot, vQ).a * vDark) * uHere); }`
  });
  const mesh = new THREE.InstancedMesh(g, mat, count);
  mesh.renderOrder = 2;
  mesh.layers.set(1);
  mesh.frustumCulled = false;
  const m = new THREE.Matrix4();
  return {
    mesh,
    lay(i: number, x: number, z: number, wide: number, deep: number, k: number) {
      mesh.setMatrixAt(i, m.makeScale(wide, 1, deep).setPosition(x, P + 0.05, z));
      dark.setX(i, k);
      mesh.instanceMatrix.needsUpdate = dark.needsUpdate = true;
    }
  };
}

/**
 * @param here shared, 0..1: they leave as the visitor walks on
 * @param glow a soft round spot, for their shadows
 */
export function createCompanions({ meta, raw }: Companions, high: boolean, here: THREE.IUniform<number>, glow: THREE.Texture) {
  const group = new THREE.Group();
  group.name = 'companions';
  const part = (name: string, walks: boolean) => {
    const g = new THREE.BufferGeometry();
    const metres = (k: string) => Float32Array.from(raw(`${name}_${k}`), (x) => x * meta.unit);
    g.setAttribute('position', new THREE.BufferAttribute(metres('p'), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(raw(`${name}_n`), 3, true));
    g.setAttribute('aLit', new THREE.BufferAttribute(raw(`${name}_l`), 4, true));
    g.setAttribute('aMove', new THREE.BufferAttribute(raw(`${name}_m`), 4, true));
    g.setAttribute('aCloth', new THREE.BufferAttribute(raw(`${name}_u`), 4));
    if (walks) {
      g.setAttribute('aStride', new THREE.BufferAttribute(metres('q'), 3));
      g.setAttribute('aGain', new THREE.BufferAttribute(raw(`${name}_o`), 3, true));
    }
    g.setIndex(new THREE.BufferAttribute(raw(`${name}_i`), 1));
    return g;
  };
  const own = { uHere: here, uGlow: { value: 0 }, uKey: { value: 0.68 } };
  const walk = {
    /** Each foot, left then right: how far ahead its ankle is, how high, its toes, its shin. */
    uFeet: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    /** It rises, shifts, turns, rolls. */
    uBody: { value: new THREE.Vector4() },
    /** How far apart his feet are, where in his steps he is, how briskly he goes, how far his coat swings open. */
    uGait: { value: new THREE.Vector4() },
    /** Seconds, how much the air moves, his breath. */
    uAir: { value: new THREE.Vector3() },
    uHead: { value: new THREE.Matrix3() },
    uPixel: { value: 0.001 }
  };
  const add = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D) => {
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    to.add(o);
    return o;
  };
  const child = new THREE.Group();
  child.name = 'child';
  const clothes = () => matter(meta, { ...own, ...walk }, true);
  const body = add(part('child', true), clothes(), child);
  // No colour, only how far his clothes are: drawn first, it keeps one from showing through another
  const nearest = add(body.geometry, Object.assign(clothes(), { colorWrite: false }), child);
  nearest.renderOrder = 4.4;
  const locks = { points: Float32Array.from(raw('locks_p'), (x) => x * meta.unit), counts: raw('locks_n'), radii: Float32Array.from(raw('locks_r'), (x) => x * 1e-6), light: raw('locks_l'), sees: 4 };
  const hair = add(strands(locks, high ? 3 : 2, high ? 0.0011 : 0.0016), mane(meta, { ...own, ...walk }), child);
  hair.userData.cannotReceiveAO = true;
  const size = new THREE.Vector2();
  hair.onBeforeRender = (renderer, _, camera) => {
    walk.uPixel.value = pixelAt((camera as THREE.PerspectiveCamera).fov, renderer.getDrawingBufferSize(size).y);
  };
  const servant = add(part('servant', false), matter(meta, own, false), group);
  servant.name = 'servant';
  servant.position.set(ALONE.x, P + 0.03, ALONE.z);
  const ground = shadows(glow, here, 5);
  group.add(child, ground.mesh);

  const [e, m] = [new THREE.Euler(0, 0, 0, 'YXZ'), new THREE.Matrix4()];
  return {
    group,
    /** @param t seconds since the page opened, `null` to keep still @param man where the visitor's double stands */
    update(night: Night, t: number | null, man: THREE.Vector3) {
      const s = stepsAt(night);
      const { left, right } = s;
      [left, right].forEach((f, i) => walk.uFeet.value[i]!.set(f.along, f.up, f.pitch, f.leans));
      walk.uBody.value.set(s.rises, s.shifts, s.turns, s.rolls);
      walk.uGait.value.set(s.apart, s.phase, night.hurry, s.opens);
      walk.uAir.value.set(t ?? 0, t === null ? 0 : 1, t === null ? 0 : Math.sin(t * 1.9));
      // His head does not turn with his shoulders
      walk.uHead.value.setFromMatrix4(m.makeRotationFromEuler(e.set(night.looks - 0.02 * night.hurry * Math.cos(2 * s.phase), night.glance - 0.7 * s.turns, 0)));
      own.uGlow.value = night.glow;
      child.position.set(DOUBLE.x + night.strays, P + 0.03, DOUBLE.z - night.walked - night.leads);
      // Drawn after the light that bursts from the visitor: what one sees of his clothes lets half of it through, his hair none
      nearest.visible = night.glow > 0;
      body.renderOrder = nearest.visible ? 4.5 : 0;
      hair.renderOrder = body.renderOrder + 0.1;

      const { x, z } = child.position;
      ground.lay(0, man.x + 0.05, man.z, 2.5, 2.1, 0.5);
      ground.lay(1, ALONE.x + 0.03, ALONE.z + 0.02, 2.3, 2.0, 0.75);
      ground.lay(2, x + 0.02, z, 1.35, 1.2, 0.6);
      [left, right].forEach((f, i) => ground.lay(3 + i, x + (i ? 0.075 : -0.065), z - f.along - 0.03, 0.42, 0.72, 0.8 * (1 - Math.min(1, f.up / 0.09))));
    }
  };
}
