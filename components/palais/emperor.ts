import * as THREE from 'three';
import { NIGHT } from '@/lib/palais/night';
import { lathe, merged } from './build';
import * as fx from './effects';
import { HAZE } from './rooms/air';
import { loadPack, picture } from './sculpted';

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

export async function loadGiant(base: string) {
  const [pack, skin, skinN, hands, eye] = await Promise.all([
    loadPack<Meta>(`${base}giant.bin`),
    picture(`${base}emperor-skin.webp`, true),
    picture(`${base}emperor-skin-n.webp`),
    picture(`${base}emperor-hands.webp`, true),
    picture(`${base}emperor-eye.webp`, true)
  ]);
  return { ...pack, skin, skinN, hands, eye };
}

/** How many times taller than anyone else. */
const SCALE = 6.95;
/** How much longer his legs are than those of an ordinary man, before that. */
const SHINS = 0.055;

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
        const s = r * (1 - 0.85 * (i / (c - 1)) ** 2);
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

/** Black lacquer cap, rising in two steps, a band of gold around its brow. Origin at the middle of the skull. */
function cap() {
  const turned = (points: [number, number][]) => lathe(points, 48).scale(1, 1, 1.12).translate(0, 0, -0.008);
  const black = merged(
    turned([[0.09, 0.03], [0.098, 0.05], [0.098, 0.08], [0.092, 0.104], [0.081, 0.11], [0.079, 0.13], [0.08, 0.2], [0.084, 0.25], [0.083, 0.262], [0.07, 0.272], [0.03, 0.276], [0, 0.277]]),
    new THREE.SphereGeometry(0.022, 12, 8).translate(0, 0.273, -0.008)
  );
  const band = merged(
    turned([[0.0965, 0.072], [0.1, 0.076], [0.0995, 0.1], [0.094, 0.104]]),
    turned([[0.0835, 0.252], [0.0855, 0.254], [0.0855, 0.257], [0.0835, 0.259]])
  );
  return { black, band };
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
};

export function createEmperor(a: Giant, high: boolean) {
  const { meta, raw } = a;
  const seen = { value: 0 };
  const breath = { value: 0 };

  /** One lamp, straight above: his shoulders and his lap are golden, his chest and his face stay in the dark. */
  const matter = ({ color, map, normal, key = 1, fill = 1, near = 1, gloss = 0, cloth }: Look) =>
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color(color) }, uMap: { value: map ?? null }, uNormal: { value: normal ?? null }, uSeen: seen, uBreath: breath },
      defines: { ...(map && { MAP: '' }), ...(normal && { BENT: '' }), ...(cloth && { CLOTH: '', [cloth.toUpperCase()]: '' }) },
      vertexShader: /* glsl */ `
        attribute vec2 aLit; uniform float uBreath; varying vec3 vN, vP, vOwn; varying vec2 vUv, vLit;
        void main(){
          vec3 p = position; vLit = vec2(1.0);
          #ifdef CLOTH
            vLit = aLit;
          #endif
          #if defined(ROBE) || defined(COLLAR) || defined(INNER)
            // His chest rises
            p += normal * uBreath * smoothstep(0.78, 0.95, p.y) * smoothstep(0.24, 0.10, abs(p.x)) * smoothstep(-0.50, -0.38, p.z);
          #endif
          #ifdef PANEL
            // Over his knees, never through them
            p += normal * 0.04 * smoothstep(0.08, 0.20, abs(p.x));
          #endif
          vUv = uv; vOwn = p; vN = mat3(modelMatrix) * normal;
          vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vN, vP, vOwn; varying vec2 vUv, vLit; uniform vec3 uColor; uniform float uSeen;
        uniform sampler2D uMap, uNormal; ${HAZE} ${fx.NOISE}
        void main(){
          vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
          if (!gl_FrontFacing) n = -n;
          vec3 c = uColor;
          #ifdef MAP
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
          float top = pow(max(0.0, dot(n, normalize(vec3(0.0, 1.0, 0.16)))), 1.3) * vLit.x;
          vec3 light = lamp * top * ${(key * 2.6).toFixed(2)};
          // The little there is before him; a little more once one stands at his feet
          light += vec3(1.0, 0.52, 0.24) * max(0.0, dot(n, normalize(vec3(-0.25, 0.25, 1.0)))) * vLit.y * (0.045 + ${(0.1 * near).toFixed(2)} * uSeen) * ${fill.toFixed(2)};
          float sheen = pow(1.0 - max(0.0, dot(n, v)), 3.0);
          light += vec3(0.05, 0.12, 0.42) * sheen * 0.35;
          #ifdef CLOTH
            float weave = 0.80 + 0.26 * noise(vOwn.xy * vec2(46.0, 15.0) + vOwn.z * 24.0) + 0.16 * noise(vOwn.xy * 160.0 + vOwn.z * 90.0);
            light *= weave;
          #endif
          #ifdef ROBE
            // The lamp stops at his shoulders: his chest is a dark brown
            float chest = smoothstep(0.285, 0.225, side + 0.04 * noise(vOwn.xy * 14.0)) * smoothstep(1.085, 1.035, y + 0.05 * noise(vOwn.xy * vec2(22.0, 5.0) + 9.0));
            // Down his arms it goes from gold to rust
            light *= mix(vec3(1.0), vec3(0.50, 0.34, 0.30), smoothstep(0.27, 0.46, side));
            light = light * mix(1.0, 0.03, chest) + vec3(0.075, 0.082, 0.090) * chest * vLit.y * (0.75 + 0.5 * noise(vOwn.xy * vec2(60.0, 4.0)));
            c = mix(c, vec3(0.42, 0.33, 0.27), chest);
          #endif
          #ifdef PANEL
            // Across his lap it hangs in full light, strongest where it turns over his knees, and goes out toward its hem
            float mid = smoothstep(0.215, 0.165, abs(vOwn.x - 0.012));
            float hang = 0.16 + 0.34 * smoothstep(0.44, 0.60, y) + 0.75 * smoothstep(0.57, 0.71, y);
            light += lamp * max(0.0, 0.25 + 0.75 * n.z) * hang * mix(0.07, 0.95, mid) * (0.75 + 0.35 * smoothstep(0.02, 0.17, side) * mid);
            light *= mix(0.28, 1.0, mid);
            // A pale thread along its hem, and the lining under it
            c = mix(c, vec3(0.62, 0.40, 0.26), smoothstep(0.60, 0.46, y) * 0.8);
            light *= smoothstep(0.425, 0.435, y);
            light += vec3(0.62, 0.55, 0.42) * smoothstep(0.012, 0.004, abs(y - 0.44)) * (0.25 + 0.75 * mid) * vLit.y;
            light *= 1.0 - 0.35 * smoothstep(0.55, 0.75, noise(vOwn.xy * vec2(7.0, 11.0) + 3.0)) * smoothstep(0.70, 0.5, y);
          #endif
          #ifdef UNDER
            light += vec3(1.0, 0.50, 0.40) * max(0.0, n.z) * 0.10 * smoothstep(0.30, 0.18, side);
          #endif
          #ifdef TAIL
            light += lamp * max(0.0, 0.3 + 0.7 * dot(n, normalize(vec3(sign(vOwn.x) * -0.5, 0.5, 0.7)))) * smoothstep(0.10, 0.62, y) * 0.30;
          #endif
          #ifdef BRACERS
            // Lacquered leather, chased with silver
            float chase = smoothstep(0.62, 0.78, noise(vec2(vUv.x * 26.0, vUv.y * 13.0)) + 0.35 * abs(sin(vUv.y * 40.0)));
            c = mix(c, vec3(0.75, 0.66, 0.62), chase * 0.8);
          #endif
          #if defined(TROUSERS) || defined(BOOTS)
            // Down there the night has him: his legs are blue
            float down = smoothstep(0.74, 0.60, y);
            light = light * (1.0 - 0.93 * down) + vec3(0.022, 0.062, 0.150) * down * (0.25 + 0.75 * max(0.0, n.z)) * (0.35 + 0.65 * vLit.y) * (1.0 + 0.5 * dot(n, vec3(-0.6, 0.0, 0.0)));
          #endif
          #ifdef COLLAR
            // Two fine lines along its edges
            float line = smoothstep(0.10, 0.04, abs(vUv.x - 0.16)) + smoothstep(0.10, 0.04, abs(vUv.x - 0.86));
            c = mix(c, vec3(1.0, 0.55, 0.42), line * 0.9); light += vec3(0.16, 0.09, 0.05) * line;
          #endif
          vec3 h = normalize(v + normalize(vec3(0.0, 1.0, 0.3)));
          c = c * light + lamp * pow(max(0.0, dot(n, h)), 50.0) * vLit.x * ${gloss.toFixed(2)};
          #if defined(BOOTS) || defined(BRACERS)
            c += vec3(0.35, 0.52, 0.85) * pow(max(0.0, dot(n, normalize(v + vec3(-0.5, 0.9, -0.2)))), 26.0) * 0.45;
          #endif
          // He stands out of the haze, wherever one looks at him from
          gl_FragColor = vec4(mix(c, haze(c, vP), 0.42), 1.0);
        }`
    });

  const root = new THREE.Group();
  root.name = 'emperor';
  root.position.set(0, NIGHT.throne.y + SHINS * SCALE, NIGHT.throne.z);
  root.scale.set(SCALE * 0.8, SCALE, SCALE);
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
    panel: { color: AMBER, cloth: 'panel' },
    under: { color: '#8a4a34', cloth: 'under' },
    tailr: { color: '#d98a3c', cloth: 'tail', key: 0.4 },
    taill: { color: '#d98a3c', cloth: 'tail', key: 0.4 },
    trousers: { color: '#9fb4c8', cloth: 'trousers', key: 0.22 },
    boots: { color: '#8fa6bf', cloth: 'boots' },
    bracers: { color: '#14100f', cloth: 'bracers', gloss: 0.35 },
    inner: { color: '#120b10', cloth: 'inner', key: 0.4 },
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
    if (name === 'panel') o.layers.set(1);
  }
  const skin = matter({ map: a.hands, color: '#e8c7ae', key: 0.55 });
  for (const h of ['hand_l', 'hand_r'] as const) add(piece(h), skin);

  const neck = new THREE.Group();
  neck.position.set(...meta.neck);
  neck.quaternion.set(...meta.nod);
  neck.scale.set(1.5, 1.29, 1.25);
  const head = new THREE.Group();
  neck.add(head);
  root.add(neck);
  add(piece('head'), matter({ map: a.skin, normal: a.skinN, color: '#e6bfa4', key: 0.12, fill: 0.5, near: 6 }), head);
  add(hairs(a, high ? 1 : 3), matter({ color: '#0d0a0a', key: 0.4, gloss: 0.04 }), head);
  const { black, band } = cap();
  const hat = new THREE.Group();
  hat.position.y = meta.eyes[0][1] + 0.05;
  hat.scale.set(0.86, 0.62, 0.98);
  head.add(hat);
  add(black, matter({ color: '#0a0a10', key: 0.25, gloss: 0.2 }), hat);
  add(band, matter({ color: '#e6b94a', key: 0.8, fill: 3, gloss: 0.3 }), hat);
  const eyeball = piece('eye');
  const iris = matter({ map: a.eye, color: '#ffffff', key: 0.3, fill: 1.6, gloss: 0.3 });
  const eyes = meta.eyes.map((at) => {
    const e = add(eyeball, iris, head);
    e.position.set(...at);
    return e;
  });

  const look = { x: 0, y: 0 };
  let last = 0;
  return {
    root,
    /** @param close 0..1: one stands at his feet, and he looks down @param gaze where the visitor points */
    update(t: number, close: number, gaze: { x: number; y: number }) {
      const dt = THREE.MathUtils.clamp(t - last, 0.001, 0.05);
      last = t;
      seen.value = close;
      // Slowly: he is ten metres tall
      const air = Math.sin(t * 0.8);
      breath.value = air * 0.0045;
      look.x = THREE.MathUtils.damp(look.x, gaze.x * close, 1.6, dt);
      look.y = THREE.MathUtils.damp(look.y, gaze.y * close, 1.6, dt);
      head.rotation.set(0.10 + 0.12 * close - look.y * 0.07 + air * 0.004, look.x * 0.2, 0, 'YXZ');
      for (const e of eyes) e.rotation.set(0.10 + 0.14 * close - look.y * 0.08, THREE.MathUtils.clamp(gaze.x * close - look.x, -1, 1) * 0.3 + look.x * 0.12, 0);
    }
  };
}
export type Emperor = ReturnType<typeof createEmperor>;
