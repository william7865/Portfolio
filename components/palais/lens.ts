import { BlendFunction, DepthOfFieldEffect, Effect, EffectPass } from 'postprocessing';
import * as THREE from 'three';
import type { Frame } from '@/lib/palais/film';

/** What a film camera adds to the picture: a depth of field while one films, and the colours of a night print. */

/** The depth of field, in a pass of its own: it costs nothing but while the film plays. */
export function createFocus(camera: THREE.Camera) {
  const effect = new DepthOfFieldEffect(camera, { focusDistance: 6, focusRange: 3, bokehScale: 2, resolutionScale: 0.5 });
  const pass = new EffectPass(camera, effect);
  pass.enabled = false;
  return {
    pass,
    set(frame: Frame | null, held: number) {
      const soft = frame ? frame.soft * held : 0;
      pass.enabled = soft > 0.06;
      if (!frame || !pass.enabled) return;
      effect.cocMaterial.focusDistance = frame.focus;
      effect.cocMaterial.focusRange = frame.depth;
      effect.bokehScale = soft;
    }
  };
}
export type Focus = ReturnType<typeof createFocus>;

/** How much blue is left in what is black: none at night, where black is black. */
export const veil = new THREE.Uniform(1);

/** Cold shadows, warm lights, and a little more contrast between them. */
export class Grade extends Effect {
  constructor() {
    super(
      'Grade',
      /* glsl */ `
      uniform float uVeil;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        vec3 c = inputColor.rgb;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
        c += vec3(-0.006, 0.004, 0.016) * uVeil * (1.0 - smoothstep(0.0, 0.34, l));
        c *= mix(vec3(1.0), vec3(1.045, 1.0, 0.93), smoothstep(0.25, 0.85, l));
        outputColor = vec4(max(c, 0.0), inputColor.a);
      }`,
      { blendFunction: BlendFunction.NORMAL, uniforms: new Map([['uVeil', veil]]) }
    );
  }
}
