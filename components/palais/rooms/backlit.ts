/**
 * Whoever stands in the great hall stands against the light. What lights them,
 * and what it does to cloth and to hair (GLSL), for those made in Blender with
 * how much of it each of their points sees (tools/palais/visitor/pack.py):
 * `lit`, the lamps on their left, those on their right, the haze ahead, and the
 * air around them, 0..1.
 */

/** Two rows of lamps as long as the hall at the foot of the cloths, the open sky, the gate behind, the haze ahead. */
export const BACKLIT = /* glsl */ `
  const vec3 LEFT = vec3(3.75, 2.62, 1.58), RIGHT = vec3(1.01, 0.82, 0.79), SKY = vec3(0.10, 0.24, 0.74), GATE = vec3(0.055, 0.085, 0.17), AHEAD = vec3(0.085, 0.165, 0.520);
  const vec3 S1 = vec3(-0.995, 0.0995, 0.0), S2 = vec3(0.995, 0.0995, 0.0), UP = vec3(0.120, 0.939, -0.320), GT = vec3(0.300, 0.550, 0.780);
  float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  // The air around a point; never under nothing, as it may be by a hair between two points: a power of that is no number, and blackens the whole picture
  float air(vec4 lit){ return pow(max(0.0, lit.w), 0.7); }
  // What a face takes of a lamp as long as the hall
  float along(vec3 n, vec3 s){ float c = dot(n, s); return pow(max(0.0, 0.318 + 0.5 * c + 0.182 * c * c), 1.8); }
  // Its reflection: only the side counts, not how far along
  float streak(vec3 r, vec3 s, float g){ float m = length(r.xy); return pow(max(0.0, dot(r.xy, s.xy) / max(m, 1e-4)), g) * smoothstep(0.35, 0.90, m); }
  // What falls on cloth, \`y\` metres above their feet
  vec3 falls(vec3 n, vec4 lit, float y){
    float w = air(lit), low = 0.55 + 0.45 * smoothstep(0.85, 1.50, y), up = max(0.0, dot(n, UP) * 0.6 + 0.4);
    return (LEFT * along(n, S1) * lit.x + RIGHT * along(n, S2) * lit.y) * w * low + SKY * up * up * w + GATE * max(0.0, dot(n, GT)) * w * (0.25 + 0.75 * smoothstep(0.90, 1.55, y));
  }
  // The down along its edges: the lamps, and the haze ahead, on what turns away
  vec3 downy(vec3 n, vec3 v, vec4 lit){
    float w = air(lit);
    return pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.5) * (0.016 * w * (LEFT * lit.x * (0.5 + 0.5 * dot(n, S1)) + RIGHT * lit.y * (0.5 + 0.5 * dot(n, S2))) + 0.26 * AHEAD * (0.2 * w + 0.8 * lit.z));
  }
  // What shines, \`g\`: how tight
  vec3 shines(vec3 n, vec3 v, vec4 lit, float g){
    vec3 r = reflect(-v, n); float w = air(lit);
    return (0.25 + 0.75 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 4.0)) * w * (LEFT * lit.x * streak(r, S1, g) + RIGHT * lit.y * streak(r, S2, g) + SKY * 1.2 * pow(max(0.0, dot(r, UP)), g * 0.5));
  }`;

/**
 * A strand from `strands.ts`, always turned to the camera and never thinner than
 * what the screen can hold. \`at\`: where it is, in the world; \`t\`: where it goes.
 */
export const RIBBON = /* glsl */ `
  uniform float uPixel;
  vec4 ribbon(vec3 at, vec3 t, float side, float half_, out float fine){
    vec4 a = viewMatrix * vec4(at, 1.0); vec2 d = (viewMatrix * vec4(t, 0.0)).xy; d = length(d) < 1e-4 ? vec2(0.0, 1.0) : normalize(d);
    float one = -a.z * uPixel, wide = max(half_ * 2.0, 1.25 * one); fine = min(1.0, half_ * 2.0 / (1.25 * one));
    a.xy += vec2(-d.y, d.x) * side * 0.5 * wide;
    return projectionMatrix * a;
  }`;
/** Metres one pixel of the screen covers, one metre away: what `uPixel` is. */
export const pixelAt = (fov: number, height: number) => (2 * Math.tan((fov * Math.PI) / 360)) / height;

/** Black hair, read by what shines along it: from both sides, through it from ahead, and a cold sheen from the gate. */
export const HAIR = /* glsl */ `
  float lobe(float x, float b){ x /= b; return exp(-x * x); }
  // \`t\` where the strand goes, \`f\` how far along it, \`own\` its number
  vec3 hair(vec3 t, vec3 v, vec4 lit, float f, float own){
    const vec3 L1 = vec3(-0.946, 0.114, -0.303), L2 = vec3(0.946, 0.114, -0.303), L3 = vec3(0.0, 0.447, -0.894), L4 = vec3(0.0, 0.243, 0.970), TINT = vec3(0.55, 0.42, 0.34);
    float sv = dot(t, v), shift = 0.10 * (own - 0.5), R, S, P; vec3 pv = normalize(v - t * sv), c = vec3(0.0015, 0.0022, 0.0045) + vec3(0.006, 0.009, 0.020) * lit.w;
    #define LOCK(L) { float st = dot(t, L), s = st + sv; P = dot(normalize(L - t * st), pv); float h = sqrt(max(0.0, 0.5 + 0.5 * P)); R = lobe(s + 0.08 - shift, 0.16) * h; S = lobe(s - 0.14, 0.30) * h * 0.45; }
    LOCK(L1) c += vec3(0.55, 0.37, 0.22) * lit.x * (R + S * TINT);
    LOCK(L2) c += vec3(0.30, 0.22, 0.17) * lit.y * (R + S * TINT);
    LOCK(L4) c += vec3(0.030, 0.048, 0.100) * lit.w * (R + S * TINT);
    LOCK(L3) c += vec3(0.060, 0.100, 0.280) * lit.z * lobe(dot(t, L3) + sv - 0.05, 0.45) * exp(-3.65 * P - 3.98) * mix(0.12, 0.5, f);
    return c * mix(0.45, 1.35, own) * mix(0.55, 1.0, smoothstep(0.0, 0.2, f));
  }`;

/**
 * A finer ribbon: whatever its width it covers what it should of each pixel, so nothing crawls when it moves.
 * `half_`: half its width in metres. Give `covers()` to the transparency.
 */
export const THREAD = /* glsl */ `
  uniform float uPixel; varying vec2 vRim;
  vec4 thread(vec3 at, vec3 t, float side, float half_){
    vec4 a = viewMatrix * vec4(at, 1.0); vec2 d = (viewMatrix * vec4(t, 0.0)).xy; d = length(d) < 1e-4 ? vec2(0.0, 1.0) : normalize(d);
    float one = -a.z * uPixel, w = half_ / one; vRim = vec2(side * (max(w, 0.5) + 0.5), w);
    a.xy += vec2(-d.y, d.x) * vRim.x * one;
    return projectionMatrix * a;
  }`;
export const COVERS = /* glsl */ `
  varying vec2 vRim;
  float covers(){ return clamp(max(vRim.y, 0.5) + 0.5 - abs(vRim.x), 0.0, 1.0) * min(1.0, vRim.y * 2.0); }`;

/** Wet black hair: on each lock a thread of light, where it turns half way between a lamp and the eye; all the rest is black. */
export const WET = /* glsl */ `
  // (a vector may come out as nothing: seen from its very end, a strand has no side)
  vec3 one_(vec3 a){ return a / max(length(a), 1e-4); }
  vec3 half_(vec3 t, vec3 pv, vec3 l){ return one_(one_(l - t * dot(t, l)) + pv); }
  float bell(float x, float w){ x /= w; return exp(-x * x); }
  // \`t\` where it goes, \`n\` the way it looks, \`own\` the number of the strand, \`lock\` that of its lock
  vec3 wet(vec3 t, vec3 n, vec3 v, vec4 lit, float own, float lock){
    const vec3 L1 = vec3(-0.930, 0.114, -0.350), L2 = vec3(0.930, 0.114, -0.350), L4 = vec3(0.0, 0.243, 0.970), L5 = vec3(0.120, 0.939, -0.320);
    float sv = dot(t, v), s = sv - 0.20 * (lock - 0.5) - 0.10 * (own - 0.5), few = own * own * (0.17 + 0.66 * lock * lock); few /= 1.0 + 0.9 * few; vec3 pv = one_(v - t * sv); n = one_(n - t * dot(n, t));
    vec3 c = vec3(0.0010, 0.0013, 0.0026) + vec3(0.0010, 0.0014, 0.0030) * lit.w;
    c += vec3(0.48, 0.46, 0.47) * lit.x * bell(s + dot(t, L1), 0.34) * pow(max(0.0, dot(n, half_(t, pv, L1))), 30.0) * (0.05 + 6.00 * few);
    c += vec3(0.16, 0.15, 0.16) * lit.y * bell(s + dot(t, L2), 0.34) * pow(max(0.0, dot(n, half_(t, pv, L2))), 30.0) * (0.05 + 6.00 * few);
    c += vec3(0.012, 0.018, 0.034) * lit.w * bell(s + dot(t, L4), 0.35) * pow(max(0.0, dot(n, half_(t, pv, L4))), 40.0) * 2.5 * few;
    c += vec3(0.020, 0.036, 0.080) * lit.w * bell(s + dot(t, L5), 0.24) * pow(max(0.0, dot(n, half_(t, pv, L5))), 20.0) * 2.5 * few;
    return c / (1.0 + 3.6 * c.g);
  }
  // What comes through it from the haze ahead
  vec3 through(vec3 t, vec3 v, float ahead){ const vec3 L3 = vec3(0.0, 0.447, -0.894); float sv = dot(t, v); return vec3(0.060, 0.100, 0.280) * ahead * bell(dot(t, L3) + sv, 0.5) * exp(-3.65 * dot(one_(L3 - t * dot(t, L3)), one_(v - t * sv)) - 3.98); }`;
