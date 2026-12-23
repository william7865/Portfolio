import * as THREE from 'three';

/**
 * Everything that is light by itself (paper, flames) burns until the night has
 * reached it: what stands nearer to the gate than `out` is out.
 */
const out = { value: 1e3 };
export const blowOut = (z: number) => void (out.value = z);

export function lamplit(m: THREE.MeshBasicMaterial) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uOut = out;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vAlong;')
      .replace(
        '#include <project_vertex>',
        /* glsl */ `#include <project_vertex>
        vec4 along = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          along = instanceMatrix * along;
        #endif
        vAlong = (modelMatrix * along).z;`
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uOut;\nvarying float vAlong;')
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        // It flares as the draught comes, then dies
        float left = uOut - vAlong;
        outgoingLight *= mix(0.012, 1.0 + 0.9 * exp(-left * left * 0.35), smoothstep(-0.25, 0.25, left));
        #include <opaque_fragment>`
      );
  };
  m.customProgramCacheKey = () => 'lamplit';
  return m;
}
