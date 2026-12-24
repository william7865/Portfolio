import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as fx from '../effects';
import { AT_HIS_FEET, HAZE, PLACE } from './air';
import { COMB } from './beyond';

/**
 * The faces of the terraces, as under every great hall: a plinth, a row of lotus petals that opens, a sunken band with
 * panels of red lacquer where gold clouds go by, a row of petals that closes, a cornice. The censers light them.
 * In the film they are plain dark stone.
 * @param faces each `w` wide and `h` high, looks toward the gate, its foot in the middle at x, y, z
 * @param carving clouds, repeated: their gold, and their relief @param fires where the censers stand
 */
export function footing(
  faces: readonly { x: number; y: number; z: number; w: number; h: number }[],
  { map, normalMap }: { map?: THREE.Texture | null; normalMap?: THREE.Texture | null },
  fires: readonly THREE.Vector3[]
) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uNormal: { value: normalMap }, uTime: fx.time, uFires: { value: fires } },
    vertexShader: `attribute vec3 aAt; varying vec3 vAt, vP; ${PLACE} void main(){ vAt = aAt; vec4 w = place(position); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vAt, vP; uniform sampler2D uMap, uNormal; uniform float uTime; uniform vec3 uFires[${fires.length}]; ${HAZE} ${fx.NOISE} ${COMB} ${AT_HIS_FEET}
      void main(){
        float x = vAt.x, H = vAt.z, y = vAt.y / H;
        // How far its profile leans up or down, at each height
        float low = band(y, 0.20, 0.33), high = band(y, 0.68, 0.81), waist = band(y, 0.33, 0.68);
        float lean = 0.75 * low - 0.75 * high;
        // Petals: two rows, one behind the other
        float w = 0.155 * H, t = low > 0.5 ? (y - 0.20) / 0.13 : (0.81 - y) / 0.13;
        float a = abs(fract(x / w) - 0.5) * 2.0, b = abs(fract(x / w + 0.5) - 0.5) * 2.0;
        float round = sqrt(max(0.0, 1.0 - pow(clamp(t, 0.0, 1.0), 2.6)));
        float front = smoothstep(0.02, 0.10, 0.94 * round - a), vein = band(abs(0.70 * round - a), -1.0, 0.045);
        float petals = (low + high) * mix(0.34 + 0.16 * b, 0.80 + 0.35 * (1.0 - a) - 0.45 * vein, front);
        // Fillets, and the edges the moon runs along
        float edges = band(y, 0.105, 0.125) + band(y, 0.185, 0.20) + band(y, 0.33, 0.342) + 0.5 * band(y, 0.67, 0.68) + band(y, 0.985, 1.0) + 0.7 * band(y, 0.835, 0.85);
        // Panels in the sunken band, between short posts
        float wide = 2.05, cell = (fract(x / wide) - 0.5) * wide, side = 0.5 * wide - abs(cell);
        float inner = min(side - 0.16, min(y - 0.375, 0.635 - y) * H);
        float frame = band(inner, 0.0, 0.028) + 0.6 * band(inner, 0.055, 0.068);
        float lacquer = band(inner, 0.028, 99.0);
        vec2 uv = vec2(cell, vAt.y) / 0.9;
        float gold = smoothstep(0.42, 0.85, texture2D(uMap, uv).r) * lacquer; vec3 n = normalize(texture2D(uNormal, uv).xyz * 2.0 - 1.0);
        // Lights: the moon from above, and each censer
        vec3 warm = vec3(0.0);
        for (int i = 0; i < ${fires.length}; i++) {
          vec3 l = uFires[i] - vP; float d2 = dot(l, l) + 0.35; l /= sqrt(d2);
          warm += vec3(1.0, 0.42, 0.10) * (0.35 + 0.65 * clamp(l.y * (0.3 + lean) + l.x * n.x * lacquer + 0.5, 0.0, 1.0)) / d2;
        }
        warm *= 0.9 + 0.2 * noise(vec2(uTime * 1.4, 1.0));
        vec3 stone = vec3(0.0040, 0.0095, 0.0300) * (0.55 + 0.9 * max(0.0, lean) + 0.35 * (low + high) * petals) * mix(1.0, 0.62, waist);
        vec3 c = stone + vec3(0.024, 0.056, 0.150) * edges * (0.35 + 0.65 * noise(vec2(x * 1.3, y * 7.0)));
        c += stone * petals * 3.0 + vec3(0.010, 0.024, 0.066) * (low + high) * (1.0 - smoothstep(0.02, 0.10, abs(0.94 * round - a) - 0.02)) * (0.5 + lean);
        vec3 matter = mix(vec3(0.10), vec3(0.10, 0.10, 0.11) + 0.10 * petals, low + high);
        matter = mix(matter, vec3(0.36, 0.035, 0.018), lacquer);
        matter = mix(matter, vec3(1.0, 0.66, 0.16), clamp(frame * waist + 0.9 * gold, 0.0, 1.0));
        c += matter * warm * 0.95 + matter * vec3(0.010, 0.018, 0.042) * (lacquer + frame * waist) * (0.5 + 0.5 * n.y);
        c += vec3(0.110, 0.0120, 0.0060) * lacquer * (0.6 + 0.4 * gold);
        gl_FragColor = vec4(haze(mix(vec3(0.0030, 0.0070, 0.0220), c, atHisFeet()), vP), 1.0);
      }`
  });
  // Each face keeps its own measures: across from its middle, up from its foot, and how high it is
  const g = mergeGeometries(
    faces.map(({ x, y, z, w, h }) => {
      const f = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0);
      const p = f.getAttribute('position');
      f.setAttribute('aAt', new THREE.BufferAttribute(new Float32Array(Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), h]).flat()), 3));
      return f.translate(x, y, z);
    })
  );
  return new THREE.Mesh(g, material);
}
