import * as THREE from 'three';
import { NIGHT } from '@/lib/palais/night';
import { lathe, merged } from '../build';
import { taper } from '../dragon';
import * as fx from '../effects';
import * as tex from '../textures';
import { HAZE, PLACE } from './air';

/** The bronze columns and the blue felt of the great hall, and of the rooms around it. */

const { mirror: M, lane: L, height: H } = NIGHT;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Bronze in the dark: amber where it faces whoever looks, a cold glint where the sky catches an edge. */
export function bronze(matter: { map: THREE.Texture; normal: THREE.Texture }, { amber = 1, cold = 1, flat = false } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: matter.map }, uNormal: { value: matter.normal } },
    defines: flat ? { FLAT: '' } : {},
    vertexShader: /* glsl */ `
      varying vec3 vN, vP; varying vec2 vUv; ${PLACE}
      void main(){
        vec4 w = place(position); vP = w.xyz; vUv = uv;
        mat3 m = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          m = m * mat3(instanceMatrix);
        #endif
        vN = normalize(m * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN, vP; varying vec2 vUv; uniform sampler2D uMap, uNormal; ${HAZE} ${fx.NOISE}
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
        // A lamp one never sees goes along with the visitor, a little above their head
        vec3 l = normalize(v * vec3(1.0, 0.35, 1.0) + vec3(0.0, 0.30, 0.0));
        float d = max(0.0, dot(n, normalize(l + v)));
        float broken = 0.35 + 1.3 * noise(vec2(vP.y * 2.3, floor(vP.z) * 3.1 + sign(vP.x)));
        // From close one sees it is only a gleam along each ring
        broken *= 0.10 + 1.25 * smoothstep(0.42, 0.72, noise(vec2(vP.y * 15.0, atan(n.z, n.x) * 2.0)));
        vec3 c = vec3(0.0022, 0.0026, 0.0040) * (0.5 + up);
        c += vec3(0.34, 0.175, 0.045) * pow(d, 7.0) * (0.12 + up) * 0.16;
        // Smooth or carved, its middle shines here and there, ring by ring
        float here = noise(vec2(vP.y * 5.0, floor(vP.z) * 7.7 + sign(vP.x) * 3.0));
        c += vec3(1.3, 0.70, 0.17) * pow(d, 40.0) * smoothstep(0.55, 0.9, here) * ${(amber * 0.5).toFixed(2)};
        c += vec3(1.45, 0.80, 0.20) * pow(d, 18.0) * smoothstep(0.45, 0.82, up) * broken * broken * ${(amber * 0.95).toFixed(2)};
        // The sky, from behind the pavilion
        vec3 sky = normalize(vec3(-0.35 * sign(vP.x), 0.62, -0.7));
        float g = max(0.0, dot(n, normalize(sky + v)));
        c += vec3(0.55, 0.74, 1.05) * pow(g, 34.0) * up * ${cold.toFixed(2)};
        c += vec3(0.010, 0.022, 0.070) * pow(1.0 - abs(dot(n, v)), 3.0) * (0.5 + 0.5 * n.y);
        gl_FragColor = vec4(haze(c, vP), 1.0);
      }`
  });
}

/** The lanes: thick blue felt, worn by three centuries of knees. */
export const felt = (carpet = false) =>
  new THREE.ShaderMaterial({
    defines: carpet ? { CARPET: '' } : {},
    vertexShader: `varying vec3 vP; ${PLACE} void main(){ vec4 w = place(position); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP; ${HAZE} ${fx.NOISE}
      void main(){
        vec2 p = vP.xz * vec2(1.0, 0.7);
        float worn = 0.62 + 0.75 * fbm(p * 1.7) * (0.75 + 0.5 * noise(p * 11.0));
        // What the cloths send back of their lamps, and the night
        float near = smoothstep(${M.toFixed(1)}, ${L.toFixed(1)}, abs(vP.x));
        float away = length(vP - cameraPosition);
        vec3 c = mix(vec3(0.005, 0.034, 0.110), vec3(0.016, 0.130, 0.370), smoothstep(3.0, 16.0, away)) * worn * (0.72 + 0.5 * near);
        #ifdef CARPET
          c = mix(vec3(0.022, 0.048, 0.092), vec3(0.055, 0.130, 0.260), smoothstep(2.5, 14.0, away)) * (0.7 + 0.5 * worn);
        #endif
        gl_FragColor = vec4(haze(c, vP), 1.0);
      }`
  });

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
