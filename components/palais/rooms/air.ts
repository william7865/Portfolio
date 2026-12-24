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
    return mix(c, mix(vec3(0.0085, 0.0185, 0.050), vec3(0.082, 0.142, 0.345), low), f);
  }`;

/**
 * Gives that air to an ordinary material, instead of the fog of the courtyard.
 * `woven`: more to do to its colour before (GLSL; `vHall` is where one is). Its `name` stands for its text, not for its `uniforms`.
 */
export function hazy<M extends THREE.MeshStandardMaterial | THREE.MeshBasicMaterial>(m: M, woven: { name: string; head: string; body: string; uniforms?: Record<string, THREE.IUniform> } = { name: '', head: '', body: '' }): M {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, woven.uniforms);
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

/** Whoever goes away does so grain by grain, all of them at once: clothes, skin and hair alike. */
export const LEAVES = /* glsl */ `
  void leaves(float here){ if (here < 1.0 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) >= here) discard; }`;

/**
 * 0 from the gate and in the film, 1 from the foot of the stairs: what one only makes out from there. It is never seen
 * to come: on the way one crosses the study.
 */
export const AT_HIS_FEET = /* glsl */ `
  float atHisFeet(){ return 1.0 - smoothstep(-32.0, -25.0, cameraPosition.z); }`;

/** Where a vertex is in the hall, for shaders of our own. */
export const PLACE = /* glsl */ `
  vec4 place(vec3 p){
    vec4 q = vec4(p, 1.0);
    #ifdef USE_INSTANCING
      q = instanceMatrix * q;
    #endif
    return modelMatrix * q;
  }`;

/** The sky behind the pavilion: deep blue as high as its roof, and night above. */
export function backdrop() {
  const reach = { value: new THREE.Vector2(200, 340) };
  const mat = new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms: { uTime: fx.time, uReach: reach },
    vertexShader: `varying vec2 vP; varying vec2 vAt; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); vAt=gl_Position.yw;} `,
    fragmentShader: /* glsl */ `
      varying vec2 vP; varying vec2 vAt; uniform float uTime; uniform vec2 uReach; ${fx.NOISE} ${AT_HIS_FEET}
      void main(){
        if (abs(vP.x) > uReach.x || vP.y > uReach.y) discard;
        // It glows as high as the ridge of the roof; above, night comes quickly. From his feet the dragons of the pillars stand out against it
        float near = atHisFeet();
        vec2 p = vec2(vP.x * 0.8, min(vP.y - 62.0, 0.0) * 0.55 + max(vP.y - 62.0, 0.0) * near);
        float r2 = dot(p, p);
        vec3 c = mix(vec3(0.0016, 0.0046, 0.014), mix(vec3(0.020, 0.045, 0.082), vec3(0.014, 0.042, 0.105), near), exp(-r2 * 0.00055));
        c += mix(vec3(0.043, 0.102, 0.228), vec3(0.040, 0.125, 0.274), near) * exp(-r2 * 0.0011);
        c *= 1.0 - 0.67 * (1.0 - near) * smoothstep(66.0, 90.0, vP.y);
        // And the lens darkens towards the top of the picture
        float in_ = clamp((1.0 - vAt.x / max(0.001, vAt.y)) * 2.236, 0.0, 1.0);
        c *= mix(0.34 + 0.66 * in_ * in_, 1.0, near);
        // Low clouds drift across
        vec2 q = vP * vec2(0.016, 0.05) + vec2(uTime * 0.006, 0.0);
        float cloud = smoothstep(0.42, 0.8, fbm(q + fbm(q * 1.7) * 0.6));
        c *= 1.0 - 0.25 * cloud * (1.0 - smoothstep(8.0, 70.0, vP.y));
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
