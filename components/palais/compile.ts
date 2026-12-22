import * as THREE from 'three';

/**
 * SPIKE — getting ready without freezing the page. On a first visit the browser
 * has every shader to compile; done one by one while drawing, that is twenty
 * seconds of dead page.
 */

/** Lets the page answer clicks and scrolls between two heavy steps. */
export const breathe = () => new Promise<void>((ok) => setTimeout(ok, 0));

/** Lets a picture through, for work spread out while one walks. A hidden tab draws none: it goes on all the same. */
export const nextFrame = () =>
  new Promise<void>((ok) => {
    const late = setTimeout(ok, 100);
    requestAnimationFrame(() => {
      clearTimeout(late);
      ok();
    });
  });

/** Every material found inside the effects, whatever pass holds it. */
export function materialsOf(root: object) {
  const found = new Set<THREE.Material>();
  const seen = new Set<object>([root]);
  let level: object[] = [root];
  for (let depth = 0; depth < 9 && level.length; depth++) {
    const next: object[] = [];
    for (const o of level)
      for (const v of o instanceof Map || o instanceof Set ? o.values() : Object.values(o)) {
        if (!v || typeof v !== 'object' || seen.has(v)) continue;
        seen.add(v);
        if (v.isMaterial) found.add(v);
        else if (!v.isTexture && !v.isScene && !ArrayBuffer.isView(v) && !(v instanceof THREE.WebGLRenderer)) next.push(v);
      }
    level = next;
  }
  return [...found];
}

/**
 * Hands shaders to the browser all at once, so that it compiles them side by
 * side in the background. They have to be made for where they will be drawn: a
 * picture for the effects, or (`toScreen`) the canvas itself. `among`: the scene
 * whose lamps will shine on it, when it is not there yet.
 */
export function compile(gl: THREE.WebGLRenderer, what: THREE.Object3D, camera: THREE.Camera, { toScreen = false, among = null as THREE.Scene | null } = {}) {
  const into = toScreen ? null : new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const before = gl.getRenderTarget();
  gl.setRenderTarget(into);
  const done = gl.compileAsync(what, camera, among);
  gl.setRenderTarget(before);
  return done.then(() => into?.dispose());
}

/** `flat`: the materials paint a full-screen triangle, which has no normals; three.js makes a distinct shader for that. */
export function compileMaterials(gl: THREE.WebGLRenderer, materials: THREE.Material[], { toScreen = false, flat = true } = {}) {
  const scene = new THREE.Scene();
  const quad = new THREE.PlaneGeometry(2, 2);
  if (flat) quad.deleteAttribute('normal');
  for (const m of materials) scene.add(new THREE.Mesh(quad, m));
  return compile(gl, scene, new THREE.PerspectiveCamera(), { toScreen });
}
