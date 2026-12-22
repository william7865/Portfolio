import * as THREE from 'three';
import { viewAt, type View } from '@/lib/palais/path';

/** From the walk (lib/palais/path.ts) to the camera: arrival, last steps, pointer, screen shape. */

type Pose = { pos: [number, number, number]; look: [number, number, number] };

/** Where the arrival starts: high in the mist, above the courtyard. */
const ARRIVAL: Pose = { pos: [0, 24, 66], look: [0, 12, -10] };
/** Once the emperor is seated, the visitor is allowed closer. */
const AUDIENCE: Pose = { pos: [0.35, 3.95, -38.2], look: [0, 3.92, -44] };

/** How far the subject steps aside to leave room for the words: share of the width, or of the height when upright. */
const ASIDE = { wide: 0.17, upright: 0.21 };

const view = {} as View;
const pos = new THREE.Vector3();
const look = new THREE.Vector3();
const other = new THREE.Vector3();
const right = new THREE.Vector3();

/**
 * @param arrival 0 → 1, the descent from the sky on first load
 * @param audience 0 → 1, the last steps toward the seated emperor
 * @param gaze    eased pointer position, -1..1 on both axes
 */
export function placeCamera(
  camera: THREE.PerspectiveCamera,
  u: number,
  arrival: number,
  gaze: { x: number; y: number },
  t: number,
  audience = 0
) {
  const upright = camera.aspect < 1;
  viewAt(u, view);
  const back = upright ? view.back : 0;
  pos.set(view.x + Math.sin(view.yaw) * back, view.y, view.z + Math.cos(view.yaw) * back);
  // A point on the line of sight: across the courtyard on arrival, the throne at the end
  const away = arrival < 1 ? 36 : 9.1;
  const level = Math.cos(view.pitch);
  look.set(-Math.sin(view.yaw) * level, Math.sin(view.pitch), -Math.cos(view.yaw) * level).multiplyScalar(away).add(pos);
  if (arrival < 1) {
    const e = 1 - Math.pow(1 - arrival, 3);
    pos.lerpVectors(other.set(...ARRIVAL.pos), pos, e);
    look.lerpVectors(other.set(...ARRIVAL.look), look, e);
  }
  if (audience > 0) {
    pos.lerp(other.set(...AUDIENCE.pos), audience);
    look.lerp(other.set(...AUDIENCE.look), audience);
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

  camera.fov = upright ? 62 : camera.aspect > 2 ? 38 : 43;
  const { aspect } = camera;
  camera.setViewOffset(
    aspect,
    1,
    upright ? 0 : -view.aside * ASIDE.wide * aspect,
    upright ? view.aside * ASIDE.upright : 0,
    aspect,
    1
  );
}
