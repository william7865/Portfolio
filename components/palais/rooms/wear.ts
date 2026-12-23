import * as THREE from 'three';
import * as fx from '../effects';
import { HAZE, LEAVES } from './air';
import { BACKLIT } from './backlit';
import { SEWN } from './embroidery';

/**
 * What the visitor wears, matter by matter, and what light does to it: wool one
 * can name, sewn and embroidered, leather, lacquer, silver. They stand against
 * the light, so all of it lives in thin lights within the black; until the
 * lightning, which turns them to glass, lit from inside their chest.
 */

type P3 = [number, number, number];
export const KINDS = ['cloak', 'mantle', 'coat', 'skin', 'hair', 'gold', 'belt', 'bracer', 'scabbard', 'boots', 'collar', 'lining', 'cord', 'silver', 'plates', 'sash', 'cuffs', 'tassel', 'stone', 'linen', 'face', 'eye'] as const;
export type Kind = (typeof KINDS)[number];

/** What each matter does with light. Linear, and dark. */
type Matter = {
  colour: P3;
  /** The colour of what shines on it, how much, and how tight. */
  shine: P3;
  gain: number;
  tight: number;
  /** The down that glows along its edges. */
  down?: number;
  /** How much of the weave one feels. */
  weave?: number;
  metal?: boolean;
  /** Struck by lightning: how opaque it stays, facing us then on its edges, and how much of the light fills it. */
  glass?: P3;
};
const WOOL: P3 = [0.26, 0.29, 0.36];
const MATTERS: Record<Kind, Matter> = {
  cloak: { colour: [0.017, 0.025, 0.050], shine: WOOL, gain: 0.013, tight: 6, down: 0.5, weave: 1, glass: [0.45, 0.9, 1] },
  mantle: { colour: [0.017, 0.025, 0.050], shine: WOOL, gain: 0.013, tight: 6, down: 0.5, weave: 1 },
  coat: { colour: [0.036, 0.031, 0.03], shine: [0.3, 0.27, 0.25], gain: 0.012, tight: 8, down: 0.4, weave: 0.6, glass: [0.45, 0.85, 0.8] },
  skin: { colour: [0.078, 0.049, 0.037], shine: [0.55, 0.55, 0.58], gain: 0.02, tight: 14, down: 0.1, glass: [0.8, 0.92, 0.5] },
  hair: { colour: [0.0012, 0.0014, 0.002], shine: [0.4, 0.5, 0.8], gain: 0.002, tight: 20, glass: [0.85, 0.95, 0.4] },
  gold: { colour: [0.008, 0.0045, 0.0015], shine: [1, 0.6, 0.19], gain: 2.2, tight: 60, metal: true, glass: [0.85, 0.95, 0.4] },
  belt: { colour: [0.03, 0.018, 0.012], shine: [0.6, 0.5, 0.4], gain: 0.12, tight: 18, glass: [0.7, 0.9, 0.7] },
  bracer: { colour: [0.044, 0.036, 0.032], shine: [0.6, 0.55, 0.5], gain: 0.02, tight: 10, down: 0.3, weave: 0.4, glass: [0.72, 0.9, 1.05] },
  scabbard: { colour: [0.008, 0.006, 0.008], shine: [0.7, 0.65, 0.65], gain: 0.3, tight: 40, glass: [0.7, 0.9, 0.6] },
  boots: { colour: [0.012, 0.011, 0.012], shine: [0.5, 0.5, 0.5], gain: 0.05, tight: 12 },
  collar: { colour: [0.020, 0.026, 0.046], shine: WOOL, gain: 0.016, tight: 8, down: 0.5, weave: 0.7, glass: [0.5, 0.9, 0.8] },
  lining: { colour: [0.052, 0.006, 0.007], shine: [0.6, 0.3, 0.3], gain: 0.04, tight: 10, down: 0.3, glass: [0.5, 0.9, 0.8] },
  cord: { colour: [0.022, 0.028, 0.052], shine: [0.5, 0.5, 0.6], gain: 0.05, tight: 10, down: 0.3, glass: [0.7, 0.9, 0.9] },
  silver: { colour: [0.02, 0.022, 0.026], shine: [0.8, 0.85, 1], gain: 0.42, tight: 34, metal: true, glass: [0.8, 0.95, 0.8] },
  plates: { colour: [0.014, 0.015, 0.02], shine: [0.5, 0.6, 0.8], gain: 0.22, tight: 24, glass: [0.72, 0.9, 0.9] },
  sash: { colour: [0.016, 0.02, 0.04], shine: [0.4, 0.42, 0.55], gain: 0.03, tight: 9, down: 0.3, weave: 0.35, glass: [0.6, 0.9, 0.8] },
  cuffs: { colour: [0.024, 0.015, 0.011], shine: [0.6, 0.5, 0.42], gain: 0.13, tight: 18, glass: [0.72, 0.9, 0.9] },
  tassel: { colour: [0.075, 0.009, 0.007], shine: [0.6, 0.3, 0.3], gain: 0.05, tight: 10, down: 0.3, glass: [0.7, 0.9, 0.7] },
  stone: { colour: [0.004, 0.01, 0.06], shine: [0.7, 0.8, 1], gain: 0.4, tight: 50, metal: true, glass: [0.9, 0.95, 0.6] },
  linen: { colour: [0.11, 0.12, 0.14], shine: WOOL, gain: 0.01, tight: 6, down: 0.2, glass: [0.6, 0.9, 0.8] },
  face: { colour: [0.022, 0.015, 0.013], shine: [0.5, 0.52, 0.6], gain: 0.012, tight: 14, down: 0.1, glass: [0.8, 0.92, 0.5] },
  eye: { colour: [0.004, 0.004, 0.005], shine: [0.7, 0.8, 1], gain: 0.25, tight: 60, glass: [0.8, 0.92, 0.5] }
};
const LIST = KINDS.map((k) => MATTERS[k]);

/** Tables read by the vertex shader: what a point is made of is a number in the file. */
export const TABLES = {
  uColour: { value: LIST.map((m) => new THREE.Vector3(...m.colour)) },
  uShine: { value: LIST.map((m) => new THREE.Vector4(...m.shine, m.gain)) },
  uFeel: { value: LIST.map((m) => new THREE.Vector4(m.tight, m.down ?? 0, m.weave ?? 0, m.metal ? 1 : 0)) },
  uGlass: { value: LIST.map((m) => new THREE.Vector3(...(m.glass ?? [0.6, 0.9, 0.8]))) }
};
export const WORN = /* glsl */ `
  uniform vec3 uColour[${KINDS.length}], uGlass[${KINDS.length}]; uniform vec4 uShine[${KINDS.length}], uFeel[${KINDS.length}];
  varying vec3 vColour, vGlass; varying vec4 vShine, vFeel;
  void worn(float kind){ int k = int(kind + 0.5); vColour = uColour[k]; vShine = uShine[k]; vFeel = uFeel[k]; vGlass = uGlass[k]; }`;

const NAMES = KINDS.map((k, i) => `const float ${k.toUpperCase()} = ${i}.0;`).join(' ');
const f = (x: number) => x.toFixed(4);

/** What the lightning draws them with: see `bolts` in double.ts. */
export const STORM = /* glsl */ `
  uniform float uGlow, uLines, uSplit, uTime, uSince;
  // It starts at the elbow of the raised arm, violet, and runs through them; how old it is where one stands
  const vec3 STRUCK = vec3(0.25, 1.21, -0.16), HEART = vec3(0.02, 1.21, 0.0), VIOLET = vec3(0.10, 0.09, 0.95);
  float reached(vec3 own){ return uSince - 0.02 - 0.24 * length(own - STRUCK) / 1.1; }
  // How much they face us, folds or not: 0 on their outline
  float facing(vec3 own, vec3 v){ return abs(dot(normalize(own.xz - vec2(0.02, 0.03)), normalize(v.xz))); }`;

/** Cloth, skin, leather and metal: one shader for all of them. */
export const MATTER = /* glsl */ `
  varying vec3 vN, vP, vOwn, vColour, vGlass; varying vec4 vLit, vShine, vFeel, vCloth; varying float vKind, vCrest;
  uniform float uKey, uHere, uShare, uFirst, uStone, uRuns, uBurns, uEmber; uniform sampler2D uSewn, uBody, uEdge;
  ${NAMES} ${HAZE} ${LEAVES} ${fx.NOISE} ${BACKLIT} ${STORM}
  #define IS(k) (abs(vKind - k) < 0.5)
  const vec3 SATIN = vec3(0.003, 0.005, 0.015), SILK = vec3(0.012, 0.036, 0.130), THREAD = vec3(0.034, 0.047, 0.072), INSIDE = vec3(0.042, 0.005, 0.006);
  float line(float d, float w){ d /= w; return exp(-d * d); }

  // A thread shines where it runs across the light, and is dark where it runs along it
  vec3 strung(vec3 n, vec3 v, vec3 way, vec4 lit){
    float w = air(lit), a = dot(way, normalize(v + S1)), b = dot(way, normalize(v + S2)), c = dot(way, normalize(v + UP));
    return w * (LEFT * lit.x * pow(max(0.0, 1.0 - a * a), 12.0) * max(0.0, 0.45 + 0.55 * dot(n, S1)) + RIGHT * lit.y * pow(max(0.0, 1.0 - b * b), 12.0) * max(0.0, 0.45 + 0.55 * dot(n, S2)) + SKY * 0.8 * pow(max(0.0, 1.0 - c * c), 12.0));
  }

  // ── What stands up from the cloth, in metres; it only bends the light ──
  vec2 discX, discY, curlX, curlY; float px;
  // The band of clouds: across it, then along it, in its own picture
  vec2 band(float d, float along){ return vec2(along / ${f(SEWN.step * 2)}, (d - 0.006) / ${f(SEWN.band)}); }
  // A silver plaque, seen from the front: its frame, and a cloud in it
  float chased(vec4 u){ vec2 c = u.xy / 0.030 + vec2(0.5, 0.46); return max(0.85 * (1.0 - smoothstep(0.0026, 0.0036, u.z)), textureGrad(uEdge, vec2(c.y * ${f((SEWN.band / (SEWN.step * 2)) * 1.04)} + 0.167, c.x), curlX, curlY).r * step(0.0036, u.z)); }
  float relief(vec4 u, vec2 keep){
    vec2 q = u.xy; float h = 0.0;
    if (vFeel.z > 0.0) {
      h = 0.00034 * keep.x * (0.5 - 0.5 * cos(6.2832 * (q.x * 0.8 + q.y * 0.6) / 0.009)) + 0.00060 * keep.y * noise(q * vec2(36.0, 110.0));
      if (IS(CLOAK)) {
        float on = 1.0 - smoothstep(0.166, 0.170, length(q));
        h *= 1.0 - on;
        h += 0.0030 * on * textureGrad(uSewn, 0.5 - q / ${f(SEWN.disc)}, discX, discY).r;
        // Cloth is no wider than a loom: two seams, puckered
        for (int i = 0; i < 2; i++) {
          float s = q.x - (i == 0 ? 0.30 : -0.24), a = abs(s);
          h += (0.0008 * line(a - 0.006, 0.003) - 0.0014 * line(a, 0.0022) + 0.0006 * exp(-a / 0.012) * sin(q.y * 89.8 + sin(q.y * 23.0) * 2.0)) * keep.y;
        }
      }
      h = h * vFeel.z + 0.0060 * vFeel.z * noise(q * vec2(9.0, 3.2) + 7.0) * (1.0 - smoothstep(0.012, 0.030, px));
    }
    if (IS(COLLAR)) h -= 0.0011 * line(mod(q.y + 0.004, 0.012) - 0.006, 0.0014) * keep.y;
    else if (IS(CORD)) h += 0.0010 * sin(q.x * 523.6 + q.y * 6.2832);
    else if (IS(PLATES)) h += 0.0005 * noise(q * 170.0) * keep.y;
    else if (IS(SILVER) && u.w > 0.5) h += 0.0016 * chased(u) * (1.0 - smoothstep(0.0006, 0.0015, px));
    return h;
  }

  // ── Struck: what fills them, and how much of what is behind still shows ──
  vec3 filled(vec3 n, vec3 v, float disc, inout float alpha){
    vec3 o = vOwn - HEART; o.y *= 0.72; float r = mix(0.16, 0.34, smoothstep(0.0, 1.0, uGlow)), heart = exp(-dot(o, o) / (r * r)), at = max(0.0, 1.0 - abs(dot(n, v))), low = 1.0 - smoothstep(0.35, 1.10, vOwn.y);
    // Milky glass: pale around their heart, the teal of deep water further down
    float milk = 0.62 + 0.76 * fbm(vOwn.xy * vec2(3.4, 2.2) - vec2(0.0, uTime * 0.8));
    // At first only their heart is of glass, then all of them
    float opens = mix(heart, 1.0, smoothstep(0.12, 0.55, uSince));
    vec3 c = mix(vec3(0.040, 0.170, 0.330), vec3(0.012, 0.066, 0.150), low) * (0.55 + 0.45 * vGlass.z) * opens + vec3(0.09, 0.40, 0.72) * heart * milk * vGlass.z;
    // A soft white where the cloth turns away, never a line
    c += vec3(0.62, 0.78, 1.30) * pow(at, 2.6) * 0.34 * mix(1.0, 0.45, low) * opens;
    // (it goes out in the cloth before it does in the air)
    c *= mix(0.72, 1.0, smoothstep(-0.5, -0.15, vCrest)) * uGlow * (1.0 - smoothstep(1.0, 1.16, uSince));
    float seen = min(0.95, mix(max(vGlass.x, 0.74), vGlass.y, pow(at, 1.5)) + 0.06 * disc);
    if (IS(CLOAK)) {
      // A fold of shadow follows their outline, wider on the left
      float d = facing(vOwn, v), fold = smoothstep(0.12, 0.24, d) * (1.0 - smoothstep(0.34, 0.52, d)) * (vOwn.x < 0.0 ? smoothstep(0.02, 0.08, -vOwn.x) : 0.7 * smoothstep(0.08, 0.20, vOwn.x));
      c *= 1.0 - 0.62 * fold; seen = mix(seen, 0.93, fold);
    }
    // Their head is darker glass, clearer toward their heart, and black again before the rest; what is under the locks thins out toward its lower edge
    if (IS(HAIR) || IS(FACE) || IS(EYE) || IS(GOLD)) {
      float glass = uGlow * smoothstep(0.08, 0.45, uSince) * (1.0 - smoothstep(1.02, 1.14, uSince)); alpha = mix(1.0, seen * (IS(HAIR) ? smoothstep(1.475, 1.575, vOwn.y) : 1.0), glass);
      return vec3(0.10, 0.45, 1.00) * mix(1.0, 0.36, smoothstep(1.50, 1.80, vOwn.y)) * (IS(FACE) ? 0.6 : 1.0) * glass;
    }
    alpha = mix(1.0, mix(seen, 1.0, uSplit), uGlow * opens);
    // Once it no longer shines they are one black shape, hardly violet
    return c * (1.0 - 0.92 * uSplit) + vec3(0.03, 0.03, 0.20) * uSplit * 0.12 * (1.0 - uGlow);
  }

  void main(){
    leaves(uHere);
    // One arm gives way to the other, grain by grain
    if (uShare < 1.0) { float g = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); if (uFirst > 0.5 ? g > uShare : g <= 1.0 - uShare) discard; }
    vec3 v = normalize(cameraPosition - vP), n = normalize(vN), colour = vColour, shine = vShine.rgb; float gain = vShine.a, tight = vFeel.x, down = vFeel.y;
    bool inside = !gl_FrontFacing; if (inside) n = -n;
    vec4 ux = dFdx(vCloth), uy = dFdy(vCloth); vec2 q = vCloth.xy; px = max(length(ux.xy), length(uy.xy));
    vec3 dx = dFdx(vP), dy = dFdy(vP);
    discX = -ux.xy / ${f(SEWN.disc)}; discY = -uy.xy / ${f(SEWN.disc)};
    curlX = vec2(ux.y * ${f((SEWN.band / (SEWN.step * 2)) * 1.04)}, ux.x) / 0.030; curlY = vec2(uy.y * ${f((SEWN.band / (SEWN.step * 2)) * 1.04)}, uy.x) / 0.030;
    // Which way its threads run
    float turn = ux.x * uy.y - ux.y * uy.x; vec3 across = normalize((dx * uy.y - dy * ux.y) * sign(turn) + 1e-7), fall = normalize((dy * ux.x - dx * uy.x) * sign(turn) + 1e-7), way = across;
    float thread = 0.0, disc = 0.0, burnt = 0.0, silver = 0.0; vec4 sewn = vec4(0.0);

    if (IS(CLOAK) && !inside) {
      float r = length(q); disc = 1.0 - smoothstep(0.1680, 0.1700, r);
      sewn = textureGrad(uSewn, 0.5 - q / ${f(SEWN.disc)}, discX, discY) * step(r, 0.17);
      // The band along its free edge, past the lining turned over it, and along its hem
      float side = vCloth.z - 0.0245, hem = vCloth.w - 0.012; bool low = hem < side; float d = low ? hem : side, along = low ? q.x : q.y, e = 1.0 - smoothstep(0.036, 0.0365, d);
      vec4 g = low ? vec4(ux.x, ux.w, uy.x, uy.w) : vec4(ux.y, ux.z, uy.y, uy.z); vec2 to = vec2(${f(1 / (SEWN.step * 2))}, ${f(1 / SEWN.band)});
      vec2 b = band(d, along); vec4 c = textureGrad(uEdge, b, g.xy * to, g.zw * to) * step(abs(b.y - 0.5), 0.5); float two = (1.0 - smoothstep(0.0014, 0.0024, abs(d - 0.0025))) + (1.0 - smoothstep(0.0014, 0.0024, abs(d - 0.0335)));
      if (e > 0.0 && d > 0.0) { sewn = mix(c, vec4(0.8, 0.0, 0.5, 1.0), min(1.0, two)); sewn.a *= 0.8; colour = mix(colour, SATIN * 1.6, e); }
      silver = smoothstep(0.60, 0.80, sewn.a); thread = smoothstep(0.20, 0.42, sewn.a);
      colour = mix(mix(colour, SATIN, disc), mix(SILK, THREAD, silver) * mix(0.35, 1.25, sewn.r), thread); gain = mix(mix(gain, 0.05, disc), 0.02, thread); tight = mix(tight, 12.0, max(disc, thread)); down *= 1.0 - max(disc, thread); shine = mix(shine, vec3(0.75, 0.80, 0.95), thread);
      if (thread > 0.0) { vec2 w = sewn.gb * 2.0 - 1.0; float a = 0.5 * atan(w.y, w.x); way = normalize(disc > 0.0 ? cos(a) * across + sin(a) * fall : cos(a) * fall + sin(a) * across); }
      if (disc > 0.0) burnt = texture2D(uBody, 0.5 - q / ${f(SEWN.disc)}).r;
      // The needle leaves its trace on both sides of a seam, and above the hem
      float near = 1.0 - smoothstep(0.0020, 0.0050, px), s = min(abs(q.x - 0.30), abs(q.x + 0.24)), pick = step(0.5, fract(q.y / 0.012));
      float bare = (1.0 - disc) * (1.0 - e);
      colour *= 1.0 - 0.4 * line(s, 0.0030) * near * bare;
      colour = mix(colour, vec3(0.040, 0.050, 0.085), line(abs(s) - 0.009, 0.0011) * pick * near * bare * 0.8);
    } else if (IS(CLOAK)) colour = INSIDE;
    else if (inside) colour *= 0.35;
    else if (IS(CORD)) colour *= 0.7 + 0.3 * sin(q.x * 523.6 + q.y * 6.2832);
    else if (IS(BELT)) { colour *= 1.0 - 0.45 * line(vCloth.z - 0.0034, 0.0009); colour = mix(colour, vec3(0.060, 0.048, 0.036), line(vCloth.z - 0.0034, 0.0007) * step(0.45, fract(q.x / 0.0075)) * (1.0 - smoothstep(0.0018, 0.0036, px))); }
    else if (IS(BRACER)) { float k = min(q.x, 1.0 - q.x); colour *= mix(0.35, 1.0, smoothstep(0.02, 0.16, k)); if (vCloth.w > 0.5) { colour = vec3(0.024, 0.015, 0.011); gain = 0.13; tight = 18.0; } }
    else if (IS(PLATES)) { float worn = 1.0 - smoothstep(0.0, 0.0045, vCloth.z); colour *= 1.0 + 3.4 * worn; gain *= 0.75 + 1.8 * worn + 0.35 * noise(q * vec2(60.0, 25.0)); }
    else if (IS(SILVER) && vCloth.w > 0.5) { float up = chased(vCloth); colour *= 0.4 + 0.9 * up; gain *= 0.25 + 0.75 * up; }
    else if (IS(EYE)) colour = mix(colour, vec3(0.030, 0.032, 0.038), smoothstep(0.0052, 0.0066, q.x));
    else if (IS(SASH)) colour *= 0.85 + 0.3 * noise(q * vec2(14.0, 420.0));

    vec2 keep = vec2(1.0 - smoothstep(0.30, 0.48, px / 0.009), 1.0 - smoothstep(0.30, 0.60, px / 0.018));
    float h = relief(vCloth, keep); vec2 rise = vec2(relief(vCloth + ux, keep), relief(vCloth + uy, keep)) - h;
    vec3 a = cross(dy, n), b = cross(n, dx); float det = dot(dx, a); n = normalize((abs(det) + 1e-10) * n - sign(det) * (rise.x * a + rise.y * b));

    // Smaller than a pixel, what shines would sparkle: it shines wider, and less
    vec3 nx = dFdx(n), ny = dFdy(n); float calm = tight / (1.0 + tight * min(0.6, 0.5 * (dot(nx, nx) + dot(ny, ny)))); gain *= sqrt(calm / tight); tight = calm;

    // ── Their own light ──
    vec3 c = colour * falls(n, vLit, vOwn.y) + down * downy(n, v, vLit) + shine * gain * shines(n, v, vLit, tight);
    if (thread > 0.0) c += strung(n, v, way, vLit) * mix(vec3(0.006, 0.014, 0.042), vec3(0.056, 0.066, 0.084), silver) * thread * mix(0.2, 1.2, sewn.r);
    c *= 1.0 - 0.25 * (1.0 - smoothstep(-0.7, -0.2, vCrest));
    // The haze ahead lies on what he turns to it, hardly on an iris, and runs along his profile; the sky, along his ear
    if (IS(FACE) || IS(EYE)) { float side = 1.0 - min(1.0, abs(dot(n, v))), takes = IS(EYE) ? mix(0.04, 0.5, smoothstep(0.0052, 0.0066, q.x)) : 1.0; c += vec3(0.10, 0.16, 0.38) * takes * vLit.z * (1.6 * pow(side, 3.0) + 0.45 * smoothstep(0.0, 1.0, dot(n, vec3(0.0, 0.35, -0.94)))) + SKY * 0.10 * vLit.w * pow(side, 2.5); }
    // In the storm there is no gold: it goes dark with his hair
    if (IS(GOLD)) c *= 1.0 - 0.9 * uLines;
    if (IS(STONE)) c += vec3(0.10, 0.28, 2.40) * uStone * (0.35 + 0.65 * pow(max(0.0, dot(n, v)), 2.0));
    // Plain cloth, leather and skin are nearly black against the light; silver thread and red lining are not
    c *= uKey * mix(0.40, 1.0, max(thread, IS(LINING) || (IS(CLOAK) && inside) ? 1.0 : 0.0)) * (1.0 - 0.65 * uGlow) * (1.0 - 0.9 * uSplit);
    c *= min(1.0, mix(thread > 0.0 ? mix(0.40, 0.07, thread) : 0.40, 0.90, vFeel.w) / max(lum(c), 1e-4));
    // Here and there a stitch faces a lamp
    if (thread > 0.0) {
      vec2 cell = floor(q / 0.0045); vec3 m = normalize(n + (across * (hash(cell + 3.1) - 0.5) + fall * (hash(cell + 7.7) - 0.5)) * 1.6);
      c += vec3(0.95, 1.0, 1.15) * step(0.90, hash(cell)) * pow(max(0.0, dot(m, normalize(v + S1))), 180.0) * (1.0 - smoothstep(0.0025, 0.0040, px)) * min(1.0, vLit.x * 2.5) * thread * (1.0 - uGlow);
    }

    // ── The lightning ──
    float alpha = 1.0;
    if (uGlow > 0.0 || uSplit > 0.0) c += filled(n, v, disc, alpha);
    // His profile, from brow to chin: nothing on his ear, nothing through the back of his head
    if (IS(FACE) && uLines > 0.0) c += mix(vec3(0.55, 1.15, 3.40), vec3(0.90, 1.05, 2.60), uSplit) * 0.35 * uLines * (1.0 - smoothstep(0.14, 0.38, abs(dot(n, v)))) * smoothstep(0.0, 0.12, reached(vOwn)) * (1.0 - smoothstep(-0.16, -0.12, vOwn.z));
    // The dragon takes fire from its tail up, and is the last to die
    if (disc > 0.0 && uBurns + uEmber > 0.0) {
      float on = 1.0 - smoothstep(uRuns - 0.06, uRuns, burnt), front = line(burnt - uRuns, 0.04) * step(0.001, uRuns) * step(uRuns, 1.065), up = sewn.r;
      vec3 fire = (vec3(0.34, 0.86, 2.40) * silver * (0.12 + 1.25 * up * up) + vec3(0.02, 0.11, 0.55) * (1.0 - silver) * (0.3 + up)) * thread;
      c += ((fire * on + vec3(0.7, 1.0, 1.7) * front * thread) * uBurns + vec3(0.08, 0.25, 0.90) * uEmber * thread * (0.3 + up)) * (1.0 - 0.80 * uGlow) * (1.0 - uSplit);
    }
    gl_FragColor = vec4(haze(clamp(c, 0.0, 60.0), vP), alpha);
  }`;

/** The lines the lightning leaves: along real edges and the crests of folds, thick or thin as it goes. */
export const SPARK = /* glsl */ `
  varying vec3 vN, vP, vOwn, vColour, vGlass; varying vec4 vLit, vShine, vFeel, vCloth; varying float vKind, vCrest;
  uniform float uBolt, uThrough, uShare, uFirst; ${NAMES} ${fx.NOISE} ${STORM}
  #define IS(k) (abs(vKind - k) < 0.5)
  void main(){
    if (uShare < 1.0) { float g = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); if (uFirst > 0.5 ? g > uShare : g <= 1.0 - uShare) discard; }
    bool cloak = IS(CLOAK); if (!gl_FrontFacing && !cloak) discard;
    vec3 v = normalize(cameraPosition - vP); float f = abs(dot(normalize(vN), v)), seed = floor(max(uBolt, 0.0)) * 7.3, along = cloak ? vCloth.y : vOwn.y;
    // The far side of their collar does not show through their neck and their hair
    if ((IS(COLLAR) || IS(LINING) || IS(CORD) || IS(LINEN)) && vOwn.y > 1.45 && dot(vOwn.xz - vec2(0.047, -0.088), v.xz) < 0.0) discard;
    float life = 0.6 + 0.8 * noise(vec2(along * 9.0, seed + vKind)), wide = mix(1.0, 0.8, uSplit), thin = max(uSplit, 1.0 - smoothstep(0.55, 0.85, uSince)),
      // Where the whole of them turns away, folds or not: only there is a line an outline
      round_ = facing(vOwn, v), turned = 1.0 - smoothstep(0.28, 0.62, round_), rim = 1.0 - smoothstep(0.18 * life * wide, 0.42 * life * wide, f);
    if (cloak) rim = (1.0 - smoothstep(0.18 * life, mix(0.62, 0.40, thin) * life, f)) * mix(0.03, 1.0, turned);
    // A fold here, none there
    float crest = smoothstep(0.55, 0.90, vCrest) * smoothstep(0.40, 0.62, noise(vec2((cloak ? vCloth.x : vOwn.x) * 14.0, along * 1.5 + 3.0))) * mix(0.40, 0.0, uSplit);
    float outer = rim, inner = 0.0;
    if (cloak || IS(LINING)) {
      // Its free edge
      float d = cloak ? vCloth.z : 0.0, px = max(length(vec2(dFdx(vCloth.z), dFdy(vCloth.z))), 1e-5), w = 0.011 * life * wide, core = clamp((w - d) / px + 0.5, 0.0, 1.0);
      outer = max(outer, (cloak ? core + 0.35 * exp(-d * d / (0.0004 * wide * wide)) : 0.8) * (1.0 - smoothstep(1.30, 1.46, vOwn.y))); inner = 0.75 * crest * (1.0 - rim);
      if (cloak && vOwn.x < -0.05) { vec2 w2 = (vec2(round_) - vec2(0.45, 0.80) - vec2(0.05, 0.07) * sin(along * vec2(5.0, 3.1) + vec2(0.0, 2.0))) / (vec2(mix(0.085, 0.040, thin), 0.022) * life * wide); w2 = exp(-w2 * w2) * vec2(0.80, 0.30); outer = max(outer, max(w2.x * smoothstep(0.20, 0.50, noise(vec2(along * 1.6, 11.0))), w2.y)); }
      if (!gl_FrontFacing) outer *= 0.6;
    } else if (IS(COAT)) inner = 0.75 * crest * (1.0 - rim);
    else if (IS(BELT) || IS(SASH)) { float px = max(fwidth(vCloth.z), 1e-5); outer *= 0.3; inner = clamp((0.004 - vCloth.z) / px + 0.5, 0.0, 1.0) * (vCloth.y < 0.0 ? 0.7 : 0.2) * (IS(SASH) ? 0.2 : 1.0); }
    else if (IS(SILVER) || IS(CUFFS)) { outer *= 0.4; inner = 0.25 * (1.0 - smoothstep(0.0024, 0.0044, vCloth.z)); }
    // Creases across the sleeve
    else if (IS(BRACER)) { float r = 1.0 - abs(2.0 * noise(vec2(vOwn.y * 70.0 + 9.0 * noise(vOwn.xz * 16.0), 5.0)) - 1.0); inner = 0.55 * smoothstep(0.72, 0.97, r) * smoothstep(0.30, 0.65, noise(vOwn.yx * vec2(14.0, 20.0) + 4.0)) * mix(1.0, 0.0, uSplit); }
    else if (IS(PLATES)) { outer *= 0.8; inner = 0.16 * (1.0 - smoothstep(0.002, 0.006, vCloth.z)); }
    else if (IS(BOOTS) || IS(LINEN) || IS(CORD) || IS(TASSEL)) outer *= 0.4;
    // Their head has lines of its own: those of the hair, and a profile
    else if (IS(HAIR) || IS(FACE) || IS(EYE) || IS(GOLD)) discard;
    // Around his neck they fade first: what burns there then is his hair
    if ((IS(COLLAR) || IS(LINING) || IS(LINEN) || IS(CORD)) && vOwn.y > 1.45) outer *= mix(1.0, 0.07, uSplit);
    // Twigs of light on coat and scabbard, near the hip
    if (IS(COAT) || IS(SCABBARD)) { float r = 1.0 - abs(2.0 * noise(vOwn.xy * vec2(38.0, 16.0) + seed) - 1.0); inner += 0.8 * smoothstep(0.93, 0.98, r) * step(0.55, noise(vOwn.xy * 9.0 + seed)) * (1.0 - smoothstep(1.05, 1.25, vOwn.y)) * uGlow; }
    float grown = reached(vOwn), wave = smoothstep(0.0, 0.10, grown), age = smoothstep(0.0, 0.22, grown);
    if (wave < 1.0) wave *= step(0.45, noise(vec2(vOwn.y * 22.0, (vOwn.x + vOwn.z) * 22.0)));
    // At the end nearly all of it is on their outline, thick; a few threads are left within
    inner *= mix(1.0, 0.22, uSplit); outer *= mix(1.0, mix(0.45, 1.25, turned), uSplit);
    vec3 hot = mix(VIOLET, mix(vec3(0.55, 1.15, 3.40), vec3(1.75, 1.95, 4.40), uSplit), age), cold = mix(VIOLET, vec3(0.20, 0.62, 2.20), age);
    vec3 c = (hot * outer + cold * inner) * wave * (1.0 + 0.8 * pow(noise(vec2(along * 5.0 - uTime * 5.0, seed)), 4.0));
    // What is left at the end: thin pieces, on their right
    c *= mix(1.0, smoothstep(0.02, 0.22, vOwn.x) * smoothstep(0.35, 0.6, noise(vec2(vOwn.y * 11.0, 3.0))), smoothstep(1.56, 1.70, uSince));
    // The cloak only lights up once the sleeve has
    if (cloak) c *= mix(0.2, 1.0, smoothstep(0.12, 0.50, uSince));
    gl_FragColor = vec4(c * uLines * uThrough, 1.0);
  }`;
