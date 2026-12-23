'use client';

import { createElement, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, N8AO, Noise, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode, type EffectComposer as Composer } from 'postprocessing';
import * as THREE from 'three';
import { buildWorld, type Tier, type World } from './world';
import { breathe, compile, compileMaterials, materialsOf } from './compile';
import type { Steps } from '@/lib/palais/entrance';
import { bars, behindBars, FILM_FROM, filmAt, filmLength, type Frame } from '@/lib/palais/film';
import { DAY, NIGHT_FROM, nightAt, nightfall, REST } from '@/lib/palais/night';
import { stillAt, viewAt } from '@/lib/palais/path';
import { createSharpness } from '@/lib/palais/sharpness';
import { BLOCKS } from '@/lib/palais/stations';
import { placeCamera } from './journey';
import { createFocus, Grade, type Focus } from './lens';

export type Moment = {
  /** Where the visitor is, in screens: the words follow it. */
  u: number;
  /** 0 → 1: the sheet unrolls before the throne. */
  sheet: number;
  /** 0 → 1: the black bars of the film. */
  bars: number;
  /** How far into the film, in seconds, or -1; and how long the emperor walks, stands, sits down. */
  film: number;
  steps: Steps | null;
};

type Props = {
  tier: Tier;
  /** Without motion: one fixed view per text. */
  still: boolean;
  /** Where the page is, in screens (see lib/palais/stations.ts). */
  target: { current: number };
  /** Someone is writing: nothing moves. */
  writing: { current: boolean };
  onReady: () => void;
  onFrame: (now: Moment) => void;
  /** The palace goes dark for an instant while the visitor changes place. */
  onDark: (dark: boolean) => void;
  /** The emperor has just taken his seat. */
  onSeated: () => void;
  /** His entrance starts, or is over. */
  onFilm: (playing: boolean) => void;
  /** Whether someone will not wait for the end of it: asked at every picture, said once. */
  skipped: () => boolean;
  /** No 3D after all: the page goes on without it. */
  onFail: () => void;
};

const ARRIVAL_SECONDS = 7.5;
/** Beyond this many screens, one does not run across the palace: one is simply there. */
const JUMP = 2;
const DARK_SECONDS = 0.2;
const LETTER = BLOCKS.contact[0];
/** Once in the night, one walks back this far before the hall returns. */
const BACK = 0.15;

function Walk({ tier, still, target, writing, skipped, onReady, onFrame, onDark, onSeated, onFilm, onFail, composer, sharpness, focus }: Props & { composer: { current: Composer | null }; sharpness: (dt: number, film: boolean) => number; focus: { current: Focus | null } }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const setFrameloop = useThree((s) => s.setFrameloop);
  const [world, setWorld] = useState<World | null>(null);
  const at = useRef({
    u: 0,
    started: 0,
    /** Whether the visitor came in from the sky, or straight to another room. */
    descent: true,
    dark: 0,
    gx: 0,
    gy: 0,
    /** The hall has given way to the night: one stands before the giant. */
    night: false,
    sheet: 0,
    /** His entrance is being filmed; has been, once; and whether the page has followed. */
    filming: false,
    filmed: false,
    led: false,
    film: null as Frame | null,
    held: 0,
    /** Where one was looking, and how much one leans into the turn. */
    yaw: 0,
    lean: 0,
    /** Whether the emperor was already waiting when they arrived. */
    waiting: false
  });
  const pointer = useRef({ x: 0, y: 0 });

  useEffect(() => {
    let gone = false;
    let built: World | null = null;
    camera.layers.enable(1);
    // The effects compile while the textures come down. Their composer appears a few renders late.
    const effects = (async () => {
      for (let i = 0; i < 60 && !gone && (composer.current?.passes.length ?? 0) < 2; i++) await breathe();
      const found = composer.current ? materialsOf(composer.current) : [];
      // Everything is drawn into pictures, but for the last copy, made on the canvas
      await Promise.all([
        compileMaterials(gl, found),
        compileMaterials(gl, found.filter((m) => m.name === 'CopyMaterial'), { toScreen: true })
      ]);
    })();
    buildWorld(gl, scene, camera, tier)
      .then(async (w) => {
        built = w;
        if (gone) return w.dispose();
        w.emperor.onSeated = onSeated;
        const u = still ? stillAt(target.current) : target.current;
        Object.assign(at.current, { u, descent: u < 0.5, waiting: still || u > FILM_FROM, night: u > NIGHT_FROM });
        placeCamera(camera, u, 0, { x: 0, y: 0 }, 0);
        // Whoever comes straight to a room finds it furnished
        await Promise.all([effects, compile(gl, scene, camera), w.complete(u, true)]);
        if (gone) return;
        setWorld(w);
        setFrameloop('always');
      })
      .catch((e) => {
        console.error('palais', e);
        if (!gone) onFail();
      });
    const canvas = gl.domElement;
    canvas.addEventListener('webglcontextlost', onFail);
    return () => {
      gone = true;
      canvas.removeEventListener('webglcontextlost', onFail);
      built?.dispose();
    };
  }, [gl, scene, camera, tier, still, target, onSeated, onFail, composer, setFrameloop]);

  useEffect(() => {
    if (still || window.matchMedia('(pointer: coarse)').matches) return;
    const move = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = 1 - (e.clientY / window.innerHeight) * 2;
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, [still]);

  useFrame((state, dt) => {
    if (!world) return;
    // Changing the sharpness empties the canvas: done here, it is drawn again at once
    const sharp = at.current.started && !world.busy() ? sharpness(dt, at.current.filming) : state.viewport.dpr;
    if (state.viewport.dpr !== sharp) state.setDpr(sharp);
    const s = at.current;
    const step = Math.min(dt, 0.05);
    const t = state.clock.elapsedTime;
    const { damp } = THREE.MathUtils;
    const wanted = still ? stillAt(target.current) : target.current;
    // Whoever writes has the emperor before them: nothing moves until they are done, or walk away
    const held = writing.current && s.u > LETTER - 0.03 && wanted > LETTER - 0.5;
    const cut = (playing: boolean) => {
      s.filming = playing;
      onFilm(playing);
    };
    const close = () => {
      s.dark = t + DARK_SECONDS;
      onDark(true);
    };
    /** One leaves the film, for the hall or for the letter: it will not play again. */
    const leave = () => {
      s.filmed = true;
      close();
    };
    if (skipped() && s.filming && !s.dark) leave();

    if (s.dark) {
      if (t >= s.dark && world.ready(wanted)) {
        s.dark = 0;
        s.u = wanted;
        // Whoever leaves in the middle of the descent does not finish it in another room
        s.descent = false;
        s.waiting = still || wanted > FILM_FROM;
        s.sheet = s.held = 0;
        s.night = wanted > NIGHT_FROM;
        // Whoever skips the film finds him seated, and stands where it would have led them
        if (s.filming) cut(false);
        if (s.waiting) world.dismiss();
        onDark(false);
      }
    } else if (!held && s.started && Math.abs(wanted - s.u) > (still ? 0.01 : JUMP)) close();
    else if (!held && !still) s.u = damp(s.u, wanted, 3.4, step);
    // He makes his entrance once: whoever comes back finds him on his throne
    if (s.u < FILM_FROM - 0.02) s.waiting = still || s.filmed;

    s.gx = damp(s.gx, held ? 0 : pointer.current.x, 2.2, step);
    s.gy = damp(s.gy, held ? 0 : pointer.current.y, 2.2, step);

    // Behind the veil, everything is drawn once; then the descent starts
    if (!s.started && world.rehearse(t)) {
      s.started = t;
      onReady();
      world.complete(s.u).catch(onFail);
    }
    const arrival = still || !s.descent ? 1 : !s.started ? 0 : Math.min(1, (t - s.started) / ARRIVAL_SECONDS);

    // The sheet unrolls before the giant, once he has spoken
    const e = world.emperor.seconds;
    const length = filmLength(world.steps);
    const open = s.night && s.u > LETTER - 0.12 && (!s.filming || e > length - 1);
    if (still) s.sheet = open ? 1 : 0;
    else s.sheet = open ? Math.min(1, s.sheet + step / 0.7) : Math.max(0, s.sheet - step / 0.4);
    const gaze = { x: s.gx, y: s.gy };

    // His entrance is a film: it starts as he does, and leads the visitor to the letter.
    // Whoever walks back leaves it, and finds the hall as it is
    if (!still && !s.waiting && !s.filmed && !s.filming && e >= 0 && e < 0.4) {
      s.led = false;
      cut(true);
    }
    if (s.filming && !s.dark) {
      const { lanterns, reveal } = nightfall(world.steps);
      if (wanted > LETTER - 0.1) s.led = true;
      if (wanted < (s.led ? LETTER - 0.3 : FILM_FROM - 0.2)) {
        // While the hall is still there, one is simply back in it
        if (e < lanterns) cut(false);
        else leave();
      } else if (e >= length) {
        s.filmed = s.night = true;
        s.held = 0;
        cut(false);
      } else if (e > reveal - 0.4 && !world.ready(LETTER)) leave(); // the night is not there yet: it is waited for in the dark
    }
    // Elsewhere, one goes from the hall to the night, and back, as one closes one's eyes
    if (!s.filming && !s.dark && s.started && !held && (s.night ? s.u < NIGHT_FROM - BACK : s.u > NIGHT_FROM)) close();
    if (s.filming) {
      s.film = filmAt(e, world.steps, world.emperorAt);
      s.held = 1;
    } else s.held = damp(s.held, 0, 2.6, step);
    const night = s.filming ? nightAt(e, world.steps) : s.night ? REST : DAY;
    const film = s.held > 0.002 ? s.film : null;
    focus.current?.set(film, s.held);

    const { yaw } = viewAt(s.u);
    s.lean = damp(s.lean, THREE.MathUtils.clamp(((yaw - s.yaw) / Math.max(step, 0.004)) * 0.05, -0.045, 0.045), 2.4, step);
    s.yaw = yaw;
    placeCamera(camera, s.u, arrival, gaze, still ? 0 : t, { audience: s.night ? 1 : 0, film, held: s.held, lean: still ? 0 : s.lean });
    world.update(t, s.u, camera, gaze, s.waiting, s.filming ? s.film!.shot : -1, night);
    const shut = s.filming ? bars(e, world.steps) : 1 - THREE.MathUtils.smoothstep(arrival, 0.7, 1);
    if (composer.current) mask(gl, composer.current, s.filming && shut === 1 ? behindBars(state.size.width, state.size.height) : 0);
    onFrame({ u: still ? target.current : s.u, sheet: s.sheet, bars: shut, film: s.filming ? e : -1, steps: world.steps });
  }, -1);

  return null;
}

/** What the bars of the film hide is not drawn. @param share of the height, at the top and at the bottom */
function mask(gl: THREE.WebGLRenderer, { inputBuffer, outputBuffer }: Composer, share: number) {
  for (const b of [inputBuffer, outputBuffer]) {
    if (share && !b.scissorTest) {
      // Black there from the start, or what was bright would glow into the picture
      const before = gl.getRenderTarget();
      gl.setRenderTarget(b);
      gl.clear();
      gl.setRenderTarget(before);
    }
    b.scissorTest = share > 0;
    const edge = Math.floor(b.height * share);
    b.scissor.set(0, edge, b.width, b.height - 2 * edge);
  }
}

/** One of our own effects among those of the library. */
const primitive = (object: object) => createElement('primitive', { object });

function DepthOfField({ onMade }: { onMade: (made: Focus | null) => void }) {
  const camera = useThree((s) => s.camera);
  const made = useMemo(() => createFocus(camera), [camera]);
  useEffect(() => {
    onMade(made);
    return () => onMade(null);
  }, [onMade, made]);
  return primitive(made.pass);
}

function Print() {
  const grade = useMemo(() => new Grade(), []);
  return primitive(grade);
}

/** Memoised: drawing anew the <Canvas> would empty the picture, and the page changes often. */
export default memo(function Scene(props: Props) {
  const high = props.tier === 'high';
  const max = high ? 1.5 : 1.4;
  const first = high ? 1.5 : 1.25;
  const sharpness = useMemo(() => createSharpness(first, max), [first, max]);
  const composer = useRef<Composer | null>(null);
  const focus = useRef<Focus | null>(null);
  const onFocus = useCallback((made: Focus | null) => {
    focus.current = made;
  }, []);

  return (
    <Canvas
      flat
      shadows="percentage"
      dpr={first}
      // Not a frame before everything is compiled: drawing would freeze the page
      frameloop="never"
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      camera={{ fov: 43, near: 0.1, far: 420, position: [-19, 47, 92] }}
      // Only the doors move: world.ts asks for new shadows when they do
      onCreated={({ gl }) => {
        gl.shadowMap.autoUpdate = false;
        // Reading compile errors back makes the browser wait for each shader in turn
        gl.debug.checkShaderErrors = process.env.NODE_ENV !== 'production';
      }}
    >
      <Walk {...props} composer={composer} sharpness={sharpness} focus={focus} />
      {high ? (
        <EffectComposer ref={composer} multisampling={0}>
          <N8AO halfRes quality="performance" aoRadius={1.6} distanceFalloff={0.8} intensity={2.6} color="#0a0204" />
          <DepthOfField onMade={onFocus} />
          <Bloom mipmapBlur intensity={0.85} luminanceThreshold={0.95} luminanceSmoothing={0.3} radius={0.78} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <Print />
          <SMAA />
          <Vignette offset={0.22} darkness={0.72} />
          <Noise opacity={0.028} />
        </EffectComposer>
      ) : (
        <EffectComposer ref={composer} multisampling={0}>
          <Bloom mipmapBlur intensity={0.8} luminanceThreshold={0.95} luminanceSmoothing={0.3} radius={0.7} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <Print />
          <SMAA />
          <Vignette offset={0.25} darkness={0.65} />
        </EffectComposer>
      )}
    </Canvas>
  );
});
