import * as THREE from 'three';
import { NIGHT } from '@/lib/palais/night';
import { FILES } from '@/lib/palais/files';
import type { SideRoom } from '@/lib/palais/rooms';
import { download, type Meta, type Pack } from '@/lib/palais/unpack';
import { breathe } from '../compile';
import { instances, mat4, solo, std } from '../build';
import * as fx from '../effects';
import type { GlossyFloor } from '../GlossyFloor';
import type { Workshop } from '../materials';
import { matterProps, sculpt } from '../relief';
import { hazy } from './air';
import { TERRACE as P } from '@/lib/palais/rooms';

/**
 * The side rooms come furnished out of Blender (tools/palais/rooms): their
 * geometry by matter, and the light that falls on it, computed there once and
 * kept in a picture. Here they are given their matters. They come down after
 * the palace has opened, so that nobody waits for a room they are not in yet.
 */

const HOME = `${FILES}rooms/`;

/** The pack read by a worker, or right here where workers are not allowed. */
function read(url: string) {
  return new Promise<Pack>((ok, no) => {
    const here = () => download(url).then(ok, no);
    let worker: Worker;
    try {
      worker = new Worker(new URL('./unpack.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      return here();
    }
    worker.onmessage = ({ data }: MessageEvent<{ pack?: Pack; error?: string }>) => {
      worker.terminate();
      if (data.pack) ok(data.pack);
      else no(new Error(data.error));
    };
    worker.onerror = () => {
      worker.terminate();
      here();
    };
    worker.postMessage({ url: new URL(url, location.href).href });
  });
}

async function open(name: SideRoom) {
  const { meta, parts } = await read(`${HOME}${name}.bin`);
  const part = (k: string) => {
    const { position, normal, uv, light, index } = parts[k]!;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('uv1', new THREE.BufferAttribute(light, 2, true));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    return g;
  };
  return { meta, part };
}

/** Decoded aside, so that a large picture does not hold up a frame. */
async function picture(url: string, color = false) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const t = new THREE.Texture(await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
  t.flipY = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** A small square of colour for each plain matter: one shader and one call for all of them. */
function swatches(plain: Meta['plain']) {
  const N = 8;
  const make = (of: (c: Meta['plain'][number]) => number[]) => {
    const px = new Uint8Array(N * N * 4).fill(255);
    plain.forEach((c, i) => px.set(of(c), ((N - 1 - Math.floor(i / N)) * N + (i % N)) * 4));
    const t = new THREE.DataTexture(px, N, N);
    t.needsUpdate = true;
    return t;
  };
  const map = make((c) => c.slice(0, 3));
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, orm: make((c) => [255, c[3] * 255, c[4] * 255]) };
}

/** What can only be drawn while the workshop is open: clouds of gold thread on midnight silk, and clouds in gold leaf. */
function sideMatters({ art }: Workshop) {
  const clouds = (low: [number, number, number], high: [number, number, number]) => sculpt(art.clouds, { depth: 0.8, soft: 2.5, low, high, rough: [0.72, 0.4], metal: 0 });
  return { brocade: clouds([13, 22, 52], [128, 96, 54]), gilt: clouds([150, 98, 38], [206, 152, 74]) };
}

/**
 * The cloths of the great hall again: the lamps at their feet only find the
 * lips of their folds, and a braid of silver thread runs along their edges.
 * Their picture coordinates are metres: to the nearest edge, and to the hem.
 */
const CLOTH = {
  name: 'cloth',
  head: /* glsl */ `
    ${fx.NOISE}
    vec3 woven(vec3 c, vec3 n, vec2 own, vec3 at){
      float along = abs(n.x) > abs(n.z) ? n.z : n.x, run = at.x + at.z;
      float lip = smoothstep(-0.6, 0.35, along);
      float foot = exp(-own.y * 0.8);
      c *= mix(0.14 + 0.95 * lip * lip, 0.30 + 0.85 * lip, foot);
      // Golden at the lamps, cream above them; further up silk takes the colour of the night
      c *= mix(vec3(0.13, 0.17, 0.36), vec3(1.55, 1.12, 0.68), exp(-own.y * 0.95));
      c *= 0.88 + 0.24 * noise(vec2(run * 9.0, own.y * 0.8));
      float rim = min(own.x, own.y);
      if (rim < 0.15) {
        float t = rim / 0.15, k = (own.x < own.y ? own.y : run) * 23.0;
        float braid = max((1.0 - smoothstep(0.05, 0.17, abs(t - 0.5 - 0.3 * sin(k)))), (1.0 - smoothstep(0.05, 0.17, abs(t - 0.5 + 0.3 * sin(k)))));
        braid = max(braid, (1.0 - smoothstep(0.04, 0.12, abs(abs(t - 0.5) - 0.44))));
        c *= mix(0.22, 1.25 + 0.5 * noise(vec2(k * 2.0, t * 9.0)), braid);
      }
      return c;
    }`,
  body: 'gl_FragColor.rgb = woven(gl_FragColor.rgb, inverseTransformDirection(normal, viewMatrix), vMapUv, vHall);'
};

export type Furnished = {
  group: THREE.Group;
  /** The matters of the room, for them to reflect the room itself. */
  shiny: THREE.MeshStandardMaterial[];
  update: (camera: THREE.Camera, u: number) => void;
  floor?: GlossyFloor;
};

/** What a room needs to add its own pieces. */
type Room = Omit<Furnished, 'update'> & {
  update: (camera: THREE.Camera) => void;
  own: (name: string, color?: boolean) => Promise<THREE.Texture>;
  lit: (p: THREE.MeshStandardMaterialParameters, air?: Parameters<typeof hazy>[1] | null) => THREE.MeshStandardMaterial;
  part: (name: string) => THREE.BufferGeometry;
};

type Looks = Record<string, THREE.MeshStandardMaterialParameters>;
/** What the great hall lends to the rooms beside it. */
export type Kin = { trunk: THREE.BufferGeometry; crown: THREE.BufferGeometry } & Record<'cast' | 'worn' | 'carpet' | 'braided', THREE.Material>;
export type Furnish = ReturnType<typeof createFurnish>;

/** To be called while the workshop is open; what it returns can wait for a quiet moment. */
export function createFurnish(shop: Workshop, kin: Kin) {
  const { high, m } = shop;
  const drawn = sideMatters(shop);
  /** props-map, or props-low-map on a phone. */
  const own = (name: string, color = false) => picture(`${HOME}${high ? name : name.replace(/(-\w+)$/, '-low$1')}.webp`, color);
  const worn = (x: THREE.MeshStandardMaterial) => ({ map: x.map, normalMap: x.normalMap, roughnessMap: x.roughnessMap, metalnessMap: x.metalnessMap, metalness: 1 });

  const share = async () => {
    const [night, propsC, propsN, propsO, woodC, woodN, woodO] = await Promise.all([
      own('night-map', true),
      own('props-map', true),
      own('props-n'),
      own('props-orm'),
      own('wood-map', true),
      own('wood-n'),
      own('wood-orm')
    ]);
    const props = { color: '#5a6480', map: propsC, normalMap: propsN, roughnessMap: propsO, metalnessMap: propsO, metalness: 1 };
    return {
      night: new THREE.MeshBasicMaterial({ map: night, color: new THREE.Color(0.40, 0.56, 0.86) }),
      looks: {
        props,
        wood: { map: woodC, normalMap: woodN, roughnessMap: woodO, roughness: 0.55, color: '#4a5168' }
      } satisfies Looks
    };
  };
  // What both rooms share comes down once
  let common: ReturnType<typeof share> | undefined;

  /** Brings one room down and dresses it, a little at a time. */
  return async function furnish(name: SideRoom, looks: Looks): Promise<Room> {
    const [pack, shared, light] = await Promise.all([open(name), (common ??= share()), own(`${name}-light`, true)]);
    light.channel = 1;
    light.wrapS = light.wrapT = THREE.ClampToEdgeWrapping;
    light.anisotropy = 1;
    const shiny: THREE.MeshStandardMaterial[] = [];
    const lit: Room['lit'] = (p, air) => {
      const material = std({ roughness: 1, ...p, lightMap: light, lightMapIntensity: Math.PI * (pack.meta.light ?? 1) });
      shiny.push(material);
      return air === null ? material : hazy(material, air);
    };
    const { map, orm } = swatches(pack.meta.plain);
    // Petals are single sheets: from behind they would be missing, and their gold hearts would float
    const plain = { map, roughnessMap: orm, metalnessMap: orm, metalness: 1, side: THREE.DoubleSide };
    const known: Looks = {
      ...shared.looks,
      plain,
      // Bars too thin to shine: a gleam on them reads as a neon tube
      screen: { ...shared.looks.wood, color: '#30364a', roughness: 0.85, envMapIntensity: 0.25 },
      cloth: { color: '#d8c4a6', envMapIntensity: 0 },
      brocade: matterProps(drawn.brocade),
      gilt: matterProps(drawn.gilt),
      chased: worn(m.goldChased),
      brush: plain,
      roller: shared.looks.wood,
      ...looks
    };
    const group = new THREE.Group();
    group.position.y = P;
    const { part } = pack;
    for (const k of Object.keys(pack.meta.matters)) {
      // The night shines by itself, behind the windows of both rooms
      const material = k === 'night' || k === 'garden' ? shared.night : k === 'runner' ? kin.carpet : k === 'braid' ? kin.braided : known[k] && lit(known[k], k === 'cloth' ? CLOTH : undefined);
      if (!material) continue;
      const mesh = solo(part(k), material);
      mesh.name = k;
      group.add(mesh);
      await breathe();
    }

    const { posts = [], flames = [], smoke = [] } = pack.meta;
    if (posts.length) {
      // The columns of the great hall, smaller
      const top = NIGHT.height - 1.4;
      const stood = (y: number) => posts.map(([x, z, k], i) => mat4(x, y * k, z, i * 1.7, k));
      group.add(instances(kin.trunk, kin.cast, stood(0), { cast: false }), instances(kin.crown, kin.worn, stood(top), { cast: false }));
    }
    const turning: THREE.Object3D[] = [];
    for (const [x, y, z] of flames) {
      const f = fx.flame();
      f.scale.setScalar(0.08);
      f.position.set(x, y + 0.01, z);
      turning.push(f);
    }
    for (const [x, y, z, k] of smoke) {
      const s = fx.smoke();
      s.scale.setScalar(k);
      s.position.set(x, y + 0.75 * k, z);
      turning.push(s);
    }
    if (turning.length) group.add(...turning);
    return {
      group, shiny, own, lit, part,
      /** Flames and smoke always face the visitor. */
      update: (camera) => turning.forEach((o) => (o.rotation.y = Math.atan2(camera.position.x - o.position.x, camera.position.z - o.position.z)))
    };
  };
}
