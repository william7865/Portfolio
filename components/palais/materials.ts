import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cutout, plain, std, woodLattice } from './build';
import type { DragonArt, DragonKit } from './dragon';
import { matterProps, sculpt, type Matter } from './relief';
import { lamplit } from './lanterns';
import * as tex from './textures';

/** What the whole palace is made of. Shared, so that its rooms share their shaders too. */

type Stone = [colour: THREE.Texture, normal: THREE.Texture, arm: THREE.Texture];

export const carved = (m: Matter, scale = 1) => std(matterProps(m, scale));

export function createMaterials(c: { high: boolean; art: DragonArt; kit: DragonKit; lacN: THREE.Texture; stone: Stone; wood: Stone }) {
  const { high, art, kit, lacN } = c;
  const stoneN = c.stone[1];
  const lacquerLook = { color: '#6f0b06', roughness: 0.5, normalMap: lacN, normalScale: new THREE.Vector2(0.5, 0.5) };
  const lacquer = high
    ? new THREE.MeshPhysicalMaterial({ ...lacquerLook, clearcoat: 0.85, clearcoatRoughness: 0.2 })
    : std({ ...lacquerLook, roughness: 0.36 });
  const lacquerDark = std({ color: '#3a0805', roughness: 0.55 });
  const soot = std({ color: '#1a0a07', roughness: 0.8 });
  const gold = std({ color: '#d99a35', metalness: 1, roughness: 0.33 });
  const goldChased = carved(tex.chased(art));
  goldChased.userData.tile = 0.62;
  const goldBand = carved(tex.ring(art));
  const goldScales = carved(sculpt(kit.skin, { depth: 2.4, soft: 1.5, rough: [0.55, 0.24] }));
  const cuffArt = tex.goldCuff(art);
  const cuff = cutout({ ...matterProps(cuffArt.matter), alphaMap: cuffArt.alpha });
  const tile = std({ color: '#d98d1e', roughness: 0.32, side: THREE.DoubleSide, emissive: '#2a1603' });
  const under = std({ color: '#240a07', roughness: 0.9, side: THREE.DoubleSide });
  const marble = std({ color: '#8d8f96', roughness: 0.72, normalMap: stoneN });
  const bronze = std({
    color: '#6b4a24',
    metalness: 0.95,
    roughness: 0.45,
    normalMap: goldBand.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7)
  });
  const painted = carved(tex.paintedBeam(art));
  const rug = carved(tex.rug(art), 0.8);
  /** The marble dragon in the middle of the stairs; the long blue carpet of the emperor's own rooms. */
  const slab = carved(tex.ramp(art), 1.4);
  const runner = tex.runner(art);
  for (const t of [runner.map, runner.normal, runner.orm]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const jade = std({ color: '#0f5a4c', roughness: 0.5 });
  const azure = std({ color: '#123f6e', roughness: 0.5 });

  const warmWindow = new THREE.MeshBasicMaterial({
    map: tex.lattice(['#ffb45a', '#8a3410']),
    color: new THREE.Color(1.25, 1.1, 1)
  });
  // Close windows are light behind paper, and a lattice of real wood in front
  const warmPaper = new THREE.MeshBasicMaterial({ map: tex.paper('#ffbd66', '#9a3f14'), color: new THREE.Color(1.2, 1.05, 0.95) });
  const coolPaper = new THREE.MeshBasicMaterial({ map: tex.paper('#b4d0ff', '#4467b0'), color: new THREE.Color(1.4, 1.5, 1.8) });
  const lattice = woodLattice();
  const redLantern = new THREE.MeshBasicMaterial({
    map: tex.lanternSkin('#ff8a34', '#ff3a12', '#8a0d04', 18),
    color: new THREE.Color(1.9, 1.5, 1.3)
  });
  const paperLantern = new THREE.MeshBasicMaterial({
    map: tex.lanternSkin('#fff0c4', '#ffc66a', '#d9792a'),
    color: new THREE.Color(1.55, 1.25, 0.95)
  });
  const tassel = mergeGeometries([
    plain(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 5).translate(0, -0.25, 0)),
    plain(new THREE.SphereGeometry(0.06, 8, 6).translate(0, -0.5, 0)),
    plain(new THREE.CylinderGeometry(0.045, 0.075, 0.55, 8).translate(0, -0.8, 0))
  ]);
  const tasselMat = std({ color: '#a3160a', roughness: 0.7, emissive: '#3a0502' });

  for (const x of [warmWindow, warmPaper, coolPaper, redLantern, paperLantern]) lamplit(x);

  return {
    stone: c.stone,
    wood: c.wood,
    lacquer, lacquerDark, soot, gold, goldChased, goldBand, goldScales, cuff, tile, under, marble, bronze, painted, rug, jade, azure, slab, runner,
    warmWindow, warmPaper, coolPaper, redLantern, paperLantern,
    lattice, tassel, tasselMat
  };
}

export type Materials = ReturnType<typeof createMaterials>;

/** What every room is handed to build itself. */
export type Workshop = {
  high: boolean;
  m: Materials;
  art: DragonArt;
  kit: DragonKit;
  glow: THREE.Texture;
  /** A pause between two heavy steps, for the page to stay alive. */
  pause: () => Promise<void>;
};
