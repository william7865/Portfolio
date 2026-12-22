import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cutout, instances, lathe, mat4, merged, Pile, plain, random, solo, std, woodLattice } from './build';
import { dragonArt, loadDragon } from './dragon';
import { loadSculpted } from './sculpted';
import { loadActor } from './actor';
import { breathe } from './compile';
import { matterProps, openWorkshop, sculpt, type Matter } from './relief';
import { buildThrone, candelabra, columnDragon } from './throne';
import { GlossyFloor } from './GlossyFloor';
import { buildRoof, figureGeometry, type RoofSpec } from './roof';
import * as tex from './textures';
import * as fx from './effects';

/**
 * SPIKE — the arrival: a palace gate at night, its doors, and the great hall
 * behind them, as one continuous place. Metres; the visitor walks toward -z,
 * the doors stand at z = 0.
 */

export type Tier = 'high' | 'low';

const P = 1.2; // height of the terrace, and of the hall floor
const DOOR_W = 2.8;
const DOOR_H = 5.4;
const HALL_END = -49;

function load(url: string, { color = false, repeat = [1, 1] as [number, number] } = {}) {
  return new Promise<THREE.Texture>((ok, no) =>
    new THREE.TextureLoader().load(
      url,
      (t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(...repeat);
        t.anisotropy = 8;
        if (color) t.colorSpace = THREE.SRGBColorSpace;
        ok(t);
      },
      undefined,
      no
    )
  );
}

/** Warm strips and a cold top light: what the lacquer and the gold reflect. */
function environment(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#0a0507');
  const panel = (c: string, k: number, w: number, h: number, p: [number, number, number]) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })
    );
    m.position.set(...p);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel('#7f9fd8', 1.6, 7, 3, [-6, 7, 4]);
  for (let i = -2; i <= 2; i++) panel('#ffb158', 6, 0.5, 2.6, [i * 2.6, 2.4, -7]);
  for (const x of [-8, 8]) for (let i = 0; i < 3; i++) panel('#ff9a3c', 4, 0.5, 2, [x, 1.6, -3 + i * 3]);
  panel('#ffcf8a', 2.5, 5, 0.6, [0, 6, 1]);
  panel('#3a0a06', 1, 20, 20, [0, -6, 0]);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0);
  pm.dispose();
  return rt.texture;
}

export async function buildWorld(renderer: THREE.WebGLRenderer, scene: THREE.Scene, tier: Tier) {
  const high = tier === 'high';
  const rnd = random(7);
  const base = '/palais/';

  const [stoneC, stoneN, stoneA, woodC, woodN, woodA, lacN, plaqueMap, drawDisc, workshop, kit, art, actor, seat] = await Promise.all([
    load(`${base}large_floor_tiles_02_diffuse.jpg`, { color: true, repeat: [22, 14] }),
    load(`${base}large_floor_tiles_02_nor_gl.jpg`, { repeat: [22, 14] }),
    load(`${base}large_floor_tiles_02_arm.jpg`, { repeat: [22, 14] }),
    load(`${base}dark_wooden_planks_diffuse.jpg`, { color: true, repeat: [5, 11] }),
    load(`${base}dark_wooden_planks_nor_gl.jpg`, { repeat: [5, 11] }),
    load(`${base}dark_wooden_planks_arm.jpg`, { repeat: [5, 11] }),
    load(`${base}lacquered_cherry_wood_nor_gl.jpg`, { repeat: [1, 2] }),
    tex.plaque(),
    tex.throneDisc(),
    openWorkshop(renderer),
    loadDragon(base, high),
    dragonArt(base),
    loadActor(base),
    loadSculpted(base, 'throne', !high)
  ]);
  const glow = tex.glowSprite();

  const nightEnv = environment(renderer);
  /** A pause between two heavy steps. */
  const pause = async () => {
    await breathe();
    workshop.use();
  };
  await pause();
  let hallEnv: THREE.Texture | null = null;
  scene.environment = nightEnv;
  scene.fog = new THREE.FogExp2('#150d16', 0.0125);

  // ── Materials ────────────────────────────────────────────────────────────
  const lacquerLook = { color: '#6f0b06', roughness: 0.5, normalMap: lacN, normalScale: new THREE.Vector2(0.5, 0.5) };
  const lacquer = high
    ? new THREE.MeshPhysicalMaterial({ ...lacquerLook, clearcoat: 0.85, clearcoatRoughness: 0.2 })
    : std({ ...lacquerLook, roughness: 0.36 });
  const lacquerDark = std({ color: '#3a0805', roughness: 0.55 });
  const soot = std({ color: '#1a0a07', roughness: 0.8 });
  const gold = std({ color: '#d99a35', metalness: 1, roughness: 0.33 });
  const carved = (m: Matter, scale = 1) => std(matterProps(m, scale));
  const goldChased = carved(tex.chased(art));
  goldChased.userData.tile = 0.62;
  const goldBand = carved(tex.ring(art));
  const goldScales = carved(sculpt(kit.skin, { depth: 2.4, soft: 1.5, rough: [0.55, 0.24] }));
  const cuffArt = tex.goldCuff(art);
  const cuff = cutout({ ...matterProps(cuffArt.matter), alphaMap: cuffArt.alpha });
  const tile = std({ color: '#c47d18', roughness: 0.34, side: THREE.DoubleSide });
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
  const gateBars: THREE.Matrix4[] = [];
  const redLantern = new THREE.MeshBasicMaterial({
    map: tex.lanternSkin('#ff8a34', '#ff3a12', '#8a0d04', 18),
    color: new THREE.Color(1.9, 1.5, 1.3)
  });
  const paperLantern = new THREE.MeshBasicMaterial({
    map: tex.lanternSkin('#fff0c4', '#ffc66a', '#d9792a'),
    color: new THREE.Color(1.55, 1.25, 0.95)
  });

  const outside = new THREE.Group();
  const hall = new THREE.Group();
  scene.add(outside, hall);

  // ── Night, mountains, mist ───────────────────────────────────────────────
  const sky = fx.sky();
  outside.add(sky);
  outside.add(
    fx.mountains(-150, 46, 3.1, '#2a1620', '#0f0f1e'),
    fx.mountains(-118, 32, 5.7, '#241219', '#0b0a15'),
    fx.mountains(-92, 20, 9.2, '#1c0e14', '#08070e')
  );
  const mists: [number, number, number, number, string, number][] = [
    [-55, 130, 22, 6, '#2c1f2c', 0.6],
    [-60, 150, 12, 3, '#2a2230', 0.5],
    [9, 60, 5, 2.5, '#4a4556', 0.3],
    [19, 60, 4, 2, '#4a4556', 0.26]
  ];
  mists.forEach(([z, w, h, y, c, o], i) => {
    const m = fx.mist(w, h, c, o, i * 7.3);
    m.position.set(0, y, z);
    outside.add(m);
  });
  outside.add(fx.skyLanterns(high ? 90 : 45));
  // Beyond the wall the city drowns in mist: sheets lying low, seen from the sky on arrival
  for (const [y, z, w, d, c, o] of [[3.2, -62, 300, 110, '#8a7598', 0.8], [6.5, -80, 320, 90, '#94788f', 0.55], [1.6, -26, 260, 44, '#6d5c7e', 0.8]] as const) {
    const m = fx.mist(w, d, c, o, y * 5.1);
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, y, z);
    m.renderOrder = 4;
    outside.add(m);
  }

  await pause();
  // ── Courtyard ────────────────────────────────────────────────────────────
  const court = new GlossyFloor(
    new THREE.PlaneGeometry(120, 76).rotateX(-Math.PI / 2),
    std({
      map: stoneC,
      normalMap: stoneN,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: stoneA,
      roughness: 0.62,
      color: '#7b7d88',
      envMapIntensity: 0.15
    }),
    { resolution: high ? 420 : 300, strength: 1.25, ripple: 0.035, blur: 0.08, every: 3 }
  );
  court.position.set(0, 0, 38);
  court.receiveShadow = true;
  outside.add(court);

  // Terrace, steps, balustrade
  const stone = new Pile(high);
  stone.box(marble, 32, P, 8.6, 0, P / 2, -0.3);
  // Its coping stops at the doorstep: behind it, the hall has its own floor
  stone.box(marble, 32.5, 0.16, 4.25, 0, P - 0.06, 2.025);
  for (const d of [-1, 1]) stone.box(marble, 4.6, 0.16, 4.65, d * 13.95, P - 0.06, -2.425);
  for (let i = 0; i < 7; i++) {
    const h = P - (i * P) / 7;
    stone.box(marble, 9.4, h, 0.4, 0, h / 2, 4.2 + i * 0.4);
  }
  for (const d of [-1, 1]) stone.box(marble, 0.5, 0.5, 3.4, d * 4.95, 0.3, 5.6);
  stone.into(outside);
  const paving = [stoneC, stoneN, stoneA].map((t) => {
    const own = t.clone();
    own.repeat.set(5.9, 0.75);
    return own;
  });
  const flags = solo(
    new THREE.PlaneGeometry(32, 4.05).rotateX(-Math.PI / 2),
    std({ map: paving[0]!, normalMap: paving[1]!, roughnessMap: paving[2]!, color: '#a9a4a6', roughness: 0.85 })
  );
  flags.position.set(0, P + 0.026, 2.05);
  flags.receiveShadow = true;
  outside.add(flags);
  const slab = solo(new THREE.BoxGeometry(2.4, 0.2, 3.12), [
    marble, marble, carved(tex.ramp(art), 1.4), marble, marble, marble
  ]);
  slab.position.set(0, 0.57, 5.76);
  slab.rotation.x = 0.405;
  slab.castShadow = slab.receiveShadow = true;
  outside.add(slab);

  const posts: THREE.Matrix4[] = [];
  const rails: THREE.Matrix4[] = [];
  for (const d of [-1, 1])
    for (let i = 0; i < 7; i++) {
      const x = d * (5.0 + i * 1.75);
      posts.push(mat4(x, P, 3.85));
      if (i < 6) rails.push(mat4(x + d * 0.875, P, 3.85));
    }
  const post = mergeGeometries([
    plain(new THREE.BoxGeometry(0.24, 1.0, 0.24).translate(0, 0.5, 0)),
    plain(lathe([[0, 1.0], [0.15, 1.02], [0.11, 1.1], [0.15, 1.22], [0.13, 1.42], [0.05, 1.5], [0, 1.52]], 12))
  ]);
  const rail = mergeGeometries([
    plain(new THREE.BoxGeometry(1.5, 0.13, 0.16).translate(0, 0.86, 0)),
    plain(new THREE.BoxGeometry(1.5, 0.42, 0.1).translate(0, 0.26, 0)),
    plain(new THREE.BoxGeometry(0.13, 0.34, 0.12).translate(-0.42, 0.63, 0)),
    plain(new THREE.BoxGeometry(0.13, 0.34, 0.12).translate(0.42, 0.63, 0))
  ]);
  outside.add(instances(post, marble, posts), instances(rail, marble, rails));

  await pause();
  // ── The gate house ───────────────────────────────────────────────────────
  const gate = new Pile(high);
  const frontCols = [-11.8, -7.6, -3.35, 3.35, 7.6, 11.8];
  const shaft = new THREE.CylinderGeometry(0.36, 0.4, 5.6, 26).translate(0, 2.8, 0);
  outside.add(
    instances(shaft, lacquer, frontCols.map((x) => mat4(x, P, 2.4))),
    instances(
      lathe([[0.62, 0], [0.66, 0.1], [0.56, 0.22], [0.44, 0.3], [0.42, 0.36]]),
      marble,
      frontCols.map((x) => mat4(x, P, 2.4))
    ),
    instances(
      new THREE.CylinderGeometry(0.385, 0.405, 0.7, 28, 1, true),
      goldBand,
      frontCols.flatMap((x) => [mat4(x, P + 0.72, 2.4), mat4(x, P + 5.2, 2.4)])
    )
  );

  // Wall either side of the doors: red panels below, lit lattice above
  for (const d of [-1, 1]) {
    gate.box(lacquer, 0.55, DOOR_H + 0.7, 0.5, d * (DOOR_W + 0.28), P + (DOOR_H + 0.7) / 2, 0);
    gate.box(gold, 0.07, DOOR_H + 0.1, 0.56, d * (DOOR_W + 0.034), P + DOOR_H / 2, 0.02);
    gate.box(lacquerDark, 11.2, 8.8, 0.3, d * (DOOR_W + 6.1), P + 4.4, -0.15);
    for (let i = 0; i < 4; i++) {
      const x = d * (4.6 + i * 2.35);
      gate.box(lacquer, 2.1, 1.5, 0.16, x, P + 0.95, 0.1);
      gate.box(gold, 1.75, 0.05, 0.18, x, P + 1.5, 0.12);
      gate.box(gold, 1.75, 0.05, 0.18, x, P + 0.42, 0.12);
      gate.box(lacquer, 2.2, 0.16, 0.24, x, P + 1.82, 0.12);
      const w = solo(new THREE.PlaneGeometry(2.05, 3.4), warmPaper);
      w.position.set(x, P + 3.6, 0.03);
      outside.add(w);
      gateBars.push(mat4(x, P + 3.6, 0.1, 0, [2.05, 3.4, 0.08]));
      gate.box(lacquer, 0.17, 5.4, 0.26, x + d * 1.17, P + 2.7, 0.1);
    }
  }
  // Lintel with its four gold pegs, threshold
  gate.box(lacquer, 6.3, 0.62, 0.6, 0, P + DOOR_H + 0.33, 0);
  gate.box(gold, 6.3, 0.07, 0.64, 0, P + DOOR_H + 0.05, 0);
  gate.box(lacquer, 5.6, 0.2, 0.42, 0, P + 0.1, 0.05);
  gate.box(gold, 5.6, 0.04, 0.44, 0, P + 0.2, 0.05);
  for (const x of [-2.1, -0.7, 0.7, 2.1])
    gate.add(
      goldChased,
      new THREE.CylinderGeometry(0.2, 0.23, 0.36, 6).rotateX(Math.PI / 2),
      mat4(x, P + DOOR_H + 0.36, 0.42)
    );
  // Upper storey
  gate.box(lacquerDark, 22.4, 3.2, 4.4, 0, 11.5, 0);
  for (let i = 0; i <= 8; i++) gate.box(lacquer, 0.3, 2.4, 0.3, -11 + i * 2.75, 11.2, 2.25);
  gate.box(lacquer, 22.6, 0.22, 0.4, 0, 10.45, 2.3);
  gate.into(outside);
  for (let i = 0; i < 8; i++) {
    if (i === 3 || i === 4) continue;
    const w = solo(new THREE.PlaneGeometry(2.3, 1.5), warmPaper);
    w.position.set(-9.625 + i * 2.75, 11.3, 2.22);
    outside.add(w);
    gateBars.push(mat4(-9.625 + i * 2.75, 11.3, 2.26, 0, [2.3, 1.5, 0.06]));
  }
  outside.add(instances(lattice, lacquerDark, gateBars, { cast: false }));

  // Painted beams under both roofs
  const beam = (w: number, h: number, y: number, z: number, n: number) => {
    const g = new THREE.BoxGeometry(w, h, 0.42);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n);
    const m = solo(g, painted);
    m.position.set(0, y, z);
    m.castShadow = true;
    return m;
  };
  outside.add(beam(24.6, 0.86, P + 6.02, 2.4, 5), beam(23, 0.5, 12.15, 2.36, 6));

  // Bracket sets (dougong)
  const bracket = (() => {
    const parts: [THREE.Material, number, number, number, number, number, number][] = [
      [azure, 0.34, 0.2, 0.34, 0, 0.1, 0],
      [jade, 0.95, 0.15, 0.15, 0, 0.28, 0.05],
      [jade, 0.15, 0.15, 0.95, 0, 0.28, 0.3],
      [azure, 0.2, 0.13, 0.2, -0.4, 0.42, 0.05],
      [azure, 0.2, 0.13, 0.2, 0.4, 0.42, 0.05],
      [azure, 0.2, 0.13, 0.2, 0, 0.42, 0.66],
      [jade, 1.2, 0.14, 0.15, 0, 0.55, 0.05],
      [jade, 0.95, 0.14, 0.15, 0, 0.55, 0.66],
      [jade, 0.15, 0.14, 1.5, 0, 0.55, 0.55],
      [azure, 0.2, 0.12, 0.2, 0, 0.68, 1.22],
      [gold, 0.17, 0.05, 1.54, 0, 0.64, 0.55]
    ];
    const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
    for (const [m, w, h, d, x, y, z] of parts) {
      if (!by.has(m)) by.set(m, []);
      by.get(m)!.push(plain(new THREE.BoxGeometry(w, h, d).translate(x, y, z)));
    }
    return [...by].map(([m, g]) => [m, mergeGeometries(g)] as const);
  })();
  const bracketAt = [
    ...Array.from({ length: 17 }, (_, i) => mat4(-11.8 + i * 1.475, P + 6.45, 2.4)),
    ...Array.from({ length: 16 }, (_, i) => mat4(-11.2 + i * 1.493, 12.35, 2.4, 0, 0.75))
  ];
  for (const [m, g] of bracket) outside.add(instances(g, m, bracketAt, { cast: false }));

  // Roofs
  const capGeo = mergeGeometries([
    plain(new THREE.CylinderGeometry(1, 1, 0.7, 12).rotateX(Math.PI / 2)),
    plain(new THREE.SphereGeometry(0.55, 8, 6).scale(1, 1, 0.4).translate(0, 0, 0.35))
  ]);
  const rafterGeo = new THREE.BoxGeometry(0.13, 0.13, 1.7);
  const figureGeo = figureGeometry();
  const roof = (spec: RoofSpec, ...at: THREE.Matrix4[]) => {
    const r = buildRoof(spec);
    const g = new THREE.Group();
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, cast = true) => {
      g.add(instances(geo, m, at, { cast: cast && !spec.simple, receive: !spec.simple }));
    };
    add(r.tiles, tile);
    add(r.under, under, false);
    add(r.ridges, tile);
    if (!spec.simple) {
      g.add(instances(capGeo, gold, r.caps, { cast: false }));
      g.add(instances(rafterGeo, jade, r.rafters, { cast: false }));
      g.add(instances(figureGeo, tile, r.figures, { cast: false }));
    }
    outside.add(g);
  };
  roof(
    { topX: 11.6, topZ: 2.7, eaveX: 15.2, eaveZ: 5.8, yTop: 10.2, yEave: 8.5, lift: 1.0, skirt: true },
    mat4(0, 0, 0)
  );
  roof({ topX: 8.8, topZ: 0.14, eaveX: 14.4, eaveZ: 5.5, yTop: 17.4, yEave: 13.05, lift: 1.25 }, mat4(0, 0, 0));
  // The hall's own roof looming behind
  roof(
    { topX: 17, topZ: 0.2, eaveX: 26, eaveZ: 19, yTop: 31, yEave: 17, lift: 2.6, pitch: 0.95, simple: true },
    mat4(0, 0, -27)
  );

  // Its walls, around the room one walks into
  const masonry = std({ color: '#2c2027', roughness: 0.9 });
  const shell = new Pile();
  shell.box(lacquerDark, 40, 5.8, 28, 0, 14.4, -27);
  for (const d of [-1, 1]) {
    shell.box(lacquerDark, 7.6, 11.6, 28, d * 16.2, 5.8, -27);
    // The plinth stays outside the walls: across the room it would hide the hall floor
    shell.box(masonry, 9.6, 1.6, 34, d * 17.2, 0.8, -29.5);
  }
  for (let i = 0; i <= 10; i++) shell.box(lacquer, 0.5, 5.6, 0.5, -19.5 + i * 3.9, 14.3, -12.9);
  shell.into(outside, { cast: false, receive: false });

  // The rest of the city: pavilions fading into the mist
  const city = [
    [36, -40, 1.0], [60, -34, 1.15], [84, -50, 1.3], [48, -66, 1.25], [24, -72, 1.1], [108, -40, 1.1], [72, -84, 1.5], [34, -98, 1.5]
  ].flatMap(([x, z, k]) => [mat4(-x!, 0, z!, 0.12, k), mat4(x!, 0, z!, -0.12, k)]);
  city.push(mat4(0, 0, -92, 0, [2.1, 1.9, 1.9]));
  roof({ topX: 7.4, topZ: 0.2, eaveX: 12, eaveZ: 8, yTop: 13, yEave: 7.4, lift: 1.5, pitch: 0.95, simple: true }, ...city);
  roof({ topX: 5, topZ: 0.16, eaveX: 7.6, eaveZ: 4.6, yTop: 18.4, yEave: 14.6, lift: 1.2, pitch: 0.95, simple: true }, ...city.filter((_, i) => i % 3 !== 1));
  const no = { cast: false, receive: false };
  outside.add(
    instances(new THREE.BoxGeometry(23, 1.6, 15).translate(0, 0.8, 0), masonry, city, no),
    instances(merged(new THREE.BoxGeometry(19, 6.4, 11).translate(0, 4.6, 0), new THREE.BoxGeometry(11, 4.6, 6).translate(0, 13, 0)), lacquerDark, city, no),
    instances(
      merged(...[-7.2, -3.6, 0, 3.6, 7.2].map((x) => new THREE.PlaneGeometry(2.9, 3.2).translate(x, 4.4, 5.53)), new THREE.PlaneGeometry(9.6, 1.8).translate(0, 13.4, 3.03)),
      warmWindow,
      city,
      no
    )
  );
  const land = solo(new THREE.PlaneGeometry(700, 260).rotateX(-Math.PI / 2), std({ color: '#120b12', roughness: 1 }));
  land.position.set(0, -0.05, -131);
  outside.add(land);

  // Plaque between the two roofs
  const board = solo(new THREE.BoxGeometry(1.75, 2.6, 0.16), [
    gold, gold, gold, gold,
    std({
      map: plaqueMap,
      roughness: 0.4,
      metalness: 0.25,
      emissive: '#ffffff',
      emissiveMap: plaqueMap,
      emissiveIntensity: 0.32
    }),
    gold
  ]);
  board.position.set(0, 11.45, 3.05);
  board.rotation.x = 0.16;
  outside.add(board);

  // Enclosure walls and corner towers
  const enclosure = new Pile();
  const rods: THREE.Matrix4[] = [];
  for (const d of [-1, 1]) {
    enclosure.box(lacquerDark, 50, 5.6, 1.1, d * 40, 2.8, -1.2);
    enclosure.box(marble, 50, 0.8, 1.3, d * 40, 0.4, -1.2);
    const cap = new THREE.CylinderGeometry(0.02, 1.15, 0.85, 4, 1).rotateY(Math.PI / 4);
    enclosure.add(tile, cap, mat4(d * 40, 6.0, -1.2, 0, [31, 1, 1]));
    for (let i = 0; i < 90; i++) rods.push(mat4(d * (15.4 + i * 0.55), 5.98, -0.78, 0, 1, 0.82));
  }
  enclosure.into(outside);
  outside.add(instances(new THREE.CylinderGeometry(0.1, 0.1, 1.15, 7), tile, rods, { cast: false }));
  for (const d of [-1, 1]) {
    const t = new Pile();
    const x = d * 37;
    const z = -20;
    t.box(masonry, 13, 8, 13, x, 4, z);
    t.box(marble, 13.6, 0.5, 13.6, x, 8, z);
    t.box(marble, 13.4, 0.3, 13.4, x, 1.2, z);
    t.box(lacquerDark, 9, 5, 9, x, 10.5, z);
    t.box(lacquerDark, 6.6, 4, 6.6, x, 16.4, z);
    t.into(outside, { cast: false, receive: false });
    for (const [w, y, zz] of [[7.6, 10.6, 4.55], [5.4, 16.2, 3.35]] as const) {
      const pane = solo(new THREE.PlaneGeometry(w, 2.4), warmWindow);
      pane.position.set(x, y, z + zz);
      outside.add(pane);
    }
    roof({ topX: 3.4, topZ: 3.4, eaveX: 7.6, eaveZ: 7.6, yTop: 15, yEave: 12.6, lift: 1.3, pitch: 0.8, skirt: true, simple: true }, mat4(x, 0, z));
    roof({ topX: 1.6, topZ: 0.2, eaveX: 6, eaveZ: 6, yTop: 22.6, yEave: 18, lift: 1.4, pitch: 0.8, simple: true }, mat4(x, 0, z));
  }

  await pause();
  // ── Doors ────────────────────────────────────────────────────────────────
  const studs: THREE.Matrix4[] = [];
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 9; j++) {
      const x = 0.3 + i * 0.272;
      const y = 0.52 + j * 0.545;
      if (i >= 7 && Math.abs(y - 2.7) < 0.4) continue;
      studs.push(mat4(x, y, 0.1));
    }
  const studGeo = mergeGeometries([
    plain(new THREE.SphereGeometry(0.085, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 1.15)),
    plain(new THREE.CylinderGeometry(0.108, 0.115, 0.03, 16).rotateX(Math.PI / 2))
  ]);
  const knocker = () => {
    const k = new Pile();
    k.add(goldChased, new THREE.CylinderGeometry(0.34, 0.37, 0.05, 36).rotateX(Math.PI / 2), mat4(0, 0, 0.02));
    k.add(gold, new THREE.TorusGeometry(0.35, 0.022, 10, 48), mat4(0, 0, 0.045));
    k.add(kit.material, kit.head, mat4(0, 0.03, 0.1, 0, 0.155));
    k.add(gold, new THREE.TorusGeometry(0.21, 0.03, 10, 36), mat4(0, -0.25, 0.25, 0, 1, -0.16));
    const g = new THREE.Group();
    k.into(g);
    return g;
  };
  const leaf = (side: 1 | -1) => {
    const pivot = new THREE.Group();
    const inner = new THREE.Group();
    const p = new Pile(high);
    p.box(lacquer, DOOR_W - 0.02, DOOR_H, 0.2, DOOR_W / 2, DOOR_H / 2, 0);
    for (const y of [0.12, DOOR_H - 0.12]) p.box(goldChased, DOOR_W - 0.06, 0.2, 0.225, DOOR_W / 2, y, 0);
    for (const y of [0.55, DOOR_H - 0.55]) p.box(goldChased, 0.166, 0.7, 0.229, 0.087, y, 0);
    p.box(gold, 0.03, DOOR_H, 0.225, DOOR_W - 0.03, DOOR_H / 2, 0);
    p.into(inner);
    inner.add(instances(studGeo, gold, studs));
    const k = knocker();
    k.position.set(DOOR_W - 0.42, 2.72, 0.1);
    inner.add(k);
    // The right leaf is the left one mirrored
    if (side === 1) inner.scale.x = -1;
    pivot.add(inner);
    pivot.position.set(side * DOOR_W, P + 0.2, 0);
    pivot.scale.y = (DOOR_H - 0.2) / DOOR_H;
    scene.add(pivot);
    return pivot;
  };
  const leftLeaf = leaf(-1);
  const rightLeaf = leaf(1);
  const through = fx.doorGlow();
  through.mesh.position.set(0, P + 2.9, 0.5);
  outside.add(through.mesh);

  await pause();
  // ── Things in the courtyard ──────────────────────────────────────────────
  const tassel = mergeGeometries([
    plain(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 5).translate(0, -0.25, 0)),
    plain(new THREE.SphereGeometry(0.06, 8, 6).translate(0, -0.5, 0)),
    plain(new THREE.CylinderGeometry(0.045, 0.075, 0.55, 8).translate(0, -0.8, 0))
  ]);
  const tasselMat = std({ color: '#a3160a', roughness: 0.7, emissive: '#3a0502' });
  const hanging: THREE.Group[] = [];
  for (const [x, y, s] of [[-5.5, 6.1, 1], [5.5, 6.1, 1], [-9.7, 6.1, 0.86], [9.7, 6.1, 0.86]] as const) {
    const g = new THREE.Group();
    const body = solo(new THREE.SphereGeometry(0.72, 28, 18).scale(1, 0.84, 1), redLantern);
    const p = new Pile();
    p.add(gold, new THREE.CylinderGeometry(0.3, 0.34, 0.14, 18), mat4(0, 0.6, 0));
    p.add(gold, new THREE.CylinderGeometry(0.34, 0.3, 0.14, 18), mat4(0, -0.6, 0));
    p.add(soot, new THREE.CylinderGeometry(0.02, 0.02, 1.3, 6), mat4(0, 1.25, 0));
    p.add(tasselMat, tassel, mat4(0, -0.66, 0, 0, 1.1));
    p.into(g);
    g.add(body);
    // Swings from its hook
    const hook = new THREE.Group();
    hook.position.set(x, y + 1.6, 3.5);
    g.position.y = -1.6;
    g.scale.setScalar(s);
    hook.add(g);
    outside.add(hook);
    hanging.push(hook);
  }

  const vat = lathe(
    [[0, 0], [0.5, 0], [0.55, 0.08], [0.78, 0.35], [0.98, 0.8], [1.0, 1.05], [0.9, 1.25], [1.02, 1.32], [1.04, 1.42], [0.92, 1.42], [0.84, 1.25], [0, 1.2]],
    36
  );
  const vats = [-7.6, 7.6];
  outside.add(instances(vat, bronze, vats.map((x) => mat4(x, 0.18, 9.6))));
  outside.add(
    instances(
      lathe([[0, 0], [0.9, 0], [0.9, 0.12], [0.74, 0.2], [0, 0.2]]),
      marble,
      vats.map((x) => mat4(x, 0, 9.6))
    )
  );
  const fires = vats.map((x) => {
    const f = fx.flame();
    f.position.set(x, 1.32, 9.6);
    outside.add(f);
    return f;
  });
  outside.add(
    ...vats.map((x) =>
      fx.drift({
        count: 40,
        box: [2.4, 6, 2.4],
        center: [x, 4.4, 9.6],
        velocity: [0.1, 1.3, 0],
        sway: 0.25,
        size: 0.05,
        color: [5, 1.8, 0.5],
        opacity: 1,
        sprite: glow
      })
    )
  );

  // Stone lanterns lining the approach
  const lampAt = [13.5, 19.5, 25.5].flatMap((z) => [mat4(-6.2, 0, z), mat4(6.2, 0, z)]);
  outside.add(
    instances(
      mergeGeometries([
        plain(lathe([[0.42, 0], [0.42, 0.14], [0.26, 0.22], [0.16, 0.4], [0.15, 1.15], [0.3, 1.32], [0.34, 1.4], [0, 1.4]], 8)),
        plain(lathe([[0, 2.35], [0.06, 2.3], [0.12, 2.12], [0.5, 1.98], [0.54, 1.93], [0, 1.9]], 6)),
        ...[0, 1, 2, 3, 4, 5].map((k) =>
          plain(
            new THREE.BoxGeometry(0.05, 0.52, 0.05).translate(
              Math.cos((k * Math.PI) / 3) * 0.26,
              1.66,
              Math.sin((k * Math.PI) / 3) * 0.26
            )
          )
        )
      ]),
      marble,
      lampAt
    ),
    instances(
      new THREE.CylinderGeometry(0.21, 0.21, 0.5, 6).translate(0, 1.66, 0),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 2.1, 0.75) }),
      lampAt,
      { cast: false }
    )
  );

  // Plum trees in bloom, framing the view
  const twigs: THREE.Matrix4[] = [];
  const blooms: THREE.Matrix4[] = [];
  const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number, lean: number) => {
    const to = from.clone().addScaledVector(dir, len);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    twigs.push(new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), q, new THREE.Vector3(rad, len * 1.06, rad)));
    if (depth <= 2)
      for (let i = 0; i < (high ? 5 : 3); i++) {
        const at = from.clone().lerp(to, rnd());
        at.add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.24));
        blooms.push(mat4(at.x, at.y, at.z, rnd() * 6, 0.6 + rnd() * 0.8, rnd() * 6, rnd() * 6));
      }
    if (!depth) return;
    const kids = depth > 4 ? 2 : 2 + (rnd() > 0.45 ? 1 : 0);
    for (let i = 0; i < kids; i++) {
      const d = dir
        .clone()
        .add(new THREE.Vector3((rnd() - 0.5) * 1.5 + lean, (rnd() - 0.32) * 0.8, (rnd() - 0.5) * 1.5))
        .normalize();
      grow(to, d, len * (0.68 + rnd() * 0.2), rad * 0.68, depth - 1, lean * 0.8);
    }
  };
  grow(new THREE.Vector3(-12.4, 0, 20.5), new THREE.Vector3(0.18, 1, 0.1).normalize(), 2.5, 0.27, 6, 0.3);
  grow(new THREE.Vector3(12.8, 0, 17), new THREE.Vector3(-0.2, 1, 0.1).normalize(), 2.6, 0.27, 6, -0.3);
  const flower = document.createElement('canvas');
  flower.width = flower.height = 64;
  {
    const c = flower.getContext('2d')!;
    c.translate(32, 32);
    for (let k = 0; k < 5; k++) {
      c.save();
      c.rotate((k * Math.PI * 2) / 5);
      c.beginPath();
      c.ellipse(0, -16, 11, 14, 0, 0, 7);
      c.fillStyle = k % 2 ? '#ffb3b8' : '#ffc9c9';
      c.fill();
      c.restore();
    }
    c.beginPath();
    c.arc(0, 0, 6, 0, 7);
    c.fillStyle = '#ffd98a';
    c.fill();
  }
  const flowerMap = new THREE.CanvasTexture(flower);
  flowerMap.colorSpace = THREE.SRGBColorSpace;
  outside.add(
    instances(new THREE.CylinderGeometry(0.72, 1, 1, 7), soot, twigs),
    instances(
      new THREE.PlaneGeometry(0.23, 0.23),
      cutout({
        map: flowerMap,
        alphaTest: 0.4,
        roughness: 0.8,
        color: '#ff8f96',
        emissive: '#7a1a24',
        emissiveIntensity: 0.35
      }),
      blooms,
      { cast: false }
    ),
    fx.drift({
      count: high ? 170 : 70,
      box: [34, 13, 34],
      center: [0, 5.5, 20],
      velocity: [0.55, -0.62, 0.25],
      sway: 0.5,
      size: 0.13,
      color: [0.95, 0.3, 0.32],
      opacity: 0.95,
      petals: true
    })
  );

  await pause();
  // ── The great hall ───────────────────────────────────────────────────────
  const H = 9.6; // floor to ceiling
  const LEN = -HALL_END;
  const floor = new GlossyFloor(
    new THREE.PlaneGeometry(23, LEN).rotateX(-Math.PI / 2),
    std({
      map: woodC,
      normalMap: woodN,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: woodA,
      roughness: 0.4,
      color: '#a06a48',
      envMapIntensity: 0.2
    }),
    { resolution: high ? 720 : 360, strength: 1.5, ripple: 0.022, blur: 0.02 }
  );
  floor.position.set(0, P + 0.005, -LEN / 2);
  hall.add(floor);

  const rows = Array.from({ length: 8 }, (_, i) => -5.5 - i * 5);
  const colAt = rows.flatMap((z) => [-4.6, 4.6, -9.3, 9.3].map((x) => [x, z] as const));
  const at = (y: number, s: number | [number, number, number] = 1) => colAt.map(([x, z]) => mat4(x, y, z, 0, s));
  hall.add(
    instances(new THREE.CylinderGeometry(0.46, 0.5, H, 36).translate(0, H / 2, 0), lacquer, at(P), { cast: false }),
    instances(
      lathe([[0.86, 0], [0.9, 0.08], [0.86, 0.16], [0.72, 0.2], [0.78, 0.3], [0.74, 0.4], [0.56, 0.46], [0.53, 0.52]], 36),
      goldBand,
      at(P),
      { cast: false }
    ),
    instances(new THREE.CylinderGeometry(0.505, 0.545, 1.5, 40, 1, true).translate(0, 1.2, 0), cuff, at(P), { cast: false }),
    instances(
      new THREE.CylinderGeometry(0.5, 0.52, 1.2, 40, 1, true).rotateX(Math.PI).translate(0, H - 1.5, 0),
      cuff,
      at(P),
      { cast: false }
    ),
    instances(new THREE.TorusGeometry(0.5, 0.05, 8, 36).rotateX(Math.PI / 2).translate(0, H - 0.9, 0), gold, at(P), { cast: false })
  );

  // Ceiling: painted coffers in a real grid of beams
  const coffers = solo(
    new THREE.PlaneGeometry(23, LEN).rotateX(Math.PI / 2),
    carved(tex.coffer(art, [18, Math.round(LEN / 1.28)]))
  );
  coffers.position.set(0, P + H + 0.22, -LEN / 2);
  hall.add(coffers);
  const grid = new Pile();
  for (let i = 0; i <= 18; i++) grid.box(lacquerDark, 0.13, 0.26, LEN, -11.5 + i * (23 / 18), P + H + 0.1, -LEN / 2);
  for (let i = 0; i <= Math.round(LEN / 1.28); i++) grid.box(lacquerDark, 23, 0.26, 0.13, 0, P + H + 0.1, -i * 1.28);
  grid.into(hall, { cast: false, receive: false });

  const cross = (n: number) => {
    const g = new THREE.BoxGeometry(1, 0.72, 0.4);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n);
    return g;
  };
  hall.add(
    instances(cross(4), painted, rows.map((z) => mat4(0, P + H - 0.36, z, 0, [18.6, 1, 1])), { cast: false }),
    instances(
      cross(1),
      painted,
      [-9.3, -4.6, 4.6, 9.3].flatMap((x) =>
        rows.slice(1).map((z) => mat4(x, P + H - 0.36, z + 2.5, Math.PI / 2, [4.2, 1, 0.9]))
      ),
      { cast: false }
    )
  );

  // Side walls, windows: moonlight on the right, lamplight on the left
  const walls = new Pile(high);
  const wins: { cool: THREE.Matrix4[]; warm: THREE.Matrix4[] } = { cool: [], warm: [] };
  for (const d of [-1, 1]) {
    walls.box(lacquerDark, 0.3, H + 0.6, LEN, d * 11.6, P + H / 2, -LEN / 2);
    for (let i = 0; i < 9; i++) {
      const z = -3 - i * 5;
      walls.box(lacquer, 0.2, 1.4, 4.3, d * 11.4, P + 0.8, z);
      walls.box(gold, 0.22, 0.05, 3.9, d * 11.38, P + 1.3, z);
      walls.box(gold, 0.22, 0.05, 3.9, d * 11.38, P + 0.3, z);
      walls.box(lacquer, 0.34, H, 0.4, d * 11.4, P + H / 2, z - 2.5);
      walls.box(gold, 0.26, 0.09, 4.4, d * 11.36, P + 6.35, z);
      wins[d > 0 ? 'cool' : 'warm'].push(mat4(d * 11.42, P + 3.95, z, d > 0 ? -Math.PI / 2 : Math.PI / 2));
    }
  }
  // Inner face of the gate wall, and the back wall
  walls.box(lacquerDark, 23, 4, 0.2, 0, P + H - 1.6, -0.45);
  walls.box(lacquerDark, 23, H + 0.6, 0.3, 0, P + H / 2, HALL_END);
  walls.into(hall, { cast: false });
  const pane = new THREE.PlaneGeometry(4.1, 4.5);
  hall.add(
    instances(pane, coolPaper, wins.cool, { cast: false }),
    instances(pane, warmPaper, wins.warm, { cast: false }),
    instances(
      lattice,
      lacquerDark,
      [...wins.cool, ...wins.warm].map((m) => m.clone().multiply(mat4(0, 0, 0.07, 0, [4.1, 4.5, 0.08]))),
      { cast: false }
    )
  );
  for (let i = 0; i < 8; i++)
    for (const dz of high ? [-0.8, 0.8] : [0]) {
      const s = fx.shaft('#6f95e8', high ? 0.3 : 0.45);
      s.position.set(11.2, P + 6.3, -8 - i * 5 + dz);
      hall.add(s);
    }

  // Lanterns, hung in a shallow vault along the nave
  const lamps: THREE.Matrix4[] = [];
  for (const [x, y] of [[-3.3, 7.1], [-1.9, 7.9], [1.9, 7.9], [3.3, 7.1], [-6.9, 6.8], [6.9, 6.8]] as const)
    for (let i = 0; i < 23; i++) {
      const z = -3.2 - i * 1.68;
      if (Math.abs(x) > 5 && (i % 2 || rows.some((r) => Math.abs(r + 0.35 - z) < 0.8))) continue;
      lamps.push(mat4(x, P + y - 0.25 + (i % 2) * 0.22, z, (i * 0.7) % 1));
    }
  hall.add(
    instances(new THREE.CylinderGeometry(0.33, 0.27, 0.72, 6, 1, true), paperLantern, lamps, { cast: false }),
    instances(
      mergeGeometries([
        plain(new THREE.CylinderGeometry(0.16, 0.4, 0.13, 6).translate(0, 0.42, 0)),
        plain(new THREE.CylinderGeometry(0.29, 0.2, 0.09, 6).translate(0, -0.4, 0)),
        plain(new THREE.CylinderGeometry(0.012, 0.012, 2.6, 4).translate(0, 1.7, 0))
      ]),
      gold,
      lamps,
      { cast: false }
    ),
    instances(tassel.clone().scale(0.42, 0.42, 0.42).translate(0, -0.42, 0), tasselMat, lamps, { cast: false })
  );

  await pause();
  // Silk banners in the aisles, candles along the nave
  hall.add(
    instances(
      new THREE.PlaneGeometry(1.2, 3.6).rotateZ(Math.PI),
      std({ ...matterProps(tex.apron(art), 0.8), side: THREE.DoubleSide }),
      rows.flatMap((z) => [mat4(-6.95, P + H - 2.55, z + 0.35), mat4(6.95, P + H - 2.55, z + 0.35)]),
      { cast: false }
    ),
    instances(
      new THREE.CylinderGeometry(0.035, 0.035, 1.42, 10).rotateZ(Math.PI / 2),
      gold,
      rows.flatMap((z) => [-6.95, 6.95].flatMap((x) => [mat4(x, P + H - 0.75, z + 0.35), mat4(x, P + H - 4.35, z + 0.35)])),
      { cast: false }
    ),
    candelabra(
      rows.slice(0, 7).flatMap((z, i) => (high || i % 2 ? [mat4(-3.8, P, z - 2.5, 0, 1.15), mat4(3.8, P, z - 2.5, 0, 1.15)] : [])),
      gold,
      high
    )
  );

  await pause();
  // Dragons on the last three pairs of columns, those on the right mirrored
  const coiled = columnDragon(kit, high);
  const coils = rows.slice(5).map((z) => mat4(-4.6, P, z));
  for (const d of [1, -1])
    for (const [g, m] of [[coiled.scales, goldScales], [coiled.rest, kit.material]] as const) {
      const mesh = instances(g, m, coils, { cast: false });
      mesh.scale.x = d;
      hall.add(mesh);
    }

  await pause();
  const throne = buildThrone({
    actor, seat, art, high, floor: P, tz: -44, disc: drawDisc(art), gold, goldChased, goldScales, kit, lacquer, bronze
  });
  hall.add(
    throne.group,
    fx.drift({
      count: high ? 320 : 130,
      box: [18, 8, 44],
      center: [0, P + 4.2, -23],
      velocity: [0.05, 0.09, 0.03],
      sway: 0.35,
      size: 0.045,
      color: [2.4, 1.5, 0.6],
      opacity: 0.85,
      sprite: glow
    })
  );
  workshop.close();

  // ── Light ────────────────────────────────────────────────────────────────
  // The number of lights never changes (it would recompile every material);
  // what is not needed is simply turned down.
  const hemi = new THREE.HemisphereLight('#53618f', '#2a0f0a', 0.7);
  const moon = new THREE.DirectionalLight('#a9b8e2', 2.7);
  moon.position.set(-20, 27, 32);
  moon.target.position.set(0, 5, 0);
  moon.castShadow = true;
  moon.shadow.mapSize.setScalar(high ? 2048 : 1024);
  Object.assign(moon.shadow.camera, { left: -24, right: 24, top: 22, bottom: -18, near: 5, far: 85 });
  moon.shadow.bias = -0.0006;
  moon.shadow.normalBias = 0.05;
  const lamp = (c: string, i: number, d: number, x: number, y: number, z: number) => {
    const l = new THREE.PointLight(c, i, d, 1.8);
    l.position.set(x, y, z);
    l.userData.base = i;
    return l;
  };
  const fireL = lamp('#ff7a2a', 62, 17, vats[0]!, 2.7, 10);
  const fireR = lamp('#ff7a2a', 62, 17, vats[1]!, 2.7, 10);
  const eaves = [lamp('#ff9444', 36, 14, -4.9, 5.4, 6.2), lamp('#ff9444', 36, 14, 4.9, 5.4, 6.2)];
  const nave = [-7, -17].map((z) => lamp('#ffb060', 72, 16, 0, P + 6, z));
  const throneLight = lamp('#ffbe72', 66, 16, 0, P + 6.4, -38.5);
  const spill = new THREE.SpotLight('#ffb155', 0, 34, 0.62, 0.7, 1.3);
  spill.position.set(0, P + 5, -9);
  spill.target.position.set(0, 0, 9);
  scene.add(hemi, moon, moon.target, fireL, fireR, ...eaves, ...nave, throneLight, spill, spill.target);

  // ── Frame update ─────────────────────────────────────────────────────────
  const fogOut = new THREE.Color('#150d16');
  const fogIn = new THREE.Color('#2a0f07');
  const skyOut = new THREE.Color('#53618f');
  const skyIn = new THREE.Color('#8a4a24');
  const ease = THREE.MathUtils.smoothstep;
  let lastOpen = -1;

  // Rehearsal: before the veil lifts, everything is drawn once, a few pieces per
  // frame, so that nothing has to be prepared while walking.
  const STEPS = 16;
  const cast: { o: THREE.Object3D; mask: number; culled: boolean }[] = [];
  scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints) cast.push({ o, mask: o.layers.mask, culled: o.frustumCulled });
  });
  // Pieces drawn by the same shader go together: each frame meets one or two new ones
  const kind = (o: THREE.Object3D) => {
    const m = (o as THREE.Mesh).material;
    const x = (Array.isArray(m) ? m[0]! : m) as THREE.MeshStandardMaterial;
    return [x.type, x.side, x.alphaTest > 0, !!x.emissiveMap, x.transparent, x.blending, (x as unknown as THREE.ShaderMaterial).fragmentShader?.length].join();
  };
  const kinds = new Map(cast.map((c) => [c, kind(c.o)]));
  cast.sort((a, b) => kinds.get(a)!.localeCompare(kinds.get(b)!));
  const parts: (typeof cast)[] = [];
  const share = Math.ceil(cast.length / STEPS);
  for (const c of cast) {
    const last = parts.at(-1);
    if (!last || last.length >= share || kinds.get(last[0]!) !== kinds.get(c)) parts.push([c]);
    else last.push(c);
  }
  let step = 0;
  let warm = true;
  /** One frame of rehearsal. True when the world is ready to be seen. */
  const rehearse = (t: number) => {
    if (step < parts.length) {
      const now = new Set(parts[step]);
      for (const c of cast) {
        c.o.layers.mask = now.has(c) || c.o === court || c.o === floor ? c.mask : 0;
        c.o.frustumCulled = false;
      }
      step++;
      return false;
    }
    if (step++ === parts.length) {
      for (const { o, mask, culled } of cast) {
        o.layers.mask = mask;
        o.frustumCulled = culled;
      }
      photograph(t);
      renderer.shadowMap.needsUpdate = true;
      return false;
    }
    warm = false;
    return true;
  };

  /** What the gold reflects indoors is the hall itself, photographed once from the middle of the nave. */
  const photograph = (t: number) => {
    const pm = new THREE.PMREMGenerator(renderer);
    GlossyFloor.rendering = true;
    outside.visible = false;
    light(t, 0.95);
    scene.environmentIntensity = 0.3;
    hallEnv = pm.fromScene(scene, 0, 0.1, 80, { position: new THREE.Vector3(0, P + 3.2, -35) }).texture;
    GlossyFloor.rendering = false;
    outside.visible = true;
    pm.dispose();
  };

  const light = (t: number, p: number) => {
    const inside = ease(p, 0.34, 0.46);
    const open = ease(p, 0.15, 0.4);
    const flick = (s: number) => 0.86 + 0.14 * Math.sin(t * 9.1 + s) * Math.sin(t * 5.3 + s * 2.7) + 0.06 * Math.sin(t * 23 + s);
    const out = 1 - inside;
    // The two braziers' lamps are no use indoors: past the threshold they light the far nave
    const walked = p > 0.465;
    [fireL, fireR].forEach((l, i) => {
      if (walked) {
        l.position.set(0, P + 6, i ? -37 : -27);
        l.color.set('#ffb060');
        l.intensity = 72 * ease(p, 0.465, 0.56);
      } else {
        l.position.set(vats[i]!, 2.7, 10);
        l.color.set('#ff7a2a');
        l.intensity = l.userData.base * flick(i * 4) * out;
      }
    });
    // The lamps of the eaves do the same: one lights the emperor's face, the other his outline
    eaves.forEach((l, i) => {
      if (walked) {
        if (i) l.position.set(2.6, throne.top + 3.7, -45.6);
        else l.position.set(-1.7, throne.top + 1.9, -39.4);
        l.color.set(i ? '#8ea9ff' : '#ffd8ac');
        l.intensity = (i ? 20 : 44) * ease(p, 0.6, 0.85);
      } else {
        l.position.set(i ? 4.9 : -4.9, 5.4, 6.2);
        l.color.set('#ff9444');
        l.intensity = l.userData.base * out;
      }
    });
    moon.intensity = 2.7 * out;
    const lit = ease(p, 0.13, 0.34);
    for (const l of nave) l.intensity = l.userData.base * lit;
    throneLight.intensity = throneLight.userData.base * lit * (0.6 + 0.4 * ease(p, 0.6, 0.95));
    spill.intensity = 120 * open * (1 - ease(p, 0.3, 0.44));
    hemi.intensity = 0.7 - 0.35 * inside;
    hemi.color.lerpColors(skyOut, skyIn, inside);
    // Swap reflections while they are turned down
    const swap = Math.abs(p - 0.4) / 0.02;
    scene.environment = p > 0.4 && hallEnv ? hallEnv : nightEnv;
    scene.environmentIntensity = (p > 0.4 && hallEnv ? 0.72 : 0.32) * Math.min(1, swap);
    const fog = scene.fog as THREE.FogExp2;
    fog.color.lerpColors(fogOut, fogIn, inside);
    fog.density = 0.0125 - 0.0015 * inside;
  };

  const update = (
    t: number,
    p: number,
    camera: THREE.PerspectiveCamera,
    gaze: { x: number; y: number },
    still: boolean
  ) => {
    fx.time.value = t;
    const open = ease(p, 0.15, 0.4);

    const angle = open * 1.72;
    leftLeaf.rotation.y = angle;
    rightLeaf.rotation.y = -angle;
    if (open !== lastOpen) {
      renderer.shadowMap.needsUpdate = true;
      lastOpen = open;
    }

    if (!warm) {
      outside.visible = p < 0.53;
      hall.visible = p > 0.14;
    }
    court.live = warm || camera.position.z > 6;
    floor.live = warm || p > 0.2;
    light(t, p);
    throne.update(t, p, gaze, still, warm);

    through.uniforms.uOpen.value = open;
    through.uniforms.uFade.value = 1 - ease(p, 0.26, 0.4);
    hanging.forEach((h, i) => {
      h.rotation.z = Math.sin(t * 0.9 + i * 1.7) * 0.035;
      h.rotation.x = Math.sin(t * 0.7 + i * 2.3) * 0.03;
    });
    for (const f of fires) f.rotation.y = Math.atan2(camera.position.x - f.position.x, camera.position.z - f.position.z);
    sky.position.copy(camera.position);
  };

  const dispose = () => {
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      for (const x of Array.isArray(m.material) ? m.material : [m.material]) x?.dispose?.();
    });
    nightEnv.dispose();
    hallEnv?.dispose();
    court.dispose();
    floor.dispose();
    scene.clear();
  };

  return { update, rehearse, dispose, emperor: throne.emperor };
}

export type World = Awaited<ReturnType<typeof buildWorld>>;
