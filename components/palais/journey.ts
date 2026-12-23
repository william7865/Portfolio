import * as THREE from 'three';
import { AUDIENCE, type Frame } from '@/lib/palais/film';
import { viewAt, type View } from '@/lib/palais/path';

/** From the walk (lib/palais/path.ts) and the film (film.ts) to the camera: arrival, last steps, pointer, screen shape. */

type Pose = { pos: [number, number, number]; look: [number, number, number] };

/** Where the arrival starts: high over the city, the great halls one behind the other. */
const ARRIVAL: Pose = { pos: [-19, 47, 92], look: [2, 14, -30] };

/**
 * How far the subject steps aside to leave room for the words: share of the width, or of the height
 * when upright. The letter leaves the emperor less room there than the other words do.
 */
const ASIDE = { wide: 0.17, upright: 0.21, throne: 0.34 };

const view = {} as View;
const pos = new THREE.Vector3();
const look = new THREE.Vector3();
const other = new THREE.Vector3();
const right = new THREE.Vector3();

/**
 * @param arrival 0 → 1, the descent from the sky on first load
 * @param gaze    eased pointer position, -1..1 on both axes
 * @param audience 0 → 1, the last steps toward the seated emperor
 * @param film     what the film shows, and 0 → 1 how much of it one sees
 * @param lean     radians: a walker leans into the turns
 */
export function placeCamera(
  camera: THREE.PerspectiveCamera,
  u: number,
  arrival: number,
  gaze: { x: number; y: number },
  t: number,
  { audience = 0, film = null as Frame | null, held = 0, lean = 0 } = {}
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
    // As a crane comes down: it lets go gently, and settles gently
    const e = arrival * arrival * arrival * (arrival * (6 * arrival - 15) + 10);
    pos.lerpVectors(other.set(...ARRIVAL.pos), pos, e);
    look.lerpVectors(other.set(...ARRIVAL.look), look, e);
  }
  if (audience > 0) {
    pos.lerp(other.set(...AUDIENCE.pos), audience);
    look.lerp(other.set(...AUDIENCE.look), audience);
  }
  const seen = film ? held : 0;
  if (film && seen > 0) {
    pos.lerp(other.set(...film.pos), seen);
    if (upright) pos.x += film.tall * seen;
    look.lerp(other.set(...film.look), seen);
  }
  // A walker is never perfectly still
  pos.y += Math.sin(t * 0.55) * 0.025;
  pos.x += Math.sin(t * 0.37) * 0.03;

  camera.position.copy(pos);
  camera.lookAt(look);
  // The pointer turns the head, and leans the body slightly for parallax
  right.setFromMatrixColumn(camera.matrixWorld, 0);
  const free = 1 - 0.7 * seen;
  camera.position.addScaledVector(right, gaze.x * 0.42 * free);
  camera.position.y += gaze.y * 0.12 * free;
  camera.rotateY(-gaze.x * 0.11 * free);
  camera.rotateX(gaze.y * 0.06 * free);
  camera.rotateZ(THREE.MathUtils.lerp(lean, THREE.MathUtils.degToRad(film?.roll ?? 0), seen));

  // The lens: what the walk and the film ask for, opened on an upright screen
  const { lerp } = THREE.MathUtils;
  const lens = lerp(lerp(view.fov, AUDIENCE.fov, audience), film?.fov ?? view.fov, seen) / 43;
  camera.fov = upright ? 62 * Math.pow(lens, 0.7) : (camera.aspect > 2 ? 38 : 43) * lens;
  const aside = lerp(view.aside, film?.aside ?? 0, seen);
  const { aspect } = camera;
  camera.setViewOffset(
    aspect,
    1,
    upright ? 0 : -aside * ASIDE.wide * aspect,
    upright ? aside * lerp(ASIDE.upright, ASIDE.throne, Math.max(audience, seen)) : 0,
    aspect,
    1
  );
}
