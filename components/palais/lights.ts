import * as THREE from 'three';
import { CALM, type Cues } from '@/lib/palais/entrance';
import { DAY, NIGHT, type Night } from '@/lib/palais/night';
import { DESK, PAINTING, PAINTINGS, RACK } from '@/lib/palais/rooms';
import { BLOCKS, depth, FROM, opening } from '@/lib/palais/stations';
import { VATS } from './rooms/gate';
import { TERRACE as P } from '@/lib/palais/rooms';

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
/** What the spotlight shows, one after the other: it only moves once it is out. */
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

/** On whom the hall's own lamp falls, shot after shot: the court, mostly. */
const SET: Partial<Record<number, { at: [number, number, number]; power: number }>> = {
  0: { at: [0, P + 5.4, -19.5], power: 70 },
  2: { at: [0, P + 4.8, -35.5], power: 95 },
  5: { at: [0, P + 5, -31], power: 70 }
};

/** The last lantern of the hall hangs there. */
const LAST = -44;

export function createLights(scene: THREE.Scene, high: boolean, throneTop: number) {
  const fogOut = new THREE.Color('#1d1a2e');
  const fogIn = new THREE.Color('#2a0f07');
  const skyOut = new THREE.Color('#53618f');
  const skyIn = new THREE.Color('#8a4a24');
  const skyHushed = new THREE.Color('#43598f');
  const fog = new THREE.FogExp2('#150d16', 0.0088);
  scene.fog = fog;

  const hemi = new THREE.HemisphereLight('#53618f', '#2a0f0a', 0.7);
  const moon = new THREE.DirectionalLight('#a9b8e2', 2.7);
  /** Over the courtyard; or through the high windows of the hall, on the bowed backs. */
  const MOON: Record<'out' | 'in', [number, number, number][]> = { out: [[-20, 27, 32], [0, 5, 0]], in: [[22, 34, -46], [0, 1, -26]] };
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
  const nave = [-7, -17].map((z) => lamp('#ffb060', 72, 16, 0, P + 6, z));
  const throneLight = lamp('#ffbe72', 66, 16, 0, P + 6.4, -38.5);
  const spill = new THREE.SpotLight('#ffb155', 0, 34, 0.62, 0.7, 1.3);
  const EMPEROR: Lamp[] = [
    { at: [-1.7, throneTop + 1.9, -39.4], color: '#ffd8ac', power: 44 },
    { at: [2.6, throneTop + 3.7, -45.6], color: '#8ea9ff', power: 20 }
  ];
  const nowhere = new THREE.Vector3(0, throneTop, -44);
  scene.add(hemi, moon, moon.target, ...fires, ...eaves, ...nave, throneLight, spill, spill.target);

  const place = (l: THREE.PointLight, { at, color, power }: Lamp, k: number) => {
    l.position.set(...at);
    l.color.set(color);
    l.intensity = power * k;
  };

  /** Under the sky: blue from behind the pavilion, gold on him alone, and what the cloths give back. */
  const T = NIGHT.throne;
  const outside = (n: Night, shot: number, dragon: THREE.Vector3) => {
    const moved = indoors !== null;
    indoors = null;
    if (moved) {
      moon.position.set(16, 58, -118);
      moon.target.position.set(0, 0, -34);
      moon.target.updateMatrixWorld();
    }
    const cloths = (z: number) => ease(-n.foot, -z - 4, -z + 6);
    moon.color.set('#6d97ff');
    moon.intensity = 1.5 * n.glow;
    hemi.color.set('#3c62d8');
    hemi.intensity = 0.42 * n.glow;
    // On him: from below and from the side, as from a brazier
    const above = shot === 8;
    place(fires[0]!, { at: [-5.6, T.y + 5.2, T.z + 10.5], color: '#ffa552', power: 190 }, n.king);
    // The mist at the foot of the stairs holds some of the sky
    place(fires[1]!, { at: [0, P + 3.4, -41], color: '#5f8dff', power: above ? 16 : 34 }, n.glow);
    // What the cloths send back on the court
    eaves.forEach((l, i) => place(l, { at: [i ? 8 : -8, P + 1.2, -23.5], color: '#ff9c4c', power: 9 }, cloths(-21)));
    nave.forEach((l, i) => place(l, { at: [i ? 8 : -8, P + 1.2, -39.5], color: '#ff9c4c', power: 9 }, cloths(-36)));
    // From behind him, one sees who is left: someone in a pool of moonlight
    if (above) place(throneLight, { at: [NIGHT.visitor.x, P + 6, NIGHT.visitor.z - 2.5], color: '#9fbcff', power: 130 }, 1);
    else place(throneLight, { at: [0, T.y + 2.2, T.z + 12.5], color: '#ffb266', power: 50 }, n.king);
    if (n.whole > 0 && !above) {
      // The dragon carries the sky with it
      place(throneLight, { at: [dragon.x, dragon.y - 2.5, dragon.z + 3.5], color: '#6f9cff', power: 160 }, n.whole);
    }
    spill.position.set(3.4, P + 15.5, T.z + 21);
    spill.target.position.set(0, T.y + 5.2, T.z + 1);
    spill.angle = 0.27;
    spill.color.set('#ffc07a');
    spill.intensity = 620 * n.king;
    fog.color.set('#0a1a4a').multiplyScalar(n.glow);
    fog.density = 0.0114;
    return moved;
  };

  /**
   * @param cues what the emperor's entrance asks of the lamps
   * @param him where he stands
   * @param dragon the head of his dragon: it lights what it flies over
   * @param shot   the shot of the film: as on a set, each one has its own lighting
   * @param night  how far the night has come into the hall, or what it has become
   * @returns whether the shadows have to be drawn again
   */
  return function set(t: number, u: number, cues: Cues = CALM, him: THREE.Vector3 = nowhere, dragon: THREE.Vector3 = nowhere, shot = -1, night: Night = DAY) {
    if (night.on) return outside(night, shot, dragon);
    const p = depth(u);
    const inside = ease(p, 0.34, 0.46);
    const open = opening(u);
    const flick = (s: number) => 0.86 + 0.14 * Math.sin(t * 9.1 + s) * Math.sin(t * 5.3 + s * 2.7) + 0.06 * Math.sin(t * 23 + s);
    const out = 1 - inside;
    // The two braziers' lamps are no use indoors: past the threshold they light the far nave
    const walked = p > 0.465;
    fires.forEach((l, i) => {
      if (walked) {
        l.position.set(0, P + 6, i ? -37 : -27);
        l.color.set('#ffb060');
        l.intensity = 72 * ease(p, 0.465, 0.56);
      } else {
        l.position.set(VATS[i]![0], VATS[i]![1] + 2.6, VATS[i]![2] + 0.4);
        l.color.set('#ff7a2a');
        l.intensity = l.userData.base * flick(i * 4) * out;
      }
    });
    // The lamps of the eaves do the same, room after room. In the end one lights the
    // emperor's face, the other his outline
    eaves.forEach((l, i) => {
      if (!walked) place(l, { at: [i ? EAVE[0] : -EAVE[0], EAVE[1], EAVE[2]], color: '#ff9444', power: l.userData.base }, out);
      else if (u < crossing + 0.65) place(l, GALLERY[i]!, during(u, gallery - 0.6, gallery + 0.2, crossing + 0.2, crossing + 0.6));
      else if (u < throne + 0.32) place(l, STUDY[i]!, during(u, crossing + 0.7, study + 0.1, throne - 0.05, throne + 0.3));
      else place(l, EMPEROR[i]!, ease(u, throne + 0.35, throne + 1) * (1 - (i ? 0.2 : 0.4) * cues.hush));
    });
    const moved = indoors !== (out === 0);
    if (moved) {
      indoors = out === 0;
      const [from, to] = MOON[indoors ? 'in' : 'out'];
      moon.color.set('#a9b8e2');
      place(throneLight, { at: [0, P + 6.4, -38.5], color: '#ffbe72', power: throneLight.userData.base }, 1);
      moon.position.set(...from!);
      moon.target.position.set(...to!);
      moon.target.updateMatrixWorld();
    }
    const lit = ease(p, 0.13, 0.34);
    const before = ease(u, throne + 0.05, throne + 0.5);
    const hush = cues.hush * before;
    moon.intensity = indoors ? 1.5 * hush : 2.7 * out;
    nave.forEach((l, i) => {
      l.position.set(0, P + 6, i ? -17 : -7);
      l.color.set('#ffb060');
      l.intensity = l.userData.base * lit * (1 - before);
    });
    throneLight.intensity = throneLight.userData.base * lit * (0.6 + 0.4 * ease(p, 0.6, 0.95)) * (1 - 0.86 * hush);
    spill.intensity = 120 * open * (1 - ease(p, 0.3, 0.44));
    if (walked) {
      const show = SHOWN.find((s) => u < s.block[1] + 0.29);
      if (show) {
        spill.position.copy(show.from);
        spill.target.position.copy(show.to);
        spill.color.set('#ffdcae');
        spill.intensity = show.power * during(u, show.block[0] - 0.28, show.block[0] + 0.05, show.block[1], show.block[1] + 0.28);
      } else spill.intensity = 0;
    } else {
      spill.position.set(0, P + 5, -9);
      spill.target.position.set(0, -1.5, 12);
      spill.color.set('#ffb155');
    }
    if (before > 0) {
      // The far lamps of the nave are behind the visitor by now. One burns behind the
      // screen, then behind the throne; the other keeps to his shoulder and draws his outline
      const early = cues.dawn > 0;
      const [rear, edge] = nave as [THREE.PointLight, THREE.PointLight];
      rear.position.set(early ? -3.7 : 0, throneTop + (early ? 2.4 : 2.2), early ? -47.9 : -46.6);
      rear.color.set('#ffa648');
      rear.intensity = (early ? 60 * cues.dawn : 32 * cues.glory) * before;
      edge.position.set(him.x + 1.3, him.y + 3.7, him.z - 1.5);
      edge.color.set('#ffdca6');
      edge.intensity = 17 * cues.follow * before;
      for (const l of fires) l.intensity *= 1 - 0.55 * hush;
      const key = SET[shot];
      if (key) {
        fires[0]!.position.set(...key.at);
        fires[0]!.intensity = key.power;
      }
      const flies = cues.whole * ease(dragon.z, -43, -39);
      if (flies > 0) {
        const l = fires[1]!;
        l.position.set(dragon.x, dragon.y + 0.2, dragon.z);
        l.color.set('#ffb040');
        l.intensity = 85 * flies;
      }
      // A narrow light from the rafters, for him alone
      spill.position.set(him.x * 0.4 - 1.8, P + 6.8, him.z + 6);
      spill.target.position.set(him.x, him.y + 1.5, him.z);
      spill.angle = 0.2;
      spill.color.set('#ffe2b4');
      spill.intensity = 135 * cues.follow * before;
    } else spill.angle = 0.62;
    hemi.intensity = (0.7 - 0.35 * inside) * (1 + 0.5 * hush);
    hemi.color.lerpColors(skyOut, skyIn, inside).lerp(skyHushed, 0.85 * hush);
    fog.color.lerpColors(fogOut, fogIn, inside);
    fog.density = 0.0088 + 0.0022 * inside;
    if (night.out < 2) {
      // The lanterns die from the gate on: what they gave the hall goes with them
      const left = THREE.MathUtils.clamp((night.out - LAST) / (2 - LAST), 0, 1);
      for (const l of [...fires, ...eaves, ...nave, throneLight]) l.intensity *= ease(night.out, l.position.z - 3, l.position.z + 3);
      spill.intensity *= ease(night.out, LAST - 2, LAST + 3);
      hemi.intensity *= 0.35 + 0.65 * left;
    }
    return moved;
  };
}
