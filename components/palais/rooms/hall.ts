import * as THREE from 'three';
import { ashFrom, NIGHT, NIGHT_COURT, type Night } from '@/lib/palais/night';
import { DOOR, DOORS, TERRACE as P } from '@/lib/palais/rooms';
import { instances, lathe, mat4, merged, Pile, random, std } from '../build';
import { createBowed, type Bowed } from '../bowed';
import * as fx from '../effects';
import { GlossyFloor } from '../GlossyFloor';
import type { Workshop } from '../materials';
import { matterProps } from '../relief';
import { createSpirit } from '../spirit';
import * as tex from '../textures';
import { clingingDragon } from '../wound';
import { AT_HIS_FEET, backdrop, hazy } from './air';
import { buildBeyond } from './beyond';
import { ringOfFire } from './ring';
import { bronze, column, felt, marble } from './bronze';
import { buildBurners, stands } from './burners';
import { buildCanopy } from './canopy';
import type { Companions } from './companions';
import { buildDouble } from './double';
import { footing } from './footing';
import { buildPavilion, PAVILION } from './pavilion';
import { buildSilk } from './silk';
import type { Visitor } from './visitor';

/**
 * The great hall, under the sky, where the emperor is a giant: a black mirror
 * on either side of a carpet, two lanes for his court, walls of silk lit from
 * their feet, and a dark pavilion against the blue of the night. See
 * lib/palais/night.ts for where things are, film.ts for what one sees of them.
 */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { throne: T, lower: A, upper: B, runner: R, border: EDGE, mirror: M, lane: L, columns: C, curb: CURB, ledge: LEDGE, rows: ROWS, height: H, wall: W } = NIGHT;
const still = { cast: false };

/** What the wind makes of those who are gone: violet flames, and what glitters in them. */
function embers(high: boolean, ash: THREE.IUniform, court: typeof NIGHT_COURT) {
  const rnd = random(99);
  const each = high ? 34 : 14;
  const n = court.length * each;
  const from = new Float32Array(n * 4);
  const seed = new Float32Array(n * 4);
  court.forEach((c, i) => {
    const away = ashFrom(c);
    for (let k = 0; k < each; k++) {
      const flame = k < each * 0.4 ? 1 : 0;
      from.set([c.x + (rnd() - 0.5) * 1.1, P + c.y + rnd() * 0.75, c.z + (rnd() - 0.5) * 1.7, away + (flame ? rnd() * 24 : 6 + rnd() * 26)], (i * each + k) * 4);
      seed.set([rnd(), rnd(), rnd(), flame], (i * each + k) * 4);
    }
  });
  const quad = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.getAttribute('position'));
  g.setAttribute('uv', quad.getAttribute('uv'));
  g.setAttribute('aFrom', new THREE.InstancedBufferAttribute(from, 4));
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      ...fx.ADDED,
      uniforms: { uTime: fx.time, uAsh: ash },
      vertexShader: /* glsl */ `
        attribute vec4 aFrom, seed; uniform float uTime, uAsh; varying vec2 vUv, vOwn; varying float vA, vFlame, vLow;
        void main(){
          vUv = uv; vFlame = seed.w; vOwn = seed.xy * 40.0;
          float t = clamp((uAsh - aFrom.w) / mix(50.0, 46.0, seed.w), 0.0, 1.0);
          float r = 1.0 - pow(1.0 - t, 1.8), a = seed.x * 6.283 + r * 2.2;
          vec3 p = aFrom.xyz + vec3(cos(a) * (0.3 + seed.y), 0.0, sin(a) * (0.3 + seed.y)) * r * mix(0.9, 0.25, seed.w);
          // Most flames lick the ground around them, others run up the cloths behind
          float low = seed.w * step(seed.y, 0.62), high = seed.w - low;
          p.xz += vec2(cos(a), sin(a)) * 0.7 * r * low; p.x += sign(p.x) * 1.5 * r * high;
          p.y += r * (seed.w < 0.5 ? 0.3 + 2.2 * seed.z : low > 0.5 ? 0.10 + 0.30 * seed.z : 0.9 + 1.4 * seed.z); vLow = low;
          vA = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.4, 1.0, t)) * mix(0.5 + 0.5 * sin(uTime * 9.0 + seed.y * 50.0), 1.0, seed.w);
          vec4 mv = viewMatrix * vec4(p, 1.0);
          // Far away they pile up on one another: each counts for less
          vA *= min(1.0, pow(mix(14.0, 10.0, seed.w) / max(0.1, -mv.z), 1.3));
          float c = cos(a * 3.0), s = sin(a * 3.0);
          mv.xy += seed.w < 0.5 ? mat2(c, -s, s, c) * position.xy * (0.05 + 0.09 * seed.y * seed.y) : (position.xy + vec2(0.0, 0.34 * low)) * (low > 0.5 ? vec2(0.9 + 0.6 * seed.z, 0.8 + 0.6 * seed.x) : vec2(0.7 + 0.5 * seed.y, 1.1 + 0.8 * seed.z)) * (0.6 + 0.5 * r);
          gl_Position = t > 0.0 && t < 1.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv, vOwn; varying float vA, vFlame, vLow; uniform float uTime; ${fx.NOISE}
        void main(){
          vec2 q = vUv * 2.0 - 1.0;
          // A spark: a white heart in a violet halo
          float d = dot(q, q); vec3 spark = (vec3(0.8, 0.22, 2.2) * exp(-5.0 * d) + vec3(1.6, 1.1, 2.4) * exp(-26.0 * d)) * (1.0 - smoothstep(0.6, 1.0, d));
          float lick = fbm(vec2(q.x * 2.8 + vOwn.x, q.y * 2.3 - uTime * 1.9 + vOwn.y));
          float flame = smoothstep(0.46, 0.98, lick + 0.42 * (1.0 - length(q * vec2(1.25, 0.95)))) * (1.0 - smoothstep(0.3, 1.0, length(q)));
          gl_FragColor = vec4(mix(spark, mix(vec3(0.054, 0.003, 0.16), vec3(0.060, 0.003, 0.30), vLow) * flame, vFlame) * vA, 1.0);
        }`
    })
  );
  m.frustumCulled = false;
  m.layers.set(1);
  m.renderOrder = 11;
  return m;
}

/** A doorway behind the cloths, into one of the side rooms. */
function doorway(p: Pile, m: { lacquer: THREE.Material; dark: THREE.Material; gold: THREE.Material; chased: THREE.Material }, d: number, z: number) {
  const { w, h } = DOOR;
  for (const e of [-1, 1]) {
    p.box(m.lacquer, 0.66, h + 0.3, 0.3, d * 11.6, P + (h + 0.3) / 2, z + e * (w / 2 + 0.15));
    // The reveal: chased gold in a lacquer frame, seen from close as one walks through
    p.box(m.dark, 0.68, h, 0.05, d * 11.6, P + h / 2, z + e * (w / 2 + 0.01));
    p.box(m.chased, 0.4, h - 0.7, 0.05, d * 11.6, P + h / 2, z + e * (w / 2));
    for (const x of [-0.33, 0.33]) p.box(m.gold, 0.05, h, 0.06, d * 11.6 + x, P + h / 2, z + e * (w / 2 + 0.01));
  }
  p.box(m.lacquer, 0.7, 0.42, w + 1.2, d * 11.6, P + h + 0.21, z);
  p.box(m.chased, 0.74, 0.16, w + 0.9, d * 11.6, P + h + 0.21, z);
}

export async function buildHall(shop: Workshop, likeness: Bowed, someone: Visitor, others: Companions, calm: boolean) {
  const { high, m, art, kit, glow, pause } = shop;
  const group = new THREE.Group();
  group.name = 'hall';
  const court = NIGHT_COURT;
  const [NEAR, FAR] = [-0.4, A.from];
  const long = NEAR - FAR;
  const mid = (NEAR + FAR) / 2;
  const { sky, narrow } = backdrop();
  group.add(sky);

  // ── What it is made of ───────────────────────────────────────────────────
  const dark = hazy(std({ color: '#0a0d16', roughness: 0.42 }));
  const matt = hazy(std({ color: '#090c15', roughness: 0.92 }));
  const gold = hazy(std({ color: '#d99a35', metalness: 1, roughness: 0.33, emissive: '#c77a1e', emissiveIntensity: 0.06 }));
  const chased = hazy(m.goldChased.clone());
  chased.userData.tile = 0.62;
  // In a slit between two cloths it would be a string of lamps
  const reveal = hazy(m.goldChased.clone(), { name: 'reveal', head: '', body: 'gl_FragColor.rgb *= 1.0 - smoothstep(6.5, 10.0, length(vHall - cameraPosition));' });
  reveal.userData.tile = 0.62;
  const bronzed = tex.bronze(art);
  const cast = bronze(bronzed, { rings: true, cold: 0.45 });
  const worn = bronze(bronzed, { amber: 0.16, cold: 0.22, flat: true });

  // ── Ground ───────────────────────────────────────────────────────────────
  const slate = { map: m.stone[0].clone(), normalMap: m.stone[1].clone(), roughnessMap: m.stone[2].clone() };
  for (const t of Object.values(slate)) t.repeat.set(3.4, 18);
  const floor = new GlossyFloor(
    new THREE.PlaneGeometry(M * 2, long).rotateX(-Math.PI / 2),
    std({ ...slate, color: '#0b0f18', roughness: 0.12, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 0.1 }),
    {
      resolution: high ? 720 : 360, strength: 1.05, ripple: 0.012, blur: 0, dull: true,
      // The blue of the air lies on it, thicker as one looks further
      mist: {
        name: 'air',
        uniforms: { uTime: fx.time },
        head: `uniform float uTime; ${fx.NOISE}`,
        body: `{ float away = length(vFloor - cameraPosition); outgoingLight += vec3(0.030, 0.061, 0.166) * smoothstep(2.0, 17.0, away) * (0.55 + 0.9 * fbm(vFloor.xz * vec2(0.5, 0.22) + vec2(uTime * 0.02, 0.0))); }`
      }
    }
  );
  floor.position.set(0, P + 0.005, mid);
  group.add(floor);

  const ground = new Pile();
  const lanes = new Pile();
  const blue = felt();
  // The edge of the step: a white line for the film, a thread of gold from his feet
  const trim = hazy(new THREE.MeshBasicMaterial({ fog: false }), { name: 'trim', head: AT_HIS_FEET, body: 'gl_FragColor.rgb = mix(vHall.y < ' + (P + CURB + 0.1).toFixed(2) + ' ? vec3(0.030, 0.042, 0.080) : vec3(0.15, 0.19, 0.30), vec3(0.085, 0.036, 0.010), atHisFeet());' });
  // In the film its face goes into the mist of the floor a few metres ahead
  const kerb = hazy(dark.clone(), { name: 'kerb', head: AT_HIS_FEET, body: 'gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.010, 0.026, 0.082), 0.85 * (1.0 - atHisFeet()) * smoothstep(3.5, 13.0, length(vHall - cameraPosition)));' });
  /** Where the cloths open, the step they lie on sinks into the ground. */
  const steps: { mesh: THREE.Object3D; door: number }[] = [];
  const WAY = 2.9;
  for (const d of [-1, 1]) {
    lanes.box(blue, L - M - 0.2, CURB, long, d * (M + 0.2 + (L - M - 0.2) / 2), P + CURB / 2, mid);
    ground.box(kerb, 0.14, CURB + 0.02, long, d * (M + 0.09), P + CURB / 2, mid);
    // (its bare corner: what the black floor gives back of it)
    ground.box(trim, 0.02, 0.022, long, d * (M + 0.012), P + CURB - 0.004, mid);
    // A step up to the cloths, cut before each door
    const doors = DOORS.map((o, i) => ({ ...o, i })).filter((o) => o.side === d).sort((a, b) => b.z - a.z);
    let from = NEAR;
    for (const to of [...doors.map((o) => o.z + WAY / 2), S_END]) {
      ground.box(dark, W - L, LEDGE, from - to, d * (L + (W - L) / 2), P + LEDGE / 2, (from + to) / 2);
      ground.box(trim, 0.05, 0.03, from - to, d * (L - 0.01), P + LEDGE - 0.02, (from + to) / 2);
      from = to - WAY;
    }
    for (const { z, i } of doors) {
      const p = new Pile();
      p.box(dark, W - L, LEDGE, WAY, d * (L + (W - L) / 2), P + LEDGE / 2, z);
      p.box(trim, 0.05, 0.03, WAY, d * (L - 0.01), P + LEDGE - 0.02, z);
      const step = new THREE.Group();
      p.into(step, still);
      group.add(step);
      steps.push({ mesh: step, door: i });
    }
  }
  lanes.into(group, still);
  // The carpet: pale silk, and a braid on either side
  const pale = felt(true);
  const way = new THREE.PlaneGeometry(R * 2, long).rotateX(-Math.PI / 2);
  const thread = matterProps(tex.braid(), 1);
  // Its dye goes from gold to moss, to rose and to cream along the way; far off, all one sees of it is how pale it is
  const silken = (k: number) => ({
    name: 'silken',
    uniforms: { uSilk: { value: k } },
    head: `uniform float uSilk; ${fx.NOISE}`,
    body: /* glsl */ `{
      float far = smoothstep(3.0, 15.0, length(vHall - cameraPosition)), at = vHall.z * 0.62 + 3.0 * sign(vHall.x), dye = noise(vec2(at, 2.0)), one = noise(vec2(at * 1.7, 9.0));
      vec3 tint = mix(vec3(1.0, 0.92, 0.80), vec3(0.72, 1.08, 0.72), smoothstep(0.50, 0.68, dye)); tint = mix(tint, vec3(1.15, 0.72, 0.62), (1.0 - smoothstep(0.20, 0.34, dye)) * 0.8); tint = mix(tint, vec3(1.15, 0.86, 0.50), smoothstep(0.62, 0.80, one) * 0.7);
      // Between the threads the silk is black
      float sewn = smoothstep(0.015, 0.12, dot(totalEmissiveRadiance, vec3(0.3, 0.5, 0.2)));
      gl_FragColor.rgb *= tint * mix(mix(0.12, 1.0, sewn), 1.0, 0.75 * far) * mix(vec3(1.9, 1.8, 1.6), vec3(4.3, 4.7, 5.2), far) * uSilk; gl_FragColor.rgb /= 1.0 + 0.35 * gl_FragColor.rgb;
    }`
  });
  const braided = hazy(std({ ...thread, color: '#4a4a4a', emissive: '#ffe7a6', emissiveMap: thread.map, emissiveIntensity: 0.46 }), silken(1));
  const stone = silken(0.5);
  // That of the lanes is narrow in the film, and a few metres ahead only a pale line, dimmer on the left
  const inlaid = hazy(std({ ...thread, color: '#4a4a4a', emissive: '#ffe7a6', emissiveMap: thread.map, emissiveIntensity: 0.46 }), {
    ...stone,
    name: 'inlaid',
    head: stone.head + AT_HIS_FEET,
    body: `${stone.body} { float off = abs(abs(vHall.x) - ${(M + 0.12).toFixed(2)}), film = 1.0 - atHisFeet(), line = smoothstep(4.0, 9.0, length(vHall - cameraPosition)); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(gl_FragColor.rgb, vec3(0.20, 0.235, 0.27) * (vHall.x < 0.0 ? 0.55 : 1.0), line) * (1.0 - smoothstep(0.024, 0.030, off - 0.012 * line)), film); }`
  });
  const edge = new THREE.PlaneGeometry(EDGE, long).rotateX(-Math.PI / 2);
  const euv = edge.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < euv.count; i++) euv.setY(i, euv.getY(i) * (long / 1.05));
  group.add(
    instances(way, pale, [mat4(0, P + 0.03, mid)], still),
    instances(edge, braided, [-1, 1].map((d) => mat4(d * (R + EDGE / 2), P + 0.045, mid)), still),
    // The stone edge of the lanes, inlaid
    instances(edge, inlaid, [-1, 1].map((d) => mat4(d * (M + 0.12), P + CURB + 0.03, mid, 0, [0.75, 1, 1])), still)
  );
  await pause();

  // ── The stairs ───────────────────────────────────────────────────────────
  // From close, their edges are gold, brighter as one comes up to him; the lower thread lies in the shade of the step
  const gilt = (k: number) =>
    hazy(std({ color: '#c9b46a', metalness: 0.3, roughness: 0.5, emissive: '#e2d290', emissiveIntensity: 0.95 }), {
      name: 'gilt',
      uniforms: { uGilt: { value: k } },
      head: `uniform float uGilt; ${AT_HIS_FEET}`,
      body: `gl_FragColor.rgb *= mix(vec3(1.0), vec3(0.71, 0.38, 0.037) * uGilt * mix(0.35, 1.0, smoothstep(1.2, 4.4, vHall.y)) * mix(1.0, 0.45, smoothstep(1.5, 5.5, abs(vHall.x))), atHisFeet());`
    });
  const lip = gilt(1);
  const thin = gilt(0.25);
  // Stone worn by all those who went up, and on it the gold of his knees
  const tread = hazy(std({ color: '#0a0d16', roughness: 0.42 }), {
    name: 'tread',
    head: AT_HIS_FEET + fx.NOISE,
    body: /* glsl */ `{
      vec3 nW = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      float near = atHisFeet(), stone = 0.60 + 0.80 * noise(vHall.xz * vec2(1.7, 6.0)) * (0.7 + 0.6 * noise(vHall.xz * vec2(7.0, 19.0)));
      vec3 to = vec3(0.0, ${(T.y + 7.2).toFixed(2)}, ${(T.z + 3.6).toFixed(2)}) - vHall; float d2 = dot(to, to);
      gl_FragColor.rgb *= mix(1.0, stone, near);
      gl_FragColor.rgb += vec3(0.115, 0.052, 0.012) * stone * near * exp(-vHall.x * vHall.x / 7.5) * max(0.0, dot(nW, to)) * 110.0 / (d2 * sqrt(d2));
      // Seen from its edge, thinner than the screen can draw, the top of a step would blink
      if (nW.y > 0.5) gl_FragColor.rgb *= mix(1.0, smoothstep(0.015, 0.07, abs(dot(nW, normalize(cameraPosition - vHall)))), near);
    }`
  });
  const TOP = T.y - P;
  const bars = new Pile();
  const flight = ({ from, to, half, steps: n }: { from: number; to: number; half: number; steps: number }, y0: number, rise: number, hole: number) => {
    const run = (from - to) / n;
    for (let i = 0; i < n; i++) {
      const h = y0 + ((i + 1) * rise) / n;
      ground.box(tread, half * 2, h, run + 0.02, 0, P + h / 2, from - (i + 0.5) * run);
      // Their edges are inlaid with short bars of gold
      const count = Math.round((half - hole) / 0.62);
      for (const d of [-1, 1])
        for (let k = 0; k < count; k++) {
          const w = (half - hole) / count;
          for (const [mat, dy] of [[lip, -0.03], [thin, -0.13]] as const) bars.box(mat, w * 0.74, 0.045, 0.03, d * (hole + (k + 0.5) * w), P + h + dy, from - i * run + 0.012);
        }
    }
  };
  // The film sees them from too far for that: rows of short pale dashes, closer together, along the line of their edges
  const rows = new Pile();
  const chalk = hazy(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.05, 1.22, 1.45), fog: false }));
  const dashes = ({ from, to, half, steps: n }: { from: number; to: number; half: number; steps: number }, y0: number, rise: number, hole: number, seen: number) => {
    const count = Math.round((half - hole) / 0.62);
    const w = (half - hole) / count;
    for (let i = 0; i < seen; i++) {
      const up = ((i + 0.62) * rise) / seen;
      const z = from - (Math.max(0, (up * n) / rise - 1) * (from - to)) / n + 0.03;
      for (const d of [-1, 1]) for (let k = 0; k < count; k++) rows.box(chalk, w * 0.60, 0.066, 0.02, d * (hole + (k + 0.5) * w), P + y0 + up, z);
    }
  };
  dashes(A, 0, A.rise, 0, 6);
  dashes(B, A.rise, TOP - A.rise, B.slab + 0.12, 14);
  flight(A, 0, A.rise, 0);
  ground.box(dark, A.half * 2, A.rise, A.to - B.from + 0.02, 0, P + A.rise / 2, (A.to + B.from) / 2);
  flight(B, A.rise, TOP - A.rise, B.slab + 0.12);
  // The black stone does not send them back: there they would look like lit windows
  const inlays = new THREE.Group();
  bars.into(inlays, still);
  const dashed = new THREE.Group();
  rows.into(dashed, still);
  for (const o of [...inlays.children, ...dashed.children]) o.layers.set(1);
  group.add(inlays, dashed);
  ground.box(dark, 25, TOP, 30, 0, P + TOP / 2, B.to - 15);
  for (const d of [-1, 1]) {
    // On either side of the narrow flight, the terrace, and what stands on its edge
    ground.box(dark, 12.5 - B.half, TOP, 1.6, d * (B.half + (12.5 - B.half) / 2), P + TOP / 2, B.to + 0.8);
    ground.box(matt, 12.5 - A.half, A.rise, 5.4, d * (A.half + (12.5 - A.half) / 2), P + A.rise / 2, A.to - 1.2);
    ground.box(gold, 12.5 - B.half, 0.05, 0.1, d * (B.half + (12.5 - B.half) / 2), T.y - 0.08, B.to + 1.62);
  }
  // A dragon of white marble rises in the middle of the narrow flight
  const rise = TOP - A.rise;
  const slope = Math.atan2(rise, B.from - B.to);
  const slant = Math.hypot(rise, B.from - B.to) + 0.5;
  const [sy, sz] = [P + A.rise + rise / 2, (B.from + B.to) / 2];
  const carving = instances(new THREE.PlaneGeometry(B.slab * 2, slant).rotateX(-Math.PI / 2), marble(art.slab), [mat4(0, sy + 0.42, sz + 0.12, 0, 1, slope)], still);
  // Too bright a stain for the black stone
  carving.layers.set(1);
  group.add(
    carving,
    instances(new THREE.BoxGeometry(B.slab * 2 + 0.24, 0.3, slant + 0.16), dark, [mat4(0, sy + 0.24, sz + 0.1, 0, 1, slope)], still)
  );
  // Balusters along both flights and the edge of the terrace
  const post = merged(new THREE.BoxGeometry(0.2, 0.95, 0.2).translate(0, 0.47, 0), lathe([[0, 0.93], [0.12, 0.93], [0.14, 0.97], [0.09, 1.05], [0.14, 1.17], [0.11, 1.32], [0, 1.42]], 10));
  const posts: THREE.Matrix4[] = [];
  const rail = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, n: number) => {
    for (let i = 0; i <= n; i++) posts.push(mat4(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, z0 + ((z1 - z0) * i) / n));
    const dir = V(x1 - x0, y1 - y0, z1 - z0);
    const l = dir.length();
    const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir.normalize()));
    for (const h of [0.84, 0.4]) ground.add(dark, new THREE.BoxGeometry(0.09, 0.09, l).applyMatrix4(turn), mat4((x0 + x1) / 2, (y0 + y1) / 2 + h, (z0 + z1) / 2));
  };
  for (const d of [-1, 1]) {
    rail(d * (A.half + 0.1), P, A.from, d * (A.half + 0.1), P + A.rise, A.to, 2);
    rail(d * (B.half + 0.1), P + A.rise, B.from, d * (B.half + 0.1), T.y, B.to, 3);
    rail(d * (B.half + 0.1), T.y, B.to + 1.5, d * 12.3, T.y, B.to + 1.5, 7);
    // It stops where the last cloth lies on the ground
    rail(d * (A.half + 0.1), P + A.rise, A.to - 0.1, d * (L - 0.15), P + A.rise, A.to + 0.36, 1);
  }
  group.add(instances(post, dark, posts, still));

  // Censers at the head of each flight; a lamp on a stand below, on a long table above
  const censers = [-1, 1].flatMap((d) => [stands(d * 6.2, P + A.rise, A.to - 0.95, 0.3 * d), stands(d * 5.6, T.y, B.to - 4.2, -0.2 * d)]);
  const tables = [-1, 1].flatMap((d) => [[d * 7.5, A.to - 1.1, P + A.rise, 0.8], [d * 9.2, B.to - 1, T.y, 2.1]] as const);
  const fires = buildBurners(high, bronzed, censers, tables.map(([x, z, y, w]) => stands(x + (w > 1 ? 0.45 : 0), y + 1.02, z + 0.1)));
  group.add(fires.group);
  for (const [x, z, y, w] of tables) {
    ground.box(dark, w, 0.14, 0.9, x, y + 0.95, z);
    for (const e of [-1, 1]) ground.box(dark, 0.14, 0.95, 0.7, x + e * (w / 2 - 0.15), y + 0.47, z);
    ground.box(chased, w - 0.4, 0.26, 0.06, x, y + 0.76, z + 0.4);
  }
  // The faces of both terraces
  const [wide, tall] = [12.5 - A.half - 0.2, 12.5 - B.half - 0.2];
  const faces = [-1, 1].flatMap((d) => [
    { x: d * (B.half + 0.2 + tall / 2), y: P + A.rise, z: B.to + 1.61, w: tall, h: TOP - A.rise - 0.08 },
    { x: d * (A.half + 0.2 + wide / 2), y: P, z: A.to + 1.51, w: wide, h: A.rise }
  ]);
  const near = [...censers.filter((_, i) => i % 2 === 0).map((c) => V().setFromMatrixPosition(c).add(V(0, 2.2, 0.3))), ...tables.filter(([, , , w]) => w < 1).map(([x, z, y]) => V(x, y + 1.3, z + 0.4))];
  group.add(footing(faces, m.goldChased, near));
  ground.into(group, still);
  await pause();

  // ── Columns of bronze ────────────────────────────────────────────────────
  const seg = high ? 40 : 22;
  const { profile, trunk, crown } = column(high);
  const stood = ROWS.flatMap((z) => [mat4(-C, P + 0.02, z), mat4(C, P + 0.02, z, Math.PI)]);
  group.add(instances(trunk, cast, stood, still), instances(crown, worn, ROWS.slice(0, -1).flatMap((z) => [mat4(-C, P + H - 1.4, z), mat4(C, P + H - 1.4, z, Math.PI)]), still));
  await pause();
  // Dragons cling to them, at the height where one looks up
  const coil = clingingDragon(kit, high);
  const beast = bronze({ map: (kit.material as THREE.MeshStandardMaterial).map!, normal: (kit.material as THREE.MeshStandardMaterial).normalMap! }, { amber: 2, cold: 0.7, glints: true });
  const scaly = bronze({ map: m.goldScales.map!, normal: m.goldScales.normalMap! }, { amber: 2.2, cold: 0.6, glints: true });
  const clinging = new THREE.Group();
  group.add(clinging);
  for (const d of [1, -1])
    for (const [g, mat] of [[coil.scales, scaly], [coil.rest, beast]] as const) {
      const mesh = instances(g, mat, ROWS.slice(1).map((z, i) => mat4(-C, P + 7.9 + (i % 3) * 0.3, z, 0.2 * (i % 2))), { cast: false, receive: false });
      mesh.scale.x = d;
      clinging.add(mesh);
    }

  // ── Walls of silk, and what is behind them ───────────────────────────────
  const silk = buildSilk(high);
  group.add(silk.mesh);
  await pause();
  const walls = new Pile();
  const night = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.0025, 0.0085, 0.034), fog: false });
  for (const d of [-1, 1]) {
    // From one door to the next, and over them
    let from = NEAR;
    const doors = DOORS.filter((o) => o.side === d).sort((a, b) => b.z - a.z);
    for (const to of [...doors.map((o) => o.z + DOOR.w / 2 + 0.1), S_END]) {
      walls.box(night, 0.16, H, from - to, d * (W + 0.1), P + H / 2, (from + to) / 2);
      from = to - DOOR.w - 0.2;
    }
    for (const { z } of doors) {
      walls.box(night, 0.16, H - DOOR.h - 0.4, DOOR.w + 0.2, d * (W + 0.1), P + DOOR.h + 0.4 + (H - DOOR.h - 0.4) / 2, z);
      doorway(walls, { lacquer: hazy(m.lacquerDark.clone()), dark: matt, gold, chased: reveal }, d, z);
    }
  }
  walls.into(group, still);

  // ── The pavilion ─────────────────────────────────────────────────────────
  const pavilion = buildPavilion(high, { cast, matt, dark, beast, scaly, tiles: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.0024, 0.0088, 0.0165), side: THREE.DoubleSide, fog: false }) }, { shade: profile, dragon: coil, seg });
  group.add(pavilion.group);
  await pause();

  // ── His seat ─────────────────────────────────────────────────────────────
  // A high dark back whose upper edge the sky outlines
  const back = new THREE.Shape();
  for (const [i, [x, y]] of ([[-4.5, 0], [-4.5, 6.5], [-3.7, 7.9], [-2.8, 8.7], [2.8, 8.7], [3.7, 7.9], [4.5, 6.5], [4.5, 0]] as const).entries()) back[i ? 'lineTo' : 'moveTo'](x, y);
  const chair = new Pile();
  chair.add(matt, new THREE.ExtrudeGeometry(back, { depth: 0.5, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2 }), mat4(0, T.y, T.z - 5.6));
  chair.box(matt, 7.6, 3.4, 3.6, 0, T.y + 1.7, T.z - 3.6);
  chair.box(dark, 9.4, 0.3, 9, 0, T.y + 0.12, T.z - 1.4);
  chair.box(matt, 5.2, 0.9, 2.4, 0, T.y + 0.6, T.z - 2);
  for (const d of [-1, 1]) {
    chair.box(matt, 0.7, 4.6, 3.8, d * 4.1, T.y + 2.4, T.z - 3.6);
    chair.box(dark, 0.95, 0.3, 4.2, d * 4.1, T.y + 4.8, T.z - 3.5);
  }
  chair.into(group, still);
  const outline = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.055, 0.085, 0.16), fog: false });
  const seams = new Pile();
  for (const y of [8.8, 8.45]) seams.box(outline, y > 8.6 ? 5.7 : 5.1, 0.05, 0.05, 0, T.y + y, T.z - 4.95);
  for (const d of [-1, 1]) {
    seams.add(outline, new THREE.BoxGeometry(1.2, 0.05, 0.05), mat4(d * 3.3, T.y + 8.38, T.z - 4.95, 0, 1, 0, -d * 0.72));
    seams.box(outline, 0.9, 0.05, 0.05, d * 4.1, T.y + 4.96, T.z - 1.4);
  }
  // Up close the carving takes their place
  const drawn = new THREE.Group();
  seams.into(drawn, still);
  group.add(drawn);

  // From his feet one sees more of it, and what is over his head
  const canopy = buildCanopy(shop, { y: PAVILION.eave - 0.52, half: PAVILION.ridge + 0.9, front: PAVILION.front - 0.4, rear: PAVILION.middle - 4.5 }, { y: sy + 0.42, z: sz + 0.12, slope, half: B.slab, long: slant });
  group.add(canopy.group);

  // ── Behind him ───────────────────────────────────────────────────────────
  const beyond = buildBeyond(art);
  group.add(beyond.group);

  // ── Air ──────────────────────────────────────────────────────────────────
  for (const [i, [z, w, h, a]] of ([[-26, 18, 2.4, 0.13], [-32, 18, 3.2, 0.21], [-38, 19, 4.2, 0.26], [-44.5, 20, 5.2, 0.26], [-52.5, 22, 5, 0.18], [-74, 60, 11, 0.28]] as const).entries()) {
    const ground = z < -50 ? T.y : P;
    const s = fx.mist(w, h, z > -40 ? '#7590d2' : '#5475bc', a, i * 9.7, ground);
    s.position.set(0, ground + h * 0.42, z);
    group.add(s);
  }
  // On the left the lamps catch in it: from the gate it is almost white there
  const milky = new THREE.Group();
  for (const [i, [x, z, w, h, a]] of ([[-5.6, -35, 9, 2.6, 0.44], [-4.9, -42, 11, 3.4, 0.62]] as const).entries()) {
    const s = fx.mist(w, h, '#8db4ea', a, 61 + i * 7.3, P);
    s.position.set(x, P + h * 0.42, z);
    milky.add(s);
  }
  group.add(milky);
  // Sparks of snow, very few
  group.add(fx.drift({ count: high ? 130 : 60, box: [18, 12, 34], center: [0, P + 6, -30], velocity: [0.14, -0.22, 0.1], sway: 0.4, size: 0.05, color: [0.75, 0.95, 1.5], opacity: 0.8, sprite: glow }));
  // and a few large flakes, over there
  group.add(fx.drift({ count: high ? 34 : 20, box: [17, 10, 20], center: [0, P + 5.5, -40], velocity: [0.10, -0.20, 0.06], sway: 0.5, size: 0.17, color: [0.9, 1.05, 1.5], opacity: 1, sprite: glow }));

  // While the film needs it, more of that blue air: before the cloths while the court kneels there, then on the right
  const veils = ([[0, -24, 19, 3.4, 0.30, 0], [0, -31, 19, 4.2, 0.36, 0], [0, -39, 19, 5, 0.36, 0], [10, -30, 10, 9, 0.26, 1], [10, -38, 10, 10, 0.30, 1]] as const).map(([x, z, w, h, most, when], i) => {
    const s = fx.mist(w, h, '#3f62c4', 0, 90 + i * 5.1, P);
    s.position.set(x, P + h * 0.42 + (when ? 0.6 : 0), z);
    group.add(s);
    return { s, most, when, opacity: s.material.uniforms.uOpacity! };
  });
  const ring = ringOfFire(R + EDGE);
  group.add(ring.mesh);

  const double = buildDouble(someone, others, high, art, calm, glow);
  const dragon = createSpirit(kit.skin, high);
  const ash = { value: -1 };
  const gone = embers(high, ash, high ? court : court.filter((_, i) => i % 4 < 2));
  const bowed = createBowed(likeness, high, glow);
  group.add(double.group, dragon.group, gone, bowed.group);

  /** How open each door is, 0..1. */
  const open = DOORS.map(() => 0);
  return {
    group,
    floor,
    clinging,
    narrow,
    /** What the side rooms are built with too: they are other rooms of the same palace. */
    kin: { trunk, crown, cast, worn, carpet: pale, braided },
    /** @param here 0..1: the visitor's double is still there @param show draw everything, to have it ready */
    update(night: Night, t: number, eye: THREE.Vector3, here: number, show = false) {
      double.update(night, t, here, show);
      dragon.update(night, show);
      bowed.update(night, eye);
      const e = night.at;
      const { smoothstep } = THREE.MathUtils;
      const air = [smoothstep(e, 0.4, 1.4) * (1 - smoothstep(e, 7.6, 8.5)), smoothstep(e, 18.6, 19.4) * (1 - smoothstep(e, 22.5, 25.5))];
      for (const v of veils) {
        v.opacity.value = v.most * air[v.when]!;
        v.s.visible = show || air[v.when]! > 0;
      }
      ring.update(e, show);
      const near = show || eye.z < -28;
      canopy.update(near);
      drawn.visible = dashed.visible = milky.visible = show || !near;
      inlays.visible = near;
      pavilion.show(eye.z < -28, show);
      beyond.show(eye.z < -28, show);
      fires.update(near);
      ash.value = night.ash;
      gone.visible = show || (night.ash >= 0 && night.ash < 99);
      DOORS.forEach((d, i) => {
        // It opens before whoever comes to it, and closes behind them
        const away = Math.hypot(eye.x - d.side * W, eye.z - d.z);
        open[i] = 1 - THREE.MathUtils.smoothstep(away, 5.2, 9.2);
        silk.open[i] = open[i]!;
      });
      for (const s of steps) s.mesh.position.y = -(LEDGE + 0.02) * THREE.MathUtils.smoothstep(open[s.door]!, 0.05, 0.75);
    }
  };
}

/** Where the walls of silk end. */
const S_END = ROWS.at(-1)! - 0.6;
export type Hall = Awaited<ReturnType<typeof buildHall>>;
