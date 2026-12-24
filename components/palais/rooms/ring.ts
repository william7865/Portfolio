import * as THREE from 'three';
import { TERRACE as P } from '@/lib/palais/rooms';
import * as fx from '../effects';

/**
 * What the black floor gives back of the giant as the film turns toward him: a
 * ring of fire. The hem of his gold above, his shoulders below, and between
 * them the notch of his head. It hangs where his reflection would be, and only
 * shows on the floor, never on the carpet (`beside`: metres from its middle).
 */
export function ringOfFire(beside: number) {
  const force = { value: 0 };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 4.9),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      ...fx.ADDED,
      uniforms: { uTime: fx.time, uForce: force },
      vertexShader: `varying vec2 vQ; varying vec3 vP; void main(){ vQ = (uv - 0.5) * vec2(3.24, 3.36); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        varying vec2 vQ; varying vec3 vP; uniform float uTime, uForce; ${fx.NOISE}
        float to(vec2 p, vec2 a, vec2 b){ vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
        void main(){
          // The floor is not quite flat
          vec2 q = vQ + vec2(0.05 * (noise(vec2(vQ.y * 7.0, uTime * 0.5)) - 0.5), 0.0) + 0.13 * vec2(noise(vQ * 4.5) - 0.5, noise(vQ * 4.5 + 9.0) - 0.5);
          float hem = min(to(q, vec2(-0.90, 0.74), vec2(-0.18, 0.66)), to(q, vec2(-0.18, 0.66), vec2(0.60, 0.72)));
          float arms = min(min(to(q, vec2(0.68, 0.33), vec2(1.00, 0.36)), to(q, vec2(1.00, 0.36), vec2(0.38, -0.48))), min(to(q, vec2(0.38, -0.48), vec2(-0.10, -0.70)), to(q, vec2(-0.72, -0.62), vec2(-1.15, -0.42))));
          float head = abs(length(q - vec2(-0.42, -0.86)) - 0.33) + 0.05 + 0.5 * max(0.0, -0.75 - q.y), broken = 0.12 + 1.5 * smoothstep(0.25, 0.80, noise(q * vec2(6.0, 5.0) + 3.0));
          // Upside down, the light of his lap goes up in tongues
          float up = q.y - 0.68, tongues = smoothstep(0.42, 0.85, noise(vec2(q.x * 8.0, 5.0))) * smoothstep(-0.04, 0.02, up) * (1.0 - smoothstep(0.05, 0.42, up)) * (1.0 - smoothstep(0.55, 0.72, abs(q.x + 0.12)));
          float core = (exp(-hem * hem * 330.0) + exp(-arms * arms * 190.0) + 0.45 * exp(-head * head * 900.0)) * broken, halo = 0.20 * exp(-min(hem, arms) * 6.0);
          vec3 c = vec3(1.10, 0.33, 0.055) * core + vec3(0.62, 0.15, 0.045) * (halo + 0.55 * tongues) + vec3(1.2, 0.5, 0.12) * exp(-dot(q - vec2(0.80, 1.05), q - vec2(0.80, 1.05)) * 420.0);
          // Where the eye meets the floor
          float at = mix(cameraPosition.x, vP.x, (cameraPosition.y - ${P.toFixed(2)}) / max(0.01, cameraPosition.y - vP.y));
          gl_FragColor = vec4(c * uForce * smoothstep(${beside.toFixed(2)}, ${(beside + 0.03).toFixed(2)}, at), 1.0);
        }`
    })
  );
  mesh.position.set(0.45, -4.72, -56);
  mesh.layers.set(1);
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  return {
    mesh,
    /** @param e seconds into the film: it is there while the camera is turned to the left */
    update(e: number, show: boolean) {
      force.value = THREE.MathUtils.smoothstep(e, 15.7, 16.1) * (1 - THREE.MathUtils.smoothstep(e, 18.45, 18.85));
      mesh.visible = show || force.value > 0;
    }
  };
}
