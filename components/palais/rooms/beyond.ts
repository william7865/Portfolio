import * as THREE from 'three';
import { TERRACE as P } from '@/lib/palais/rooms';
import { merged, mat4, Pile } from '../build';
import { taper, type DragonArt } from '../dragon';
import * as fx from '../effects';
import { AT_HIS_FEET } from './air';

/**
 * Behind the giant's pavilion: what the night lets one guess of the rest of the palace. A long eave on the left, a roof
 * that comes down on the right, a smaller one far behind, the moon on the ends of their tiles; two great hangings; masts
 * with bracketed heads. In the film they are only shapes, and a few tiles that shine near a pillar. From the foot of the
 * stairs one makes out their rafters and their lattices, and a few windows where someone is still awake.
 */

/** Tiles in a metre of roof. */
const TILES = 2.1;

type Line = readonly (readonly [x: number, y: number])[];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** How much of a comb of teeth covers a pixel: `duty` of each unit is tooth. Never flickers, however far. */
export const COMB = /* glsl */ `
  float comb(float x, float duty){
    float w = max(fwidth(x), 1e-4);
    vec2 p = vec2(x - 0.5 * w, x + 0.5 * w), n = floor(p) * duty + min(fract(p), vec2(duty));
    return clamp((n.y - n.x) / w, 0.0, 1.0);
  }
  float band(float x, float a, float b){ float w = max(fwidth(x), 1e-4); return clamp((x - a) / w + 0.5, 0.0, 1.0) * clamp((b - x) / w + 0.5, 0.0, 1.0); }`;

/**
 * A building in the dark, seen from under its eave. `aAt`: metres along it, metres below the edge of its roof.
 * `tall`: how high it is; it is then drawn smaller where it goes away. Without, it has no foot: it drowns in the mist.
 * `shines`: between how many metres along it the film has its tiles shine. `afar`: the grey blue it is in the film.
 */
function building(edge: Line, foot: Line, z: number, { moon, tone, afar = tone, awake = 0, tall, shines = [-2, -1] }: { moon: number; tone: [number, number, number]; afar?: [number, number, number]; awake?: number; tall?: number; shines?: [from: number, to: number] }) {
  const [nu, nv] = [48, 6];
  const at = (l: Line, x: number) => {
    let i = 0;
    while (i < l.length - 2 && x > l[i + 1]![0]) i++;
    const [[ax, ay], [bx, by]] = [l[i]!, l[i + 1]!];
    return ay + ((by - ay) * (x - ax)) / (bx - ax);
  };
  const [from, to] = [edge[0]![0], edge.at(-1)![0]];
  const g = new THREE.PlaneGeometry(1, 1, nu, nv);
  const p = g.getAttribute('position');
  const where = new Float32Array(p.count * 2);
  let along = 0;
  /** One for each tile: where its end is, and how large. */
  const ends: THREE.Matrix4[] = [];
  for (let i = 0; i <= nu; i++) {
    const x = from + ((to - from) * i) / nu;
    const [top, low] = [at(edge, x), at(foot, x)];
    const scale = tall ? (top - low) / tall : 1;
    if (i) {
      const [dx, dy] = [(to - from) / nu, top - at(edge, x - (to - from) / nu)];
      const next = along + Math.hypot(dx, dy) / scale;
      for (let k = Math.ceil(along * TILES - 0.5); (k + 0.5) / TILES < next; k++) {
        const t = ((k + 0.5) / TILES - along) / (next - along) - 1;
        ends.push(mat4(x + dx * t, top + dy * t - 0.03, z - 0.02, 0, scale, 0, Math.atan2(dy, dx)));
      }
      along = next;
    }
    for (let j = 0; j <= nv; j++) {
      const k = j * (nu + 1) + i;
      const y = top + ((low - top) * j) / nv;
      p.setXYZ(k, x, y, z);
      where.set([along, (top - y) / scale], k * 2);
    }
  }
  g.setAttribute('aAt', new THREE.BufferAttribute(where, 2));
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uTime: fx.time, uTone: { value: new THREE.Vector3(...tone) }, uAfar: { value: new THREE.Vector3(...afar) }, uMoon: { value: moon }, uAwake: { value: awake }, uShines: { value: new THREE.Vector2(...shines) } },
      vertexShader: `attribute vec2 aAt; varying vec2 vAt; varying vec3 vP; void main(){ vAt = aAt; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vAt; varying vec3 vP; uniform float uTime, uMoon, uAwake; uniform vec3 uTone, uAfar; uniform vec2 uShines; ${fx.NOISE} ${COMB} ${AT_HIS_FEET}
        void main(){
          float s = vAt.x, d = vAt.y, near = atHisFeet();
          // The ends of the tiles, one by one, where the moon comes between two clouds
          vec2 end = vec2((fract(s * ${TILES}) - 0.5) / ${TILES}, d - 0.17); float px = max(fwidth(d), fwidth(s));
          float tiles = mix(1.0 - smoothstep(0.13 - 0.6 * px, 0.13 + 0.6 * px, length(end)), comb(s * ${TILES} - 0.225, 0.55) * band(d, 0.04, 0.29) * 0.9, smoothstep(0.07, 0.12, px));
          float seen = mix(0.35, 0.10, near) + 0.95 * smoothstep(0.30, 0.75, noise(vec2(s * 0.22, uTime * 0.05 + vP.z)));
          // Under the eave, two rows of rafters, a painted beam, brackets, then posts and lattices
          float under = 1.0 - smoothstep(2.3, 2.5, d);
          float rafters = comb(s * 1.35 + d * 0.32, 0.46);
          float ends = comb(s * 1.35 + 0.05, 0.40) * band(d, 0.46, 0.78);
          float beam = band(d, 2.45, 3.05);
          float lozenge = comb(s * 0.62, 0.5) * band(d, 2.58, 2.92);
          float q = abs(fract(s / 1.55) - 0.5) * 1.55;
          // Each bracket is three arms, one shorter than the next, and the block between them
          float arm = 0.70 - 0.20 * floor((d - 3.05) / 0.33), tier = fract((d - 3.05) / 0.33);
          float bracket = max(band(arm - q, 0.0, 9.0) * step(tier, 0.62), band(0.10 - abs(q - arm * 0.72), 0.0, 9.0)) * band(d, 3.05, 4.02);
          float wall = smoothstep(4.0, 4.1, d);
          float bay = s / 4.4, post = comb(bay + 0.06, 0.12);
          // Four leaves to a bay, each a frame around a net of lozenges, a plain panel under it
          float leaf = s / 1.1, frame = comb(leaf + 0.24, 0.14);
          float lattice = max(max(comb((s + d) * 3.4, 0.22), comb((s - d) * 3.4, 0.22)), comb(s * 5.5, 0.12) * 0.6);
          float sill = max(max(band(d, 7.6, 7.85), band(d, 8.85, 9.6)), band(d, 4.25, 4.5));
          float k = under * (0.62 + 0.62 * rafters + 0.8 * ends) + beam * (1.35 + 0.5 * lozenge) + (1.0 - under) * (1.0 - wall) * (1.0 - beam) * (0.88 + 0.26 * bracket - 0.18 * band(tier, 0.0, 0.10)) + wall * (0.72 + 0.70 * max(post, max(sill, 0.7 * frame)) + 0.34 * lattice * (1.0 - max(post, frame)) * step(d, 7.6));
          // From afar all of it is one dark shape
          vec3 c = mix(uAfar, uTone * k, near);
          c += vec3(0.42, 0.60, 1.0) * tiles * seen * uMoon * mix(band(s, uShines.x, uShines.y), 0.6, near);
          // It drowns in the blue at its foot
          c = mix(c, mix(vec3(0.021, 0.041, 0.100), vec3(0.012, 0.034, 0.118), near), ${tall ? '0.42 * smoothstep(6.5, 9.5, d)' : '0.55 * smoothstep(5.0, 13.0, d)'});
          float room = hash(vec2(floor(bay + 0.06) + 3.0, 7.0 + floor(vP.z + 0.5))), one = hash(vec2(floor(leaf + 0.24), 3.0));
          float pane = wall * (1.0 - max(post, frame)) * band(d, 4.5, 7.6) * (1.0 - 0.8 * lattice);
          // A lamp on a table, somewhere behind the paper
          float lamp = exp(-length(vec2((fract(bay + 0.06) - 0.35 - 0.3 * room) * 4.4, d - 6.7)) * 0.62);
          c += vec3(0.30, 0.125, 0.030) * pane * step(1.0 - uAwake, room) * (0.35 + 0.65 * one) * lamp * (0.8 + 0.2 * noise(vec2(uTime * 1.3, room * 40.0))) * near;
          gl_FragColor = vec4(c, 1.0);
        }`
    })
  );
  return { mesh: m, ends };
}

/**
 * A length of heavy silk that hangs from the roof down behind his seat, sewn with round dragons. In the film it is a
 * grey blue shade, `afar`, and it hangs `slip` metres further to the right.
 */
function hanging(x: number, w: number, z: number, crest: THREE.Texture, outer: 1 | -1, slip: number, afar: [number, number, number]) {
  const TALL = 22;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, TALL, 14, 20),
    new THREE.ShaderMaterial({
      // Where it hangs, how wide it is, which side of it the sky is on
      uniforms: { uTime: fx.time, uCrest: { value: crest }, uAs: { value: V(x, w, outer) }, uSlip: { value: slip }, uAfar: { value: V(...afar) } },
      vertexShader: /* glsl */ `
        varying vec2 vUv; uniform float uTime, uSlip; uniform vec3 uAs; ${AT_HIS_FEET}
        void main(){
          vUv = uv; vec3 p = position; p.x += uSlip * (1.0 - atHisFeet()); float low = 1.0 - uv.y;
          p.x += low * (0.10 * sin(p.y * 0.55 + uTime * 0.5 + uAs.x) + 0.05 * sin(p.y * 1.3 - uTime * 0.8));
          p.x += position.x * 0.07 * low; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform float uTime; uniform vec3 uAs, uAfar; uniform sampler2D uCrest; ${COMB} ${AT_HIS_FEET}
        void main(){
          float near = atHisFeet(), y = (1.0 - vUv.y) * ${TALL.toFixed(1)}, u = vUv.x;
          float fold = 0.5 + 0.5 * sin(u * uAs.y * 7.2 + 1.1 * sin(y * 0.30 + uTime * 0.28) + uAs.x * 2.0);
          fold = mix(fold, 0.5 + 0.5 * sin(u * uAs.y * 13.1 - y * 0.16), 0.35);
          vec3 c = vec3(0.0060, 0.0160, 0.0540) * mix(1.0, 0.45 + 1.25 * fold * fold, 0.35 + 0.65 * near);
          // The sky slips along its outer edge
          c += vec3(0.0045, 0.0125, 0.0330) * smoothstep(0.45, 1.0, uAs.z > 0.0 ? u : 1.0 - u);
          float side = min(u, 1.0 - u) * uAs.y;
          c += vec3(0.010, 0.022, 0.060) * (band(side, 0.13, 0.19) + band(side, 0.36, 0.40) + 0.8 * band(side, 0.21, 0.34) * comb(y * 2.4, 0.5)) * (0.4 + 0.8 * fold) * near;
          vec2 q = vec2((u - 0.5) * uAs.y, mod(y - 0.6, 3.3) - 1.65) / (min(uAs.y, 3.0) * 0.66);
          vec4 round = texture2D(uCrest, q * vec2(1.0, -1.0) + 0.5);
          c += vec3(0.022, 0.044, 0.105) * round.a * round.r * round.r * step(max(abs(q.x), abs(q.y)), 0.5) * (0.35 + 0.9 * fold) * near;
          c *= mix(1.0, 0.40, 1.0 - smoothstep(1.5, 6.0, y));
          c = mix(uAfar * (0.86 + 0.28 * fold), c, near);
          gl_FragColor = vec4(c, 1.0);
        }`
    })
  );
  m.position.set(x, P + 12, z);
  return m;
}

export function buildBeyond(art: DragonArt) {
  const group = new THREE.Group();
  const crest = new THREE.CanvasTexture(art.round);
  crest.anisotropy = 4;
  const flat = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), fog: false });
  const [close, further] = [flat(0.0062, 0.0155, 0.052), flat(0.0085, 0.024, 0.082)];

  // The eave on the left, nearer than the hangings; it ends behind a pillar, the sky is clear around his head
  const left: Line = [[-32, 22.6], [-17, 19.95], [-12.7, 19.3], [-7.25, 18.15], [-4.2, 17.6]];
  const right: Line = [[8, 19.4], [13.6, 14.85], [17.1, 12.1], [25, 7.2], [40, 1.5]];
  const small: Line = [[-9, 22.5], [-5.9, 21.95], [-2.3, 21.68], [-1.5, 21.55]];
  const floor: Line = [[-32, 13.4], [-15.6, 13.3], [-7, 12.2], [-1.5, 11.4]];
  const gallery = building(left, floor, -75, { moon: 0.17, tone: [0.0056, 0.0145, 0.050], afar: [0.0196, 0.0346, 0.0742], awake: 0.5, tall: 9.5 });
  const roof = building(right, [[8, -2], [40, -2.5]], -88, { moon: 0.62, tone: [0.0064, 0.0170, 0.058], shines: [7.2, 11.7] });
  group.add(
    gallery.mesh,
    roof.mesh,
    building([[24, 15], [40, 9]], [[24, -2], [40, -2]], -98, { moon: 0.15, tone: [0.0085, 0.0240, 0.080] }).mesh,
    hanging(-5.35, 3.2, -77, crest, -1, -0.55, [0.0155, 0.0275, 0.0560]),
    hanging(4.9, 3.2, -77, crest, 1, -0.85, [0.0220, 0.0410, 0.0880]),
    hanging(-8.9, 1.5, -80, crest, -1, -1.5, [0.0161, 0.0259, 0.0448]),
    hanging(8.8, 1.4, -80, crest, 1, -0.1, [0.0239, 0.0380, 0.0722])
  );

  // Only in the film: a smaller roof by his neck, and the long ends of the tiles against the sky, one tooth after the other
  const film = new THREE.Group();
  const little = building(small, [[-9, 17], [-1.5, 17]], -95, { moon: 0.95, tone: [0.0085, 0.0240, 0.080], afar: [0.0145, 0.0270, 0.0560], shines: [3.2, 5.0] });
  const teeth = new Pile();
  const tooth = new THREE.Shape([[-0.5, -0.25], [0.30, -0.25], [0.92, 0.20], [-0.25, 0.36]].map(([x, y]) => new THREE.Vector2(x, y)));
  const spike = new THREE.ShapeGeometry(tooth);
  for (const [mat, ends, k] of [[flat(0.0150, 0.0265, 0.0560), gallery.ends, 1], [flat(0.0120, 0.0230, 0.0480), little.ends, 0.8]] as const)
    ends.forEach((e, i) => i % 2 || teeth.add(mat, spike, e.clone().multiply(mat4(0, 0.05, 0.05, 0, k * (0.85 + 0.3 * ((i * 0.37) % 1)), 0, 0.08))));
  film.add(little.mesh);
  teeth.into(film, { cast: false });
  group.add(film);

  const p = new Pile();
  // The scalloped line of their tiles against the sky
  const cap = new THREE.CircleGeometry(0.17, 6, 0, Math.PI);
  for (const m of [...gallery.ends, ...roof.ends]) p.add(close, cap, m);
  // The gallery stands on posts in the mist, each with two braces
  const braces = merged(...[-1, 1].map((d) => taper([V(d * 0.2, -1.75, 0), V(d * 0.95, -0.75, 0), V(d * 1.7, 0.25, 0)], () => 0.13, 4, 5)), new THREE.CylinderGeometry(0.34, 0.42, 12.4, 8).translate(0, -6.2, 0), new THREE.BoxGeometry(1.3, 0.35, 0.8).translate(0, -0.1, 0), new THREE.BoxGeometry(6.4, 0.3, 0.4).translate(0, 0.02, 0));
  const height = (x: number) => { const i = Math.max(0, floor.findIndex(([q]) => q > x) - 1); const [[ax, ay], [bx, by]] = [floor[i]!, floor[i + 1]!]; return ay + ((by - ay) * (x - ax)) / (bx - ax); };
  for (const [x, k] of [[-28.6, 1], [-22.3, 0.86], [-16.2, 0.78], [-10.9, 0.72], [-6.2, 0.67]] as const) p.add(close, braces, mat4(x, height(x) + 0.1, -75.3, 0, [k, 1, k]));

  // Tall posts, each with its head of brackets: three beams, wider and wider, their ends turned up. From his feet one sees
  // the sky on top of each beam, and the mist at their foot
  const mast = new THREE.ShaderMaterial({
    vertexShader: `varying vec3 vN, vP; void main(){ vN = normal; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN, vP; ${AT_HIS_FEET}
      void main(){
        float near = atHisFeet(); vec3 n = normalize(vN);
        vec3 c = vec3(0.0085, 0.024, 0.082) * mix(1.0, 0.50 + 0.38 * max(0.0, -n.x) + 0.12 * n.z, near);
        c += vec3(0.022, 0.050, 0.130) * smoothstep(0.35, 0.85, n.y) * near;
        c = mix(c, vec3(0.012, 0.034, 0.118), near * 0.75 * (1.0 - smoothstep(${(P + 1).toFixed(1)}, ${(P + 11).toFixed(1)}, vP.y)));
        gl_FragColor = vec4(c, 1.0);
      }`
  });
  const arms = merged(
    new THREE.CylinderGeometry(0.40, 0.54, 13, 8).translate(0, 6.5, 0),
    new THREE.BoxGeometry(1.15, 0.45, 1.15).translate(0, 12.95, 0),
    ...[[1.15, 13.35], [1.75, 13.95], [2.4, 14.55]].flatMap(([w, y]) => [
      taper([V(-w! - 0.12, y! + 0.42, 0), V(-w!, y! + 0.18, 0), V(-w! * 0.8, y! + 0.02, 0), V(0, y!, 0), V(w! * 0.8, y! + 0.02, 0), V(w!, y! + 0.18, 0), V(w! + 0.12, y! + 0.42, 0)], (t) => 0.17 - 0.09 * Math.abs(2 * t - 1) ** 6, 26, 5),
      ...[-0.72, 0, 0.72].map((k) => new THREE.BoxGeometry(0.42, 0.3, 0.42).translate(w! * k, y! + 0.3, 0))
    ]),
    new THREE.BoxGeometry(4.6, 0.2, 0.6).translate(0, 15.05, 0)
  );
  for (const [x, z, k] of [[-18.4, -84, 1], [17.9, -86, 1.05], [-30, -96, 1.2], [33, -96, 1.15]] as const) p.add(mast, arms, mat4(x, P, z, 0, k));
  for (let i = 0; i < 40; i++) p.box(further, 0.18, 1.1, 0.1, -33 + i * 1.7, P + 3.6, -82);
  p.box(further, 70, 0.16, 0.1, 0, P + 4.2, -82);
  p.box(close, 150, 5, 2, 0, P + 0.9, -83);
  p.into(group, { cast: false });
  /** @param near whoever looks is at the foot of the stairs */
  return { group, show: (near: boolean, all: boolean) => void (film.visible = all || !near) };
}
