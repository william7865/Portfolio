import * as THREE from 'three';
import type { SideRoom } from '@/lib/palais/rooms';
import { download, type Meta, type Pack, type PackName } from '@/lib/palais/unpack';
import { breathe } from '../compile';
import { instances, mat4, solo, std } from '../build';
import * as fx from '../effects';
import type { Workshop } from '../materials';
import { matterProps, sculpt } from '../relief';
import * as tex from '../textures';
import { TERRACE as P } from '@/lib/palais/rooms';

/**
 * The side rooms come furnished out of Blender (tools/palais/rooms): their
 * geometry by matter, and the light that falls on it, computed there once and
 * kept in a picture. Here they are given their matters. They come down after
 * the palace has opened, so that nobody waits for a room they are not in yet.
 */

const HOME = '/palais/rooms/';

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

async function open(name: PackName) {
  const { meta, parts } = await read(`${HOME}${name}.bin`);
  const part = (k: string, lit: boolean) => {
    const { position, normal, uv, light, index } = parts[k]!;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (lit) g.setAttribute('uv1', new THREE.BufferAttribute(light, 2, true));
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

/** What can only be drawn while the workshop is open: silks, wall paper, carpet, ceiling. */
function sideMatters({ art, m }: Workshop) {
  const silk = (low: [number, number, number], high: [number, number, number], depth: number) =>
    sculpt(art.clouds, { depth, soft: 2.5, low, high, rough: [0.72, 0.4], metal: 0 });
  return {
    silk: silk([22, 62, 60], [34, 82, 76], 0.45),
    brocade: silk([116, 78, 34], [206, 160, 84], 0.8),
    plaster: silk([158, 112, 60], [178, 130, 74], 0.25),
    runner: m.runner,
    coffer: tex.coffer(art, [1, 1])
  };
}

export type Furnished = {
  group: THREE.Group;
  /** The matters of the room, for them to reflect the room itself. */
  shiny: THREE.MeshStandardMaterial[];
  update: (camera: THREE.Camera, u: number) => void;
};

/** What a room needs to add its own pieces. */
type Room = Omit<Furnished, 'update'> & {
  update: (camera: THREE.Camera) => void;
  own: (name: string, color?: boolean) => Promise<THREE.Texture>;
  lit: (p: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial;
  part: (name: string) => THREE.BufferGeometry;
};

type Looks = Record<string, THREE.MeshStandardMaterialParameters>;
export type Furnish = ReturnType<typeof createFurnish>;

/** To be called while the workshop is open; what it returns can wait for a quiet moment. */
export function createFurnish(shop: Workshop) {
  const { high, m } = shop;
  const drawn = sideMatters(shop);
  /** props-map, or props-low-map on a phone. */
  const own = (name: string, color = false) => picture(`${HOME}${high ? name : name.replace(/(-\w+)$/, '-low$1')}.webp`, color);
  const worn = (x: THREE.MeshStandardMaterial) => ({ map: x.map, normalMap: x.normalMap, roughnessMap: x.roughnessMap, metalnessMap: x.metalnessMap, metalness: 1 });

  const share = async () => {
    const board = (name: string, color = false) =>
      picture(`/palais/dark_wooden_planks_${name}.jpg`, color).then((t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        return t;
      });
    const [lantern, night, propsC, propsN, propsO, woodC, woodN, woodO, boardC, boardN, boardA] = await Promise.all([
      open('lantern'),
      own('night-map', true),
      own('props-map', true),
      own('props-n'),
      own('props-orm'),
      own('wood-map', true),
      own('wood-n'),
      own('wood-orm'),
      board('diffuse', true),
      board('nor_gl'),
      board('arm')
    ]);
    const { map, orm } = swatches(lantern.meta.plain);
    const props = { map: propsC, normalMap: propsN, roughnessMap: propsO, metalnessMap: propsO, metalness: 1 };
    const [frame, silk] = (['props', 'glow'] as const).map((k) => lantern.part(k, false));
    return {
      night: new THREE.MeshBasicMaterial({ map: night, color: new THREE.Color(1.25, 1.25, 1.35) }),
      lantern: { frame: frame!, silk: silk!, wood: std({ ...props, roughness: 1 }), light: new THREE.MeshBasicMaterial({ map: propsC, color: new THREE.Color(4.6, 2.0, 0.55) }) },
      looks: {
        props,
        wood: { map: woodC, normalMap: woodN, roughnessMap: woodO, roughness: 0.62, color: '#a08078' },
        planks: { map: boardC, normalMap: boardN, roughnessMap: boardA, roughness: 0.62, color: '#8a6a58' },
        plain: { map, roughnessMap: orm, metalnessMap: orm, metalness: 1 }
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
    const lit = (p: THREE.MeshStandardMaterialParameters) => {
      const material = std({ roughness: 1, ...p, lightMap: light, lightMapIntensity: Math.PI * (pack.meta.light ?? 1) });
      shiny.push(material);
      return material;
    };
    const known: Looks = {
      ...shared.looks,
      silk: matterProps(drawn.silk),
      brocade: matterProps(drawn.brocade),
      runner: matterProps(drawn.runner),
      coffer: matterProps(drawn.coffer),
      chased: worn(m.goldChased),
      painted: { ...worn(m.painted), color: '#a89c94' },
      plaster: matterProps(drawn.plaster),
      carpet: { ...worn(m.rug), metalness: m.rug.metalness },
      brush: shared.looks.plain,
      roller: shared.looks.wood,
      ...looks
    };
    const group = new THREE.Group();
    group.position.y = P;
    const part = (k: string) => pack.part(k, true);
    for (const k of Object.keys(pack.meta.matters)) {
      // The night shines by itself, behind the windows of both rooms
      const material = k === 'night' || k === 'garden' ? shared.night : known[k] && lit(known[k]);
      if (!material) continue;
      const mesh = solo(part(k), material);
      mesh.name = k;
      group.add(mesh);
      await breathe();
    }

    const { lanterns = [], flames = [], smoke = [] } = pack.meta;
    const { frame, silk, wood, light: glowing } = shared.lantern;
    const hung = lanterns.map(([x, y, z, ry, k]) => mat4(x, y, z, (ry * Math.PI) / 180, k));
    if (hung.length) group.add(instances(frame, wood, hung, { cast: false }), instances(silk, glowing, hung, { cast: false }));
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
