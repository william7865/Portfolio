import * as THREE from 'three';
import { NIGHT, type Night } from '@/lib/palais/night';
import { DESK, PAINTING, PAINTINGS, RACK, TERRACE as P } from '@/lib/palais/rooms';
import { BLOCKS, FROM, opening } from '@/lib/palais/stations';
import { VATS } from './rooms/gate';

/**
 * Every lamp of the palace. Their number never changes (it would recompile
 * every material): what is not needed is turned down, and moved while it is out.
 */

const ease = THREE.MathUtils.smoothstep;
/** Comes up between a and b, goes down between c and d. */
const during = (u: number, a: number, b: number, c: number, d: number) => ease(u, a, b) * (1 - ease(u, c, d));

type Lamp = { at: [number, number, number]; color: string; power: number };
/**
 * The two lamps of the eaves follow the visitor from room to room. In the side
 * rooms the light is computed beforehand: they only make things shine.
 */
const { gallery, crossing, study, throne } = FROM;
const GALLERY: Lamp[] = [
  { at: [-14.2, P + 3.4, -11.8], color: '#ffb066', power: 13 },
  { at: [-14.2, P + 3.4, -20.6], color: '#ffb066', power: 13 }
];
const STUDY: Lamp[] = [
  { at: [17.2, P + 3.4, -26.6], color: '#ffb469', power: 13 },
  { at: [15.9, P + 2.7, -32.9], color: '#8fb0ff', power: 2.5 }
];
/** What the narrow lamp shows, one after the other: it only moves once it is out. */
const SHOWN = [
  ...PAINTINGS.map((p, i) => ({
    block: BLOCKS[(['project1', 'project2', 'project3'] as const)[i]!],
    from: new THREE.Vector3(p.x + Math.sin(p.ry) * 3, P + 5, p.z + Math.cos(p.ry) * 3),
    to: new THREE.Vector3(p.x, P + PAINTING.y - 0.2, p.z),
    power: 14
  })),
  { block: BLOCKS.skills, from: new THREE.Vector3(RACK.x - 3, P + 5, RACK.z), to: new THREE.Vector3(RACK.x, P + 2, RACK.z), power: 9 },
  { block: BLOCKS.path, from: new THREE.Vector3(DESK.x - 0.2, P + 5, DESK.z + 1.6), to: new THREE.Vector3(DESK.x - 0.2, P + DESK.y, DESK.z), power: 7 }
];

/** The lamps of the red lanterns, under the eaves. */
const EAVE: [number, number, number] = [9.5, P + 6.4, 7.4];

export function createLights(scene: THREE.Scene, high: boolean) {
  const fogOut = new THREE.Color('#1d1a2e');
  const fogIn = new THREE.Color('#0a1a4a');
  const skyOut = new THREE.Color('#53618f');
  const skyIn = new THREE.Color('#3c62d8');
  const earthOut = new THREE.Color('#2a0f0a');
  const earthIn = new THREE.Color('#0a1330');
  const fog = new THREE.FogExp2('#1d1a2e', 0.0088);
  scene.fog = fog;

  const hemi = new THREE.HemisphereLight('#53618f', '#2a0f0a', 0.7);
  const moon = new THREE.DirectionalLight('#a9b8e2', 2.7);
  /** Over the courtyard; or behind the pavilion of the hall. */
  const MOON: Record<'out' | 'in', [number, number, number][]> = { out: [[-20, 27, 32], [0, 5, 0]], in: [[16, 58, -118], [0, 0, -34]] };
  let indoors: boolean | null = null;
  moon.castShadow = true;
  moon.shadow.mapSize.setScalar(high ? 2048 : 1024);
  Object.assign(moon.shadow.camera, { left: -46, right: 42, top: 42, bottom: -32, near: 5, far: 120 });
  moon.shadow.bias = -0.0006;
  moon.shadow.normalBias = 0.05;
  const lamp = (c: string, i: number, d: number, x: number, y: number, z: number) => {
    const l = new THREE.PointLight(c, i, d, 1.8);
    l.position.set(x, y, z);
    l.userData.base = i;
    return l;
  };
  const fires = VATS.map(([x, y, z]) => lamp('#ff7a2a', 130, 26, x, y + 2.6, z + 0.4));
  const eaves = [lamp('#ff9444', 120, 24, -EAVE[0], EAVE[1], EAVE[2]), lamp('#ff9444', 120, 24, ...EAVE)];
  // The hall keeps its own: the sky in the mist at the foot of the stairs, amber under the pavilion, and what lights the giant's seat
  const T = NIGHT.throne;
  const nave = [lamp('#5f8dff', 60, 26, 0, P + 4.4, -41), lamp('#ffa552', 60, 22, 0, T.y + 4.5, T.z + 11)];
  const throneLight = lamp('#7fa2ff', 34, 30, 0, T.y + 4, T.z - 14);
  const spill = new THREE.SpotLight('#ffc07a', 0, 60, 0.3, 0.7, 1.3);
  scene.add(hemi, moon, moon.target, ...fires, ...eaves, ...nave, throneLight, spill, spill.target);

  const place = (l: THREE.PointLight, { at, color, power }: Lamp, k: number) => {
    l.position.set(...at);
    l.color.set(color);
    l.intensity = power * k;
  };

  /**
   * @param z     where the visitor walks: the gate is at 0
   * @param night what happens in the great hall
   * @returns whether the shadows have to be drawn again
   */
  return function set(t: number, u: number, z: number, night: Night) {
    const inside = ease(-z, -1.6, 3.2);
    const out = 1 - inside;
    const open = opening(u);
    const flick = (s: number) => 0.86 + 0.14 * Math.sin(t * 9.1 + s) * Math.sin(t * 5.3 + s * 2.7) + 0.06 * Math.sin(t * 23 + s);
    // The two braziers' lamps are no use indoors: the lightning takes one, the dragon's light the other
    fires.forEach((l, i) => {
      if (out > 0) place(l, { at: [VATS[i]![0], VATS[i]![1] + 2.6, VATS[i]![2] + 0.4], color: '#ff7a2a', power: l.userData.base }, flick(i * 4) * out);
      else if (i) place(l, { at: [-6.5, P + 15, -40], color: '#6f9cff', power: 260 }, night.whole);
      else place(l, { at: [0, P + 2.2, -20.5 - night.walked], color: '#6f86ff', power: 210 }, night.glow);
    });
    // The lamps of the eaves follow, room after room
    eaves.forEach((l, i) => {
      if (out > 0) place(l, { at: [i ? EAVE[0] : -EAVE[0], EAVE[1], EAVE[2]], color: '#ff9444', power: l.userData.base }, out);
      else if (u < crossing + 0.65) place(l, GALLERY[i]!, during(u, gallery - 0.6, gallery + 0.2, crossing + 0.2, crossing + 0.6));
      else place(l, STUDY[i]!, during(u, crossing + 0.7, study + 0.1, throne - 0.05, throne + 0.3));
    });
    const moved = indoors !== inside > 0.5;
    if (moved) {
      indoors = inside > 0.5;
      const [from, to] = MOON[indoors ? 'in' : 'out'];
      moon.color.set(indoors ? '#6d97ff' : '#a9b8e2');
      moon.position.set(...from!);
      moon.target.position.set(...to!);
      moon.target.updateMatrixWorld();
    }
    // It turns while it is out: on the doorstep
    moon.intensity = indoors ? 1.5 * ease(inside, 0.5, 1) : 2.7 * (1 - ease(inside, 0, 0.5));
    // One sees them from the courtyard as soon as the gate opens
    const seen = Math.max(inside, ease(open, 0, 0.2));
    for (const l of [...nave, throneLight]) l.intensity = l.userData.base * seen;
    const show = u > gallery ? SHOWN.find((s) => u < s.block[1] + 0.29) : undefined;
    if (show) {
      spill.position.copy(show.from);
      spill.target.position.copy(show.to);
      spill.angle = 0.62;
      spill.color.set('#ffdcae');
      spill.intensity = show.power * during(u, show.block[0] - 0.28, show.block[0] + 0.05, show.block[1], show.block[1] + 0.28);
    } else {
      // Straight above the giant
      spill.position.set(0, T.y + 24, T.z + 3);
      spill.target.position.set(0, T.y, T.z + 0.6);
      spill.angle = 0.3;
      spill.color.set('#ffb766');
      spill.intensity = 420 * (u > gallery ? ease(u, throne, throne + 0.4) : seen);
    }
    hemi.intensity = 0.7 - 0.3 * inside;
    hemi.color.lerpColors(skyOut, skyIn, inside);
    hemi.groundColor.lerpColors(earthOut, earthIn, inside);
    fog.color.lerpColors(fogOut, fogIn, inside);
    fog.density = 0.0088 + 0.0026 * inside;
    return moved;
  };
}
