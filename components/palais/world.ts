import * as THREE from 'three';
import { FILES } from '@/lib/palais/files';
import { TERRACE as P, type SideRoom } from '@/lib/palais/rooms';
import { AFTER, DOUBLE, type Night } from '@/lib/palais/night';
import { viewAt } from '@/lib/palais/path';
import { BLOCKS, FROM, opening } from '@/lib/palais/stations';
import { breathe, compile, nextFrame } from './compile';
import { loadBowed } from './bowed';
import { createCourt, loadCourt } from './court';
import { dragonArt, loadDragon } from './dragon';
import { createEmperor, loadGiant } from './emperor';
import * as fx from './effects';
import { GlossyFloor } from './GlossyFloor';
import { axis, torn, veil } from './lens';
import { createLights } from './lights';
import { createMaterials, type Workshop } from './materials';
import { openWorkshop } from './relief';
import { loadCompanions } from './rooms/companions';
import { createFurnish, type Furnished } from './rooms/furnish';
import { buildGallery } from './rooms/gallery';
import { buildGate } from './rooms/gate';
import { buildHall } from './rooms/hall';
import { buildStudy } from './rooms/study';
import { loadVisitor } from './rooms/visitor';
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

export async function buildWorld(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, tier: Tier, still = false) {
  const high = tier === 'high';
  const base = FILES;

  const [stoneC, stoneN, stoneA, lacN, plaqueMap, workshop, kit, art, giant, courtiers, bowed, someone, others] = await Promise.all([
    load(`${base}floor-map.webp`, { color: true, repeat: [22, 14] }),
    load(`${base}floor-n.webp`, { repeat: [22, 14] }),
    load(`${base}floor-orm.webp`, { repeat: [22, 14] }),
    load(`${base}lacquered_cherry_wood_nor_gl.jpg`, { repeat: [1, 2] }),
    tex.plaque(),
    openWorkshop(renderer),
    loadDragon(base, high),
    dragonArt(base),
    loadGiant(base, high),
    loadCourt(base, high),
    loadBowed(base),
    loadVisitor(base, high),
    loadCompanions(base, high)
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
    m: createMaterials({ high, art, kit, lacN, stone: [stoneC, stoneN, stoneA] }),
    pause
  };
  const gate = await buildGate(shop, plaqueMap);
  await pause();
  const hall = await buildHall(shop, bowed, someone, others, still);
  await pause();
  const emperor = createEmperor(giant, high, art, still);
  const court = createCourt(courtiers, high, P, shop.glow);
  hall.group.add(emperor.root);
  await pause();
  const furnish = createFurnish(shop, hall.kin);
  workshop.close();
  scene.add(court.group, gate.group, gate.doors, hall.group);
  const lights = createLights(scene, high);

  // ── Frame update ─────────────────────────────────────────────────────────
  const within = (u: number, a: number, b: number) => u > a && u < b;
  const chest = new THREE.Vector3();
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
    return [x.type, x.side, x.alphaTest > 0, !!x.emissiveMap, x.transparent, x.blending, x.customProgramCacheKey().length, (x as unknown as THREE.ShaderMaterial).fragmentShader?.length].join();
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

  /** What things reflect is the place itself, photographed once from its middle. */
  const portrait = (of: THREE.Object3D, u: number, t: number, at: [number, number, number]) => {
    const pm = new THREE.PMREMGenerator(renderer);
    GlossyFloor.rendering = true;
    const others = [gate.group, gate.doors, hall.group, court.group, ...Object.values(rooms).map((r) => r.group)].filter((o) => o !== of);
    const were = others.map((o) => o.visible);
    others.forEach((o) => (o.visible = false));
    lights(t, u, viewAt(u).z, AFTER);
    scene.environmentIntensity = 0.3;
    const { texture } = pm.fromScene(scene, 0, 0.1, 80, { position: new THREE.Vector3(...at) });
    GlossyFloor.rendering = false;
    others.forEach((o, i) => (o.visible = were[i]!));
    pm.dispose();
    return texture;
  };
  const photograph = (t: number) => {
    hallEnv = portrait(hall.group, BLOCKS.hall[0], t, [0, P + 4, -26]);
  };

  // ── The side rooms, brought in once the palace is open ───────────────────
  const rooms: Partial<Record<SideRoom, Furnished>> = {};
  const coming: Partial<Record<SideRoom, Promise<void>>> = {};
  let gone = false;
  let busy = false;
  /** From where each room is photographed, and the visit where its lamps are lit. */
  const SIDE = {
    gallery: { build: buildGallery, u: BLOCKS.project2[0], at: [-14.8, P + 2.2, -15.5] },
    study: { build: buildStudy, u: BLOCKS.path[0], at: [14.6, P + 2.2, -26.4] }
  } satisfies Record<SideRoom, { build: unknown; u: number; at: [number, number, number] }>;
  /** Its pictures go up to the graphics card one by one, its shaders compile aside. */
  const install = async (group: THREE.Object3D) => {
    busy = true;
    const pictures = new Set<THREE.Texture>();
    group.traverse((o) => {
      const x = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (x) for (const v of Object.values(x)) if (v instanceof THREE.Texture) pictures.add(v);
    });
    for (const x of pictures) {
      if (gone) return;
      renderer.initTexture(x);
      await nextFrame();
    }
    await compile(renderer, group, camera, { among: scene });
    if (gone) return;
    group.visible = false;
    scene.add(group);
  };
  const bring = async (name: SideRoom) => {
    const { build, u, at } = SIDE[name];
    const room = await build(shop, furnish);
    await install(room.group);
    if (gone) return;
    rooms[name] = room;
    room.group.visible = true;
    const env = portrait(room.group, u, 0, at);
    for (const x of room.shiny) {
      x.envMap = env;
      x.envMapIntensity *= 0.9;
    }
    busy = false;
  };
  /** The room one is in, or about to be in, at `u`. */
  const roomAt = (u: number): SideRoom | null =>
    within(u, BLOCKS.hall[1], FROM.crossing + 0.6) ? 'gallery' : within(u, FROM.crossing + 0.6, FROM.throne + 0.5) ? 'study' : null;
  const fetchRoom = (name: SideRoom) => (coming[name] ??= bring(name));
  /** Whether everything one would see at `u` is there. If not, it is sent for at once. */
  const ready = (u: number) => {
    const name = roomAt(u);
    if (!name || rooms[name]) return true;
    fetchRoom(name).catch(() => undefined); // `complete` meets the same failure, and tells
    return false;
  };
  /** Brings in the rooms one after the other, the one at `u` first. */
  const complete = async (u: number, only = false) => {
    const first = roomAt(u);
    try {
      if (first) await fetchRoom(first);
      // Whoever has left the palace meanwhile no longer needs the others, nor to hear that one is missing
      for (const name of only ? [] : (['gallery', 'study'] as const)) if (!gone) await fetchRoom(name);
    } catch (e) {
      if (!gone) throw e;
    }
  };

  /**
   * @param now.night what happens in the great hall
   * @param now.here  0..1: the visitor's double is still there
   * @param now.close 0..1: one stands at the emperor's feet
   */
  const update = (clock: number, u: number, camera: THREE.PerspectiveCamera, gaze: { x: number; y: number }, now: { night: Night; here: number; close: number }) => {
    // For whoever wants no movement, the wind, the flames and the petals hold their breath
    const t = still ? 40 : clock;
    fx.time.value = t;
    const { night } = now;
    const eye = camera.position;
    const { z } = viewAt(u);
    const open = opening(u);
    if (open !== lastOpen) {
      renderer.shadowMap.needsUpdate = true;
      lastOpen = open;
    }
    const outside = z > -0.6;
    if (warm) hall.floor.live = true;
    else {
      // Once through the gate, one no longer sees it
      gate.group.visible = eye.z > -0.6;
      gate.doors.visible = eye.z > -3;
      // The hall has no roof: it is only there for whoever can see into it
      const seen = open > 0;
      gate.beyond.visible = !seen;
      // From deep inside a side room, its doors are out of sight, and the hall with them
      const inGallery = within(u, FROM.gallery + 0.98, FROM.gallery + 4.9);
      hall.group.visible = seen && !inGallery && !within(u, FROM.study + 0.75, FROM.study + 1.66);
      // At the desk one only sees a slit of the hall, through its door: neither its floor nor its dragons
      const atDesk = within(u, FROM.study + 1.66, FROM.study + 3.45);
      hall.floor.live = hall.group.visible && eye.z < 14 && !atDesk;
      hall.clinging.visible = !atDesk;
      if (rooms.study?.floor) rooms.study.floor.aside = atDesk ? [hall.group] : [];
      if (rooms.gallery) rooms.gallery.group.visible = within(u, FROM.hall + 0.5, FROM.crossing + 0.9);
      if (rooms.study) rooms.study.group.visible = within(u, FROM.hall + 0.5, FROM.throne + 0.9) && !inGallery;
    }
    hall.narrow(outside && !warm);
    gate.court.live = warm || eye.z > 6;
    for (const r of Object.values(rooms)) if (r.group.visible) r.update(camera, u);
    hall.update(night, t, eye, now.here, warm);
    emperor.update(t, now.close, gaze, night.at > 15.3 && night.at < 19.3);
    court.group.visible = warm || gate.group.visible;
    if (court.group.visible) court.update(t, still, eye);
    if (lights(t, u, z, night)) renderer.shadowMap.needsUpdate = true;
    // Swap reflections while they are turned down, on the doorstep
    const inside = z < -1.6 && hallEnv;
    scene.environment = inside ? hallEnv : nightEnv;
    scene.environmentIntensity = (inside ? 0.6 : 0.32) * Math.min(1, Math.abs(z + 1.6) / 0.6);
    torn.value = night.split;
    if (night.split) axis.value = 0.5 + chest.set(DOUBLE.x, P + 1.3, DOUBLE.z - night.walked).project(camera).x / 2;
    veil.value = 1 - 0.88 * THREE.MathUtils.smoothstep(-z, -1.6, 3.2);
    gate.update(t, open, 1 - THREE.MathUtils.smoothstep(-z, -3.4, -0.4), camera);
  };

  const dispose = () => {
    gone = true;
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

  return {
    update,
    rehearse,
    dispose,
    ready,
    complete,
    /** Furnishing a room: a slow frame then says nothing about the device. */
    busy: () => busy
  };
}

export type World = Awaited<ReturnType<typeof buildWorld>>;
