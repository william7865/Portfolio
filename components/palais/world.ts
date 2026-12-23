import * as THREE from 'three';
import { TERRACE as P, type SideRoom } from '@/lib/palais/rooms';
import { FILM_FROM } from '@/lib/palais/film';
import { DAY, NIGHT_FROM, REST, type Night } from '@/lib/palais/night';
import { BLOCKS, depth, EMPEROR_FROM, FROM, opening } from '@/lib/palais/stations';
import { loadActor } from './actor';
import { breathe, compile, nextFrame } from './compile';
import { createCourt, loadCourt } from './court';
import { dragonArt, loadDragon } from './dragon';
import * as fx from './effects';
import { GlossyFloor } from './GlossyFloor';
import { blowOut } from './lanterns';
import { veil } from './lens';
import { createLights } from './lights';
import { createMaterials, type Workshop } from './materials';
import { openWorkshop } from './relief';
import { createFurnish, type Furnished } from './rooms/furnish';
import { buildGallery } from './rooms/gallery';
import { buildGate } from './rooms/gate';
import { buildHall } from './rooms/hall';
import { buildNight, type NightHall } from './rooms/night';
import { buildStudy } from './rooms/study';
import { loadSculpted } from './sculpted';
import * as tex from './textures';

/**
 * The palace at night, from its courtyard to the throne, as one continuous
 * place. Metres; the visitor walks toward -z, the gate stands at z = 0.
 */

export type Tier = 'high' | 'low';

/** As on a set: how much light is let in, shot after shot. */
const EXPOSURE = [1.12, 0.96, 1.2, 0.94, 0.84, 1, 1, 1.05, 1.1, 1];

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
  const base = '/palais/';

  const [stoneC, stoneN, stoneA, woodC, woodN, woodA, lacN, plaqueMap, drawDisc, workshop, kit, art, actor, seat, courtiers] = await Promise.all([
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
    loadSculpted(base, 'throne', !high),
    loadCourt(base, high)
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
  const court = createCourt(courtiers, high, P, shop.glow);
  await pause();
  const furnish = createFurnish(shop);
  workshop.close();
  scene.add(court.group, gate.group, gate.doors, hall.group);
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
  const portrait = (of: THREE.Object3D, u: number, t: number, at: [number, number, number], night: Night = DAY) => {
    const pm = new THREE.PMREMGenerator(renderer);
    GlossyFloor.rendering = true;
    const others = [gate.group, gate.doors, hall.group, ...Object.values(rooms).map((r) => r.group), ...(dusk ? [dusk.group] : [])].filter((o) => o !== of);
    const were = others.map((o) => o.visible);
    others.forEach((o) => (o.visible = false));
    lights(t, u, undefined, undefined, undefined, -1, night);
    scene.environmentIntensity = 0.3;
    const { texture } = pm.fromScene(scene, 0, 0.1, 80, { position: new THREE.Vector3(...at) });
    GlossyFloor.rendering = false;
    others.forEach((o, i) => (o.visible = were[i]!));
    pm.dispose();
    return texture;
  };
  const photograph = (t: number) => {
    hallEnv = portrait(hall.group, BLOCKS.contact[0] - 0.25, t, [0, P + 3.2, -35]);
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
      x.envMapIntensity = 0.9;
    }
    busy = false;
  };
  // ── The hall under the sky, where the film ends ──────────────────────────
  let dusk: NightHall | null = null;
  let duskEnv: THREE.Texture | null = null;
  const fall = async () => {
    const made = await buildNight(shop, new THREE.Vector3(0, hall.throne.top, -44));
    await install(made.group);
    if (gone) return;
    dusk = made;
    made.group.visible = true;
    made.update(REST, 0);
    duskEnv = portrait(made.group, BLOCKS.contact[0], 0, [0, P + 5.5, -41], REST);
    made.group.visible = false;
    busy = false;
  };
  let falling: Promise<void> | undefined;
  const fetchNight = () => (falling ??= fall());

  /** The room one is in, or about to be in, at `u`. */
  const roomAt = (u: number): SideRoom | null =>
    within(u, FROM.hall + 0.95, FROM.crossing + 0.6) ? 'gallery' : within(u, FROM.crossing + 0.6, FROM.throne + 0.5) ? 'study' : null;
  const fetchRoom = (name: SideRoom) => (coming[name] ??= bring(name));
  /** Whether everything one would see at `u` is there. If not, it is sent for at once. */
  const ready = (u: number) => {
    if (u > NIGHT_FROM && !dusk) {
      fetchNight().catch(() => undefined);
      return false;
    }
    const name = roomAt(u);
    if (!name || rooms[name]) return true;
    fetchRoom(name).catch(() => undefined); // `complete` meets the same failure, and tells
    return false;
  };
  /** Brings in the rooms one after the other, the one at `u` first. */
  const complete = async (u: number, only = false) => {
    const first = roomAt(u);
    if (first) await fetchRoom(first);
    if (u > NIGHT_FROM) await fetchNight();
    if (only) return;
    await fetchRoom('gallery');
    await fetchRoom('study');
    await fetchNight();
  };

  const update = (
    t: number,
    u: number,
    camera: THREE.PerspectiveCamera,
    gaze: { x: number; y: number },
    /** The emperor does not walk in: he is already seated. */
    waiting: boolean,
    /** The shot of the film being played, or -1. */
    shot = -1,
    /** What the night has become. */
    night: Night = DAY
  ) => {
    const p = depth(u);
    fx.time.value = t;
    const open = opening(u);
    if (open !== lastOpen) {
      renderer.shadowMap.needsUpdate = true;
      lastOpen = open;
    }
    if (!warm) {
      // Once through the gate, one no longer sees it: nor its roofs, which would show under the high ceiling
      gate.group.visible = camera.position.z > -0.6;
      // From deep inside a side room, its doors are out of sight, and the hall with them
      const inGallery = within(u, FROM.gallery + 0.98, FROM.gallery + 4.9);
      hall.group.visible = p > 0.14 && !inGallery && !within(u, FROM.study + 0.75, FROM.study + 1.66);
      if (rooms.gallery) rooms.gallery.group.visible = within(u, FROM.hall - 0.6, FROM.crossing + 0.9);
      if (rooms.study) rooms.study.group.visible = within(u, FROM.hall - 0.6, FROM.throne + 0.9) && !inGallery;
      gate.doors.visible = !night.on;
      if (night.on) for (const g of [gate.group, hall.group, ...Object.values(rooms).map((r) => r.group)]) g.visible = false;
      if (dusk) dusk.group.visible = night.on;
    }
    hall.throne.seatIn(night.on && dusk ? dusk.seat : null);
    blowOut(night.out);
    gate.court.live = warm || camera.position.z > 6;
    hall.floor.live = warm || p > 0.2;
    for (const r of Object.values(rooms)) if (r.group.visible) r.update(camera, u);
    // Already seated, he is seen from the door of the study; otherwise he waits for the visitor to be in the hall
    const from = waiting ? EMPEROR_FROM : FILM_FROM;
    if (u > from + 0.03) here = true;
    if (u < from - 0.02) here = false;
    const cues = hall.throne.update(t, here, gaze, waiting, warm, ease(night.out, -48, -44));
    court.update(t, hall.throne.emperor.seconds, actor.meta, waiting, still, camera.position, { hall: hall.group.visible, avenue: gate.group.visible }, night);
    if (night.on) dusk?.update(night, t);
    // From behind the throne, its pearl would hide the hall: a set is made to be moved
    hall.throne.pearl.visible = shot !== 2;
    hall.throne.bare(shot === 8);
    if (lights(t, u, cues, hall.throne.at, night.on && dusk ? dusk.dragon : hall.throne.dragon, shot, night)) renderer.shadowMap.needsUpdate = true;
    const hush = cues.hush * ease(u, FROM.throne + 0.05, FROM.throne + 0.5);
    renderer.toneMappingExposure = (night.on ? 1 : 1 - 0.22 * hush) * (EXPOSURE[shot] ?? 1) * (1 - night.black);
    veil.value = night.on ? 0.12 : 1 - night.black;
    if (night.on) {
      scene.environment = duskEnv ?? hallEnv;
      scene.environmentIntensity = 0.5 * night.glow;
      return;
    }
    // Swap reflections while they are turned down
    const indoors = p > 0.4 && hallEnv;
    scene.environment = indoors ? hallEnv : nightEnv;
    // Nor do they reflect lanterns that are out
    const burning = 0.12 + 0.88 * ease(night.out, -44, 2);
    scene.environmentIntensity = (indoors ? 0.72 - 0.46 * hush : 0.32) * Math.min(1, Math.abs(p - 0.4) / 0.02) * burning;
    gate.update(t, open, 1 - ease(p, 0.26, 0.4), camera);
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
    duskEnv?.dispose();
    dusk?.floor.dispose();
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
    busy: () => busy,
    emperor: hall.throne.emperor,
    emperorAt: hall.throne.at,
    /** How long he walks, stands, and takes to sit down. */
    steps: actor.meta,
    /** He is gone: he comes back, or is found seated, at the next picture. */
    dismiss() {
      here = false;
      hall.throne.emperor.leave();
    }
  };
}

export type World = Awaited<ReturnType<typeof buildWorld>>;
