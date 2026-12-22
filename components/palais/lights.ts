import * as THREE from 'three';
import { VATS } from './rooms/gate';
import { TERRACE as P } from './rooms/hall';

/**
 * Every lamp of the palace. Their number never changes (it would recompile
 * every material): what is not needed is turned down, and moved while it is out.
 */

const ease = THREE.MathUtils.smoothstep;

export function createLights(scene: THREE.Scene, high: boolean, throneTop: number) {
  const fogOut = new THREE.Color('#150d16');
  const fogIn = new THREE.Color('#2a0f07');
  const skyOut = new THREE.Color('#53618f');
  const skyIn = new THREE.Color('#8a4a24');
  const fog = new THREE.FogExp2('#150d16', 0.0125);
  scene.fog = fog;

  const hemi = new THREE.HemisphereLight('#53618f', '#2a0f0a', 0.7);
  const moon = new THREE.DirectionalLight('#a9b8e2', 2.7);
  moon.position.set(-20, 27, 32);
  moon.target.position.set(0, 5, 0);
  moon.castShadow = true;
  moon.shadow.mapSize.setScalar(high ? 2048 : 1024);
  Object.assign(moon.shadow.camera, { left: -24, right: 24, top: 22, bottom: -18, near: 5, far: 85 });
  moon.shadow.bias = -0.0006;
  moon.shadow.normalBias = 0.05;
  const lamp = (c: string, i: number, d: number, x: number, y: number, z: number) => {
    const l = new THREE.PointLight(c, i, d, 1.8);
    l.position.set(x, y, z);
    l.userData.base = i;
    return l;
  };
  const fires = VATS.map((x) => lamp('#ff7a2a', 62, 17, x, 2.7, 10));
  const eaves = [lamp('#ff9444', 36, 14, -4.9, 5.4, 6.2), lamp('#ff9444', 36, 14, 4.9, 5.4, 6.2)];
  const nave = [-7, -17].map((z) => lamp('#ffb060', 72, 16, 0, P + 6, z));
  const throneLight = lamp('#ffbe72', 66, 16, 0, P + 6.4, -38.5);
  const spill = new THREE.SpotLight('#ffb155', 0, 34, 0.62, 0.7, 1.3);
  spill.position.set(0, P + 5, -9);
  spill.target.position.set(0, 0, 9);
  scene.add(hemi, moon, moon.target, ...fires, ...eaves, ...nave, throneLight, spill, spill.target);

  /** `p`: how deep in the palace, see `depth`. */
  return function set(t: number, p: number) {
    const inside = ease(p, 0.34, 0.46);
    const open = ease(p, 0.15, 0.4);
    const flick = (s: number) => 0.86 + 0.14 * Math.sin(t * 9.1 + s) * Math.sin(t * 5.3 + s * 2.7) + 0.06 * Math.sin(t * 23 + s);
    const out = 1 - inside;
    // The two braziers' lamps are no use indoors: past the threshold they light the far nave
    const walked = p > 0.465;
    fires.forEach((l, i) => {
      if (walked) {
        l.position.set(0, P + 6, i ? -37 : -27);
        l.color.set('#ffb060');
        l.intensity = 72 * ease(p, 0.465, 0.56);
      } else {
        l.position.set(VATS[i]!, 2.7, 10);
        l.color.set('#ff7a2a');
        l.intensity = l.userData.base * flick(i * 4) * out;
      }
    });
    // The lamps of the eaves do the same: one lights the emperor's face, the other his outline
    eaves.forEach((l, i) => {
      if (walked) {
        if (i) l.position.set(2.6, throneTop + 3.7, -45.6);
        else l.position.set(-1.7, throneTop + 1.9, -39.4);
        l.color.set(i ? '#8ea9ff' : '#ffd8ac');
        l.intensity = (i ? 20 : 44) * ease(p, 0.6, 0.85);
      } else {
        l.position.set(i ? 4.9 : -4.9, 5.4, 6.2);
        l.color.set('#ff9444');
        l.intensity = l.userData.base * out;
      }
    });
    moon.intensity = 2.7 * out;
    const lit = ease(p, 0.13, 0.34);
    for (const l of nave) l.intensity = l.userData.base * lit;
    throneLight.intensity = throneLight.userData.base * lit * (0.6 + 0.4 * ease(p, 0.6, 0.95));
    spill.intensity = 120 * open * (1 - ease(p, 0.3, 0.44));
    hemi.intensity = 0.7 - 0.35 * inside;
    hemi.color.lerpColors(skyOut, skyIn, inside);
    fog.color.lerpColors(fogOut, fogIn, inside);
    fog.density = 0.0125 - 0.0015 * inside;
  };
}
