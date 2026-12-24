import * as THREE from 'three';
import { NIGHT } from '@/lib/palais/night';
import { fetchTied } from '@/lib/palais/unpack';
import { lathe, merged } from './build';
import type { DragonArt } from './dragon';
import * as fx from './effects';
import { HAZE } from './rooms/air';
import { picture } from './sculpted';

/**
 * The emperor: a giant on his seat, elbows wide and fists on his knees, a single
 * lamp far above him. His face, and his amber clothes simulated as real cloth,
 * come from Blender (tools/palais/emperor), with how much of that lamp each of
 * their points sees. He breathes, and his eyes follow the visitor.
 *
 * Units: metres for a man of ordinary height; +z forward, feet at the origin.
 */
type Meta = {
  unit: number;
  neck: [number, number, number];
  nod: [number, number, number, number];
  eyes: [[number, number, number], [number, number, number]];
} & Record<Piece, { uv: [u: number, v: number, w: number, h: number] }>;
const CLOTHES = ['robe', 'panel', 'under', 'tailr', 'taill', 'trousers', 'boots', 'bracers', 'inner', 'collar'] as const;
type Piece = (typeof CLOTHES)[number] | 'hand_l' | 'hand_r' | 'head' | 'eye';

export type Giant = Awaited<ReturnType<typeof loadGiant>>;

export async function loadGiant(base: string, high: boolean) {
  const [pack, skin, skinN, hands, eye] = await Promise.all([
    fetchTied<Meta>(`${base}giant.bin`),
    picture(`${base}emperor-skin.webp`, true),
    picture(`${base}emperor-skin${high ? '' : '-low'}-n.webp`),
    picture(`${base}emperor-hands.webp`, true),
    picture(`${base}emperor-eye.webp`, true)
  ]);
  return { ...pack, skin, skinN, hands, eye };
}

/** How many times taller than anyone else. */
const SCALE = 6.95;
/** How much longer his legs are than those of an ordinary man, before that. */
const SHINS = 0.055;

/** From afar he looms: how much broader and taller the film shows him than he is to whoever stands at his feet. */
const LOOMS = [0.08, 0.065] as const;
/** How high the soles of his boots were before his legs were lengthened: where he is measured from. */
const feet = (tall: number) => NIGHT.throne.y + SHINS * tall;

/** Beard, brows and hair: strands stored as lines, rounded here. `every`: keep one in so many. */
function hairs({ meta, raw }: Giant, every: number) {
  const pts = Float32Array.from(raw('hair_co'), (x) => x * meta.unit);
  const radius = raw('hair_r');
  const kept: [from: number, count: number, radius: number][] = [];
  let from = 0;
  raw('hair_n').forEach((c, i) => {
    if (i % every === 0) kept.push([from, c, radius[i]! * 1e-6 * Math.sqrt(every)]);
    from += c;
  });
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const [p, along, a, b] = Array.from({ length: 4 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  const point = (i: number, out: THREE.Vector3) => out.fromArray(pts, i * 3);
  for (const [first, c, r] of kept)
    for (let i = 0; i < c; i++) {
      point(first + Math.min(c - 1, i + 1), along).sub(point(first + Math.max(0, i - 1), p)).normalize();
      a.set(1, 0, 0).addScaledVector(along, -along.x).normalize();
      b.crossVectors(along, a);
      point(first + i, p);
      const v = pos.length / 3;
      if (i) for (let j = 0; j < 3; j++) idx.push(v - 3 + j, v - 3 + ((j + 1) % 3), v + ((j + 1) % 3), v - 3 + j, v + ((j + 1) % 3), v + j);
      for (let j = 0; j < 3; j++) {
        const [x, y] = [Math.cos(j * 2.0944), Math.sin(j * 2.0944)];
        const s = r * (1 - 0.97 * (i / (c - 1)) ** 2);
        for (const d of [0, 1, 2]) {
          const o = a.getComponent(d) * x + b.getComponent(d) * y;
          nor.push(o);
          pos.push(p.getComponent(d) + o * s);
        }
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  return g;
}

/** Black lacquer cap: it holds the skull down to the brow, then rises in a dome; two thin pale rings. Origin at the middle of the skull. */
function cap() {
  const turned = (points: [number, number][]) =>
    lathe(new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(points.length * 3).map((q) => [Math.max(0, q.x), q.y]), 48)
      .scale(1, 1, 1.12)
      .translate(0, 0, -0.008);
  const black = merged(
    turned([[0.092, -0.005], [0.102, 0.02], [0.106, 0.05], [0.103, 0.078], [0.094, 0.098]]),
    turned([[0.09, 0.126], [0.0885, 0.16], [0.0885, 0.195], [0.087, 0.224], [0.082, 0.25], [0.071, 0.272], [0.052, 0.288], [0.028, 0.297], [0, 0.3]])
  );
  const rings = merged(
    turned([[0.094, 0.097], [0.0995, 0.0985], [0.1005, 0.104], [0.0985, 0.1095], [0.0955, 0.1115], [0.0985, 0.1135], [0.0998, 0.119], [0.0985, 0.1245], [0.092, 0.127]]),
    turned([[0.086, 0.224], [0.0895, 0.227], [0.0893, 0.234], [0.0845, 0.238]])
  );
  return { black, rings };
}

type Look = {
  color: string;
  map?: THREE.Texture;
  normal?: THREE.Texture;
  /** How much of the light far above it takes, and of the little there is before him. */
  key?: number;
  fill?: number;
  /** How much more of it once one stands at his feet. */
  near?: number;
  /** How much it shines. */
  gloss?: number;
  /** Woven, and it knows how much of the lamp it sees. */
  cloth?: 'robe' | 'panel' | 'under' | 'tail' | 'trousers' | 'boots' | 'bracers' | 'inner' | 'collar';
  /** What of his head. */
  head?: 'dome' | 'ring' | 'face' | 'eye';
};

/** @param still without motion: he does not breathe */
export function createEmperor(a: Giant, high: boolean, art: DragonArt, still = false) {
  const { meta, raw } = a;
  const seen = { value: 0 };
  const breath = { value: 0 };
  const woven = new THREE.CanvasTexture(art.round);
  woven.anisotropy = 4;

  /** One lamp, straight above: his shoulders and his lap are golden, his chest and his face stay in the dark. */
  const matter = ({ color, map, normal, key = 1, fill = 1, near = 1, gloss = 0, cloth, head }: Look) =>
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color(color) }, uMap: { value: map ?? null }, uNormal: { value: normal ?? null }, uSeen: seen, uBreath: breath },
      defines: { ...(map && { MAP: '' }), ...(normal && { BENT: '' }), ...(cloth && { CLOTH: '', [cloth.toUpperCase()]: '' }), ...(head && { [head.toUpperCase()]: '' }) },
      vertexShader: /* glsl */ `
        attribute vec2 aLit; uniform float uBreath; varying vec3 vN, vP, vOwn, vGlint; varying vec2 vUv, vLit;
        void main(){
          vec3 p = position; vLit = vec2(1.0);
          #ifdef CLOTH
            vLit = aLit;
          #endif
          #if defined(ROBE) || defined(COLLAR) || defined(INNER)
            // His chest rises
            p += normal * uBreath * smoothstep(0.78, 0.95, p.y) * (1.0 - smoothstep(0.10, 0.24, abs(p.x))) * smoothstep(-0.50, -0.38, p.z);
          #endif
          vUv = uv; vOwn = p; vN = mat3(modelMatrix) * normal;
          vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz;
          #ifdef EYE
            // Where the bulge of his eye mirrors the lit silk, wherever he looks
            vec3 at = modelMatrix[3].xyz;
            vGlint = normalize(transpose(mat3(modelMatrix)) * normalize(normalize(cameraPosition - at) + normalize(vec3(-0.60, -0.22, 0.77))));
          #endif
          vec4 q = viewMatrix * w; gl_Position = projectionMatrix * q;
          #ifndef BOOTS
            // As deep as the end of the stairs, and nearly flat there: what stands before him hides him, the mist that lies on his dais passes behind him
            q.xyz *= (cameraPosition.z + ${(0.41 - NIGHT.upper.to).toFixed(2)} - 0.13 * (w.z + ${(-NIGHT.throne.z).toFixed(1)})) / (cameraPosition.z - w.z);
            q = projectionMatrix * q; gl_Position.z = q.z / q.w * gl_Position.w;
          #endif
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vN, vP, vOwn, vGlint; varying vec2 vUv, vLit; uniform vec3 uColor; uniform float uSeen;
        uniform sampler2D uMap, uNormal; ${HAZE} ${fx.NOISE}
        // A crease: sharp on one side, soft on the other
        float crush(float f, float wide){ return smoothstep(0.0, 0.32 * wide, f) * (1.0 - smoothstep(0.36 * wide, wide, f)); }
        #ifdef PANEL
          float thread(vec2 q){ vec4 t = texture2D(uMap, q); return t.r * t.a * step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0); }
        #endif
        void main(){
          vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
          if (!gl_FrontFacing) n = -n;
          vec3 c = uColor;
          #if defined(MAP) && !defined(PANEL)
            c *= texture2D(uMap, vUv).rgb;
          #endif
          #ifdef BENT
            vec3 b = texture2D(uNormal, vUv).xyz * 2.0 - 1.0;
            vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vUv), uy = dFdy(vUv);
            float det = ux.x * uy.y - uy.x * ux.y;
            vec3 t = normalize((dx * uy.y - dy * ux.y) * sign(det) + 1e-7), s = normalize((dy * ux.x - dx * uy.x) * sign(det) + 1e-7);
            n = normalize(n + t * b.x + s * b.y);
          #endif
          vec3 lamp = vec3(1.0, 0.80, 0.26);
          float y = vOwn.y, side = abs(vOwn.x);
          // He stands out of the haze, wherever one looks at him from: his feet less than his shoulders
          float far = mix(0.50, 0.28, smoothstep(0.35, 0.75, (vP.y - ${feet(SCALE).toFixed(3)}) / ${SCALE.toFixed(2)}));
          float top = pow(max(0.0, dot(n, normalize(vec3(0.0, 1.0, 0.16)))), 1.3) * vLit.x;
          vec3 light = lamp * top * ${(key * 2.6).toFixed(2)};
          // The little there is before him; a little more once one stands at his feet
          light += vec3(1.0, 0.52, 0.24) * max(0.0, dot(n, normalize(vec3(-0.25, 0.25, 1.0)))) * vLit.y * (0.045 + ${(0.1 * near).toFixed(2)} * uSeen) * ${fill.toFixed(2)};
          float sheen = pow(clamp(1.0 - dot(n, v), 0.0, 1.0), 3.0);
          #if defined(ROBE) || defined(PANEL)
            sheen *= 0.35;
          #endif
          light += vec3(0.05, 0.12, 0.42) * sheen * 0.35;
          #ifdef CLOTH
            float weave = 0.80 + 0.26 * noise(vOwn.xy * vec2(46.0, 15.0) + vOwn.z * 24.0) + 0.16 * noise(vOwn.xy * 160.0 + vOwn.z * 90.0);
            light *= weave;
          #endif
          #ifdef ROBE
            // The lamp stops at his shoulders: his chest is a dark brown
            float chest = (1.0 - smoothstep(0.225, 0.285, side + 0.04 * noise(vOwn.xy * 14.0))) * (1.0 - smoothstep(1.02, 1.10, y + 0.07 * noise(vOwn.xy * vec2(24.0, 4.0) + 9.0)));
            // Down his arms it goes from gold to orange. One brown crease crosses the upper arm, others spread from the bend of the elbow
            light *= mix(vec3(1.0), vec3(0.60, 0.40 + 0.06 * uSeen, 0.22), smoothstep(0.20, 0.42, side));
            vec2 arm = vec2(side, y) - vec2(0.175, 1.055), bend = vec2(side, y) - vec2(0.395, 0.835);
            float own = sign(vOwn.x), turn = atan(bend.y, bend.x);
            float ray = fract(turn * 2.05 + 0.5 * noise(vec2(length(bend) * 16.0, turn * 2.0 + own * 7.0)) - 0.25 + 0.12 * own);
            float over = dot(arm, vec2(0.874, -0.485)) - 0.105 - 0.015 * own + 0.35 * dot(arm, vec2(0.485, 0.874)) + 0.03 * noise(arm * 30.0 + own * 5.0);
            float crease = max(crush(ray, 0.70) * (1.0 - smoothstep(1.85, 2.10, turn)), crush(over, 0.062)) * smoothstep(0.20, 0.26, side);
            light *= 1.0 + 0.35 * smoothstep(0.72, 0.96, ray) * smoothstep(0.26, 0.36, side);
            // One fold of it, right of the middle, is warmer
            float warm = smoothstep(-0.01, 0.04, vOwn.x) * (1.0 - smoothstep(0.120, 0.150, vOwn.x));
            light = light * mix(1.0, 0.03, chest) + mix(vec3(0.145, 0.122, 0.105), vec3(0.115, 0.090, 0.050), uSeen) * mix(vec3(1.0), vec3(1.75, 1.45, 1.10), warm) * chest * vLit.y * (0.70 + 0.6 * noise(vOwn.xy * vec2(36.0, 3.0)));
            c = mix(c, vec3(0.42, 0.33, 0.27), chest);
          #endif
          #ifdef PANEL
            // Across his lap it hangs in full light between two darker folds: gold where it turns over his knees, longest along each of them, then orange, then rust in its own shade; its hem comes out of it a little
            float off = abs(vOwn.x - 0.028) + 0.050 * (noise(vec2(y * 8.0, sign(vOwn.x) * 3.0 + 7.0)) - 0.5);
            float mid = 1.0 - smoothstep(0.166, 0.218, off), crest = 1.0 - smoothstep(0.004, 0.022, abs(off - 0.166)), low = y + 0.030 * smoothstep(0.07, 0.14, off);
            float hang = 0.26 - 0.08 * smoothstep(0.44, 0.51, y) + 0.51 * smoothstep(0.54, 0.635, low) + 0.96 * smoothstep(0.625, 0.735, low);
            light = light * mix(0.25, 1.0, mid) * smoothstep(0.40, 0.70, low) + lamp * max(0.0, 0.25 + 0.75 * n.z) * hang * (mix(0.04 + 0.12 * noise(vec2(vOwn.x * 42.0, y * 3.0)), 0.94, mid) + 0.15 * crest);
            light *= 1.0 + mix(0.5, 0.9, uSeen) * n.x;
            light *= 1.0 - 0.30 * smoothstep(0.55, 0.75, noise(vOwn.xy * vec2(7.0, 11.0) + 3.0)) * (1.0 - smoothstep(0.5, 0.70, y));
            // A pale thread along its hem
            float edge = (1.0 - smoothstep(0.006, 0.015, abs(vUv.y - 0.007))) * (0.30 + 0.70 * mid);
            c = mix(mix(vec3(0.84, 0.325, 0.060), vec3(0.96, 0.38, 0.007), smoothstep(0.42, 0.62, y)), vec3(0.85, 0.40, 0.12), edge);
            light += 0.28 * edge;
            far = mix(0.26, 0.18 - 0.08 * smoothstep(0.45, 0.62, y), mid);
            // A dragon is woven in it, in darker gold: one only makes it out from his feet
            vec2 q = (vUv - vec2(0.515, 0.150)) / vec2(0.395, 0.250) + 0.5;
            light *= 1.0 + mix(0.08, 0.60, uSeen) * (1.6 * (thread(q) - thread(q + vec2(0.0, 0.008))) - 0.75 * thread(q));
          #endif
          #ifdef UNDER
            // In the shade of the first, and it melts into the haze
            float left = smoothstep(0.30, 0.42, y);
            light = (0.4 * light + (0.14 + 0.07 * uSeen) * max(0.0, n.z) * (1.0 + 1.1 * n.x) * (0.70 + 0.6 * noise(vec2(vOwn.x * 15.0 + 4.0, y * 3.0))) * (1.0 - smoothstep(0.18, 0.34, side))) * left;
            far = mix(1.0, 0.36, left);
          #endif
          #ifdef TAIL
            // Brown: the lamp only finds the folds that turn outward where they leave his thighs. The broad one is creased across, dark above the crease and with one bright edge below
            float broad = step(vOwn.x, 0.0), below = vUv.y - mix(0.10, 0.30 + 0.18 * vUv.x, broad);
            float ridge = pow(max(0.0, dot(n, normalize(vec3(sign(vOwn.x) * 0.75, 0.35, 0.55)))), 4.0) * mix(1.35 - 0.8 * broad * vUv.x, mix(0.30 * broad, 0.80, uSeen), smoothstep(-0.12, 0.02, below));
            ridge += 0.6 * broad * vUv.x * smoothstep(0.0, 0.03, below) * (1.0 - smoothstep(0.03, 0.12, below));
            light = vec3(0.15, 0.16, 0.16) * (1.0 - 0.4 * uSeen) + lamp * ((0.14 + 0.72 * noise(vec2(side * 12.0, y * 6.0))) * ridge * mix(0.35, 1.0, vLit.y) + 0.5 * (1.0 - broad) * smoothstep(0.01, 0.08, vUv.y) * (1.0 - smoothstep(-0.02, 0.08, below)));
            light *= weave * (1.0 - 0.7 * broad * smoothstep(-0.14, -0.04, below) * (1.0 - smoothstep(-0.02, 0.015, below))) * smoothstep(-0.05, 0.40, y);
            far = mix(1.0, 0.25, smoothstep(-0.06, 0.18, y) * mix(1.0 - 0.6 * smoothstep(0.0, 0.10, below), 1.0, max(broad, uSeen)));
          #endif
          #ifdef BRACERS
            // Lacquered leather, laced with silver. Never thinner than a pixel: far away it grows dim, it does not come and go
            vec2 knot = vUv.x * 7.0 + vec2(1.4, -1.4) * vUv.y, thin = max(vec2(0.06), 1.4 * fwidth(knot));
            vec2 lace = (1.0 - smoothstep(0.5 * thin, 1.5 * thin, abs(fract(knot) - 0.5))) * 0.06 / thin;
            float rim = max(0.035, 1.4 * fwidth(vUv.y));
            float chase = (1.0 - smoothstep(0.5 * rim, 1.5 * rim, min(abs(vUv.y - 0.10), abs(vUv.y - 0.90)))) * 0.035 / rim;
            chase = max(chase, max(lace.x, lace.y) * step(0.10, vUv.y) * step(vUv.y, 0.90));
          #endif
          #if defined(TROUSERS) || defined(BOOTS)
            // Down there the night has him: his legs are blue
            float down = 1.0 - smoothstep(0.60, 0.74, y);
            #ifdef TROUSERS
              vec3 night = vec3(0.044, 0.130, 0.365);
            #else
              vec3 night = vec3(0.040, 0.095, 0.210);
            #endif
            light = light * vec3(1.0, 0.88, 1.6) * (1.0 - 0.95 * down) + night * down * (0.25 + 0.75 * max(0.0, n.z)) * (0.35 + 0.65 * vLit.y) * (1.0 + 0.5 * dot(n, vec3(-0.6, 0.0, 0.0)));
            light *= 0.70 + 0.45 * noise(vec2(vOwn.x * 60.0, y * 7.0));
            #ifdef TROUSERS
              // From close, silk that falls straight from his knees: long folds, dark between them; the gold above runs down the first of them
              float f = fract(side * 26.0 + 0.55 * noise(vec2(side * 9.0, y * 3.2)) + 0.12 * sin(y * 17.0)), fold = smoothstep(0.0, 0.30, f) * (1.0 - smoothstep(0.42, 1.0, f));
              light = mix(light, vec3(0.022, 0.058, 0.150) * down * (0.16 + 1.5 * fold * fold) * (0.45 + 0.55 * max(0.0, n.z)) * (0.4 + 0.6 * vLit.y) + lamp * top * 0.40 + vec3(0.55, 0.20, 0.045) * fold * fold * smoothstep(0.50, 0.72, y) * (0.25 + 0.75 * max(0.0, dot(n, normalize(vec3(-sign(vOwn.x), 0.4, 0.6))))), uSeen);
              far = mix(far, 0.16, uSeen);
            #endif
          #endif
          #ifdef COLLAR
            // One wide gold edge, never thinner than a pixel; what shows inside it, and its back, are wine red
            float wide = max(0.05, fwidth(vUv.x)), to = 0.25 + max(wide, 0.21 + 0.12 * smoothstep(0.45, 0.80, vUv.y));
            float from = clamp((vUv.x - 0.25) / wide + 0.5, 0.0, 1.0), line = from * clamp((to - vUv.x) / wide + 0.5, 0.0, 1.0);
            float red = gl_FrontFacing ? 1.0 - from : 1.0;
            c = mix(mix(c, vec3(1.0, 0.62, 0.08), line), vec3(0.30, 0.035, 0.03), red);
            light += vec3(0.75, 0.62, 0.45) * line * (1.0 - red) + 0.35 * red;
          #endif
          #ifdef INNER
            light += 0.35;
          #endif
          #ifdef FACE
            // The gold of his lap lights him from below, most when one stands at his feet; his brow is under the cap
            float under = max(0.0, dot(n, normalize(vec3(0.0, -0.75, 0.66))));
            light += under * under * mix(vec3(0.035, 0.020, 0.009), vec3(1.10, 1.05, 0.70), uSeen);
            light *= mix(0.35, 1.0, 1.0 - smoothstep(0.045, 0.10, y));
          #endif
          vec3 half_ = normalize(v + normalize(vec3(0.0, 1.0, 0.3)));
          c = c * light + lamp * pow(max(0.0, dot(n, half_)), 50.0) * vLit.x * ${gloss.toFixed(2)};
          #if defined(BOOTS) || defined(BRACERS)
            c += vec3(0.35, 0.52, 0.85) * pow(max(0.0, dot(n, normalize(v + vec3(-0.5, 0.9, -0.2)))), 26.0) * 0.30;
          #endif
          #ifdef BRACERS
            c += vec3(0.13, 0.105, 0.10) * chase * (0.4 + 0.6 * max(0.0, n.y + 0.4));
          #endif
          #ifdef TROUSERS
            // The mist climbs along his legs
            c = mix(c, vec3(0.040, 0.105, 0.400), 0.32 * (1.0 - 0.6 * uSeen) * (1.0 - smoothstep(0.18, 0.55, y)));
          #endif
          #ifdef BOOTS
            c += vec3(0.20, 0.28, 0.37) * smoothstep(0.10, 0.17, vOwn.z) * max(0.0, n.y);
          #endif
          #ifdef FACE
            c += vec3(0.030, 0.005, 0.014) * (1.0 - smoothstep(-0.06, 0.05, y)) * smoothstep(0.02, 0.09, vOwn.z) * (1.0 - uSeen);
          #endif
          #ifdef EYE
            // Never smaller than a pixel: far away it grows dim, it does not come and go
            float point = max(0.0018, fwidth(vOwn.x));
            c += vec3(0.42, 0.48, 0.60) * sqrt(0.0018 / point) * (1.0 - smoothstep(0.2 * point, point, length(vOwn.xy - vGlint.xy * 0.0085))) * step(0.0, vOwn.z) * uSeen;
          #endif
          #ifdef DOME
            // The lamp is right above him
            c += vec3(0.16, 0.17, 0.09) * smoothstep(0.55, 0.95, n.y);
          #endif
          #ifdef RING
            // Polished: it sends back the gold of his lap
            c += uColor * vec3(0.70, 0.54, 0.17) * mix(1.7, 0.9, uSeen) * pow(max(0.0, dot(n, normalize(vec3(0.0, -0.25, 1.0)))), 2.0);
          #endif
          #if defined(ROBE) || defined(PANEL) || defined(TAIL)
            // Gold stays gold: past a certain light it would turn to cream
            c /= pow(1.0 + pow(max(0.0, c.r) / 1.5, 4.0), 0.25);
            #ifdef ROBE
              c *= mix(vec3(1.0), vec3(0.20, 0.23, 0.26), crease);
            #endif
          #elif defined(COLLAR)
            c /= pow(1.0 + pow(max(0.0, c.r) / 0.9, 4.0), 0.25);
          #endif
          gl_FragColor = vec4(mix(c, haze(c, vP), far), 1.0);
        }`
    });

  const root = new THREE.Group();
  root.name = 'emperor';
  root.position.z = NIGHT.throne.z;
  const piece = (name: Piece) => {
    const g = new THREE.BufferGeometry();
    const [u, v, w, h] = meta[name].uv;
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(raw(`${name}_p`), (x) => x * meta.unit), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(raw(`${name}_n`), (x) => x / 127), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(raw(`${name}_t`), (x, i) => (x / 65535) * (i % 2 ? h : w) + (i % 2 ? v : u)), 2));
    g.setIndex(Array.from(raw(`${name}_i`)));
    return g;
  };
  const add = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = root) => {
    const o = new THREE.Mesh(g, m);
    to.add(o);
    return o;
  };

  const AMBER = '#ffac22';
  const looks: Record<(typeof CLOTHES)[number], Look> = {
    robe: { color: AMBER, cloth: 'robe' },
    panel: { color: AMBER, cloth: 'panel', map: woven },
    under: { color: '#a5623a', cloth: 'under' },
    tailr: { color: '#c88a62', cloth: 'tail' },
    taill: { color: '#c88a62', cloth: 'tail' },
    trousers: { color: '#cdbfae', cloth: 'trousers', key: 0.38 },
    boots: { color: '#8fa6bf', cloth: 'boots' },
    bracers: { color: '#14100f', cloth: 'bracers', gloss: 0.35 },
    inner: { color: '#4a1210', cloth: 'inner', key: 0.6 },
    collar: { color: '#6b3a1c', cloth: 'collar', key: 0.8 }
  };
  for (const name of CLOTHES) {
    const g = piece(name);
    if (name === 'trousers' || name === 'boots' || name.startsWith('tail')) {
      // Down to his boots, which keep their shape
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - SHINS * THREE.MathUtils.clamp((0.5 - p.getY(i)) / 0.36, 0, 1));
    }
    g.setAttribute('aLit', new THREE.BufferAttribute(Float32Array.from(raw(`${name}_l`), (x) => x / 255), 2));
    const o = add(g, matter(looks[name]));
    // The black stone only sends back the gold of his arms
    if (name === 'panel' || name.startsWith('tail')) o.layers.set(1);
  }
  const skin = matter({ map: a.hands, color: '#e8c7ae', key: 0.55 });
  for (const h of ['hand_l', 'hand_r'] as const) add(piece(h), skin);

  const neck = new THREE.Group();
  neck.position.set(...meta.neck);
  neck.quaternion.set(...meta.nod);
  neck.scale.set(1.4, 1.29, 1.25);
  const head = new THREE.Group();
  neck.add(head);
  root.add(neck);
  add(piece('head'), matter({ map: a.skin, normal: a.skinN, color: '#e6bfa4', key: 0.12, fill: 0.25, near: 3, head: 'face' }), head);
  add(hairs(a, high ? 1 : 3), matter({ color: '#1b110c', key: 0.85, gloss: 0.16 }), head);
  const { black, rings } = cap();
  const hat = new THREE.Group();
  hat.position.y = meta.eyes[0][1] + 0.05;
  hat.scale.set(0.86, 0.62, 0.98);
  hat.rotation.x = -0.12;
  head.add(hat);
  add(black, matter({ color: '#07070b', key: 0.25, gloss: 0.2, head: 'dome' }), hat);
  add(rings, matter({ color: '#b5cdee', key: 0.8, fill: 1.2, gloss: 0.3, head: 'ring' }), hat);
  const eyeball = piece('eye');
  const iris = matter({ map: a.eye, color: '#ffffff', key: 0.3, fill: 1.1, gloss: 0.3, head: 'eye' });
  const eyes = meta.eyes.map((at) => {
    const e = add(eyeball, iris, head);
    e.position.set(...at);
    return e;
  });

  // What the black floor of the hall gives back of him
  const given: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o.layers.isEnabled(0)) given.push(o);
  });
  let mirrored = true;
  const look = { x: 0, y: 0 };
  let last = 0;
  return {
    root,
    /** @param close 0..1: one stands at his feet, and he looks down @param gaze where the visitor points @param turned the film draws his reflection itself: see `ringOfFire` */
    update(t: number, close: number, gaze: { x: number; y: number }, turned = false) {
      if (mirrored === turned) {
        mirrored = !turned;
        for (const o of given) o.layers.set(turned ? 1 : 0);
      }
      const dt = THREE.MathUtils.clamp(t - last, 0.001, 0.05);
      last = t;
      seen.value = close;
      const [wide, tall] = LOOMS.map((k) => SCALE * (1 + k * (1 - close))) as [number, number];
      root.scale.set(wide * 0.86, tall, tall);
      root.position.y = feet(tall);
      // Slowly: he is ten metres tall
      const air = still ? 0 : Math.sin(t * 0.8);
      breath.value = air * 0.0045;
      look.x = THREE.MathUtils.damp(look.x, gaze.x * close, 1.6, dt);
      look.y = THREE.MathUtils.damp(look.y, gaze.y * close, 1.6, dt);
      head.rotation.set(0.10 + 0.12 * close - look.y * 0.07 + air * 0.004, look.x * 0.2, 0, 'YXZ');
      for (const e of eyes) e.rotation.set(0.10 + 0.14 * close - look.y * 0.08, THREE.MathUtils.clamp(gaze.x * close - look.x, -1, 1) * 0.3 + look.x * 0.12, 0);
    }
  };
}
export type Emperor = ReturnType<typeof createEmperor>;
