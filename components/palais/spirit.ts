import * as THREE from 'three';
import { GAZE } from '@/lib/palais/entrance';
import { dragon, type DragonKit } from './dragon';
import { NOISE, time } from './effects';

/**
 * The dragon of the Son of Heaven: made of light, it leaves the golden disc,
 * flies out over the bowed court, comes back around the emperor and looks at
 * the visitor over his shoulder, then goes home as he sits. The same dragon as everywhere in the palace,
 * straight at rest, and bent along its flight on the graphics card.
 */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Points of the flight sent to the graphics card: place and roll of the spine. */
const N = 320;

export type Flight = {
  /** Where it flies, in metres, and its length. */
  points: THREE.Vector3[];
  /** Which of them it stops at, to look. */
  stop: number;
  body: number;
  radius: number;
  /** Where along the flight, 0..1 of `head`, it stops. */
  gaze?: number;
  /** Made of night instead of light: a body one guesses, edged by the moon. */
  shadow?: boolean;
};

export function createSpirit(kit: DragonKit, high: boolean, { points, stop, body, radius, gaze = GAZE, shadow = false }: Flight) {
  /** How much larger than the dragon of light: its waves and its embers follow. */
  const K = radius / 0.2;
  const path = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  path.arcLengthDivisions = 600;
  const length = path.getLength();
  const lengths = path.getLengths(600);
  const stops = lengths[Math.round((stop / (points.length - 1)) * 600)]!;
  const data = new Float32Array(N * 2 * 4);
  const up = V();
  const back = V();
  // Its turns are wide: every point is drawn toward its neighbours, but for the two ends
  let way = Array.from({ length: N }, (_, i) => path.getPointAt(i / (N - 1)));
  for (let pass = 0; pass < 3; pass++)
    way = way.map((_, i) => {
      const r = Math.min(6, i, N - 1 - i);
      const sum = V();
      for (let k = -r; k <= r; k++) sum.add(way[i + k]!);
      return sum.divideScalar(2 * r + 1);
    });
  const T = V();
  for (let i = 0; i < N; i++) {
    const p = way[i]!;
    T.subVectors(way[Math.min(N - 1, i + 1)]!, way[Math.max(0, i - 1)]!).normalize();
    // The crest looks up, or away from the throne where the body climbs
    up.set(0, 1, 0).addScaledVector(back.set(0, 0, -1), T.y * T.y * 1.4);
    up.addScaledVector(T, -up.dot(T)).normalize();
    data.set([p.x, p.y, p.z, 0], i * 4);
    data.set([up.x, up.y, up.z, 0], (N + i) * 4);
  }
  const flight = new THREE.DataTexture(data, N, 2, THREE.RGBAFormat, THREE.FloatType);
  flight.needsUpdate = true;

  const { scales, rest } = dragon(
    kit,
    Array.from({ length: 9 }, (_, i) => V(0, 0, (i / 8) * body)),
    { radius, up: () => V(0, 1, 0), legs: [[0.4, 1], [0.45, -1], [0.74, 1], [0.79, -1]], legScale: 1.3, headScale: 1.45, detail: high ? 0.9 : 0.4 }
  );
  const skin = new THREE.CanvasTexture(kit.skin);
  skin.wrapS = skin.wrapT = THREE.RepeatWrapping;

  const uniforms = {
    uTime: time,
    uFlight: { value: flight },
    /** Where its head is, in metres along the flight. */
    uHead: { value: 0 },
    /** 0 it is only embers, 1 it is whole. */
    uWhole: { value: 0 }
  };
  const vertexShader = /* glsl */ `
    uniform sampler2D uFlight; uniform float uTime, uHead;
    varying vec3 vN, vView, vP; varying vec2 vUv; varying float vS;
    vec3 at(int row, float k){
      float x = clamp(k, 0.0, 1.0) * ${(N - 1).toFixed(1)}; int i = int(min(floor(x), ${(N - 2).toFixed(1)}));
      return mix(texelFetch(uFlight, ivec2(i, row), 0).xyz, texelFetch(uFlight, ivec2(i + 1, row), 0).xyz, x - float(i));
    }
    void main(){
      float s = uHead - ${body.toFixed(3)} + position.z;
      float k = s / ${length.toFixed(3)};
      vec3 T = normalize(at(0, k + 0.004) - at(0, k - 0.004));
      vec3 U = at(1, k); U = normalize(U - T * dot(U, T));
      vec3 S = cross(U, T);
      // It swims: the wave runs down from its neck
      float q = position.z / ${body.toFixed(3)};
      float wave = sin(s * ${(1.3 / K).toFixed(4)} - uTime * ${(1.9 / Math.sqrt(K)).toFixed(3)}) * ${(0.14 * K).toFixed(3)} * (1.0 - smoothstep(0.72, 0.98, q));
      vec3 p = at(0, k) + S * position.x + U * (position.y + wave);
      vN = normalize(mat3(viewMatrix) * mat3(modelMatrix) * (S * normal.x + U * normal.y + T * normal.z));
      vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
      vView = -mv.xyz; vP = position; vS = k; vUv = uv;
      gl_Position = projectionMatrix * mv;
    }`;
  const gone = /* glsl */ `
    uniform float uTime, uWhole; varying vec3 vN, vView, vP; varying float vS; ${NOISE}
    float eaten(){
      // Embers take it from the tail, and wherever the flight has not begun or is over
      float n = noise((vP.zy * 5.0 + vP.x * 3.0) / ${K.toFixed(2)}) * 0.65 + noise(vP.zx * ${(13 / K).toFixed(3)}) * 0.35;
      float here = uWhole * smoothstep(0.0, 0.05, vS) * smoothstep(1.0, 0.95, vS);
      return here * 1.25 - 0.12 - n;
    }`;
  // First its shape alone, so that one never sees its other side through it
  const veil = new THREE.ShaderMaterial({
    uniforms, vertexShader, colorWrite: false,
    fragmentShader: `${gone} void main(){ if (eaten() < 0.0) discard; gl_FragColor = vec4(0.0); }`
  });
  /** @param relief the drawing of its scales, or of its head and claws, in light and dark */
  const light = (relief: THREE.Texture | null) =>
    new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uRelief: { value: relief } },
      vertexShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fragmentShader: /* glsl */ `${gone}
        varying vec2 vUv; uniform sampler2D uRelief;
        void main(){
          float e = eaten(); if (e < 0.0) discard;
          vec3 n = normalize(vN), v = normalize(vView);
          float rim = pow(1.0 - abs(dot(n, v)), 2.4);
          float lit = 0.5 + 0.5 * n.y;
          vec3 drawn = texture2D(uRelief, vUv).rgb;
          float relief = smoothstep(0.12, 0.85, dot(drawn, vec3(0.45, 0.4, 0.15)));
          float flow = 0.65 + 0.5 * noise(vec2(vP.z * 1.3 - uTime * 1.6, vP.x * 5.0 + vP.y * 4.0));
          vec3 c = mix(vec3(0.75, 0.13, 0.005), vec3(1.0, 0.42, 0.05), relief) * (0.10 + 0.62 * relief) * (0.4 + 0.8 * lit);
          c = (c + vec3(1.0, 0.40, 0.05) * rim * 1.05) * flow;
          c += vec3(1.0, 0.36, 0.05) * smoothstep(0.10, 0.0, e) * 1.6;
          gl_FragColor = vec4(c, 1.0);
        }`
    });
  const sky = { value: new THREE.Color('#2a56c8') };
  const dark = (relief: THREE.Texture | null) =>
    new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uRelief: { value: relief }, uSky: sky },
      vertexShader,
      fragmentShader: /* glsl */ `${gone}
        varying vec2 vUv; uniform sampler2D uRelief; uniform vec3 uSky;
        void main(){
          float e = eaten(); if (e < 0.0) discard;
          vec3 n = normalize(vN), v = normalize(vView);
          float relief = smoothstep(0.1, 0.8, dot(texture2D(uRelief, vUv).rgb, vec3(0.45, 0.4, 0.15)));
          // The sky stands behind it: it catches its light along the back, scale by scale
          float back = pow(1.0 - abs(dot(n, v)), 2.6) * smoothstep(-0.35, 0.7, n.y);
          float top = smoothstep(0.35, 1.0, n.y);
          vec3 c = uSky * (0.012 + 0.05 * relief * relief) + uSky * back * (0.16 + 0.9 * relief) + vec3(0.5, 0.72, 1.25) * top * relief * relief * 0.2;
          // The lamps below give its belly a little gold
          c += vec3(0.5, 0.24, 0.07) * smoothstep(0.1, -0.9, n.y) * relief * 0.16;
          c = mix(c, uSky * 0.10, 1.0 - exp(-dot(vView, vView) * 0.00016));
          c += vec3(0.5, 0.75, 1.5) * smoothstep(0.07, 0.0, e) * 2.2;
          gl_FragColor = vec4(c, 1.0);
        }`
    });
  const group = new THREE.Group();
  for (const [g, relief] of [[scales, skin], [rest, (kit.material as THREE.MeshStandardMaterial).map]] as const)
    (shadow ? [dark(relief)] : [veil, light(relief)]).forEach((m, i) => {
      const o = new THREE.Mesh(g, m);
      o.frustumCulled = false;
      if (!shadow) {
        o.renderOrder = 10 + i;
        o.layers.set(1); // the floor's mirror does without it
      }
      group.add(o);
    });
  group.visible = false;
  const head3 = V();

  return {
    group,
    /** Where its head is. */
    head: head3,
    /** @param head 0..1, from the first scale out to the last one home @param whole 0..1 */
    set(head: number, whole: number) {
      group.visible = whole > 0.002;
      const s = head < gaze ? (head / gaze) * stops : THREE.MathUtils.mapLinear(head, gaze, 1, stops, length + body * 0.7);
      uniforms.uHead.value = s;
      head3.copy(way[Math.min(N - 1, Math.round((s / length) * (N - 1)))]!);
      uniforms.uWhole.value = whole;
    }
  };
}
