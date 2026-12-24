import * as THREE from 'three';
import { NIGHT } from '@/lib/palais/night';
import { DOORS, TERRACE as P } from '@/lib/palais/rooms';
import { merged, random, solo } from '../build';
import * as fx from '../effects';
import { HAZE } from './air';

/**
 * The walls of the great hall: one cloth between two columns, as tall as they
 * are, lit from its foot where it spreads on the ground. Those that hide a
 * door part before whoever comes to it.
 */

const { rows: ROWS, height: H, lane: LANE, ledge: LEDGE, lower: STAIR } = NIGHT;
/** From the axis of a column to the edge of the cloth: it makes room for its foot, and closes behind it. */
const GAP = { low: 0.66, high: 0.06 };
/** Where it hangs, and how far its foot comes forward. */
const HANGS = 10.5;
const SPREADS = LANE + 0.12;
const BEND = 3.4;
/** The last cloth climbs onto the terrace, a little higher than the step the others lie on. */
const climbs = (z: number) => (STAIR.rise - LEDGE + 0.02) * THREE.MathUtils.smoothstep(-z, -STAIR.to - 1.75, -STAIR.to - 1.4);
/** How far each half of a parted cloth is drawn back. */
const PARTS = 1.4;

type Piece = {
  side: -1 | 1;
  /** From the gate to the throne, along the hall. */
  from: number;
  to: number;
  /** Which door it hides, and which of its edges leaves it. */
  door: number;
  opens: 0 | 1 | -1;
};

function piece({ side, from, to, door, opens }: Piece, high: boolean, folds: (z: number) => number) {
  const nu = Math.round((from - to) * (high ? 13 : 7));
  const nv = high ? 30 : 18;
  const arc = Math.round(nv * 0.55);
  const pos: number[] = [];
  const uv: number[] = [];
  const own: number[] = [];
  /** Metres of cloth from its hem. */
  let hem = 0;
  let [hx, hh] = [SPREADS, 0];
  const idx: number[] = [];
  for (let j = 0; j <= nv; j++) {
    // A quarter of an ellipse on the ground, then straight up
    const a = (Math.min(1, j / arc) * Math.PI) / 2;
    const h = j <= arc ? BEND * (1 - Math.cos(a)) : BEND + (H - 0.3 - BEND) * ((j - arc) / (nv - arc));
    const x = SPREADS + (HANGS - SPREADS) * Math.sin(a);
    hem += Math.hypot(x - hx, h - hh);
    [hx, hh] = [x, h];
    const [nx, ny] = j < arc ? [-Math.cos(a) * 0.0 - Math.sin(a), Math.cos(a)] : [-1, 0];
    const gap = GAP.low + (GAP.high - GAP.low) * THREE.MathUtils.smoothstep(h, 0.6, 3.2);
    // Where a cloth opens, its two halves touch
    const [start, end] = [from - (opens === -1 ? 0 : gap), to + (opens === 1 ? 0 : gap)];
    const wide = start - end;
    for (let i = 0; i <= nu; i++) {
      const s = i / nu;
      const z = start - s * wide;
      const flat = 0.35 + 0.65 * Math.min(1, h / 2.4);
      const f = folds(z) * flat;
      pos.push(side * (x + nx * f), P + LEDGE + 0.03 + climbs(z) + h + ny * Math.max(0, f + 0.12) * 0.6, z);
      uv.push(hem, h);
      // Metres to its nearest edge, one that opens left out; how much it gives way; its door
      const edge = Math.min(opens === -1 ? 9 : s * wide, opens === 1 ? 9 : (1 - s) * wide);
      own.push(edge, opens * (opens > 0 ? s : 1 - s) * -1, door);
      if (i < nu && j < nv) {
        const k = j * (nu + 1) + i;
        if (side > 0) idx.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1);
        else idx.push(k, k + nu + 1, k + 1, k + 1, k + nu + 1, k + nu + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { g, own: new Float32Array(own) };
}

export function buildSilk(high: boolean) {
  const rnd = random(5);
  // Broad folds, never twice the same, that run on from one half of a cloth to the other
  const waves = ([[0.62, 0.13], [1.15, 0.13], [2.1, 0.07], [3.4, 0.022], [0.31, 0.08]] as const).map(([k, a]) => ({ k: k * Math.PI * (0.9 + 0.2 * rnd()), a, p: rnd() * 6.28 }));
  const folds = (z: number) => waves.reduce((f, w) => f + w.a * Math.sin(z * w.k + w.p + 1.1 * Math.sin(z * w.k * 0.37)), 0);

  const pieces: Piece[] = [];
  for (const side of [-1, 1] as const)
    ROWS.slice(1).forEach((z, i) => {
      const [from, to] = [ROWS[i]!, z];
      const door = DOORS.findIndex((d) => d.side === side && d.z < from && d.z > to);
      if (door < 0) pieces.push({ side, from, to, door: 0, opens: 0 });
      else pieces.push({ side, from, to: DOORS[door]!.z, door, opens: 1 }, { side, from: DOORS[door]!.z, to, door, opens: -1 });
    });
  const made = pieces.map((p) => piece(p, high, folds));
  // `merged` lays every corner out: what each point knows about itself has to follow
  const g = merged(...made.map((m) => m.g));
  const own = new Float32Array(g.getAttribute('position').count * 3);
  let at = 0;
  for (const m of made) {
    const index = m.g.index!;
    for (let i = 0; i < index.count; i++, at++) own.set(m.own.subarray(index.getX(i) * 3, index.getX(i) * 3 + 3), at * 3);
  }
  g.setAttribute('own', new THREE.BufferAttribute(own, 3));

  const open = { value: DOORS.map(() => 0) };
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: fx.time, uOpen: open },
    vertexShader: /* glsl */ `
      attribute vec3 own; uniform float uTime, uOpen[${DOORS.length}]; varying vec3 vP, vN; varying float vH, vEdge, vMid, vHem;
      void main(){
        vec3 p = position; vH = uv.y; vHem = uv.x; vEdge = own.x;
        // A slow draught, freer higher up
        float sway = smoothstep(1.0, 9.0, vH);
        p.x += sin(uTime * 0.5 + p.z * 0.35 + vH * 0.22) * 0.09 * sway;
        p.z += sin(uTime * 0.37 + p.z * 0.6 + vH * 0.4) * 0.05 * sway;
        // Drawn aside, up to the height of a tall door, and gathered there
        float part = uOpen[int(own.z + 0.5)] * (1.0 - smoothstep(3.6, 8.5, vH));
        p.z -= own.y * ${PARTS.toFixed(2)} * part;
        p.x += sign(p.x) * part * (abs(own.y) * (0.5 * sin(position.z * 7.0) * 0.4 + 0.75 * exp(-vH * 0.6)) + 1.15 * exp(-vH * 0.5) * smoothstep(0.0, 0.7, abs(own.y)));
        vMid = position.z; vP = p; vN = normal;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP, vN; varying float vH, vEdge, vMid, vHem; uniform float uTime; ${HAZE} ${fx.NOISE}
      void main(){
        vec3 n = normalize(vN); float side = sign(vP.x);
        if (n.x * side > 0.0 && abs(n.x) > 0.3) n = -n;
        // Which way a fold turns: its lip looks at the lamps, its hollow at nothing
        float along = n.z / max(0.25, length(n));
        float lip = smoothstep(-0.55, 0.42, along);
        lip *= 0.5 + 0.5 * (1.0 - smoothstep(0.05, 0.8, abs(along - 0.14)));
        // Lamps are hidden behind the step: the cloth is white with their light where it leaves the ground, up to the knee and no further
        float away = length(vP - cameraPosition), near = 1.0 - smoothstep(10.0, 18.0, away), right = step(0.0, vP.x);
        float b = (vHem - 0.75 + 0.1 * right) / mix(0.80 - 0.10 * right, 1.0, near), band = exp(-b * b * b * b) * (1.0 - 0.6 * near * (1.0 - smoothstep(0.0, 0.8, vHem)));
        // Above, what is left of it: golden from close, the grey of the night from afar; the other side of the hall gets less of it
        float glow = mix(exp(-vHem * 0.55), exp(-vHem * vHem * 0.185), near) * (1.0 - 0.78 * right), high = exp(-vH * 0.13);
        // Satin: from close, the light runs along the crest of the folds
        float s = lip * lip, crest = s * s * lip, sheen = mix(0.04 + 0.30 * s + 0.80 * s * s, 0.02 + 0.16 * s + 1.10 * crest, near);
        vec3 c = mix(vec3(1.0, 0.72, 0.52) * 4.8, vec3(1.0, 0.48, 0.13) * 3.4, near) * band * sheen;
        c += mix(vec3(0.30, 0.25, 0.27), vec3(1.15, 0.54, 0.18), near) * glow * (0.04 + 0.96 * mix(s, 0.4 * s + 0.7 * crest, near));
        c += vec3(0.024, 0.021, 0.030) * high * (0.08 + 0.92 * s) * 0.4;
        c += vec3(0.0010, 0.0012, 0.0026) * (0.4 + lip);
        c *= 0.88 + 0.24 * noise(vec2(vMid * 5.0, vH * 0.6)) * (1.0 - 0.5 * band);
        // One guesses a column behind it
        float bay = mod(vMid - ${(ROWS[0]! - 4).toFixed(2)} + 4.0, 8.0) - 4.0;
        float ghost = (1.0 - smoothstep(0.42, 0.62, abs(bay))) * smoothstep(0.5, 2.5, vH);
        c *= 1.0 - 0.35 * ghost;
        // Along the hem and the edges, a braid of silver thread
        float rim = min(vEdge, vHem);
        if (rim < 0.27) {
          float t = rim / 0.27, k = (vEdge < vHem ? vHem : vMid) * 13.0;
          float braid = max((1.0 - smoothstep(0.04, 0.16, abs(t - 0.5 - 0.3 * sin(k)))), (1.0 - smoothstep(0.04, 0.16, abs(t - 0.5 + 0.3 * sin(k)))));
          braid = max(braid, (1.0 - smoothstep(0.03, 0.1, abs(abs(t - 0.5) - 0.44))));
          vec3 thread = vec3(0.75, 0.66, 0.56) * (0.62 * band + 0.16 * glow + 0.008);
          c = mix(c * 0.10, thread * (0.6 + 0.8 * noise(vec2(k * 2.0, t * 9.0))), braid);
        }
        gl_FragColor = vec4(mix(haze(c, vP), c, 0.85 * (1.0 - smoothstep(12.0, 24.0, away))), 1.0);
      }`
  });
  const mesh = solo(g, mat);
  mesh.name = 'silk';
  return { mesh, open: open.value };
}
