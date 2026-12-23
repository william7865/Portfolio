import * as THREE from 'three';
import type { Night } from '@/lib/palais/night';
import { random } from './build';
import { ADDED, NOISE, time } from './effects';
import { HAZE } from './rooms/air';
import { BODY, HINGE, PART, serpent } from './serpent';

/**
 * The dragon of the Son of Heaven: a beast made of night, as large as the roof
 * of his pavilion. It comes over the cloths on the left, stops to look, rears,
 * opens its jaws on the hall, and goes to pieces in a rain of white petals.
 */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Points of the flight sent to the graphics card: place and roll of the spine. */
const N = 256;
/** Where its neck goes: over the cloths on the left, then down before the roof. */
const FLIGHT = [[-72, 74, -96], [-56, 61, -84], [-43, 50, -73], [-31, 39.6, -62.5], [-20.4, 29.6, -54.4], [-10, 19.9, -47.6], [-5.8, 16, -45], [-2.4, 12.8, -43], [0.8, 9.8, -41.2], [5, 5.5, -39]] as const;
/** Which of them it stops at, to look. */
const STOPS = 5;

export function createSpirit(relief: HTMLCanvasElement, high: boolean) {
  const path = new THREE.CatmullRomCurve3(FLIGHT.map((p) => V(...p)), false, 'centripetal');
  path.arcLengthDivisions = 400;
  const length = path.getLength();
  const stop = path.getLengths(400)[Math.round((STOPS / (FLIGHT.length - 1)) * 400)]!;
  const data = new Float32Array(N * 2 * 4);
  const T = V();
  const up = V();
  for (let i = 0; i < N; i++) {
    const p = path.getPointAt(i / (N - 1));
    path.getTangentAt(i / (N - 1), T);
    up.set(0.25, 1, 0.2).addScaledVector(T, -up.dot(T)).normalize();
    data.set([p.x, p.y, p.z, 0], i * 4);
    data.set([up.x, up.y, up.z, 0], (N + i) * 4);
  }
  const flight = new THREE.DataTexture(data, N, 2, THREE.RGBAFormat, THREE.FloatType);
  flight.needsUpdate = true;

  const skin = new THREE.CanvasTexture(relief);
  skin.wrapS = skin.wrapT = THREE.RepeatWrapping;

  const uniforms = {
    uTime: time,
    uFlight: { value: flight },
    /** Where its neck is, in metres along the flight. */
    uHead: { value: 0 },
    uWhole: { value: 0 },
    uJaws: { value: 0 },
    uRear: { value: 0 },
    uRelief: { value: skin }
  };
  const vertexShader = /* glsl */ `
    uniform sampler2D uFlight; uniform float uTime, uHead, uJaws, uRear;
    varying vec3 vN, vP, vW; varying vec2 vUv; varying float vS;
    vec3 at(int row, float k){
      float x = clamp(k, 0.0, 1.0) * ${(N - 1).toFixed(1)}; int i = int(min(floor(x), ${(N - 2).toFixed(1)}));
      return mix(texelFetch(uFlight, ivec2(i, row), 0).xyz, texelFetch(uFlight, ivec2(i + 1, row), 0).xyz, x - float(i));
    }
    // About the corner of the mouth
    void turn(inout vec2 v, vec2 o, float a){ float s = sin(a), c = cos(a); v -= o; v = o + vec2(v.x * c - v.y * s, v.x * s + v.y * c); }
    void main(){
      vec3 q = position, n = normal;
      // The lower jaw drops, the muzzle rises
      vec3 h = q - vec3(0.0, 0.0, ${BODY.toFixed(1)});
      float open = smoothstep(${(HINGE.z - 1).toFixed(2)}, ${(HINGE.z + 1.4).toFixed(2)}, h.z);
      float part = floor((uv.x + ${(PART / 2).toFixed(1)}) / ${PART.toFixed(1)});
      float a = uJaws * (part < 0.5 ? 0.0 : part < 1.5 ? -0.24 : 0.60) * open;
      vec2 m = h.zy; turn(m, vec2(${HINGE.z.toFixed(2)}, ${HINGE.y.toFixed(2)}), -a); h.zy = m;
      m = n.zy; turn(m, vec2(0.0), -a); n.zy = m;
      // It rears: the whole head turns about the neck
      float rear = uRear * smoothstep(-9.0, 2.0, h.z);
      m = h.zy; turn(m, vec2(-6.0, 0.0), rear); h.zy = m;
      m = n.zy; turn(m, vec2(0.0), rear); n.zy = m;
      // Seen from the hall it is massive: its neck far thicker than what is drawn here, its muzzle hardly
      h.xy *= mix(1.75, 1.2, smoothstep(${(HINGE.z - 2).toFixed(1)}, ${(HINGE.z + 7).toFixed(1)}, h.z));
      q = h + vec3(0.0, 0.0, ${BODY.toFixed(1)});
      float s = uHead - ${BODY.toFixed(2)} + q.z;
      // The head keeps the direction of the neck
      float k = min(s, uHead) / ${length.toFixed(3)};
      vec3 T = normalize(at(0, k + 0.006) - at(0, k - 0.006));
      vec3 U = at(1, k); U = normalize(U - T * dot(U, T));
      vec3 S = cross(U, T);
      // It swims: the wave runs down from its neck
      float along = q.z / ${BODY.toFixed(2)};
      float wave = sin(s * 0.11 - uTime * 0.9) * 0.9 * (1.0 - smoothstep(0.72, 0.98, along)) + 0.16 * sin(uTime * 1.1);
      vec3 p = at(0, k) + S * q.x + U * (q.y + wave) + T * max(0.0, s - uHead);
      vN = S * n.x + U * n.y + T * n.z;
      vP = position; vS = k; vUv = vec2(uv.x - part * ${PART.toFixed(1)}, uv.y); vW = p;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`;
  const beast = new THREE.Mesh(
    serpent(high),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      side: THREE.DoubleSide,
      fragmentShader: /* glsl */ `
        uniform float uTime, uWhole; varying vec3 vN, vP, vW; varying float vS; varying vec2 vUv; uniform sampler2D uRelief; ${NOISE} ${HAZE}
        void main(){
          // What is not there yet, or no longer: the night takes it back by patches
          float eaten = uWhole * 1.25 - 0.12 - noise((vP.zy * 5.0 + vP.x * 3.0) / 6.0) * 0.65 - noise(vP.zx * 2.2) * 0.35;
          if (eaten < 0.0) discard;
          vec3 v = normalize(cameraPosition - vW), n = normalize(vN); if (dot(n, v) < 0.0) n = -n;
          float relief = smoothstep(0.1, 0.8, dot(texture2D(uRelief, vUv).rgb, vec3(0.45, 0.4, 0.15)));
          float worn = 0.65 + 0.7 * fbm(vP.zy * 0.7 + vP.x);
          // Dark against the sky, a little blue where the haze of the hall lights it from below
          vec3 c = vec3(0.0034, 0.0068, 0.022) * (0.45 + 0.55 * n.y * n.y) * (0.6 + 0.6 * relief) * worn;
          c += vec3(0.0035, 0.0070, 0.022) * (1.0 - smoothstep(-0.75, 0.35, n.y)) * worn;
          c += vec3(0.006, 0.011, 0.034) * pow(max(0.0, 1.0 - abs(dot(n, v))), 2.0);
          // What the moon finds on its back: a few scales at a time
          float spot = smoothstep(0.52, 0.80, noise(vec2(vP.z * 1.3, vP.x * 2.6) + 4.0)) * smoothstep(0.35, 0.8, noise(vec2(vP.z * 6.0, vP.x * 9.0)));
          c += vec3(0.62, 0.80, 1.15) * smoothstep(0.55, 0.95, n.y) * spot * (0.25 + relief) * 1.5;
          c += vec3(0.5, 0.75, 1.5) * (1.0 - smoothstep(0.0, 0.06, eaten)) * 1.2;
          gl_FragColor = vec4(haze(c, vW), 1.0);
        }`
    })
  );
  beast.frustumCulled = false;
  const group = new THREE.Group();

  // ── What is left of it: petals that catch the light as they turn, and a few long tears ──
  const rnd = random(23);
  const many = high ? 150 : 70;
  const from = new Float32Array(many * 4);
  const seed = new Float32Array(many * 4);
  for (let i = 0; i < many; i++) {
    const p = path.getPointAt(Math.min(1, (stop + 2 + 13 * rnd()) / length));
    const [a, r] = [rnd() * 6.28, 3.6 * Math.sqrt(rnd())];
    from.set([p.x + Math.cos(a) * r, p.y + Math.sin(a) * r - 1.5, p.z + (rnd() - 0.5) * 5, i < 3 ? 1 : 0], i * 4);
    seed.set([rnd(), rnd(), rnd(), rnd()], i * 4);
  }
  const quad = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.getAttribute('position'));
  g.setAttribute('uv', quad.getAttribute('uv'));
  g.setAttribute('aFrom', new THREE.InstancedBufferAttribute(from, 4));
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  const since = { value: -1 };
  const petals = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      ...ADDED,
      uniforms: { uTime: time, uSince: since },
      vertexShader: /* glsl */ `
        attribute vec4 aFrom, seed; uniform float uTime, uSince; varying vec2 vUv; varying float vA, vTear;
        void main(){
          vUv = uv; vTear = aFrom.w;
          // First it is only smoke; then they shine
          float t = max(0.0, uSince - seed.w * 0.25), lit = smoothstep(0.35, 0.8, uSince);
          float a = seed.x * 6.283;
          vec3 out3 = vec3(cos(a), sin(a) * 0.7, seed.y - 0.3) * (1.5 + 4.5 * seed.z);
          vec3 p = aFrom.xyz + out3 * (1.0 - exp(-2.2 * t));
          p.y -= (0.7 + 1.5 * seed.y) * t * (1.0 - exp(-1.2 * t)) * mix(1.0, 3.2, vTear);
          p.x += sin(t * (1.0 + seed.z) + a) * 0.5 * min(1.0, t);
          float gone = 1.15 + 1.45 * seed.y * seed.y * seed.y;
          vA = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(gone - 0.35, gone, t));
          vA *= mix(0.12, 1.0, lit) * mix(0.45 + 0.55 * abs(sin(t * (3.0 + 5.0 * seed.y) + a)), 0.5 * smoothstep(0.3, 0.9, t), vTear);
          vec4 mv = viewMatrix * vec4(p, 1.0);
          float turn = t * (1.0 + 2.0 * seed.x) + a, c = cos(turn), s = sin(turn);
          vec2 q = mix(mat2(c, -s, s, c) * position.xy * (0.05 + 0.13 * seed.z * seed.z), vec2(position.x * 0.09, position.y * 4.2), vTear);
          mv.xy += q;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying float vA, vTear;
        void main(){
          vec2 q = abs(vUv * 2.0 - 1.0);
          float a = mix((1.0 - smoothstep(0.72, 1.0, q.x + q.y * 0.6)), (1.0 - q.x) * (1.0 - q.y) * 0.6, vTear);
          gl_FragColor = vec4(vec3(0.75, 1.0, 1.35) * a * vA, 1.0);
        }`
    })
  );
  petals.frustumCulled = false;
  petals.layers.set(1);
  petals.renderOrder = 12;
  group.add(beast, petals);

  return {
    group,
    update({ dragon: at, jaws, rears, whole, burst }: Night, show = false) {
      beast.visible = show || whole > 0.002;
      petals.visible = show || (burst >= 0 && burst < 5);
      uniforms.uHead.value = stop + at;
      uniforms.uJaws.value = jaws;
      uniforms.uRear.value = rears;
      uniforms.uWhole.value = whole;
      since.value = burst;
    }
  };
}
