import * as THREE from 'three';

/** SPIKE — the walk: scroll progress (0..1) → where the visitor stands and looks. */

type Key = { p: number; pos: [number, number, number]; look: [number, number, number] };

const KEYS: Key[] = [
  { p: 0.0, pos: [0, 2.2, 36], look: [0, 5.0, 0] },
  { p: 0.16, pos: [0, 2.0, 20], look: [0, 5.4, 0] },
  { p: 0.32, pos: [0, 2.6, 10.4], look: [0, 4.7, -2] },
  { p: 0.42, pos: [0, 3.0, 4.6], look: [0, 4.5, -14] },
  { p: 0.52, pos: [0, 3.1, -2.6], look: [0, 4.8, -26] },
  { p: 0.64, pos: [-1.2, 3.5, -11], look: [0.5, 5.2, -36] },
  { p: 0.8, pos: [1.1, 3.4, -23], look: [-0.2, 5.4, -44] },
  { p: 1.0, pos: [0, 3.6, -34.9], look: [0, 5.05, -44] }
];

/** Where the arrival starts: high in the mist, above the courtyard. */
const ARRIVAL: Key = { p: -1, pos: [0, 24, 66], look: [0, 12, -10] };

/** Once the emperor is seated, the visitor is allowed closer. */
const AUDIENCE: Key = { p: 2, pos: [0.35, 3.95, -38.2], look: [0, 3.92, -44] };
/** On an upright screen the words sit at the bottom: he is framed above them. */
const AUDIENCE_UPRIGHT = 0.75;

const n = KEYS.length;
const slope = (k: 'pos' | 'look', i: number, c: number) => {
  if (i === 0 || i === n - 1) return 0; // start and stop gently
  const a = KEYS[i - 1]!;
  const b = KEYS[i + 1]!;
  return (b[k][c]! - a[k][c]!) / (b.p - a.p);
};

function sample(k: 'pos' | 'look', p: number, out: THREE.Vector3) {
  let i = 0;
  while (i < n - 2 && p > KEYS[i + 1]!.p) i++;
  const a = KEYS[i]!;
  const b = KEYS[i + 1]!;
  const h = b.p - a.p;
  const t = THREE.MathUtils.clamp((p - a.p) / h, 0, 1);
  const t2 = t * t;
  const t3 = t2 * t;
  for (let c = 0; c < 3; c++)
    out.setComponent(
      c,
      (2 * t3 - 3 * t2 + 1) * a[k][c]! +
        (t3 - 2 * t2 + t) * h * slope(k, i, c) +
        (-2 * t3 + 3 * t2) * b[k][c]! +
        (t3 - t2) * h * slope(k, i + 1, c)
    );
  return out;
}

const pos = new THREE.Vector3();
const look = new THREE.Vector3();
const from = new THREE.Vector3();
const right = new THREE.Vector3();

/**
 * @param arrival 0 → 1, the descent from the sky on first load
 * @param audience 0 → 1, the last steps toward the seated emperor
 * @param gaze    eased pointer position, -1..1 on both axes
 */
export function placeCamera(
  camera: THREE.PerspectiveCamera,
  p: number,
  arrival: number,
  gaze: { x: number; y: number },
  t: number,
  audience = 0
) {
  const upright = camera.aspect < 1;
  sample('pos', p, pos);
  sample('look', p, look);
  if (arrival < 1) {
    const e = 1 - Math.pow(1 - arrival, 3);
    pos.lerpVectors(from.set(...ARRIVAL.pos), pos, e);
    look.lerpVectors(from.set(...ARRIVAL.look), look, e);
  }
  if (audience > 0) {
    pos.lerp(from.set(...AUDIENCE.pos), audience);
    from.set(...AUDIENCE.look);
    if (upright) from.y -= AUDIENCE_UPRIGHT;
    look.lerp(from, audience);
  }
  // A walker is never perfectly still
  pos.y += Math.sin(t * 0.55) * 0.025;
  pos.x += Math.sin(t * 0.37) * 0.03;

  camera.position.copy(pos);
  camera.lookAt(look);
  // The pointer turns the head, and leans the body slightly for parallax
  right.setFromMatrixColumn(camera.matrixWorld, 0);
  camera.position.addScaledVector(right, gaze.x * 0.42);
  camera.position.y += gaze.y * 0.12;
  camera.rotateY(-gaze.x * 0.11);
  camera.rotateX(gaze.y * 0.06);

  const fov = upright ? 62 : camera.aspect > 2 ? 38 : 43;
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}
