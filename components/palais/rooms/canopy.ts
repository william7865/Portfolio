import * as THREE from 'three';
import { NIGHT } from '@/lib/palais/night';
import { instances, lathe, mat4, merged, Pile } from '../build';
import { dragon, taper } from '../dragon';
import * as fx from '../effects';
import type { Workshop } from '../materials';
import { HAZE, PLACE } from './air';

/**
 * What only shows from the giant's feet: over his head a painted ceiling, coffer after coffer, and in its middle a gold
 * dragon that holds a mirror ball above the throne; around him the carving of his seat. The gold on his lap is the only
 * lamp there. In the film all of this is one black shape, so it is not even drawn.
 */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { throne: T } = NIGHT;
/** Where his light comes from: the cloth of gold on his knees. */
const LAP = `vec3(0.0, ${(T.y + 7.2).toFixed(2)}, ${(T.z + 3.6).toFixed(2)})`;
const WARM = /* glsl */ `
  // How much of it comes here, and from where. He stands in the way of what is behind him
  vec4 warm(vec3 p){
    vec3 l = ${LAP} - p; float d2 = dot(l, l);
    float hidden = mix(0.30, 1.0, smoothstep(${(T.z - 5).toFixed(1)}, ${(T.z + 2).toFixed(1)}, p.z + 0.55 * abs(p.x)));
    return vec4(l / sqrt(d2), hidden * 30.0 / (9.0 + d2));
  }`;

/** Gold leaf on carved wood. */
function gilded({ map, normalMap }: { map?: THREE.Texture | null; normalMap?: THREE.Texture | null }, tile = 0) {
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uNormal: { value: normalMap } },
    defines: map && normalMap ? (tile ? { TILE: tile.toFixed(2) } : {}) : { SMOOTH: '' },
    vertexShader: /* glsl */ `
      varying vec3 vN, vP; varying vec2 vUv; ${PLACE}
      void main(){
        vec4 w = place(position); vP = w.xyz; vUv = uv;
        #ifdef TILE
          vUv = position.xy / TILE;
        #endif
        mat3 m = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          m = m * mat3(instanceMatrix);
        #endif
        vN = normalize(m * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN, vP; varying vec2 vUv; uniform sampler2D uMap, uNormal; ${HAZE} ${WARM}
      void main(){
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP); float up = 0.6;
        #ifndef SMOOTH
          vec3 b = texture2D(uNormal, vUv).xyz * 2.0 - 1.0;
          vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vUv), uy = dFdy(vUv);
          float det = ux.x * uy.y - uy.x * ux.y;
          vec3 t = normalize((dx * uy.y - dy * ux.y) * sign(det) + 1e-6), s = normalize((dy * ux.x - dx * uy.x) * sign(det) + 1e-6);
          n = normalize(n + (t * b.x + s * b.y) * 0.9);
          up = texture2D(uMap, vUv).g;
        #endif
        vec4 l = warm(vP);
        // It is metal: what one sees in it is his gold, the dark, and the blue of the open side
        vec3 r = reflect(-v, n); float d = max(0.0, dot(n, l.xyz)), m = max(0.0, dot(r, l.xyz));
        vec3 leaf = vec3(1.0, 0.47, 0.095) * (0.12 + 0.88 * up);
        vec3 c = leaf * (0.05 + 0.34 * d + 1.5 * m * m * m * m) * l.w + vec3(1.0, 0.68, 0.27) * pow(m, 36.0) * 2.2 * l.w * (0.15 + 0.85 * up);
        c += leaf * vec3(0.06, 0.17, 0.62) * smoothstep(0.1, 0.9, r.z) * smoothstep(-0.3, 0.5, r.y) * 0.35;
        // The night on its edges, from behind and from the open side
        c += vec3(0.020, 0.048, 0.130) * pow(max(0.0, 1.0 - abs(dot(n, v))), 2.5) * (0.4 + 0.6 * max(0.0, n.y));
        c += vec3(0.0016, 0.0042, 0.0130) * (0.5 + 0.5 * n.z) * (0.4 + up);
        gl_FragColor = vec4(haze(c, vP), 1.0);
      }`
  });
}

/**
 * The ceiling: beams, a roundel sunk in every coffer, an eight-sided well deeper still in the middle. It is one flat sheet:
 * what lies deeper is drawn where the eye would find it. `vAt` in metres from the middle.
 */
const painted = (well: number) =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `varying vec3 vP; varying vec2 vAt; void main(){ vAt = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP; varying vec2 vAt; ${HAZE} ${fx.NOISE} ${WARM}
      const float SIZE = 1.5, W = ${well.toFixed(2)}, LIP = 0.095;
      // Lines and teeth. w is how much of x one pixel covers: measured before any branch, for a neighbour may take another
      float line(float x, float a, float b, float w){ return clamp((x - a) / w + 0.5, 0.0, 1.0) * clamp((b - x) / w + 0.5, 0.0, 1.0); }
      float teeth(float x, float duty, float w){ vec2 p = vec2(x - 0.5 * w, x + 0.5 * w), n = floor(p) * duty + min(fract(p), vec2(duty)); return clamp((n.y - n.x) / w, 0.0, 1.0); }
      float oct(vec2 p){ return max(max(abs(p.x), abs(p.y)), (abs(p.x) + abs(p.y)) * 0.7071); }
      void main(){
        vec3 v = normalize(cameraPosition - vP), n = vec3(0.0, -1.0, 0.0), paint; float gold = 0.0, shade = 1.0;
        vec2 slip = -v.xz / max(-v.y, 0.15);
        float px = max(max(fwidth(vAt.x), fwidth(vAt.y)), 1e-4);
        float here = oct(vAt), sq = max(abs(vAt.x), abs(vAt.y));
        if (here < W) {
          // The well: from its edge, a wall with two gold threads, then its floor
          vec2 q = vAt + slip * 0.95; float o = oct(q), rr = length(q);
          if (here > W - 0.12) { paint = vec3(0.045, 0.012, 0.008); gold = 1.0; }
          else if (o > W - 0.12) {
            float side = max(0.001, o - here), k = (W - 0.12 - here) / side, w = px / side;
            n = vec3(0.0, 0.0, 1.0); paint = vec3(0.020, 0.050, 0.095); gold = line(k, 0.0, 0.10, w) + 0.7 * line(k, 0.45, 0.52, w); shade = 0.75;
          } else {
            float d = W - o;
            gold = line(d, 0.28, 0.33, px) + 0.75 * line(d, 0.12, 0.26, px) * teeth((abs(q.x) > abs(q.y) ? q.y : q.x) * 3.4, 0.5, 3.4 * px);
            gold += line(rr, W - 0.62, W - 0.56, px) + 0.35 * teeth(atan(q.y, q.x + 1e-5) * 7.639, 0.5, 7.639 * px / max(rr, 0.1)) * line(rr, W - 1.25, W - 0.62, px) + line(rr, W - 1.32, W - 1.25, px);
            paint = vec3(0.012, 0.032, 0.070); shade = 1.0 - 0.38 * smoothstep(W - 1.2, W, o);
          }
        } else if (sq < W) {
          // In the four corners around it, a plain field and its fillet
          paint = vec3(0.010, 0.055, 0.075); gold = line(min(W - sq, here - W), 0.10, 0.15, px);
        } else {
          vec2 q = (fract(vAt / SIZE) - 0.5) * SIZE; float e = 0.5 * SIZE - max(abs(q.x), abs(q.y));
          paint = vec3(0.045, 0.012, 0.008);
          if (e > LIP) {
            vec2 p = q + slip * 0.20; float deep = 0.5 * SIZE - max(abs(p.x), abs(p.y));
            if (deep < LIP) {
              // The side of the beam, gilt along its lower edge
              n = abs(p.y) > abs(p.x) ? vec3(0.0, 0.0, -sign(p.y)) : vec3(-sign(p.x), 0.0, 0.0);
              paint = vec3(0.075, 0.018, 0.010); float side = max(0.001, e - deep); gold = line((e - LIP) / side, 0.0, 0.16, px / side); shade = 0.8;
            } else {
              float r = length(p), a = atan(p.y, p.x + 1e-5);
              gold = 0.8 * line(deep, 0.21, 0.24, px) + 0.9 * line(r, 0.425, 0.465, px) + line(r, 0.0, 0.075, px) + 0.85 * line(r - 0.085 * abs(cos(a * 4.0)), 0.12, 0.24, px);
              gold += 0.6 * line(length(abs(p) - 0.40), 0.0, 0.085, px);
              paint = mix(vec3(0.010, 0.055, 0.075), vec3(0.120, 0.020, 0.012), line(r, 0.0, 0.43, px));
              // The beams throw their shade on it
              shade = 0.70 + 0.30 * smoothstep(LIP, 0.40, deep);
            }
          }
        }
        gold = clamp(gold, 0.0, 1.0) * (0.72 + 0.5 * noise(vAt * 9.0));
        vec4 l = warm(vP);
        float d = max(0.0, dot(n, l.xyz)), h = max(0.0, dot(n, normalize(l.xyz + v)));
        vec3 c = (paint * (0.20 + 0.9 * d) + vec3(1.0, 0.54, 0.16) * gold * (0.07 + 0.42 * d + 0.9 * pow(h, 14.0))) * l.w * shade;
        // What is left of the evening comes in from the open side
        c += vec3(0.0016, 0.0045, 0.0140) * (0.5 + 2.2 * gold) * smoothstep(${(T.z - 6).toFixed(1)}, ${(T.z + 9).toFixed(1)}, vP.z);
        gl_FragColor = vec4(haze(c, vP), 1.0);
      }`
  });

/** Red lacquer, on the beams around the ceiling and the rafters under the eaves. */
const lacquered = () =>
  new THREE.ShaderMaterial({
    vertexShader: `varying vec3 vN, vP; ${PLACE} void main(){ vN = normal; vec4 w = place(position); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN, vP; ${HAZE} ${WARM}
      void main(){
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP); vec4 l = warm(vP);
        float d = max(0.0, dot(n, l.xyz)), h = max(0.0, dot(n, normalize(l.xyz + v)));
        vec3 c = (vec3(0.115, 0.020, 0.011) * (0.16 + 0.95 * d) + vec3(0.30, 0.13, 0.04) * pow(h, 20.0)) * l.w;
        c += vec3(0.0030, 0.0080, 0.0240) * (0.4 + 0.6 * max(0.0, n.z));
        gl_FragColor = vec4(haze(c, vP), 1.0);
      }`
  });

/** White marble around the dragon of the stairs: a fillet on each side, clouds that roll between them, one thread of gold inside. */
const framed = ({ y, z, slope, half, long }: { y: number; z: number; slope: number; half: number; long: number }) =>
  new THREE.ShaderMaterial({
    uniforms: { uAt: { value: new THREE.Vector4(y, z, Math.cos(slope), Math.sin(slope)) }, uHalf: { value: new THREE.Vector2(half, long / 2) } },
    vertexShader: `varying vec3 vN, vP; ${PLACE} void main(){ vN = normal; vec4 w = place(position); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN, vP; uniform vec4 uAt; uniform vec2 uHalf; ${HAZE} ${WARM}
      float bump(float x, float w, float px){ return 1.0 - smoothstep(w - px, w + px, abs(x)); }
      void main(){
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP); vec4 l = warm(vP);
        // Where one is on it, from its middle: across, then up along the slope
        vec2 q = vec2(vP.x, (vP.z - uAt.y) * uAt.z + (uAt.x - vP.y) * uAt.w), out_ = abs(q) - uHalf;
        bool aside = out_.x > out_.y; float e = max(out_.x, out_.y), along = aside ? q.y : q.x, px = max(0.004, 0.7 * (fwidth(q.x) + fwidth(q.y)));
        float up = smoothstep(0.55, 0.9, dot(n, vec3(0.0, uAt.z, uAt.w)));
        float edges = bump(e - 0.195, 0.022, px) + bump(e - 0.005, 0.020, px);
        // Each wave closes on its own eye
        float k = fract(along / 0.30) - 0.5; vec2 c = vec2(k * 0.30, e - 0.095); float r = length(c), turn = atan(c.y, c.x + 1e-5);
        float roll = bump(r - 0.058 + 0.0075 * turn, 0.011, px) + bump(r, 0.013, px) + 0.8 * bump(c.y - 0.052 * cos(k * 6.2832), 0.009, px) * smoothstep(0.055, 0.075, r);
        float cut = clamp(edges + roll, 0.0, 1.0);
        vec3 white = vec3(0.62, 0.78, 1.06);
        vec3 light = white * mix(0.020, mix(0.045, 0.30, cut), up) + vec3(1.0, 0.50, 0.15) * max(0.0, dot(n, l.xyz)) * l.w * mix(0.035, 0.20, cut);
        // The thread of gold along the picture
        light = mix(light, vec3(0.42, 0.21, 0.055), bump(e + 0.030, 0.012, px) * up);
        light *= 0.75 + 0.25 * smoothstep(-uHalf.y, uHalf.y, -q.y);
        gl_FragColor = vec4(haze(light, vP), 1.0);
      }`
  });

/** A ball of polished silver: it holds the whole hall, his gold in the middle of it. */
const mirror = () =>
  new THREE.ShaderMaterial({
    vertexShader: `varying vec3 vN, vP; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN, vP; ${WARM}
      void main(){
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP), r = reflect(-v, n);
        vec4 l = warm(vP);
        vec3 c = mix(vec3(0.004, 0.012, 0.040), vec3(0.030, 0.075, 0.190), smoothstep(-0.1, 0.35, r.y) * (1.0 - smoothstep(0.30, 0.75, r.y)));
        // The painted ceiling above it
        c = mix(c, vec3(0.10, 0.035, 0.014), smoothstep(0.15, 0.45, r.y));
        // The two walls of silk, lit from their feet
        c += vec3(0.42, 0.30, 0.19) * smoothstep(0.62, 0.9, abs(r.x)) * (1.0 - smoothstep(-0.25, 0.22, r.y)) * 0.5 * smoothstep(-0.3, 0.6, r.z);
        float spot = max(0.0, dot(r, l.xyz));
        c += vec3(1.6, 0.86, 0.24) * smoothstep(0.80, 0.97, spot) + vec3(0.5, 0.24, 0.06) * pow(spot, 5.0);
        c += vec3(0.015, 0.030, 0.065) * pow(max(0.0, 1.0 - dot(n, v)), 3.0);
        gl_FragColor = vec4(c, 1.0);
      }`
  });

/** @param ceiling how high it hangs, from where to where @param slab the marble dragon of the stairs, which gets a frame */
export function buildCanopy({ high, m, kit }: Workshop, ceiling: { y: number; half: number; front: number; rear: number }, slab: { y: number; z: number; slope: number; half: number; long: number }) {
  const group = new THREE.Group();
  const quiet = { cast: false, receive: false };
  const leaf = gilded({});
  const scales = gilded(m.goldScales);
  const sculpted = gilded(kit.material as THREE.MeshStandardMaterial);
  const chased = gilded(m.goldChased, 1.9);

  // ── The ceiling ──────────────────────────────────────────────────────────
  const WELL = 3;
  const mid = T.z + 3;
  const top = new THREE.PlaneGeometry(ceiling.half * 2, ceiling.front - ceiling.rear).rotateX(-Math.PI / 2).translate(0, 0, (ceiling.front + ceiling.rear) / 2 - mid);
  const roof = new THREE.Mesh(top, painted(WELL));
  roof.position.set(0, ceiling.y, mid);
  group.add(roof);
  // Beams close it on three sides, with a gilt bead; beyond them, rafters go out to the eaves
  const depth = ceiling.front - ceiling.rear;
  const [closed, beads] = [new Pile(), new Pile()];
  const lacquer = lacquered();
  for (const d of [-1, 1]) {
    closed.box(lacquer, 0.5, 0.62, depth + 0.5, d * (ceiling.half + 0.25), ceiling.y - 0.05, (ceiling.front + ceiling.rear - 0.5) / 2);
    for (const [dx, dy] of [[-0.02, -0.33], [0.5, -0.33]] as const) beads.box(leaf, 0.06, 0.05, depth, d * (ceiling.half + dx), ceiling.y + dy, (ceiling.front + ceiling.rear) / 2);
    for (let z = ceiling.front - 0.3; z > ceiling.rear; z -= 0.5) closed.box(lacquer, 1.9, 0.2, 0.17, d * (ceiling.half + 1.42), ceiling.y + 0.12, z);
  }
  closed.box(lacquer, ceiling.half * 2 + 1, 0.62, 0.5, 0, ceiling.y - 0.05, ceiling.rear - 0.25);
  beads.box(leaf, ceiling.half * 2, 0.05, 0.06, 0, ceiling.y - 0.33, ceiling.rear + 0.02);
  // The marble dragon of the stairs lies in a frame of the same marble
  const lie = mat4(0, slab.y, slab.z, 0, 1, slab.slope);
  const stone = framed(slab);
  for (const d of [-1, 1]) {
    closed.add(stone, new THREE.BoxGeometry(0.26, 0.16, slab.long + 0.44).translate(d * (slab.half + 0.09), 0, 0), lie);
    closed.add(stone, new THREE.BoxGeometry(slab.half * 2 + 0.44, 0.158, 0.26).translate(0, 0, d * (slab.long / 2 + 0.09)), lie);
  }
  closed.into(group, quiet);
  beads.into(group, quiet);
  // Its dragon goes round the well, then leans down toward whoever is there
  const turns = Array.from({ length: 40 }, (_, i) => {
    const k = i / 39;
    const a = Math.PI * (0.35 + 3.2 * k);
    const r = 2.32 - 0.10 * Math.sin(k * 27) - 1.5 * THREE.MathUtils.smoothstep(k, 0.42, 1);
    return V(Math.cos(a) * r, -0.34 - 0.62 * k, Math.sin(a) * r);
  });
  turns.push(V(0.62, -1.02, -0.52), V(0.78, -1.12, 0.02), V(0.58, -1.24, 0.52), V(0.24, -1.38, 0.92));
  const coiled = dragon(kit, turns, {
    radius: 0.23,
    up: (p, _, t) => V(p.x, 0.9, p.z).normalize().lerp(V(0, 1, 0), THREE.MathUtils.smoothstep(t, 0.86, 0.96)),
    legs: [[0.22, 1], [0.34, -1], [0.52, 1], [0.66, -1]],
    legScale: 1.35,
    headScale: 1.7,
    splay: 1,
    detail: high ? 0.7 : 0.35
  });
  const there = [mat4(0, ceiling.y, mid)];
  group.add(instances(coiled.scales, scales, there, quiet), instances(coiled.rest, sculpted, there, quiet));
  // It holds a mirror ball by a cord, and six pearls hang around it
  const ball = V(-0.12, ceiling.y - 2.5, mid + 1.5);
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 22), mirror());
  sphere.position.copy(ball);
  group.add(sphere);
  group.add(
    instances(
      merged(
        new THREE.CylinderGeometry(0.018, 0.018, 0.75, 5).translate(0, 0.7, 0),
        lathe([[0, 0.30], [0.13, 0.30], [0.16, 0.36], [0.07, 0.44], [0.05, 0.52], [0, 0.54]], 14),
        ...Array.from({ length: 6 }, (_, i) => new THREE.SphereGeometry(0.075, 10, 8).translate(Math.cos((i * Math.PI) / 3 + 0.3) * 0.52, 0.30, Math.sin((i * Math.PI) / 3 + 0.3) * 0.52)),
        new THREE.TorusGeometry(0.52, 0.014, 4, 40).rotateX(Math.PI / 2).translate(0, 0.38, 0),
        taper([V(0, -0.34, 0), V(0.01, -0.6, 0), V(-0.01, -0.95, 0)], (t) => 0.035 + 0.03 * t, 6, 6)
      ),
      leaf, [mat4(ball.x, ball.y, ball.z)], quiet
    )
  );

  // ── His seat ─────────────────────────────────────────────────────────────
  // Along the edge of its back, a rounded moulding and a thinner one; cloud scrolls between them and below
  const z = T.z - 4.96;
  const edge = (inset: number) => ([[-4.5, 0.4], [-4.5, 6.5], [-3.7, 7.9], [-2.8, 8.7], [2.8, 8.7], [3.7, 7.9], [4.5, 6.5], [4.5, 0.4]] as const).map(([x, y]) => V(x * (1 - inset / 4.5), y - (y > 1 ? inset * 0.75 : 0), 0));
  const rail = (inset: number, r: number) => {
    const p = edge(inset);
    return p.slice(1).map((b, i) => {
      const a = p[i]!;
      const l = b.distanceTo(a);
      return new THREE.CapsuleGeometry(r, l, 4, 8).applyMatrix4(new THREE.Matrix4().compose(a.clone().lerp(b, 0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), V(1, 1, 1)));
    });
  };
  const panel = new THREE.ShapeGeometry(new THREE.Shape(edge(0.12).map((p) => new THREE.Vector2(p.x, p.y))));
  group.add(
    instances(merged(...rail(0.02, 0.11), ...rail(0.62, 0.055)), leaf, [mat4(0, T.y, z + 0.08)], quiet),
    instances(panel, chased, [mat4(0, T.y, z)], quiet)
  );
  // The front of the seat, between his legs
  group.add(instances(new THREE.PlaneGeometry(7.5, 3.3), chased, [mat4(0, T.y + 1.75, T.z - 1.79)], quiet), instances(new THREE.BoxGeometry(7.6, 0.12, 0.12), leaf, [mat4(0, T.y + 3.42, T.z - 1.8)], quiet));
  // Two dragons climb its shoulders and look out over them
  const climb = [V(-4.35, 2.6, 0.1), V(-4.75, 3.7, 0.12), V(-4.45, 4.9, 0.2), V(-4.85, 6.0, 0.16), V(-4.62, 7.1, 0.2), V(-3.95, 7.9, 0.24), V(-3.62, 8.7, 0.3), V(-3.85, 9.45, 0.42), V(-4.3, 9.78, 0.7), V(-4.72, 9.72, 1.02)];
  const guard = dragon(kit, climb, {
    radius: 0.2,
    up: (p, q, t) => V(-q.y, q.x, 0).multiplyScalar(-1).normalize().lerp(V(0.1, 1, -0.1), THREE.MathUtils.smoothstep(t, 0.84, 0.95)),
    legs: [[0.3, 1], [0.36, -1], [0.64, 1], [0.7, -1]],
    legScale: 1.2,
    headScale: 1.75,
    detail: high ? 0.7 : 0.35
  });
  // and two more lie along its arms, and raise their heads at the end: on a phone they would be too small to be seen
  const rest = high && dragon(kit, [V(0.1, 0.05, -4.1), V(-0.08, 0.16, -3.3), V(0.08, 0.2, -2.5), V(-0.06, 0.22, -1.7), V(0.04, 0.24, -0.95), V(0, 0.36, -0.3), V(0, 0.72, 0.12), V(0, 1.16, 0.22), V(0, 1.42, 0.52), V(0, 1.38, 0.95)], {
    radius: 0.25,
    up: (_, q, t) => V(0, q.z, -q.y).normalize().lerp(V(0, 1, -0.1), THREE.MathUtils.smoothstep(t, 0.86, 0.96)),
    legs: [[0.3, 1], [0.36, -1], [0.62, 1], [0.665, -1]],
    legScale: 1.15,
    headScale: 1.6,
    detail: 0.7
  });
  for (const d of [1, -1]) {
    const arm = mat4(4.1, T.y + 4.98, T.z - 1.5);
    for (const [g, mat, at] of [[guard.scales, scales, mat4(0, T.y, z)], [guard.rest, sculpted, mat4(0, T.y, z)], ...(rest ? ([[rest.scales, scales, arm], [rest.rest, sculpted, arm]] as const) : [])] as const) {
      const mesh = instances(g, mat, [at], quiet);
      mesh.scale.x = d;
      group.add(mesh);
    }
    // Under each, the end of the arm is chased
    group.add(instances(new THREE.PlaneGeometry(0.7, 4.3), chased, [mat4(d * 4.1, T.y + 2.45, T.z - 1.68)], quiet));
  }

  // Not in the black mirror of the floor: it is too far from there to show
  group.traverse((o) => o.layers.set(1));
  group.visible = false;
  return {
    group,
    /** @param near the visitor is at his feet, or about to be */
    update: (near: boolean) => void (group.visible = near)
  };
}
