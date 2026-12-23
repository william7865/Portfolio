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

const { rows: ROWS, height: H, lane: LANE, ledge: LEDGE } = NIGHT;
/** From the axis of a column to the edge of the cloth: it makes room for its foot, and closes behind it. */
const GAP = { low: 0.66, high: 0.06 };
/** Where it hangs, and how far its foot comes forward. */
const HANGS = 10.5;
const SPREADS = LANE + 0.12;
const BEND = 3.4;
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
      pos.push(side * (x + nx * f), P + LEDGE + 0.03 + h + ny * Math.max(0, f + 0.12) * 0.6, z);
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
        lip *= 0.5 + 0.5 * smoothstep(0.8, 0.05, abs(along - 0.14));
        float away = length(vP - cameraPosition);
        float foot = exp(-vHem * vHem * 0.50 - vHem * 0.35), up = exp(-vHem * vHem * 0.055 - vHem * 0.16), high = exp(-vH * 0.13);
        float grain = 0.9 + 0.2 * noise(vec2(vMid * 5.0, vH * 0.6)) * (1.0 - 0.5 * foot);
        // The lamps are golden from close, cream from afar
        vec3 cream = mix(vec3(1.0, 0.74, 0.50), vec3(1.0, 0.55, 0.20), smoothstep(18.0, 10.0, away));
        vec3 c = cream * foot * (0.04 + 1.25 * lip * lip) * 1.6;
        c += mix(vec3(0.20, 0.135, 0.185), cream, 0.25) * up * (0.03 + lip * lip) * 0.15;
        c += vec3(0.024, 0.021, 0.034) * high * (0.08 + 0.92 * lip * lip) * 0.5;
        c += vec3(0.0010, 0.0012, 0.0026) * (0.4 + lip);
        c *= grain;
        // One guesses a column behind it, and what shines on it
        float bay = mod(vMid - ${(ROWS[0]! - 4).toFixed(2)} + 4.0, 8.0) - 4.0;
        float ghost = smoothstep(0.62, 0.42, abs(bay)) * smoothstep(0.5, 2.5, vH);
        c *= 1.0 - 0.5 * ghost;
        vec2 g = vec2(bay * 5.0, vH * 3.4);
        c += vec3(0.30, 0.17, 0.05) * ghost * smoothstep(0.30, 0.0, abs(bay + 0.05)) * step(0.72, hash(floor(g))) * smoothstep(0.5, 0.1, abs(fract(g.y) - 0.5)) * 0.35 * smoothstep(16.0, 3.0, vH);
        // Along the hem and the edges, a braid of silver thread
        float rim = min(vEdge, vHem);
        if (rim < 0.27) {
          float t = rim / 0.27, k = (vEdge < vHem ? vHem : vMid) * 13.0;
          float braid = max(smoothstep(0.16, 0.04, abs(t - 0.5 - 0.3 * sin(k))), smoothstep(0.16, 0.04, abs(t - 0.5 + 0.3 * sin(k))));
          braid = max(braid, smoothstep(0.1, 0.03, abs(abs(t - 0.5) - 0.44)));
          vec3 thread = vec3(0.75, 0.66, 0.56) * (0.62 * foot + 0.16 * up + 0.008);
          c = mix(c * 0.10, thread * (0.6 + 0.8 * noise(vec2(k * 2.0, t * 9.0))), braid);
        }
        gl_FragColor = vec4(haze(c, vP), 1.0);
      }`
  });
  const mesh = solo(g, mat);
  mesh.name = 'silk';
  return { mesh, open: open.value };
}
