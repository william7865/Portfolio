import * as THREE from 'three';
import { lathe, mat4, instances, merged } from '../build';
import { taper } from '../dragon';
import * as fx from '../effects';
import * as tex from '../textures';
import { bronze } from './bronze';

/**
 * What burns on the terraces around the giant: tall bronze censers, embers behind the net of their lids; and small oil
 * lamps on the tables. Smoke and flames are only there from his feet: the film has none.
 */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type Matter = Parameters<typeof bronze>[0];

export function buildBurners(high: boolean, matter: Matter, censers: THREE.Matrix4[], lamps: THREE.Matrix4[]) {
  const group = new THREE.Group();
  const still = { cast: false };
  const seg = high ? 44 : 22;

  // A foot, a belly, a wide lip, a domed lid, a smaller dome, a pearl on fire
  const body = lathe(
    [
      [0, 0], [0.5, 0], [0.55, 0.03], [0.55, 0.11], [0.49, 0.15], [0.37, 0.21], [0.27, 0.33], [0.22, 0.46], [0.24, 0.53], [0.32, 0.57], [0.32, 0.62], [0.25, 0.66],
      [0.31, 0.7], [0.47, 0.79], [0.61, 0.94], [0.68, 1.12], [0.69, 1.27], [0.64, 1.42], [0.55, 1.53], [0.53, 1.57],
      [0.66, 1.62], [0.7, 1.655], [0.7, 1.69], [0.66, 1.725], [0.56, 1.74], [0.56, 1.78],
      [0.555, 1.9], [0.51, 2.04], [0.42, 2.19], [0.3, 2.3], [0.25, 2.33], [0.34, 2.37], [0.36, 2.4], [0.34, 2.43], [0.2, 2.46],
      [0.19, 2.5], [0.23, 2.58], [0.22, 2.67], [0.14, 2.76], [0.07, 2.79], [0.12, 2.82], [0.12, 2.85], [0.05, 2.88], [0.1, 2.95], [0.1, 3.0], [0.05, 3.08], [0, 3.14]
    ],
    seg
  );
  const uv = body.getAttribute('uv') as THREE.BufferAttribute;
  const p = body.getAttribute('position');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, ((p.getY(i) - 0.62) * 1.55) / tex.BRONZE.tall);
  const ear = taper([V(0.6, 1.36, 0), V(0.84, 1.34, 0), V(1.0, 1.52, 0), V(0.98, 1.8, 0), V(0.86, 2.02, 0), V(0.75, 2.02, 0), V(0.73, 1.91, 0), V(0.8, 1.87, 0)], (t) => 0.066 * (1 - 0.45 * t), high ? 26 : 14, high ? 8 : 6);
  const ring = new THREE.TorusGeometry(0.13, 0.022, 6, 18);
  const g = merged(
    body,
    ear,
    ear.clone().rotateY(Math.PI),
    ...[0, Math.PI].map((a) => ring.clone().translate(0, 1.0, 0.79).rotateY(a)),
    // The mask of a beast that holds each ring, and studs around its belly
    ...[0, Math.PI].flatMap((a) => [
      new THREE.SphereGeometry(0.11, 10, 8).scale(1.15, 1, 0.55).translate(0, 1.17, 0.7).rotateY(a),
      ...[-1, 1].map((d) => taper([V(d * 0.05, 1.23, 0.72), V(d * 0.13, 1.31, 0.72), V(d * 0.11, 1.39, 0.68)], (t) => 0.026 * (1 - 0.7 * t), 6, 5).rotateY(a))
    ]),
    ...Array.from({ length: 18 }, (_, i) => new THREE.SphereGeometry(0.034, 6, 5).translate(Math.cos(i * 0.349 + 0.17) * 0.655, 1.4, Math.sin(i * 0.349 + 0.17) * 0.655))
  );
  group.add(instances(g, bronze(matter, { amber: 1.5, cold: 0.9, embers: true }), censers, still));

  // A stem, a cup, and in it a wick
  const cup = lathe([[0, 0], [0.15, 0], [0.16, 0.025], [0.06, 0.06], [0.035, 0.12], [0.05, 0.17], [0.13, 0.22], [0.18, 0.3], [0.165, 0.31], [0.1, 0.27], [0, 0.26]], 16);
  group.add(instances(cup, bronze(matter, { amber: 0.8, cold: 0.6, flat: true }), lamps, still));

  const near = new THREE.Group();
  near.add(instances(new THREE.SphereGeometry(0.04, 8, 8).scale(1, 2.1, 1).translate(0, 0.37, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 0.86, 0.24), fog: false }), lamps, still));
  const [at, turn, size] = [V(), new THREE.Quaternion(), V()];
  censers.forEach((m, i) => {
    if (!high && i % 3) return;
    m.decompose(at, turn, size);
    const s = fx.smoke([0.10, 0.17, 0.36], [0.55, 0.25, 0.08]);
    s.scale.set(2.3 * size.x, 2.2 * size.y, 1);
    s.position.set(at.x, at.y + (3.05 + 2.0) * size.y, at.z);
    near.add(s);
  });
  if (high)
    for (const m of lamps) {
      const f = fx.flame();
      f.position.setFromMatrixPosition(m).add(V(0, 0.3, 0.02));
      f.scale.setScalar(0.15);
      f.layers.set(1);
      near.add(f);
    }
  near.visible = false;
  group.add(near);
  return { group, update: (close: boolean) => void (near.visible = close) };
}

/** Where a censer or a lamp stands. */
export const stands = (x: number, y: number, z: number, turn = 0, size = 1) => mat4(x, y, z, turn, size);
