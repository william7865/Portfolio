import * as THREE from 'three';
import type { Frame } from '@/lib/palais/film';
import { viewAt, type View } from '@/lib/palais/path';
import { PAINTING, PAINTINGS, TERRACE } from '@/lib/palais/rooms';
import { FROM } from '@/lib/palais/stations';

/** From the walk (lib/palais/path.ts) and the film (film.ts) to the camera: arrival, last steps, pointer, screen shape. */

type Pose = { pos: [number, number, number]; look: [number, number, number] };

/** Where the arrival starts: high over the city, the great halls one behind the other. */
const ARRIVAL: Pose = { pos: [-19, 47, 92], look: [2, 14, -30] };

/**
 * The way down, 0 → 1: already under way when it starts, as the picture before it was (palace.css), and settling
 * gently. Its speed at the start is 0.3 of the average, and it gathers pace at once.
 */
export const descent = (x: number) => x ** 3 * (10 - 15 * x + 6 * x * x) + 0.3 * (x - 6 * x ** 3 + 8 * x ** 4 - 3 * x ** 5) + 2 * (x * x - 3 * x ** 3 + 3 * x ** 4 - x ** 5);

/**
 * How far the subject steps aside to leave room for the words: share of the width, or of the height
 * when upright. The letter leaves the emperor less room there than the other words do.
 */
const ASIDE = { wide: 0.17, upright: 0.21, throne: 0.3 };

const view = {} as View;
const pos = new THREE.Vector3();
const look = new THREE.Vector3();
const other = new THREE.Vector3();
const right = new THREE.Vector3();

/**
 * @param arrival 0 → 1, the descent from the sky on first load
 * @param gaze    eased pointer position, -1..1 on both axes
 * @param film     what the film shows, and 0 → 1 how much of it one sees
 * @param lean     radians: a walker leans into the turns
 * @param near     how much closer the picture shown before the 3D had come: the descent goes on from there
 */
export function placeCamera(
  camera: THREE.PerspectiveCamera,
  u: number,
  arrival: number,
  gaze: { x: number; y: number },
  t: number,
  { film = null as Frame | null, held = 0, lean = 0, near = 1 } = {}
) {
  const upright = camera.aspect < 1;
  viewAt(u, view);
  const back = upright ? view.back : 0;
  pos.set(view.x + Math.sin(view.yaw) * back, view.y, view.z + Math.cos(view.yaw) * back);
  // A point on the line of sight: across the courtyard on arrival
  const away = arrival < 1 ? 36 : 20;
  const level = Math.cos(view.pitch);
  look.set(-Math.sin(view.yaw) * level, Math.sin(view.pitch), -Math.cos(view.yaw) * level).multiplyScalar(away).add(pos);
  camera.zoom = 1;
  if (arrival < 1) {
    const e = descent(arrival);
    camera.zoom = near + (1 - near) * e;
    pos.lerpVectors(other.set(...ARRIVAL.pos), pos, e);
    look.lerpVectors(other.set(...ARRIVAL.look), look, e);
  }
  const seen = film ? held : 0;
  if (film && seen > 0) {
    pos.lerp(other.set(...film.pos), seen);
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
  camera.rotateZ(lean * (1 - seen));

  // The lens: what the walk and the film ask for, opened on an upright screen
  const { lerp, smoothstep } = THREE.MathUtils;
  const lens = lerp(view.fov, film?.fov ?? view.fov, seen) / 43;
  camera.fov = upright ? 62 * Math.pow(lens, 0.7) : 43 * lens;
  const aside = view.aside * (1 - seen);
  const { aspect } = camera;
  camera.setViewOffset(
    aspect,
    1,
    upright ? 0 : -aside * ASIDE.wide * aspect,
    (upright ? aside * lerp(ASIDE.upright, ASIDE.throne, smoothstep(u, FROM.throne, FROM.throne + 1)) : 0) - (0.5 * seen * (film?.rise ?? 0)) / Math.tan((camera.fov * Math.PI) / 360),
    aspect,
    1
  );
}

const ray = new THREE.Raycaster();
const spot = new THREE.Vector2();
/** Its frame counts as the painting. */
const FRAME = 0.3;

/** Which painting is at this point of the screen, -1..1 on both axes; -1 when there is none. */
export function paintingAt(camera: THREE.Camera, x: number, y: number): number {
  ray.setFromCamera(spot.set(x, y), camera);
  const { origin, direction } = ray.ray;
  return PAINTINGS.findIndex((p) => {
    // Its wall, seen from the front
    other.set(Math.sin(p.ry), 0, Math.cos(p.ry));
    const facing = direction.dot(other);
    if (facing > -0.05) return false;
    pos.set(p.x, TERRACE + PAINTING.y, p.z).sub(origin);
    pos.addScaledVector(direction, -pos.dot(other) / facing);
    return Math.abs(pos.x * Math.cos(p.ry) - pos.z * Math.sin(p.ry)) < PAINTING.w / 2 + FRAME && Math.abs(pos.y) < PAINTING.h / 2 + FRAME;
  });
}
