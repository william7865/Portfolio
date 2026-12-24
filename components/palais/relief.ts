import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { compileMaterials } from './compile';

/**
 * SPIKE — turns a drawing (white = high, black = low) into sculpted matter:
 * a normal map with rounded edges, a colour map with dirt in the hollows, and
 * a roughness/metalness map that polishes what sticks out. Done on the graphics
 * card: a dozen of these on the processor would freeze the page for seconds.
 */
export type Matter = { map: THREE.Texture; normal: THREE.Texture; orm: THREE.Texture };

type Options = {
  /** Depth of the carving. */
  depth?: number;
  /** Radius, in pixels, over which edges are rounded. */
  soft?: number;
  low?: [number, number, number];
  high?: [number, number, number];
  /** Cloth or paint under the ornament. When given, only the white of the drawing is gold. */
  base?: HTMLCanvasElement;
  rough?: [number, number];
  metal?: number;
  repeat?: [number, number];
};

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const BLUR = /* glsl */ `
  varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uStep;
  void main(){
    float s = 0.0, k = 0.0;
    for (int i = -8; i <= 8; i++) {
      float w = exp(-float(i * i) / 24.0);
      s += texture2D(uTex, vUv + uStep * float(i) / 5.0).r * w;
      k += w;
    }
    gl_FragColor = vec4(s / k);
  }`;
const SHAPE = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uRaw, uNear, uWide, uBase;
  uniform vec2 uPx, uRough;
  uniform vec3 uLow, uHigh;
  uniform float uDepth, uMetal;
  uniform int uHasBase, uOut;
  float H(vec2 p){ return texture2D(uNear, p).r * 0.62 + texture2D(uWide, p).r * 0.23 + texture2D(uRaw, p).r * 0.15; }
  vec3 lin(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
  void main(){
    if (uOut == 1) {
      vec2 d = vec2(H(vUv + vec2(uPx.x, 0.0)) - H(vUv - vec2(uPx.x, 0.0)), H(vUv + vec2(0.0, uPx.y)) - H(vUv - vec2(0.0, uPx.y))) * uDepth;
      gl_FragColor = vec4(normalize(vec3(-d, 1.0)) * 0.5 + 0.5, 1.0);
      return;
    }
    float up = texture2D(uNear, vUv).r;
    float cavity = clamp(0.55 + (up - texture2D(uWide, vUv).r) * 2.4, 0.0, 1.0);
    float shine = min(1.0, up * 0.55 + cavity * 0.55);
    float g = min(1.0, texture2D(uRaw, vUv).r * 1.35);
    if (uHasBase == 1) {
      vec3 c = mix(texture2D(uBase, vUv).rgb, uHigh * (0.55 + 0.45 * cavity), g);
      gl_FragColor = uOut == 0 ? vec4(lin(c), 1.0) : vec4(1.0, mix(uRough.x, uRough.y, g), uMetal * g, 1.0);
    } else {
      vec3 c = mix(uLow, uHigh, shine);
      gl_FragColor = uOut == 0 ? vec4(lin(c), 1.0) : vec4(0.45 + 0.55 * cavity, mix(uRough.x, uRough.y, shine), uMetal, 1.0);
    }
  }`;

type Bench = {
  renderer: THREE.WebGLRenderer;
  quad: FullScreenQuad;
  blur: THREE.ShaderMaterial;
  shape: THREE.ShaderMaterial;
};
let bench: Bench | null = null;

/** Sets up what `sculpt` works with. Resolves when its shaders are compiled. */
export async function openWorkshop(renderer: THREE.WebGLRenderer) {
  const shader = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
    new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });
  const own: Bench = {
    renderer,
    quad: new FullScreenQuad(),
    blur: shader(BLUR, { uTex: { value: null }, uStep: { value: new THREE.Vector2() } }),
    shape: shader(SHAPE, {
      uRaw: { value: null },
      uNear: { value: null },
      uWide: { value: null },
      uBase: { value: null },
      uPx: { value: new THREE.Vector2() },
      uRough: { value: new THREE.Vector2() },
      uLow: { value: new THREE.Vector3() },
      uHigh: { value: new THREE.Vector3() },
      uDepth: { value: 1 },
      uMetal: { value: 1 },
      uHasBase: { value: 0 },
      uOut: { value: 0 }
    })
  };
  await compileMaterials(renderer, [own.blur, own.shape]);
  return {
    /** To be called again after every pause: another palace may have been using the tools. */
    use: () => void (bench = own),
    close() {
      if (bench === own) bench = null;
      own.quad.dispose();
      own.blur.dispose();
      own.shape.dispose();
    }
  };
}

export function sculpt(el: HTMLCanvasElement, o: Options = {}): Matter {
  if (!bench) throw new Error('openWorkshop first');
  const { renderer, quad, blur, shape } = bench;
  const { depth = 3, soft = 3, low = [92, 54, 14], high = [255, 206, 112], base, rough = [0.6, 0.27], metal = 1 } = o;
  const w = el.width;
  const h = el.height;
  const source = (c: HTMLCanvasElement) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    return t;
  };
  const scratch = () =>
    new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      depthBuffer: false,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping
    });
  const draw = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget) => {
    quad.material = m;
    renderer.setRenderTarget(to);
    quad.render(renderer);
  };
  const before = renderer.getRenderTarget();
  const raw = source(el);
  const under = base ? source(base) : null;
  const [a, near, wide] = [scratch(), scratch(), scratch()];
  const soften = (from: THREE.Texture, to: THREE.WebGLRenderTarget, r: number) => {
    blur.uniforms.uTex!.value = from;
    blur.uniforms.uStep!.value.set(r / w, 0);
    draw(blur, a);
    blur.uniforms.uTex!.value = a.texture;
    blur.uniforms.uStep!.value.set(0, r / h);
    draw(blur, to);
  };
  soften(raw, near, soft);
  soften(near.texture, wide, soft * 3);

  const u = shape.uniforms;
  u.uRaw!.value = raw;
  u.uNear!.value = near.texture;
  u.uWide!.value = wide.texture;
  u.uBase!.value = under;
  u.uHasBase!.value = under ? 1 : 0;
  u.uPx!.value.set(1 / w, 1 / h);
  u.uRough!.value.set(...rough);
  u.uLow!.value.set(...low).multiplyScalar(1 / 255);
  u.uHigh!.value.set(...high).multiplyScalar(1 / 255);
  u.uDepth!.value = depth * 2.2;
  u.uMetal!.value = metal;
  const out = [0, 1, 2].map((i) => {
    const t = new THREE.WebGLRenderTarget(w, h, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
      colorSpace: i ? THREE.NoColorSpace : THREE.SRGBColorSpace
    });
    u.uOut!.value = i;
    draw(shape, t);
    if (o.repeat) t.texture.repeat.set(...o.repeat);
    // Freeing the texture has to free the target it was drawn in
    t.texture.addEventListener('dispose', () => t.dispose());
    return t.texture;
  });
  renderer.setRenderTarget(before);
  for (const t of [a, near, wide, raw, under]) t?.dispose();
  return { map: out[0]!, normal: out[1]!, orm: out[2]! };
}

export const matterProps = (m: Matter, scale = 1) => ({
  map: m.map,
  normalMap: m.normal,
  normalScale: new THREE.Vector2(scale, scale),
  roughnessMap: m.orm,
  metalnessMap: m.orm,
  roughness: 1,
  metalness: 1
});
