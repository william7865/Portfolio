import * as THREE from 'three';
import { TERRACE as P } from '@/lib/palais/rooms';
import * as fx from '../effects';

/** The air of the great hall: a blue haze that lies on its ground, and the night behind its pavilion. */

/**
 * Fades into the night. Thick near the ground, thin above, none of it in the
 * first steps; and it only starts at the gate, for whoever still looks from the
 * courtyard.
 */
export const HAZE = /* glsl */ `
  vec3 haze(vec3 c, vec3 w){
    vec3 v = w - cameraPosition;
    float d = length(v) * clamp(-w.z / max(0.001, cameraPosition.z - w.z), 0.0, 1.0);
    float low = exp(-max(w.y - ${P.toFixed(2)}, 0.0) * 0.20);
    d = max(0.0, d - 6.0);
    float f = 1.0 - exp(-d * d * mix(0.00008, 0.00185, low));
    return mix(c, mix(vec3(0.0065, 0.018, 0.062), vec3(0.085, 0.165, 0.520), low), f);
  }`;

/**
 * Gives that air to an ordinary material, instead of the fog of the courtyard.
 * `woven`: more to do to its colour before (GLSL; `vHall` is where one is).
 */
export function hazy<M extends THREE.MeshStandardMaterial | THREE.MeshBasicMaterial>(m: M, woven = { name: '', head: '', body: '' }): M {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHall;').replace(
      '#include <project_vertex>',
      /* glsl */ `#include <project_vertex>
      vec4 inHall = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        inHall = instanceMatrix * inHall;
      #endif
      vHall = (modelMatrix * inHall).xyz;`
    );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vHall;\n${HAZE}${woven.head}`)
      .replace('#include <fog_fragment>', `${woven.body} gl_FragColor.rgb = haze(gl_FragColor.rgb, vHall);`);
  };
  m.customProgramCacheKey = () => `hazy ${woven.name}`;
  return m;
}

/** Where a vertex is in the hall, for shaders of our own. */
export const PLACE = /* glsl */ `
  vec4 place(vec3 p){
    vec4 q = vec4(p, 1.0);
    #ifdef USE_INSTANCING
      q = instanceMatrix * q;
    #endif
    return modelMatrix * q;
  }`;

/** The sky behind the pavilion: deep blue, brightest where the roof stands against it. */
export function backdrop() {
  const reach = { value: new THREE.Vector2(200, 340) };
  const mat = new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms: { uTime: fx.time, uReach: reach },
    vertexShader: `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: /* glsl */ `
      varying vec2 vP; uniform float uTime; uniform vec2 uReach; ${fx.NOISE}
      void main(){
        if (abs(vP.x) > uReach.x || vP.y > uReach.y) discard;
        vec2 p = vP - vec2(0.0, 62.0);
        float r = length(p * vec2(0.8, p.y > 0.0 ? 1.0 : 0.55));
        vec3 c = mix(vec3(0.0016, 0.0046, 0.014), vec3(0.018, 0.042, 0.105), exp(-r * r * 0.00055));
        c += vec3(0.052, 0.125, 0.270) * exp(-r * r * 0.0011);
        // Low clouds drift across
        vec2 q = vP * vec2(0.016, 0.05) + vec2(uTime * 0.006, 0.0);
        float cloud = smoothstep(0.42, 0.8, fbm(q + fbm(q * 1.7) * 0.6));
        c *= 1.0 - 0.25 * cloud * smoothstep(70.0, 8.0, vP.y);
        gl_FragColor = vec4(c, 1.0);
      }`
  });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(400, 340).translate(0, 170, 0), mat);
  sky.position.set(0, P - 6, -150);
  sky.renderOrder = -10;
  return {
    sky,
    /** From the courtyard, only what the gate lets one see. */
    narrow: (yes: boolean) => void reach.value.set(yes ? 60 : 200, yes ? 110 : 340)
  };
}
