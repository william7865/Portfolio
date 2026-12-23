import { BlendFunction, Effect } from 'postprocessing';
import * as THREE from 'three';

/** What a film camera adds to the picture: the colours of a night print. */

/** How much blue is left in what is black: none in the great hall, where black is black. */
export const veil = new THREE.Uniform(1);
/** 0..1: how far the colours come apart, as the lightning dies; and around whom, 0..1 across the picture. */
export const torn = new THREE.Uniform(0);
export const axis = new THREE.Uniform(0.5);

/** Cold shadows, warm lights, and a little more contrast between them. */
export class Grade extends Effect {
  constructor() {
    super(
      'Grade',
      /* glsl */ `
      uniform float uVeil, uTorn, uAxis;
      // The scene as it comes in, with the curve it has gone through since
      vec3 film(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        vec3 c = inputColor.rgb;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
        c += vec3(-0.006, 0.004, 0.016) * uVeil * (1.0 - smoothstep(0.0, 0.34, l));
        c *= mix(vec3(1.0), vec3(1.045, 1.0, 0.93), smoothstep(0.25, 0.85, l));
        if (uTorn > 0.0) {
          // As through a prism: red leans toward them, blue away from them, every colour between. Where all is one colour nothing moves
          float wide = smoothstep(0.4, 1.0, uTorn), o = clamp((uv.x - uAxis) * 0.07, -0.0046, 0.0046) * uTorn * (1.0 - smoothstep(0.50, 0.66, uv.y)) * (1.0 - smoothstep(mix(0.05, 0.12, wide), mix(0.12, 0.32, wide), abs(uv.x - uAxis)));
          vec3 all = vec3(0.0), sum = vec3(0.0);
          for (int i = 0; i < 17; i++) {
            float k = float(i) / 8.0 - 1.0; vec3 w = max(vec3(0.0), 1.0 - abs(vec3(k - 0.62, k, k + 0.62)) / vec3(0.62, 0.55, 0.62)) + 0.05;
            all += w * film(texture2D(inputBuffer, uv + vec2(o * k * 1.4, 0.0)).rgb); sum += w;
          }
          c += all / sum - film(texture2D(inputBuffer, uv).rgb);
        }
        outputColor = vec4(max(c, 0.0), inputColor.a);
      }`,
      { blendFunction: BlendFunction.NORMAL, uniforms: new Map([['uVeil', veil], ['uTorn', torn], ['uAxis', axis]]) }
    );
  }
}
