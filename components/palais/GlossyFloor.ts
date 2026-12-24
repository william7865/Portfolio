import * as THREE from 'three';

type Options = {
  /** Height of the reflection image in pixels. */
  resolution: number;
  strength: number;
  /** How much the reflection follows the bumps of the floor. */
  ripple: number;
  /** Extra blur: added to the floor's own roughness. */
  blur: number;
  /** Lamps leave no glare on it: it only mirrors what one sees. */
  dull?: boolean;
  /** What lies on it (GLSL that adds to `outgoingLight`; `vFloor` is where one is). */
  mist?: { name: string; head: string; body: string; uniforms?: Record<string, THREE.IUniform> };
  /** Refresh the reflection every n frames. */
  every?: number;
};

/**
 * SPIKE — a polished floor that really mirrors the scene. The reflection is
 * rendered once per frame, only while the floor is on screen, and blurred by
 * the roughness of the material (via mipmaps), so stone looks wet and lacquered
 * wood looks waxed rather than like a mirror.
 */
export class GlossyFloor extends THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  /** Set to false to keep the last reflection and save the pass. */
  live = true;
  /** What it does not mirror. */
  aside: THREE.Object3D[] = [];
  static rendering = false;

  private target: THREE.WebGLRenderTarget;
  private mirror = new THREE.PerspectiveCamera();
  private matrixUniform = { value: new THREE.Matrix4() };
  private strengthUniform: { value: number };
  private every: number;
  private frame = 0;

  constructor(geometry: THREE.BufferGeometry, material: THREE.MeshStandardMaterial, o: Options) {
    super(geometry, material);
    this.target = new THREE.WebGLRenderTarget(Math.round(o.resolution * 1.6), o.resolution, {
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter
    });
    this.strengthUniform = { value: o.strength };
    this.every = o.every ?? 1;

    // What follows depends on these: two floors never share a program by mistake
    material.customProgramCacheKey = () => `glossy ${o.ripple} ${o.blur} ${o.dull ?? false} ${o.mist?.name ?? ''}`;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uReflection = { value: this.target.texture };
      shader.uniforms.uReflectionMatrix = this.matrixUniform;
      shader.uniforms.uStrength = this.strengthUniform;
      Object.assign(shader.uniforms, o.mist?.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform mat4 uReflectionMatrix;\nvarying vec4 vReflection;\nvarying vec3 vFloor;')
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvReflection = uReflectionMatrix * vec4(transformed, 1.0); vFloor = (modelMatrix * vec4(transformed, 1.0)).xyz;'
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nuniform sampler2D uReflection;\nuniform float uStrength;\nvarying vec4 vReflection;\nvarying vec3 vFloor;\n${o.mist?.head ?? ''}`
        )
        .replace(
          '#include <opaque_fragment>',
          /* glsl */ `
          {
            vec2 bump = texture2D(normalMap, vNormalMapUv).xy * 2.0 - 1.0;
            vec2 ruv = vReflection.xy / vReflection.w + bump * ${o.ripple.toFixed(4)};
            float lod = clamp((roughnessFactor + ${o.blur.toFixed(3)}) * 5.0, 0.0, 5.5);
            vec2 e = exp2(lod) * 0.55 / vec2(textureSize(uReflection, 0));
            // A soft round blur: the centre, a ring close by, a wider one between its points
            vec3 refl = textureLod(uReflection, ruv, lod).rgb * 0.2;
            for (int i = 0; i < 6; i++) {
              float a = float(i) * 1.0472;
              refl += textureLod(uReflection, ruv + vec2(cos(a), sin(a)) * e, lod).rgb * 0.083;
              refl += textureLod(uReflection, ruv + vec2(cos(a + 0.52), sin(a + 0.52)) * e * 2.0, lod).rgb * 0.05;
            }
            float facing = saturate(dot(normalize(vNormal), normalize(vViewPosition)));
            float fresnel = 0.06 + 0.94 * pow(1.0 - facing, 4.0);
            ${o.dull ? 'outgoingLight -= reflectedLight.directSpecular;' : ''}
            outgoingLight += min(refl, vec3(2.4)) * fresnel * uStrength * (1.0 - roughnessFactor * 0.75);
            ${o.mist?.body ?? ''}
          }
          #include <opaque_fragment>`
        );
    };

    this.onBeforeRender = (renderer, scene, camera) =>
      this.reflect(renderer, scene, camera as THREE.PerspectiveCamera);
  }

  private reflect(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    if (!this.live || GlossyFloor.rendering) return;
    if (this.frame++ % this.every) return;

    const plane = new THREE.Vector3().setFromMatrixPosition(this.matrixWorld);
    const eye = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    if (eye.y <= plane.y) return;

    // The floor is horizontal: the mirrored camera is the camera flipped in y.
    const cam = this.mirror;
    const forward = new THREE.Vector3(0, 0, -1).transformDirection(camera.matrixWorld);
    const up = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
    const flip = (v: THREE.Vector3) => v.set(v.x, -v.y, v.z);
    cam.position.set(eye.x, 2 * plane.y - eye.y, eye.z);
    cam.up.copy(flip(up)).negate();
    cam.lookAt(cam.position.clone().add(flip(forward)));
    cam.near = camera.near;
    cam.far = camera.far;
    cam.updateMatrixWorld();
    cam.projectionMatrix.copy(camera.projectionMatrix);
    // The mirrored picture is upside down: a view shifted upward is shifted downward here
    cam.projectionMatrix.elements[9]! *= -1;

    this.matrixUniform.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(cam.projectionMatrix)
      .multiply(cam.matrixWorldInverse)
      .multiply(this.matrixWorld);

    // Oblique near plane, so nothing below the floor leaks into the reflection.
    const p = new THREE.Plane(new THREE.Vector3(0, 1, 0), -plane.y - 0.01).applyMatrix4(cam.matrixWorldInverse);
    const clip = new THREE.Vector4(p.normal.x, p.normal.y, p.normal.z, p.constant);
    const e = cam.projectionMatrix.elements;
    const q = new THREE.Vector4(
      (Math.sign(clip.x) + e[8]!) / e[0]!,
      (Math.sign(clip.y) + e[9]!) / e[5]!,
      -1,
      (1 + e[10]!) / e[14]!
    );
    clip.multiplyScalar(2 / clip.dot(q));
    e[2] = clip.x;
    e[6] = clip.y;
    e[10] = clip.z + 1;
    e[14] = clip.w;

    const previous = renderer.getRenderTarget();
    const shadows = renderer.shadowMap.autoUpdate;
    GlossyFloor.rendering = true;
    this.visible = false;
    const hidden = this.aside.filter((o) => o.visible);
    for (const o of hidden) o.visible = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.state.buffers.depth.setMask(true);
    renderer.clear();
    renderer.render(scene, cam);
    for (const o of hidden) o.visible = true;
    this.visible = true;
    renderer.shadowMap.autoUpdate = shadows;
    renderer.setRenderTarget(previous);
    GlossyFloor.rendering = false;
  }

  override dispose() {
    this.target.dispose();
  }
}
