import * as THREE from 'three';
import { NIGHT } from '@/lib/palais/night';
import { lathe, merged } from '../build';
import { taper } from '../dragon';
import * as fx from '../effects';
import * as tex from '../textures';
import { AT_HIS_FEET, HAZE, PLACE } from './air';

/** The bronze columns, the blue felt and the white marble of the great hall, and of the rooms around it. */

const { mirror: M, lane: L, height: H } = NIGHT;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/**
 * Bronze in the dark: amber where it faces whoever looks, a cold glint where the sky catches an edge.
 * `embers`: for a censer, cut through its lid. See burners.ts. `rings`: for a column, dark but for its rings.
 * `glints`: for a dragon seen from afar, where its scales are too small for the eye.
 */
export function bronze(matter: { map: THREE.Texture; normal: THREE.Texture }, { amber = 1, cold = 1, flat = false, embers = false, rings = false, glints = false } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: matter.map }, uNormal: { value: matter.normal }, ...(embers && { uTime: fx.time }) },
    defines: { ...(flat && { FLAT: '' }), ...(embers && { EMBERS: '' }), ...(rings && { RINGS: '' }), ...(glints && { GLINTS: '' }) },
    vertexShader: /* glsl */ `
      varying vec3 vN, vP, vOwn; varying vec2 vUv; ${PLACE}
      #ifdef EMBERS
        varying float vBay;
      #endif
      void main(){
        vec4 w = place(position); vP = w.xyz; vUv = uv; vOwn = position;
        #ifdef EMBERS
          vBay = floor(place(vec3(0.0)).z) + 0.5;
        #endif
        mat3 m = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          m = m * mat3(instanceMatrix);
        #endif
        vN = normalize(m * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN, vP, vOwn; varying vec2 vUv; uniform sampler2D uMap, uNormal; uniform float uTime; ${HAZE} ${fx.NOISE} ${AT_HIS_FEET}
      // No two of them gleam alike
      #ifdef EMBERS
        varying float vBay;
        #define BAY floor(vBay)
      #else
        #define BAY floor(vP.z)
      #endif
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
        vec3 c = vec3(0.0022, 0.0026, 0.0040) * (0.5 + up);
        #ifdef RINGS
          // Each ring catches the lamps at the foot of the cloths, outside, and a crumb of the night on its other side
          vec2 ahead = normalize(v.xz + 1e-5), aside = vec2(-ahead.y, ahead.x); if (aside.x * vP.x < 0.0) aside = -aside;
          float across = dot(normalize(vN.xz + 1e-5), aside), m = fract(vUv.y) * ${tex.BRONZE.tall.toFixed(1)}, q = m - ${tex.BRONZE.tall.toFixed(1)}, id = 7.0, k;
          ${tex.BRONZE.rings.map((r, i) => `k = m - ${r.toFixed(2)}; if (abs(k) < abs(q)) { q = k; id = ${i}.0; }`).join(' ')}
          id += 8.0 * floor(vUv.y) + 2.3 * floor(vP.z) + 5.1 * sign(vP.x);
          float luck = hash(vec2(id, 4.0)), px = fwidth(vUv.y) * ${tex.BRONZE.tall.toFixed(1)}, w = max(0.018, 0.62 * px);
          vec2 line = vec2(q - 0.022, q + 0.016) / w; line = exp(-line * line) * 0.018 / w;
          float lamp = smoothstep(0.06, 0.36, across) * (1.0 - smoothstep(0.54, 0.66, across)) * (0.4 + 0.9 * smoothstep(0.2, 0.5, across));
          vec2 dots = (across + vec2(0.80, 0.34)) / 0.07; dots = exp(-dots * dots);
          float night = 0.22 * smoothstep(-0.92, -0.80, across) * (1.0 - smoothstep(-0.40, -0.26, across)) + dots.x + 0.6 * dots.y;
          float hot = smoothstep(0.42, 0.78, luck);
          c += mix(vec3(0.42, 0.38, 0.27), vec3(2.3, 1.12, 0.33), hot) * lamp * (line.x + line.y * vec3(0.46, 0.24, 0.10) * hot);
          c += vec3(0.62, 0.66, 0.62) * night * line.x * (0.25 + 0.75 * hash(vec2(id, 9.0)));
          // Between them its drums are chased, more or less deep: the lamp strokes each cut, or slides down the smooth ones
          float tier = floor(vUv.y), carved = m < 1.32 ? 0.55 : m > 2.06 && m < 2.98 ? 1.0 : m > 3.5 ? 0.45 : 0.0, wide = 0.22 + 0.50 * smoothstep(0.008, 0.040, px);
          vec2 cut = vec2(atan(vN.z, vN.x + 1e-4) * 7.4 + tier * 7.3 + vP.z, vP.y * 6.4); cut.x += 2.0 * noise(cut.yx * vec2(0.8, 0.5));
          float ridge = 1.0 - abs(2.0 * noise(cut) - 1.0), on = smoothstep(-0.10, 0.14, across) * (1.0 - smoothstep(0.44, 0.78, across));
          c += mix(vec3(0.100, 0.128, 0.110), vec3(0.150, 0.110, 0.052), smoothstep(0.45, 0.70, noise(vP.yz * vec2(1.3, 1.0)))) * carved * on * smoothstep(1.0 - wide, 1.0 - 0.35 * wide, ridge) * (0.35 + 0.9 * noise(cut * 0.7 + 9.0)) * 0.24 / (0.08 + wide);
          float slide = (across - 0.16) / 0.15;
          c += vec3(0.046, 0.052, 0.050) * exp(-slide * slide) * (1.0 - carved) * smoothstep(0.35, 0.75, noise(vec2(vP.y * 0.9, tier + vP.z)));
          c += vec3(0.115, 0.135, 0.110) * pow(max(0.0, dot(n, normalize(vec3(ahead * 0.88 + aside * 0.42, 0.24).xzy))), 16.0) * up * carved;
        #else
        // A lamp one never sees goes along with the visitor, a little above their head
        vec3 l = normalize(v * vec3(1.0, 0.35, 1.0) + vec3(0.0, 0.30, 0.0));
        float d = max(0.0, dot(n, normalize(l + v)));
        float broken = 0.35 + 1.3 * noise(vec2(vP.y * 2.3, BAY * 3.1 + sign(vP.x)));
        // From close one sees it is only a gleam along each ring
        broken *= 0.10 + 1.25 * smoothstep(0.42, 0.72, noise(vec2(vP.y * 15.0, atan(n.z, n.x + 1e-4) * 2.0)));
        c += vec3(0.34, 0.175, 0.045) * pow(d, 7.0) * (0.12 + up) * 0.16;
        // Smooth or carved, its middle shines here and there, ring by ring
        float here = noise(vec2(vP.y * 5.0, BAY * 7.7 + sign(vP.x) * 3.0));
        c += vec3(1.3, 0.70, 0.17) * pow(d, 40.0) * smoothstep(0.55, 0.9, here) * ${(amber * 0.5).toFixed(2)};
        c += vec3(1.45, 0.80, 0.20) * pow(d, 18.0) * smoothstep(0.45, 0.82, up) * broken * broken * ${(amber * 0.95).toFixed(2)};
        #endif
        #ifdef GLINTS
          // What is left of them is a crumb of gold here, a crumb of moon there. The gold on his knees comes as far as the first ones
          vec3 q = vOwn * 8.0 + 40.0, id = floor(q), f = fract(q) - 0.5;
          float one = hash(id.xy + id.z * 7.31), two = hash(id.yz + id.x * 3.17), far = smoothstep(6.0, 14.0, length(cameraPosition - vP));
          float crumb = (1.0 - smoothstep(0.10, 0.36, length((f - 0.4 * (vec3(two, one, fract(one * 7.0)) - 0.5)) * vec3(1.0, 1.7, 1.0)))) * step(0.935, one);
          c += mix(vec3(1.25, 0.72, 0.21), vec3(0.62, 0.70, 0.74), step(0.60, two)) * crumb * (0.15 + 0.85 * d * d) * far;
          // The rest of it is black
          c *= mix(1.0, 0.45, far * (1.0 - crumb));
          // The gold on his knees comes as far as the first ones, one side more than the other
          vec3 lap = vec3(0.0, ${(NIGHT.throne.y + 7.2).toFixed(1)}, ${(NIGHT.throne.z + 13).toFixed(1)}) - vP; float d2 = dot(lap, lap), warm = max(0.0, dot(n, lap / sqrt(d2)));
          c += vec3(1.0, 0.40, 0.07) * (pow(warm, 5.0) * smoothstep(0.35, 0.75, noise(vOwn.xy * vec2(6.0, 5.0) + vOwn.z * 4.0)) + 1.4 * crumb * warm) * 2600.0 / (d2 * d2 + 200.0) * mix(0.10, 1.0, step(0.0, vP.x) * (1.0 - smoothstep(7.0, 8.0, vP.x))) * far;
        #endif
        // The sky, from behind the pavilion
        vec3 sky = normalize(vec3(-0.35 * sign(vP.x), 0.62, -0.7));
        float g = max(0.0, dot(n, normalize(sky + v)));
        c += vec3(0.55, 0.74, 1.05) * pow(g, 34.0) * up * ${cold.toFixed(2)};
        c += vec3(0.010, 0.022, 0.070) * pow(max(0.0, 1.0 - abs(dot(n, v))), 3.0) * (0.5 + 0.5 * n.y);
        #ifdef EMBERS
          // The lid is a net of bronze, five rows of lozenges, twenty around; seven holes in the small dome above it
          float r = length(vOwn.xz), a = atan(vOwn.z, vOwn.x), y = vOwn.y, row = clamp(floor((y - 1.835) / 0.062), 0.0, 4.0);
          vec2 q = vec2(abs(fract(a * 3.18310 + 0.5 * mod(row, 2.0)) - 0.5) * 2.45437, abs(y - 1.866 - 0.062 * row)), o = vec2((fract(a * 1.11408 + 0.5) - 0.5) * r * 0.89760, y - 2.62);
          float cut = min((q.x + q.y / 0.029 - 1.0) * 0.022, length(o) - 0.032);
          float px = max(fwidth(y), 0.7 * fwidth(r * a)); px = clamp(px, 0.001, 0.05);
          float open = 1.0 - smoothstep(-px, px, cut);
          // Deep inside, they breathe. From the gate it is only a glint of gold
          float near = atHisFeet();
          vec2 bed = vec2(a * r * 15.0, y * 19.0) + v.xy * 5.0;
          float hot = noise(bed * 0.6) * (0.55 + 0.45 * noise(bed * 1.7 + 4.0)) * (1.25 - 0.75 * smoothstep(1.84, 2.16, y)) * (0.78 + 0.22 * noise(vec2(uTime * 0.9 + vP.x, 3.0)) + 0.25 * noise(bed * 0.4 + uTime * 0.35));
          c += vec3(0.42, 0.145, 0.022) * exp(-max(cut, 0.0) * 26.0) * smoothstep(1.70, 1.80, y) * (0.35 + up) * mix(0.12, 1.0, near);
          // and light the inside of its ears and the top of its lip
          c += vec3(0.075, 0.030, 0.004) * (1.0 - smoothstep(0.0, 0.55, abs(y - 1.86))) * max(0.0, 0.35 + 0.65 * n.y) * step(0.62, r) * mix(0.15, 1.0, near);
          vec3 fire = mix(vec3(0.46, 0.075, 0.006), vec3(1.70, 0.76, 0.13), smoothstep(0.10, 0.62, hot));
          c = mix(c, mix(vec3(0.62, 0.33, 0.07) * smoothstep(0.15, 0.55, hot), fire, near), open);
        #endif
        gl_FragColor = vec4(haze(c, vP), 1.0);
      }`
  });
}

/** The lanes: thick blue felt, worn by three centuries of knees. */
export const felt = (carpet = false) =>
  new THREE.ShaderMaterial({
    defines: carpet ? { CARPET: '' } : {},
    uniforms: { uTime: fx.time },
    vertexShader: `varying vec3 vP; ${PLACE} void main(){ vec4 w = place(position); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP; uniform float uTime; ${HAZE} ${fx.NOISE}
      void main(){
        vec2 p = vP.xz * vec2(1.0, 0.7);
        float worn = 0.62 + 0.75 * fbm(p * 1.7) * (0.75 + 0.5 * noise(p * 11.0));
        // What the cloths send back of their lamps, and the night
        float near = smoothstep(${M.toFixed(1)}, ${L.toFixed(1)}, abs(vP.x));
        float away = length(vP - cameraPosition);
        vec3 c = mix(vec3(0.004, 0.022, 0.082), vec3(0.020, 0.124, 0.370), smoothstep(3.0, 12.0, away)) * worn * (0.72 + 0.5 * near);
        #ifdef CARPET
          c = mix(vec3(0.030, 0.063, 0.116), vec3(0.094, 0.172, 0.300), smoothstep(2.5, 12.0, away)) * (0.7 + 0.5 * worn);
        #endif
        // Mist lies on it, white with the lamps of the cloths. It parts before whoever walks in it, and stays out of the side rooms
        vec2 q = vP.xz * vec2(0.30, 0.17) + vec2(uTime * 0.022, uTime * 0.016);
        float mist = smoothstep(0.32, 0.72, fbm(q + 0.9 * noise(q * 1.4 - uTime * 0.02))) * smoothstep(6.0, 17.0, away) * (1.0 - smoothstep(30.0, 46.0, away));
        c = mix(c, vec3(0.23, 0.33, 0.62), mist * (0.25 + 0.45 * near) * step(abs(vP.x), 9.0));
        // Far down the left lane it is thicker, and almost white
        c = haze(c, vP);
        c = mix(c, vec3(0.115, 0.265, 0.700), (1.0 - smoothstep(-4.6, -2.6, vP.x)) * step(-9.0, vP.x) * smoothstep(13.0, 26.0, away) * (0.45 + 0.55 * mist) * 0.75);
        gl_FragColor = vec4(c, 1.0);
      }`
  });

/** White marble under the moon, carved and lit beforehand: see `slab` in dragon.ts. The gold above it warms what faces it. */
export function marble(carving: HTMLCanvasElement) {
  const map = new THREE.CanvasTexture(carving);
  map.anisotropy = 8;
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uTime: fx.time },
    vertexShader: `varying vec3 vP; varying vec2 vUv; ${PLACE} void main(){ vUv = uv; vec4 w = place(position); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP; varying vec2 vUv; uniform sampler2D uMap; uniform float uTime; ${HAZE} ${fx.NOISE} ${AT_HIS_FEET}
      // In the film it is too far for a dragon: white strokes that wind over one another, and a grey sky in one corner
      vec3 afar(vec2 u){
        vec2 p = u * vec2(1.25, 1.0) + 0.20 * vec2(noise(u * 5.7 + 3.0) - 0.5, noise(u * 5.7 + 17.0) - 0.5);
        float s = 0.5 + 0.5 * sin(p.y * 56.0 + 2.6 * sin(p.x * 8.3 + 0.7) + 7.5 * noise(p * vec2(5.2, 4.0) + 5.0) + 2.4 * noise(p * vec2(17.0, 13.0)));
        float sky = smoothstep(-0.04, 0.05, u.y - 1.24 + 0.76 * u.x - 0.12 * (noise(vec2(u.x * 9.0, 2.0)) - 0.5));
        float white = mix(smoothstep(0.52, 0.94, s) * (0.25 + 0.75 * smoothstep(0.28, 0.60, noise(p * vec2(6.5, 4.0) + 31.0))), 0.10 * smoothstep(0.4, 0.7, noise(u * vec2(3.0, 14.0))), sky);
        vec3 c = mix(mix(vec3(0.014, 0.030, 0.092), vec3(0.092, 0.130, 0.205), sky), vec3(0.58, 0.86, 1.50), white);
        vec2 q = max(abs(u - 0.5) - vec2(0.42, 0.41), 0.0);
        return mix(c, vec3(0.012, 0.024, 0.075), smoothstep(0.045, 0.075, length(q)));
      }
      void main(){
        vec3 k = texture2D(uMap, vUv).rgb; k *= k;
        // Thin clouds go by before the moon
        float moon = 0.78 + 0.34 * noise(vP.xz * 0.35 + vec2(uTime * 0.10, 3.0));
        float near = atHisFeet();
        vec3 c = near < 0.5 ? afar(vUv) : vec3(0.62, 0.78, 1.06) * k.r * k.g * 0.69 * moon + vec3(0.030, 0.062, 0.160) * k.g + vec3(1.0, 0.50, 0.15) * k.b * 0.30;
        gl_FragColor = vec4(mix(c, haze(c, vP), mix(0.35, 1.0, near)), 1.0);
      }`
  });
}

/** A column of the great hall, from its foot to the brackets at its top. */
export function column(high: boolean) {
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
  return { profile, trunk, crown };
}
