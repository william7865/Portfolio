import * as THREE from 'three';

/** SPIKE — small shaders: sky, mist, fire, light, drifting particles. */

export const NOISE = /* glsl */ `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
}
float fbm(vec2 p){ float a = 0.5, s = 0.0; for(int i=0;i<5;i++){ s += a*noise(p); p = p*2.03 + 17.1; a *= 0.5; } return s; }
`;

export const time = { value: 0 };

export const MOON = new THREE.Vector3(-0.47, 0.4, -1).normalize();

export function sky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { uTime: time, uMoon: { value: MOON } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir; uniform float uTime; uniform vec3 uMoon; ${NOISE}
      void main(){
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 col = mix(vec3(0.075,0.026,0.036), vec3(0.018,0.026,0.062), smoothstep(0.0, 0.32, h));
        col = mix(col, vec3(0.004,0.007,0.02), smoothstep(0.25, 0.9, h));
        vec2 sp = vec2(atan(d.x, -d.z), d.y);
        vec2 g = floor(sp * 190.0); float s = hash(g);
        float star = step(0.9965, s) * smoothstep(0.5, 0.0, length(fract(sp*190.0)-0.5));
        col += star * (0.5 + 0.5*sin(uTime*(1.0+s*3.0)+s*90.0)) * smoothstep(0.08,0.35,h) * vec3(0.8,0.9,1.2);
        float a = acos(clamp(dot(d, uMoon), -1.0, 1.0));
        vec2 mp = (sp - vec2(atan(uMoon.x, -uMoon.z), uMoon.y)) * 17.0;
        float disc = smoothstep(0.0625, 0.0600, a);
        float mare = disc > 0.0 ? 0.45 + 1.0 * fbm(mp * 1.5 + 3.0) : 0.0;
        vec2 cp = vec2(sp.x*2.6 + uTime*0.006, sp.y*9.0);
        float cl = 0.52*noise(cp) + 0.27*noise(cp*2.03+17.1) + 0.15*noise(cp*4.1+5.3);
        float veil = smoothstep(0.42, 0.78, cl) * smoothstep(0.02,0.16,h) * (1.0 - smoothstep(0.5,0.9,h));
        vec3 glow = vec3(1.0,0.78,0.5) * (0.20*exp(-a*11.0) + 0.028*exp(-a*3.0));
        col += glow;
        col = mix(col, vec3(1.5,1.16,0.74) * mare, disc);
        vec3 cloudCol = mix(vec3(0.05,0.04,0.065), vec3(0.30,0.18,0.12), exp(-a*6.5));
        col = mix(col, cloudCol, veil * 0.72);
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(180, 48, 32), mat);
  m.renderOrder = -10;
  m.frustumCulled = false;
  return m;
}

export function mountains(z: number, height: number, seed: number, low: string, high: string) {
  const W = 420;
  const n = 220;
  const pos: number[] = [];
  const v: number[] = [];
  const idx: number[] = [];
  const f = (x: number) => {
    let y = 0;
    let a = 1;
    let k = 0.018;
    for (let o = 0; o < 5; o++) {
      y += a * Math.abs(Math.sin(x * k + seed * (o + 1.7)));
      a *= 0.5;
      k *= 2.13;
    }
    return (y / 1.9) * height * (0.55 + 0.45 * Math.min(1, Math.abs(x) / 60));
  };
  for (let i = 0; i <= n; i++) {
    const x = (i / n - 0.5) * W;
    pos.push(x, -4, z, x, f(x), z);
    v.push(0, 1);
    if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('v', new THREE.Float32BufferAttribute(v, 1));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { a: { value: new THREE.Color(low) }, b: { value: new THREE.Color(high) } },
    vertexShader: `attribute float v; varying float vV; void main(){ vV=v; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: `varying float vV; uniform vec3 a,b; void main(){ gl_FragColor=vec4(mix(a,b,smoothstep(0.1,0.95,vV)),1.0);} `
  });
  return new THREE.Mesh(g, mat);
}

export function mist(w: number, h: number, color: string, opacity: number, seed: number) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: time, uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime, uOpacity; uniform vec3 uColor; ${NOISE}
      void main(){
        vec2 p = vec2(vUv.x*${(w / 9).toFixed(1)}, vUv.y*${(h / 4).toFixed(1)}) + ${seed.toFixed(1)};
        vec2 q = p + vec2(uTime*0.035, -uTime*0.008) + noise(p*0.7 - uTime*0.02);
        float n = 0.52*noise(q) + 0.28*noise(q*2.1+4.0) + 0.16*noise(q*4.3+9.0);
        float m = smoothstep(0.32,0.85,n) * smoothstep(0.0,0.22,vUv.y) * smoothstep(1.0,0.3,vUv.y) * smoothstep(0.0,0.15,vUv.x) * smoothstep(1.0,0.85,vUv.x);
        gl_FragColor = vec4(uColor, m*uOpacity);
      }`
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.layers.set(1);
  m.renderOrder = 5;
  return m;
}

export function flame() {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: time, uSeed: { value: Math.random() * 20 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime, uSeed; ${NOISE}
      void main(){
        vec2 p = vUv; p.x = (p.x-0.5)*2.0;
        float n = fbm(vec2(p.x*2.2 + uSeed, p.y*2.6 - uTime*2.1));
        p.x += (n-0.5)*0.9*p.y;
        float w = 0.62*pow(1.0-p.y, 0.7)*smoothstep(-0.02,0.12,p.y);
        float f = smoothstep(w, w*0.15, abs(p.x)) * smoothstep(1.0, 0.25, p.y + (n-0.5)*0.8);
        vec3 c = mix(vec3(1.6,0.22,0.02), vec3(4.2,2.0,0.55), smoothstep(0.25,0.95,f*(1.15-p.y*0.7)));
        gl_FragColor = vec4(c*f, f);
      }`
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.3).translate(0, 1.05, 0), mat);
}

/** A thread of incense, rising and coming undone. */
export function smoke() {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: time, uSeed: { value: Math.random() * 20 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime, uSeed; ${NOISE}
      void main(){
        float y = vUv.y; float a = 0.0;
        for (int i = 0; i < 3; i++) {
          float k = float(i)*3.7 + uSeed;
          float path = (noise(vec2(y*2.3 - uTime*0.24, k)) - 0.5)*0.75*y + (noise(vec2(y*6.0 - uTime*0.5, k+5.0)) - 0.5)*0.22*y;
          float w = 0.012 + 0.085*y*y;
          a += exp(-pow((vUv.x - 0.5 - path)/w, 2.0)) * (0.55 + 0.45*noise(vec2(y*5.0 - uTime*0.6, k+9.0)));
        }
        a *= smoothstep(0.0, 0.05, y) * pow(1.0 - y, 1.4) * 0.30;
        gl_FragColor = vec4(vec3(0.62, 0.66, 0.78)*0.5, a);
      }`
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.9), mat);
  m.layers.set(1);
  m.renderOrder = 7;
  return m;
}

/** Golden light pushing through the gap between the doors. */
export function doorGlow() {
  const uniforms = { uTime: time, uOpen: { value: 0 }, uFade: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime,uOpen,uFade; ${NOISE}
      void main(){
        float x = abs(vUv.x-0.5)*2.0;
        float y = vUv.y;
        float body = smoothstep(0.02,0.16,y)*smoothstep(1.0,0.72,y);
        float line = exp(-x*mix(150.0, 5.5, smoothstep(0.0,0.6,uOpen)));
        float halo = exp(-x*4.2)*0.22;
        float dust = 0.75+0.5*fbm(vec2(vUv.x*8.0, y*5.0-uTime*0.12));
        float k = smoothstep(0.0,0.05,uOpen);
        float i = (line*mix(1.3,0.16,smoothstep(0.05,0.7,uOpen)) + halo*0.6) * body * dust * k * uFade;
        gl_FragColor = vec4(vec3(1.0,0.62,0.26)*i*1.6, i);
      }`
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(15, 7.4), mat);
  m.layers.set(1);
  m.renderOrder = 8;
  return { mesh: m, uniforms };
}

/** Moonlight (or lamplight) falling from a high window: a slanted additive sheet. `tall`: that of the window; `drop`, `far`: how low and how far in it falls. */
export function shaft(color: string, strength: number, { tall = 4, drop = 8.6, far = 8.4 } = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    // window top, window bottom, floor far, floor near (x inward, y up)
    new THREE.Float32BufferAttribute([0, 0, 0, 0, -tall, 0, -far, -drop, 0, -far + tall * 0.8, -drop, 0], 3)
  );
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 1, 1, 0], 2));
  g.setIndex([0, 1, 2, 1, 3, 2]);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: time, uColor: { value: new THREE.Color(color).multiplyScalar(strength) } },
    vertexShader: `varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;} `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vP; uniform float uTime; uniform vec3 uColor; ${NOISE}
      void main(){
        float edge = smoothstep(0.0,0.3,vUv.y)*smoothstep(1.0,0.7,vUv.y);
        float bars = 0.62+0.38*sin(vUv.y*34.0);
        float d = 0.55+0.8*fbm(vP.xy*0.55+vec2(uTime*0.03,-uTime*0.05)+vP.z);
        float f = edge*bars*d*(1.0-vUv.x)*smoothstep(0.0,0.05,vUv.x+0.03);
        gl_FragColor = vec4(uColor*f, f);
      }`
  });
  const m = new THREE.Mesh(g, mat);
  m.layers.set(1);
  m.renderOrder = 6;
  return m;
}

/** Radial glow with slow rays, behind the throne disc. `glory`: the rays reach out. */
export function aureole(size: number) {
  const glory = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: time, uGlory: glory },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime, uGlory; ${NOISE}
      void main(){
        vec2 p=(vUv-0.5)*2.0; float r=length(p); float a=atan(p.y,p.x);
        float rays=0.65+0.6*noise(vec2(a*7.0+uTime*0.05, 3.0))*noise(vec2(a*17.0-uTime*0.04, 9.0));
        float i=exp(-r*3.0)*rays*smoothstep(1.0,0.55,r);
        // The seam behind the disc, where the angle turns over, is met by the same ray
        float b=abs(a);
        float beams=pow(noise(vec2(b*9.0+uTime*0.11, 1.0)),2.0)*noise(vec2(b*23.0-uTime*0.16, 7.0))*3.2;
        i+=uGlory*exp(-r*2.1)*(0.12+beams)*0.6*smoothstep(1.0,0.5,r);
        gl_FragColor=vec4(mix(vec3(1.0,0.42,0.1),vec3(1.0,0.45,0.12),uGlory)*i*2.0, i);
      }`
  });
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat), glory };
}

/** Light standing behind something: a soft glow, brighter near the ground. */
export function dawn(w: number, h: number) {
  const power = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: time, uPower: power },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime, uPower; ${NOISE}
      void main(){
        vec2 p=(vUv-vec2(0.5,0.38))*vec2(2.0,1.7); float r=length(p);
        float haze=0.6+0.6*fbm(vUv*vec2(3.0,2.2)+vec2(uTime*0.07,-uTime*0.11));
        float i=exp(-r*r*3.2)*smoothstep(1.0,0.6,r)*haze*smoothstep(0.0,0.06,vUv.y)*uPower;
        gl_FragColor=vec4(vec3(1.0,0.52,0.19)*i*0.9, i);
      }`
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.layers.set(1);
  mesh.renderOrder = 4;
  return { mesh, power };
}

/** Embers that rise around someone, turning, and are blown away from them when they sit. */
export function embers(count: number, sprite: THREE.Texture) {
  const quad = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.getAttribute('position'));
  g.setAttribute('uv', quad.getAttribute('uv'));
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, Math.random), 4));
  const uniforms = {
    uTime: time,
    uAt: { value: new THREE.Vector3() },
    uPower: { value: 0 },
    /** Seconds since they sat down, or -1. */
    uSat: { value: -1 },
    uMap: { value: sprite }
  };
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec4 seed; uniform float uTime, uPower, uSat; uniform vec3 uAt; varying vec2 vUv; varying float vA;
      void main(){
        vUv = uv;
        float life = fract(seed.x + uTime * (0.10 + 0.13 * seed.y));
        float push = uSat < 0.0 ? 0.0 : (1.0 - exp(-uSat * 2.2)) * exp(-uSat * 0.55);
        float r = 0.5 + 1.5 * seed.z * (0.7 + 0.5 * life) + push * (1.4 + 2.2 * seed.w);
        float a = seed.w * 6.2832 + uTime * (0.35 + 0.5 * seed.y) * (seed.z > 0.5 ? 1.0 : 0.7) + life * 2.4;
        vec3 p = uAt + vec3(cos(a) * r, 0.05 + life * (1.6 + 2.9 * seed.y), sin(a) * r * 0.8);
        float blink = 0.55 + 0.45 * sin(uTime * (3.0 + seed.x * 5.0) + seed.y * 40.0);
        // Few of them at first, all of them in his glory
        vA = smoothstep(0.0, 0.12, life) * (1.0 - life) * blink * step(seed.w * 0.96, uPower) * (0.5 + 0.5 * uPower + push);
        vec4 mv = viewMatrix * vec4(p, 1.0); mv.xy += position.xy * (0.022 + 0.036 * seed.z * seed.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec2 vUv; varying float vA; uniform sampler2D uMap; void main(){ float a=texture2D(uMap,vUv).r*vA; gl_FragColor=vec4(vec3(3.0,1.15,0.24)*a,a); }`
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.layers.set(1);
  mesh.renderOrder = 12;
  return { mesh, uniforms };
}

/** On the ground: the pool of light he stands in, and the wave that leaves the throne when he sits. */
export function wave(size: number) {
  const uniforms = { uTime: time, uSat: { value: -1 }, uPool: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime, uSat, uPool; ${NOISE}
      void main(){
        float r = length(vUv-0.5)*${size.toFixed(1)};
        float i = uPool*exp(-r*r*0.8)*0.16;
        if (uSat >= 0.0) {
          float at = 9.0*(1.0-exp(-uSat*0.9));
          float d = r-at;
          i += exp(-d*d*(d>0.0?5.0:1.6))*exp(-uSat*1.5)*0.9*(0.6+0.8*noise(vUv*60.0));
        }
        gl_FragColor=vec4(vec3(1.0,0.56,0.2)*i, i);
      }`
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), mat);
  mesh.layers.set(1);
  mesh.renderOrder = 3;
  return { mesh, uniforms };
}

type Drift = {
  count: number;
  box: [number, number, number];
  center: [number, number, number];
  /** Metres per second. */
  velocity: [number, number, number];
  sway: number;
  size: number;
  color: [number, number, number];
  opacity: number;
  /** Petals are little tumbling quads; the rest are glowing points. */
  petals?: boolean;
  sprite?: THREE.Texture;
};

/** Particles that wrap around a box, moved entirely on the graphics card. */
export function drift(o: Drift) {
  const quad = new THREE.PlaneGeometry(1, o.petals ? 0.72 : 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.getAttribute('position'));
  g.setAttribute('uv', quad.getAttribute('uv'));
  const seed = new Float32Array(o.count * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: o.petals ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: {
      uTime: time,
      uBox: { value: new THREE.Vector3(...o.box) },
      uCenter: { value: new THREE.Vector3(...o.center) },
      uVel: { value: new THREE.Vector3(...o.velocity) },
      uColor: { value: new THREE.Color().setRGB(...o.color) },
      uMap: { value: o.sprite ?? null }
    },
    vertexShader: /* glsl */ `
      attribute vec4 seed; uniform float uTime; uniform vec3 uBox,uCenter,uVel; varying vec2 vUv; varying float vA;
      mat3 rot(vec3 r){ vec3 s=sin(r),c=cos(r); return mat3(c.y*c.z,c.y*s.z,-s.y, s.x*s.y*c.z-c.x*s.z,s.x*s.y*s.z+c.x*c.z,s.x*c.y, c.x*s.y*c.z+s.x*s.z,c.x*s.y*s.z-s.x*c.z,c.x*c.y); }
      void main(){
        vUv=uv;
        float sp=0.6+seed.w*0.8;
        vec3 q=fract(seed.xyz + uVel*uTime*sp/uBox);
        vec3 p=uCenter+(q-0.5)*uBox;
        p.x+=sin(uTime*(0.5+seed.w)+seed.x*40.0)*${o.sway.toFixed(3)};
        p.z+=cos(uTime*(0.4+seed.y)+seed.z*40.0)*${o.sway.toFixed(3)};
        vec3 e=smoothstep(vec3(0.0),vec3(0.12),q)*smoothstep(vec3(1.0),vec3(0.88),q);
        vA=e.x*e.y*e.z*${o.petals ? '1.0' : '(0.55+0.45*sin(uTime*(1.0+seed.x*2.0)+seed.y*30.0))'};
        float s=${o.size.toFixed(4)}*(0.55+seed.z*0.9);
        ${
          o.petals
            ? `vec3 w=p+rot(vec3(uTime*(0.6+seed.x)+seed.y*6.0, uTime*(0.4+seed.y)+seed.z*6.0, seed.x*6.0))*(position*s);
               vec4 mv=viewMatrix*vec4(w,1.0); vA*=smoothstep(0.8,2.6,-mv.z); gl_Position=projectionMatrix*mv;`
            : `vec4 mv=viewMatrix*vec4(p,1.0); mv.xy+=position.xy*s; vA*=smoothstep(0.8,3.5,-mv.z); gl_Position=projectionMatrix*mv;`
        }
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying float vA; uniform vec3 uColor; uniform sampler2D uMap;
      void main(){
        ${
          o.petals
            ? `vec2 p=vUv*2.0-1.0; float d=length(p*vec2(1.0,1.0+0.5*p.x)); if(d>0.95) discard;
               gl_FragColor=vec4(uColor*(0.65+0.5*vUv.x), vA*${o.opacity.toFixed(2)});`
            : `float a=texture2D(uMap,vUv).r*vA*${o.opacity.toFixed(2)}; gl_FragColor=vec4(uColor*a,a);`
        }
      }`
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.layers.set(1);
  m.renderOrder = 9;
  return m;
}

/** Paper lanterns let go into the night, far behind the gate. */
export function skyLanterns(count: number) {
  const base = new THREE.CylinderGeometry(0.42, 0.3, 0.95, 8, 1, false);
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute('position', base.getAttribute('position'));
  g.setAttribute('uv', base.getAttribute('uv'));
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: time },
    vertexShader: /* glsl */ `
      attribute vec4 seed; uniform float uTime; varying float vY; varying float vA;
      void main(){
        float t=fract(seed.y+uTime*(0.0035+seed.w*0.003));
        vec3 p=vec3((seed.x-0.5)*150.0, 2.0+t*62.0, -58.0-seed.z*50.0);
        p.x+=sin(uTime*0.12+seed.z*20.0)*2.2+t*9.0;
        vY=position.y+0.5; vA=smoothstep(0.0,0.1,t)*smoothstep(1.0,0.7,t);
        gl_Position=projectionMatrix*viewMatrix*vec4(p+position*(1.3+seed.w*0.9),1.0);
      }`,
    fragmentShader: `varying float vY,vA; void main(){ vec3 c=mix(vec3(3.4,1.5,0.42),vec3(1.0,0.26,0.07),vY); gl_FragColor=vec4(c,vA);} `
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  return m;
}
