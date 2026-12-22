import * as THREE from 'three';
import { BLOCKS, depth, EMPEROR_FROM, FROM } from '@/lib/palais/stations';
import { loadActor } from './actor';
import { breathe } from './compile';
import { dragonArt, loadDragon } from './dragon';
import * as fx from './effects';
import { GlossyFloor } from './GlossyFloor';
import { createLights } from './lights';
import { createMaterials, type Workshop } from './materials';
import { openWorkshop } from './relief';
import { buildGallery } from './rooms/gallery';
import { buildGate } from './rooms/gate';
import { buildHall, TERRACE as P } from './rooms/hall';
import { buildStudy } from './rooms/study';
import { loadSculpted } from './sculpted';
import * as tex from './textures';

/**
 * The palace at night, from its courtyard to the throne, as one continuous
 * place. Metres; the visitor walks toward -z, the gate stands at z = 0.
 */

export type Tier = 'high' | 'low';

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

  const nightEnv = environment(renderer);
  let hallEnv: THREE.Texture | null = null;
  scene.environment = nightEnv;
  const pause = async () => {
    await breathe();
    workshop.use();
  };
  await pause();

  const shop: Workshop = {
    high,
    art,
    kit,
    glow: tex.glowSprite(),
    m: createMaterials({ high, art, kit, lacN, stone: [stoneC, stoneN, stoneA], wood: [woodC, woodN, woodA] }),
    pause
  };
  const gate = await buildGate(shop, plaqueMap);
  await pause();
  const hall = await buildHall(shop, actor, seat, drawDisc);
  await pause();
  const gallery = await buildGallery(shop);
  await pause();
  const study = await buildStudy(shop);
  workshop.close();
  scene.add(gate.group, gate.doors, hall.group, gallery, study);
  const lights = createLights(scene, high, hall.throne.top);

  // ── Frame update ─────────────────────────────────────────────────────────
  const ease = THREE.MathUtils.smoothstep;
  const within = (u: number, a: number, b: number) => u > a && u < b;
  let lastOpen = -1;
  let here = false;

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
        c.o.layers.mask = now.has(c) || c.o === gate.court || c.o === hall.floor ? c.mask : 0;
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
    gate.group.visible = gallery.visible = study.visible = false;
    lights(t, BLOCKS.contact[0] - 0.25);
    scene.environmentIntensity = 0.3;
    hallEnv = pm.fromScene(scene, 0, 0.1, 80, { position: new THREE.Vector3(0, P + 3.2, -35) }).texture;
    GlossyFloor.rendering = false;
    gate.group.visible = gallery.visible = study.visible = true;
    pm.dispose();
  };

  const update = (
    t: number,
    u: number,
    camera: THREE.PerspectiveCamera,
    gaze: { x: number; y: number },
    /** The emperor does not walk in: he is already seated. */
    waiting: boolean
  ) => {
    const p = depth(u);
    fx.time.value = t;
    const open = ease(p, 0.15, 0.4);
    if (open !== lastOpen) {
      renderer.shadowMap.needsUpdate = true;
      lastOpen = open;
    }
    if (!warm) {
      gate.group.visible = p < 0.53;
      // From deep inside a side room, its doors are out of sight, and the hall with them
      const away = within(u, FROM.gallery + 0.98, FROM.gallery + 4.9) || within(u, FROM.study + 0.75, FROM.study + 1.66);
      hall.group.visible = p > 0.14 && !away;
      gallery.visible = within(u, FROM.hall - 0.6, FROM.crossing + 0.9);
      study.visible = within(u, FROM.hall - 0.6, FROM.throne + 0.9);
    }
    gate.court.live = warm || camera.position.z > 6;
    hall.floor.live = warm || p > 0.2;
    lights(t, u);
    // Swap reflections while they are turned down
    const indoors = p > 0.4 && hallEnv;
    scene.environment = indoors ? hallEnv : nightEnv;
    scene.environmentIntensity = (indoors ? 0.72 : 0.32) * Math.min(1, Math.abs(p - 0.4) / 0.02);
    gate.update(t, open, 1 - ease(p, 0.26, 0.4), camera);
    if (u > EMPEROR_FROM + 0.05) here = true;
    if (u < EMPEROR_FROM) here = false;
    hall.throne.update(t, here, gaze, waiting, warm);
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
    gate.court.dispose();
    hall.floor.dispose();
    scene.clear();
  };

  return { update, rehearse, dispose, emperor: hall.throne.emperor };
}

export type World = Awaited<ReturnType<typeof buildWorld>>;
