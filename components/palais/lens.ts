import { BlendFunction, Effect } from 'postprocessing';
import * as THREE from 'three';

/** What a film camera adds to the picture: the colours of a night print. */

/** How much blue is left in what is black: none in the great hall, where black is black. */
export const veil = new THREE.Uniform(1);
/** 0..1: how far the colours come apart, as the lightning dies. */
export const torn = new THREE.Uniform(0);

/** Cold shadows, warm lights, and a little more contrast between them. */
export class Grade extends Effect {
  constructor() {
    super(
      'Grade',
      /* glsl */ `
      uniform float uVeil, uTorn;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        vec3 c = inputColor.rgb;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
        c += vec3(-0.006, 0.004, 0.016) * uVeil * (1.0 - smoothstep(0.0, 0.34, l));
        c *= mix(vec3(1.0), vec3(1.045, 1.0, 0.93), smoothstep(0.25, 0.85, l));
        if (uTorn > 0.0) {
          float o = 0.0055 * uTorn * smoothstep(0.62, 0.12, length((uv - vec2(0.46, 0.22)) * vec2(1.4, 1.0)));
          vec3 a = texture2D(inputBuffer, uv).rgb; a /= 1.0 + a;
          float r = texture2D(inputBuffer, uv + vec2(o, 0.0)).r, b = texture2D(inputBuffer, uv - vec2(o, 0.0)).b;
          c.r += r / (1.0 + r) - a.r; c.b += b / (1.0 + b) - a.b;
        }
        outputColor = vec4(max(c, 0.0), inputColor.a);
      }`,
      { blendFunction: BlendFunction.NORMAL, uniforms: new Map([['uVeil', veil], ['uTorn', torn]]) }
    );
  }
}
